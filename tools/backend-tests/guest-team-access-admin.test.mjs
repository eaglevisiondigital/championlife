// Disposable database only. No hosted connection, Auth session or mail delivery.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';

const db = new PGlite();
const root = new URL('../../', import.meta.url);
const read = name => readFileSync(new URL(name, root), 'utf8');
const query = async (sql, params = []) => (await db.query(sql, params)).rows;
const one = async (...args) => (await query(...args))[0];
const roster = () => query('select * from public.guest_team_access_roster()');
const context = async () => (await one('select public.guest_team_context() as areas')).areas;
async function actor(id = '') {
  await db.exec('reset role');
  await query("select set_config('request.jwt.claim.sub', $1, false)", [id]);
  if (id) await db.exec('set role authenticated');
}
async function user(key) {
  const id = randomUUID();
  await query('insert into auth.users(id,email,email_confirmed_at) values ($1,$2,now())', [id, key + '@example.test']);
  return id;
}

try {
  await db.exec(read('tools/backend-tests/fixtures/supabase-test-bootstrap.sql'));
  await db.exec(read('supabase/bootstrap/automatic-rls.sql'));
  for (const file of readdirSync(new URL('supabase/migrations/', root)).filter(f => f.endsWith('.sql')).sort()) {
    await db.exec(read('supabase/migrations/' + file));
  }

  const org = (await one("select id from public.organizations where slug='champion-life'")).id;
  const other = (await one("select id from public.organizations where slug='sowgo'")).id;
  const owner = await user('owner');
  const manager = await user('tag-manager');
  const admin = await user('staff-admin');
  const otherAdmin = await user('other-admin');
  const tagKeys = ['people.read', 'tags.read', 'tags.manage', 'portal.manage'];
  const adminKeys = [...tagKeys, 'staff.manage'];
  for (const [tenant, id, keys] of [
    [org, owner, (await one('select private.staff_permission_keys() as keys')).keys],
    [org, admin, adminKeys], [org, manager, tagKeys],
    [other, manager, adminKeys], [other, otherAdmin, adminKeys]
  ]) {
    await query("insert into public.organization_staff_directory(organization_id,user_id,display_name) values ($1,$2,'Synthetic staff')", [tenant, id]);
    await query('insert into public.organization_staff_permissions(organization_id,user_id,permission) select $1,$2,unnest($3::text[])',
      [tenant, id, keys]);
  }

  const provision = async key => {
    const id = await user(key);
    await db.exec('set role service_role');
    const { result } = await one("select public.guest_staff_access($1,'champion-life',$2,$3,null,true) as result",
      [key, key + '@example.test', owner]);
    assert.equal(result.guest_team_access, true);
    await actor();
    const person = await one('select id from public.organization_people where organization_id=$1 and user_id=$2', [org, id]);
    return { id, person: person.id };
  };
  const first = await provision('tania-deer');
  await provision('roddy-shaffer');
  await provision('danielle-shaffer');
  const { tag_id: tag } = await one("select tag_id from private.guest_staff_access_tags where organization_id=$1 and access_key='guest_team'", [org]);
  const { id: ordinary, department_id: department } = await one("select id,department_id from public.organization_tags where organization_id=$1 and name='First-Time Guest'", [org]);
  // Model a linked, verified roster member who has never received the access tag.
  const target = [org, first.person, tag];
  await query('delete from public.organization_person_tags where organization_id=$1 and person_id=$2 and tag_id=$3', target);
  const allowed = async (tuple = target) => (await one('select public.guest_team_assignment_allowed($1,$2,$3) as ok', tuple)).ok;
  const assign = (tuple = target) => one('insert into public.organization_person_tags(organization_id,person_id,tag_id) values ($1,$2,$3) returning id,active,revision', tuple);
  const toggle = (id, active, tuple = target) => query(`update public.organization_person_tags set active=$5
    where organization_id=$1 and person_id=$2 and tag_id=$3 and id=$4 and active<>$5 returning id,active,revision`, [...tuple, id, active]);

  await actor(manager);
  assert.equal((await roster()).length, 3, 'the Dec 13 migration let the tag manager read the roster');
  await actor();
  await db.exec(read('tools/backend-tests/fixtures/guest-team-access-production.sql'));
  const candidate = read('supabase/release/guest-team-access-admin-forward-candidate.sql');

  // Each simulated drift and failed install share a transaction. Restore the capture each time.
  async function expectRefusal(drift) {
    await db.exec('begin; ' + drift);
    try {
      await assert.rejects(db.exec(candidate), { code: 'P0001' }, drift);
    } finally {
      await db.exec('rollback');
    }
  }
  const functionState = signature => one(`select md5(prosrc) as hash, pg_get_functiondef(oid) as ddl,
    proowner, proacl::text from pg_proc where oid = $1::regprocedure`, [signature]);
  const functions = new Map();
  for (const [signature, expected] of [
    ['public.guest_team_access_roster()', '3a64d848f6c5d555453c785560a116e7'],
    ['private.guest_team_access_roster()', '222df01c866216701bdad25cf3c9b799'],
    ['private.guest_team_assignment_allowed(uuid,uuid,uuid)', 'aece7dfef90c65a8b8db5b2aa4717d8b']
  ]) {
    const state = await functionState(signature);
    assert.equal(state.hash, expected, signature);
    functions.set(signature, state);
    await expectRefusal(state.ddl.replace('$function$', '$function$/* drift */'));
  }
  await expectRefusal('alter table public.organization_person_tags disable row level security');
  await expectRefusal('alter policy guest_team_assignment_insert on public.organization_person_tags with check (true)');
  await expectRefusal('alter policy guest_team_assignment_update on public.organization_person_tags using (true)');

  await actor(manager);
  assert.deepEqual(await roster(), [], 'the captured production roster already requires staff.manage here');
  await assert.rejects(assign(), { code: '42501' });
  await actor(admin);
  const captured = await roster();
  assert.equal(captured.length, 3);
  assert.equal(captured.find(entry => entry.person_id === first.person).active, false);

  await actor();
  const policies = () => query(`select * from pg_policies where schemaname = 'public'
    and tablename = 'organization_person_tags' order by policyname`);
  const originalPolicies = await policies();
  await db.exec(candidate);
  for (const [signature, state] of functions) {
    assert.deepEqual(await functionState(signature), state, signature);
  }
  assert.deepEqual(await policies(), originalPolicies, 'the candidate preserves every assignment policy');
  const helper = 'public.guest_team_assignment_allowed(uuid,uuid,uuid)';
  assert.deepEqual(await one(`select prosecdef as definer, has_function_privilege('anon', oid, 'execute') as anon,
    has_function_privilege('service_role', oid, 'execute') as service,
    has_function_privilege('authenticated', oid, 'execute') as authenticated
    from pg_proc where oid = $1::regprocedure`, [helper]),
    { definer: false, anon: false, service: false, authenticated: true });
  await db.exec('set role anon');
  await assert.rejects(roster, { code: '42501' });
  await assert.rejects(allowed(), { code: '42501' });
  const ordinaryTarget = [org, first.person, ordinary];
  await actor(otherAdmin);
  assert.deepEqual(await roster(), [], 'staff admin in another tenant cannot read this roster');
  assert.equal(await allowed(), false);
  await assert.rejects(assign(), { code: '42501' });
  assert.equal(await allowed(ordinaryTarget), true, 'ordinary tags pass through the guest restriction');
  await assert.rejects(assign(ordinaryTarget), { code: '42501' }, 'base RLS still denies a foreign admin');
  await actor(manager);
  assert.deepEqual(await roster(), [], 'local tag authority cannot combine with staff.manage in another tenant');
  assert.equal(await allowed(), false);
  await assert.rejects(assign(), { code: '42501' });
  assert.equal(await allowed(ordinaryTarget), true);
  const badge = await assign(ordinaryTarget);
  assert.equal(badge.active, true, 'ordinary tag insert still works');
  assert.deepEqual(await toggle(badge.id, false, ordinaryTarget), [{ id: badge.id, active: false, revision: 2 }]);
  assert.deepEqual(await toggle(badge.id, true, ordinaryTarget), [{ id: badge.id, active: true, revision: 3 }]);
  await actor(first.id);
  assert.deepEqual(await context(), []);
  await actor(owner);
  assert.deepEqual(await context(), [], 'owner has no guest dashboard');
  assert.deepEqual(await roster(), captured);
  await actor(admin);
  assert.deepEqual(await context(), [], 'staff admin needs no guest tag');
  assert.deepEqual(await roster(), captured, 'the candidate preserves every captured roster row and its order');
  assert.equal(await allowed(), true);
  const grant = await assign();
  assert.equal(grant.active, true);
  assert.equal(grant.revision, 1);
  await actor(first.id);
  assert.equal((await context())[0].id, org);
  assert.deepEqual(await roster(), [], 'guest membership never grants administration');
  await actor(otherAdmin);
  assert.deepEqual(await toggle(grant.id, false), [], 'another tenant cannot remove a grant');
  await actor(manager);
  assert.deepEqual(await toggle(grant.id, false), [], 'direct removal denied to tag manager');
  await actor(admin);
  assert.deepEqual(await toggle(grant.id, false), [{ id: grant.id, active: false, revision: 2 }]);
  await actor(first.id);
  assert.deepEqual(await context(), [], 'removal immediately ends guest access');
  await actor(manager);
  assert.deepEqual(await toggle(grant.id, true), [], 'direct reactivation denied');
  await actor(admin);
  assert.deepEqual(await toggle(grant.id, true), [{ id: grant.id, active: true, revision: 3 }]);
  assert.deepEqual(await toggle(grant.id, true), [], 'stale duplicate change has no effect');
  await assert.rejects(query('delete from public.organization_person_tags where id=$1', [grant.id]), { code: '42501' });
  await actor(first.id);
  assert.equal((await context())[0].id, org, 'reactivation restores guest access');
  await actor();
  const events = await query(`select actor_user_id,kind,source from public.organization_tag_events
    where organization_id=$1 and subject_id=$2 order by (after_state->>'revision')::int`, [org, grant.id]);
  assert.deepEqual(events, [
    { actor_user_id: admin, kind: 'tag_assigned', source: 'staff' },
    { actor_user_id: admin, kind: 'tag_removed', source: 'staff' },
    { actor_user_id: admin, kind: 'tag_assigned', source: 'staff' }
  ]);

  // The separate account operator still works, without enlarging the editor's roster.
  const outside = await provision('lynn-breyfogle');
  await actor(owner);
  assert.equal((await roster()).length, 3);
  assert.equal(await allowed([org, outside.person, tag]), false);
  assert.deepEqual(await query('update public.organization_person_tags set active=false where organization_id=$1 and person_id=$2 and tag_id=$3 returning id',
    [org, outside.person, tag]), []);
  for (const key of tagKeys) {
    await actor();
    await db.exec('begin');
    await query('update public.organization_staff_permissions set revoked_at=now() where organization_id=$1 and user_id=$2 and permission=$3',
      [org, admin, key]);
    await actor(admin);
    assert.deepEqual(await roster(), [], `staff.manage without ${key} cannot open the roster`);
    assert.equal(await allowed(), false);
    assert.deepEqual(await toggle(grant.id, false), []);
    await db.exec('rollback');
  }
  for (const [clause, args] of [
    ['department_ids=array[$3::uuid]', [department]],
    ["department_ids=null,effective_at=now()-interval '2 days',expires_at=now()-interval '1 day'", []],
    ['expires_at=null,revoked_at=now()', []]
  ]) {
    await actor();
    await query(`update public.organization_staff_permissions set ${clause} where organization_id=$1 and user_id=$2 and permission='staff.manage'`,
      [org, admin, ...args]);
    await actor(admin);
    assert.deepEqual(await roster(), []);
    assert.deepEqual(await toggle(grant.id, false), [], 'scoped, expired or revoked authority cannot remove a grant');
  }
  await actor();
  await query("update auth.users set banned_until=now()+interval '1 hour' where id=$1", [owner]);
  await actor(owner);
  assert.deepEqual(await roster(), []);
  assert.deepEqual(await toggle(grant.id, false), []);
  await actor();
  await query("update auth.users set banned_until=now()-interval '1 hour' where id=$1", [owner]);
  await actor(owner);
  assert.equal((await roster()).length, 3, 'an expired ban no longer blocks access');
  await actor();
  await query('update auth.users set deleted_at=now() where id=$1', [owner]);
  await actor(owner);
  assert.deepEqual(await roster(), [], 'a deleted caller cannot administer guest access');
  assert.deepEqual(await toggle(grant.id, false), []);
  console.log('PASS Guest Team Access candidate on the captured roster (PGlite). Untagged admin assignment, removal, reactivation and audit. Incomplete grants and cross-tenant writes denied. Ordinary tags and provisioning preserved.');

  // Reproduce the full-access account with a staff link but no roster entry
  // or Guest Team Access tag, using only the disposable identities above.
  await actor();
  await query('update auth.users set deleted_at=null where id=$1', [owner]);
  const david = await provision('david-fowler');
  const davidTarget = [org, david.person, tag];
  await query('delete from private.guest_staff_roster where organization_id=$1 and person_id=$2', [org,david.person]);
  await query('delete from public.organization_person_tags where organization_id=$1 and person_id=$2 and tag_id=$3', davidTarget);
  const previous = randomUUID();
  await query("insert into private.guest_delivery_events (id,organization_id,kind,title,href) values ($1,$2,'first-visit','DTTEST','/staff-guests.html#first-time')", [previous, org]);
  await query("insert into private.guest_delivery_targets(event_id,recipient_key,channel) values ($1,'david-fowler','email'),($1,'lauren-mulgrew','email')", [previous]);
  await actor(david.id);
  assert.deepEqual(await context(), []);
  assert.equal((await roster()).length, 3);
  assert.equal(await allowed(davidTarget), false);
  await actor();
  await db.exec(read('supabase/release/guest-card-followup-roster.sql'));
  const link = read('supabase/release/guest-card-followup-link.sql');
  await query("select set_config('guest_repair.roster_key','david-fowler',false)");
  await query("select set_config('guest_repair.email','lynn-breyfogle@example.test',false)");
  await assert.rejects(db.exec(link), { code: 'P0002' });
  await db.exec('rollback');
  await query("select set_config('guest_repair.email','david-fowler@example.test',false)");
  await db.exec(link);
  await db.exec(link);
  assert.deepEqual(await query("select recipient_key,state from private.guest_delivery_targets where event_id=$1 order by recipient_key",[previous]),
    [{recipient_key:'david-fowler',state:'held'},{recipient_key:'lauren-mulgrew',state:'pending'}]);
  await actor(manager);
  assert.deepEqual(await roster(), []);
  await assert.rejects(assign(davidTarget), { code: '42501' });
  await actor(owner);
  assert.equal(await allowed(davidTarget), true);
  assert.equal((await roster()).find(r=>r.person_id===david.person).active,false);
  const access = await assign(davidTarget);
  await actor(david.id);
  assert.equal((await context())[0].id, org);
  assert.ok(Array.isArray((await one('select public.guest_flow_dashboard($1) as board',[org])).board.guests));
  assert.equal((await roster()).filter(r=>r.active).length,5);
  await actor(owner);
  await toggle(access.id, false, davidTarget);
  await actor(david.id);
  assert.deepEqual(await context(), []);
  await assert.rejects(one('select public.guest_flow_dashboard($1)',[org]), { code:'42501' });
  console.log('PASS Reviewed staff linkage, prior notice hold, dashboard access and revocation.');
} finally {
  await db.close();
}
