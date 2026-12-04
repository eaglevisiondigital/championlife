import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { localPostgres } from './local-postgres.mjs';
import { nmiMigrationOrder } from './migration-order.mjs';
import { createCurriculumEmailWorker } from '../../supabase/functions/childrens-curriculum-email-worker/worker.mjs';

const db = process.env.TEST_NATIVE_PG === '1' ? await localPostgres() : new PGlite();
const root = new URL('../../', import.meta.url);
const read = path => readFileSync(new URL(path, root), 'utf8');
const query = (sql, parameters = []) => db.query(sql, parameters);
const value = async (sql, parameters = []) => (await query(sql, parameters)).rows[0]?.value;
const denied = operation => assert.rejects(operation, { code: '42501' });

async function actor(role, user = '') {
  await db.exec('reset role');
  await query("select set_config('request.jwt.claim.sub', $1, false)", [user]);
  if (role !== 'postgres') await db.exec(`set role ${role}`);
}

async function seedPerson(organization, name, tag, { linked = true, verified = true } = {}) {
  const user = randomUUID(), person = randomUUID(), email = `${name}@example.test`;
  await query('insert into auth.users(id, email, email_confirmed_at) values ($1, $2, case when $3::boolean then now() end)',
    [user, email, verified]);
  await query('insert into private.people(id) values ($1)', [person]);
  await query(`insert into public.organization_people (id, human_id, organization_id, user_id, first_name, last_name)
    values ($1, $1, $2, $3, $4, 'Fixture')`, [person, organization, user, name]);
  if (linked) {
    await query(`insert into public.portal_account_links (organization_id, person_id, user_id, verification_note)
      values ($1, $2, $3, 'Synthetic curriculum notice test identity')`, [organization, person, user]);
  }
  await query(`insert into public.organization_staff_directory (organization_id, person_id, user_id, display_name)
    values ($1, $2, $3, $4)`, [organization, person, user, name]);
  if (tag) await query(`insert into public.organization_person_tags (organization_id, person_id, tag_id)
    values ($1, $2, $3)`, [organization, person, tag]);
  return { user, person, email };
}

