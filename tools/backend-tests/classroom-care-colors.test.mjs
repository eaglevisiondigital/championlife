import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { JSDOM } from 'jsdom';
import {
  createClassroomPreviewFixture, organization, otherOrganization, household, people, rooms, sessions, stations, users,
} from './classroom-checkin-preview.fixture.mjs';

const meanings = { red: 'Severe Allergy', yellow: 'Prefer Not', green: 'Snack Preference', blue: 'Medical' };

test('Profile controls and child labels agree, and the optional phone tag copy stays anonymous', async () => {
  const { window } = new JSDOM('', { runScripts: 'outside-only' });
  try {
    for (const source of ['vendor/qrcode-generator', 'classroom-checkin-qr', 'classroom-checkin-print', 'classroom-checkin-profile']) {
      window.eval(await readFile(new URL('../../assets/js/' + source + '.js', import.meta.url), 'utf8'));
    }
    const printer = window.ClassroomCheckinPrint;
    const editor = window.ClassroomCheckinProfile;
    assert.deepEqual({ ...editor.careColors }, meanings);
    assert.deepEqual({ ...printer.careMeaning }, meanings);
    const controls = editor.careEditor('Test Child', async () => ({}), true);
    assert.equal(controls.querySelectorAll('input[type=file]').length, 2);
    assert.equal(controls.querySelectorAll('input[capture=environment]').length, 1);
    const receipt = {
      created_at: '2026-12-23T12:00:00Z', scan_token: 'TEST-ONLY-CODE', security_code: '41CAFEB0', checkin_contact_name: 'Test Parent',
      participants: [{ name: 'Test Child', room_name: 'Elementary', colors: Object.keys(meanings) }],
    };
    assert.equal(printer.labels(receipt, 'champion-life').querySelector('.classroom-family-label'), null);
    const labels = printer.labels(receipt, 'champion-life', true);
    const markers = [...labels.querySelectorAll('.classroom-participant-label svg')];
    assert.deepEqual(markers.map(marker => marker.textContent), ['RED', 'YELLOW', 'GREEN', 'BLUE']);
    assert.equal(new Set(markers.map(marker => marker.querySelector('circle').getAttribute('fill'))).size, 4);
    for (const marker of markers) assert.equal(marker.querySelector('text').getAttribute('fill'), '#fff');
    const tag = labels.querySelector('.classroom-family-label');
    assert.deepEqual([...tag.children].map(element => element.tagName), ['IMG', 'P', 'svg']);
    assert.equal(tag.textContent, new Intl.DateTimeFormat('en-US',
      { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' }).format(new Date(receipt.created_at)));
    assert.equal(tag.querySelector('.classroom-print-barcode').getAttribute('viewBox'), '0 0 143 32');
    assert.equal(window.ClassroomCheckinQr.barcode('abc'), null);
    const tablet = printer.labels({ ...receipt, security_code: undefined }, 'champion-life', true);
    assert.match(tablet.querySelector('.classroom-family-label .classroom-print-qr').src, /^data:image\/gif;base64,/);
    const children = Object.keys(meanings).map(color => ({
      name: 'Sample ' + color, is_child: true, room_id: 'one', room_name: 'Elementary',
      status: 'checked_in', colors: [color], allergies: ['Peanuts'], medical_notes: 'Medical note',
      teacher_note: 'Private service note', security_code: receipt.security_code, scan_token: receipt.scan_token,
    }));
    for (const [color, meaning] of Object.entries(meanings)) {
      const pages = printer.allergyRoster('Service', children, color);
      assert.equal(pages.querySelector('h1').textContent, color === 'red' ? 'Allergy Master List' : meaning + ' Master List');
      assert.deepEqual([...pages.querySelectorAll('tbody tr')].map(row => row.cells[0].lastChild.textContent),
        ['Sample ' + color, 'Sample ' + color]);
      assert.equal(pages.textContent.includes('Medical note'), color === 'blue');
      assert.doesNotMatch(pages.outerHTML, /Private service note|41CAFEB0|TEST-ONLY-CODE/);
    }
    const roster = printer.roster('Service', children, () => 'Checked In',
      { one: { teacher: 'Teacher One', helper: 'Helper Two', check_in: 'Staff Three' } });
    assert.match(roster.textContent, /Teacher One.*Helper Two.*Staff Three/);
    assert.doesNotMatch(roster.outerHTML, /Private service note|41CAFEB0|TEST-ONLY-CODE/);
    assert.deepEqual([...roster.querySelectorAll('.classroom-print-dot')].map(dot => dot.textContent),
      ['RED', 'YELLOW', 'GREEN', 'BLUE']);
  } finally { window.close(); }
});

test('Photos preserve both care markers, with household, station, teacher and pickup access checked separately', async t => {
  const fixture = await createClassroomPreviewFixture();
  t.after(() => fixture.close());
  const { rpc, db } = fixture;
  const denied = { code: '42501' };
  const walk = (who, p_action, payload) => rpc(who, 'classroom_walkthrough', { p_action, p: { organization_id: organization, ...payload } });
  const desk = { station_id: stations.desk, session_id: sessions.service };
  const photo = '/9j/2Q=='; // Small synthetic JPEG marker for the byte-storage test.
  const save = async who => {
    for (const person_id of [people.child, people.parent]) {
      const person = { household_id: household, person_id };
      await walk(who, 'photo', { ...person, photo });
      assert.equal((await walk(who, 'profile', person)).photo, photo);
    }
  };
  await assert.rejects(save('ordinary'), denied);
  await assert.rejects(save('foreignAdmin'), denied);
  await save('parent');
  await save('volunteer');
  await assert.rejects(walk('volunteer', 'settings', { print_enabled: true }), denied);
  assert.equal((await walk('administrator', 'settings', { print_enabled: true })).print_enabled, true);
  assert.equal((await walk('foreignAdmin', 'settings', { organization_id: otherOrganization })).print_enabled, false);
  for (const role of ['anon', 'authenticated', 'service_role']) {
    const result = await db.query("select has_function_privilege($1,'private.classroom_care_colors(text[],text[],text)','execute') as granted", [role]);
    assert.equal(result.rows[0].granted, false);
  }
  const family = await rpc('parent', 'classroom_checkin_family', {
    p_action: 'precheck', p_organization: organization, p_payload: {
      household_id: household, session_id: sessions.service, participants: [
        { participant_id: people.child, room_id: rooms.elementary },
        { participant_id: people.young, room_id: rooms.preK },
      ],
    },
  });
  await t.test('Security codes issued just under 12 months ago stay reserved even without a receipt', async () => {
    const reserved = family.security_code === 'F00DC0DE' ? 'F00DC0DF' : 'F00DC0DE';
    await db.query(`insert into private.classroom_used_security_codes values ($1,$2,now()-interval '12 months'+interval '1 day')`,
      [organization, reserved]);
    const duplicate = await db.query(`insert into private.classroom_receipts
      (organization_id,session_id,household_id,checkin_contact_id,dropoff_person_id,security_code,print_mode)
      select organization_id,session_id,household_id,checkin_contact_id,dropoff_person_id,$2,print_mode
      from private.classroom_receipts where id=$1 returning id`, [family.id, reserved]);
    assert.equal(duplicate.rows.length, 0);
    await assert.rejects(db.query('update private.classroom_receipts set security_code=$2 where id=$1', [family.id, reserved]),
      { code: '23505', message: /already issued/ });
  });
  const issued = await rpc('volunteer', 'classroom_kiosk_pair', {
    p_organization: organization, p_station: stations.desk, p_session: sessions.service,
  });
  const kiosk = (p_action, p_key, p_credential = null, p_labels_collected = false) =>
    rpc(null, 'classroom_kiosk', { p_action, p_key, p_credential, p_labels_collected }, 'anon');
  const { token } = await kiosk('pair', issued.code);
  await rpc('volunteer', 'classroom_checkin_staff', {
    p_organization: organization, p_action: 'print_ack',
    p_payload: { ...desk, receipt_id: family.id, credential: family.security_code, staff_confirmed: true },
  });
  const receipt = await kiosk('lookup', token, family.scan_token);
  assert.equal(receipt.print_enabled, true);
  assert.deepEqual(receipt.participants.find(person => person.room_name === 'Elementary').colors, ['red', 'blue']);
  assert.equal((await kiosk('complete', token, family.scan_token, true)).checked_in, true);
  const roster = async () => (await walk('administrator', 'roster_colors', desk)).find(person => person.participant_id === people.child);
  assert.deepEqual((await roster()).colors, ['red', 'blue']);
  await assert.rejects(walk('parent', 'roster_colors', desk), denied);
  for (const credential of [family.security_code, family.scan_token]) {
    const review = await walk('volunteer', 'pickup_review', { ...desk, credential });
    assert.equal(review.people.find(person => person.id === people.denied).authorized, false);
    for (const id of [people.parent, people.child]) assert.equal(review.people.find(person => person.id === id).photo, photo);
  }

  // Test a teacher without a station grant. The younger sibling is in another room.
  await db.query('update private.classroom_staff_grants set revoked_at=now() where user_id=$1', [users.volunteer.id]);
  await assert.rejects(save('volunteer'), denied);
  await db.query("insert into private.classroom_teacher_assignments values($1,$2,$3,'teacher')",
    [organization, rooms.elementary, people.volunteer]);
  const { rows } = await db.query('select private.classroom_campus_local_date(organization_id,campus_id,starts_at)::text as day from private.classroom_sessions where id=$1',
    [sessions.service]);
  const teacher = (room_id = rooms.elementary) => walk('volunteer', 'teacher_profiles', { room_id, service_date: rows[0].day });
  await assert.rejects(teacher(rooms.preK), denied);
  const assigned = await teacher();
  assert.equal(assigned.find(person => person.id === people.parent).colors, null);
  assert.equal(assigned.some(person => person.id === people.young), false);
  assert.deepEqual(assigned.find(person => person.id === people.child).colors, ['red', 'blue']);
  await save('volunteer');
  await walk('volunteer', 'colors', { household_id: household, person_id: people.child, colors: Object.keys(meanings) });
  await save('parent');
  assert.deepEqual((await roster()).colors.sort(), Object.keys(meanings).sort());
  assert.deepEqual((await teacher()).find(person => person.id === people.child).colors.sort(), Object.keys(meanings).sort());
  await t.test('A blocked pickup does not release anyone and verified checkout removes teacher access', async () => {
    const pickup = pickup_person_id => rpc('administrator', 'classroom_checkin_staff', {
      p_organization: organization, p_action: 'checkout_family',
      p_payload: { ...desk, credential: family.scan_token, pickup_person_id },
    });
    const blocked = await pickup(people.denied);
    assert.equal(blocked.reason, 'pickup_not_authorized');
    assert.equal(blocked.released_count, 0);
    assert.equal((await pickup(people.parent)).released_count, 2);
    assert.deepEqual(await teacher(), []);
    await assert.rejects(save('volunteer'), denied);
  });
});

test('Service notes follow one attendance, stay off shared copies and disappear at checkout', async t => {
  const fixture = await createClassroomPreviewFixture();
  t.after(() => fixture.close());
  const { db, rpc } = fixture;
  const denied = { code: '42501' };
  const service = sessions.service;
  const family = (p_action, p_payload = {}, who = 'parent', org = organization) =>
    rpc(who, 'classroom_checkin_family', { p_action, p_payload, p_organization: org });
  const station = (p_action, station_id, extra = {}, who = 'volunteer') => rpc(who, 'classroom_checkin_staff', {
    p_organization: organization, p_action, p_payload: { station_id, session_id: service, ...extra },
  });
  const checkIn = session_id => family('precheck', {
    household_id: household, session_id, participants: [{ participant_id: people.child, room_id: rooms.elementary }],
  });
  const receipt = await checkIn(service);
  const ref = { session_id: service, attendance_id: receipt.participants[0].id };
  const note = 'Please send the water bottle home today.';
  const update = (fields = {}, who, org) => family('teacher_note', { ...ref, ...fields }, who, org);
  const { rows: [{ day }] } = await db.query(
    'select private.classroom_campus_local_date(organization_id,campus_id,starts_at)::text as day from private.classroom_sessions where id=$1',
    [service]);
  const teacher = (who, room_id = rooms.elementary) => rpc(who, 'classroom_teacher_resources', {
    p_action: 'roster', p_payload: { organization_id: organization, room_id, service_date: day },
  });
  const checkPrivate = data => {
    const body = JSON.stringify(data);
    for (const value of [note, 'teacher_note', receipt.security_code, receipt.scan_token]) assert(!body.includes(value));
  };
  for (const who of ['administrator', 'ordinary', 'volunteer', 'foreignAdmin']) {
    await assert.rejects(update({ note }, who), denied);
    await assert.rejects(update({}, who), denied);
  }
  await assert.rejects(update({ note }, 'parent', otherOrganization), denied);
  await assert.rejects(update({ note, session_id: sessions.arrival }), denied);
  for (const value of ['x'.repeat(501), [], null, receipt.scan_token, 'Pickup ' + receipt.security_code.toLowerCase()]) {
    await assert.rejects(update({ note: value }), { code: '22023' });
  }
  assert.deepEqual(await update(), { note: null });
  assert.deepEqual(await update({ note: '  First note  ' }), { note: 'First note' });
  assert.deepEqual(await update({ note: '' }), { note: null });
  assert.deepEqual(await update({ note }), { note });
  assert.deepEqual(await update(), { note });
  assert(!JSON.stringify(await family('context')).includes(note));
  await db.query("insert into private.classroom_teacher_assignments values ($1,$2,$3,'teacher'),($1,$2,$4,'main_helper')",
    [organization, rooms.elementary, people.volunteer, people.uncleared]);
  checkPrivate(await teacher('volunteer'));
  checkPrivate(await station('roster', stations.classroom));

  const arrival = { credential: receipt.scan_token, receipt_id: receipt.id, staff_confirmed: true };
  await station('print_ack', stations.desk, arrival);
  await station('arrival_complete', stations.desk, arrival);
  await assert.rejects(teacher('volunteer', rooms.preK), denied);
  assert.equal((await teacher('volunteer'))[0].teacher_note, note);
  assert.equal((await station('roster', stations.classroom))[0].teacher_note, note);
  checkPrivate(await teacher('uncleared'));
  checkPrivate(await teacher('administrator'));
  checkPrivate(await station('roster', stations.classroom, {}, 'administrator'));
  checkPrivate(await station('roster', stations.desk));
  checkPrivate(await station('classroom_roster', stations.classroom));
  checkPrivate(await station('allergy_roster', stations.classroom));
  checkPrivate(await rpc('volunteer', 'classroom_attendance_summary', {
    p_organization: organization, p_station: stations.classroom, p_session: service,
  }));
  const { rows } = await db.query('select medical_notes from private.classroom_participant_profiles where person_id=$1', [people.child]);
  assert.equal(rows[0].medical_notes, 'Synthetic medical note');
  await station('checkout', stations.classroom, { ...ref, pickup_person_id: people.parent, credential: receipt.security_code });
  checkPrivate(await teacher('volunteer'));
  checkPrivate(await station('roster', stations.classroom));
  await assert.rejects(update(), denied);
  await assert.rejects(update({ note }), denied);
  assert.equal((await db.query('select teacher_note from private.classroom_attendance where id=$1', [ref.attendance_id])).rows[0].teacher_note, null);
  const next = await checkIn(sessions.arrival);
  assert.deepEqual(await update({ session_id: sessions.arrival, attendance_id: next.participants[0].id }), { note: null });
});
