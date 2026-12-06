import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { localPostgres } from './local-postgres.mjs';
import { nmiMigrationOrder } from './migration-order.mjs';

const db = process.env.TEST_NATIVE_PG === '1' ? await localPostgres() : new PGlite();
const root = new URL('../../', import.meta.url);
const read = path => readFileSync(new URL(path, root), 'utf8');
const query = (sql, values = []) => db.query(sql, values);
const first = async (sql, values) => (await query(sql, values)).rows[0];
const denied = operation => assert.rejects(operation, { code: '42501' });
const views = ['prayer-zoom', 'prayer-covering', 'fruit-report'];

async function as(role, user = '') {
  await db.exec('reset role');
  await query("select set_config('request.jwt.claim.sub', $1, false)", [user]);
  if (role !== 'postgres') await db.exec(`set role ${role}`);
}

async function createUser(name) {
  const id = randomUUID();
  await query('insert into auth.users (id, email, email_confirmed_at) values ($1, $2, now())', [id, `${name}@example.test`]);
  return id;
}

async function createTenant(slug, admin) {
  const { id } = await first("insert into public.organizations (slug, name, kind) values ($1, $1, 'church') returning id", [slug]);
  await query(`insert into public.organization_staff_directory (organization_id, user_id, display_name)
    values ($1, $2, 'Fixture administrator')`, [id, admin]);
  await query(`insert into public.organization_staff_permissions (organization_id, user_id, permission)
    select $1, $2, unnest(array['people.read', 'people.create', 'tags.read', 'tags.manage', 'portal.manage', 'staff.manage'])`,
  [id, admin]);
  const area = await first("select id from public.portal_areas where organization_id = $1 and area_key = 'partner_platform'", [id]);
  await as('authenticated', admin);
  const department = await first("insert into public.organization_departments (organization_id, name) values ($1, 'Partners') returning id", [id]);
  const tag = await first(`insert into public.organization_tags (organization_id, department_id, name)
    values ($1, $2, 'Partner') returning id`, [id, department.id]);
  await query('select public.set_portal_tag_rule($1, $2, $3, true, 0)', [id, area.id, tag.id]);
  await as('service_role');
  await query('select public.configure_partner_preview_value_adds($1, $2)', [id, views]);
  await as('postgres');
  return { id, tag: tag.id, area: area.id };
}

async function addPartner(tenant, admin, user) {
  await as('authenticated', admin);
  const { id } = await first(`insert into public.organization_people (organization_id, first_name, last_name)
    values ($1, 'Partner', 'Fixture') returning id`, [tenant.id]);
  await query('insert into public.organization_person_tags (organization_id, person_id, tag_id) values ($1, $2, $3)',
    [tenant.id, id, tenant.tag]);
  await as('postgres');
  await query(`insert into public.portal_account_links (organization_id, person_id, user_id, verification_note)
    values ($1, $2, $3, 'Verified test fixture')`, [tenant.id, id, user]);
}

async function resource(tenant, view, event = null, enabled = null) {
  return (await first('select public.partner_value_add($1, $2, $3, $4) as data', [tenant.id, view, event, enabled])).data;
}

