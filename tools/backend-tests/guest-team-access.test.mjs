import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { localPostgres } from './local-postgres.mjs';
import { nmiMigrationOrder } from './migration-order.mjs';
import { provisionPreviewGuestStaff } from '../platform/provision-preview-guest-staff.mjs';

const db = process.env.TEST_NATIVE_PG === '1' ? await localPostgres() : new PGlite();
const root = new URL('../../', import.meta.url);
const read = path => readFileSync(new URL(path, root), 'utf8');
const query = (sql, parameters = []) => db.query(sql, parameters);
const row = async (sql, parameters) => (await query(sql, parameters)).rows[0];
async function as(role, user = '') {
  await db.exec('reset role');
  await query("select set_config('request.jwt.claim.sub', $1, false)", [user]);
  if (role !== 'postgres') await db.exec(`set role ${role}`);
}
const accounts = {};
const operators = {};
const organizations = {};
const email = key => `${key}@example.test`;
const context = async () => (await row('select public.guest_team_context() as data')).data;
const createAccount = async (key, confirmed = true) => {
  accounts[key] = randomUUID();
  await query(`insert into auth.users (id,email,email_confirmed_at)
    values ($1,$2,case when $3::boolean then now() end)`, [accounts[key], email(key), confirmed]);
};
const setup = async (key, slug, apply, person = null) => (await row(
  'select public.guest_staff_access($1,$2,$3,$4,$5,$6) data',
  [key, slug, email(key), operators[slug], person, apply]
)).data;
const grants = async (key, slug) => (await query(`select permission
  from private.effective_staff_permissions where user_id = $1 and organization_id = $2 order by permission`,
[accounts[key], organizations[slug]])).rows.map(item => item.permission);

