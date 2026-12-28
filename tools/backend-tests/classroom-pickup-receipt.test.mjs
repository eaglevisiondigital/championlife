import assert from 'node:assert/strict';
import {
  createClassroomPreviewFixture, household, organization, people, rooms, sessions, stations, users,
} from './classroom-checkin-preview.fixture.mjs';

const { db, rpc, close } = await createClassroomPreviewFixture();
const desk = { station_id: stations.desk, session_id: sessions.service };
const staff = (action, payload) => rpc('volunteer', 'classroom_checkin_staff', {
  p_organization: organization, p_action: action, p_payload: { ...desk, ...payload },
});
const review = (credential, station = desk, who = 'volunteer') => rpc(who, 'classroom_walkthrough', {
  p_action: 'pickup_review', p: { organization_id: organization, ...station, credential },
});
const elementary = participant_id => ({ participant_id, room_id: rooms.elementary });
const lookup = (result, id) => result.people.find(person => person.id === id);

try {
  // The trusted drop-off and the guardian on the child's label can be different.
  const tag = await staff('check_in', {
    household_id: household, checkin_contact_id: people.trusted, participants: [elementary(people.child)],
  });
  const scanned = await review(tag.scan_token);
  assert.deepEqual(await review(' ' + tag.security_code.toLowerCase() + ' '), scanned);
  assert.equal(scanned.receipt_id, tag.id);
  assert.equal(scanned.state, 'checked_in');
  assert.deepEqual(scanned.people.filter(person => person.participant).map(person => person.id), [people.child]);
  assert.equal(lookup(scanned, people.child).room_name, 'Elementary');
  assert.equal(lookup(scanned, people.child).status, 'checked_in');
  assert.equal(lookup(scanned, people.child).is_child, true);
  assert.equal(lookup(scanned, people.parent).name, tag.checkin_contact_name);
  assert.equal(lookup(scanned, people.parent).guardian, true);
  assert.equal(lookup(scanned, people.parent).dropoff, false);
  assert.equal(lookup(scanned, people.trusted).dropoff, true);
  assert.equal(lookup(scanned, people.trusted).authorized, true);
  assert.equal(lookup(scanned, people.denied).authorized, false);
  assert.equal(lookup(scanned, people.sibling).is_child, true);
  assert.equal(lookup(scanned, people.sibling).participant, false);
  assert.equal(lookup(scanned, people.sibling).authorized, false);
  assert.equal(lookup(scanned, people.eventGuardian), undefined);

  await assert.rejects(review(tag.scan_token, { ...desk, session_id: sessions.arrival }), { code: '22023' });
  await assert.rejects(review(tag.scan_token, { ...desk, station_id: stations.classroom }), { code: '42501' });
  await assert.rejects(review(tag.scan_token, desk, 'foreignAdmin'), { code: '42501' });
  await assert.rejects(review(tag.scan_token, desk, 'parent'), { code: '42501' });
  await assert.rejects(review('not a tag'), { code: '22023' });

  const release = pickup_person_id => staff('checkout_family', { credential: tag.scan_token, pickup_person_id });
  assert.equal((await release(people.denied)).reason, 'pickup_not_authorized');
  assert.equal((await review(tag.scan_token)).state, 'checked_in');
  assert.equal((await release(people.parent)).released_count, 1);
  assert.equal((await review(tag.security_code)).state, 'already_checked_out');
  assert.equal((await release(people.parent)).released_count, 0);

  // An edit keeps the sibling's profile visible but excludes their room and contacts.
  const arrival = { ...desk, session_id: sessions.arrival };
  const app = await rpc('parent', 'classroom_checkin_family', {
    p_organization: organization, p_action: 'precheck', p_payload: {
      session_id: arrival.session_id, household_id: household,
      participants: [elementary(people.child), { participant_id: people.young, room_id: rooms.preK }],
    },
  });
  const pass = { ...arrival, receipt_id: app.id, credential: app.scan_token };
  const pending = await review(pass.credential, arrival);
  assert.equal(pending.state, 'manual_required');
  assert.equal(lookup(pending, people.trusted).authorized, false);
  const entry = await staff('arrival_lookup', pass);
  const keep = entry.participants.find(person => person.participant_id === people.young);
  await rpc('volunteer', 'classroom_edit_unprinted_arrival', {
    p_org: organization, p_station: stations.desk, p_session: arrival.session_id,
    p_receipt: app.id, p_credential: pass.credential, p_keep: [keep.id],
  });
  await staff('print_ack', pass);
  await staff('arrival_complete', pass);
  await db.query(`insert into private.classroom_pickup_people
    (organization_id,participant_id,person_id,status,updated_by) values ($1,$2,$3,'not_authorized',$4)`,
    [organization, people.child, people.parent, users.administrator.id]);
  const edited = await review(pass.credential, arrival);
  assert.equal(edited.state, 'checked_in');
  assert.equal(lookup(edited, people.young).room_name, 'Pre-K');
  assert.equal(lookup(edited, people.child).participant, false);
  assert.equal(lookup(edited, people.child).room_name, null);
  assert.equal(lookup(edited, people.parent).authorized, true);
  assert.equal(lookup(edited, people.trusted), undefined);
  assert.equal(lookup(edited, people.denied), undefined);
  const released = await staff('checkout_family', { ...pass, pickup_person_id: people.parent });
  assert.deepEqual(released.participants.map(person => person.participant_id), [people.young]);
  console.log('PASS: pickup review and checkout agree on guardian, rooms, authorization, edits and repeat scans.');
} finally {
  await close();
}
