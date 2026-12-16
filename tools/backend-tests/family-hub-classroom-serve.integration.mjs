import assert from 'node:assert/strict';
import { test } from 'node:test';
import { localPostgres } from './local-postgres.mjs';
import { openServeFixture, syntheticTenant } from './serve-teams.fixture.mjs';

// Replay all migrations in filename order. Both drafts replaced private.family_hub,
// so exercising either draft's database separately cannot detect this regression.
test('one household retains Classroom Check-In and Serve Teams on the same Person', async t => {
  const database = process.env.TEST_NATIVE_PG === '1' ? await localPostgres() : undefined;
  const fixture = await openServeFixture({ database });
  t.after(() => fixture.db.close());
  const { as, households, org, otherOrg, members, plans, positions, scalar, serving } = fixture;
  const { firstParent: parent, worshipMember: child, admin, secondMember: outsider } = members;
  const household = households.Arden;
  const hub = async (actor, tenant = syntheticTenant) => as(actor.user, 'authenticated', () =>
    scalar('select public.family_hub($1) as result', [tenant]));
  const classroom = (actor, action, payload) => as(actor.user, 'authenticated', () =>
    scalar('select public.classroom_checkin_family($1, $2, $3) as result', [action, payload, org]));
  const profiles = actor => classroom(actor, 'profiles', { household_ids: [household] });
  const profile = async () => (await profiles(parent)).households[0].participants.find(p => p.id === child.person);
  const assign = (member, position, plan, confirmed) => serving(admin, 'assign', {
    person_id: member.person, position_id: position, plan_id: plan.id, confirmed
  });
  const assignment = await assign(child, positions.vocals, plans[0], false);
  assert.ok(assignment.id);
  assert.ok((await assign(parent, positions.keys, plans[1], true)).id);
  const [before] = await hub(parent);
  const original = await profile();
  const edit = {
    household_id: household, person_id: child.person, version: original.version, grade: '4th',
    allergies: ['Synthetic pecans'], emergency_note: 'Contact the synthetic parent',
    own_treats: true, confirm_allergies: true
  };
  await t.test('slug and UUID links return IDs for profile editing and both assignments', async () => {
    assert.deepEqual(await hub(parent, org), [before]);
    assert.equal(before.id, household);
    assert.equal(before.organization_id, org);
    assert.equal(before.members.length, 3);
    assert.equal(before.members.find(m => m.relationship === 'child').id, original.id);
    assert.deepEqual(before.upcoming_serving.map(row => [row.person_name, row.position_name, row.state]), [
      ['Rowan Arden', 'Vocals', 'pending'], ['Riley Arden', 'Keys', 'confirmed']
    ]);
  });

  await t.test('a profile edit and pre-check-in retain the pending and confirmed schedule', async () => {
    assert.deepEqual(await classroom(parent, 'update_profile', edit), { saved: true });
    await assert.rejects(() => classroom(parent, 'update_profile', edit), { code: '40001' });
    const campus = await scalar(`insert into private.classroom_campuses (organization_id, name)
      values ($1, 'Synthetic campus') returning id as result`, [org]);
    const room = await scalar(`insert into private.classroom_rooms (organization_id, campus_id, name, min_grade, max_grade)
      values ($1, $2, 'Elementary', 1, 5) returning id as result`, [org, campus]);
    const session = await scalar(`insert into private.classroom_sessions (organization_id, campus_id, name, starts_at, ends_at)
      values ($1, $2, 'Synthetic service', now(), now() + interval '1 hour') returning id as result`, [org, campus]);
    const receipt = await classroom(parent, 'precheck', {
      household_id: household, session_id: session, print_mode: 'arrival',
      participants: [{ participant_id: child.person, room_id: room }]
    });
    assert.equal(receipt.state, 'prechecked');
    assert.equal(receipt.household_id, household);
    assert.deepEqual(receipt.participants.map(p => p.participant_id), [child.person]);
    const [after] = await hub(parent);
    assert.deepEqual(after.upcoming_serving, before.upcoming_serving);
    assert.equal(after.members.find(m => m.id === child.person).grade, edit.grade);
    assert.doesNotMatch(JSON.stringify(after), /Synthetic pecans|emergency_note|security_code|scan_token/);
  });

  await t.test('accepting that assignment preserves the same child, allergy profile and receipt', async () => {
    const saved = await profile();
    assert.deepEqual(saved.allergies, edit.allergies);
    assert.equal(saved.emergency_note, edit.emergency_note);
    assert.equal(saved.own_treats, true);
    await serving(child, 'respond', { assignment_id: assignment.id, state: 'confirmed' });
    assert.deepEqual(await profile(), saved);
    const [after] = await hub(parent);
    assert.equal(after.id, household);
    assert.deepEqual(after.members.map(m => m.id), before.members.map(m => m.id));
    assert.deepEqual(after.upcoming_serving, before.upcoming_serving.map(row => ({ ...row, state: 'confirmed' })));
    const { receipts } = await classroom(parent, 'context', {});
    assert.equal(receipts.length, 1);
    assert.equal(receipts[0].participants[0].participant_id, child.person);
    assert.equal(receipts[0].state, 'prechecked');
  });

  await t.test('a non-manager sees only their schedule, and another household gets no medical profile', async () => {
    const [own] = await hub(child);
    assert.deepEqual(own.members.map(m => m.id), [child.person]);
    assert.deepEqual(own.upcoming_serving.map(a => a.person_name), ['Rowan Arden']);
    assert.equal(own.giving_totals, undefined);
    assert.deepEqual((await profiles(outsider)).households, []);
    await assert.rejects(() => classroom(outsider, 'update_profile', edit), { code: '42501' });
    await assert.rejects(() => hub(parent, otherOrg), { code: '42501' });
  });
});
