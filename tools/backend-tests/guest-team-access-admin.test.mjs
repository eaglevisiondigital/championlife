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
  await db.exec('alter table auth.users add column deleted_at timestamptz, add column banned_until timestamptz');
  await db.exec(read('supabase/bootstrap/automatic-rls.sql'));
  for (const file of readdirSync(new URL('supabase/migrations/', root)).filter(f => f.endsWith('.sql')).sort()) {
    await db.exec(read('supabase/migrations/' + file));
  }

  const org = (await one("select id from public.organizations where slug='champion-life'")).id;
  const other = (await one("select id from public.organizations where slug='sowgo'")).id;
  const owner = await user('owner');
  const manager = await user('tag-manager');
  const admin = await user('staff-admin');
  const tagKeys = ['people.read', 'tags.read', 'tags.manage', 'portal.manage'];
  for (const [tenant, id, keys] of [
    [org, owner, (await one('select private.staff_permission_keys() as keys')).keys],
    [org, admin, [...tagKeys, 'staff.manage']], [org, manager, tagKeys],
    [other, manager, [...tagKeys, 'staff.manage']]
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
  const assign = (tuple = target) => one('insert into public.organization_person_tags(organization_id,person_id,tag_id) values ($1,$2,$3) returning id,active,revision', tuple);
  const toggle = (id, active) => query(`update public.organization_person_tags set active=$5
    where organization_id=$1 and person_id=$2 and tag_id=$3 and id=$4 and active<>$5 returning id,active,revision`, [...target, id, active]);

  await actor(manager);
  assert.equal((await roster()).length, 3, 'before the candidate tag authority alone opened the roster');
  await actor();
  await db.exec(read('supabase/release/guest-team-access-admin-forward-candidate.sql'));
  await db.exec('set role anon');
  await assert.rejects(roster, { code: '42501' });
  await actor(manager);
  assert.deepEqual(await roster(), [], 'admin in another tenant is not admin here');
  await assert.rejects(assign(), { code: '42501' });
  assert.equal((await assign([org, first.person, ordinary])).active, true, 'ordinary tag permissions unchanged');
  await actor(first.id);
  assert.deepEqual(await context(), []);
  await actor(owner);
  assert.deepEqual(await context(), [], 'owner has no guest dashboard');
  const initial = await roster();
  assert.equal(initial.length, 3);
  assert.equal(initial.find(entry => entry.person_id === first.person).active, false);
  const grant = await assign();
  assert.equal(grant.active, true);
  assert.equal(grant.revision, 1);
  await actor(first.id);
  assert.equal((await context())[0].id, org);
  assert.deepEqual(await roster(), [], 'guest membership never grants administration');
  await actor(manager);
  assert.deepEqual(await toggle(grant.id, false), [], 'direct removal denied to tag manager');
  await actor(admin);
  assert.deepEqual(await context(), [], 'the administrator also lacks a guest tag');
  assert.deepEqual(await toggle(grant.id, false), [{ id: grant.id, active: false, revision: 2 }]);
  await actor(first.id);
  assert.deepEqual(await context(), [], 'removal immediately ends guest access');
  await actor(manager);
  assert.deepEqual(await toggle(grant.id, true), [], 'direct reactivation denied');
  await actor(admin);
  assert.deepEqual(await toggle(grant.id, true), [{ id: grant.id, active: true, revision: 3 }]);
  assert.deepEqual(await toggle(grant.id, true), [], 'stale duplicate change has no effect');
  await assert.rejects(query('delete from public.organization_person_tags where id=$1', [grant.id]), { code: '42501' });
  await actor();
  const events = await query(`select actor_user_id,kind,source from public.organization_tag_events
    where organization_id=$1 and subject_id=$2 order by (after_state->>'revision')::int`, [org, grant.id]);
  assert.deepEqual(events, [
    { actor_user_id: owner, kind: 'tag_assigned', source: 'staff' },
    { actor_user_id: admin, kind: 'tag_removed', source: 'staff' },
    { actor_user_id: admin, kind: 'tag_assigned', source: 'staff' }
  ]);

  // The separate account operator still works, without enlarging the editor's roster.
  const outside = await provision('lynn-breyfogle');
  await actor(owner);
  assert.equal((await roster()).length, 3);
  assert.deepEqual(await query('update public.organization_person_tags set active=false where organization_id=$1 and person_id=$2 and tag_id=$3 returning id',
    [org, outside.person, tag]), []);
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
  console.log('PASS Guest Team Access forward candidate (PGlite). Untagged owner and staff admin, scoped roster, insert/removal/reactivation, audit, denied direct writes and unchanged ordinary tags and provisioning.');
} finally {
  await db.close();
}
