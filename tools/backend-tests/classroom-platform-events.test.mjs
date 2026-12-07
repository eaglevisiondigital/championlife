import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import {
  createClassroomPreviewFixture, organization, otherOrganization, users, household, otherHousehold,
  people, campuses, rooms, stations, sessions,
} from './classroom-checkin-preview.fixture.mjs';

const fixture = await createClassroomPreviewFixture();
const { db, rpc } = fixture;
const staff = (profile, p_action, p_payload = {}, p_organization = organization) =>
  rpc(profile, 'classroom_checkin_staff', { p_organization, p_action, p_payload });
const nativeEvent = (profile, action, payload = {}, tenant = organization) => db.transaction(async transaction => {
  await transaction.query("select set_config('request.jwt.claim.sub',$1,true)", [users[profile].id]);
  await transaction.exec('set local role authenticated');
  return (await transaction.query('select public.platform_events($1,$2,$3::jsonb) as result',
    [tenant, action, JSON.stringify(payload)])).rows[0].result;
});
const times = {
  starts_at: new Date(Date.now() + 10 * 60_000).toISOString(),
  ends_at: new Date(Date.now() + 120 * 60_000).toISOString(),
};
const sessionSettings = { campus_id: campuses.main, name: 'Synthetic Event Check-In', ...times };
const studio = (session_id, query = '') => staff('volunteer', 'search', { station_id: stations.desk, session_id, query });
const catalog = (profile, p_organization = organization) => rpc(profile, 'classroom_checkin_event_catalog', { p_organization });

