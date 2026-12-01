import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';

// Explicit registration and volunteer prerequisites for this independent forward release.
// The exact NMI composition check runs separately against its own protected inventory.
const registrationMigrations = [
  '20260923114743_create_course_progress_schema.sql',
  '20260923114822_harden_course_security_and_indexes.sql',
  '20260923115114_revoke_public_rls_helper_execution.sql',
  '20260923115706_grant_authenticated_course_api_access.sql',
  '20260923115732_restrict_authenticated_course_privileges.sql',
  '20260923121707_add_st_lucia_registration_and_account_linking.sql',
  '20260923122017_secure_st_lucia_registration_claim_after_login.sql',
  '20260925200310_organization_foundation.sql',
  '20260925200318_harden_outreach_claim.sql',
  '20260925202633_lesson_notes.sql',
  '20260926000821_followup_tasks.sql',
  '20260926022613_staff_access_and_people.sql',
  '20260926024742_household_records.sql',
  '20260926032026_department_tags.sql',
  '20260926034222_tag_workflows.sql',
  '20260926035410_giving_configuration.sql',
  '20260926040812_participant_portals.sql',
  '20260928172557_people_staff_v1.sql',
  '20261004055336_outreach_partner_intake_v1.sql',
  '20261004154340_allow_bessemer_outreach_registrations.sql',
  '20261004230453_outreach_partner_gateway.sql',
  '20261005161946_outreach_network_limit_120.sql',
  '20261016201932_huntsville_registration_foundation.sql',
  '20261016201933_huntsville_registration_draft.sql',
  '20261018121900_allow_huntsville_decision_registrations.sql',
  '20261022201357_operations_admin_security.sql',
  '20261117190320_outreach_volunteer_applications_v1.sql',
  '20261117191223_outreach_volunteer_review_list_fix.sql'
];

const db = new PGlite();
const query = (sql, args = []) => db.query(sql, args);
const value = async (sql, args = []) => (await query(sql, args)).rows[0].value;
const load = path => db.exec(readFileSync(new URL(path, import.meta.url), 'utf8'));
const claim = (slug = null, reference = null) =>
  value('select public.outreach_registration_confirmation_claim($1,$2) as value', [slug, reference]);
const result = (job, state, provider = null) =>
  value('select public.outreach_registration_confirmation_result($1,$2,$3,$4) as value',
    [job.registration_id, job.lease, state, provider]);
const submit = (payload, slug = 'minden-2026') =>
  value('select public.outreach_registration_gateway($1,$2,$3) as value',
    [slug, payload, 'a'.repeat(64)]);
const counts = () => value('select count(*)::int as value from private.outreach_registration_confirmations');
const setRole = async (role, subject = '') => {
  await db.exec('reset role');
  await query("select set_config('request.jwt.claim.sub',$1,false)", [subject]);
  if (role) await db.exec('set role ' + role);
};
const receipt = (name, waiverVersion) => {
  const adultsAndChild = [
    { first_name: name, last_name: 'Synthetic', age: 42, relationship: 'self', guardian_relationship: '' },
    { first_name: 'Younger', last_name: 'Synthetic', age: 9, relationship: 'child', guardian_relationship: 'Parent' }
  ].map(member => ({ ...member, client_key: randomUUID(), attending: true }));
  return {
    request_key: randomUUID(),
    first_name: name,
    last_name: 'Synthetic',
    email: name.toLowerCase() + '@example.test',
    phone: '+15555550100',
    address: 'Synthetic address excluded from confirmation',
    attendees: adultsAndChild,
    waiver: waiverVersion && {
      request_key: randomUUID(),
      version_id: waiverVersion,
      signer_name: name + ' Synthetic',
      signer_relationship: 'parent',
      acknowledged: true,
      authority_acknowledged: true,
      covered_keys: adultsAndChild.map(member => member.client_key)
    }
  };
};
const check = message => console.log('PASS ' + message);