try {
  await db.exec(read('tools/backend-tests/fixtures/supabase-test-bootstrap.sql'));
  await db.exec(read('supabase/bootstrap/automatic-rls.sql'));
  const accessMigration = '20261204000100_guest_team_access.sql';
  for (const file of nmiMigrationOrder) {
    if (file === accessMigration) break;
    await db.exec(read(`supabase/migrations/${file}`));
  }
  for (const slug of ['champion-life', 'sowgo']) {
    organizations[slug] = (await row('select id from public.organizations where slug = $1', [slug])).id;
    const operatorKey = `operator-${slug}`;
    await createAccount(operatorKey);
    operators[slug] = accounts[operatorKey];
    await query(`insert into public.organization_staff_directory (organization_id,user_id,display_name)
      values ($1,$2,'Isolated Preview Operator')`, [organizations[slug], operators[slug]]);
    await query(`insert into public.organization_staff_permissions (organization_id,user_id,permission)
      select $1,$2,unnest(private.staff_permission_keys())`, [organizations[slug], operators[slug]]);
  }

  await createAccount('existing-outreach-user');
  const sowgo = organizations.sowgo;
  await as('postgres', operators.sowgo);
  const existingDepartment = (await row(`insert into public.organization_departments (organization_id,name)
    values ($1,'Existing Outreach') returning id`, [sowgo])).id;
  const existingTag = (await row(`insert into public.organization_tags (organization_id,department_id,name)
    values ($1,$2,'Outreach Partner') returning id`, [sowgo, existingDepartment])).id;
  const existingContact = (await row(`insert into public.organization_people (organization_id,user_id,first_name,last_name,email)
    values ($1,$2,'Existing','Outreach User',$3) returning id`,
  [sowgo, accounts['existing-outreach-user'], email('existing-outreach-user')])).id;
  await query(`insert into public.portal_account_links (organization_id,person_id,user_id,verification_note)
    values ($1,$2,$3,'Existing reviewed outreach-only identity')`, [sowgo, existingContact, accounts['existing-outreach-user']]);
  await query('insert into public.organization_person_tags (organization_id,person_id,tag_id) values ($1,$2,$3)',
    [sowgo, existingContact, existingTag]);
  await as('authenticated', accounts['existing-outreach-user']);
  assert.deepEqual((await row('select public.partner_platform_context() data')).data, []);
  await as('postgres');
  await db.exec(read(`supabase/migrations/${accessMigration}`));
  await as('authenticated', accounts['existing-outreach-user']);
  assert.deepEqual((await row('select public.partner_platform_context() data')).data, []);
  assert.deepEqual(await context(), []);
  await as('postgres');

  await createAccount('david-fowler');
  await createAccount('roddy-shaffer');
  await createAccount('katie-fowler', false);
  await createAccount('danielle-shaffer', false);
  await createAccount('tania-deer');
  await createAccount('rhonda-dees');
  await createAccount('lynn-breyfogle');
  await createAccount('plain-member');
  const champion = organizations['champion-life'];
  await query(`insert into public.organization_staff_directory (organization_id,user_id,display_name,person_id)
    values ($1,$2,'Existing Outreach User',$5), ($1,$3,'Existing Outreach Manager',null), ($4,$3,'Existing Outreach Manager',null)`,
  [sowgo, accounts['existing-outreach-user'], accounts['tania-deer'], champion, existingContact]);
  await query(`insert into public.organization_staff_permissions (organization_id,user_id,permission)
    values ($1,$2,'outreach.view'), ($1,$3,'outreach.view'), ($1,$3,'outreach.manage'),
      ($4,$3,'outreach.view'), ($4,$3,'outreach.manage')`,
  [sowgo, accounts['existing-outreach-user'], accounts['tania-deer'], champion]);

  await as('authenticated', operators['champion-life']);
  const matchingPerson = (await row(`insert into public.organization_people (organization_id,first_name,last_name,email)
    values ($1,'Katie','Fixture',$2) returning id`, [champion, email('katie-fowler')])).id;
  await assert.rejects(() => setup('katie-fowler', 'champion-life', true, matchingPerson), { code: '42501' });
  await as('service_role');
  const davidAudit = await setup('david-fowler', 'champion-life', false);
  assert.equal(davidAudit.person_portal_directory_match, false);
  assert(davidAudit.missing_permissions.includes('staff.manage'));
  await assert.rejects(() => setup('katie-fowler', 'champion-life', true), { code: '23514' });
  for (const key of ['david-fowler', 'roddy-shaffer', 'katie-fowler', 'danielle-shaffer', 'tania-deer', 'rhonda-dees']) {
    for (const slug of ['champion-life', 'sowgo']) {
      const result = await setup(key, slug, true, key === 'katie-fowler' && slug === 'champion-life' ? matchingPerson : null);
      assert.equal(result.profile, key);
      assert.notEqual(result.status, 'account_missing');
    }
  }
  await setup('lynn-breyfogle', 'champion-life', true);
  assert.equal((await setup('lauren-mulgrew', 'champion-life', true)).status, 'account_missing');
  assert.equal((await setup('lynn-breyfogle', 'champion-life', true)).guest_team_access, true);
  await as('postgres');
  assert.deepEqual(await grants('existing-outreach-user', 'sowgo'), ['outreach.view']);
  assert.deepEqual(await grants('tania-deer', 'sowgo'), ['outreach.manage', 'outreach.view']);
  assert.deepEqual(await grants('tania-deer', 'champion-life'), ['outreach.manage', 'outreach.view']);
  assert.equal((await row('select user_id from public.organization_people where id = $1', [matchingPerson])).user_id,
    accounts['katie-fowler']);

  const pendingPeople = await query("select * from private.guest_notice_recipients($1, 'prayer') order by recipient_key", [champion]);
  assert.deepEqual(pendingPeople.rows.map(({ recipient_key: key, email: address }) => [key, address]), [
    ['danielle-shaffer', email('danielle-shaffer')], ['roddy-shaffer', email('roddy-shaffer')], ['tania-deer', email('tania-deer')]
  ]);
  const noticeTargets = await query("select * from private.guest_notice_recipients($1, 'guest_team') order by recipient_key", [champion]);
  assert.equal(noticeTargets.rows.length, 6);
  assert.deepEqual(noticeTargets.rows.find(item => item.recipient_key === 'lauren-mulgrew'), {
    recipient_key: 'lauren-mulgrew', user_id: null, person_id: null, email: null
  });
  assert.equal((await row('select private.guest_followup_assignee($1) user_id', [champion])).user_id,
    accounts['lynn-breyfogle']);
  await as('authenticated', accounts['danielle-shaffer']);
  assert.deepEqual(await context(), []);
  await as('postgres');
  await query('update auth.users set email_confirmed_at = now() where id in ($1,$2)',
    [accounts['katie-fowler'], accounts['danielle-shaffer']]);

  const keys = (await row('select private.staff_permission_keys() keys')).keys.sort();
  for (const key of ['david-fowler', 'roddy-shaffer', 'katie-fowler', 'danielle-shaffer']) {
    for (const slug of ['champion-life', 'sowgo']) assert.deepEqual(await grants(key, slug), keys);
    await as('authenticated', accounts[key]);
    assert.deepEqual((await context()).map(org => org.slug), ['champion-life']);
    assert.deepEqual((await row('select public.partner_platform_context() data')).data.map(org => org.slug).sort(),
      ['champion-life', 'sowgo']);
    await as('postgres');
  }

  const campaigns = [];
  for (const [organization, location] of [[champion, 'first'], [sowgo, 'second'], [sowgo, 'future']]) {
    const campaign = await row(`insert into public.outreach_campaigns
      (organization_id, code, name, city, country, timezone)
      values ($1,$2,'Fictional Outreach','Test City','US','America/Chicago') returning id`, [organization, location]);
    campaigns.push(campaign.id);
  }
  const rhondaGrants = await grants('rhonda-dees', 'champion-life');
  const rhondaBadge = await row(`select tag.name from public.organization_person_tags assignment
    join public.organization_people person on (person.organization_id,person.id) = (assignment.organization_id,assignment.person_id)
    join public.organization_tags tag on (tag.organization_id,tag.id) = (assignment.organization_id,assignment.tag_id)
    where person.organization_id=$1 and person.user_id=$2 and assignment.active and tag.name='Dream Team'`,
  [champion, accounts['rhonda-dees']]);
  assert.equal(rhondaBadge.name, 'Dream Team');
  assert(keys.filter(key => key.startsWith('finance.')).every(key => rhondaGrants.includes(key)));
  assert(rhondaGrants.includes('courses.manage') && !rhondaGrants.includes('outreach.manage'));
  await as('authenticated', accounts['rhonda-dees']);
  // Call the existing campaign RPC as Rhonda, without campaign assignments.
  for (const campaign of campaigns) {
    const { config } = await row("select public.outreach_registration_workspace('context',$1,'{}') config", [campaign]);
    assert.deepEqual(config.capabilities, ['registration.view']);
  }
  assert.equal((await row("select count(*) n from public.portal_areas where area_key in ('church_member','dream_team','sowgo_partner')")).n, 3);
  assert.deepEqual((await context()).map(org => org.slug), ['champion-life']);
  await as('authenticated', accounts['plain-member']);
  assert.deepEqual(await context(), []);
  await assert.rejects(() => query("select * from private.guest_notice_recipients($1, 'prayer')", [champion]), { code: '42501' });
  await as('anon');
  await assert.rejects(() => context(), { code: '42501' });
  await as('postgres');

  await query(`update public.portal_account_links set active = false
    where organization_id = $1 and user_id = $2`, [champion, accounts['lynn-breyfogle']]);
  await as('authenticated', accounts['lynn-breyfogle']);
  assert.deepEqual(await context(), []);
  console.log('PASS guest staff roles verify full and scoped access, exact notification audiences, pending and revoked access, and existing grant preservation');
} finally {
  await db.close();
}

