import assert from 'node:assert/strict';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { localPostgres } from './local-postgres.mjs';
import { nmiMigrationOrder, partnerPlatformMigrationOrder, reportsMigrationOrder, tenantMigrationOrder } from './migration-order.mjs';
import { verifyTenantLegacyLearning } from './tenant-legacy-isolation.fixture.mjs';

// Disposable PostgreSQL with synthetic Auth claims and identities. No hosted endpoints.
const native = process.env.TEST_NATIVE_PG === '1';
const db = native ? await localPostgres() : new PGlite();
const root = new URL('../../', import.meta.url);
const read = path => readFileSync(new URL(path, root), 'utf8');
const query = (sql, values = []) => db.query(sql, values);
const rows = async (sql, values) => (await query(sql, values)).rows;
const value = async (sql, values) => (await rows(sql, values))[0]?.v;
const denied = fn => assert.rejects(fn, { code: '42501' });

async function as(role, user = '') {
  await db.exec('reset role');
  await query("select set_config('request.jwt.claim.sub', $1, false)", [user]);
  if (role !== 'postgres') await db.exec(`set role ${role}`);
}

const slug = 'harborlight-fellowship';
const name = 'Harborlight Fellowship';
const ownerEmail = 'owner@harborlight.example.test';
const token = randomBytes(32).toString('hex');
const tokenHash = createHash('sha256').update(token).digest('hex');
const rotatedToken = randomBytes(32).toString('hex');
const rotatedHash = createHash('sha256').update(rotatedToken).digest('hex');
const owner = randomUUID();
const churchAdmin = randomUUID();
const churchLearner = randomUUID();
const delegatedStaff = randomUUID();
const provision = (hash = tokenHash, email = ownerEmail) => value('select public.provision_tenant($1,$2,$3,$4,$5,$6,$7,$8,$9) v', [
  slug, name, 'church', email, 'Jordan', 'Harbor', hash, '#235C73', 'Harborlight Giving',
]);
const claim = (proof = rotatedToken) => value('select public.claim_tenant_owner($1) v', [proof]);
const configuration = (org, changes = null, revision = null) =>
  value('select public.tenant_configuration($1,$2,$3) v', [org, changes, revision]);
const people = (org, action, payload = {}) => value('select public.people_workspace($1,$2,$3) v', [org, action, payload]);
const staff = () => value('select public.staff_workspace_context() v');
const give = (org, action) => value('select public.giving_workspace($1,$2) v', [action, org]);
const forms = org => value("select public.forms_workspace('list',$1) v", [org]);

async function addChurchRecords(org) {
  await query("insert into public.organization_staff_directory(organization_id,user_id,display_name) values($1,$2,'Fictional Church Admin')", [org, churchAdmin]);
  await query(`insert into public.organization_staff_permissions(organization_id,user_id,permission)
    select $1,$2,unnest(array['people.read','people.create','people.update','staff.view','staff.manage',
      'households.read','households.manage','tags.read','tags.manage','finance.read','forms.read'])`, [org, churchAdmin]);
  await query(`insert into public.staff_role_templates(organization_id,name,permissions)
    values($1,'Fictional Champion Staff',array['people.read'])`, [org]);
  await query(`insert into public.platform_forms(organization_id,slug,name,type)
    values($1,'fictional-champion-form','Fictional Champion Form','general')`, [org]);

  await as('authenticated', churchAdmin);
  const person = await value(`insert into public.organization_people(organization_id,first_name,last_name)
    values($1,'Fictional Champion','Contact') returning id v`, [org]);
  const department = await value(`insert into public.organization_departments(organization_id,name)
    values($1,'Fictional Champion Department') returning id v`, [org]);
  const tag = await value(`insert into public.organization_tags(organization_id,department_id,name)
    values($1,$2,'Fictional Champion Tag') returning id v`, [org, department]);
  await query('insert into public.organization_person_tags(organization_id,person_id,tag_id) values($1,$2,$3)', [org, person, tag]);
  await query("insert into public.households(organization_id,name) values($1,'Fictional Champion Household')", [org]);
  return { person, tag };
}

