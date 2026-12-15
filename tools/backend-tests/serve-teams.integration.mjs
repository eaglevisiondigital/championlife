import assert from 'node:assert/strict';
import { test } from 'node:test';
import { openServeFixture, syntheticTenant } from './serve-teams.fixture.mjs';
import { localPostgres } from './local-postgres.mjs';

test('the Serve Teams tenant schedules, answers, and views a month of synthetic services', async t => {
  const database = process.env.TEST_NATIVE_PG === '1' ? await localPostgres() : undefined;
  const fixture = await openServeFixture({ database });
  t.after(() => fixture.db.close());
  const { as, members, month, org, otherOrg, plans, positions, query, scalar, serving, teams, template } = fixture;
  const { admin, firstParent, worshipLeader, worshipMember, secondMember, pendingMember, usherMember } = members;
  const timeframe = { start_date: month.start_date, end_date: month.end_date };
  const snapshot = (actor, range = timeframe) => serving(actor, 'snapshot', range);
  const assign = (actor, plan, position, member, confirmed, acknowledgements = []) => serving(actor, 'assign', {
    plan_id: plan.id,
    position_id: position,
    person_id: member.person,
    confirmed,
    acknowledged_warnings: acknowledgements,
  });
  const respond = (actor, assignment, state) => serving(actor, 'respond', { assignment_id: assignment, state });
  const memberWorkspace = (actor, person = null) => as(actor.user, 'authenticated', () =>
    scalar('select public.serve_member($1::uuid, $2::uuid) as result', [org, person]));

  await t.test('the admin sees two tenant teams, five positions and exactly the template Sundays', async () => {
    const roster = await snapshot(admin);
    assert.equal(roster.can_admin, true);
    assert.equal(roster.config.label, 'Community Volunteers');
    assert.deepEqual(roster.teams.map(team => team.name).sort(), ['Ushers', 'Worship']);
    assert.equal(roster.positions.length, 5);
    assert.equal(roster.positions.find(position => position.id === positions.greeter).needed_count, 4);
    assert.deepEqual(plans.map(plan => plan.plan_date), month.sundays);
    await serving(admin, 'generate_plans', { template_id: template, ...timeframe });
    assert.deepEqual((await snapshot(admin)).plans.map(plan => plan.id), plans.map(plan => plan.id));
    const { plans: weekPlans } = await snapshot(worshipLeader, { start_date: plans[0].plan_date, end_date: plans[0].plan_date });
    assert.deepEqual(weekPlans.filter(plan => plan.plan_date === plans[0].plan_date).map(plan => plan.id), [plans[0].id]);
    assert.deepEqual(roster.needs_plan_ids, plans.slice(0, 4).map(plan => plan.id));
  });

  let firstParentAssignment;
  await t.test('blockouts, recurring availability, double bookings and overlapping parent assignments warn first', async () => {
    await serving(firstParent, 'add_blockout', { start_date: month.sundays[0], end_date: month.sundays[0] });
    const first = await assign(worshipLeader, plans[0], positions.keys, firstParent, true);
    assert.equal(first.id, null);
    assert.deepEqual(first.warnings.map(warning => warning.code), ['blockout']);
    assert.equal((await snapshot(admin)).assignments.length, 0);
    firstParentAssignment = (await assign(worshipLeader, plans[0], positions.keys, firstParent, true, ['blockout'])).id;
    assert.ok(firstParentAssignment);

    const double = await assign(admin, plans[0], positions.greeter, firstParent, true);
    assert.equal(double.id, null);
    assert.deepEqual(double.warnings.map(warning => warning.code).sort(), ['blockout', 'double_booking']);
    await assert.rejects(() => assign(worshipLeader, plans[0], positions.greeter, usherMember, false), { code: '42501' });
    await assert.rejects(() => assign(worshipLeader, plans[0], positions.keys, usherMember, false));

    const household = await assign(worshipLeader, plans[0], positions.vocals, worshipLeader, true);
    assert.equal(household.id, null);
    assert.deepEqual(household.warnings.map(warning => warning.code), ['household']);
    assert.ok((await assign(worshipLeader, plans[0], positions.vocals, worshipLeader, true, ['household'])).id);

    await serving(worshipMember, 'add_availability', { day_of_week: 0, week_of_month: 2, available: false });
    const recurring = await assign(worshipLeader, plans[1], positions.vocals, worshipMember, true);
    assert.equal(recurring.id, null);
    assert.deepEqual(recurring.warnings.map(warning => warning.code), ['recurring_availability']);
  });

  await t.test('a member accepts only their own request and a decline reopens the position', async () => {
    const confirmed = await assign(worshipLeader, plans[0], positions.vocals, worshipMember, false);
    const declined = await assign(worshipLeader, plans[0], positions.sound, secondMember, false);
    assert.ok(confirmed.id);
    assert.ok(declined.id);
    await assert.rejects(() => respond(secondMember, confirmed.id, 'confirmed'), { code: '42501' });
    assert.ok((await memberWorkspace(worshipMember)).assignments.some(row => row.id === confirmed.id && row.state === 'pending'));
    await respond(worshipMember, confirmed.id, 'confirmed');
    await respond(secondMember, declined.id, 'declined');
    const { assignments } = await snapshot(admin);
    assert.equal(assignments.find(row => row.id === confirmed.id).state, 'confirmed');
    assert.equal(assignments.find(row => row.id === declined.id).state, 'declined');
    assert.ok((await assign(worshipLeader, plans[0], positions.sound, secondMember, false)).id);
    const next = (await assign(worshipLeader, plans[2], positions.vocals, worshipMember, false)).id;
    assert.ok(next);
    const own = await memberWorkspace(worshipMember);
    assert.ok(own.assignments.some(row => row.id === confirmed.id && row.state === 'confirmed'));
    assert.ok(own.assignments.some(row => row.id === next && row.state === 'pending'));
    assert.deepEqual(own.teams.map(team => team.name), ['Worship']);
    assert.equal(JSON.stringify(own).includes(pendingMember.email), false);
  });

  await t.test('the family and person projections keep the canonical household and role scope', async () => {
    const hub = actor => as(actor.user, 'authenticated', () => scalar('select public.family_hub($1::text) as result', [syntheticTenant]));
    const household = (await hub(firstParent))[0];
    const upcoming = JSON.stringify(household.upcoming_serving);
    assert.match(upcoming, /Riley/);
    assert.match(upcoming, /Casey/);
    assert.doesNotMatch(upcoming, /Brooks|Quinn/);
    const profile = await memberWorkspace(admin, firstParent.person);
    assert.ok(profile.assignments.some(row => row.id === firstParentAssignment));
    assert.ok(profile.blockouts.some(row => row.start_date === plans[0].plan_date));
    await assert.rejects(() => memberWorkspace(worshipMember, firstParent.person), { code: '42501' });
    const ownRoster = await snapshot(worshipMember);
    assert.equal(ownRoster.teams.some(team => team.id === teams.ushers), false);
    assert.equal(ownRoster.assignments.some(assignment => assignment.team_id === teams.ushers), false);
    await assert.rejects(() => serving(admin, 'save_team', { name: 'Out-of-scope team', leader_id: firstParent.person }, otherOrg), { code: '42501' });
    await assert.rejects(() => serving(null, 'snapshot', timeframe), { code: '42501' });
    const contacts = await query('select count(*)::integer as count from public.organization_people where organization_id = $1', [org]);
    const households = await query('select count(*)::integer as count from public.households where organization_id = $1', [org]);
    assert.equal(contacts[0].count, 8);
    assert.equal(households[0].count, 3);
  });

  await t.test('warnings compare service instants and retries preserve a saved service time', async () => {
    const save = (action, payload) => serving(admin, action, payload);
    const { id: specialService } = await save('save_service_type', { name: 'Synthetic Special Service' });
    const specialPlan = { service_type_id: specialService, plan_date: plans[0].plan_date };
    const simultaneous = await save('save_plan', { ...specialPlan, service_time: plans[0].service_time });
    const later = await save('save_plan', { ...specialPlan, service_time: '13:00' });
    const overlappingWarnings = await assign(admin, simultaneous, positions.greeter, firstParent, true);
    const laterWarnings = await assign(admin, later, positions.greeter, firstParent, true);
    assert.deepEqual(overlappingWarnings.warnings.map(warning => warning.code), ['blockout', 'double_booking', 'household']);
    assert.deepEqual(laterWarnings.warnings.map(warning => warning.code), ['blockout']);

    const config = { label: 'Community Volunteers', week_reminder_days: 7, day_reminder_days: 1 };
    const springForward = { service_type_id: specialService, plan_date: '2028-03-12', service_time: '02:30' };
    await save('save_config', { ...config, time_zone: 'UTC' });
    const original = await save('save_plan', springForward);
    await save('save_config', { ...config, time_zone: 'America/Chicago' });
    assert.deepEqual(await save('save_plan', springForward), original);
    await assert.rejects(() => save('save_plan', { ...springForward, service_time: '02:45' }), { code: '22023' });
    const schedule = await snapshot(admin, { start_date: springForward.plan_date, end_date: springForward.plan_date });
    const stored = schedule.plans.find(plan => plan.id === original.id);
    assert.equal(stored.time_zone, 'UTC');
    assert.equal(new Date(stored.starts_at).toISOString(), '2028-03-12T02:30:00.000Z');
  });
});
