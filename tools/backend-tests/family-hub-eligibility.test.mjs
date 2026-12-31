import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { PGlite } from '@electric-sql/pglite';
import { openServeFixture, syntheticTenant } from './serve-teams.fixture.mjs';

const readSQL = name => readFile(new URL('../../supabase/' + name, import.meta.url), 'utf8');

// Replay the real classroom-only migrations for installations without Serve Teams.
// Keep the same synthetic users, household links and verification checks in both runs.
async function classroomOnly() {
  const optional = new Set(await Promise.all([
    '20261206100000_global_propel_serve_teams.sql',
    '20261206100100_global_propel_serve_delivery.sql',
    '20261206102000_global_propel_serve_people.sql',
    '20261215170157_reconcile_classroom_and_serve_family_hub.sql',
    '20261230100100_serve_rotation.sql',
    '20261230100200_serve_swap.sql',
    '20261230100300_serve_attendance.sql',
  ].map(file => readSQL('migrations/' + file))));
  const db = new PGlite();
  return {
    exec: sql => optional.has(sql) ? Promise.resolve([]) : db.exec(sql),
    query: (...args) => db.query(...args),
    close: () => db.close(),
  };
}

for (const combined of [false, true]) {
  test('Family Hub eligibility ' + (combined ? 'with Serve Teams' : 'with legacy schedules'), async t => {
    const fixture = await openServeFixture({
      setupSchedule: false, database: combined ? undefined : await classroomOnly(),
    });
    const { db, query, scalar, as, serving, org, otherOrg, members, households } = fixture;
    t.after(() => db.close());
    const { admin, firstParent: parent, worshipLeader: spouse, worshipMember: child, pendingMember: other } = members;
    const household = households.Arden;
    const hub = (actor, tenant = syntheticTenant) => as(actor.user, 'authenticated', () =>
      scalar('select public.family_hub($1) as result', [tenant]));
    const read = async actor => (await hub(actor)).find(row => row.id === household);
    const adminQuery = (sql, values) => as(admin.user, 'postgres', () => query(sql, values));
    const setActive = (actor, active) => adminQuery(`update public.household_members set active = $4
      where organization_id = $1 and household_id = $2 and person_id = $3`, [org, household, actor.person, active]);
    const permissions = () => query(`select p.oid::regprocedure::text as signature,
        p.proowner, p.proacl::text, p.prosecdef
      from pg_proc p where p.oid in ('public.family_hub(text)'::regprocedure,
        'private.family_hub(text)'::regprocedure) order by signature`);

    const before = await permissions();
    assert.equal(before.length, 2);
    assert.equal(await scalar("select to_regclass('private.serve_memberships') is not null as result"), combined);
    assert.equal(await scalar("select to_regprocedure('private.serve_upcoming(uuid,uuid)') is not null as result"), combined);
    await db.exec(await readSQL('release/family-hub-calendar-forward-candidate.sql'));

    await t.test('existing permissions and account boundaries stay in force', async () => {
      assert.deepEqual(await permissions(), before);
      await assert.rejects(() => hub(parent, otherOrg), { code: '42501' });
      await assert.rejects(() => as(null, 'anon', () =>
        query('select public.family_hub($1)', [org])), { code: '42501' });
      await assert.rejects(() => as(parent.user, 'authenticated', () =>
        query('select * from private.member_intake_spouses')), { code: '42501' });
      assert.deepEqual(await hub(parent, org), await hub(parent));
    });

    await adminQuery(`update public.household_members set is_family_manager = false
      where organization_id = $1 and household_id = $2 and person_id = $3`, [org, household, spouse.person]);
    await t.test('a manager qualifies with a child, a child and an unlinked adult do not', async () => {
      assert.equal((await read(parent)).family_hub_eligible, true);
      assert.equal((await read(child)).family_hub_eligible, false);
      const unrelated = await read(spouse);
      assert.equal(unrelated.family_hub_eligible, false);
      assert.deepEqual(unrelated.members.map(member => member.id), [spouse.person]);
      assert.deepEqual(unrelated.members[0].events, []);
      assert.deepEqual(unrelated.members[0].serving, []);
    });

    await query(`insert into private.member_intake_spouses
      (organization_id, household_id, primary_person_id, spouse_person_id) values ($1,$2,$3,$4)`,
      [org, household, parent.person, spouse.person]);
    await adminQuery(`insert into public.household_members (organization_id, household_id, person_id, relationship)
      values ($1,$2,$3,'adult')`, [org, household, other.person]);
    for (const actor of [parent, spouse]) {
      await query(`with event as (
        insert into private.platform_events (organization_id, name, starts_at, ends_at, created_by, updated_by)
        values ($1,$2,now(),now() + interval '1 hour',$3,$3) returning id
      ) insert into private.platform_event_registrations
        (organization_id,event_id,household_id,person_id,status,updated_by)
        select $1,id,$4,$5,'registered',$3 from event`, [org, actor.firstName + ' class', admin.user, household, actor.person]);
    }
    await t.test('a linked spouse with children qualifies without gaining manager access', async () => {
      const own = await read(spouse);
      assert.equal(own.family_hub_eligible, true);
      assert.equal(own.is_family_manager, false);
      assert.deepEqual(own.members.map(member => member.id), [spouse.person]);
      assert.deepEqual(own.members[0].events.map(event => event.name), ['Casey class']);
      assert.equal((await read(other)).family_hub_eligible, false);
      for (const key of ['giving_totals', 'home_address', 'anniversary', 'marital_status']) {
        assert.equal(Object.hasOwn(own, key), false);
      }
      assert.doesNotMatch(JSON.stringify(own), /Riley|Rowan/);
    });

    await setActive(child, false);
    await t.test('the last active child leaving removes eligibility for both non-serving adults', async () => {
      assert.equal((await read(parent)).family_hub_eligible, false);
      const own = await read(spouse);
      assert.equal(own.family_hub_eligible, false);
      assert.deepEqual(own.members[0].events, []);
    });

    await query(`insert into private.person_serving_entries
      (organization_id, person_id, area, area_name, role, starts_at, created_by)
      values ($1,$2,'other','Welcome','Host',now() - interval '1 day',$3)`, [org, parent.person, admin.user]);
    await t.test('recorded service qualifies the linked spouse without a future shift and stays private', async () => {
      const own = await read(spouse);
      assert.equal(own.family_hub_eligible, true);
      assert.equal((await read(other)).family_hub_eligible, false);
      assert.deepEqual(own.members[0].serving, []);
      assert.deepEqual(own.upcoming_serving ?? [], []);
      assert.doesNotMatch(JSON.stringify(own), /Welcome|Host|Riley/);
      const manager = await read(parent);
      assert.equal(manager.family_hub_eligible, false);
      assert.equal(manager.members.find(member => member.is_viewer).serving[0].role, 'Host');
    });

    await t.test('a revoked account link or inactive spouse cannot qualify the viewer', async () => {
      const account = active => query(`update public.portal_account_links set active = $3
        where organization_id = $1 and person_id = $2`, [org, parent.person, active]);
      await account(false);
      assert.equal((await read(spouse)).family_hub_eligible, false);
      await assert.rejects(() => hub(parent), { code: '42501' });
      await account(true);
      assert.equal((await read(spouse)).family_hub_eligible, true);
      await setActive(parent, false);
      assert.equal((await read(spouse)).family_hub_eligible, false);
      assert.deepEqual(await hub(parent), []);
      await setActive(parent, true);
    });

    if (!combined) return;
    await t.test('current membership or leadership qualifies a linked spouse without a booked shift', async () => {
      const { id: team } = await serving(admin, 'save_team', { name: 'Music', leader_id: admin.person });
      const { id: position } = await serving(admin, 'save_position', { team_id: team, name: 'Keys', needed_count: 1 });
      const membership = active => serving(admin, 'set_membership', {
        position_id: position, person_id: spouse.person, active,
      });
      const leader = active => serving(admin, 'set_leader', { team_id: team, person_id: spouse.person, active });
      assert.equal((await read(parent)).family_hub_eligible, false);
      await membership(true);
      assert.equal((await read(parent)).family_hub_eligible, true);
      await membership(false);
      assert.equal((await read(parent)).family_hub_eligible, false);
      await leader(true);
      assert.equal((await read(parent)).family_hub_eligible, true);
      await leader(false);
      assert.equal((await read(parent)).family_hub_eligible, false);
    });
  });
}
