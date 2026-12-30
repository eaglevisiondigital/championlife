import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { build } from '../../supabase/release/serve-teams/build.mjs';
import { localPostgres } from './local-postgres.mjs';
import { serveTeamsMigrationOrder } from './migration-order.mjs';
import { configureSchedule, openServeFixture, syntheticTenant } from './serve-teams.fixture.mjs';

test('upgrade an existing #258 household without replaying the old Family Hub migrations', async t => {
  const database = process.env.TEST_NATIVE_PG === '1' ? await localPostgres() : undefined;
  const fixture = await openServeFixture({ database, setupSchedule: false, excludeMigrations: serveTeamsMigrationOrder });
  const { db, query, scalar, as, members, org, otherOrg, households, serving } = fixture;
  t.after(() => db.close());
  const { firstParent: parent, worshipMember: child, admin, secondMember: outsider } = members;
  const user = (actor, sql, args) => as(actor.user, 'authenticated', () => scalar(sql, args));
  const family = async actor => (await user(actor, 'select public.family_hub($1) as result', [syntheticTenant]))[0];
  const unchanged = () => query(`select oid, pg_get_functiondef(oid) as definition, proacl::text, proowner
    from pg_proc where oid in ('private.family_hub(text)'::regprocedure, 'public.family_hub(text)'::regprocedure)
    order by oid`);
  const calendar = build('calendar');
  const planner = build('planner');
  const readback = await readFile(new URL('../../supabase/release/serve-teams/readback.sql', import.meta.url), 'utf8');
  async function verifyStage(tables, routines, endpoints) {
    await db.exec('begin transaction read only');
    try {
      const [state] = await query(readback);
      assert.equal(state.read_only, 'on');
      assert.equal(state.tables_and_views, tables);
      assert.equal(state.private_rls_tables, tables);
      assert.equal(state.routines, routines);
      assert.equal(state.authenticated_endpoints, endpoints);
      assert.equal(state.unexpected_access, 0);
      assert.equal(state.delivery_outbox, null);
      assert.equal(state.assignment_triggers, 0);
      assert.equal(state.helper_body, tables ? '9044018ddd104535b06da6e268e7dcc858e0e4f6bf2afc037f915b7444940f84' : null);
    } finally {
      await db.exec('rollback');
    }
  }
  async function rejected(sql, reason) {
    try {
      await assert.rejects(() => db.exec(sql), reason);
    } finally {
      await db.exec('rollback');
    }
  }

  await t.test('rejects the older Family Hub before creating anything', async () => {
    await rejected(calendar, /reviewed #258/);
    assert.equal(await scalar("select to_regclass('private.serve_teams') as result"), null);
  });
  await db.exec(await readFile(new URL('../../supabase/release/family-hub-calendar-forward-candidate.sql',
    import.meta.url), 'utf8'));
  const before = await unchanged();
  await verifyStage(0, 0, 0);
  await t.test('refuses a premature planner, an unknown signature and a failed calendar postcheck', async () => {
    await rejected(planner, /Unexpected Serve Teams function/);
    await db.exec('create function public.serve_upcoming() returns int language sql as $$ select 1 $$');
    await rejected(calendar, /Existing Serve Teams/);
    await db.exec('drop function public.serve_upcoming()');
    await rejected(calendar.replace('do $calendar$', 'grant select on private.serve_plans to anon; do $calendar$'),
      /Unexpected owner/);
    assert.equal(await scalar("select to_regclass('private.serve_teams') as result"), null);
  });

  await query(`with event as (
    insert into private.platform_events (organization_id, name, starts_at, ends_at, created_by, updated_by)
    values ($1,'Winter recital',now(),now() + interval '1 hour',$2,$2) returning id
  ) insert into private.platform_event_registrations
    (organization_id,event_id,household_id,person_id,status,updated_by)
    select $1,id,$3,$4,'registered',$2 from event`, [org, admin.user, households.Arden, child.person]);
  await query(`insert into private.person_serving_entries
      (organization_id, person_id, area, area_name, role, starts_at, created_by)
      values ($1,$2,'other','Welcome','Host',now() + interval '1 hour',$3)`, [org, parent.person, admin.user]);
  const original = await family(parent);
  assert.equal(original.upcoming_serving, undefined);
  assert.equal(original.members.find(m => m.id === child.person).events[0].name, 'Winter recital');

  await t.test('calendar preserves both functions, household events and individual schedules', async () => {
    await db.exec(calendar);
    await verifyStage(7, 1, 0);
    assert.deepEqual(await unchanged(), before);
    const { upcoming_serving: shifts, ...rest } = await family(parent);
    assert.deepEqual(rest, original);
    assert.equal(shifts.length, 1);
    assert.equal(shifts[0].team_name, 'Welcome');
    assert.equal(shifts[0].service_name, null);
    assert.deepEqual((await family(outsider)).upcoming_serving, []);
    assert.equal(await scalar('select count(*)::int as result from private.serve_assignments'), 0);
    assert.equal(await scalar("select to_regprocedure('public.serve_teams_context()') as result"), null);
    await rejected(calendar, /Existing Serve Teams/);
  });
  await t.test('the private helper and tables cannot be used directly by application roles', async () => {
    for (const role of ['anon', 'authenticated', 'service_role']) {
      for (const relation of ['serve_upcoming(null,null)', 'serve_assignments']) {
        await assert.rejects(() => as(parent.user, role, () => query('select * from private.' + relation)), { code: '42501' });
      }
    }
  });
  await t.test('planner refuses core privilege drift and rolls back without losing the calendar', async () => {
    await db.exec('grant execute on function private.serve_upcoming(uuid,uuid) to authenticated');
    await rejected(planner, /Unexpected Serve Teams function/);
    await db.exec('revoke execute on function private.serve_upcoming(uuid,uuid) from authenticated');
    await rejected(planner.replace('do $planner_postcheck$',
      'grant execute on function public.serve_member_context() to anon; do $planner_postcheck$'), /Unexpected Serve Teams/);
    assert.equal(await scalar("select to_regclass('private.serve_config') as result"), null);
    assert.equal((await family(parent)).upcoming_serving.length, 1);
  });
  await t.test('optional planner adds no sample records, notification triggers or delivery queue', async () => {
    await db.exec(planner);
    await verifyStage(13, 20, 6);
    await rejected(planner, /Unexpected Serve Teams function/);
    assert.deepEqual(await unchanged(), before);
    assert.equal(await scalar('select count(*)::int as result from private.serve_teams'), 0);
    assert.equal(await scalar("select to_regclass('private.serve_delivery_outbox') as result"), null);
    const context = await user(parent, 'select public.serve_member_context() as result');
    assert.deepEqual(context.map(c => c.slug), [syntheticTenant]);
    await assert.rejects(() => as(null, 'anon', () => query('select public.serve_member_context()')), { code: '42501' });
    await assert.rejects(() => serving(parent, 'save_team', { name: 'Unauthorized' }), { code: '42501' });
    await assert.rejects(() => serving(admin, 'snapshot', {}, otherOrg), { code: '42501' });
  });

  await t.test('a pending child and confirmed parent match the planner, member view and family month', async () => {
    const { positions, plans } = await configureSchedule(fixture);
    const assign = (actor, plan, position_id, confirmed) => serving(admin, 'assign',
      { plan_id: plan.id, position_id, person_id: actor.person, confirmed });
    const pending = await assign(child, plans[0], positions.vocals, false);
    const confirmed = await assign(parent, plans[1], positions.keys, true);
    const mine = actor => user(actor, 'select public.serve_member($1,null) as result', [org]);
    const snapshot = await serving(admin, 'snapshot',
      { start_date: fixture.month.start_date, end_date: fixture.month.end_date });
    assert.deepEqual(snapshot.assignments.map(a => a.id).sort(), [pending.id, confirmed.id].sort());
    const scheduled = (await family(parent)).upcoming_serving.filter(s => s.service_name);
    assert.deepEqual(scheduled.map(s => [s.position_name, s.state]), [['Vocals', 'pending'], ['Keys', 'confirmed']]);
    for (const [i, actor] of [child, parent].entries()) {
      const { assignments } = await mine(actor);
      assert.equal(assignments.length, 1);
      assert.equal(assignments[0].id, [pending.id, confirmed.id][i]);
      for (const key of ['service_name', 'position_name', 'starts_at', 'time_zone', 'state']) {
        assert.equal(scheduled[i][key], assignments[0][key]);
      }
      assert.equal(scheduled[i].service_name, 'Sunday Morning');
      assert.equal(scheduled[i].time_zone, 'America/Chicago');
    }
    assert.equal((await family(child)).upcoming_serving.length, 1);
    assert.deepEqual((await family(outsider)).upcoming_serving, []);
    await assert.rejects(() => user(outsider, 'select public.serve_member($1,$2) as result',
      [org, child.person]), { code: '42501' });
    await serving(child, 'respond', { assignment_id: pending.id, state: 'declined' });
    assert.deepEqual((await mine(child)).assignments, []);
    const final = await family(parent);
    assert.deepEqual(final.members, original.members);
    assert.deepEqual(final.upcoming_serving.filter(s => s.service_name), [scheduled[1]]);
    assert.equal(await scalar('select count(*)::int as result from private.serve_notices'), 0);
  });
});
