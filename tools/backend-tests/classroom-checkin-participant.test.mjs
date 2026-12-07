import assert from 'node:assert/strict';
import {
  createClassroomPreviewFixture, organization, household, people, campuses, stations, sessions,
} from './classroom-checkin-preview.fixture.mjs';

const fixture = await createClassroomPreviewFixture();
const { db, rpc } = fixture;
const station = { station_id: stations.desk, session_id: sessions.service };
const call = (profile, p_action, p_payload = {}) =>
  rpc(profile, 'classroom_checkin_staff', { p_organization: organization, p_action, p_payload });
const family = (p_action, p_payload = {}) =>
  rpc('parent', 'classroom_checkin_family', { p_organization: organization, p_action, p_payload });
const savedRoom = payload => call('administrator', 'save_room', { campus_id: campuses.main, ...payload });
const find = async (query, householdId) => (await call('volunteer', 'search', { ...station, query }))
  .find(record => record.household_id === householdId);
const dateYearsAgo = years => {
  const date = new Date();
  date.setUTCFullYear(date.getUTCFullYear() - years);
  return date.toISOString().slice(0, 10);
};

async function verifyRoomClearanceCategory() {
  const youth = await savedRoom({ name: 'Synthetic Youth Clearance', min_age: 0,
    requires_background_check: true, background_check_area: 'youth' });
  const children = await savedRoom({ name: 'Synthetic Children Clearance', min_age: 0, requires_background_check: true });
  assert.equal(children.background_check_area, 'kids');
  const legacyPayload = { id: youth.id, name: youth.name, min_age: 0 };
  const disabled = await savedRoom({ ...legacyPayload, requires_background_check: false });
  assert.equal(disabled.background_check_area, 'youth');
  assert.equal(disabled.requires_background_check, false);
  const enabled = await savedRoom({ ...legacyPayload, requires_background_check: true });
  assert.equal(enabled.background_check_area, 'youth');
  const checkInAt = room => ({ ...station, household_id: household, checkin_contact_id: people.parent,
    participants: [{ participant_id: people.child, room_id: room.id }] });
  await assert.rejects(call('uncleared', 'check_in', checkInAt(children)), { code: '42501', message: /cleared background check/i });
  await assert.rejects(call('volunteer', 'check_in', checkInAt(youth)), { code: '42501', message: /cleared background check/i });
  const youthReceipt = await call('uncleared', 'check_in', checkInAt(youth));
  assert.equal(youthReceipt.participants[0].room_id, youth.id);
  assert.equal(youthReceipt.state, 'checked_in');
  console.log('PASS room clearance matches the configured Youth or Children category and preserves legacy updates');
}

