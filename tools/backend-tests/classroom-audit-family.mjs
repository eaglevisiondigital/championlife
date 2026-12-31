import assert from 'node:assert/strict';

export default async function familyWalk({ open, parentPage, selectedStation, stations, sessions, mark, shot, managed, openProfile, household,
  rooms, people, organization, otherHousehold, dbFixture, staff, pdf, printReviewedLabels, roster }) {
  const { db, rpc } = dbFixture;
  const call = (p_action, p_payload = {}) => rpc('parent', 'classroom_checkin_family', { p_organization: organization, p_action, p_payload });
  const button = (page, name) => page.getByRole('button', { name, exact: true });
  const click = (page, name) => button(page, name).click();
  await staff('administrator', 'assign_participant_to_room', {
    household_id: household, participant_id: people.assigned, room_id: rooms.support
  });
  const parent = await open('parent', { signIn: parentPage, geolocation: { latitude: 0, longitude: 0 } });
  await parent.setViewportSize({ width: 390, height: 844 });
  const nearby = parent.locator('#classroom-family-nearby');
  const form = parent.locator('form.classroom-family-checkin');
  const select = person => form.locator('[data-participant-id="' + person + '"] select');
  const receipt = parent.locator('.classroom-family-receipt').first();
  const currentReceipt = async session => (await call('context')).receipts.find(item => item.session_id === session);
  const latest = async () => currentReceipt(sessions.service);
  await mark(1, 'Geolocation prompted on the signed-in family page. Room assignment came first, without lookup. Deselected siblings, toggled Drew back on and checked in two. Not today dismissed the next prompt.', async () => {
    await nearby.waitFor();
    assert.equal(await select(people.assigned).inputValue(), rooms.support);
    assert.equal(await parent.getByRole('searchbox').count(), 0);
    const checks = nearby.getByRole('checkbox');
    for (const check of await checks.all()) {
      assert.ok(await check.isChecked());
      if (!/Sage Migration/.test(await check.locator('..').innerText())) await check.uncheck();
    }
    await nearby.getByRole('checkbox', { name: /Drew Migration/ }).check();
    await shot(parent, '01-nearby');
    await shot(nearby, '01-prompt');
    await click(nearby, 'Check in 2 kids');
    await receipt.waitFor();
    assert.deepEqual((await latest()).participants.map(item => item.name).sort(), ['Drew Migration','Sage Migration']);
    // Simulate the next nearby session in the isolated fixture.
    await db.query('delete from private.classroom_geofence_prompts where organization_id=$1', [organization]);
    await click(parent, 'Refresh');
    await click(nearby, 'Not today');
    assert.equal(await nearby.isVisible(), false);
    await db.query('delete from private.classroom_geofence_prompts where organization_id=$1', [organization]);
    await click(parent, 'Refresh');
    await click(nearby, 'Choose another session or room');
    await nearby.waitFor({ state: 'hidden' });
    await form.waitFor();
  });
  await mark(2, 'Checked the receipt against both children, rooms, allergy and 8-character code. Saved a visit note, refreshed and saw it on the classroom roster. An attempt to reissue the same code was refused.', async () => {
    const current = await latest();
    assert.equal(await receipt.locator('code').innerText(), current.security_code);
    assert.match(current.security_code, /^[A-F0-9]{8}$/);
    assert.match(await receipt.innerText(), /Peanut/);
    assert.match(await receipt.innerText(), /Elementary/);
    assert.match(await receipt.innerText(), /Pre-K/);
    await receipt.getByText('Add a note for the teachers').click();
    const notes = receipt.locator('form').filter({ hasText: 'Sage Migration' });
    await notes.locator('textarea').fill('TEST: Please keep the blue backpack at the desk.');
    await click(notes, 'Save note');
    await notes.getByText('Note saved for this visit.').waitFor();
    await assert.rejects(() => call('teacher_note', { household_id: otherHousehold, attendance_id: current.participants[0].id, note: 'blocked' }), { code: '42501' });
    await click(parent, 'Refresh');
    await receipt.getByText('Add a note for the teachers').click();
    assert.match(await notes.locator('textarea').inputValue(), /blue backpack/);
    await shot(parent, '02-code-and-note');
    await shot(receipt, '02-receipt');
    const room = await open('volunteer', { signIn: selectedStation(stations.classroom, sessions.service) });
    await roster(room, 'Sage Migration').getByText(/blue backpack/).waitFor();
    await shot(roster(room, 'Sage Migration'), '02-note-roster');
    const reserve = await db.query('select first_used_at from private.classroom_used_security_codes where organization_id=$1 and security_code=$2', [organization, current.security_code]);
    assert.equal(reserve.rows.length, 1);
    const reused = await db.query(`insert into private.classroom_receipts(organization_id,session_id,household_id,checkin_contact_id,dropoff_person_id,security_code,print_mode,created_by)
      select organization_id,session_id,household_id,checkin_contact_id,dropoff_person_id,security_code,print_mode,created_by
        from private.classroom_receipts where id=$1 returning id`, [current.id]);
    assert.equal(reused.rows.length, 0);
  });
  await mark(3, 'Captured the parent QR pixels, scanned them with the desk camera control, reviewed the labels and printed a two-page PDF. Both names and the receipt code matched. Nothing printed on the phone.', async () => {
    const current = await latest();
    assert.equal(current.print_mode, 'arrival');
    assert.equal(await parent.evaluate(() => window.kidsPrintCalls), 0);
    const desk = await open('volunteer', { signIn: selectedStation(stations.desk, sessions.service), simulatedCamera: true });
    const frame = await receipt.getByRole('img', { name: 'Check-in security QR code' }).screenshot();
    await shot(parent, '03-arrival');
    await shot(receipt, '03-phone');
    await desk.evaluate(value => { window.classroomPrintedPage = value; }, 'data:image/png;base64,' + frame.toString('base64'));
    const arrival = desk.locator('form').filter({ hasText: 'Arrival security code or QR scan' });
    await click(arrival, 'Scan with camera');
    await desk.getByRole('button', { name: 'Print ticket', exact: true }).waitFor();
    const labels = arrival.locator('..').locator('.classroom-label-summary');
    assert.match(await labels.innerText(), /Elementary/);
    assert.match(await labels.innerText(), /Pre-K/);
    assert.match(await labels.innerText(), /Peanut/);
    await shot(arrival.locator('..'), '03-scanned');
    await printReviewedLabels(desk);
    await pdf(desk, async surface => {
      const labels = surface.locator('.classroom-participant-label');
      assert.equal(await labels.count(), 2);
      for (const child of current.participants) assert.ok((await labels.filter({ hasText: child.name }).innerText()).includes(current.security_code));
    }, { file: '03-arrival.pdf', pageCount: 2 });
    await click(desk, 'Mark labels printed');
    await click(desk, 'Done / Next Family');
    await roster(desk, 'Sage Migration').locator('[data-state=checked_in]').waitFor();
  });
  await mark(4, 'Set immediate printing and pre-checked Sky. Queue review printed one child label. After desk acknowledgement, the phone automatically showed the print time and label-ready status. Show my code enlarged and closed the code.', async () => {
    await rpc('administrator', 'classroom_checkin_tag_policy', { p_organization: organization, p_mode: 'immediate' });
    await form.locator('select[name=session]').selectOption(sessions.immediate);
    await select(people.assigned).selectOption('');
    await select(people.sibling).selectOption(rooms.elementary);
    await click(form, 'Pre-check in');
    await receipt.locator('li').filter({ hasText: 'Sky Migration' }).waitFor();
    const current = await currentReceipt(sessions.immediate);
    assert.equal(current.print_mode, 'immediate');
    assert.notEqual(current.security_code, (await latest()).security_code);
    assert.match(await receipt.innerText(), /queued/);
    const desk = await open('volunteer', { signIn: selectedStation(stations.desk, sessions.immediate) });
    const printer = managed && await managed(desk);
    if (printer) await printer.choose();
    const queued = desk.locator('[data-print-receipt="' + current.id + '"]');
    await click(queued, 'Review labels');
    await printReviewedLabels(desk);
    if (printer) {
      await desk.locator('[data-ack-print]:enabled').waitFor();
      await printer.verify('04-queued.pdf', /Sky Migration/);
      assert.equal((await currentReceipt(sessions.immediate)).printed_at, null);
      await shot(desk.locator('[data-ack-print]').locator('xpath=../..'), '04-before-confirmation');
    } else await pdf(desk, async surface => assert.match(await surface.innerText(), /Sky Migration/), { file: '04-queued.pdf', pageCount: 1 });
    await click(desk, 'Mark labels printed');
    await roster(desk, 'Sky Migration').getByText(/labels waiting/i).first().waitFor();
    await receipt.getByText('Your tags are waiting').waitFor({ timeout: 22000 });
    await click(receipt, 'Show my code');
    assert.equal(await receipt.locator('.is-large code').innerText(), current.security_code);
    await shot(parent, '04-ready');
    await shot(receipt, '04-receipt');
    await click(receipt, 'Close large code');
    assert.equal(await receipt.locator('.is-large').count(), 0);
    await click(parent, 'Refresh');
    await receipt.getByText('Your tags are waiting').waitFor();
  });
  await mark(5, 'Edited and confirmed Sage’s allergies, emergency plan, own treats, name, grade and medical note. Saved all four care colors, tested photo files on both upload and capture controls, checked authorized pickup and room names, and added a child. A different household was refused.', async () => {
    const row = form.locator('[data-participant-id="' + people.child + '"]');
    await click(row, 'Edit');
    const edit = parent.locator('[data-participant-profile-id="' + people.child + '"]');
    await edit.getByLabel('First name').fill('Sage');
    await edit.getByLabel('Last name').fill('Migration');
    await edit.getByLabel('Grade').fill('3');
    await edit.getByLabel('Medical notes').fill('TEST: medical plan in bag');
    await click(edit, 'Save profile');
    await parent.getByText('Sage’s profile was saved.').waitFor();
    await click(row, 'Confirm');
    await parent.getByText('Sage’s allergy information was confirmed.').waitFor();
    await parent.locator('#classroom-family-hub').click();
    const member = name => parent.locator('.family-member').filter({ has: parent.getByRole('heading', { name }) });
    const sage = member('Sage Migration');
    await sage.getByText('Edit allergy information').click();
    assert.match(await sage.innerText(), /Avery Migration, Riley Trusted/);
    assert.doesNotMatch(await sage.innerText(), /Sam Denied/);
    assert.match(await member('Rowan Synthetic').innerText(), /Synthetic Support Class/);
    await sage.getByLabel('Allergies, one per line').fill('Peanut\nKiwi');
    await sage.getByLabel('Emergency note').fill('TEST: kit in bag');
    await sage.getByLabel('Brings their own treats from home').uncheck();
    await sage.getByLabel('I confirm the allergy information is current').check();
    await click(sage, 'Save allergy information');
    await parent.getByText('Sage’s allergy information was saved.').waitFor();
    assert.match(await sage.innerText(), /Peanut, Kiwi/);
    const photo = { name: 'synthetic.png', mimeType: 'image/png', buffer: await parent.locator('h1').screenshot() };
    for (const [name, control] of [['Sage Migration','Upload photo'], ['Avery Migration','Take photo']]) {
      const card = member(name);
      await openProfile(card.getByText('Photo and care · ' + name));
      await card.getByLabel(control).setInputFiles(photo);
      await card.getByText('Photo saved.').waitFor();
      await card.getByRole('img').waitFor();
    }
    for (const color of ['RED','YELLOW','GREEN','BLUE']) await sage.getByLabel(new RegExp('^' + color)).check();
    await click(sage, 'Save care colors');
    await sage.getByText('Care colors saved.').waitFor();
    await shot(parent, '05-hub');
    await shot(sage, '05-profile');
    await parent.getByText('Add a child', { exact: true }).click();
    const add = parent.locator('form').filter({ hasText: 'Save child' });
    await add.getByLabel('First name').fill('River');
    await add.getByLabel('Last name').fill('Migration');
    await add.getByLabel('Date of birth').fill('2020-07-01');
    await add.getByLabel('Grade').fill('1');
    await click(add, 'Save child');
    await member('River Migration').waitFor();
    await assert.rejects(() => call('add_child', { household_id: otherHousehold, first_name: 'TEST', last_name: 'Blocked', birth_date: '2020-06-01' }), { code: '42501' });
    await shot(parent, '05-child-added');
    await shot(member('River Migration'), '05-river');
    await parent.getByRole('link', { name: 'Family calendar' }).click();
    const month = parent.locator('#family-month-name');
    await month.waitFor();
    const initial = await month.innerText();
    await click(parent, 'Next month');
    assert.notEqual(await month.innerText(), initial);
    await click(parent, 'Previous month');
    assert.equal(await month.innerText(), initial);
    await click(parent, 'This month');
    await parent.getByRole('link', { name: 'Dream Team', exact: true }).click();
    await parent.getByRole('heading', { name: 'Dream Team calendar' }).waitFor();
    await parent.getByRole('link', { name: 'Household', exact: true }).click();
    await member('River Migration').waitFor();
    await parent.locator('#family-classroom-checkin').click();
    await form.getByText('River Migration', { exact: false }).first().waitFor();
    const data = (await call('context')).households[0].participants.find(child => child.id === people.child);
    assert.deepEqual(data.allergies, ['Peanut','Kiwi']);
    assert.equal(data.own_treats, false);
    assert.equal(data.emergency_note, 'TEST: kit in bag');
    assert.equal(data.medical_notes, 'TEST: medical plan in bag');
    await click(parent, 'Sign out');
    await parent.locator('#classroom-family-sign-in').waitFor();
  });
}
