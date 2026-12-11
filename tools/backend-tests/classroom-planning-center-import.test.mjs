import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { localPostgres } from './local-postgres.mjs';
import { nmiMigrationOrder } from './migration-order.mjs';

const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');
const parserSource = read('../../assets/js/classroom-checkin-import.js');
const { planningCenterHouseholds } = await import('data:text/javascript;base64,' + Buffer.from(parserSource).toString('base64'));
const file = read('fixtures/classroom-planning-center-synthetic.csv');
const records = planningCenterHouseholds(file);
assert.equal(records.length, 3);
assert.equal(records.flatMap(home => home.children).length, 5);
assert.equal(records.flatMap(home => home.children).filter(child => child.allergies.length).length, 1);
assert.equal(records[0].children[0].medical_notes, 'Use care, call guardian.');
assert.throws(() => planningCenterHouseholds(file + 'pc-h-1,North Household,pc-p-11,Casey,North,2019-11-05,2,Avery,North,avery-migration@example.test,+15555550141,,,,\n'), /unique child ID/);
const peopleExport = [
  'Household ID,Household Name,Person ID,First Name,Last Name,Relationship,Child,Email,Birthday,Medical Notes',
  'pc-one,Test Household,pc-a,Sample,Parent,Head of Household,No,parent@example.test,,',
  'pc-one,Test Household,pc-c,Sample,Child,Child,Yes,,7/1/2019,"Line one\nLine two"'
].join('\r\n');
assert.equal(planningCenterHouseholds(peopleExport)[0].children[0].birth_date, '2019-07-01');
assert.equal(planningCenterHouseholds(peopleExport)[0].children[0].medical_notes, 'Line one\nLine two');
assert.throws(() => planningCenterHouseholds(peopleExport.replace('Child,Yes', 'Child,No')), /conflicting Child/);
assert.throws(() => planningCenterHouseholds(peopleExport.replace('Child,Yes', ',')), /needs a Child value/);
const olderParticipant = planningCenterHouseholds([
  'Household ID,Household Name,Person ID,First Name,Last Name,Relationship,Child,Email,Birthday,Grade',
  'pc-learning,Synthetic Learning Household,pc-learning-adult,Sample,Guardian,Head of Household,No,guardian-learning@example.test,,',
  'pc-learning,Synthetic Learning Household,pc-learning-participant,Sample,Participant,Child,Yes,,7/1/1987,17'
].join('\n'));

const db = process.env.TEST_NATIVE_PG === '1' ? await localPostgres() : new PGlite();
const query = (statement, args) => db.query(statement, args);
const value = async (statement, args) => (await query(statement, args)).rows[0]?.value;

const become = async (actor, role = 'authenticated') => {
  await db.exec('reset role');
  await query("select set_config('request.jwt.claim.sub', $1, false)", [actor ?? '']);
  await db.exec('set role ' + role);
};

