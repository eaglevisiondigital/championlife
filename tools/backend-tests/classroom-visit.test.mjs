// One synthetic service in chronological order. No network, email or printer.
import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import {
  createClassroomPreviewFixture, organization, household, people, rooms, stations, sessions
} from './classroom-checkin-preview.fixture.mjs';

const { rpc, close } = await createClassroomPreviewFixture();
after(close);
const scope = { p_organization: organization };
const room = { ...scope, p_session: sessions.service, p_station: stations.classroom };
const family = (p_action, p_payload = {}, user = 'parent') =>
  rpc(user, 'classroom_checkin_family', { ...scope, p_action, p_payload });
const staff = (p_action, fields = {}, user = 'volunteer') =>
  rpc(user, 'classroom_checkin_staff', { ...scope, p_action,
    p_payload: { station_id: stations.desk, session_id: sessions.service, ...fields } });
const summary = (user = 'volunteer', args = room) => rpc(user, 'classroom_attendance_summary', args);
const entry = { household_id: household, checkin_contact_id: people.parent,
  participants: [{ participant_id: people.child, room_id: rooms.elementary }] };
let receipt;

test('guardian records expose pickup names only to the linked household', async () => {
  const child = rows => rows.find(row => row.person_id === people.child);
  assert.ok(child(await family('member_details')).pickup.length >= 2);
  assert.equal(child(await family('member_details', {}, 'eventGuardian')), undefined);
});

test('family manager can add a child once and another household cannot', async () => {
  const payload = { household_id: household, first_name: 'Test', last_name: 'Visitor', birth_date: '2023-03-01' };
  await assert.rejects(family('add_child', payload, 'eventGuardian'), { code: '42501' });
  const added = await family('add_child', payload);
  assert.ok((await family('member_details')).some(row => row.person_id === added.id && row.relationship === 'child'));
  await assert.rejects(family('add_child', payload), { code: '23505' });
});

test('assignment rejects a room on another campus', async () => {
  await assert.rejects(staff('check_in', { ...entry, participants: [{ participant_id: people.child, room_id: rooms.second }] }),
    /room|eligible|campus/i);
  assert.equal((await summary()).checked_in, 0);
});

test('check-in requires station access and records the selected child once', async () => {
  await assert.rejects(staff('check_in', entry, 'parent'), { code: '42501' });
  receipt = await staff('check_in', entry);
  assert.equal(receipt.participants[0].participant_id, people.child);
  await assert.rejects(staff('check_in', entry), /already|duplicate/i);
});

test('label data has the room, pickup code and scan token for this receipt', async () => {
  assert.equal(receipt.participants[0].room_name, 'Elementary');
  assert.match(receipt.security_code, /^[A-Z0-9]{8}$/);
  const review = await rpc('volunteer', 'classroom_walkthrough', { p_action: 'pickup_review',
    p: { organization_id: organization, station_id: stations.desk, session_id: sessions.service, credential: receipt.scan_token } });
  assert.equal(review.receipt_id, receipt.id);
});

test('teacher roster includes allergies, emergency, medical and parent visit notes', async () => {
  const note = { household_id: household, attendance_id: receipt.participants[0].id, note: 'Bring the blue bag' };
  await assert.rejects(family('teacher_note', note, 'eventGuardian'), { code: '42501' });
  await family('teacher_note', note);
  const [limited] = await staff('classroom_roster', { station_id: stations.classroom });
  assert.equal(Object.hasOwn(limited, 'medical_notes'), false);
  const [record] = await rpc('volunteer', 'classroom_walkthrough', {
    p_action: 'teacher_roster',
    p: { organization_id: organization, station_id: stations.classroom, session_id: sessions.service }
  });
  assert.deepEqual(record.allergies, ['Peanut']);
  assert.equal(record.emergency_note, 'Emergency synthetic note');
  assert.equal(record.medical_notes, 'Synthetic medical note');
  assert.equal(record.teacher_note, note.note);
});

test('teacher contact queues email and one private notice even on retry', async () => {
  const args = { ...room, p_attendance: receipt.participants[0].id, p_request: randomUUID() };
  const send = () => rpc('volunteer', 'classroom_contact_household', args);
  assert.equal((await send()).email_status, 'queued');
  assert.equal((await send()).notice_created, true);
  assert.equal((await rpc('parent', 'classroom_account_notices', scope)).length, 1);
  assert.deepEqual(await rpc('eventGuardian', 'classroom_account_notices', scope), []);
});

test('attendance is scoped to classrooms and counts a single arrival', async () => {
  await assert.rejects(summary('parent'), { code: '42501' });
  await assert.rejects(summary('volunteer', { ...room, p_station: stations.desk }), { code: '42501' });
  const data = await summary();
  assert.equal(data.room.checked_in, 1);
  assert.equal(data.room.allergies, 1);
  assert.equal(data.room.picked_up, 0);
});

test('blocked adult cannot release with a valid tag, trusted adult releases once', async () => {
  const release = pickup_person_id => staff('checkout_family', { pickup_person_id, credential: receipt.scan_token });
  assert.equal((await release(people.denied)).reason, 'pickup_not_authorized');
  assert.equal((await summary()).checked_in, 1);
  assert.equal((await release(people.trusted)).released_count, 1);
  assert.equal((await release(people.trusted)).released_count, 0);
});

test('daily report retains peak, allergy and first visit totals after pickup', async () => {
  const { report, room } = await summary();
  assert.equal(room.checked_in, 0);
  assert.equal(room.picked_up, 1);
  assert.equal(report.check_ins, 1);
  assert.equal(report.first_time_families, 1);
  const elementary = report.rooms.find(row => row.name === 'Elementary');
  assert.equal(elementary.peak, 1);
  assert.equal(elementary.allergies, 1);
});
