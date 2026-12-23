import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import {
  createClassroomPreviewFixture, organization, household, people, users, rooms, stations, sessions,
} from './classroom-checkin-preview.fixture.mjs';

const fixture = await createClassroomPreviewFixture();
const { rpc, db } = fixture;
const desk = { p_organization: organization, p_station: stations.desk, p_session: sessions.service };
const issue = (args = {}, profile = 'volunteer') => rpc(profile, 'classroom_kiosk_pair', { ...desk, ...args });
const kiosk = (p_action, p_key, p_credential = null, p_labels_collected = false) =>
  rpc(null, 'classroom_kiosk', { p_action, p_key, p_credential, p_labels_collected }, 'anon');
const connect = async (args, profile) => kiosk('pair', (await issue(args, profile)).code);
const precheck = participants => rpc('parent', 'classroom_checkin_family', {
  p_action: 'precheck', p_organization: organization,
  p_payload: { session_id: sessions.service, household_id: household, participants },
});
const denied = { code: '42501' };
const blocked = { code: '23514' };

try {
  await assert.rejects(rpc(null, 'classroom_kiosk_pair', desk, 'anon'), denied);
  await assert.rejects(issue({}, 'parent'), denied);
  await assert.rejects(issue({}, 'foreignAdmin'), denied);
  await assert.rejects(issue({ p_session: sessions.second }), denied);
  await assert.rejects(issue({ p_station: stations.classroom }, 'uncleared'), denied);
  await assert.rejects(kiosk('status', randomUUID()), denied);
  await assert.rejects(rpc('volunteer', 'classroom_kiosk', { p_action: 'status', p_key: randomUUID() }), denied);
  await db.query("update private.classroom_sessions set opens_minutes_before=0 where id=$1", [sessions.noShow]);
  await assert.rejects(issue({ p_session: sessions.noShow }), blocked);
  for (const role of ['anon', 'authenticated', 'service_role']) {
    const privileges = await db.query(`
      select has_table_privilege($1,'private.classroom_kiosks','SELECT,INSERT,UPDATE,DELETE') as table_access,
        has_function_privilege($1,'private.classroom_arrival(uuid,private.classroom_stations,uuid,text,jsonb,uuid)',
          'EXECUTE') as actor_access`, [role]);
    assert.deepEqual(privileges.rows, [{ table_access: false, actor_access: false }]);
  }
  console.log('PASS restricted staff access, cross-tenant and cross-campus isolation, closed session, room clearance and private grants');

  const expired = await issue();
  assert.match(expired.code, /^\d{10}$/);
  assert(Math.abs(Date.parse(expired.expires_at) - Date.now() - 300_000) < 10_000);
  await db.exec("update private.classroom_kiosks set code_until=now()-interval '1 second'");
  assert.equal((await kiosk('pair', expired.code)).error.code, '42501');
  const limited = await issue();
  const wrong = limited.code.slice(0, -1) + (limited.code.endsWith('0') ? '1' : '0');
  for (let attempt = 0; attempt < 6; attempt++) assert.equal((await kiosk('pair', wrong)).error.code, '42501');
  assert.equal((await kiosk('pair', limited.code)).error.code, '42501');
  const oneTime = await issue();
  const device = await kiosk('pair', oneTime.code);
  assert.equal((await kiosk('pair', oneTime.code)).error.code, '42501');
  assert.equal(device.mode, 'family');
  assert.equal(device.station_name, 'Welcome Desk');
  assert.deepEqual(Object.keys(device).sort(), ['ends_at', 'mode', 'session_name', 'slug', 'station_name', 'token']);
  await assert.rejects(kiosk('roster', device.token), denied);
  await assert.rejects(kiosk('status', oneTime.code), denied);
  const classroom = await connect({ p_station: stations.classroom });
  assert.equal(classroom.room_name, 'Elementary');
  assert.equal(classroom.checked_in_count, 0);
  await assert.rejects(kiosk('lookup', classroom.token, 'AAAA1111'), denied);
  const otherService = await connect({ p_station: stations.preK, p_session: sessions.immediate });
  console.log('PASS expiring single-use pairing, failed attempt limit, role-specific response fields and action allowlist');

  const family = await precheck([
    { participant_id: people.child, room_id: rooms.elementary },
    { participant_id: people.young, room_id: rooms.preK },
  ]);
  const uncleared = await connect({}, 'uncleared');
  await assert.rejects(kiosk('status', device.token), denied);
  await assert.rejects(kiosk('lookup', uncleared.token, family.security_code), blocked);
  const wrongSession = await connect({ p_session: sessions.arrival });
  assert.equal((await kiosk('lookup', wrongSession.token, family.security_code)).error.code, '22023');
  const { token } = await connect();
  const complete = () => kiosk('complete', token, family.security_code, true);
  for (let attempt = 0; attempt < 6; attempt++) {
    assert.equal((await kiosk('lookup', token, randomUUID())).error.code, '22023');
  }
  assert.equal((await kiosk('lookup', token, family.scan_token)).error.code, '22023');
  await db.exec("update private.classroom_kiosks set last_failure=now()-interval '2 minutes'");
  await assert.rejects(complete(), blocked);
  // A restriction on just one child must withhold the entire family receipt.
  const noReceipt = () => assert.rejects(kiosk('lookup', token, family.scan_token), {
    code: '23514', message: 'Ask a volunteer to help with this check-in.',
  });
  await db.query(`insert into private.classroom_pickup_people
    (organization_id,participant_id,person_id,status,updated_by) values ($1,$2,$3,'not_authorized',$4)`,
  [organization, people.young, people.parent, users.administrator.id]);
  await noReceipt();
  await assert.rejects(kiosk('lookup', token, family.security_code), blocked);
  const staffReview = await rpc('volunteer', 'classroom_checkin_staff', {
    p_organization: organization, p_action: 'arrival_lookup',
    p_payload: { station_id: stations.desk, session_id: sessions.service, credential: family.security_code },
  });
  assert.equal(staffReview.id, family.id);
  await db.query(`delete from private.classroom_pickup_people
    where (organization_id,participant_id,person_id)=($1,$2,$3)`, [organization, people.young, people.parent]);
  await db.query('update private.classroom_rooms set active=false where id=$1', [rooms.preK]);
  await noReceipt();
  await db.query('update private.classroom_rooms set active=true where id=$1', [rooms.preK]);
  const setHouseholdStatus = status => db.exec(`
    alter table public.households disable trigger user;
    update public.households set status='${status}' where id='${household}';
    alter table public.households enable trigger user;
  `);
  await setHouseholdStatus('archived');
  await noReceipt();
  await setHouseholdStatus('active');
  await assert.rejects(complete(), blocked);
  console.log('PASS kiosk withholds the whole receipt after a pickup restriction, room closure or household archival, while staff lookup still works');
  const review = await kiosk('lookup', token, family.scan_token);
  assert.equal(review.print_mode, 'arrival');
  assert.equal(review.print_enabled, false);
  assert.equal(review.scan_token, family.scan_token);
  assert.deepEqual(Object.keys(review).sort(),
    ['created_at', 'participants', 'print_enabled', 'print_mode', 'printed_at', 'scan_token', 'slug']);
  for (const person of review.participants) {
    assert.deepEqual(Object.keys(person).sort(), ['colors', 'label_logo', 'name', 'room_name']);
  }
  assert.deepEqual(review.participants.find(p => p.room_name === 'Elementary').colors, ['red', 'blue']);
  await assert.rejects(kiosk('complete', token, family.security_code), blocked);
  await assert.rejects(complete(), { code: '23514', message: /staff to confirm/ });
  assert.equal((await kiosk('status', classroom.token)).checked_in_count, 0);
  const ack = (receipt, extra = {}, profile = 'volunteer') => rpc(profile, 'classroom_checkin_staff', {
    p_organization: organization, p_action: 'print_ack', p_payload: {
      station_id: stations.desk, session_id: sessions.service, credential: receipt.security_code, receipt_id: receipt.id, ...extra
    }
  });
  await assert.rejects(kiosk('print_ack', token, family.security_code), denied);
  await assert.rejects(ack(family, { staff_confirmed: true }, 'parent'), denied);
  await assert.rejects(ack(family), blocked);
  await assert.rejects(ack(family, { staff_confirmed: false }), blocked);
  assert.equal((await kiosk('lookup', token, family.security_code)).printed_at, null);
  assert((await ack(family, { staff_confirmed: true })).printed_at);
  await assert.rejects(complete(), blocked); // Receipt changed after review.
  assert((await kiosk('lookup', token, family.security_code)).printed_at);
  await db.exec("update private.classroom_kiosks set reviewed_at=now()-interval '3 minutes'");
  await assert.rejects(complete(), blocked);
  await kiosk('lookup', token, family.security_code.toLowerCase());
  await db.query('update private.person_serving_background_checks set passed=false where person_id=$1', [people.volunteer]);
  await assert.rejects(complete(), blocked);
  await assert.rejects(kiosk('status', classroom.token), denied);
  await db.query('update private.person_serving_background_checks set passed=true where person_id=$1', [people.volunteer]);
  assert.deepEqual(await complete(), { checked_in: true });
  assert.equal((await complete()).error.code, '22023');
  const audit = await db.query(`
    select actor,station_id,via_kiosk from private.classroom_audit where event_type='checked_in'`);
  assert.deepEqual(audit.rows, Array(2).fill({ actor: users.volunteer.id, station_id: stations.desk, via_kiosk: true }));
  assert.equal((await kiosk('status', classroom.token)).checked_in_count, 1);
  assert.equal((await kiosk('status', otherService.token)).checked_in_count, 0);
  assert.deepEqual(Object.keys(await kiosk('status', token)).sort(),
    ['ends_at', 'mode', 'session_name', 'slug', 'station_name']);
  console.log('PASS isolated code/QR receipt review, care markers without private notes, fresh clearance, explicit label pickup, desk audit and room-only counts');

  await rpc('administrator', 'classroom_checkin_tag_policy', { p_organization: organization, p_mode: 'immediate' });
  const queued = await precheck([{ participant_id: people.sibling, room_id: rooms.elementary }]);
  assert.deepEqual(await kiosk('lookup', token, queued.security_code), { print_mode: 'immediate', printed_at: null });
  await assert.rejects(kiosk('complete', token, queued.security_code, true), blocked);
  const args = { station_id: stations.desk, session_id: sessions.service, receipt_id: queued.id, claim_token: randomUUID() };
  const staff = p_action => rpc('volunteer', 'classroom_checkin_staff', { p_organization: organization, p_action, p_payload: args });
  await rpc('volunteer', 'classroom_review_queued_labels', { p_org: organization, p_station: stations.desk,
    p_session: sessions.service, p_receipt: queued.id });
  await staff('print_claim');
  await assert.rejects(staff('print_ack'), blocked);
  args.staff_confirmed = true;
  await staff('print_ack');
  await assert.rejects(kiosk('complete', token, queued.security_code, true), blocked);
  assert((await kiosk('lookup', token, queued.security_code)).printed_at);
  assert.deepEqual(await kiosk('complete', token, queued.security_code, true), { checked_in: true });
  assert.equal((await kiosk('status', classroom.token)).checked_in_count, 2);
  console.log('PASS immediate batches require staff review, a print claim and acknowledgement, then fresh tablet review');

  await rpc('administrator', 'classroom_checkin_tag_policy', { p_organization: organization, p_mode: 'arrival' });
  const direct = await precheck([{ participant_id: people.allergyA, room_id: rooms.elementary }]);
  await assert.rejects(rpc('volunteer', 'classroom_checkin_staff', {
    p_organization: organization, p_action: 'arrival_complete',
    p_payload: { station_id: stations.desk, session_id: sessions.service, credential: direct.security_code },
  }), { code: '23514', message: /staff to confirm/ });
  await ack(direct, { staff_confirmed: true });
  const deskArrival = await rpc('volunteer', 'classroom_checkin_staff', {
    p_organization: organization, p_action: 'arrival_complete',
    p_payload: { station_id: stations.desk, session_id: sessions.service, credential: direct.security_code },
  });
  assert.equal(deskArrival.state, 'checked_in');
  assert.equal((await db.query(`
    select count(*)::int as total from private.classroom_audit where event_type='checked_in' and not via_kiosk
  `)).rows[0].total, 1);
  console.log('PASS existing staff desk arrivals are distinguished from kiosk arrivals in the audit trail');

  const walkIn = await rpc('volunteer', 'classroom_checkin_staff', {
    p_organization: organization, p_action: 'check_in', p_payload: {
      station_id: stations.desk, session_id: sessions.service, household_id: household, checkin_contact_id: people.parent,
      participants: [{ participant_id: people.allergyB, room_id: rooms.elementary }]
    }
  });
  assert.equal(walkIn.printed_at, null);
  const confirm = { staff_confirmed: true, walk_in: true };
  await assert.rejects(ack(walkIn, { walk_in: true }), blocked);
  await assert.rejects(ack(walkIn, confirm, 'administrator'), denied);
  await assert.rejects(ack(walkIn, { ...confirm, station_id: stations.classroom }), denied);
  assert.deepEqual(await ack(walkIn, confirm), { id: walkIn.id, printed: true });
  console.log('PASS only the staff member at the original station can confirm a walk-in print');

  assert.deepEqual(await kiosk('sign_out', token), { signed_out: true });
  await assert.rejects(kiosk('status', token), denied);
  const replacement = await connect();
  await issue({ p_revoke: true }, 'administrator');
  await assert.rejects(kiosk('status', replacement.token), denied);
  const last = await connect();
  await db.query("update private.classroom_stations set mode='classroom', room_id=$1 where id=$2", [rooms.preK, stations.desk]);
  await assert.rejects(kiosk('status', last.token), denied);
  await db.query('update private.classroom_staff_grants set revoked_at=now() where user_id=$1', [users.volunteer.id]);
  await assert.rejects(kiosk('status', classroom.token), denied);
  await db.query('update private.classroom_staff_grants set revoked_at=null,granted_at=now() where user_id=$1', [users.volunteer.id]);
  await assert.rejects(kiosk('status', classroom.token), denied);
  const closing = await connect({ p_station: stations.classroom });
  await db.query("update private.classroom_sessions set ends_at=now()-interval '1 second' where id=$1", [sessions.service]);
  await assert.rejects(kiosk('status', closing.token), denied);
  console.log('PASS sign-out, staff revocation, station reassignment, grant replacement and session expiry invalidate kiosk access');
} finally {
  await fixture.close();
}