try {
  await db.exec(read('fixtures/supabase-test-bootstrap.sql'));
  await db.exec('alter table auth.users add column deleted_at timestamptz, add column banned_until timestamptz');
  await db.exec(read('../../supabase/bootstrap/automatic-rls.sql'));
  for (const migration of nmiMigrationOrder) await db.exec(read('../../supabase/migrations/' + migration));
  const org = await value("select id as value from public.organizations where slug = 'champion-life'");
  const other = await value("select id as value from public.organizations where slug = 'sowgo'");
  const admin = randomUUID();
  const volunteer = randomUUID();
  const provisioner = randomUUID();
  const importCsv = (tenant, rows, key = null) => value(
    'select public.classroom_planning_center_import($1, $2::jsonb, $3) as value', [tenant, rows === null ? null : JSON.stringify(rows), key]
  );
  for (const [actor, role] of [[admin, 'admin'], [volunteer, 'station'], [provisioner, 'access-provisioner']]) {
    await query("insert into auth.users (id,email,email_confirmed_at) values ($1,$2,now())", [actor, role + '@example.test']);
    await query("insert into public.organization_staff_directory (organization_id,user_id,display_name) values ($1,$2,$3)", [org, actor, 'Synthetic ' + role]);
  }
  await query("insert into public.organization_staff_permissions (organization_id,user_id,permission) values ($1,$2,'staff.manage')", [org, provisioner]);
  const setAccess = (actor, role) => value(
    'select public.classroom_checkin_set_access($1,$2,$3) as value', [org, actor, role]
  );

  await become(provisioner);
  for (const [actor, role] of [[admin, 'admin'], [volunteer, 'station']]) {
    const grant = await setAccess(actor, role);
    assert.equal(grant.user_id, actor);
    assert.equal(grant.role, role);
    assert.equal(grant.granted_by, provisioner);
    assert.equal(grant.revoked_at, null);
  }
  await become(admin);
  await query('reset role');
  // All People and Household fixture writes must share the same guard context.
  await db.exec('begin');
  await query('insert into private.member_intake_write_context select pg_backend_pid(),txid_current(),$1,$2', [org, admin]);
  const home = await value("insert into public.households (organization_id,name) values ($1,'North Household') returning id as value", [org]);
  const adult = await value("insert into public.organization_people (organization_id,first_name,last_name,email,phone) values ($1,'Avery','North','avery-migration@example.test','+15555550141') returning id as value", [org]);
  const child = await value("insert into public.organization_people (organization_id,first_name,last_name,is_child) values ($1,'Casey','North',true) returning id as value", [org]);
  await query("insert into public.household_members (organization_id,household_id,person_id,relationship,is_family_manager) values ($1,$2,$3,'adult',true),($1,$2,$4,'child',false)", [org, home, adult, child]);
  await query("insert into private.member_intake_person_details (organization_id,person_id,birth_date,grade) values ($1,$2,'2019-11-05','1')", [org, child]);
  await query("insert into private.classroom_participant_profiles (organization_id,person_id,medical_notes,allergy_confirmed_at) values ($1,$2,'Existing note',now())", [org, child]);
  await query("delete from private.member_intake_write_context where backend_id=pg_backend_pid()", []);
  await db.exec('commit');

  await become(null, 'anon');
  await assert.rejects(importCsv(org, records), { code: '42501' });
  await become(volunteer);
  await assert.rejects(importCsv(org, records), { code: '42501' });
  await assert.rejects(setAccess(volunteer, 'admin'), { code: '42501' });
  await become(admin);
  await assert.rejects(importCsv(other, records), { code: '42501' });
  const list = await importCsv(null, null);
  assert.deepEqual(list.organizations.map(row => row.id), [org]);

  const planned = await importCsv(org, records);
  assert.equal(planned.households_matched, 1);
  assert.equal(planned.households_created, 2);
  assert.equal(planned.children_matched, 1);
  assert.equal(planned.children_created, 4);
  assert.equal(planned.children_with_allergies, 1);
  assert.equal(planned.children_with_notes, 1);
  assert.deepEqual(planned.changes[0].fields, ['grade', 'allergies (merged)', 'medical notes (appended)', 'emergency note (appended)', 'own treats']);
  await assert.rejects(importCsv(org, records, 'stale-key'), { code: '40001' });
  await db.exec('reset role');
  assert.equal(await value('select count(*)::integer as value from private.classroom_planning_households'), 0);
  assert.equal(await value('select medical_notes as value from private.classroom_participant_profiles where person_id = $1', [child]), 'Existing note');

  await become(admin);
  assert.equal((await importCsv(org, records, planned.confirmation)).children_created, 4);
  await assert.rejects(importCsv(org, records, planned.confirmation), { code: '40001' });
  const again = await importCsv(org, records);
  assert.deepEqual([again.households_matched, again.households_created, again.children_matched, again.children_created], [3, 0, 5, 0]);
  assert.deepEqual(again.changes, []);
  await importCsv(org, records, again.confirmation);
  await db.exec('reset role');
  const profile = (await query('select * from private.classroom_participant_profiles where person_id = $1', [child])).rows[0];
  assert.deepEqual(profile.allergies, ['Peanuts']);
  assert.equal(profile.medical_notes, 'Existing note\n\nUse care, call guardian.');
  assert.equal(profile.emergency_note, 'Use the child’s prescribed action plan.');
  assert.equal(profile.own_treats, true);
  assert.equal(profile.allergy_confirmed_at, null);
  assert.equal(await value('select count(*)::integer as value from private.classroom_planning_households'), 3);
  assert.equal(await value('select count(*)::integer as value from private.classroom_planning_children'), 5);
  assert.equal(await value("select count(*)::integer as value from public.household_members m join public.organization_people p on (p.organization_id,p.id)=(m.organization_id,m.person_id) where m.organization_id=$1 and m.relationship='child' and p.is_child", [org]), 5);

  await become(admin);
  const olderPlan = await importCsv(org, olderParticipant);
  assert.equal(olderPlan.children_created, 1);
  await importCsv(org, olderParticipant, olderPlan.confirmation);
  await db.exec('reset role');
  const imported = await value(`select jsonb_build_object('birth_date', d.birth_date, 'grade', d.grade,
      'relationship', m.relationship, 'is_child', p.is_child) as value
    from public.organization_people p
    join public.household_members m on (m.organization_id,m.person_id) = (p.organization_id,p.id)
    join private.member_intake_person_details d on (d.organization_id,d.person_id) = (p.organization_id,p.id)
    where p.organization_id = $1 and p.last_name = 'Participant'`, [org]);
  assert.deepEqual(imported, { birth_date: '1987-07-01', grade: '17', relationship: 'child', is_child: true });
  console.log('PASS synthetic Planning Center CSV dry run, atomic import, restricted access, field preservation and duplicate-free retry');
} finally {
  await db.close();
}
