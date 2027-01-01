import assert from 'node:assert/strict';
import {
  createClassroomPreviewFixture, organization, household, people, users, campuses, rooms, stations, sessions,
} from './classroom-checkin-preview.fixture.mjs';

const fixture = await createClassroomPreviewFixture();
const { rpc, db } = fixture;
const denied = { code: '42501' };
const board = (session, profile = 'volunteer', station = stations.classroom) =>
  rpc(profile, 'classroom_attendance_summary', { p_organization: organization, p_station: station, p_session: session });
const kiosk = (p_action, p_key) => rpc(null, 'classroom_kiosk', { p_action, p_key }, 'anon');
const connect = async station => kiosk('pair', (await rpc('volunteer', 'classroom_kiosk_pair', {
  p_organization: organization, p_station: station, p_session: sessions.service,
})).code);
const resources = (profile, action, fields = {}) => rpc(profile, 'classroom_teacher_resources', {
  p_action: action, p_payload: { organization_id: organization, room_id: rooms.elementary, ...fields },
});

async function addService(start, event = null, campus = campuses.main) {
  return (await db.query(`
    insert into private.classroom_sessions(organization_id,campus_id,name,starts_at,ends_at,event_key)
    values ($1,$2,'Morning Service',$3::timestamptz,$3::timestamptz+interval '1 hour',$4) returning id
  `, [organization, campus, start, event])).rows[0].id;
}

// Historical services are closed, so seed their attendance in this disposable database.
let code = 0;
async function record(session, person, status, room = rooms.elementary) {
  await db.query(`
    with receipt as (
      insert into private.classroom_receipts(organization_id,session_id,household_id,checkin_contact_id,
        dropoff_person_id,security_code,print_mode,created_by)
      values ($1,$2,$3,$4,$4,$5,'arrival',$6) returning id
    )
    insert into private.classroom_attendance(organization_id,receipt_id,session_id,household_id,participant_id,
      room_id,status,checked_in_at,checked_in_by,checked_out_at,checked_out_by,pickup_person_id,closed_at)
    select $1,r.id,$2,$3,$7,$8,$9,
      case when $9 in ('checked_in','checked_out') then s.starts_at end,
      case when $9 in ('checked_in','checked_out') then $6::uuid end,
      case when $9='checked_out' then s.ends_at end,
      case when $9='checked_out' then $6::uuid end,
      case when $9='checked_out' then $4::uuid end,
      case when $9 in ('checked_out','no_show') then s.ends_at end
    from receipt r join private.classroom_sessions s on s.id=$2 and s.organization_id=$1
  `, [organization, session, household, people.parent, String(++code).padStart(8, '0'), users.volunteer.id, person, room, status]);
}

