import assert from 'node:assert/strict';
import { test } from 'node:test';
import { openServeFixture } from './serve-teams.fixture.mjs';

test('team administration keeps existing logins, people and staff permissions', async t => {
  const { db, as, org, members, plans, serving, query, scalar } = await openServeFixture();
  t.after(() => db.close());
  const { admin, worshipLeader, secondMember, pendingMember } = members;
  const identity = async () => ({
    users: await query('select id from auth.users order by id'),
    people: await query('select id,user_id from public.organization_people order by id'),
    links: await query('select user_id,person_id,active from public.portal_account_links order by user_id'),
    grants: await query('select user_id,permission from public.organization_staff_permissions order by user_id,permission')
  });
  const before = await identity();
  const save = (action, payload) => serving(admin, action, payload);
  const snapshot = actor => serving(actor, 'snapshot', { start_date: plans[0].plan_date });
  const setup = { name: 'Welcome', leader_id: worshipLeader.person };
  let team_id;
  let position_id;
  await t.test('only a staff administrator creates the team and position without needing financial access', async () => {
    assert.ok(before.grants.every(row => !row.permission.startsWith('finance.')));
    await assert.rejects(serving(worshipLeader, 'save_team', setup), { code: '42501' });
    team_id = (await save('save_team', setup)).id;
    position_id = (await save('save_position', { team_id, name: 'Host', needed_count: 1 })).id;
    assert.equal((await snapshot(worshipLeader)).positions.find(p => p.id === position_id).name, 'Host');
  });
  await t.test('leadership transfers without orphaning a team or conferring staff administration', async () => {
    const leader = (person, active) => save('set_leader', { team_id, person_id: person.person, active });
    await assert.rejects(leader(worshipLeader, false), { code: '23514' });
    await leader(secondMember, true);
    await leader(worshipLeader, false);
    assert.ok(!(await snapshot(worshipLeader)).teams.some(team => team.id === team_id));
    const promoted = await snapshot(secondMember);
    assert.equal(promoted.teams.find(team => team.id === team_id).can_schedule, true);
    assert.equal(promoted.can_admin, false);
  });
  await t.test('membership reuses the linked person and deactivation removes scheduling eligibility', async () => {
    const person_id = pendingMember.person;
    const membership = active => save('set_membership', { person_id, position_id, active });
    await membership(true);
    await membership(true);
    const own = await as(pendingMember.user, 'authenticated', () =>
      scalar('select public.serve_member($1,null) as result', [org]));
    assert.equal(own.teams.find(team => team.id === team_id).positions.length, 1);
    await membership(false);
    await assert.rejects(serving(secondMember, 'assign', { person_id, position_id, plan_id: plans[0].id }), { code: '23514' });
    assert.deepEqual(await identity(), before);
  });
});