try {
  await db.exec(read('tools/backend-tests/fixtures/supabase-test-bootstrap.sql'));
  await db.exec(read('supabase/bootstrap/automatic-rls.sql'));
  for (const file of nmiMigrationOrder) await db.exec(read(`supabase/migrations/${file}`));
  const administrator = await createUser('value-add-admin');
  const participant = await createUser('value-add-participant');
  const sameTenant = await createUser('value-add-second-participant');
  const otherTenant = await createUser('value-add-foreign-participant');
  const remnant = await createTenant('remnant-nation', administrator);
  const foreign = await createTenant('partner-value-add-fixture', administrator);
  await addPartner(remnant, administrator, participant);
  await addPartner(remnant, administrator, sameTenant);
  await addPartner(foreign, administrator, otherTenant);

  const zoom = 'https://zoom.us/j/000000000';
  const { id: meeting } = await first(`insert into private.partner_prayer_meetings
    (organization_id, begins_at, ends_at, zoom_url, approved_at)
    values ($1, now() + interval '1 day', now() + interval '25 hours', $2, now()) returning id`, [remnant.id, zoom]);
  const { id: unapproved } = await first(`insert into private.partner_prayer_meetings
    (organization_id, begins_at, ends_at, zoom_url)
    values ($1, now() + interval '2 days', now() + interval '49 hours', $2) returning id`, [remnant.id, zoom]);
  const { id: foreignMeeting } = await first(`insert into private.partner_prayer_meetings
    (organization_id, begins_at, ends_at, zoom_url, approved_at)
    values ($1, now() + interval '2 day', now() + interval '49 hours', $2, now()) returning id`, [foreign.id, zoom]);
  const report = { month: '2026-11-01', title: 'Sample November report', body: 'Synthetic preview content.' };
  await query(`insert into private.partner_fruit_reports (organization_id, report_month, title, body, approved_at)
    values ($1, $2, $3, $4, now()), ($1, '2026-12-01', 'Unapproved report', 'Draft only.', null),
      ($5, '2026-11-01', 'Other tenant report', 'Separate tenant.', now())`,
  [remnant.id, report.month, report.title, report.body, foreign.id]);

  await as('anon');
  await denied(() => resource(remnant, 'prayer-zoom'));
  await as('authenticated', otherTenant);
  await denied(() => resource(remnant, 'fruit-report'));
  await denied(() => resource(remnant, 'prayer-covering', null, true));
  await as('authenticated', participant);
  await denied(() => query('select public.configure_partner_preview_value_adds($1, $2)', [foreign.id, views]));
  await denied(() => query('select * from private.partner_prayer_registrations'));
  const { meetings } = await resource(remnant, 'prayer-zoom');
  assert.equal(meetings.length, 1);
  assert.equal(meetings[0].id, meeting);
  assert.equal(meetings[0].joinUrl, null);
  await denied(() => resource(remnant, 'prayer-zoom', unapproved, true));
  await denied(() => resource(remnant, 'prayer-zoom', foreignMeeting, true));
  await assert.rejects(() => resource(remnant, 'prayer-zoom', null, true), { code: '22023' });
  const registered = await resource(remnant, 'prayer-zoom', meeting, true);
  assert.equal(registered.meetings[0].joinUrl, zoom);
  assert.deepEqual(await resource(remnant, 'prayer-zoom', meeting, true), registered, 'registration is idempotent');
  assert.deepEqual(await resource(remnant, 'prayer-covering', null, true), { optedIn: true });
  assert.deepEqual(await resource(remnant, 'fruit-report'), { reports: [report] });

  await as('authenticated', sameTenant);
  assert.equal((await resource(remnant, 'prayer-zoom')).meetings[0].joinUrl, null);
  assert.deepEqual(await resource(remnant, 'prayer-covering'), { optedIn: false });
  await as('authenticated', participant);
  assert.equal((await resource(remnant, 'prayer-zoom')).meetings[0].joinUrl, zoom);
  assert.deepEqual(await resource(remnant, 'prayer-covering'), { optedIn: true });
  assert.equal((await resource(remnant, 'prayer-zoom', meeting, false)).meetings[0].registered, false);
  assert.deepEqual(await resource(remnant, 'prayer-covering', null, false), { optedIn: false });

  await as('authenticated', administrator);
  await query('select public.set_portal_tag_rule($1, $2, $3, false, 1)', [remnant.id, remnant.area, remnant.tag]);
  await as('authenticated', participant);
  await denied(() => resource(remnant, 'prayer-zoom', meeting, true));
  await denied(() => resource(remnant, 'prayer-covering'));
  await denied(() => resource(remnant, 'fruit-report'));
  console.log('PASS partner value-adds enforce tenant, account, and tag access, and expose only approved data');
} finally {
  await db.close();
}