const serviceKey = [
  Buffer.from(JSON.stringify({ alg: 'HS256' })).toString('base64url'),
  Buffer.from(JSON.stringify({ role: 'service_role', iss: 'supabase' })).toString('base64url'),
  'synthetic'
].join('.');
const roster = { operators, people: Object.fromEntries(
  ['david-fowler', 'roddy-shaffer', 'katie-fowler', 'danielle-shaffer', 'tania-deer', 'rhonda-dees', 'lynn-breyfogle']
    .map(key => [key, { email: email(key) }])
) };
const posted = [];
const request = async (url, options) => {
  const path = new URL(url).pathname;
  const body = JSON.parse(options.body);
  posted.push({ path, body });
  if (path === '/auth/v1/admin/users') return Response.json({ id: randomUUID() });
  return Response.json({ status: body.p_key === 'danielle-shaffer' && !body.p_apply ? 'account_missing' : 'reviewed' });
};
const parameters = { url: 'http://127.0.0.1:54321', serviceKey, roster };
await assert.rejects(() => provisionPreviewGuestStaff({ ...parameters, url: 'https://example.test' }, request), /loopback/);
await provisionPreviewGuestStaff(parameters, request);
assert(posted.every(({ body }) => body.p_apply === false));
posted.length = 0;
const result = await provisionPreviewGuestStaff({ ...parameters, apply: true }, request);
assert.deepEqual(result[0], { profile: 'lauren-mulgrew', status: 'email_pending' });
assert.deepEqual(posted.filter(({ path }) => path === '/auth/v1/admin/users').map(({ body }) => body), [
  { email: email('danielle-shaffer'), email_confirm: false }
]);
console.log('PASS local account operator audits first and creates an unconfirmed account without setting a password or accepting an invitation');
