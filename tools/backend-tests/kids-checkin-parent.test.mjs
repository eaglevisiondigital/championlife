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

async function actor(user, role = 'authenticated') {
  await db.exec('reset role');
  await db.query("select set_config('request.jwt.claim.sub', $1, false)", [user || '']);
  await db.exec(`set role ${role}`);
}

async function parent(action, payload = {}, organization = f.org) {
  const result = await db.query('select public.kids_checkin_parent($1, $2, $3) as result', [action, payload, organization]);
  return result.rows[0].result;
}

try {
  await db.exec(read('tools/backend-tests/fixtures/supabase-test-bootstrap.sql'));
  await db.exec(read('supabase/bootstrap/automatic-rls.sql'));
  const migrations = [
    ...nmiMigrationOrder,
    '20261206000100_gp_kids_checkin.sql',
    '20261206000200_gp_kids_parent.sql'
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
    insert into households(id,organization_id,name) values ('${secondHousehold}','${f.org}','Two Homes Synthetic');
    alter table households enable trigger user;
    alter table household_members disable trigger user;
    update household_members set is_family_manager = true, family_manager_slot = 1 where household_id = '${f.household}';
    insert into household_members(organization_id,household_id,person_id,relationship) values
      ('${f.org}','${f.household}','${child}','child'),
      ('${f.org}','${f.household}','${sibling}','child'),
      ('${f.org}','${f.household}','${f.secondPerson}','adult'),
      ('${f.org}','${secondHousehold}','${f.person}','adult'),
      ('${f.org}','${secondHousehold}','${child}','child');
    alter table household_members enable trigger user;
    insert into private.member_intake_person_details (organization_id,person_id,grade) values
      ('${f.org}','${child}','3rd'), ('${f.org}','${sibling}','4th');
    insert into private.kids_campuses (organization_id,id,name,latitude,longitude) values
      ('${f.org}','${campus}','Synthetic Campus',31,-86);
    insert into private.kids_rooms (organization_id,id,campus_id,name,min_grade,max_grade) values
      ('${f.org}','${preschool}','${campus}','Synthetic Preschool',-1,-1),
      ('${f.org}','${gradeSchool}','${campus}','Synthetic Grade School',1,5);
    insert into private.kids_rooms (organization_id,id,campus_id,name,assignment_only)
      values ('${f.org}','${assignedRoom}','${campus}','Synthetic Assigned Room',true);
    insert into private.kids_stations (organization_id,id,campus_id,name,mode) values
      ('${f.org}','${station}','${campus}','Synthetic Staff Desk','volunteer');
    insert into private.kids_sessions (organization_id,id,campus_id,name,starts_at,ends_at) values
      ('${f.org}','${session}','${campus}','Synthetic Morning',now(),now()+interval '1 hour'),
      ('${f.org}','${nextSession}','${campus}','Synthetic Other',now()+interval '2 hours',now()+interval '3 hours');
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
  assert.deepEqual(context.sessions[0].rooms.find(room => room.id === preschool).eligible_children_by_household, {});
  let profile = context.households[0].children.find(row => row.id === child);
  assert.equal(profile.allergy_review_due, true);
  assert.equal(profile.allergy_confirmed_at, null);

  const edit = {
    household_id: f.household, child_id: child, version: profile.version,
    first_name: 'Third', allergies: ['Synthetic cashew allergy'], emergency_note: 'Ask the parent',
    medical_notes: 'Synthetic medical instructions', own_treats: true, confirm_allergies: true
  };
  await actor(f.otherDonor);
  await assert.rejects(() => parent('update_profile', edit), { code: '42501' });
  await actor(f.donor);
  assert.deepEqual(await parent('update_profile', edit), { saved: true });
  await assert.rejects(() => parent('update_profile', edit), { code: '40001' });
  context = await parent('context');
  profile = context.households[0].children.find(row => row.id === child);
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
  assert.deepEqual(await parent('geofence_prompt', { session_id: session }), { prompt: true });
  assert.deepEqual(await parent('geofence_prompt', { session_id: session }), { prompt: false });
  console.log('PASS prompt event deduplicates by parent and open session, and rejects coordinates');

  const checkin = { household_id: f.household, session_id: session, print_mode: 'immediate' };
  await assert.rejects(() => parent('precheck', {
    ...checkin, children: [{ child_id: child, room_id: preschool }]
  }), { code: '23514' });
  const assignedRoomSelection = [{ child_id: child, room_id: assignedRoom }];
  const roomEligibility = data => data.sessions[0].rooms.find(room => room.id === assignedRoom).eligible_children_by_household;
  assert.deepEqual(roomEligibility(context), {});
  await assert.rejects(() => parent('precheck', { ...checkin, children: assignedRoomSelection }), { code: '23514' });
  await db.exec('reset role');
  await db.query(`insert into private.kids_room_assignments
    (organization_id,campus_id,room_id,household_id,child_id,assigned_by) values ($1,$2,$3,$4,$5,$6)`,
  [f.org, campus, assignedRoom, f.household, child, f.admin]);
  await actor(f.donor);
  assert.deepEqual(roomEligibility(await parent('context')), { [f.household]: [child] });
  await assert.rejects(() => parent('precheck', {
    ...checkin, household_id: secondHousehold, children: assignedRoomSelection
  }), { code: '23514' });
  const receipt = await parent('precheck', {
    ...checkin,
    children: [...assignedRoomSelection, { child_id: sibling, room_id: gradeSchool }]
  });
  assert.equal(receipt.state, 'prechecked');
  assert.equal(receipt.print_mode, 'immediate');
  assert.equal(receipt.children.length, 2);
  assert.match(receipt.security_code, /^[0-9A-F]{8}$/);
  assert.ok(receipt.scan_token);
  assert.equal(receipt.labels_collected_at, null);
  assert.equal(receipt.children[0].checked_in_at, null);
  assert.equal(receipt.children.find(entry => entry.child_id === child).room_name, 'Synthetic Assigned Room');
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
  await db.exec(`insert into private.kids_pickup_people (organization_id,child_id,person_id,status,updated_by)
    values ('${f.org}','${child}','${f.secondPerson}','not_authorized','${f.admin}')`);
  await actor(f.otherDonor);
  assert.deepEqual((await parent('context')).receipts, []);
  console.log('PASS room eligibility, group pre-check state, shared receipt, and authorized receipt access');

  await db.exec('reset role');
  await db.query(`insert into private.kids_staff_grants (organization_id,user_id,role,granted_by)
    values ($1,$2,'station',$2)`, [f.org, f.admin]);
  await db.query(`update private.kids_room_assignments set revoked_at=clock_timestamp(), revoked_by=$2
    where room_id=$1`, [assignedRoom, f.admin]);
  await actor(f.donor);
  assert.deepEqual(roomEligibility(await parent('context')), {});
  await actor(f.admin);
  const labelPickup = {
    station_id: station, session_id: session, receipt_id: receipt.id, credential: receipt.security_code, claim_token: id(111)
  };
  await db.query("select public.kids_checkin_staff($1, 'print_claim', $2)", [f.org, labelPickup]);
  await db.query("select public.kids_checkin_staff($1, 'print_ack', $2)", [f.org, labelPickup]);
  await assert.rejects(() => db.query("select public.kids_checkin_staff($1, 'arrival_complete', $2)", [f.org, labelPickup]),
    /no longer meets the selected room eligibility rules/);
  console.log('PASS arrival rechecks assignment after revocation');

  await db.exec('reset role');
  await db.exec(`update private.kids_sessions set starts_at=now()-interval '1 hour',ends_at=now()-interval '1 second'
    where id='${session}'`);
  await db.exec('select private.kids_expire_ended_sessions()');
  const expired = await db.query('select status, checked_out_at from private.kids_attendance where receipt_id=$1', [receipt.id]);
  assert.deepEqual(expired.rows, [{ status: 'no_show', checked_out_at: null }, { status: 'no_show', checked_out_at: null }]);
  await db.exec(`update private.kids_sessions set starts_at=now(),ends_at=now()+interval '1 hour' where id='${nextSession}'`);
  await actor(f.admin);
  await db.exec('reset role');
  const attended = await db.query(`select private.kids_issue_receipt($1, $2, $3, $4, $5, $6, false) as receipt`, [
    f.org, nextSession, station, f.household, f.person, [{ child_id: child, room_id: gradeSchool }]
  ]);
  await actor(f.donor);
  context = await parent('context');
  assert.equal(context.receipts[0].id, attended.rows[0].receipt.id);
  assert.equal(context.receipts[0].state, 'checked_in');
  assert.equal(context.receipts[1].state, 'no_show');
  console.log('PASS scheduled no-show expiration and parent receipt after station check-in');
} finally {
  await db.close();
}