try {
  for (const role of ['anon', 'authenticated', 'service_role']) {
    const permissions = await db.query(`
      select has_function_privilege($1,'private.classroom_service_comparison(uuid,uuid,uuid)','execute') as compare,
        has_function_privilege($1,'private.classroom_resource_actions(text,jsonb)','execute') as fallback
    `, [role]);
    assert.deepEqual(permissions.rows, [{ compare: false, fallback: false }]);
  }
  await assert.rejects(board(sessions.service, 'parent'), denied);
  await assert.rejects(board(sessions.service, 'foreignAdmin'), denied);
  await assert.rejects(board(sessions.service, 'volunteer', stations.desk), denied);
  await assert.rejects(board(sessions.second), denied);
  console.log('PASS internal functions are private and the board requires a classroom station in the same tenant and campus');

  const family = await connect(stations.desk);
  const classroom = await connect(stations.classroom);
  assert.equal(classroom.capacity, null);
  assert.equal(classroom.prior_service_check_ins, null);
  assert.equal(classroom.service_check_ins, 0);
  await db.query('update private.classroom_rooms set capacity=12 where id=$1', [rooms.elementary]);
  await db.query(`
    insert into private.classroom_sessions(organization_id,campus_id,name,starts_at,ends_at)
    select organization_id,campus_id,name,starts_at-offset_days,ends_at-offset_days
    from (select *,make_interval(days=>extract(isodow from starts_at at time zone 'UTC')::int) as offset_days
      from private.classroom_sessions where id=$1) s
  `, [sessions.service]);
  const empty = await kiosk('status', classroom.token);
  assert.equal(empty.capacity, 12);
  assert.equal(empty.prior_service_check_ins, 0);
  assert.equal(empty.checked_in_count, 0);
  await record(sessions.service, people.child, 'checked_out');
  await record(sessions.service, people.child, 'checked_in');
  await record(sessions.service, people.sibling, 'checked_out');
  await record(sessions.service, people.young, 'checked_in', rooms.preK);
  await record(sessions.service, people.allergyB, 'prechecked');
  await record(sessions.service, people.allergyA, 'no_show');
  const live = await kiosk('status', classroom.token);
  const current = await board(sessions.service);
  assert.equal(live.checked_in_count, 1);
  assert.equal(live.service_check_ins, 2);
  assert.equal(current.room.checked_in, 1);
  assert.equal(current.room.expected, 1);
  assert.equal(current.report.first_time_families, 1);
  assert.equal(current.room.allergies, 1);
  const elementaryReport = current.report.rooms.find(row => row.name === 'Elementary');
  assert.equal(elementaryReport.capacity, 12);
  assert(elementaryReport.peak >= 1);
  assert.equal(elementaryReport.allergies, 1);
  const cards = await rpc('parent','classroom_walkthrough',{p_action:'family_cards',p:{organization_id:organization}});
  const child = cards.find(card => card.person_id === people.child);
  assert.equal(child.relationship, 'child');
  assert(child.pickup.length > 0);
  assert.deepEqual(await rpc('foreignAdmin','classroom_walkthrough',{p_action:'family_cards',p:{organization_id:organization}}), []);
  assert.equal(current.checked_in, 2);
  assert.equal(current.service_check_ins, 3);
  assert.deepEqual(current.room, current.rooms.find(row => row.id === rooms.elementary));
  for (const key of ['capacity', 'service_check_ins', 'prior_sunday', 'prior_service_check_ins']) {
    assert.equal(live[key], current.room[key]);
  }
  for (const response of [family, await kiosk('status', family.token)]) {
    assert.deepEqual(Object.keys(response).filter(key => key !== 'token').sort(),
      ['ends_at', 'mode', 'session_name', 'slug', 'station_name']);
  }
  const parent = await rpc('parent', 'classroom_checkin_family', { p_action: 'context', p_organization: organization });
  assert(parent.sessions.some(service => service.id === sessions.service));
  assert.doesNotMatch(JSON.stringify(parent), /"(?:capacity|checked_in_count|checked_in|prior_sunday|service_check_ins|prior_service_check_ins)":/);
  console.log('PASS family receives no counts, classroom distinguishes missing capacity or history from zero and counts unique arrivals separately from occupancy');

  // Chicago changed from UTC-6 to UTC-5 on March 8. The same UTC hour is the wrong slot.
  await db.query("update private.classroom_campuses set time_zone='America/Chicago' where id=$1", [campuses.main]);
  const currentSunday = await addService('2026-03-08 15:00:00+00');
  const previousSunday = await addService('2026-03-01 16:00:00+00');
  const earlier = await addService('2026-03-01 15:00:00+00');
  const event = await addService('2026-03-01 16:00:00+00', 'special-event');
  const elsewhere = await addService('2026-03-01 16:00:00+00', null, campuses.second);
  await record(currentSunday, people.child, 'checked_out');
  await record(currentSunday, people.child, 'checked_out');
  await record(previousSunday, people.child, 'checked_out');
  await record(previousSunday, people.child, 'checked_out');
  await record(previousSunday, people.sibling, 'checked_out');
  await record(previousSunday, people.young, 'checked_out', rooms.preK);
  await record(previousSunday, people.allergyB, 'no_show');
  await record(earlier, people.allergyA, 'checked_out');
  await record(event, people.allergyB, 'checked_out');
  await record(elsewhere, people.assigned, 'checked_out', rooms.second);
  const historical = await board(currentSunday);
  assert.equal(historical.date, '2026-03-08');
  assert.equal(historical.prior_sunday, '2026-03-01');
  assert.equal(historical.room.prior_service_check_ins, 2);
  assert.equal(historical.prior_service_check_ins, 3);
  assert.equal(historical.report.prior_sunday_check_ins, 5);
  assert.equal(historical.report.check_ins, 1);
  assert.equal(historical.report.rooms.find(row => row.name === 'Elementary').check_ins, 1);
  assert.equal(historical.report.services[0].check_ins, 1);
  assert.equal(historical.room.checked_in, 0);
  assert.equal(historical.room.service_check_ins, 1);
  const midweek = await board(await addService('2026-03-11 15:00:00+00'));
  assert.equal(midweek.prior_sunday, '2026-03-08');
  assert.equal(midweek.room.prior_service_check_ins, 1);
  console.log('PASS same local time across daylight saving, separate room, campus, event and day totals, and preceding Sunday for midweek services');

  await resources('administrator', 'assign', { person_id: people.volunteer, role: 'teacher' });
  await resources('administrator', 'assign', { person_id: people.uncleared, role: 'main_helper' });
  const staffing = await rpc('administrator', 'classroom_walkthrough', {
    p_action: 'room_staff', p: { organization_id: organization, station_id: stations.classroom, session_id: sessions.service },
  });
  assert.deepEqual(staffing[rooms.elementary], {
    teacher: 'Robin Volunteer', helper: 'Casey Uncleared', check_in: 'Synthetic volunteer',
  });
  await db.query('update private.classroom_staff_grants set revoked_at=now() where user_id=$1', [users.volunteer.id]);
  await assert.rejects(board(currentSunday), denied);
  const teacher = (profile, fields) => resources(profile, 'roster_summary', { service_date: '2026-03-08', ...fields });
  const summary = await teacher('volunteer');
  assert.deepEqual(summary, {
    capacity: 12, teacher: 'Robin Volunteer', helper: 'Casey Uncleared', check_in: 'Synthetic volunteer',
    services: [{ name: 'Morning Service', capacity: 12, checked_in: 0, service_check_ins: 1,
      prior_sunday: '2026-03-01', prior_service_check_ins: 2 }],
  });
  assert.deepEqual((await teacher('volunteer', { service_date: '2026-03-09' })).services, []);
  await assert.rejects(teacher('volunteer', { room_id: rooms.preK }), denied);
  await assert.rejects(teacher('parent'), denied);
  await assert.rejects(teacher('foreignAdmin'), denied);
  const { rows: [{ local_day }] } = await db.query(
    "select (starts_at at time zone 'America/Chicago')::date::text as local_day from private.classroom_sessions where id=$1", [sessions.service]);
  const roster = (profile, fields) => resources(profile, 'roster', { service_date: local_day, ...fields });
  const rows = await roster('volunteer');
  const present = rows.find(row => row.name === 'Sage Migration' && row.status === 'checked_in');
  assert.deepEqual(Object.keys(present).sort(), ['age', 'checked_in_at', 'colors', 'name', 'service', 'starts_at', 'status']);
  assert.equal(present.service, 'Synthetic Sunday Service');
  assert.equal(present.checked_in_at, present.starts_at);
  assert(Number.isInteger(present.age));
  assert(present.colors.includes('red'));
  const namesOnly = row => assert.deepEqual(Object.keys(row).sort(), ['name', 'status']);
  for (const row of rows.filter(item => item.status !== 'checked_in')) namesOnly(row);
  for (const row of await roster('administrator')) namesOnly(row);
  assert.deepEqual(await roster('volunteer', { service_date: '2026-03-09' }), []);
  await assert.rejects(roster('volunteer', { room_id: rooms.preK }), denied);
  await assert.rejects(roster('parent'), denied);
  await assert.rejects(roster('foreignAdmin'), denied);
  console.log('PASS assigned room roster adds age, service, check-in time and care colors only for present children and omits pickup credentials');
  await resources('administrator', 'unassign', { person_id: people.volunteer });
  await assert.rejects(roster('volunteer'), denied);
  await assert.rejects(teacher('volunteer'), denied);
  console.log('PASS assigned teacher sees the room, staff names and comparison for the selected date only, and loses access after unassignment');
} finally {
  await fixture.close();
}
