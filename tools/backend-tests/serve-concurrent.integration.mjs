import assert from 'node:assert/strict';
import { test } from 'node:test';
import { localPostgres } from './local-postgres.mjs';
import { openServeFixture } from './serve-teams.fixture.mjs';

// Requires TEST_POSTGRES_BIN pointing to local PostgreSQL. No remote connection.
test('concurrent serving actions from separate authenticated sessions', async t => {
  const db = await localPostgres();
  t.after(() => db.close());
  const { members, plans, org, positions, teams, serving, query } = await openServeFixture({ database: db });
  const { admin, worshipLeader, worshipMember, secondMember } = members;
  async function session(actor) {
    const client = await db.connect();
    await client.query("select set_config('request.jwt.claim.sub', $1, false)", [actor.user]);
    await client.query('set role authenticated');
    return async (operation, payload) => {
      const result = await client.query('select public.serve_' + operation + '($1,$2) as result', [org, payload]);
      return result.rows[0].result;
    };
  }
  const [scheduler, leader, first, second] = await Promise.all(
    [admin, worshipLeader, worshipMember, secondMember].map(session));
  const plan_id = plans[0].id;
  const position_id = positions.vocals;
  for (const member of [worshipMember, secondMember]) {
    await serving(admin, 'set_requirement', { team_id: teams.worship, person_id: member.person, requirement_met: true });
  }
  await t.test('overlapping rotations stop at capacity', async () => {
    const payload = { position_id, plan_id: plans[1].id, through: plans[1].plan_date };
    const results = await Promise.all([scheduler('rotation', payload), leader('rotation', payload)]);
    assert.deepEqual(results.map(row => row.requested).sort(), [0, 2]);
  });
  const { id: assignment_id } = await serving(admin, 'assign', {
    plan_id, position_id, person_id: worshipLeader.person, confirmed: true
  });
  const offer = await leader('swap', { action: 'offer', assignment_id });
  let winner;
  await t.test('only one eligible volunteer can claim an open shift', async () => {
    const claim = { action: 'accept', id: offer.id };
    const results = await Promise.allSettled([first('swap', claim), second('swap', claim)]);
    assert.equal(results.filter(row => row.status === 'fulfilled').length, 1);
    assert.equal(results.find(row => row.status === 'rejected').reason.code, '42501');
    winner = results.find(row => row.status === 'fulfilled').value.id;
    assert.deepEqual(await query("select id from private.serve_assignments where plan_id=$1 and state='confirmed'", [plan_id]), [{ id: winner }]);
    assert.equal((await query("select id from private.serve_notices where kind='swap'")).length, 1);
  });
  await t.test('two check-in desks record a single arrival', async () => {
    await query('update private.serve_plans set starts_at=now() where id=$1', [plan_id]);
    const payload = { action: 'arrive', assignment_id: winner, plan_id };
    const results = await Promise.all([scheduler('attendance', payload), leader('attendance', payload)]);
    assert.ok(results[0].roster[0].checked_in_at);
    assert.equal(results[0].roster[0].checked_in_at, results[1].roster[0].checked_in_at);
    assert.equal((await query('select * from private.serve_arrivals')).length, 1);
  });
});