try {
  await load('fixtures/supabase-test-bootstrap.sql');
  await load('../../supabase/bootstrap/automatic-rls.sql');
  for (const name of registrationMigrations) await load('../../supabase/migrations/' + name);

  const operator = randomUUID();
  const anotherCampaign = randomUUID();
  const waiverVersion = randomUUID();
  await query('insert into auth.users(id,email,email_confirmed_at) values($1,$2,now())', [operator, 'operator@example.test']);
  const host = await value("insert into public.organizations(slug,name,kind) values('synthetic-minden-host','Synthetic Host Church','church') returning id as value");
  const organization = await value("select id as value from public.organizations where slug='sowgo'");
  const campaign = await value("select id as value from public.outreach_campaigns where organization_id=$1 and code='minden_la_2026'", [organization]);
  const receiptContacts = {
    host_pastor: 'Pastor Synthetic',
    host_pastor_email: 'pastor@example.test',
    local_coordinator: 'Coordinator Synthetic',
    local_coordinator_email: 'coordinator@example.test'
  };
  await query("update public.outreach_campaigns set status='registration_open', host_organization_id=$1, settings=$3 where id=$2", [host, campaign, { registration_receipt: receiptContacts }]);
  await query("insert into public.outreach_campaigns(id,organization_id,code,name,city,country,timezone,status) values($1,$2,'synthetic_other','Different Event','Different City','US','UTC','registration_open')", [anotherCampaign, organization]);
  await query("insert into public.outreach_registration_settings(campaign_id,public_slug,enabled,waiver_required,event_profile) values($1,'minden-2026',true,true,$2),($3,'synthetic-other',true,false,'{}')", [campaign, { public_name: 'Synthetic Family Fun Day' }, anotherCampaign]);
  await query("insert into public.outreach_waiver_versions(id,campaign_id,template_key,version,effective_at,text_snapshot,created_by) values($1,$2,'synthetic-waiver',1,now(),'Synthetic waiver for the database fixture only.',$3)", [waiverVersion, campaign, operator]);
  await query("insert into public.organization_staff_directory(organization_id,user_id,display_name) values($1,$2,'Synthetic Operator')", [organization, operator]);
  await query("insert into public.outreach_campaign_assignments(campaign_id,user_id,role_key,capabilities,reason) values($1,$2,'local_coordinator',array['view','registration.view','registration.manage'],'Synthetic walkup operator')", [campaign, operator]);

  const oldPayload = receipt('Legacy', waiverVersion);
  await setRole('service_role');
  const legacy = await submit(oldPayload);
  assert.equal(legacy.accepted, true);
  await setRole(null);
  await load('../../supabase/release/outreach-registration-confirmations-forward.sql');
  assert.equal(await counts(), 0);
  check('release applies on the normal project stack without backfilling existing households');

  for (const role of ['anon', 'authenticated']) {
    await setRole(role);
    await assert.rejects(claim(), { code: '42501' });
    await assert.rejects(result({ registration_id: randomUUID(), lease: randomUUID() }, 'pending'), { code: '42501' });
  }
  await setRole('service_role');
  await assert.rejects(counts(), { code: '42501' });
  await assert.rejects(claim('minden-2026'), { code: '22023' });
  await assert.rejects(claim('minden-2026', 'invalid'), { code: '22023' });
  assert.deepEqual(await submit(oldPayload), legacy);
  assert.deepEqual(await claim('minden-2026', legacy.reference), { state: 'empty' });
  check('worker RPCs are service-only and exact retries of pre-release households stay untouched');

  const invalid = receipt('Invalid', waiverVersion);
  invalid.waiver.signer_relationship = 'self';
  assert.equal((await submit(invalid)).accepted, false);
  const other = await submit(receipt('Other', null), 'synthetic-other');
  assert.equal(other.accepted, true);
  assert.deepEqual(await claim(), { state: 'empty' });
  check('failed Parent validation and successful submissions of another campaign produce no mail job');

  const payload = receipt('Primary', waiverVersion);
  const registration = await submit(payload);
  assert.equal(registration.accepted, true);
  assert.deepEqual(Object.keys(registration).sort(), ['accepted', 'attendee_count', 'reference']);
  assert.equal(registration.attendee_count, 2);
  assert.deepEqual(await submit(payload), registration);
  assert.deepEqual(await claim('synthetic-other', registration.reference), { state: 'empty' });
  const job = await claim('minden-2026', registration.reference);
  assert.equal(job.state, 'claimed');
  assert.equal(job.key, 'outreach-registration-v1/' + job.registration_id);
  assert.deepEqual(job.payload, {
    version: 1,
    email: payload.email,
    phone: payload.phone,
    primary_name: 'Primary Synthetic',
    event_name: 'Synthetic Family Fun Day',
    city: 'Minden, LA',
    event_date: '2026-12-19',
    host_church: 'Synthetic Host Church',
    ...receiptContacts,
    reference: registration.reference,
    attendees: ['Primary Synthetic', 'Younger Synthetic']
  });
  assert.deepEqual(await claim(), { state: 'empty' });
  await assert.rejects(result({ ...job, lease: randomUUID() }, 'accepted', randomUUID()), { code: '22023' });
  await assert.rejects(result(job, 'accepted'), { code: '22023' });
  await assert.rejects(result(job, 'pending', randomUUID()), { code: '22023' });
  check('one accepted household has one leased minimal snapshot with both names and the unchanged public response');

  assert.deepEqual(await result(job, 'pending'), { state: 'pending' });
  assert.deepEqual(await claim('minden-2026', registration.reference), { state: 'empty' });
  await setRole(null);
  assert.equal(await counts(), 1);
  assert.equal(await value('select extract(epoch from available_at-updated_at)::int as value from private.outreach_registration_confirmations where registration_id=$1', [job.registration_id]), 60);
  await query("update public.outreach_event_attendees set first_name='Corrected' where registration_id=$1 and age<18", [job.registration_id]);
  await query("update private.outreach_registration_confirmations set available_at=now()-interval '1 second' where registration_id=$1", [job.registration_id]);
  await setRole('service_role');
  const retry = await claim();
  assert.notEqual(retry.lease, job.lease);
  assert.equal(retry.key, job.key);
  assert.deepEqual(retry.payload, job.payload);
  await assert.rejects(result(job, 'pending'), { code: '22023' });
  const provider = randomUUID();
  assert.deepEqual(await result(retry, 'accepted', provider), { state: 'accepted' });
  assert.deepEqual(await submit(payload), registration);
  assert.deepEqual(await claim(), { state: 'empty' });
  check('retry uses a new lease and the frozen provider key and payload, and an accepted receipt is never requeued');

  await setRole(null);
  await query("update public.outreach_campaigns set event_start='2026-12-20T03:00:00Z' where id=$1", [campaign]);
  await query("update public.outreach_volunteer_settings set event_date='2026-12-21' where campaign_id=$1", [campaign]);
  await setRole('authenticated', operator);
  const walkup = await value('select public.outreach_registration_workspace($1,$2,$3) as value', ['walkup', campaign, receipt('Walkup', waiverVersion)]);
  assert.equal(walkup.accepted, true);
  await setRole('service_role');
  const walkupJob = await claim('minden-2026', walkup.reference);
  assert.equal(walkupJob.payload.event_date, '2026-12-19');
  await assert.rejects(result(walkupJob, 'accepted', provider), { code: '23505' });
  assert.deepEqual(await result(walkupJob, 'failed'), { state: 'failed' });
  check('staff walk-up queues the household, uses the actual event’s local civil date and enforces unique provider receipts');

  const abandoned = await submit(receipt('Abandoned', waiverVersion));
  const abandonedJob = await claim('minden-2026', abandoned.reference);
  const cancelled = await submit(receipt('Cancelled', waiverVersion));
  const changed = await submit(receipt('Changed', waiverVersion));
  await setRole(null);
  await query("update public.outreach_event_registrations set status='cancelled' where reference=$1", [cancelled.reference]);
  await query("update public.outreach_event_registrations set email='different@example.test' where reference=$1", [changed.reference]);
  await query("update private.outreach_registration_confirmations set first_attempt_at=now()-interval '23 hours', available_at=now()-interval '1 minute' where registration_id=$1", [abandonedJob.registration_id]);
  await setRole('service_role');
  assert.deepEqual(await claim('minden-2026', cancelled.reference), { state: 'empty' });
  assert.deepEqual(await claim('minden-2026', changed.reference), { state: 'empty' });
  assert.deepEqual(await claim(), { state: 'empty' });
  await setRole(null);
  assert.equal(await value('select state as value from private.outreach_registration_confirmations where registration_id=$1', [abandonedJob.registration_id]), 'held');
  check('cancelled or edited recipients cannot be claimed and abandoned leases are held within the provider deduplication window');

  await setRole('service_role');
  const repeated = await submit(receipt('Repeated', waiverVersion));
  for (let attempt = 1; attempt <= 5; attempt++) {
    const current = await claim('minden-2026', repeated.reference);
    assert.equal(current.state, 'claimed');
    assert.deepEqual(await result(current, 'pending'), { state: attempt === 5 ? 'held' : 'pending' });
    await setRole(null);
    await query("update private.outreach_registration_confirmations set available_at=now()-interval '1 second' where registration_id=$1", [current.registration_id]);
    await setRole('service_role');
  }
  assert.deepEqual(await claim('minden-2026', repeated.reference), { state: 'empty' });
  check('five uncertain attempts hold the registration instead of allowing a new send');
} finally {
  await db.close();
}
