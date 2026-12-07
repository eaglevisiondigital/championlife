import assert from 'node:assert/strict';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { localPostgres } from './local-postgres.mjs';
import { nmiMigrationOrder } from './migration-order.mjs';

const root = new URL('../../', import.meta.url);
const read = file => readFileSync(new URL(file, root), 'utf8');
const native = process.env.TEST_NATIVE_PG === '1';
const db = native ? await localPostgres() : new PGlite();
const rows = async (sql, params = []) => (await db.query(sql, params)).rows;
const value = async (sql, params) => (await rows(sql, params))[0]?.result;
const deny = operation => assert.rejects(operation, { code: '42501' });

async function assumeRole(role, user = '') {
  await db.exec('reset role');
  await rows("select set_config('request.jwt.claim.sub', $1, false)", [user]);
  if (role !== 'postgres') await db.exec(`set role ${role}`);
}

const candidate = JSON.parse(read('config/platform/tenant-preview-sites.json'));
assert.deepEqual(candidate.map(({ slug, name }) => ({ slug, name })), [
  { slug: 'remnant-nation', name: 'Remnant Nation' },
  { slug: 'lockliel', name: 'LOCKLIEL' },
]);
const scopes = [...candidate, { slug: 'champion-life', name: 'Champion Life Church', legacy: true }].map(scope => ({
  ...scope,
  actor: randomUUID(),
  email: `owner@${scope.slug}.example.test`,
  token: randomBytes(32).toString('hex'),
}));

const people = (scope, action, payload = {}) => value(
  'select public.people_workspace($1,$2,$3) result', [scope.org, action, payload]);
const configuration = (scope, changes = null, revision = null) => value(
  'select public.tenant_configuration($1,$2,$3) result', [scope.org, changes, revision]);
const giving = scope => value("select public.giving_workspace('merchants',$1) result", [scope.org]);
const claim = scope => value('select public.claim_tenant_owner($1) result', [scope.token]);

async function provision(scope) {
  return value('select public.provision_tenant($1,$2,$3,$4,$5,$6,$7,$8,$9) result', [
    scope.slug, scope.name, scope.kind, scope.email, scope.name, 'Proof Owner',
    createHash('sha256').update(scope.token).digest('hex'), scope.brandColor, scope.givingLabel,
  ]);
}

const givingState = scope => rows(`select giving_enabled, donor_portal_enabled, text_enabled,
  recurring_enabled, pledges_enabled, manual_enabled, default_fund_id, default_destination_id
  from public.giving_organization_config where organization_id=$1`, [scope.org]);
const disabledGiving = {
  giving_enabled: false,
  donor_portal_enabled: false,
  text_enabled: false,
  recurring_enabled: false,
  pledges_enabled: false,
  manual_enabled: false,
  default_fund_id: null,
  default_destination_id: null,
};

const learnerRecords = [
  { table: 'course_enrollments', columns: '', values: '' },
  { table: 'lesson_progress', columns: ', lesson_number, status', values: ", 1, 'in_progress'" },
  { table: 'lesson_answers', columns: ', lesson_number, question_number, answer', values: ', 1, 1, $3' },
];

async function writeLearnerRecord({ table, columns, values }, actor, target) {
  const params = table === 'lesson_answers'
    ? [actor.actor, target.course, `${actor.name} protected answer`]
    : [actor.actor, target.course];
  await rows(`insert into public.${table} (user_id,course_id${columns}) values ($1,$2${values})`, params);
}

