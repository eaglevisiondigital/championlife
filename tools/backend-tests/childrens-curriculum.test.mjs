import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { localPostgres } from './local-postgres.mjs';
import { nmiMigrationOrder } from './migration-order.mjs';

const db = process.env.TEST_NATIVE_PG === '1' ? await localPostgres() : new PGlite();
const root = new URL('../../', import.meta.url);
const read = path => readFileSync(new URL(path, root), 'utf8');
const query = (sql, params = []) => db.query(sql, params);
const value = async (sql, params) => (await query(sql, params)).rows[0]?.value;
const denied = operation => assert.rejects(operation, { code: '42501' });

async function as(role, user = '') {
  await db.exec('reset role');
  await query("select set_config('request.jwt.claim.sub', $1, false)", [user]);
  if (role !== 'postgres') await db.exec(`set role ${role}`);
}

async function account(name) {
  return value(`insert into auth.users (id, email, email_confirmed_at)
    values (gen_random_uuid(), $1, now()) returning id as value`, [`${name.toLowerCase()}@example.test`]);
}

async function participant(org, name, tag) {
  const user = await account(name);
  const person = await value(`insert into public.organization_people (organization_id, user_id, first_name, last_name)
    values ($1, $2, $3, 'Fixture') returning id as value`, [org, user, name]);
  await query(`insert into public.portal_account_links (organization_id, user_id, person_id, verification_note)
    values ($1, $2, $3, 'Synthetic account for curriculum regression')`, [org, user, person]);
  await query(`insert into public.organization_staff_directory (organization_id, user_id, person_id, display_name)
    values ($1, $2, $3, $4)`, [org, user, person, `${name} Fixture`]);
  await query('insert into public.organization_person_tags (organization_id, person_id, tag_id) values ($1, $2, $3)',
    [org, person, tag]);
  return { user, person };
}

const list = org => value('select public.childrens_curriculum($1) as value', [org]);
const publish = (org, request, title, weeks) => value('select public.childrens_publish_series($1, $2, $3, $4) as value',
  [org, request, title, JSON.stringify(weeks)]);
const details = (org, week) => value('select public.childrens_week_details($1, $2) as value', [org, week]);
const prepared = (org, week) => value('select public.childrens_mark_prepared($1, $2)::text as value', [org, week]);
const comment = (org, week, body) => value('select public.childrens_add_comment($1, $2, $3) as value', [org, week, body]);
const upload = path => value(`insert into storage.objects (bucket_id, name, metadata)
  values ('childrens-curriculum', $1, '{"size": 12,"mimetype":"application/pdf"}') returning name as value`, [path]);
const uploadedPaths = async () => (await query(`select name from storage.objects
  where bucket_id = 'childrens-curriculum' order by name`)).rows.map(row => row.name);

