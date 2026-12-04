import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { localPostgres } from './local-postgres.mjs';
import { childrensMinistryMigrationOrder, nmiMigrationOrder } from './migration-order.mjs';

const db = process.env.TEST_NATIVE_PG === '1' ? await localPostgres() : new PGlite();
const root = new URL('../../', import.meta.url);
const read = path => readFileSync(new URL(path, root), 'utf8');
const query = (sql, args = []) => db.query(sql, args);
const value = async (sql, args) => (await query(sql, args)).rows[0]?.value;

async function as(role, user = '') {
  await db.exec('reset role');
  await query("select set_config('request.jwt.claim.sub', $1, false)", [user]);
  if (role !== 'postgres') await db.exec(`set role ${role}`);
}

async function account(name, verified = true) {
  const id = randomUUID();
  await query(`insert into auth.users (id, email, email_confirmed_at)
    values ($1, $2, case when $3 then now() end)`, [id, `${name}@example.test`, verified]);
  return id;
}

async function person(org, user, name, { linked = true, matchingDirectory = true } = {}) {
  const id = await value(`insert into public.organization_people (organization_id, user_id, first_name, last_name)
    values ($1, $2, $3, 'Fixture') returning id as value`, [org, user, name]);
  if (linked) {
    await query(`insert into public.portal_account_links (organization_id, user_id, person_id, verification_note)
      values ($1, $2, $3, 'Synthetic reviewed account for database test')`, [org, user, id]);
  }
  await query(`insert into public.organization_staff_directory (organization_id, user_id, person_id, display_name)
    values ($1, $2, $3, $4)`, [org, user, matchingDirectory ? id : null, `${name} Fixture`]);
  return id;
}

const context = () => value('select public.childrens_ministry_context() as value');

try {
  await db.exec(read('tools/backend-tests/fixtures/supabase-test-bootstrap.sql'));
  await db.exec(read('supabase/bootstrap/automatic-rls.sql'));
  const [accessMigration] = childrensMinistryMigrationOrder;
  for (const file of nmiMigrationOrder.filter(file => file <= accessMigration)) {
    await db.exec(read(`supabase/migrations/${file}`));
  }

  const { rows: [tenant] } = await query(`select id, name, slug from public.organizations where slug = 'champion-life'`);
  const org = tenant.id;
  const area = await value(`select id as value from public.portal_areas where organization_id = $1 and area_key = 'childrens_ministry'`, [org]);
  assert.ok(area);
  assert.equal(await value(`select count(*)::integer as value from public.portal_areas where area_key = 'childrens_ministry'`), 1);

  const admin = await account('administrator');
  await query(`insert into public.organization_staff_directory (organization_id, user_id, display_name)
    values ($1, $2, 'Fixture Administrator')`, [org, admin]);
  await query(`insert into public.organization_staff_permissions (organization_id, user_id, permission)
    select $1, $2, unnest(array['people.read','people.create','tags.read','tags.manage','portal.manage','staff.manage'])`, [org, admin]);
  await as('postgres', admin);
  const department = await value(`insert into public.organization_departments (organization_id, name)
    values ($1, 'Children''s Ministry') returning id as value`, [org]);
  const tags = {};
  for (const name of ['Teacher', 'Publisher', 'Ordinary']) {
    tags[name] = await value(`insert into public.organization_tags (organization_id, department_id, name)
      values ($1, $2, $3) returning id as value`, [org, department, name]);
  }
  for (const name of ['Teacher', 'Publisher']) {
    const { id: rule } = await value(`select public.set_portal_tag_rule($1, $2, $3, true, 0) as value`, [org, area, tags[name]]);
    if (name === 'Publisher') await query('insert into private.childrens_ministry_publisher_rules values ($1)', [rule]);
  }
  tags['Full Platform'] = await value(`select tag_id as value from private.guest_staff_access_tags
    where organization_id = $1 and access_key = 'full_platform'`, [org]);

  const fixtures = {};
  for (const [name, tag, verified, chain] of [
    ['teacher', 'Teacher', true, {}], ['publisher', 'Publisher', true, {}],
    ['full-platform', 'Full Platform', true, {}],
    ['untagged', 'Ordinary', true, {}], ['unverified', 'Publisher', false, {}],
    ['unlinked', 'Teacher', true, { linked: false }], ['directory-mismatch', 'Teacher', true, { matchingDirectory: false }],
  ]) {
    const user = await account(name, verified);
    const id = await person(org, user, name, chain);
    await query(`insert into public.organization_person_tags (organization_id, person_id, tag_id)
      values ($1, $2, $3)`, [org, id, tags[tag]]);
    fixtures[name] = { user, id };
  }
  const roster = (await query(`select user_id from private.childrens_ministry_roster($1)`, [org])).rows.map(row => row.user_id);
  assert.deepEqual(new Set(roster), new Set([fixtures.teacher.user, fixtures.publisher.user, fixtures['full-platform'].user]));

  for (const [name, { user }] of Object.entries(fixtures)) {
    await as('authenticated', user);
    const admitted = name === 'teacher' || name === 'publisher' || name === 'full-platform';
    assert.deepEqual(await context(), admitted ? [{ ...tenant, can_publish: name === 'publisher' }] : [], name);
    assert.deepEqual((await query(`select id from public.portal_areas where id = $1`, [area])).rows, admitted ? [{ id: area }] : [], name);
    await assert.rejects(() => query('select * from private.childrens_ministry_roster($1)', [org]), { code: '42501' });
  }
  await as('authenticated', admin);
  assert.deepEqual(await context(), []);
  assert.deepEqual((await query(`select id from public.portal_areas where id = $1`, [area])).rows, []);
  await as('anon');
  await assert.rejects(context, { code: '42501' });

  await as('postgres', admin);
  await query(`update public.portal_account_links set active = false where organization_id = $1 and user_id = $2`, [org, fixtures.teacher.user]);
  await as('authenticated', fixtures.teacher.user);
  assert.deepEqual(await context(), []);
  await as('postgres', admin);
  await query(`update public.organization_departments set active = false where id = $1`, [department]);
  await as('authenticated', fixtures.publisher.user);
  assert.deepEqual(await context(), []);
  console.log('PASS Children’s Ministry requires an enabled team rule and a matching verified identity chain');
} finally {
  await db.close();
}