async function verifyCampusBirthdayBoundary() {
  const name = 'Synthetic Time Zone Campus';
  await assert.rejects(call('administrator', 'save_campus', { name, time_zone: 'Invalid/TimeZone' }),
    { code: '22023', message: /valid campus time zone/i });
  const campus = await call('administrator', 'save_campus', { name });
  assert.equal(campus.time_zone, 'UTC');
  const room = await call('administrator', 'save_room', {
    campus_id: campus.id, name: 'Synthetic Exact Birthday Minimum', min_age: 37, min_age_months: 444,
  });
  const localStation = await call('administrator', 'save_station', { campus_id: campus.id, name: 'Synthetic Desk', mode: 'volunteer' });
  const instant = new Date();
  const starts = new Date(instant);
  starts.setUTCHours(0, 0, 0, 0);
  if (starts.getUTCMonth() === 1 && starts.getUTCDate() === 29) starts.setUTCDate(28);
  const birth = new Date(starts);
  birth.setUTCFullYear(birth.getUTCFullYear() - 37);
  await db.query(`update private.member_intake_person_details set birth_date=$3
    where (organization_id,person_id)=($1,$2)`, [organization, people.parent, birth.toISOString().slice(0, 10)]);
  const session = await call('administrator', 'save_session', {
    campus_id: campus.id, name: 'Synthetic Birthday Eve', starts_at: starts.toISOString(),
    ends_at: new Date(instant.valueOf() + 60 * 60_000).toISOString(), print_mode: 'arrival',
  });
  const location = { station_id: localStation.id, session_id: session.id };
  const peopleAtStation = async () => (await call('volunteer', 'search', { ...location, query: 'Avery Migration' }))
    .find(group => group.household_id === household).participants.find(person => person.id === people.parent);
  const familyEligibility = async () => (await family('context')).sessions.find(item => item.id === session.id)
    .rooms.find(item => item.id === room.id).eligible_people_by_household[household] ?? [];
  const selection = { household_id: household, participants: [{ participant_id: people.parent, room_id: room.id }] };
  assert.ok((await peopleAtStation()).eligible_room_ids.includes(room.id));
  assert.ok((await familyEligibility()).includes(people.parent));
  const pending = await family('precheck', { ...selection, session_id: session.id, print_mode: 'arrival' });

  await call('administrator', 'save_campus', { id: campus.id, name, time_zone: 'America/Chicago' });
  assert.equal((await call('administrator', 'save_campus', { id: campus.id, name })).time_zone, 'America/Chicago');
  const birthdayEve = await peopleAtStation();
  assert.equal(birthdayEve.age, 36);
  assert.ok(!birthdayEve.eligible_room_ids.includes(room.id));
  assert.ok(!(await familyEligibility()).includes(people.parent));
  await assert.rejects(call('volunteer', 'check_in', { ...location, ...selection, checkin_contact_id: people.parent }),
    { code: '23514', message: /eligibility rules/i });
  await assert.rejects(family('precheck', { ...selection, session_id: session.id, print_mode: 'arrival' }),
    { code: '23514', message: /eligibility rules/i });
  const arrival = { ...location, receipt_id: pending.id, credential: pending.security_code };
  await assert.rejects(call('volunteer', 'arrival_complete', arrival), { code: '23514', message: /eligibility rules/i });

  await call('administrator', 'save_campus', { id: campus.id, name, time_zone: 'UTC' });
  const checkedIn = await call('volunteer', 'arrival_complete', arrival);
  await call('volunteer', 'checkout', { ...location, attendance_id: checkedIn.participants[0].id,
    pickup_person_id: people.parent, credential: pending.security_code });
  console.log('PASS campus-local birthday eve in staff display, family options, check-in, pre-check-in, and arrival');
}