try {
  await db.exec(read('tools/backend-tests/fixtures/supabase-test-bootstrap.sql'));
  await db.exec(read('supabase/bootstrap/automatic-rls.sql'));
  for (const file of nmiMigrationOrder) await db.exec(read(`supabase/migrations/${file}`));

  const org = await value("select id as value from public.organizations where slug = 'champion-life'");
  const otherOrg = await value("select id as value from public.organizations where slug = 'sowgo'");
  const area = await value(`select id as value from public.portal_areas
    where organization_id = $1 and area_key = 'childrens_ministry'`, [org]);
  const admin = await account('Admin');
  await query(`insert into public.organization_staff_directory (organization_id, user_id, display_name)
    values ($1, $2, 'Portal admin fixture')`, [org, admin]);
  await query(`insert into public.organization_staff_permissions (organization_id, user_id, permission)
    select $1, $2, unnest(array['people.read','people.create','tags.read','tags.manage','portal.manage','staff.manage'])`, [org, admin]);
  await as('postgres', admin);
  const department = await value(`insert into public.organization_departments (organization_id, name)
    values ($1, 'Children''s Ministry') returning id as value`, [org]);
  const tags = {};
  for (const name of ['Teacher', 'Publisher']) {
    const tag = await value(`insert into public.organization_tags (organization_id, department_id, name)
      values ($1, $2, $3) returning id as value`, [org, department, name]);
    tags[name] = tag;
    const { id: rule } = await value('select public.set_portal_tag_rule($1, $2, $3, true, 0) as value',
      [org, area, tag]);
    if (name === 'Publisher') await query('insert into private.childrens_ministry_publisher_rules values ($1)', [rule]);
  }

  const teacher = await participant(org, 'Teacher', tags.Teacher);
  const colleague = await participant(org, 'Colleague', tags.Teacher);
  const publisher = await participant(org, 'Publisher', tags.Publisher);
  const today = await value("select ((statement_timestamp() at time zone 'America/Chicago')::date)::text as value");
  const nextWeek = await value("select (((statement_timestamp() at time zone 'America/Chicago')::date) + 7)::text as value");
  const later = new Date(Date.now() + 6 * 86400000).toISOString();
  const request = randomUUID();
  const path = `${org}/${publisher.user}/${request}/${randomUUID()}`;
  const futurePath = `${org}/${publisher.user}/${request}/${randomUUID()}`;
  const abandonedPath = `${org}/${publisher.user}/${randomUUID()}/${randomUUID()}`;
  const baseWeek = {
    title: 'Welcome',
    lesson: 'Start with the story.',
    instructions: 'Prepare the room first.',
    service_date: today,
    release_mode: 'immediate',
    media_links: [{ title: 'Video', url: 'https://example.test/video' }],
    files: [{ title: 'Handout.pdf', path }],
  };
  const futureWeek = {
    ...baseWeek, title: 'Next Sunday', release_mode: 'scheduled', release_at: later, service_date: nextWeek,
    files: [{ title: 'Future handout.pdf', path: futurePath }],
  };

  await query(`insert into private.person_serving_entries
    (organization_id, person_id, area, area_name, role, starts_at, created_by)
    values ($1, $2, 'kids', 'Champion Kids', 'Teach', ($4::date + time '10:30') at time zone 'America/Chicago', $3),
      ($1, $5, 'kids', 'Champion Kids', 'Assist', ($4::date + time '11:30') at time zone 'America/Chicago', $3),
      ($1, $2, 'youth', 'Champion Youth', 'Support', ($4::date + time '12:30') at time zone 'America/Chicago', $3)`,
  [org, teacher.person, admin, today, colleague.person]);

  await as('anon');
  await denied(() => list(org));
  await denied(() => upload(path));
  assert.deepEqual(await uploadedPaths(), []);

  await as('authenticated', admin);
  await denied(() => list(org));
  await denied(() => upload(path));
  assert.deepEqual(await uploadedPaths(), []);

  await as('authenticated', teacher.user);
  const empty = await list(org);
  assert.deepEqual(empty.series, []);
  assert.equal(empty.current_week_id, null);
  assert.deepEqual(empty.serving_schedule.map(row => row.role), ['Teach']);
  await denied(() => list(otherOrg));
  await denied(() => upload(`${org}/${teacher.user}/${request}/${randomUUID()}`));
  await denied(() => publish(org, request, 'Forbidden', [baseWeek]));
  await denied(() => query('select * from private.childrens_curriculum_weeks'));

  await as('authenticated', publisher.user);
  await denied(() => upload('no-org/no-person/no-request/no-object'));
  await denied(() => upload(`${org}/${teacher.user}/${request}/${randomUUID()}`));
  await denied(() => upload(`${otherOrg}/${publisher.user}/${request}/${randomUUID()}`));
  assert.equal(await upload(path), path);
  assert.equal(await upload(futurePath), futurePath);
  assert.equal(await upload(abandonedPath), abandonedPath);

  await assert.rejects(() => publish(org, request, 'Incomplete series', [
    baseWeek, { ...futureWeek, files: [{ title: 'Missing.pdf', path: abandonedPath }] },
  ]), { code: '22023' });
  assert.deepEqual((await list(org)).series, [], 'the first week rolls back when the second is invalid');
  assert.deepEqual(await value('select public.childrens_curriculum_notifications($1) as value', [org]), [],
    'notice for the rolled back week must also roll back');

  const series = await publish(org, request, 'Growing Together', [baseWeek, futureWeek]);
  assert.deepEqual(await publish(org, request, 'Growing Together', [baseWeek, futureWeek]), series);
  await assert.rejects(() => publish(org, request, 'Different series', [baseWeek, futureWeek]), { code: '22023' });
  const publisherView = await list(org);
  assert.equal(publisherView.series.length, 1);
  assert.equal(publisherView.series[0].id, series.id);
  const [week, future] = publisherView.series[0].weeks;
  assert.deepEqual([week.week_number, future.week_number], [1, 2]);
  assert.deepEqual([week.released, future.released], [true, false]);
  assert.deepEqual(week.media_links, baseWeek.media_links);
  assert.equal(publisherView.current_week_id, week.id);
  assert.equal((await details(org, future.id)).comments.length, 0);
  assert.ok((await uploadedPaths()).includes(futurePath));

  await as('authenticated', teacher.user);
  const teacherView = await list(org);
  assert.deepEqual(teacherView.series[0].weeks.map(row => row.id), [week.id]);
  assert.deepEqual(teacherView.serving_schedule.map(row => row.role), ['Teach']);
  assert.deepEqual(await uploadedPaths(), [path]);
  await denied(() => details(org, future.id));
  await denied(() => prepared(org, future.id));
  await denied(() => comment(org, future.id, 'Too early'));
  await denied(() => prepared(otherOrg, week.id));
  await denied(() => comment(otherOrg, week.id, 'Cross-tenant'));
  await denied(() => query('select * from private.childrens_curriculum_receipts'));

  const firstReceipt = await prepared(org, week.id);
  assert.ok(firstReceipt);
  assert.equal(await prepared(org, week.id), firstReceipt);
  const reply = await comment(org, week.id, 'Can we use an extra handout?');
  assert.equal(reply.author, 'Teacher Fixture');
  assert.deepEqual(await details(org, week.id), { comments: [reply], preparation: null });

  await as('authenticated', colleague.user);
  assert.deepEqual(await details(org, week.id), { comments: [reply], preparation: null });
  assert.equal((await list(org)).series[0].weeks[0].prepared_at, null);

  await as('authenticated', publisher.user);
  const publisherDetails = await details(org, week.id);
  const statuses = Object.fromEntries(publisherDetails.preparation.map(row => [row.name, row]));
  assert.equal(statuses['Teacher Fixture'].person_id, teacher.person);
  assert.ok(statuses['Teacher Fixture'].prepared_at);
  assert.equal(statuses['Teacher Fixture'].serving, true);
  assert.equal(statuses['Colleague Fixture'].prepared_at, null);
  assert.equal(statuses['Colleague Fixture'].serving, true);
  assert.equal(statuses['Publisher Fixture'].serving, false);
  assert.deepEqual(publisherDetails.comments, [reply]);

  await as('postgres');
  await query(`update private.childrens_curriculum_weeks set release_at = statement_timestamp() - interval '1 second' where id = $1`,
    [future.id]);
  await as('authenticated', teacher.user);
  assert.deepEqual((await list(org)).series[0].weeks.map(row => [row.id, row.released]), [[week.id, true], [future.id, true]]);
  assert.deepEqual(await uploadedPaths(), [path, futurePath].sort());
  assert.deepEqual(await details(org, future.id), { comments: [], preparation: null });

  await as('postgres');
  await query('update public.portal_account_links set active = false where user_id = $1 and organization_id = $2',
    [teacher.user, org]);
  await as('authenticated', teacher.user);
  assert.deepEqual(await uploadedPaths(), []);
  await denied(() => list(org));
  await denied(() => details(org, week.id));
  await denied(() => comment(org, week.id, 'No access'));
  console.log('PASS atomic and retry-safe series, scheduled material and private files, own schedule, receipts and team replies');
} finally {
  await db.close();
}
