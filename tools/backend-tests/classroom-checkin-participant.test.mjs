import assert from 'node:assert/strict';
import {
  createClassroomPreviewFixture, organization, household, otherHousehold, people, users, campuses, rooms, stations, sessions,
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

async function verifyAllergyReports() {
  const args = { p_organization: organization, p_action: 'allergy_roster', p_payload: station };
  await assert.rejects(rpc('parent', 'classroom_checkin_staff', args), { code: '42501' });
  await assert.rejects(rpc(null, 'classroom_checkin_staff', args, 'anon'), { code: '42501' });
  assert.deepEqual((await family('profiles', { household_ids: [otherHousehold] })).households, []);
  const parentProfiles = async () => (await family('profiles', { household_ids: [household] })).households[0];
  const profiles = await parentProfiles();
  assert.equal(profiles.id, household);
  assert.equal(profiles.organization_id, organization);
  assert.ok(!profiles.participants.some(child => child.id === people.parent || child.id === people.allergyC));
  const child = profiles.participants.find(child => child.id === people.allergyA);
  assert.deepEqual(child.allergies, ['food dye', 'oranges']);
  assert.equal(child.allergy_review_due, true);
  const portal = await rpc('parent', 'family_hub', { p_organization: 'synthetic-classroom-preview' });
  assert.deepEqual(await rpc('parent', 'family_hub', { p_organization: organization }), portal);
  assert.ok(portal.find(home => home.id === household).members.some(member => member.id === child.id));
  assert.ok(!JSON.stringify(portal).includes('food dye'));
  await db.exec('alter table public.giving_organization_config rename to synthetic_missing_giving_config');
  try {
    const classroomOnly = await rpc('parent', 'family_hub', { p_organization: organization });
    assert.deepEqual(classroomOnly.find(home => home.id === household).giving_totals, []);
  } finally {
    await db.exec('alter table public.synthetic_missing_giving_config rename to giving_organization_config');
  }
  await assert.rejects(family('update_profile', {
    household_id: household, person_id: people.allergyC, version: child.version, confirm_allergies: true,
  }), { code: '42501' });

  await call('volunteer', 'check_in', {
    ...station, household_id: household, checkin_contact_id: people.parent, participants: [
      { participant_id: people.allergyA, room_id: rooms.elementary },
      { participant_id: people.allergyB, room_id: rooms.elementary },
    ],
  });
  await call('volunteer', 'check_in', {
    ...station, household_id: otherHousehold, checkin_contact_id: people.eventGuardian,
    participants: [{ participant_id: people.allergyC, room_id: rooms.preK }],
  });
  await family('update_profile', { household_id: household, person_id: child.id, version: child.version, confirm_allergies: true });
  const confirmed = (await parentProfiles()).participants.find(participant => participant.id === child.id);
  assert.equal(confirmed.allergy_review_due, false);
  assert.ok(Date.parse(confirmed.allergy_confirmed_at) > Date.parse(child.allergy_confirmed_at));
  assert.deepEqual(confirmed.allergies, child.allergies);
  assert.equal(confirmed.emergency_note, child.emergency_note);

  const allergies = await call('volunteer', 'allergy_roster', station);
  assert.deepEqual(new Set(allergies.map(record => record.participant_id)), new Set([people.allergyA, people.allergyC]));
  const childA = allergies.find(record => record.participant_id === people.allergyA);
  const childC = allergies.find(record => record.participant_id === people.allergyC);
  const staffRows = await call('volunteer', 'roster', station);
  for (const row of [childA, childC, staffRows.find(r => r.participant_id === people.allergyA)]) {
    assert(Number.isInteger(row.age));
    assert(!('birth_date' in row || 'security_code' in row || 'scan_token' in row));
  }
  assert.equal(childA.room_id, rooms.elementary);
  assert.equal(childA.emergency_note, child.emergency_note);
  assert.equal(childC.room_id, rooms.preK);
  assert.equal(childC.own_treats, true);
  assert.ok(!Object.hasOwn(childA, 'medical_notes'));
  assert.ok(!Object.hasOwn(childA, 'pickup_people'));
  const classroom = { ...station, station_id: stations.classroom };
  const full = await call('volunteer', 'classroom_roster', classroom);
  assert.deepEqual(full.map(record => record.participant_id), [people.allergyA, people.allergyB]);
  assert.deepEqual(full.find(record => record.participant_id === people.allergyB).allergies, []);
  assert.deepEqual((await call('volunteer', 'allergy_roster', classroom)).map(record => record.id), [childA.id]);

  const treat = { attendance_id: childC.id, own_treats: false };
  await assert.rejects(call('volunteer', 'set_own_treats', { ...classroom, ...treat }), { code: '42501' });
  await assert.rejects(call('parent', 'set_own_treats', { ...station, ...treat }), { code: '42501' });
  const updated = await call('volunteer', 'set_own_treats', { ...station, ...treat, allergies: ['ignored'] });
  assert.equal(updated.own_treats, false);
  assert.deepEqual(updated.allergies, childC.allergies);
  await call('volunteer', 'set_own_treats', { ...station, ...treat, own_treats: true });
  console.log('PASS verified parent confirmation, scoped master report, full classroom rows, and staff treats without allergy edits');
}

async function verifyKidsPortalReportRole() {
  // Emulate the already-installed canonical area and separate Team and Publisher rules.
  await db.exec(`alter table public.portal_areas drop constraint portal_areas_area_key_check;
    alter table public.organization_departments disable trigger user;
    alter table public.organization_tags disable trigger user;
    alter table public.organization_person_tags disable trigger user`);
  const { id: area } = (await db.query(`insert into public.portal_areas (organization_id,area_key,title,organization_label)
    values ($1,'childrens_ministry','Synthetic Kids','Synthetic Tenant') returning id`, [organization])).rows[0];
  const { id: department } = (await db.query(`insert into public.organization_departments (organization_id,name)
    values ($1,'Synthetic Kids') returning id`, [organization])).rows[0];
  await db.query(`update private.classroom_staff_grants set revoked_at=now() where (organization_id,user_id)=($1,$2)`,
    [organization, users.volunteer.id]);
  const context = () => rpc('volunteer', 'classroom_checkin_context');
  assert.deepEqual(await context(), []);
  for (const name of ['Synthetic Kids Team','Synthetic Kids Publisher']) {
    const { id: tag } = (await db.query(`insert into public.organization_tags (organization_id,department_id,name)
      values ($1,$2,$3) returning id`, [organization, department, name])).rows[0];
    await db.query(`insert into public.organization_person_tags (organization_id,person_id,tag_id) values ($1,$2,$3),($1,$4,$3)`,
      [organization, people.volunteer, tag, people.parent]);
    const { id: rule } = (await db.query(`insert into public.portal_tag_rules (organization_id,area_id,tag_id,enabled)
      values ($1,$2,$3,true) returning id`, [organization, area, tag])).rows[0];
    assert.equal((await context())[0].role, 'allergy_roster');
    assert.equal((await call('volunteer', 'bootstrap')).role, 'allergy_roster');
    const ids = (await call('volunteer', 'allergy_roster', station)).map(record => record.participant_id);
    assert.ok(ids.includes(people.allergyA) && ids.includes(people.allergyC));
    await assert.rejects(call('volunteer', 'search', { ...station, query: 'Synthetic' }), { code: '42501' });
    await assert.rejects(call('parent', 'allergy_roster', station), { code: '42501' });
    await db.query(`update public.portal_tag_rules set enabled=false where id=$1`, [rule]);
    assert.deepEqual(await context(), []);
  }
  console.log('PASS current Kids Team and Publisher rules allow reports only with verified staff access');
}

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
  await call('volunteer', 'print_ack', { ...arrival, staff_confirmed: true });
  const checkedIn = await call('volunteer', 'arrival_complete', arrival);
  await call('volunteer', 'checkout', { ...location, attendance_id: checkedIn.participants[0].id,
    pickup_person_id: people.parent, credential: pending.security_code });
  console.log('PASS campus-local birthday eve in staff display, family options, check-in, pre-check-in, and arrival');
}

