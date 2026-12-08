import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { nmiMigrationOrder } from './migration-order.mjs';

const db = new PGlite();
const root = new URL('../../', import.meta.url);
const read = path => readFileSync(new URL(path, root), 'utf8');
const query = (sql, parameters = []) => db.query(sql, parameters);
const value = async (sql, parameters) => (await query(sql, parameters)).rows[0]?.value;

async function as(user = '', role = 'postgres') {
  await db.exec('reset role');
  await query("select set_config('request.jwt.claim.sub', $1, false)", [user]);
  if (role !== 'postgres') await db.exec(`set role ${role}`);
}

async function account(name, { verified = true, active = true } = {}) {
  const id = randomUUID();
  const email = `${name}@example.test`;
  await query(`insert into auth.users (id, email, email_confirmed_at, banned_until) values
    ($1, $2, case when $3::boolean then now() end, case when not $4::boolean then now() + interval '1 day' end)`,
  [id, email, verified, active]);
  return { id, email };
}

function person(org, owner, firstName, email) {
  return value(`insert into public.organization_people (organization_id, user_id, first_name, last_name, email)
    values ($1, $2, $3, 'Fixture', $4) returning id as value`, [org, owner, firstName, email]);
}

function portal(org, personId, user, active = true) {
  return query(`insert into public.portal_account_links (organization_id, person_id, user_id, active, verification_note)
    values ($1, $2, $3, $4, 'Preview fixture account verification')`, [org, personId, user.id, active]);
}

const reason = 'Reviewed ownership of synthetic Contact and Auth account';
const resolve = (org, user) => value('select private.tenant_dashboard_person($1, $2) as value', [org, user.id]);
const review = (org, user) => value('select public.tenant_identity_review($1, $2) as value', [org, user.id]);
const bind = (org, user, personId, email = user.email) => value(`select
  public.bind_reviewed_tenant_identity($1, $2, $3, $4, 'Created', 'Fixture', $5) as value`,
[org, user.id, email, personId, reason]);