try {
  await db.exec(read('tools/backend-tests/fixtures/supabase-test-bootstrap.sql'));
  await db.exec(read('supabase/bootstrap/automatic-rls.sql'));
  for (const file of nmiMigrationOrder) await db.exec(read(`supabase/migrations/${file}`));

  const org = await value("select id value from public.organizations where slug = 'champion-life'");
  const area = await value("select id value from public.portal_areas where organization_id = $1 and area_key = 'childrens_ministry'", [org]);
  const otherOrg = await value("select id value from public.organizations where slug = 'sowgo'");
  await db.exec('alter table public.organization_departments disable trigger user; alter table public.organization_tags disable trigger user;');
  const department = await value(`insert into public.organization_departments (organization_id, name)
    values ($1, 'Synthetic Curriculum Department') returning id value`, [org]);
  const teamTag = await value(`insert into public.organization_tags (organization_id, department_id, name)
    values ($1, $2, 'Synthetic Curriculum Team') returning id value`, [org, department]);
  const publisherTag = await value(`insert into public.organization_tags (organization_id, department_id, name)
    values ($1, $2, 'Synthetic Curriculum Publisher') returning id value`, [org, department]);
  await db.exec('alter table public.organization_departments enable trigger user; alter table public.organization_tags enable trigger user;');
  await query('insert into public.portal_tag_rules (organization_id, area_id, tag_id, enabled) values ($1, $2, $3, true)', [org, area, teamTag]);
  const publisherRule = await value(`insert into public.portal_tag_rules (organization_id, area_id, tag_id, enabled)
    values ($1, $2, $3, true) returning id value`, [org, area, publisherTag]);
  await query('insert into private.childrens_ministry_publisher_rules (rule_id) values ($1)', [publisherRule]);
  await db.exec('alter table public.organization_people disable trigger user; alter table public.organization_person_tags disable trigger user;');
  const publisher = await seedPerson(org, 'publisher', publisherTag);
  const teacher = await seedPerson(org, 'teacher', teamTag);
  const departing = await seedPerson(org, 'departing', teamTag);
  const outside = await seedPerson(org, 'outside', null);
  const unlinked = await seedPerson(org, 'unlinked', teamTag, { linked: false });
  const unverified = await seedPerson(org, 'unverified', teamTag, { verified: false });
  await db.exec('alter table public.organization_people enable trigger user; alter table public.organization_person_tags enable trigger user;');

  const request = randomUUID();
  const future = new Date(Date.now() + 7 * 86400000);
  const week = { title: 'First lesson', lesson: 'Test lesson', instructions: 'Test instructions',
    service_date: future.toISOString().slice(0, 10), release_mode: 'immediate' };
  const scheduled = { ...week, title: 'Scheduled lesson', release_mode: 'scheduled', release_at: future.toISOString() };
  const publish = (id, weeks) => value('select public.childrens_publish_series($1, $2, $3, $4) value',
    [org, id, 'Synthetic series', JSON.stringify(weeks)]);
  const inbox = (organization = org) => value('select public.childrens_curriculum_notifications($1) value', [organization]);
  const readNotice = (organization, id) =>
    value('select public.childrens_curriculum_read_notification($1, $2) value', [organization, id]);
  const readPreparedCount = () => value('select count(*)::int value from private.childrens_curriculum_receipts');
  const queuedCount = () => value('select count(*)::int value from private.childrens_curriculum_notice_deliveries');
  const due = () => query('select private.childrens_curriculum_release_due()');

  await actor('authenticated', publisher.user);
  const published = await publish(request, [week, scheduled]);
  assert.deepEqual(await publish(request, [week, scheduled]), published);
  await assert.rejects(() => publish(randomUUID(), [week, { ...week, title: '' }]), { code: '22023' });
  await actor('postgres');
  assert.equal(await queuedCount(), 3, 'an invalid series rolled back its earlier immediate fanout');
  await due();
  assert.equal(await queuedCount(), 3, 'an early run does not queue a future release');
  const { rows: weeks } = await query('select id, release_at from private.childrens_curriculum_weeks order by week_number');
  const [immediate, later] = weeks;

  await actor('authenticated', teacher.user);
  const [notice] = await inbox();
  assert.deepEqual({ ...notice, released_at: new Date(notice.released_at) },
    { week_id: immediate.id, series_title: 'Synthetic series', week_title: 'First lesson', released_at: immediate.release_at, read_at: null });
  assert.equal(await readNotice(otherOrg, immediate.id), false);
  assert.equal(await readNotice(org, later.id), false);
  assert.equal(await readNotice(org, immediate.id), true);
  const firstRead = (await inbox())[0].read_at;
  assert.ok(firstRead);
  assert.equal(await readNotice(org, immediate.id), true);
  assert.equal((await inbox())[0].read_at, firstRead);
  await denied(() => query('select public.childrens_curriculum_claim_email()'));
  await denied(() => query('select * from private.childrens_curriculum_notice_deliveries'));
  for (const nonmember of [outside, unlinked, unverified]) {
    await actor('authenticated', nonmember.user);
    assert.deepEqual(await inbox(), []);
    assert.equal(await readNotice(org, immediate.id), false);
  }
  await actor('anon');
  await denied(inbox);
  await actor('postgres');
  assert.equal(await readPreparedCount(), 0, 'opening a notification does not mark a lesson prepared');

  await query('update public.portal_account_links set active = false where user_id = $1', [departing.user]);
  await query("update private.childrens_curriculum_weeks set release_at = statement_timestamp() - interval '1 second' where id = $1",
    [later.id]);
  await due();
  await due();
  assert.equal(await queuedCount(), 5, 'a due week is queued once for its eligible roster');
  await actor('authenticated', teacher.user);
  assert.deepEqual((await inbox()).map(item => item.week_id).sort(), [immediate.id, later.id].sort());
  await actor('authenticated', publisher.user);
  assert.ok((await inbox()).every(item => item.read_at === null));
  await actor('authenticated', departing.user);
  assert.deepEqual(await inbox(), []);

  const claim = () => value('select public.childrens_curriculum_claim_email() value');
  const record = (id, lease, status, providerId = null) =>
    value('select public.childrens_curriculum_record_email($1, $2, $3, $4) value', [id, lease, status, providerId]);
  await actor('postgres');
  // Select one known recipient at a time without relying on generated UUID order.
  await db.exec("update private.childrens_curriculum_notice_deliveries set email_ready_at = now() + interval '1 day'");
  await query('update private.childrens_curriculum_notice_deliveries set email_ready_at = now() where user_id = $1', [departing.user]);
  await actor('service_role');
  assert.deepEqual(await claim(), { state: 'skipped' }, 'revocation between release and email prevents delivery');
  await actor('postgres');
  const deliveryId = await value(`update private.childrens_curriculum_notice_deliveries set email_ready_at = now()
    where week_id = $1 and user_id = $2 returning id value`, [later.id, teacher.user]);
  await actor('service_role');
  const lease = await claim();
  assert.equal(lease.id, deliveryId);
  assert.equal(lease.email, teacher.email);
  assert.deepEqual(await claim(), { state: 'empty' }, 'a lease is exclusive while it is current');
  assert.equal(await record(deliveryId, randomUUID(), 'failed'), false);

  await actor('postgres');
  await query('update private.childrens_curriculum_notice_deliveries set email_ready_at = now() where id = $1', [deliveryId]);
  await actor('service_role');
  const config = {
    databaseUrl: 'https://abcdefghijklmnopqrst.supabase.co', siteUrl: 'https://preview.example.test',
    serviceKey: 'test service key', invokeSecret: 'a'.repeat(64), resendKey: 'test provider key',
    sender: 'Children’s Ministry <curriculum@example.test>',
  };
  const providerId = randomUUID(), deliveries = [];
  const worker = createCurriculumEmailWorker(config, async (url, init) => {
    const body = JSON.parse(init.body);
    if (url.endsWith('/rpc/childrens_curriculum_claim_email')) return Response.json(await claim());
    if (url.endsWith('/rpc/childrens_curriculum_record_email')) {
      assert.equal(await record(deliveryId, lease.lease, 'failed'), false, 'a stale lease cannot apply its result');
      return Response.json(await record(body.p_id, body.p_lease, body.p_status, body.p_provider_id));
    }
    assert.equal(url, 'https://api.resend.com/emails');
    deliveries.push({ body, key: init.headers['Idempotency-Key'] });
    if (deliveries.length === 1) throw new Error('Forced loss of provider response');
    return Response.json({ id: providerId });
  });
  const runWorker = token => worker(new Request(config.siteUrl, {
    method: 'POST', headers: { Authorization: 'Bearer ' + token },
    body: JSON.stringify({ email: 'ignored@example.test' }),
  }));
  assert.equal((await runWorker('b'.repeat(64))).status, 403);
  assert.equal(deliveries.length, 0);
  assert.deepEqual((await (await runWorker(config.invokeSecret)).json()).counts, { retry: 1 });
  await actor('postgres');
  await query('update private.childrens_curriculum_notice_deliveries set email_ready_at = now() where id = $1', [deliveryId]);
  await actor('service_role');
  assert.deepEqual((await (await runWorker(config.invokeSecret)).json()).counts, { sent: 1 });
  assert.equal(deliveries.length, 2);
  assert.deepEqual(deliveries[0], deliveries[1]);
  assert.deepEqual(deliveries[0].body.to, [teacher.email]);
  assert.equal(deliveries[0].key, `childrens-curriculum/${deliveryId}`);
  assert.ok(deliveries[0].body.text.includes(`https://preview.example.test/childrens-ministry?organization=${org}#week-${later.id}`));
  assert.ok(!deliveries[0].body.text.includes(scheduled.title));
  await actor('postgres');
  const result = (await query(`select email_state, email_address, email_provider_id
    from private.childrens_curriculum_notice_deliveries where id = $1`, [deliveryId])).rows[0];
  assert.deepEqual(result, { email_state: 'sent', email_address: null, email_provider_id: providerId });
  await query(`update private.childrens_curriculum_notice_deliveries
    set email_ready_at = now(), email_first_attempt_at = now() - interval '24 hours'
    where user_id = $1 and week_id = $2`, [teacher.user, immediate.id]);
  await actor('service_role');
  assert.deepEqual(await claim(), { state: 'failed' }, 'an uncertain expired attempt cannot get a fresh provider call');
  console.log('PASS immediate and scheduled release notices, scoped inbox and read state, revoked delivery, email leases and idempotent retry');
} finally {
  await db.close();
}