try {
  await db.query(`insert into public.organization_staff_permissions(organization_id,user_id,permission)
    values ($1,$2,'events.manage'),($1,$2,'registrations.manage'),($1,$3,'events.view') on conflict do nothing`,
  [organization, users.administrator.id, users.volunteer.id]);
  assert.deepEqual(await nativeEvent('administrator', 'context'), {
    can_manage_events: true, can_manage_registrations: true, can_view_registrations: true,
  });
  assert.deepEqual(await nativeEvent('volunteer', 'context'), {
    can_manage_events: false, can_manage_registrations: false, can_view_registrations: false,
  });
  await assert.rejects(catalog('volunteer'), { code: '42501' });
  await assert.rejects(catalog('administrator', otherOrganization), { code: '42501' });
  await assert.rejects(nativeEvent('volunteer', 'save_event', { ...times, name: 'Unauthorized' }), { code: '42501' });
  await assert.rejects(nativeEvent('ordinary', 'list'), { code: '42501' });

  const event = await nativeEvent('administrator', 'save_event', { name: 'Synthetic Platform Event', ...times });
  const platformKey = `platform:${event.id}`;
  const foreignId = randomUUID();
  await db.query(`insert into private.platform_events(organization_id,id,name,starts_at,ends_at,created_by,updated_by)
    values ($1,$2,'Synthetic Other Tenant Event',$3,$4,$5,$5)`,
  [otherOrganization, foreignId, times.starts_at, times.ends_at, users.administrator.id]);
  const ownCatalog = await catalog('administrator');
  assert.ok(ownCatalog.some(item => item.key === platformKey && item.source === 'platform'));
  assert.ok(!ownCatalog.some(item => item.id === foreignId));
  await assert.rejects(staff('administrator', 'save_session', { ...sessionSettings, event_key: `platform:${foreignId}` }), { code: '23514' });
  const platformSession = await staff('administrator', 'save_session', { ...sessionSettings, event_key: platformKey });
  const nativeRegistration = { event_id: event.id, household_id: household, person_id: people.child };
  await assert.rejects(nativeEvent('volunteer', 'register_person', nativeRegistration), { code: '42501' });
  await assert.rejects(nativeEvent('administrator', 'register_person', { ...nativeRegistration, household_id: otherHousehold }), { code: '42501' });
  await assert.rejects(nativeEvent('administrator', 'list_registrations', { event_id: event.id }, otherOrganization), { code: '42501' });
  const matches = await nativeEvent('administrator', 'find_people', { query: 'Sage Migration' });
  assert.deepEqual(matches.map(row => [row.person_id, row.relationship]), [[people.child, 'child']]);
  assert.equal(Object.hasOwn(matches[0], 'allergies'), false);
  assert.equal((await nativeEvent('administrator', 'register_person', nativeRegistration)).status, 'registered');
  await nativeEvent('administrator', 'register_person', { ...nativeRegistration, person_id: people.parent });
  const nativeRows = await studio(platformSession.id);
  assert.deepEqual(nativeRows.map(row => row.household_id), [household]);
  assert.deepEqual(new Set(nativeRows[0].participants.filter(row => row.registered).map(row => row.id)), new Set([people.child, people.parent]));
  assert.equal((await nativeEvent('administrator', 'list_registrations', { event_id: event.id })).length, 2);
  await assert.rejects(staff('administrator', 'register_participant', {
    session_id: platformSession.id, household_id: household, participant_id: people.sibling,
  }), { code: '22023' });
  await nativeEvent('administrator', 'cancel_registration', nativeRegistration);
  await nativeEvent('administrator', 'cancel_registration', nativeRegistration);
  assert.deepEqual((await studio(platformSession.id))[0].participants.filter(row => row.registered).map(row => row.id), [people.parent]);
  await nativeEvent('administrator', 'cancel_registration', { ...nativeRegistration, person_id: people.parent });
  assert.deepEqual(await studio(platformSession.id), []);
  await nativeEvent('administrator', 'register_person', nativeRegistration);
  assert.equal((await studio(platformSession.id, 'Sage Migration'))[0].participants.find(child => child.id === people.child).registered, true);
  await nativeEvent('administrator', 'save_event', { ...times, id: event.id, name: event.name, status: 'cancelled' });
  assert.deepEqual(await studio(platformSession.id), []);
  assert.ok(!(await catalog('administrator')).some(item => item.key === platformKey));

  const campaign = randomUUID();
  const canonical = randomUUID();
  const wrongHouseholdRegistrant = randomUUID();
  const registration = randomUUID();
  const wrongHouseholdRegistration = randomUUID();
  const attendee = randomUUID();
  const unboundAttendee = randomUUID();
  await db.query(`insert into public.outreach_campaigns
    (id,organization_id,code,name,city,country,timezone,event_start,event_end,status)
    values ($1,$2,'synthetic_classroom_event','Synthetic Outreach Event','Test City','US','UTC',$3,$4,'ready')`,
  [campaign, organization, times.starts_at, times.ends_at]);
  const outreachSession = await staff('administrator', 'save_session', { ...sessionSettings, event_key: `outreach:${campaign}` });
  await db.query(`insert into public.outreach_campaign_registrants(id,campaign_id,organization_id,person_id)
    values ($1,$2,$3,$4),($5,$2,$3,$6)`, [canonical, campaign, organization, people.sibling, wrongHouseholdRegistrant, people.child]);
  await db.query(`insert into public.outreach_event_registrations
    (id,campaign_id,organization_id,request_key,request_snapshot,first_name,last_name,email,phone,source,status,household_id)
    values ($1,$2,$3,gen_random_uuid(),'{}','Synthetic','Guardian','guardian@example.test','2025550123','public','confirmed',$4),
      ($5,$2,$3,gen_random_uuid(),'{}','Synthetic','Second','second@example.test','2025550124','public','confirmed',$6)`,
  [registration, campaign, organization, household, wrongHouseholdRegistration, otherHousehold]);
  await db.query(`insert into public.outreach_event_attendees
    (id,campaign_id,registration_id,client_key,first_name,last_name,age,relationship,guardian_relationship,registrant_id)
    values ($1,$2,$3,gen_random_uuid(),'Sky','Migration',8,'child','parent',$4),
      ($5,$2,$3,gen_random_uuid(),'Drew','Migration',4,'child','parent',null),
      (gen_random_uuid(),$2,$6,gen_random_uuid(),'Sage','Migration',8,'child','parent',$7)`,
  [attendee, campaign, registration, canonical, unboundAttendee, wrongHouseholdRegistration, wrongHouseholdRegistrant]);
  const rosterChildren = rows => rows.flatMap(row => row.participants.filter(child => child.registered).map(child => child.id));
  assert.deepEqual(rosterChildren(await studio(outreachSession.id)), [people.sibling]);
  await db.query('update public.outreach_event_attendees set attending=false where id=$1', [attendee]);
  assert.deepEqual(await studio(outreachSession.id), []);
  await db.query('update public.outreach_event_attendees set attending=true,active=false where id=$1', [attendee]);
  assert.deepEqual(await studio(outreachSession.id), []);
  await db.query('update public.outreach_event_attendees set active=true where id=$1', [attendee]);
  for (const excluded of ['cancelled', 'no_show', 'closed']) {
    await db.query('update public.outreach_event_registrations set status=$2 where id=$1', [registration, excluded]);
    assert.deepEqual(await studio(outreachSession.id), []);
  }
  await db.query("update public.outreach_event_registrations set status='checked_in' where id=$1", [registration]);
  assert.deepEqual(rosterChildren(await studio(outreachSession.id)), [people.sibling]);
  const adultRegistrant = randomUUID();
  await db.query(`insert into public.outreach_campaign_registrants(id,campaign_id,organization_id,person_id)
    values ($1,$2,$3,$4)`, [adultRegistrant, campaign, organization, people.parent]);
  await db.query(`insert into public.outreach_event_attendees
    (campaign_id,registration_id,client_key,first_name,last_name,age,relationship,guardian_relationship,registrant_id)
    values ($1,$2,gen_random_uuid(),'Avery','Migration',36,'self','',$3)`, [campaign, registration, adultRegistrant]);
  assert.deepEqual(new Set(rosterChildren(await studio(outreachSession.id))), new Set([people.sibling, people.parent]));
  const receipt = await staff('volunteer', 'check_in', {
    station_id: stations.desk, session_id: outreachSession.id, household_id: household, checkin_contact_id: people.parent,
    participants: [{ participant_id: people.sibling, room_id: rooms.elementary }],
  });
  assert.equal(receipt.state, 'checked_in');
  assert.equal(receipt.participants[0].participant_id, people.sibling);
  assert.deepEqual(rosterChildren(await studio(sessions.event)), [people.eventChild]);

  console.log('PASS native event permissions and live registrations, tenant event binding, exact Outreach participant roster, cancellation/state exclusion, one-tap admission and legacy manual registrations');
} finally {
  await fixture.close();
}
