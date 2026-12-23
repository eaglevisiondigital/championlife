import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';
import { baselineOrder, classroomCheckinMigrationOrder, nmiMigrationOrder } from './migration-order.mjs';

const source = path => readFile(new URL(`../../${path}`, import.meta.url), 'utf8');
const migration = file => source(`supabase/migrations/${file}`);
const dbOptions = { extensions: { pgcrypto } };
const id = n => `76000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const allowedRpcs = new Set([
  'classroom_kiosk_pair', 'classroom_kiosk',
  'team_serving_workspace', 'serve_teams_context', 'serve_teams', 'outreach_registration_workspace', 'outreach_volunteer_workspace',
  'family_hub', 'serve_member_context', 'guest_team_context', 'partner_platform_context', 'staff_workspace_context', 'shared_platform_context',
  'classroom_contact_household', 'classroom_account_notices', 'classroom_planning_center_import',
  'classroom_teacher_resources', 'classroom_walkthrough', 'classroom_attendance_summary',
  'classroom_edit_unprinted_arrival', 'classroom_read_queued_review', 'classroom_review_queued_labels',
  'guest_intake_prefill', 'record_guest_intake', 'platform_events',
]);

export const organization = id(1);
export const otherOrganization = id(2);
export const users = {
  administrator: { id: id(10), email: 'classroom-preview-admin@example.test' },
  volunteer: { id: id(11), email: 'classroom-preview-volunteer@example.test' },
  uncleared: { id: id(12), email: 'classroom-preview-uncleared@example.test' },
  parent: { id: id(13), email: 'classroom-preview-parent@example.test' },
  ordinary: { id: id(14), email: 'classroom-preview-ordinary@example.test' },
  migration: { id: id(15), email: 'classroom-preview-migration@example.test' },
  foreignAdmin: { id: id(16), email: 'classroom-preview-foreign-admin@example.test' },
};
export const household = id(20);
export const otherHousehold = id(21);
const importHousehold = id(22);
export const people = {
  parent: id(30), volunteer: id(31), uncleared: id(32), administrator: id(33), migration: id(34),
  child: id(35), sibling: id(36), young: id(37), trusted: id(38), denied: id(39), eventChild: id(40), eventGuardian: id(41),
  importGuardian: id(42), importChild: id(43), assigned: id(44), logoBuddy: id(45), youth: id(46),
  allergyA: id(47), allergyB: id(48), allergyC: id(49),
};
export const campuses = { main: id(50), second: id(51), foreign: id(52) };
export const rooms = { elementary: id(60), preK: id(61), second: id(62), support: id(63), foreign: id(64) };
export const stations = { desk: id(70), classroom: id(71), preK: id(72), second: id(73), support: id(74) };
export const sessions = { service: id(80), arrival: id(81), immediate: id(82), noShow: id(83), second: id(84), event: id(85), addendum: id(86) };

const init = async db => {
  await db.exec(await source('tools/backend-tests/fixtures/supabase-test-bootstrap.sql'));
};

export async function verifyPreviewMigrationPrerequisite() {
  const unbootstrapped = new PGlite(dbOptions);
  try {
    await init(unbootstrapped);
    await unbootstrapped.exec(await migration(baselineOrder[0]));
    const second = await migration(baselineOrder[1]);
    await assert.rejects(() => unbootstrapped.exec(second), {
      code: '42883', message: /rls_auto_enable.*does not exist/i,
    });
    await unbootstrapped.exec(await source('supabase/bootstrap/automatic-rls.sql'));
    await unbootstrapped.exec(second);
    assert.equal((await unbootstrapped.query(`
      select exists(select 1 from pg_event_trigger where evtname = 'ensure_rls' and evtenabled = 'O') as installed
    `)).rows[0].installed, true);
  } finally {
    await unbootstrapped.close();
  }
}

async function seedPeople(db) {
  await db.query(`
    insert into public.organizations(id,slug,name,kind) values
      ($1,'synthetic-classroom-preview','Synthetic Kids Church','church'),
      ($2,'synthetic-classroom-other','Synthetic Other Church','church')
  `, [organization, otherOrganization]);
  for (const { id: userId, email } of Object.values(users)) {
    await db.query('insert into auth.users(id,email,email_confirmed_at) values ($1,$2,now())', [userId, email]);
  }

  await db.exec(`
    alter table public.organization_people disable trigger user;
    alter table public.households disable trigger user;
    alter table public.household_members disable trigger user;
  `);
  const entries = [
    ['parent', 'Avery', 'Migration', users.parent.email, '+12025550101'],
    ['volunteer', 'Robin', 'Volunteer', users.volunteer.email, null],
    ['uncleared', 'Casey', 'Uncleared', users.uncleared.email, null],
    ['administrator', 'Morgan', 'Administrator', users.administrator.email, null],
    ['migration', 'Taylor', 'Migration Staff', users.migration.email, null],
    ['child', 'Sage', 'Migration', null, null],
    ['sibling', 'Sky', 'Migration', null, null],
    ['young', 'Drew', 'Migration', null, null],
    ['trusted', 'Riley', 'Trusted', null, '+12025550102'],
    ['denied', 'Sam', 'Denied', null, '+12025550103'],
    ['eventChild', 'Phoenix', 'Event Child', null, null],
    ['eventGuardian', 'Dakota', 'Event Adult', null, '+12025550104'],
    ['importGuardian', 'Avery', 'North', 'avery-migration@example.test', '+15555550141'],
    ['importChild', 'Casey', 'North', null, null],
    ['assigned', 'Rowan', 'Synthetic', null, null],
    ['logoBuddy', 'Ari', 'Synthetic', null, null],
    ['youth', 'Morgan', 'Teen', null, null],
    ['allergyA', 'Synthetic Child', 'A', null, null],
    ['allergyB', 'Synthetic Child', 'B', null, null],
    ['allergyC', 'Synthetic Child', 'C', null, null],
  ];
  for (const [key, firstName, lastName, email, phone] of entries) {
    const isChild = ['child', 'sibling', 'young', 'eventChild', 'importChild', 'assigned', 'logoBuddy', 'youth',
      'allergyA', 'allergyB', 'allergyC'].includes(key);
    await db.query('insert into private.people(id) values ($1)', [people[key]]);
    await db.query(`
      insert into public.organization_people(id,organization_id,human_id,user_id,first_name,last_name,email,phone,is_child)
      values ($1,$2,$1,$3,$4,$5,$6,$7,$8)
    `, [people[key], organization, users[key]?.id ?? null, firstName, lastName, email, phone, isChild]);
    if (users[key]) {
      await db.query(`
        insert into public.portal_account_links(organization_id,person_id,user_id,verification_note)
        values ($1,$2,$3,'Synthetic browser proof')
      `, [organization, people[key], users[key].id]);
    }
  }
  await db.query(`
    insert into public.households(id,organization_id,name) values
      ($1,$2,'Migration Household'), ($3,$2,'Event Household'), ($4,$2,'North Household')
  `, [household, organization, otherHousehold, importHousehold]);
  await db.query(`
    insert into public.household_members
      (organization_id,household_id,person_id,relationship,is_family_manager,family_manager_slot)
    values ($1,$2,$3,'adult',true,1), ($1,$2,$4,'child',false,null),
      ($1,$2,$5,'child',false,null), ($1,$2,$6,'child',false,null),
      ($1,$7,$8,'child',false,null), ($1,$7,$9,'adult',false,null),
      ($1,$10,$11,'adult',false,null), ($1,$10,$12,'child',false,null),
      ($1,$2,$13,'child',false,null), ($1,$2,$14,'child',false,null), ($1,$2,$15,'child',false,null),
      ($1,$2,$16,'child',false,null), ($1,$2,$17,'child',false,null), ($1,$7,$18,'child',false,null)
  `, [organization, household, people.parent, people.child, people.sibling, people.young, otherHousehold, people.eventChild,
       people.eventGuardian, importHousehold, people.importGuardian, people.importChild, people.assigned, people.logoBuddy, people.youth,
       people.allergyA, people.allergyB, people.allergyC]);
  await db.query(`
    insert into private.member_intake_person_details(organization_id,person_id,birth_date,grade)
    values ($1,$2,(current_date - interval '8 years')::date,'3'),
      ($1,$3,(current_date - interval '8 years')::date,'3'),
      ($1,$4,(current_date - interval '4 years')::date,'Pre-K'),
      ($1,$5,(current_date - interval '8 years')::date,'3'), ($1,$6,date '2019-11-05','1'),
      ($1,$7,(current_date - interval '8 years')::date,'3'), ($1,$8,(current_date - interval '8 years')::date,'3'),
      ($1,$9,(current_date - interval '38 years')::date,null), ($1,$10,(current_date - interval '15 years')::date,'9'),
      ($1,$11,(current_date - interval '8 years')::date,'3'), ($1,$12,(current_date - interval '8 years')::date,'3'),
      ($1,$13,(current_date - interval '4 years')::date,'Pre-K')
  `, [organization, people.child, people.sibling, people.young, people.eventChild, people.importChild, people.assigned,
      people.logoBuddy, people.parent, people.youth, people.allergyA, people.allergyB, people.allergyC]);
  await db.exec(`
    alter table public.household_members enable trigger user;
    alter table public.households enable trigger user;
    alter table public.organization_people enable trigger user;
  `);
  for (const profile of ['administrator', 'volunteer', 'uncleared', 'migration']) {
    await db.query(`
      insert into public.organization_staff_directory(organization_id,user_id,person_id,display_name)
      values ($1,$2,$3,$4)
    `, [organization, users[profile].id, people[profile], `Synthetic ${profile}`]);
    await db.query(`
      insert into private.classroom_staff_grants(organization_id,user_id,role,granted_by)
      values ($1,$2,$3,$4)
    `, [organization, users[profile].id, ['administrator', 'migration'].includes(profile) ? 'admin' : 'station', users.administrator.id]);
  }
  await db.query(`
    insert into public.organization_staff_permissions (organization_id,user_id,permission)
    values ($1,$2,'events.manage'), ($1,$2,'registrations.manage')
  `, [organization, users.administrator.id]);
  await db.query(`
    insert into private.person_serving_background_checks(organization_id,person_id,area,passed,set_by)
    values ($1,$2,'kids',true,$3), ($1,$4,'kids',true,$3), ($1,$5,'youth',true,$3)
  `, [organization, people.volunteer, users.administrator.id, people.administrator, people.uncleared]);
  await db.query(`
    insert into public.organization_staff_directory(organization_id,user_id,display_name)
    values ($1,$2,'Synthetic Foreign Administrator')
  `, [otherOrganization, users.foreignAdmin.id]);
  await db.query(`
    insert into private.classroom_staff_grants(organization_id,user_id,role,granted_by)
    values ($1,$2,'admin',$2)
  `, [otherOrganization, users.foreignAdmin.id]);
}

async function seedCheckIn(db) {
  await db.query(`
    insert into private.classroom_campuses(organization_id,id,name,latitude,longitude)
    values ($1,$2,'Synthetic Main Campus',0,0), ($1,$3,'Synthetic Second Campus',40,40), ($4,$5,'Synthetic Foreign Campus',null,null)
  `, [organization, campuses.main, campuses.second, otherOrganization, campuses.foreign]);
  await db.query(`
    insert into private.classroom_rooms
      (organization_id,id,campus_id,name,min_age,max_age,min_grade,max_grade,requires_background_check)
    values ($1,$2,$3,'Elementary',7,10,2,4,true),
      ($1,$4,$3,'Pre-K',3,5,-1,-1,false), ($1,$5,$6,'Second campus room',null,null,null,null,false)
  `, [organization, rooms.elementary, campuses.main, rooms.preK, rooms.second, campuses.second]);
  await db.query(`
    insert into private.classroom_rooms(organization_id,id,campus_id,name,assignment_only)
    values ($1,$2,$3,'Synthetic Support Class',true), ($4,$5,$6,'Synthetic Foreign Support Class',true)
  `, [organization, rooms.support, campuses.main, otherOrganization, rooms.foreign, campuses.foreign]);
  await db.query(`
    insert into private.classroom_stations(organization_id,id,campus_id,room_id,name,mode)
    values ($1,$2,$3,null,'Welcome Desk','volunteer'), ($1,$4,$3,$5,'Elementary Classroom','classroom'),
      ($1,$6,$3,$7,'Pre-K Classroom','classroom'), ($1,$8,$9,null,'Second Campus Desk','volunteer'),
      ($1,$10,$3,$11,'Synthetic Support Class Station','classroom')
  `, [organization, stations.desk, campuses.main, stations.classroom, rooms.elementary, stations.preK, rooms.preK,
       stations.second, campuses.second, stations.support, rooms.support]);
  for (const [key, title, campus, starts, mode, event] of [
    ['service', 'Synthetic Sunday Service', campuses.main, -15, 'arrival', null],
    ['arrival', 'Synthetic Arrival Print Service', campuses.main, 10, 'parent_choice', null],
    ['immediate', 'Synthetic Early Print Service', campuses.main, 20, 'parent_choice', null],
    ['noShow', 'Synthetic Expiry Service', campuses.main, 30, 'arrival', null],
    ['second', 'Synthetic Second Campus Service', campuses.second, 10, 'arrival', null],
    ['event', 'Synthetic Fall Family Event', campuses.main, 10, 'arrival', 'synthetic-fall'],
    ['addendum', 'Synthetic Classroom Assignment Service', campuses.main, 35, 'arrival', null],
  ]) {
    await db.query(`
      insert into private.classroom_sessions(organization_id,id,campus_id,name,starts_at,ends_at,print_mode,event_key)
      values ($1,$2,$3,$4,now()+make_interval(mins=>$5::int),now()+interval '3 hours',$6,$7)
    `, [organization, sessions[key], campus, title, starts, mode, event]);
  }
  await db.query(`
    insert into private.classroom_participant_profiles
      (organization_id,person_id,allergies,emergency_note,medical_notes,own_treats,allergy_confirmed_at)
    values ($1,$2,array['Peanut'],'Emergency synthetic note','Synthetic medical note',true,now()-interval '7 months'),
      ($1,$3,array['food dye','oranges'],'Synthetic emergency plan in the blue bag',null,false,now()-interval '7 months'),
      ($1,$4,array['peanuts'],'Synthetic emergency plan in the green bag',null,true,now())
  `, [organization, people.child, people.allergyA, people.allergyC]);
  await db.query(`
    insert into private.classroom_pickup_people(organization_id,participant_id,person_id,status,updated_by)
    values ($1,$2,$3,'trusted',$5), ($1,$2,$4,'not_authorized',$5)
  `, [organization, people.child, people.trusted, people.denied, users.administrator.id]);
  await db.query(`
    insert into private.classroom_event_registrations(organization_id,session_id,household_id,participant_id)
    values ($1,$2,$3,$4)
  `, [organization, sessions.event, otherHousehold, people.eventChild]);
}

export async function createClassroomPreviewFixture({ staffNavigation = false, championCampus = false } = {}) {
  const db = new PGlite(dbOptions);
  try {
    await init(db);
    await db.exec(await source('supabase/bootstrap/automatic-rls.sql'));
    assert(classroomCheckinMigrationOrder.includes('20261210121000_classroom_puppet_skits.sql'), 'Teacher resource migrations are registered');
    // For the upgrade proof, replay the forward migration over existing
    // campus data. Keep the older multi-campus fixture for regression tests.
    const upgrades = classroomCheckinMigrationOrder.filter(file => file.startsWith('20261223'));
    for (const file of nmiMigrationOrder) {
      if (championCampus && upgrades.includes(file)) continue;
      try {
        await db.exec(await migration(file));
      } catch (error) {
        throw new Error(`Clean migration replay failed at ${file}: ${error.message}`, { cause: error });
      }
    }
    if (staffNavigation) await db.exec(await source('supabase/release/team-serving-access-forward-candidate.sql'));
    await seedPeople(db);
    await seedCheckIn(db);
    if (championCampus) {
      await db.query("update public.organizations set slug='original-synthetic-church' where slug='champion-life'");
      await db.query("update public.organizations set slug='champion-life',name='Champion Life Church' where id=$1", [organization]);
      await db.query(`update private.classroom_campuses set latitude=30.4399,longitude=-97.7609,
        name='Fort Walton Beach' where id in ($1,$2)`, [campuses.main, campuses.foreign]);
      await db.query(`update private.classroom_sessions set starts_at=now()+interval '2 hours' where id<>$1`, [sessions.service]);
      await db.query(`update private.classroom_sessions set starts_at=now()+interval '30 minutes',
        opens_minutes_before=120,name='Kids Service' where id=$1`, [sessions.service]);
      for (const file of upgrades) await db.exec(await migration(file));
    }
    const functions = (await db.query(`
      select proname, proargnames, proargtypes::regtype[] as argtypes
      from pg_proc where pronamespace = 'public'::regnamespace and prokind = 'f'
    `)).rows.filter(row => allowedRpcs.has(row.proname) || /^classroom_checkin_/.test(row.proname));
    async function rpc(profile, name, payload = {}, role = 'authenticated') {
      assert(['anon', 'authenticated', 'service_role'].includes(role));
      const args = Object.keys(payload);
      const signature = functions.find(row => row.proname === name && args.every(arg => row.proargnames?.includes(arg)));
      if (!signature) throw Object.assign(new Error(`Unexpected synthetic RPC ${name}`), { code: 'PGRST202' });
      const values = args.map(key => {
        const value = payload[key];
        const type = signature.argtypes[signature.proargnames.indexOf(key)];
        return value != null && ['jsonb', 'json'].includes(type) ? JSON.stringify(value) : value;
      });
      const argumentsSql = args.map((key, index) => `${key} => $${index + 1}`).join(', ');
      return db.transaction(async tx => {
        await tx.query(`select set_config('request.jwt.claim.sub',$1,true)`, [users[profile]?.id ?? '']);
        await tx.exec(`set local role ${role}`);
        return (await tx.query(`select to_jsonb(public.${name}(${argumentsSql})) as body`, values)).rows[0].body;
      });
    }
    return { db, rpc, close: () => db.close() };
  } catch (error) {
    await db.close();
    throw error;
  }
}