try {
  const adultRoom = await savedRoom({ name: 'Synthetic Adult Age Band', min_age: 30, max_age: 55,
    min_age_months: 360, max_age_months: 671 });
  const advancedGrade = await savedRoom({ name: 'Synthetic Advanced Grade Band', min_grade: 13, max_grade: 15 });
  const assignment = await savedRoom({ name: 'Synthetic Placement Room', assignment_only: true });
  const allAges = await savedRoom({ name: 'Synthetic Open-Ended Band', min_age: 0, max_age: 120 });
  assert.equal(allAges.max_age, 120);
  await db.query(`insert into private.member_intake_person_details(organization_id,person_id,birth_date,grade)
    values($1,$2,$3,'Grade 14') on conflict (organization_id,person_id) do update
    set birth_date=excluded.birth_date,grade=excluded.grade`, [organization, people.parent, dateYearsAgo(37)]);

  const record = await find('Avery Migration', household);
  const adult = record.participants.find(person => person.id === people.parent);
  const teenager = record.participants.find(person => person.id === people.child);
  assert.equal(adult.relationship, 'adult');
  assert.equal(adult.age, 37);
  assert.equal(adult.eligible_room_ids.includes(adultRoom.id), true);
  assert.equal(adult.eligible_room_ids.includes(advancedGrade.id), true);
  assert.equal(teenager.eligible_room_ids.includes(adultRoom.id), false);
  assert.ok(!adult.eligible_room_ids.includes(assignment.id));
  assert.deepEqual(adult.pickup_people.map(row => [row.id, row.status]), [[people.parent, 'household_adult']]);
  await call('administrator', 'assign_participant_to_room', { room_id: assignment.id, household_id: household, participant_id: people.parent });
  assert.ok((await find('Avery Migration', household)).participants.find(person => person.id === people.parent)
    .eligible_room_ids.includes(assignment.id));

  const registration = { session_id: sessions.event, household_id: household, participant_id: people.parent };
  assert.ok((await call('administrator', 'register_participant', registration)).registered);
  const eventRows = await call('volunteer', 'search', { ...station, session_id: sessions.event, query: '' });
  assert.ok(eventRows.find(group => group.household_id === household).participants.some(person => person.id === people.parent && person.registered));

  const input = { ...station, household_id: household, checkin_contact_id: people.parent,
    participants: [{ participant_id: people.parent, room_id: adultRoom.id }] };
  await assert.rejects(call('volunteer', 'check_in', { ...input, checkin_contact_id: people.trusted }), { code: '42501' });
  const checkin = await call('volunteer', 'check_in', input);
  assert.equal(checkin.participants[0].relationship, 'adult');
  assert.equal(checkin.checkin_contact_name, 'Avery Migration');
  await assert.rejects(call('volunteer', 'check_in', { ...input, participants: [{ participant_id: people.parent, room_id: assignment.id }] }), { code: '23505' });
  const checkout = { ...station, attendance_id: checkin.participants[0].id, pickup_person_id: people.trusted, credential: checkin.security_code };
  await assert.rejects(call('volunteer', 'checkout', checkout), { code: '42501', message: /contact is not authorized/i });
  await call('administrator', 'save_pickup', { participant_id: people.parent, household_id: household, pickup_person_id: people.trusted, status: 'trusted' });
  await assert.rejects(call('volunteer', 'checkout', { ...checkout, credential: 'WRONG' }), { code: '42501', message: /does not match/ });
  assert.equal((await call('volunteer', 'checkout', checkout)).status, 'checked_out');

  const contactOnly = await call('volunteer', 'create_family', {
    ...station, household_name: 'Synthetic Independent Adult', checkin_contact_first_name: 'Casey', checkin_contact_last_name: 'Independent',
    checkin_contact_phone: '+12025550169', checkin_contact_birth_date: dateYearsAgo(43), include_primary_contact: true, participants: [],
  });
  assert.equal(contactOnly.participants[0].relationship, 'adult');
  assert.equal(contactOnly.participants.length, 1);
  assert.ok(contactOnly.participants[0].eligible_room_ids.includes(adultRoom.id));
  const individual = await call('volunteer', 'check_in', { ...station, household_id: contactOnly.household_id,
    checkin_contact_id: contactOnly.checkin_contact_id, participants: [{ participant_id: contactOnly.checkin_contact_id, room_id: adultRoom.id }] });
  assert.equal((await call('volunteer', 'checkout', { ...station, attendance_id: individual.participants[0].id,
    pickup_person_id: contactOnly.checkin_contact_id, credential: individual.security_code })).status, 'checked_out');

  const group = await call('volunteer', 'create_family', {
    ...station, household_name: 'Synthetic All-Age Household', checkin_contact_first_name: 'Taylor', checkin_contact_last_name: 'Household',
    checkin_contact_phone: '+12025550170', participants: [
      { first_name: 'Morgan', last_name: 'Household', relationship: 'adult', birth_date: dateYearsAgo(35) },
      { first_name: 'Reese', last_name: 'Household', relationship: 'child', birth_date: dateYearsAgo(15) },
      { first_name: 'Jules', last_name: 'Household', relationship: 'other', birth_date: dateYearsAgo(23) },
    ],
  });
  const participants = new Map(group.participants.map(person => [person.name, person]));
  assert.equal(participants.get('Morgan Household').relationship, 'adult');
  assert.equal(participants.get('Reese Household').relationship, 'child');
  assert.equal(participants.get('Jules Household').relationship, 'other');
  await assert.rejects(call('volunteer','check_in',{ ...station, household_id: group.household_id, checkin_contact_id: group.checkin_contact_id,
    participants: [{ participant_id: participants.get('Morgan Household').id, room_id: adultRoom.id }] }), { code: '42501' });
  const dependentCheckin = await call('volunteer','check_in',{ ...station, household_id: group.household_id, checkin_contact_id: group.checkin_contact_id,
    participants: [{ participant_id: participants.get('Jules Household').id, room_id: allAges.id }] });
  assert.equal(dependentCheckin.state, 'checked_in');
  console.log('PASS tenant bands beyond childhood, adult/event/assignment check-in, custody and code enforcement, adult-only intake and neutral household participation');
  await verifyCampusBirthdayBoundary();
  await verifyRoomClearanceCategory();
} finally {
  await fixture.close();
}