try {
  await db.exec(read('tools/backend-tests/fixtures/supabase-test-bootstrap.sql'));
  await db.exec(read('supabase/bootstrap/automatic-rls.sql'));
  for (const file of nmiMigrationOrder) await db.exec(read(`supabase/migrations/${file}`));

  for (const scope of scopes) {
    await rows('insert into auth.users (id,email,email_confirmed_at) values ($1,$2,now())', [scope.actor, scope.email]);
  }
  const legacy = scopes.find(scope => scope.legacy);
  legacy.org = await value('select id result from public.organizations where slug=$1', [legacy.slug]);
  const legacyGiving = await givingState(legacy);
  await rows(`insert into public.organization_staff_directory (organization_id,user_id,display_name)
    values ($1,$2,'Champion Life Proof Staff')`, [legacy.org, legacy.actor]);
  await rows(`insert into public.organization_staff_permissions (organization_id,user_id,permission)
    select $1,$2,unnest(array['people.read','people.create','staff.manage','tags.read','tags.manage',
      'households.read','households.manage','finance.read'])`, [legacy.org, legacy.actor]);

  for (const scope of scopes.filter(scope => !scope.legacy)) {
    await assumeRole('authenticated', scope.actor);
    await deny(() => provision(scope));
    await assumeRole('service_role');
    const pending = await provision(scope);
    scope.org = pending.organization_id;
    assert.equal(pending.slug, scope.slug);
    assert.ok(Date.parse(pending.invite_expires_at) > Date.now());
  }
  assert.equal(new Set(scopes.map(({ org }) => org)).size, scopes.length);
  for (const scope of scopes.filter(scope => !scope.legacy)) {
    await assumeRole('authenticated', scope.actor);
    for (const foreign of scopes.filter(tenant => tenant !== scope && !tenant.legacy)) {
      await deny(() => claim(foreign));
    }
    assert.deepEqual(await claim(scope), { organization_id: scope.org, slug: scope.slug, name: scope.name });
  }

  for (const scope of scopes) {
    await assumeRole('postgres');
    const storedSlug = scope.legacy ? 'getting-a-grip-on-the-basics' : `${scope.slug}--proof-course`;
    scope.course = scope.legacy
      ? await value('select id result from public.courses where organization_id=$1 and slug=$2', [scope.org, storedSlug])
      : await value(`insert into public.courses (organization_id,slug,title,total_lessons)
        values ($1,$2,$3,1) returning id result`, [scope.org, storedSlug, `${scope.name} Proof Course`]);
    assert.ok(scope.course);

    await assumeRole('authenticated', scope.actor);
    scope.person = scope.legacy
      ? await value(`insert into public.organization_people (organization_id,first_name,last_name)
        values ($1,'Champion Life','Proof Contact') returning id result`, [scope.org])
      : (await people(scope, 'list')).find(person => person.email === scope.email)?.id;
    assert.ok(scope.person);
    await rows('insert into public.households (organization_id,name) values ($1,$2)', [scope.org, `${scope.name} Proof Household`]);
    const department = await value(`insert into public.organization_departments (organization_id,name)
      values ($1,$2) returning id result`, [scope.org, `${scope.name} Proof Department`]);
    const tag = await value(`insert into public.organization_tags (organization_id,department_id,name)
      values ($1,$2,$3) returning id result`, [scope.org, department, `${scope.name} Proof Tag`]);
    await rows(`insert into public.organization_person_tags (organization_id,person_id,tag_id)
      values ($1,$2,$3)`, [scope.org, scope.person, tag]);
    for (const record of learnerRecords) await writeLearnerRecord(record, scope, scope);

    if (!scope.legacy) {
      const initial = await configuration(scope);
      assert.equal(initial.organization_id, scope.org);
      assert.equal(initial.brand_color, scope.brandColor);
      assert.equal(initial.giving_label, scope.givingLabel);
      assert.equal(initial.payments_enabled, false);
      const saved = await configuration(scope, { giving_label: `${scope.givingLabel} Updated` }, initial.revision);
      assert.equal(saved.giving_label, `${scope.givingLabel} Updated`);
      assert.equal(saved.revision, initial.revision + 1);
      assert.equal(saved.payments_enabled, false);
      await assert.rejects(() => configuration(scope, { payments_enabled: true }, saved.revision), { code: '22023' });
      await deny(() => giving(scope));
    }
  }

  for (const own of scopes) {
    await assumeRole('authenticated', own.actor);
    const workspace = await value('select public.staff_workspace_context() result');
    assert.deepEqual(workspace.organizations.map(({ id }) => id), [own.org], own.name);
    assert.deepEqual(await rows('select id from public.organizations'), [{ id: own.org }]);
    assert.ok((await people(own, 'list')).some(({ id }) => id === own.person));
    assert.deepEqual(await rows('select id from public.courses'), [{ id: own.course }]);

    for (const foreign of scopes.filter(scope => scope !== own)) {
      const direction = `${own.name} → ${foreign.name}`;
      await deny(() => people(foreign, 'list'));
      await deny(() => people(foreign, 'context'));
      await deny(() => people(own, 'detail', { person_id: foreign.person }));
      await deny(() => people(foreign, 'update', { person_id: foreign.person, first_name: 'Unauthorized edit' }));
      await deny(() => configuration(foreign));
      await deny(() => configuration(foreign, { giving_label: 'Foreign changes rejected' }, 1));
      await deny(() => giving(foreign));

      for (const table of ['organization_people', 'organization_tags', 'organization_person_tags', 'households']) {
        assert.deepEqual(await rows(`select distinct organization_id from public.${table}`),
          [{ organization_id: own.org }], `${direction} ${table} scope`);
      }
      assert.deepEqual(await rows('select id from public.courses where organization_id=$1', [foreign.org]),
        [], `${direction} course catalog scope`);
      for (const record of learnerRecords) {
        assert.deepEqual(await rows(`select user_id, course_id from public.${record.table}`),
          [{ user_id: own.actor, course_id: own.course }], `${direction} ${record.table} scope`);
        await deny(() => writeLearnerRecord(record, own, foreign));
      }
      console.log(`PASS ${direction} People, settings, giving, course records and foreign writes`);
    }
  }

  await assumeRole('postgres');
  for (const scope of scopes.filter(scope => !scope.legacy)) {
    assert.deepEqual(await givingState(scope), [disabledGiving], scope.name);
    for (const table of ['public.giving_destinations', 'public.giving_funds', 'public.giving_gateway_accounts',
      'public.giving_processor_routes', 'public.giving_sessions', 'public.giving_ledger',
      'private.payments_gateway_bindings', 'private.nmi_giving_control']) {
      assert.equal(await value(`select count(*)::int result from ${table} where organization_id=$1`, [scope.org]),
        0, `${scope.name} ${table}`);
    }
  }
  assert.deepEqual(await givingState(legacy), legacyGiving);
  console.log(`PASS dual provisioning and disabled payment state (${native ? 'native PostgreSQL' : 'PGlite'})`);
} finally {
  await db.close();
}