try {
  await db.exec(read('tools/backend-tests/fixtures/supabase-test-bootstrap.sql'));
  await db.exec('alter table auth.users add column deleted_at timestamptz, add column banned_until timestamptz');
  await db.exec(read('supabase/bootstrap/automatic-rls.sql'));
  for (const file of nmiMigrationOrder) await db.exec(read(`supabase/migrations/${file}`));
  await db.exec(read('supabase/release/tenant-identity-forward-candidate.sql'));

  const church = await value("select id as value from public.organizations where slug = 'champion-life'");
  const other = await value("select id as value from public.organizations where slug = 'sowgo'");
  const reviewer = await account('reviewer');
  const member = await account('member');
  const partner = await account('partner');
  const conflict = await account('conflict');
  const secondOwner = await account('other-owner');
  const revocation = await account('revoked');
  const unverified = await account('unverified', { verified: false });
  const banned = await account('banned', { active: false });
  const fresh = await account('created');
  const duplicate = await account('duplicate');
  await account('DUPLICATE');

  await query(`insert into public.organization_staff_directory (organization_id, user_id, display_name)
    values ($1, $2, 'Synthetic Identity Reviewer')`, [church, reviewer.id]);
  await query(`insert into public.organization_staff_permissions (organization_id, user_id, permission)
    select $1, $2, unnest(array['staff.manage', 'portal.manage', 'tags.read', 'people.read', 'people.create',
      'people.update', 'households.read', 'households.manage'])`, [church, reviewer.id]);
  await query(`insert into public.organization_staff_directory
    (organization_id, user_id, display_name, revision, effective_at, expires_at)
    values ($1, $2, 'Synthetic Legacy Staff', 4, '2020-01-01', '2030-01-01')`, [church, member.id]);
  await query(`insert into public.organization_staff_permissions (organization_id, user_id, permission)
    values ($1, $2, 'people.read')`, [church, member.id]);

  await as(reviewer.id);
  const existing = await person(church, null, 'Membership', member.email);
  const sameEmailDifferentContact = await person(church, null, 'Another Contact', member.email);
  const partnerPerson = await person(church, null, 'Partner', null);
  const conflictPerson = await person(church, conflict.id, 'Conflict', conflict.email);
  const conflictingPortal = await person(church, secondOwner.id, 'Separate Contact', secondOwner.email);
  const revokedPerson = await person(church, revocation.id, 'Revoked', revocation.email);
  const bannedPerson = await person(church, banned.id, 'Banned', banned.email);
  await person(church, null, 'Duplicate', duplicate.email);
  const household = await value(`insert into public.households (organization_id, name)
    values ($1, 'Fixture Household') returning id as value`, [church]);
  await query(`insert into public.household_members (organization_id, household_id, person_id, relationship)
    values ($1, $2, $3, 'adult')`, [church, household, existing]);
  await portal(church, partnerPerson, partner);
  await portal(church, conflictingPortal, conflict);
  await portal(church, revokedPerson, revocation, false);
  await portal(church, bannedPerson, banned);

  assert.equal(await resolve(church, partner), partnerPerson, 'existing exact reviewed partner link is recognized');
  assert.equal(await resolve(other, partner), null, 'the same verified account cannot cross tenant boundaries');
  assert.equal(await resolve(church, conflict), null, 'disagreeing Person links do not admit the account');
  assert.equal(await resolve(church, banned), null, 'a banned account cannot use an otherwise valid link');
  assert.equal(await resolve(church, revocation), null, 'revoked portal links do not admit the account');

  await as('', 'anon');
  await assert.rejects(() => review(church, member), { code: '42501' });
  await as('', 'service_role');
  await assert.rejects(() => bind(church, member, existing), { code: '42501' });
  await as(member.id, 'authenticated');
  await assert.rejects(() => resolve(church, partner), { code: '42501' });
  await assert.rejects(() => review(church, partner), { code: '42501' });
  await assert.rejects(() => bind(church, member, existing), { code: '42501' });

  await as(reviewer.id, 'authenticated');
  await assert.rejects(() => review(other, member), { code: '42501' });
  await assert.rejects(() => bind(church, reviewer, null), { code: '42501' });
  await assert.rejects(() => bind(church, member, existing, 'wrong@example.test'), { code: '22023' });
  await assert.rejects(() => bind(church, unverified, null), { code: '22023' });
  await assert.rejects(() => bind(church, duplicate, null), { code: '22023' });
  await assert.rejects(() => bind(church, conflict, conflictPerson), { code: '23505' });
  await assert.rejects(() => bind(church, revocation, revokedPerson), { code: '42501' });
  await assert.rejects(() => bind(church, member, null), { code: '23505' });
  assert.deepEqual((await review(church, conflict)).issues,
    ['different_person_anchors', 'anchor_claimed_by_another_account']);
  assert.deepEqual((await review(church, member)).issues,
    ['no_person_anchor', 'multiple_contacts_with_email', 'missing_person_user_link', 'missing_portal_link', 'missing_staff_person']);
  assert.deepEqual(await review(church, unverified), await review(church, { id: randomUUID() }),
    'the reviewer cannot distinguish unknown Auth records from other accounts without tenant evidence');
  assert.ok((await review(church, duplicate)).issues.includes('duplicate_confirmed_auth_email'));
  assert.equal(await bind(church, member, existing), existing);
  assert.equal(await bind(church, member, existing), existing, 'retry retains the original canonical Person');
  assert.equal(await bind(church, partner, partnerPerson), partnerPerson, 'reviewed legacy portal can be backfilled');
  const created = await bind(church, fresh, null);
  assert.deepEqual(await review(church, member), {
    person_ids: [existing], matching_contact_ids: [existing, sameEmailDifferentContact].sort(),
    issues: ['multiple_contacts_with_email'], dashboard_person_id: existing,
  });

  await as();
  assert.equal(await resolve(church, member), existing);
  assert.equal(await resolve(church, fresh), created);
  assert.equal(await value('select user_id as value from public.organization_people where id = $1',
    [sameEmailDifferentContact]), null, 'the other CRM row is never merged or modified');
  assert.equal(await value('select person_id as value from public.household_members where household_id = $1',
    [household]), existing, 'existing household stays on its reviewed Person');
  assert.deepEqual(await value(`select jsonb_build_object('revision', revision, 'person', person_id,
    'original_dates', effective_at = '2020-01-01'::timestamptz and expires_at = '2030-01-01'::timestamptz) as value
    from public.organization_staff_directory where (organization_id, user_id) = ($1, $2)`, [church, member.id]),
  { revision: 5, person: existing, original_dates: true });
  assert.equal(await value(`select count(*)::int as value from public.organization_staff_permissions
    where (organization_id, user_id) = ($1, $2) and permission = 'people.read' and revoked_at is null`,
  [church, member.id]), 1);
  assert.equal(await value(`select count(*)::int as value from public.portal_admin_events e
    join public.portal_account_links l on l.id = e.subject_id
    where e.actor_user_id = $1 and l.person_id = $2 and e.after_state->>'verification_note' = $3`,
  [reviewer.id, existing, reason]), 1, 'review is attributed to the staff operator once');
  assert.equal(await value('select count(*)::int as value from private.member_intake_write_context'), 0);
  console.log('PASS tenant identity review, legacy Partner Portal proof, existing household, staff scope, revocation, and isolation');
} finally {
  await db.close();
}
