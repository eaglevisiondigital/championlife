import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { PGlite } from '@electric-sql/pglite';
import { migrationOrder } from './migration-order.mjs';

const root = new URL('../../', import.meta.url);
const id = n => `40000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

test('Partner Platform preview on the existing authorization schema', async t => {
  const db = new PGlite();
  t.after(() => db.close());
  const run = async path => db.exec(await readFile(new URL(path, root), 'utf8'));
  const query = (sql, params) => db.query(sql, params);

  await run('tools/backend-tests/fixtures/supabase-test-bootstrap.sql');
  await run('supabase/bootstrap/automatic-rls.sql');
  for (const file of migrationOrder) await run('supabase/migrations/' + file);
  await run('tools/partner-platform-preview/install.sql');

  // Seed only synthetic records. Existing write guards remain installed for the checks.
  await db.exec(`
    alter table organization_people disable trigger user;
    alter table organization_departments disable trigger user;
    alter table organization_tags disable trigger user;
    alter table organization_person_tags disable trigger user;
    alter table portal_resources disable trigger user;
  `);
  for (const [tenant, base] of [['fixture-a', 100], ['fixture-b', 200]]) {
    const org = id(base);
    await query("insert into organizations(id, slug, name, kind) values ($1, $2, $2, 'church')", [org, tenant]);
    await query('insert into organization_departments(id, organization_id, name) values ($1, $2, $3)', [id(base + 1), org, 'Fixture department']);
    await query('insert into organization_tags(id, organization_id, department_id, name) values ($1, $2, $3, $4)', [id(base + 2), org, id(base + 1), 'Partner']);
    await query("insert into portal_areas(id, organization_id, area_key, title, organization_label) values ($1, $2, 'partner_platform', $3, $3), ($4, $2, 'church_member', 'Legacy member', $3)", [id(base + 3), org, tenant, id(base + 4)]);
    await query('insert into portal_tag_rules(organization_id, area_id, tag_id, enabled) values ($1, $2, $4, true), ($1, $3, $4, true)', [org, id(base + 3), id(base + 4), id(base + 2)]);
    await query(`insert into portal_resources(organization_id, area_id, title, body, status)
      values ($1, $2, $4, 'Example body', 'published'),
      ($1, $2, 'Draft resource', 'Hidden', 'draft'),
      ($1, $3, 'Legacy resource', 'Example body', 'published')`,
    [org, id(base + 3), id(base + 4), tenant + ' published']);
  }

  for (const [actor, base, role, tagged, listed, verified] of [
    [1, 100, 'partner', true, true, true],
    [2, 100, 'member', false, false, true],
    [3, 200, 'partner', true, true, true],
    [4, 100, 'guest', true, true, true],
    [5, 100, 'member', true, false, true],
    [6, 100, 'partner', true, false, false]
  ]) {
    const user = id(actor);
    const person = id(base + 10 + actor);
    const org = id(base);
    await query('insert into auth.users(id, email, email_confirmed_at) values ($1, $2, case when $3 then now() end)', [user, `fixture-${actor}@example.test`, verified]);
    await query('insert into private.people(id) values ($1)', [person]);
    await query("insert into organization_people(id, organization_id, first_name, last_name, email, user_id, human_id) values ($1, $2, $3, 'Fixture', 'private@example.test', $4, $1)", [person, org, `Person ${actor}`, user]);
    await query("insert into portal_account_links(organization_id, person_id, user_id, verification_note) values ($1, $2, $3, 'Synthetic verified fixture')", [org, person, user]);
    await query('insert into person_organization_relationships(organization_id, person_id, relationship) values ($1, $2, $3)', [org, person, role]);
    if (tagged) await query('insert into organization_person_tags(organization_id, person_id, tag_id) values ($1, $2, $3)', [org, person, id(base + 2)]);
    if (listed) await query('insert into private.partner_platform_directory(organization_id, person_id) values ($1, $2)', [org, person]);
  }

  await db.exec(`
    alter table organization_people enable trigger user;
    alter table organization_departments enable trigger user;
    alter table organization_tags enable trigger user;
    alter table organization_person_tags enable trigger user;
    alter table portal_resources enable trigger user;
  `);

  async function as(actor, role = 'authenticated') {
    await db.exec('reset role');
    await query("select set_config('request.jwt.claim.sub', $1, false)", [actor ? id(actor) : '']);
    await db.exec('set role ' + role);
  }
  async function read(tenant) {
    return (await query('select public.read_partner_platform($1) as result', [tenant])).rows[0].result;
  }
  async function resourceTitles(area) {
    return (await query('select title from portal_resources where area_id = $1', [area])).rows.map(row => row.title);
  }

  await t.test('untagged member cannot enter or read resources directly', async () => {
    await as(2);
    assert.equal(await read('fixture-a'), null);
    assert.deepEqual(await resourceTitles(id(103)), []);
  });
  await t.test('tenant A partner sees only A and cannot read B by slug or area ID', async () => {
    await as(1);
    const portal = await read('fixture-a');
    assert.deepEqual(portal.directory, ['Person 1 Fixture']);
    assert.deepEqual(portal.resources, [{ title: 'fixture-a published', summary: '', body: 'Example body' }]);
    assert.deepEqual(await resourceTitles(id(103)), ['fixture-a published']);
    assert.equal(await read('fixture-b'), null);
    assert.deepEqual(await resourceTitles(id(203)), []);
    assert.equal(await read('unknown'), null);
    await assert.rejects(query('select * from private.partner_platform_directory'), { code: '42501' });
  });
  await t.test('tenant B partner can read B and cannot read A', async () => {
    await as(3);
    assert.deepEqual((await read('fixture-b')).directory, ['Person 3 Fixture']);
    assert.equal(await read('fixture-a'), null);
  });
  await t.test('verified tagged member can enter and an unverified account cannot', async () => {
    await as(5);
    assert.equal((await read('fixture-a')).title, 'fixture-a');
    await as(6);
    assert.equal(await read('fixture-a'), null);
    assert.deepEqual(await resourceTitles(id(103)), []);
  });
  await t.test('guest tag preserves legacy member-area behavior but cannot open Partner', async () => {
    await as(4);
    assert.equal(await read('fixture-a'), null);
    assert.deepEqual(await resourceTitles(id(103)), []);
    assert.deepEqual(await resourceTitles(id(104)), ['Legacy resource']);
  });
  await t.test('anonymous callers cannot execute the Partner RPC', async () => {
    await as(null, 'anon');
    await assert.rejects(read('fixture-a'), { code: '42501' });
  });
  await t.test('deactivating the member relationship revokes Partner access', async () => {
    await db.exec('reset role');
    await query('update person_organization_relationships set active = false where person_id = $1', [id(115)]);
    await as(5);
    assert.equal(await read('fixture-a'), null);
    assert.deepEqual(await resourceTitles(id(103)), []);
  });
  await t.test('disabling the tenant tag rule revokes access on the next read', async () => {
    await db.exec('reset role');
    await query('update portal_tag_rules set enabled = false where area_id = $1', [id(103)]);
    await as(1);
    assert.equal(await read('fixture-a'), null);
    assert.deepEqual(await resourceTitles(id(103)), []);
    assert.deepEqual(await resourceTitles(id(104)), ['Legacy resource']);
  });
});
