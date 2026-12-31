import assert from 'node:assert/strict';
import { test } from 'node:test';
import { openServeFixture } from './serve-teams.fixture.mjs';

test('service roster and classroom handoff', async t => {
  const { db, org, otherOrg, members, positions, plans, as, scalar, serving, query } = await openServeFixture();
  t.after(() => db.close());
  const { admin, worshipLeader, secondMember, ushersLeader, usherMember } = members;
  const plan_id = plans[0].id;
  const assign = async (member, position_id, confirmed) => (await serving(admin, 'assign', {
    person_id: member.person, plan_id, position_id, confirmed
  })).id;
  const assignment_id = await assign(secondMember, positions.sound, true);
  const pending = await assign(worshipLeader, positions.vocals, false);
  const other = await assign(usherMember, positions.greeter, true);
  const attendance = (actor, action = 'list', payload = {}, tenant = org) => as(actor.user, 'authenticated', () =>
    scalar('select public.serve_attendance($1,$2) as result', [tenant, { action, plan_id, ...payload }]));
  await t.test('leaders see only their confirmed roster and cannot mark future or unrelated shifts', async () => {
    assert.deepEqual((await attendance(worshipLeader)).roster.map(a => a.id), [assignment_id]);
    assert.deepEqual((await attendance(ushersLeader)).roster.map(a => a.id), [other]);
    await assert.rejects(attendance(secondMember), { code: '42501' });
    await assert.rejects(attendance(admin, 'list', {}, otherOrg), { code: '42501' });
    await assert.rejects(attendance(admin, 'arrive', { assignment_id }), { code: '23514' });
    await assert.rejects(attendance(worshipLeader, 'arrive', { assignment_id: other }), { code: '42501' });
    await assert.rejects(attendance(admin, 'arrive', { assignment_id: pending }), { code: '42501' });
  });
  await query('update private.serve_plans set starts_at=now() where id=$1', [plan_id]);
  await t.test('repeat arrivals and stale corrections preserve the current check-in and audit trail', async () => {
    const mark = async () => (await attendance(worshipLeader, 'arrive', { assignment_id })).roster[0].checked_in_at;
    const checked_in_at = await mark();
    assert.ok(checked_in_at);
    assert.equal(await mark(), checked_in_at);
    const undo = () => attendance(admin, 'undo', { assignment_id, checked_in_at });
    await undo();
    assert.equal((await attendance(worshipLeader)).roster[0].checked_in_at, null);
    const next = await mark();
    await undo();
    assert.equal((await attendance(worshipLeader)).roster[0].checked_in_at, next);
    assert.equal((await query('select * from private.serve_arrivals')).length, 2);
  });
  await t.test('only dual admins link matching sessions and station links respect classroom access', async () => {
    const campus = await scalar("insert into private.classroom_campuses(organization_id,name) values($1,'Main') returning id as result", [org]);
    const session_id = await scalar(`insert into private.classroom_sessions(organization_id,campus_id,name,starts_at,ends_at)
      values($1,$2,'Sunday',now()-interval '1 hour',now()+interval '1 hour') returning id as result`, [org, campus]);
    await query("insert into private.classroom_stations(organization_id,campus_id,name,mode) values($1,$2,'Desk','volunteer')", [org,campus]);
    await assert.rejects(attendance(admin,'link',{ session_id }), { code: '42501' });
    await query("insert into private.classroom_staff_grants(organization_id,user_id,role,granted_by) values($1,$2,'admin',$2)", [org,admin.user]);
    await assert.rejects(attendance(admin,'link',{ session_id, plan_id: plans[1].id }), { code: '22023' });
    const linked = await attendance(admin,'link',{ session_id });
    assert.equal(linked.linked, session_id);
    assert.equal(linked.sessions[0].stations[0].name, 'Desk');
    assert.deepEqual((await attendance(worshipLeader)).sessions, []);
    assert.equal((await attendance(worshipLeader)).linked, null);
    assert.equal((await attendance(admin,'link',{ session_id: '' })).linked, null);
    assert.deepEqual(await query('select * from private.classroom_attendance'), []);
    assert.deepEqual(await query('select * from private.classroom_receipts'), []);
  });
});
