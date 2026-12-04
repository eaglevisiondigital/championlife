import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { migrationOrder } from './migration-order.mjs';

const db = new PGlite();
const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');
const query = (sql, args = []) => db.query(sql, args);
const scalar = async (sql, args = []) => (await query(sql, args)).rows[0].value;
const id = (n) => `10000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const firstAdmin = id(1);
const secondAdmin = id(2);
const staff = id(3);
const unverified = id(4);
const permissions = ['staff.manage', 'portal.manage', 'tags.read', 'people.read', 'people.create'];
const reason = 'Reviewed synthetic staff contact';

async function as(user, role = 'authenticated') {
  await db.exec('reset role');
  await query("select set_config('request.jwt.claim.sub', $1, false)", [user]);
  await db.exec(`set role ${role}`);
}

function bind(org, email = 'reviewed@example.test', firstName = 'Reviewed', lastName = 'Staff') {
  return scalar('select public.bind_reviewed_staff_identity($1, $2, $3, $4, $5) as value',
    [org, email, firstName, lastName, reason]);
}

function grantSnapshot() {
  return scalar(`select jsonb_agg(to_jsonb(g) order by organization_id, user_id, permission) as value
    from public.organization_staff_permissions g`);
}

function readIdentity(org) {
  return scalar(`select jsonb_build_object(
      'person_id', p.id, 'user_id', p.user_id, 'email', p.email, 'active', d.active and l.active,
      'dates_preserved', d.effective_at = '2020-01-01T00:00:00Z'::timestamptz
                         and d.expires_at = '2099-01-01T00:00:00Z'::timestamptz,
      'revision', d.revision, 'verification_note', l.verification_note
    ) as value
    from public.organization_staff_directory d
    join public.organization_people p on (p.organization_id, p.id, p.user_id) = (d.organization_id, d.person_id, d.user_id)
    join public.portal_account_links l on (l.organization_id, l.person_id, l.user_id) = (p.organization_id, p.id, p.user_id)
    where d.organization_id = $1 and d.user_id = $2`, [org, staff]);
}

function readAudit(org, person) {
  return scalar(`select jsonb_build_object(
      'people', (select jsonb_agg(jsonb_build_array(kind, actor_user_id, after_state->>'operation') order by kind)
        from public.organization_admin_events where organization_id = $1 and subject_id = $2),
      'portal', (select jsonb_agg(jsonb_build_array(e.kind, e.actor_user_id))
        from public.portal_admin_events e join public.portal_account_links l on l.id = e.subject_id
        where e.organization_id = $1 and l.person_id = $2)
    ) as value`, [org, person]);
}

try {
  await db.exec(read('fixtures/supabase-test-bootstrap.sql'));
  await db.exec(`alter table auth.users add column deleted_at timestamptz, add column banned_until timestamptz`);
  await db.exec(read('../../supabase/bootstrap/automatic-rls.sql'));
  for (const migration of migrationOrder) {
    await db.exec(read(`../../supabase/migrations/${migration}`));
  }
  await db.exec(read('../../supabase/release/reviewed-staff-identity-forward-candidate.sql'));

  const primary = await scalar(`select id as value from public.organizations where slug = 'champion-life'`);
  const secondary = await scalar(`select id as value from public.organizations where slug = 'sowgo'`);
  await query(`insert into auth.users (id, email, email_confirmed_at)
    values ($1, 'lead-a@example.test', now()), ($2, 'lead-b@example.test', now()),
           ($3, 'reviewed@example.test', now()), ($4, 'unverified@example.test', null)`,
  [firstAdmin, secondAdmin, staff, unverified]);
  for (const [org, actor] of [[primary, firstAdmin], [secondary, secondAdmin]]) {
    await query(`insert into public.organization_staff_directory (organization_id, user_id, display_name)
      values ($1, $2, 'Fixture Admin')`, [org, actor]);
    await query(`insert into public.organization_staff_permissions (organization_id, user_id, permission)
      select $1, $2, unnest($3::text[])`, [org, actor, permissions]);
  }
  await query(`insert into public.organization_staff_directory
      (organization_id, user_id, display_name, effective_at, expires_at, revision)
    values ($1, $2, 'Reviewed Staff', '2020-01-01T00:00:00Z', '2099-01-01T00:00:00Z', 4)`,
  [primary, staff]);
  await query(`insert into public.organization_staff_permissions (organization_id, user_id, permission)
    values ($1, $2, 'people.read')`, [primary, staff]);
  const initialGrants = await grantSnapshot();

  await as(staff);
  await assert.rejects(() => bind(primary), { code: '42501' });
  await as('', 'anon');
  await assert.rejects(() => bind(primary), { code: '42501' });
  await as('', 'service_role');
  await assert.rejects(() => bind(primary), { code: '42501' });
  await as(firstAdmin);
  await assert.rejects(() => bind(secondary), { code: '42501' });
  await assert.rejects(() => bind(primary, 'missing@example.test'), { code: '22023' });
  await assert.rejects(() => bind(primary, 'unverified@example.test'), { code: '22023' });
  await assert.rejects(() => bind(primary, 'lead-a@example.test', 'Fixture', 'Admin'), { code: '42501' });

  const primaryPerson = await bind(primary, ' REVIEWED@example.test ', ' Reviewed ', ' Staff ');
  await db.exec('reset role');
  assert.deepEqual(await readIdentity(primary), {
    person_id: primaryPerson, user_id: staff, email: 'reviewed@example.test', active: true,
    dates_preserved: true, revision: 5, verification_note: reason,
  });
  const beforeRetry = await readAudit(primary, primaryPerson);
  assert.deepEqual(beforeRetry, {
    people: [['person_created', firstAdmin, null], ['staff_access', firstAdmin, 'assignment']],
    portal: [['account_link', firstAdmin]],
  });
  assert.equal(await scalar(`select count(*)::int as value from public.organization_people
    where organization_id = $1 and user_id = $2`, [secondary, staff]), 0);
  assert.deepEqual(await grantSnapshot(), initialGrants);

  await as(firstAdmin);
  assert.equal(await bind(primary), primaryPerson);
  await assert.rejects(() => bind(primary, 'reviewed@example.test', 'Different'), { code: '23505' });
  await as(secondAdmin);
  const secondaryPerson = await bind(secondary);
  await db.exec('reset role');
  assert.notEqual(secondaryPerson, primaryPerson);
  assert.deepEqual(await readIdentity(secondary), {
    person_id: secondaryPerson, user_id: staff, email: 'reviewed@example.test', active: true,
    dates_preserved: false, revision: 1, verification_note: reason,
  });
  assert.deepEqual(await readAudit(secondary, secondaryPerson), {
    people: [['person_created', secondAdmin, null], ['staff_access', secondAdmin, 'assignment']],
    portal: [['account_link', secondAdmin]],
  });
  assert.equal((await readIdentity(primary)).revision, 5);
  assert.deepEqual(await readAudit(primary, primaryPerson), beforeRetry);
  assert.deepEqual(await grantSnapshot(), initialGrants);
  assert.equal(await scalar('select count(*)::int as value from public.organization_people'), 2);
  console.log('PASS reviewed staff identity chain, audit, organization isolation and rejection paths');
} finally {
  await db.close();
}
