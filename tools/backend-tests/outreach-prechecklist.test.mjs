import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { localPostgres } from './local-postgres.mjs';
import { outreachOperationalOrder } from './outreach-operational-fixture-order.mjs';

const db = process.env.TEST_NATIVE_PG === '1' ? await localPostgres() : new PGlite();
const read = path => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8');
const query = (sql, args = []) => db.query(sql, args);
const single = async (sql, args = []) => (await query(sql, args)).rows[0];
const rpc = async (sql, args = []) => (await single(sql, args)).value;
const config = slug => rpc('select public.outreach_prechecklist_config($1) value', [slug]);
const workspace = (action, campaign = null, submission = null) => rpc(
  'select public.outreach_prechecklist_workspace($1,$2,$3) value', [action, campaign, submission],
);
const submit = (slug, key, answers) => rpc(
  'select public.outreach_prechecklist_submit($1,$2,$3,$4) value', [slug, key, answers, 'a'.repeat(64)],
);
const delivery = (action, id, lease = null, data = {}) => rpc(
  'select public.outreach_prechecklist_delivery($1,$2,$3,$4) value', [action, id, lease, data],
);
const setup = (campaign, action, payload = {}) => rpc(
  'select public.outreach_prechecklist_setup($1,$2,$3) value', [campaign, action, payload],
);

async function as(role, user = '') {
  await db.exec('reset role');
  await query("select set_config('request.jwt.claim.sub',$1,false)", [user]);
  await db.exec(`set role ${role}`);
}

async function createInstance(organizationId, slug, church) {
  const { id } = await single(`
    insert into public.outreach_campaigns(organization_id,code,name,public_slug,city,state_province,country,timezone,status)
    values($1,$2,$3,$4,'Synthetic City','LA','US','America/Chicago','preparing') returning id
  `, [organizationId, slug.replaceAll('-', '_'), `${church} outreach`, slug]);
  await query(`
    insert into private.outreach_prechecklist_instances(campaign_id,enabled,host_church_name,coordinator_name,coordinator_email)
    values($1,true,$2,'Synthetic Other Coordinator','other-coordinator@example.test')
  `, [id, church]);
  return { id, slug };
}

const mindenSlug = 'minden-2026';
const answers = {
  responsibilities: ['candy'],
  workers: {
    registration: '2 (synthetic test)',
    bike_distribution: '0',
    temporary_tattoos_face_painting: '1',
    medical: '0',
    inflatables: '2',
    water_stations: '1',
    setup: '3',
    altar_care: '2',
  },
  demographics: 'spanish_population_yes',
  supplies: {
    tables_8ft: '0',
    tables_6ft: '3',
    tables_4ft: '1',
    igloos: '1',
    coolers: '1',
    bibles: '20',
    folding_chairs: '5',
    bottled_water: '2',
    trash_cans: '2',
    tents: '1',
  },
};

