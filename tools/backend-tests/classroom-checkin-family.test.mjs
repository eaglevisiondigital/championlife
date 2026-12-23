import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { id, f, fixtureSQL } from './giving-fixture.mjs';
import { nmiMigrationOrder } from './migration-order.mjs';

const db = new PGlite();
const root = new URL('../../', import.meta.url);
const read = path => readFileSync(new URL(path, root), 'utf8');
const child = id(101);
const sibling = id(102);
const campus = id(103);
const session = id(104);
const preschool = id(105);
const gradeSchool = id(106);
const nextSession = id(107);
const station = id(108);
const secondHousehold = id(109);
const assignedRoom = id(110);
const adultsHousehold = id(112);
const adultRoom = id(113);
const adultSession = id(114);

async function actor(user, role = 'authenticated') {
  await db.exec('reset role');
  await db.query("select set_config('request.jwt.claim.sub', $1, false)", [user || '']);
  await db.exec(`set role ${role}`);
}

async function parent(action, payload = {}, organization = f.org) {
  const result = await db.query('select public.classroom_checkin_family($1, $2, $3) as result', [action, payload, organization]);
  return result.rows[0].result;
}

try {
  await db.exec(read('tools/backend-tests/fixtures/supabase-test-bootstrap.sql'));
  await db.exec(read('supabase/bootstrap/automatic-rls.sql'));
  const migrations = [
    ...nmiMigrationOrder,
    '20261206000100_classroom_checkin.sql',
    '20261206000200_classroom_family.sql'
  ];
  for (const migration of new Set(migrations)) {
    await db.exec(read(`supabase/migrations/${migration}`));
  }
  await db.exec(fixtureSQL);
  await db.exec(`
    insert into private.people(id) values ('${child}'), ('${sibling}');
    alter table organization_people disable trigger user;
    insert into organization_people(id,organization_id,human_id,first_name,last_name,is_child) values
      ('${child}','${f.org}','${child}','Three','Synthetic',true),
      ('${sibling}','${f.org}','${sibling}','Four','Synthetic',true);
    alter table organization_people enable trigger user;
    insert into portal_account_links(organization_id,person_id,user_id,verification_note) values
      ('${f.org}','${f.person}','${f.donor}','Synthetic parent'),
      ('${f.org}','${f.secondPerson}','${f.otherDonor}','Synthetic adult');
    alter table households disable trigger user;
    insert into households(id,organization_id,name) values
      ('${secondHousehold}','${f.org}','Two Homes Synthetic'),
      ('${adultsHousehold}','${f.org}','Verified Adults Synthetic');
    alter table households enable trigger user;
    alter table household_members disable trigger user;
    update household_members set is_family_manager = true, family_manager_slot = 1 where household_id = '${f.household}';
    insert into household_members(organization_id,household_id,person_id,relationship) values
      ('${f.org}','${f.household}','${child}','child'),
      ('${f.org}','${f.household}','${sibling}','child'),
      ('${f.org}','${f.household}','${f.secondPerson}','adult'),
      ('${f.org}','${secondHousehold}','${f.person}','adult'),
      ('${f.org}','${secondHousehold}','${child}','child'),
      ('${f.org}','${adultsHousehold}','${f.secondPerson}','adult');
    alter table household_members enable trigger user;
    insert into private.member_intake_person_details (organization_id,person_id,grade) values
      ('${f.org}','${child}','3rd'), ('${f.org}','${sibling}','4th');
    insert into private.member_intake_person_details (organization_id,person_id,birth_date) values
      ('${f.org}','${f.person}',(current_date - interval '54 years')::date),
      ('${f.org}','${f.secondPerson}',(current_date - interval '48 years')::date);
    insert into private.classroom_campuses (organization_id,id,name,latitude,longitude) values
      ('${f.org}','${campus}','Synthetic Campus',31,-86);
    insert into private.classroom_rooms (organization_id,id,campus_id,name,min_grade,max_grade) values
      ('${f.org}','${preschool}','${campus}','Synthetic Preschool',-1,-1),
      ('${f.org}','${gradeSchool}','${campus}','Synthetic Grade School',1,5);
    insert into private.classroom_rooms (organization_id,id,campus_id,name,assignment_only)
      values ('${f.org}','${assignedRoom}','${campus}','Synthetic Assigned Room',true);
    insert into private.classroom_rooms (organization_id,id,campus_id,name,min_age,max_age)
      values ('${f.org}','${adultRoom}','${campus}','Synthetic Adult Room',40,70);
    insert into private.classroom_stations (organization_id,id,campus_id,name,mode) values
      ('${f.org}','${station}','${campus}','Synthetic Staff Desk','volunteer');
    insert into private.classroom_sessions (organization_id,id,campus_id,name,starts_at,ends_at) values
      ('${f.org}','${session}','${campus}','Synthetic Morning',now(),now()+interval '1 hour'),
      ('${f.org}','${nextSession}','${campus}','Synthetic Other',now()+interval '2 hours',now()+interval '3 hours'),
      ('${f.org}','${adultSession}','${campus}','Synthetic Adult Session',now()+interval '3 hours',now()+interval '4 hours');
  `);

  await actor(null, 'anon');
  await assert.rejects(() => parent('context'), { code: '42501' });
  await actor(f.ordinary);
  assert.deepEqual(await parent('context', {}, null), { organizations: [] });
  await actor(f.donor);
  await assert.rejects(() => parent('context', {}, f.other), { code: '42501' });
  let context = await parent('context', {}, null);
  assert.equal(context.organization.id, f.org);
  assert.equal(context.sessions.length, 1);
  assert.equal(context.sessions[0].campus.radius_miles, 0.5);
  assert.equal(context.households[0].can_edit, true);
  assert.deepEqual(context.sessions[0].rooms.find(room => room.id === preschool).eligible_people_by_household, {});
  let profile = context.households[0].participants.find(row => row.id === child);
  assert.equal(profile.allergy_review_due, true);
  assert.equal(profile.allergy_confirmed_at, null);

  const edit = {
    household_id: f.household, person_id: child, version: profile.version,
    first_name: 'Third', allergies: ['Synthetic cashew allergy'], emergency_note: 'Ask the parent',
    medical_notes: 'Synthetic medical instructions', own_treats: true, confirm_allergies: true
  };
  await actor(f.otherDonor);
  const dependent = (await parent('context')).households[0].participants.find(row => row.id === child);
  assert.equal(dependent.allergy_review_due, true);
  assert.equal(dependent.emergency_note, undefined);
  await assert.rejects(() => parent('update_profile', edit), { code: '42501' });
  await actor(f.donor);
  assert.deepEqual(await parent('update_profile', edit), { saved: true });
  await assert.rejects(() => parent('update_profile', edit), { code: '40001' });
  context = await parent('context');
  profile = context.households[0].participants.find(row => row.id === child);
  assert.equal(profile.first_name, 'Third');
  assert.equal(profile.grade, '3rd');
  assert.equal(profile.allergy_review_due, false);
  assert.ok(profile.allergy_confirmed_at);
  assert.deepEqual(profile.allergies, edit.allergies);
  assert.equal(profile.emergency_note, edit.emergency_note);
  assert.equal(profile.own_treats, true);
  console.log('PASS verified tenant household, manager-only profile changes, and current allergy confirmation');

  assert.deepEqual(await parent('geofence_prompt', { session_id: nextSession }), { prompt: false });
  await assert.rejects(() => parent('geofence_prompt', { session_id: session, latitude: 31 }), { code: '22023' });
  assert.deepEqual(await parent('geofence_prompt', { session_id: session }), { prompt: true, household_id: f.household });
  assert.deepEqual(await parent('geofence_prompt', { session_id: session }), { prompt: false });
  await actor(f.otherDonor);
  assert.deepEqual(await parent('geofence_prompt', { session_id: session }), { prompt: false });
  console.log('PASS shared household prompt deduplicates across verified parents per service and rejects coordinates');

  await db.exec('reset role');
  await db.query(`insert into private.classroom_tag_policies (organization_id, mode, updated_by)
    values ($1, 'immediate', $2)`, [f.org, f.admin]);
  await actor(f.donor);
  const checkin = { household_id: f.household, session_id: session, print_mode: 'arrival' };
  await assert.rejects(() => parent('precheck', {
    ...checkin, participants: [{ participant_id: child, room_id: preschool }]
  }), { code: '23514' });
  const assignedRoomSelection = [{ participant_id: child, room_id: assignedRoom }];
  const roomEligibility = data => data.sessions[0].rooms.find(room => room.id === assignedRoom).eligible_people_by_household;
  assert.deepEqual(roomEligibility(context), {});
  await assert.rejects(() => parent('precheck', { ...checkin, participants: assignedRoomSelection }), { code: '23514' });
  await db.exec('reset role');
  await db.query(`insert into private.classroom_room_assignments
    (organization_id,campus_id,room_id,household_id,participant_id,assigned_by) values ($1,$2,$3,$4,$5,$6)`,
  [f.org, campus, assignedRoom, f.household, child, f.admin]);
  await actor(f.donor);
  assert.deepEqual(roomEligibility(await parent('context')), { [f.household]: [child] });
  await assert.rejects(() => parent('precheck', {
    ...checkin, household_id: secondHousehold, participants: assignedRoomSelection
  }), { code: '23514' });
  const receipt = await parent('precheck', {
    ...checkin,
    participants: [...assignedRoomSelection, { participant_id: sibling, room_id: gradeSchool }]
  });
  assert.equal(receipt.state, 'prechecked');
  assert.equal(receipt.print_mode, 'immediate');
  assert.equal(receipt.participants.length, 2);
  assert.match(receipt.security_code, /^[0-9A-F]{8}$/);
  assert.ok(receipt.scan_token);
  assert.equal(receipt.labels_collected_at, null);
  assert.equal(receipt.participants[0].checked_in_at, null);
  assert.equal(receipt.participants.find(entry => entry.participant_id === child).room_name, 'Synthetic Assigned Room');
  console.log('PASS assignment-only room options and pre-check-in use the selected household and child');
  assert.equal((await parent('context')).receipts[0].id, receipt.id);
  await actor(f.otherDonor);
  assert.deepEqual((await parent('context')).receipts, []);
  await db.exec('reset role');
  await db.exec(`
    alter table household_members disable trigger user;
    update household_members set is_family_manager=true, family_manager_slot=2
      where (household_id,person_id)=('${f.household}','${f.secondPerson}');
    alter table household_members enable trigger user;
  `);
  await actor(f.otherDonor);
  assert.equal((await parent('context')).receipts[0].id, receipt.id);
  await db.exec('reset role');
  await db.exec(`insert into private.classroom_pickup_people (organization_id,participant_id,person_id,status,updated_by)
    values ('${f.org}','${child}','${f.secondPerson}','not_authorized','${f.admin}')`);
  await actor(f.otherDonor);
  assert.deepEqual((await parent('context')).receipts, []);
  console.log('PASS room eligibility, group pre-check state, shared receipt, and authorized receipt access');

  await db.exec('reset role');
  await db.query(`insert into private.classroom_staff_grants (organization_id,user_id,role,granted_by)
    values ($1,$2,'station',$2)`, [f.org, f.admin]);
  await db.query(`update private.classroom_room_assignments set revoked_at=clock_timestamp(), revoked_by=$2
    where room_id=$1`, [assignedRoom, f.admin]);
  await actor(f.donor);
  assert.deepEqual(roomEligibility(await parent('context')), {});
  await actor(f.admin);
  const labelPickup = {
    station_id: station, session_id: session, receipt_id: receipt.id, credential: receipt.security_code, claim_token: id(111)
  };
  await assert.rejects(
    () => db.query("select public.classroom_checkin_staff($1, 'print_claim', $2)", [f.org, labelPickup]),
    { code: '42501', message: /review this label batch/i }
  );
  await db.query('select public.classroom_review_queued_labels($1, $2, $3, $4)', [
    f.org, station, session, receipt.id
  ]);
  await db.query("select public.classroom_checkin_staff($1, 'print_claim', $2)", [f.org, labelPickup]);
  await db.query("select public.classroom_checkin_staff($1, 'print_ack', $2)", [f.org, { ...labelPickup, staff_confirmed: true }]);
  await assert.rejects(() => db.query("select public.classroom_checkin_staff($1, 'arrival_complete', $2)", [f.org, labelPickup]),
    /no longer meets the selected room eligibility rules/);
  console.log('PASS arrival rechecks assignment after revocation');

  await db.exec('reset role');
  await db.exec(`update private.classroom_sessions set starts_at=now()-interval '1 hour',ends_at=now()-interval '1 second'
    where id='${session}'`);
  await db.exec('select private.classroom_expire_ended_sessions()');
  const expired = await db.query('select status, checked_out_at from private.classroom_attendance where receipt_id=$1', [receipt.id]);
  assert.deepEqual(expired.rows, [{ status: 'no_show', checked_out_at: null }, { status: 'no_show', checked_out_at: null }]);
  await db.exec(`update private.classroom_sessions set starts_at=now(),ends_at=now()+interval '1 hour' where id='${nextSession}'`);
  await actor(f.admin);
  await db.exec('reset role');
  const attended = await db.query(`select private.classroom_issue_receipt($1, $2, $3, $4, $5, $6, false) as receipt`, [
    f.org, nextSession, station, f.household, f.person, [{ participant_id: child, room_id: gradeSchool }]
  ]);
  await actor(f.donor);
  context = await parent('context');
  assert.equal(context.receipts[0].id, attended.rows[0].receipt.id);
  assert.equal(context.receipts[0].state, 'checked_in');
  assert.equal(context.receipts[1].state, 'no_show');
  console.log('PASS scheduled no-show expiration and parent receipt after station check-in');

  const participantIn = (data, home, person) => data.households.find(entry => entry.id === home).participants.find(entry => entry.id === person);
  const eligibleIn = (data, event, room, home) => data.sessions.find(entry => entry.id === event).rooms.find(entry => entry.id === room)
    .eligible_people_by_household[home] ?? [];
  const adultOrder = (home, event, people) => ({ household_id: home, session_id: event,
    participants: people.map(person => ({ participant_id: person, room_id: adultRoom })), print_mode: 'arrival' });
  assert.equal(participantIn(context, f.household, f.secondPerson), undefined);
  assert(eligibleIn(context, nextSession, adultRoom, f.household).includes(f.person));
  assert(!eligibleIn(context, nextSession, adultRoom, f.household).includes(child));
  await assert.rejects(() => parent('precheck', adultOrder(f.household, nextSession, [f.secondPerson])), { code: '42501' });
  await assert.rejects(() => parent('precheck', adultOrder(f.household, nextSession, [sibling])), { code: '23514' });

  await actor(f.otherDonor);
  const onlyAdults = await parent('context');
  const ownProfile = participantIn(onlyAdults, adultsHousehold, f.secondPerson);
  assert.equal(ownProfile.can_edit, true);
  assert.ok(ownProfile.birth_date);
  assert.deepEqual(eligibleIn(onlyAdults, nextSession, adultRoom, adultsHousehold), [f.secondPerson]);
  const adultEdit = { household_id: adultsHousehold, person_id: f.secondPerson, version: ownProfile.version,
    emergency_note: 'Synthetic adult self-managed note', confirm_allergies: true };
  assert.deepEqual(await parent('update_profile', adultEdit), { saved: true });
  assert.equal(participantIn(await parent('context'), adultsHousehold, f.secondPerson).emergency_note, adultEdit.emergency_note);
  const ownReceipt = await parent('precheck', adultOrder(adultsHousehold, nextSession, [f.secondPerson]));
  assert.equal(ownReceipt.participants[0].participant_id, f.secondPerson);
  assert.equal(ownReceipt.participants[0].room_name, 'Synthetic Adult Room');
  assert.equal(ownReceipt.participants[0].emergency_note, undefined);
  assert((await parent('context')).receipts.some(entry => entry.id === ownReceipt.id));
  console.log('PASS an adult-only household can check in and edit only the linked adult’s own profile');

  await db.exec('reset role');
  await db.query("update private.classroom_sessions set starts_at=now()-interval '1 hour',ends_at=now()-interval '1 second' where id=$1", [nextSession]);
  await db.query("update private.classroom_sessions set starts_at=now(),ends_at=now()+interval '1 hour' where id=$1", [adultSession]);
  await db.query("insert into private.classroom_pickup_people (organization_id,participant_id,person_id,status,updated_by) values ($1,$2,$3,'trusted',$4)",
    [f.org, f.secondPerson, f.person, f.admin]);
  await actor(f.donor);
  const delegated = participantIn(await parent('context'), f.household, f.secondPerson);
  assert.equal(delegated.can_edit, false);
  assert.equal(delegated.allergy_review_due, false);
  assert.equal(delegated.emergency_note, undefined);
  await assert.rejects(() => parent('update_profile', { ...adultEdit, household_id: f.household }), { code: '42501' });
  const delegatedReceipt = await parent('precheck', adultOrder(f.household, adultSession, [f.secondPerson, f.person]));
  assert.equal(delegatedReceipt.participants.length, 2);
  assert.ok(delegatedReceipt.security_code);
  await actor(f.otherDonor);
  assert(!(await parent('context')).receipts.some(entry => entry.id === delegatedReceipt.id));
  console.log('PASS another adult needs explicit authorization and delegated check-in does not grant medical profile or shared credential access');
  const addition = { household_id:f.household, first_name:'Linden', last_name:'Synthetic',
    birth_date:'2019-04-15', grade:'1', allergies:['kiwi'], confirm_allergies:true, own_treats:true };
  await assert.rejects(() => parent('add_child', {...addition, household_id:adultsHousehold}), {code:'42501'});
  await actor(f.donor);
  await assert.rejects(() => parent('add_child', addition, f.other), {code:'42501'});
  await assert.rejects(() => parent('add_child', {...addition, person_id:child}), {code:'22023'});
  await assert.rejects(() => parent('add_child', {...addition, allergies:['x'.repeat(101)]}), {code:'22023'});
  const created = await parent('add_child', addition);
  await assert.rejects(() => parent('add_child', {...addition, first_name:' LINDEN ', allergies:[]}), {code:'23505'});
  const readBack = participantIn(await parent('context'), f.household, created.person_id);
  assert.equal(readBack.birth_date, addition.birth_date);
  assert.equal(readBack.own_treats, true);
  assert.equal(readBack.allergy_review_due, false);
  assert.deepEqual(readBack.allergies, addition.allergies);
  console.log('PASS manager adds a child once, invalid care rolls back, duplicate and unauthorized writes rejected');
} finally {
  await db.close();
}