async function delegateHarborlightRole(org) {
  const person = await value(`insert into public.organization_people(organization_id,first_name,last_name)
    values($1,'Fictional Harborlight','Staff') returning id v`, [org]);
  const department = await value(`insert into public.organization_departments(organization_id,name)
    values($1,'Welcome Team') returning id v`, [org]);
  const tag = await value(`insert into public.organization_tags(organization_id,department_id,name)
    values($1,$2,'Greeter') returning id v`, [org, department]);
  await query('insert into public.organization_person_tags(organization_id,person_id,tag_id) values($1,$2,$3)', [org, person, tag]);
  assert.equal(await value(`select count(*)::int v from public.organization_person_tags
    where organization_id=$1 and person_id=$2 and tag_id=$3 and active`, [org, person, tag]), 1);
  const role = await people(org, 'template', { name: 'Welcome Staff', permissions: ['people.read'] });

  // Supply a separately reviewed account link as a fixture, then exercise the normal
  // assignment and role RPCs using only the first owner's scoped permissions.
  await as('postgres');
  await query("insert into auth.users(id,email,email_confirmed_at) values($1,'greeter@harborlight.example.test',now())", [delegatedStaff]);
  await query(`insert into public.portal_account_links(organization_id,person_id,user_id,verification_note)
    values($1,$2,$3,'Fictional reviewed staff link')`, [org, person, delegatedStaff]);
  await as('authenticated', owner);
  assert.deepEqual(await people(org, 'assignment', {
    person_id: person, revision: 0, active: true, reason: 'Fictional Welcome Team assignment',
  }), { saved: true });
  const detail = await people(org, 'detail', { person_id: person });
  assert.deepEqual(await people(org, 'role', {
    person_id: person, revision: detail.assignment.revision, template_id: role.id,
  }), { saved: true });

  await as('authenticated', delegatedStaff);
  assert.deepEqual((await staff()).grants, [{ organization_id: org, permission: 'people.read', department_ids: null }]);
  assert.ok((await people(org, 'list')).some(record => record.id === person));
  const settings = await configuration(org);
  await denied(() => configuration(org, { name: 'Unauthorized update' }, settings.revision));
  await as('authenticated', owner);
}

async function assertVisibleOrganization(org, other, label) {
  assert.deepEqual((await rows('select id from public.organizations')).map(row => row.id), [org], `${label} organization rows`);
  assert.deepEqual((await staff()).organizations.map(row => row.id), [org], `${label} staff context`);
  for (const table of ['organization_people', 'organization_tags', 'organization_person_tags', 'households']) {
    assert.deepEqual(await rows(`select distinct organization_id from public.${table}`), [{ organization_id: org }], `${label} own ${table}`);
    assert.deepEqual(await rows(`select organization_id from public.${table} where organization_id=$1`, [other]), [], `${label} foreign ${table}`);
  }
  await denied(() => people(other, 'list'));
  await denied(() => people(other, 'context'));
  await denied(() => configuration(other));
}

