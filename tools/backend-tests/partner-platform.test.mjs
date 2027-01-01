import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { localPostgres } from './local-postgres.mjs';
import { nmiMigrationOrder } from './migration-order.mjs';

// Disposable database and synthetic Auth claims. No project credentials or hosted endpoints.
const db = process.env.TEST_NATIVE_PG === '1' ? await localPostgres() : new PGlite();
const root = new URL('../../', import.meta.url);
const read = path => readFileSync(new URL(path, root), 'utf8');
const query = (sql, values = []) => db.query(sql, values);
const value = async (sql, values) => (await query(sql, values)).rows[0]?.value;
const denied = operation => assert.rejects(operation, { code: '42501' });

async function as(role, user = '') {
  await db.exec('reset role');
  await query("select set_config('request.jwt.claim.sub', $1, false)", [user]);
  if (role !== 'postgres') await db.exec(`set role ${role}`);
}

async function createUser(name, { verified = true, anonymous = false } = {}) {
  const user = randomUUID();
  await query(`insert into auth.users (id, email, email_confirmed_at, is_anonymous)
    values ($1, $2, case when $3::boolean then now() end, $4)`,
  [user, `${name}@example.test`, verified, anonymous]);
  return user;
}

async function createTenant({ slug, name, accent, givingPath = null }, admin) {
  const id = await value(`insert into public.organizations (slug, name, kind)
    values ($1, $2, 'church') on conflict (slug) do update set name = excluded.name returning id as value`,
  [slug, name]);
  const watch = { schedule: [{ name: `${name} service`, days: [0], hour: 10, minute: 0 }] };
  await query(`insert into private.tenant_configurations (organization_id, brand_color, giving_label)
    values ($1, $2, $3)`, [id, accent, `${name} Giving`]);
  await query(`insert into private.partner_platform_settings (organization_id, watch, giving_path)
    values ($1, $2, $3) on conflict (organization_id) do update set watch = excluded.watch, giving_path = excluded.giving_path`,
  [id, watch, givingPath]);
  await query(`insert into public.organization_staff_directory (organization_id, user_id, display_name)
    values ($1, $2, 'Fictional Portal Administrator')`, [id, admin]);
  await query(`insert into public.organization_staff_permissions (organization_id, user_id, permission)
    select $1, $2, unnest(array['people.read', 'people.create', 'tags.read', 'tags.manage', 'portal.manage', 'staff.manage'])`,
  [id, admin]);

  const area = await value(`select id as value from public.portal_areas
    where organization_id = $1 and area_key = 'partner_platform'`, [id]);
  assert.ok(area, 'tenant provisioning creates a Partner Platform area');
  await as('authenticated', admin);
  const department = await value(`insert into public.organization_departments (organization_id, name)
    values ($1, 'Participant Access') returning id as value`, [id]);
  const tag = await value(`insert into public.organization_tags (organization_id, department_id, name)
    values ($1, $2, 'Partner') returning id as value`, [id, department]);
  const plainTag = await value(`insert into public.organization_tags (organization_id, department_id, name)
    values ($1, $2, 'Newsletter Member') returning id as value`, [id, department]);
  await query('select public.set_portal_tag_rule($1, $2, $3, true, 0)', [id, area, tag]);
  await as('postgres');
  return { id, area, tag, plainTag, slug, name, accent, watch, givingPath };
}

async function createParticipant(tenant, admin, name, user, { linked = true, tag = tenant.tag } = {}) {
  await as('authenticated', admin);
  const person = await value(`insert into public.organization_people (organization_id, first_name, last_name)
    values ($1, $2, 'Fixture') returning id as value`, [tenant.id, name]);
  await query(`insert into public.organization_person_tags (organization_id, person_id, tag_id)
    values ($1, $2, $3)`, [tenant.id, person, tag]);
  await as('postgres');
  if (linked) {
    // Seed even the malformed Auth cases so the admission check has to reject them.
    await query(`insert into public.portal_account_links (organization_id, person_id, user_id, verification_note)
      values ($1, $2, $3, 'Synthetic reviewed account for database test')`, [tenant.id, person, user]);
  }
  return person;
}

const context = () => value('select public.partner_platform_context() as value');
const catalog = organization => value('select public.partner_course_catalog($1) as value', [organization]);
const lesson = (organization, course, actor, number = 1, submission = null) =>
  value('select public.partner_grip_lesson($1, $2, $3, $4, $5) as value', [organization, course, number, actor, submission]);