try {
  await db.exec(read('tools/backend-tests/fixtures/supabase-test-bootstrap.sql'));
  await db.exec('alter table auth.users add column banned_until timestamptz, add column deleted_at timestamptz');
  await db.exec(read('supabase/bootstrap/automatic-rls.sql'));
  for (const migration of outreachOperationalOrder) await db.exec(read(`supabase/migrations/${migration}`));
  await db.exec(read('supabase/release/dream-track-v1-forward-candidate.sql'));
  await db.exec(read('supabase/migrations/20261117190320_outreach_volunteer_applications_v1.sql'));
  await db.exec(read('supabase/migrations/20261117191223_outreach_volunteer_review_list_fix.sql'));
  await db.exec(read('supabase/release/outreach-team-travel-v1-forward-candidate.sql'));
  await db.exec(read('supabase/release/outreach-staff-access-v1-forward-candidate.sql'));
  await db.exec(read('supabase/release/outreach-prechecklist-v1-forward-candidate.sql'));

  const minden = await single(`
    select c.id, c.organization_id from public.outreach_campaigns c
    join public.organizations o on o.id=c.organization_id
    where o.slug='sowgo' and c.code='minden_la_2026'
  `);
  const otherTenant = await single('select id from public.organizations where id<>$1 order by slug limit 1', [minden.organization_id]);
  const sameTenantCampaign = await createInstance(minden.organization_id, 'synthetic-in-tenant', 'Synthetic In-Tenant Church');
  const otherTenantCampaign = await createInstance(otherTenant.id, 'synthetic-other-tenant', 'Synthetic Other-Tenant Church');
  const configurable = await single(`
    insert into public.outreach_campaigns(organization_id,code,name,public_slug,city,state_province,country,timezone,status)
    values($1,'synthetic_setup','Synthetic Setup','synthetic-setup','Synthetic City','LA','US','America/Chicago','preparing') returning id
  `, [minden.organization_id]);
  const administrator = randomUUID();
  await query("insert into auth.users(id,email,email_confirmed_at) values($1,'checklist-admin@example.test',now())", [administrator]);
  await query("insert into public.organization_staff_directory(organization_id,user_id,display_name) values($1,$2,'Synthetic administrator')", [minden.organization_id, administrator]);
  await query("insert into public.organization_staff_permissions(organization_id,user_id,permission) values($1,$2,'staff.manage'),($1,$2,'registrations.view')", [minden.organization_id, administrator]);
  const coordinator = randomUUID();
  await query("insert into auth.users(id,email,email_confirmed_at) values($1,'minden-coordinator@example.test',now())", [coordinator]);
  await query("insert into public.organization_staff_directory(organization_id,user_id,display_name) values($1,$2,'Synthetic Minden coordinator')", [minden.organization_id, coordinator]);
  await query(`
    insert into public.outreach_campaign_assignments(campaign_id,user_id,role_key,capabilities,reason)
    values($1,$2,'outreach_coordinator',array['view','registration.view'],'Synthetic Minden campaign scope')
  `, [minden.id, coordinator]);

  const instanceDetails = {
    revision: 0, enabled: false, host_church_name: 'Synthetic Setup Church',
    coordinator_name: 'Synthetic Campaign Coordinator', coordinator_email: 'reviewed@example.test',
  };
  await as('authenticated', coordinator);
  await assert.rejects(() => setup(minden.id, 'get'), {code:'42501'});
  await assert.rejects(() => setup(configurable.id, 'save', instanceDetails), {code:'42501'});
  await as('authenticated', administrator);
  await assert.rejects(() => setup(otherTenantCampaign.id, 'get'), {code:'42501'});
  assert.equal((await setup(configurable.id, 'get')).instance, null);
  const configured = await setup(configurable.id, 'save', instanceDetails);
  assert.equal(configured.instance.revision, 1);
  assert.equal(configured.instance.enabled, false);
  await as('anon');
  assert.equal(await config('synthetic-setup'), null);
  await assert.rejects(() => setup(configurable.id, 'get'), {code:'42501'});
  await as('authenticated', administrator);
  await assert.rejects(() => setup(configurable.id, 'save', {...instanceDetails, enabled:true}), {code:'40001'});
  assert.equal((await setup(configurable.id, 'save', {...instanceDetails, revision:1, enabled:true})).instance.revision, 2);
  await as('anon');
  assert.equal((await config('synthetic-setup')).coordinator_email, instanceDetails.coordinator_email);
  await as('postgres');
  const setupAudit = await single("select count(*)::int n from public.outreach_campaign_audit where campaign_id=$1 and actor_user_id=$2 and kind='prechecklist.instance.saved'", [configurable.id, administrator]);
  assert.equal(setupAudit.n, 2);
  console.log('PASS scoped administrator creates, enables, and audits only its campaign instance with revision protection');

  const requestKey = randomUUID();
  await as('anon');
  const instance = await config(mindenSlug);
  assert.deepEqual(instance, {
    slug: mindenSlug,
    host_church_name: 'Living Word Church of Minden',
    city: 'Minden',
    state_province: 'LA',
    coordinator_name: 'Kelsea Johnson',
    coordinator_email: 'outreach@championlifefwb.com',
    title: 'OUTREACH Pre-Checklist and Agreement - Host Church: Living Word Church of Minden, Minden, LA',
  });
  assert.equal(await config('synthetic-unknown-campaign'), null);
  const generated = await config(sameTenantCampaign.slug);
  assert.equal(generated.title, 'OUTREACH Pre-Checklist and Agreement - Host Church: Synthetic In-Tenant Church, Synthetic City, LA');
  assert.equal(generated.coordinator_name, 'Synthetic Other Coordinator');
  assert.equal(generated.coordinator_email, 'other-coordinator@example.test');
  await assert.rejects(() => submit(mindenSlug, requestKey, answers), { code: '42501' });
  await assert.rejects(() => workspace('list', minden.id), { code: '42501' });
  await assert.rejects(() => query('select * from private.outreach_prechecklist_submissions'), { code: '42501' });
  console.log('PASS canonical Minden configuration is public; raw intake and staff RPC require their roles');

  await as('service_role');
  const invalidAnswers = [
    { ...answers, responsibilities: [] },
    { ...answers, responsibilities: ['candy', 'unrecognized'] },
    { ...answers, workers: { ...answers.workers, registration: ' ' } },
    { ...answers, demographics: ['spanish_population_yes'] },
    { ...answers, supplies: { ...answers.supplies, bibles: null } },
    { ...answers, extra: 'unapproved field' },
  ];
  for (const invalid of invalidAnswers) {
    await assert.rejects(() => submit(mindenSlug, randomUUID(), invalid), { code: '22023' });
  }
  const saved = await submit(mindenSlug, requestKey, answers);
  assert.equal(saved.accepted, true);
  assert.match(saved.submission_id, /^[a-f0-9-]{36}$/);
  assert.deepEqual(await submit(mindenSlug, requestKey, answers), saved);
  assert.deepEqual(await submit(mindenSlug, requestKey, {
    ...answers,
    workers: { ...answers.workers, registration: 'changed retry' },
  }), { accepted: false, reason: 'conflict' });
  const sameTenantSaved = await submit(sameTenantCampaign.slug, requestKey, answers);
  const otherTenantSaved = await submit(otherTenantCampaign.slug, requestKey, answers);
  assert.equal(sameTenantSaved.accepted, true);
  assert.equal(otherTenantSaved.accepted, true);
  assert.equal(new Set([saved.submission_id, sameTenantSaved.submission_id, otherTenantSaved.submission_id]).size, 3);
  console.log('PASS server validation and idempotent Minden submission');

  const claim = await delivery('claim', saved.submission_id);
  assert.equal(claim.state, 'claimed');
  assert.equal(claim.submission_id, saved.submission_id);
  assert.deepEqual(claim.payload, { coordinator_email: instance.coordinator_email, title: instance.title });
  assert.notEqual((await delivery('claim', saved.submission_id)).state, 'claimed');
  const providerId = randomUUID();
  await assert.rejects(() => delivery('result', saved.submission_id, randomUUID(), { state: 'accepted', provider_id: providerId }), { code: '42501' });
  await delivery('result', saved.submission_id, claim.lease, { state: 'accepted', provider_id: providerId });
  assert.notEqual((await delivery('claim', saved.submission_id)).state, 'claimed');
  console.log('PASS one durable notification is claimable per submission and cannot be reclaimed after provider acceptance');

  const ready = await delivery('claim', null);
  assert.equal(ready.state, 'claimed');
  assert.ok([sameTenantSaved.submission_id, otherTenantSaved.submission_id].includes(ready.submission_id));
  await delivery('result', ready.submission_id, ready.lease, { state: 'pending', retry_after: 20000 });
  assert.equal((await delivery('claim', ready.submission_id)).state, 'pending');
  await as('postgres');
  const checkBackoff = (id, minSeconds, maxSeconds) => single(`
    select next_attempt_at between clock_timestamp() + make_interval(secs => $2)
      and clock_timestamp() + make_interval(secs => $3) as delayed
    from private.outreach_prechecklist_mail where submission_id=$1
  `, [id, minSeconds, maxSeconds]);
  assert.equal((await checkBackoff(ready.submission_id, 3590, 3600)).delayed, true);
  await query('update private.outreach_prechecklist_mail set next_attempt_at=clock_timestamp() where submission_id=$1', [ready.submission_id]);
  await as('service_role');
  const retry = await delivery('claim', ready.submission_id);
  assert.equal(retry.state, 'claimed');
  assert.equal(retry.key, ready.key);
  assert.notEqual(retry.lease, ready.lease);
  await delivery('result', retry.submission_id, retry.lease, { state: 'pending', retry_after: 1 });
  await as('postgres');
  assert.equal((await checkBackoff(retry.submission_id, 50, 60)).delayed, true);
  console.log('PASS due notifications can be claimed by the scheduler and retry with the same provider key and bounded backoff');

  await as('authenticated', coordinator);
  assert.deepEqual((await workspace('campaigns')).campaigns.map(campaign => campaign.id), [minden.id]);
  const list = await workspace('list', minden.id);
  assert.equal(list.campaign.id, minden.id);
  assert.equal(list.submissions.length, 1);
  assert.equal(list.submissions[0].id, saved.submission_id);
  const detail = await workspace('detail', minden.id, saved.submission_id);
  assert.equal(detail.id, saved.submission_id);
  assert.equal(detail.campaign.id, minden.id);
  assert.equal(detail.notification_state, 'accepted');
  assert.deepEqual(detail.answers, answers);
  await assert.rejects(() => submit(mindenSlug, randomUUID(), answers), { code: '42501' });
  await assert.rejects(() => delivery('claim', saved.submission_id), { code: '42501' });
  await assert.rejects(() => query('select * from private.outreach_prechecklist_submissions'), { code: '42501' });
  console.log('PASS campaign coordinator can read the saved list and complete answers; submission and mail operations stay private');

  for (const [campaign, submission] of [[sameTenantCampaign, sameTenantSaved], [otherTenantCampaign, otherTenantSaved]]) {
    await assert.rejects(() => workspace('list', campaign.id), { code: '42501' });
    await assert.rejects(() => workspace('detail', campaign.id, submission.submission_id), { code: '42501' });
    await assert.rejects(() => workspace('detail', minden.id, submission.submission_id), { code: '42501' });
  }
  await as('postgres');
  await query("update auth.users set banned_until=clock_timestamp()+interval '1 hour' where id=$1", [coordinator]);
  await as('authenticated', coordinator);
  await assert.rejects(() => workspace('list', minden.id), { code: '42501' });
  await as('postgres');
  await query('update auth.users set banned_until=null where id=$1', [coordinator]);
  await query('update public.outreach_campaign_assignments set active=false where campaign_id=$1 and user_id=$2', [minden.id, coordinator]);
  await as('authenticated', coordinator);
  await assert.rejects(() => workspace('list', minden.id), { code: '42501' });
  assert.deepEqual((await workspace('campaigns')).campaigns, []);
  console.log('PASS same-tenant and cross-tenant records are scoped; campaign revocation takes effect for the existing auth subject');
} finally {
  await db.close();
}
