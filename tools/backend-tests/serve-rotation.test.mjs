import assert from 'node:assert/strict';
import { test } from 'node:test';
import { openServeFixture } from './serve-teams.fixture.mjs';

test('weekly position rotation', async t => {
  const { db, org, otherOrg, members, positions, teams, month, plans, as, scalar, serving, query } = await openServeFixture();
  t.after(() => db.close());
  const { admin, worshipLeader, worshipMember, secondMember, ushersLeader } = members;
  const rotate = (actor, tenant = org, through = month.end_date) => as(actor.user, 'authenticated', () =>
    scalar('select public.serve_rotation($1,$2) as result', [tenant, {
      position_id: positions.vocals, plan_id: plans[0].id, through
    }]));
  await t.test('rejects a member, another leader, wrong tenant and unbounded dates', async () => {
    for (const actor of [worshipMember, ushersLeader]) await assert.rejects(rotate(actor), { code: '42501' });
    await assert.rejects(rotate(admin, otherOrg), { code: '42501' });
    await assert.rejects(rotate(admin, org, 'infinity'), { code: '22023' });
  });
  await t.test('respects requirements, blockouts and headcount, and rotates among available people', async () => {
    for (const person of [worshipMember, secondMember]) {
      await serving(admin, 'set_requirement', { team_id: teams.worship, person_id: person.person, requirement_met: true });
    }
    await serving(secondMember, 'add_blockout', { start_date: plans[0].plan_date });
    assert.deepEqual(await rotate(worshipLeader), { requested: plans.length * 2, remaining: 0 });
    const rows = await query('select * from private.serve_assignments');
    assert.ok(rows.every(a => a.state === 'pending' && a.person_id !== members.pendingMember.person));
    assert.deepEqual(rows.filter(a => a.person_id === secondMember.person).map(a => a.plan_id)[0], plans[1].id);
  });
  await t.test('replay neither duplicates delivery nor asks a declining volunteer again', async () => {
    assert.equal((await rotate(admin)).requested, 0);
    const [{ id }] = await query('select id from private.serve_assignments where person_id=$1 and plan_id=$2',
      [worshipMember.person, plans[0].id]);
    await serving(worshipMember, 'respond', { assignment_id: id, state: 'declined' });
    assert.deepEqual(await rotate(admin), { requested: 0, remaining: 1 });
    assert.equal(Number(await scalar('select count(*) as result from private.serve_delivery_outbox')), plans.length * 2);
  });
});