async function verifyOwnContext(user, tenant) {
  await as('authenticated', user);
  assert.deepEqual(await context(), [{
    id: tenant.id, name: tenant.name, slug: tenant.slug, accent: tenant.accent, watch: tenant.watch,
    giving: tenant.givingPath ? { href: tenant.givingPath, label: `${tenant.name} Giving` } : null,
  }]);
  const { rows } = await query("select id from public.portal_areas where area_key = 'partner_platform'");
  assert.deepEqual(rows, [{ id: tenant.area }]);
  await denied(() => query('select * from private.partner_platform_settings'));
}

try {
  await db.exec(read('tools/backend-tests/fixtures/supabase-test-bootstrap.sql'));
  await db.exec(read('supabase/bootstrap/automatic-rls.sql'));
  for (const file of nmiMigrationOrder) await db.exec(read(`supabase/migrations/${file}`));

  const admin = await createUser('portal-staff');
  const firstPartner = await createUser('first-partner');
  const secondPartner = await createUser('second-partner');
  const unrelated = await createUser('unrelated');
  const ordinary = await createUser('ordinary');
  const unverified = await createUser('unverified', { verified: false });
  const anonymous = await createUser('anonymous', { anonymous: true });
  const first = await createTenant({
    slug: 'champion-life', name: 'Champion Life Church', accent: '#a91528', givingPath: '/giving-portal.html',
  }, admin);
  const second = await createTenant({ slug: 'harborlight-fellowship', name: 'Harborlight', accent: '#164f55' }, admin);
  const firstPerson = await createParticipant(first, admin, 'First', firstPartner);
  await createParticipant(second, admin, 'Second', secondPartner);
  await createParticipant(second, admin, 'First in another tenant', firstPartner, { tag: second.plainTag });
  await createParticipant(first, admin, 'Unrelated tag', unrelated, { linked: false });
  await createParticipant(first, admin, 'Ordinary', ordinary, { tag: first.plainTag });
  await createParticipant(first, admin, 'Unverified', unverified);
  await createParticipant(second, admin, 'Anonymous', anonymous);

  await assert.rejects(() => query(`insert into public.portal_tag_rules (organization_id, area_id, tag_id, enabled)
    values ($1, $2, $3, true)`, [first.id, first.area, second.tag]), { code: '23503' });
  const grip = await value(`select id::text as value from public.courses
    where slug = 'getting-a-grip-on-the-basics' and organization_id = $1`, [first.id]);
  assert.ok(grip, 'baseline course retains its owning tenant');
  const otherCourse = await value(`insert into public.courses (organization_id,slug,title,total_lessons)
    values ($1,'harborlight-welcome','Harborlight Welcome',1) returning id::text as value`, [second.id]);

  await verifyOwnContext(firstPartner, first);
  await verifyOwnContext(secondPartner, second);
  console.log('PASS both partners receive only their own tenant identity, and raw settings remain private');

  assert.deepEqual((await catalog(second.id)).map(({ id, player }) => ({ id, player })), [{ id: otherCourse, player: null }]);
  assert.deepEqual(await catalog(first.id), []);
  await denied(() => lesson(first.id, grip, secondPartner));
  await denied(() => lesson(second.id, grip, secondPartner));
  await denied(() => lesson(second.id, otherCourse, secondPartner));
  await verifyOwnContext(firstPartner, first);
  assert.deepEqual((await catalog(first.id)).map(({ id, player }) => ({ id, player })), [{ id: grip, player: 'grip' }]);
  assert.deepEqual(await catalog(second.id), []);
  await denied(() => lesson(first.id, grip, secondPartner));
  // The original release capped the 13-lesson course at 11.
  assert.equal((await catalog(first.id))[0].total_lessons, 13);
  await denied(() => lesson(first.id, grip, firstPartner, 12));
  await as('postgres');
  await db.exec(read('supabase/release/partner-grip-final-lessons-forward-candidate.sql'));
  await as('authenticated', firstPartner);
  assert.deepEqual(await lesson(first.id, grip, firstPartner), { answers: [], progress: null, profile: null });
  const submission = { completed: true, answers: { 1: 'Fixture response' }, profile: { firstName: 'First', lastName: 'Fixture' } };
  assert.deepEqual(await lesson(first.id, grip, firstPartner, 1, submission), { saved: true });
  assert.deepEqual(await lesson(first.id, grip, firstPartner, 1, submission), { saved: true });
  assert.deepEqual(await lesson(first.id, grip, firstPartner), {
    answers: [{ question_number: 1, answer: 'Fixture response' }],
    progress: { status: 'completed' }, profile: { first_name: 'First', last_name: 'Fixture', phone: null },
  });
  assert.equal(await value('select count(*)::int as value from public.course_enrollments where course_id = $1', [grip]), 1);
  console.log('PASS catalogs isolate both tenants and learner records load/save through the existing course tables');

  // Lesson 12 Part 1 uses the offset from #273. Part 2 retains the original answer numbers.
  const save = (number, answers, completed) =>
    lesson(first.id, grip, firstPartner, number, { ...submission, answers, completed });
  assert.deepEqual(await save(12, { 21: 'Part one' }, false), { saved: true });
  assert.equal((await lesson(first.id, grip, firstPartner, 12)).progress.status, 'in_progress');
  assert.deepEqual(await save(12, { 1: 'Part two' }, true), { saved: true });
  const split = await lesson(first.id, grip, firstPartner, 12);
  assert.equal(split.progress.status, 'completed');
  assert.deepEqual(split.answers, [
    { question_number: 1, answer: 'Part two' }, { question_number: 21, answer: 'Part one' },
  ]);
  assert.deepEqual(await save(13, { 1: 'Final lesson' }, true), { saved: true });
  assert.deepEqual((await lesson(first.id, grip, firstPartner, 13)).answers,
    [{ question_number: 1, answer: 'Final lesson' }]);
  await as('postgres');
  await query('update public.courses set total_lessons = 11 where id = $1', [grip]);
  await as('authenticated', firstPartner);
  await denied(() => lesson(first.id, grip, firstPartner, 12));
  await as('postgres');
  await query('update public.courses set total_lessons = 14 where id = $1', [grip]);
  await as('authenticated', firstPartner);
  await denied(() => save(14, { 1: 'No player' }, true));
  await as('postgres');
  await query('update public.courses set total_lessons = 13 where id = $1', [grip]);
  console.log('PASS Partner lessons 12 and 13 round-trip within the catalog and player limits');

  for (const user of [admin, ordinary, unrelated, unverified, anonymous]) {
    await as('authenticated', user);
    assert.deepEqual(await context(), []);
    assert.deepEqual(await catalog(first.id), []);
    assert.deepEqual(await catalog(second.id), []);
    await denied(() => lesson(first.id, grip, user));
  }
  await as('anon');
  await denied(context);
  await denied(() => catalog(first.id));
  await denied(() => lesson(first.id, grip, firstPartner));
  console.log('PASS portal-management staff, ordinary tagged accounts, unrelated tags, unverified and anonymous identities receive no partner data');

  await as('authenticated', admin);
  await query('select public.set_portal_tag_rule($1, $2, $3, false, 1)', [first.id, first.area, first.tag]);
  await as('authenticated', firstPartner);
  assert.deepEqual(await context(), []);
  assert.deepEqual(await catalog(first.id), []);
  await denied(() => lesson(first.id, grip, firstPartner, 1, submission));
  await verifyOwnContext(secondPartner, second);

  await as('authenticated', admin);
  await query('select public.set_portal_tag_rule($1, $2, $3, true, 2)', [first.id, first.area, first.tag]);
  await verifyOwnContext(firstPartner, first);
  await as('authenticated', admin);
  await query('update public.organization_person_tags set active = false where organization_id = $1 and person_id = $2 and tag_id = $3',
    [first.id, firstPerson, first.tag]);
  await as('authenticated', firstPartner);
  assert.deepEqual(await context(), []);
  assert.deepEqual(await catalog(first.id), []);
  await denied(() => lesson(first.id, grip, firstPartner));
  await verifyOwnContext(secondPartner, second);

  await as('authenticated', admin);
  await query('update public.organization_person_tags set active = true where organization_id = $1 and person_id = $2 and tag_id = $3',
    [first.id, firstPerson, first.tag]);
  await verifyOwnContext(firstPartner, first);
  await as('postgres');
  await query('update public.portal_account_links set active = false where organization_id = $1 and user_id = $2', [first.id, firstPartner]);
  await as('authenticated', firstPartner);
  assert.deepEqual(await context(), []);
  assert.deepEqual(await catalog(first.id), []);
  await denied(() => lesson(first.id, grip, firstPartner));
  console.log('PASS disabling a rule, revoking a tag or revoking an account link removes data on the next request');
} finally {
  await db.close();
}