try {
  await db.exec(read('tools/backend-tests/fixtures/supabase-test-bootstrap.sql'));
  await db.exec(read('supabase/bootstrap/automatic-rls.sql'));
  const laterMigrations = new Set([...tenantMigrationOrder, ...partnerPlatformMigrationOrder, ...reportsMigrationOrder]);
  for (const file of nmiMigrationOrder.filter(file => !laterMigrations.has(file))) {
    await db.exec(read(`supabase/migrations/${file}`));
  }
  await query(`insert into auth.users(id,email,email_confirmed_at) values
    ($1,$2,null),($3,'staff@champion.example.test',now()),($4,'learner@champion.example.test',now())`,
  [owner, ownerEmail, churchAdmin, churchLearner]);

  const church = await value("select id v from public.organizations where slug='champion-life'");
  const course = await value("select id v from public.courses where slug='getting-a-grip-on-the-basics'");
  const churchRecords = await addChurchRecords(church);
  await as('authenticated', churchLearner);
  await query('insert into public.course_enrollments(user_id,course_id) values($1,$2)', [churchLearner, course]);
  await as('postgres');
  for (const file of tenantMigrationOrder) await db.exec(read(`supabase/migrations/${file}`));

  await as('authenticated', churchAdmin);
  await denied(provision);
  await as('anon');
  await denied(provision);
  await denied(claim);
  await as('service_role');
  const pending = await provision();
  const tenant = pending.organization_id;
  assert.notEqual(tenant, church);
  assert.equal(pending.slug, slug);
  assert.ok(Date.parse(pending.invite_expires_at) > Date.now());
  assert.ok(!JSON.stringify(pending).includes(tokenHash));
  assert.deepEqual(await provision(), pending);
  const rotated = await provision(rotatedHash);
  assert.equal(rotated.organization_id, tenant);
  assert.deepEqual(await provision(rotatedHash), rotated);
  await assert.rejects(() => provision(rotatedHash, 'other@harborlight.example.test'), { code: '23505' });
  await denied(claim);
  await as('postgres');
  assert.deepEqual(await rows('select user_id from public.organization_staff_directory where organization_id=$1', [tenant]), []);
  assert.deepEqual(await rows('select user_id from public.organization_people where organization_id=$1', [tenant]), []);
  await as('authenticated', churchAdmin);
  await denied(claim);
  await as('authenticated', owner);
  await denied(claim);
  await denied(() => configuration(tenant));
  await as('postgres');
  await query('update auth.users set email_confirmed_at=now() where id=$1', [owner]);
  await as('authenticated', owner);
  await denied(() => claim(token));
  assert.deepEqual(await claim(), { organization_id: tenant, slug, name });
  assert.deepEqual(await claim(), { organization_id: tenant, slug, name });
  await as('service_role');
  await assert.rejects(() => provision(rotatedHash), { code: '23505' });
  await as('authenticated', owner);
  console.log('PASS service-only provisioning, safe retries and rotation, and verified, email-bound owner invitation');

  const tenantPeople = await people(tenant, 'list');
  assert.equal(tenantPeople.length, 1);
  const ownerPerson = tenantPeople[0].id;
  const detail = await people(tenant, 'detail', { person_id: ownerPerson });
  assert.equal(detail.person.email, ownerEmail);
  assert.equal(detail.portal_active, true);
  assert.equal(detail.assignment.user_id, owner);
  const context = await people(tenant, 'context');
  const role = context.templates.find(item => /owner/i.test(item.name));
  assert.ok(role);
  assert.ok(context.grants.every(grant => grant.organization_id === tenant && grant.template_id === role.id));
  assert.deepEqual(context.grants.map(grant => grant.permission).sort(), [...role.permissions].sort());
  assert.deepEqual([...role.permissions].sort(), [
    'households.manage', 'households.read', 'people.create', 'people.read', 'people.update',
    'staff.manage', 'staff.view', 'tags.manage', 'tags.read',
  ]);
  assert.ok(context.departments.some(item => item.name === 'Administration'));
  const ownTags = await rows(`select t.id,t.name from public.organization_person_tags a
    join public.organization_tags t on (t.organization_id,t.id)=(a.organization_id,a.tag_id)
    where a.person_id=$1 and a.active`, [ownerPerson]);
  assert.equal(ownTags.length, 1);
  assert.equal(ownTags[0].name, 'Owner');
  await query("insert into public.households(organization_id,name) values($1,'Fictional Harborlight Household')", [tenant]);
  console.log('PASS canonical person, reviewed account link, owner role and active Owner tag');
  await delegateHarborlightRole(tenant);
  console.log('PASS owner assigns a custom tag and delegates an existing, reviewed account a tenant role');

  const initial = await configuration(tenant);
  assert.equal(initial.organization_id, tenant);
  assert.equal(initial.name, name);
  assert.equal(initial.brand_color.toLowerCase(), '#235c73');
  assert.equal(initial.giving_label, 'Harborlight Giving');
  assert.equal(initial.payments_enabled, false);
  const edited = await configuration(tenant, {
    name: `${name} Preview`, brand_color: '#164F55', giving_label: 'Harborlight Giving Setup',
  }, initial.revision);
  assert.equal(edited.revision, initial.revision + 1);
  assert.equal(edited.name, `${name} Preview`);
  assert.equal(edited.brand_color.toLowerCase(), '#164f55');
  assert.equal(edited.giving_label, 'Harborlight Giving Setup');
  await assert.rejects(() => configuration(tenant, { name: 'Stale settings' }, initial.revision), { code: '40001' });
  await assert.rejects(() => configuration(tenant, { payments_enabled: true }, edited.revision), { code: '22023' });
  assert.deepEqual(await configuration(tenant), edited);
  assert.equal(edited.payments_enabled, false);
  await as('postgres');
  const giving = await rows(`select giving_enabled,donor_portal_enabled,text_enabled,recurring_enabled,pledges_enabled,
    manual_enabled,currency,timezone,default_fund_id,default_destination_id from public.giving_organization_config
    where organization_id=$1`, [tenant]);
  assert.deepEqual(giving, [{ giving_enabled: false, donor_portal_enabled: false, text_enabled: false,
    recurring_enabled: false, pledges_enabled: false, manual_enabled: false, currency: 'USD', timezone: 'UTC',
    default_fund_id: null, default_destination_id: null }]);
  for (const table of ['public.giving_destinations', 'public.giving_funds', 'public.giving_gateway_accounts',
    'public.giving_processor_routes', 'public.giving_sessions', 'public.giving_ledger',
    'private.payments_gateway_bindings', 'private.nmi_giving_control']) {
    assert.equal(await value(`select count(*)::int v from ${table} where organization_id=$1`, [tenant]), 0, table);
  }
  await as('authenticated', owner);
  await denied(() => give(tenant, 'merchants'));
  await denied(() => give(church, 'merchants'));
  await denied(() => forms(church));
  console.log('PASS tenant configuration persists independently with giving setup placeholders and zero payment state');

  await assertVisibleOrganization(tenant, church, 'Harborlight');
  await denied(() => people(tenant, 'detail', { person_id: churchRecords.person }));
  assert.deepEqual(await people(tenant, 'list', { search: 'Fictional Champion' }), []);
  await assert.rejects(() => query('insert into public.organization_person_tags(organization_id,person_id,tag_id) values($1,$2,$3)',
    [tenant, ownerPerson, churchRecords.tag]), { code: '23514' });
  for (const table of ['courses', 'course_enrollments', 'lesson_progress', 'lesson_answers']) {
    assert.deepEqual(await rows(`select * from public.${table}`), [], `Harborlight legacy ${table}`);
  }
  await denied(() => query('insert into public.course_enrollments(user_id,course_id) values($1,$2)', [owner, course]));
  await as('authenticated', churchLearner);
  assert.equal((await rows('select id from public.courses')).length, 1);
  assert.equal((await rows('select id from public.course_enrollments')).length, 1);
  await query("insert into public.lesson_progress(user_id,course_id,lesson_number,status) values($1,$2,1,'in_progress')", [churchLearner, course]);
  assert.equal((await rows('select id from public.lesson_progress')).length, 1);
  console.log('PASS legacy Champion Life learner remains functional and tenant owner sees no Champion Life records');

  await as('authenticated', churchAdmin);
  await assertVisibleOrganization(church, tenant, 'Champion Life');
  await denied(() => people(church, 'detail', { person_id: ownerPerson }));
  assert.deepEqual(await people(church, 'list', { search: 'Jordan Harbor' }), []);
  assert.ok((await people(church, 'list')).some(person => person.id === churchRecords.person));
  assert.deepEqual(await configuration(church), null);
  assert.ok((await forms(church)).forms.some(form => form.name === 'Fictional Champion Form'));
  await denied(() => forms(tenant));
  await denied(() => give(tenant, 'merchants'));
  console.log('PASS Champion Life staff retain their own records and see no Harborlight records');
  await verifyTenantLegacyLearning({
    query, as: (id, role = 'authenticated') => as(role, id || ''),
    championOrg: church, tenantOrg: tenant, championAdmin: churchAdmin, tenantAdmin: owner,
  });
  await query(`update public.organization_staff_permissions set revoked_at=now()
    where organization_id=$1 and user_id=$2 and permission='staff.manage'`, [tenant, owner]);
  await as('authenticated', owner);
  await denied(claim);
  await denied(() => configuration(tenant, { name: 'Revoked administrator' }, edited.revision));
  assert.equal((await configuration(tenant)).name, edited.name);
  console.log('PASS revocation cannot be reversed by replaying the claimed owner invitation');
  console.log(`PASS Tenant 2 readiness integration (${native ? 'native PostgreSQL' : 'PGlite'})`);
} finally {
  await db.close();
}