try {
  await verifyAllergyReports();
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
      { first_name: 'Robin', last_name: 'Household', relationship: 'child', birth_date: dateYearsAgo(12), allergies: [] },
      { first_name: 'Jules', last_name: 'Household', relationship: 'other', birth_date: dateYearsAgo(23) },
    ],
  });
  const participants = new Map(group.participants.map(person => [person.name, person]));
  assert.equal(participants.get('Morgan Household').relationship, 'adult');
  assert.equal(participants.get('Reese Household').relationship, 'child');
  assert.equal(participants.get('Reese Household').allergy_confirmed_at, null);
  assert.ok(participants.get('Robin Household').allergy_confirmed_at);
  assert.equal(participants.get('Jules Household').relationship, 'other');
  await assert.rejects(call('volunteer','check_in',{ ...station, household_id: group.household_id, checkin_contact_id: group.checkin_contact_id,
    participants: [{ participant_id: participants.get('Morgan Household').id, room_id: adultRoom.id }] }), { code: '42501' });
  const dependentCheckin = await call('volunteer','check_in',{ ...station, household_id: group.household_id, checkin_contact_id: group.checkin_contact_id,
    participants: [{ participant_id: participants.get('Jules Household').id, room_id: allAges.id }] });
  assert.equal(dependentCheckin.state, 'checked_in');
  console.log('PASS tenant bands beyond childhood, adult/event/assignment check-in, custody and code enforcement, adult-only intake and neutral household participation');
  await verifyCampusBirthdayBoundary();
  await verifyRoomClearanceCategory();
  await verifyKidsPortalReportRole();
} finally {
  await fixture.close();
}
