import assert from 'node:assert/strict';

export default async function stationWalk({
  open, staffPage, stationSearchLabel, staff, dbFixture, mark, shot, managed, organization, household, people,
  users, campuses, stations, sessions, rooms, continueHousehold, confirmCheckIn, pdf, parentOrder
}) {
  const late = await staff('administrator', 'save_session', {
    campus_id: campuses.main, name: 'Later service', starts_at: new Date(Date.now() + 7200000).toISOString(),
    ends_at: new Date(Date.now() + 10800000).toISOString(), opens_minutes_before: 30
  });
  const page = await open('volunteer', { signIn: staffPage });
  const printer = managed && await managed(page);
  const label = (name, root = page) => root.getByLabel(name, { exact: true });
  const btn = (name, root = page) => root.getByRole('button', { name, exact: true });
  const station = label('Station'), session = label('Session');
  const query = label(stationSearchLabel);
  const card = page.locator('article[data-household-id="' + household + '"]');
  const find = async term => {
    await query.fill(term);
    await Promise.all([
      page.waitForResponse(r => r.url().endsWith('classroom_checkin_staff') && r.request().postDataJSON().p_action === 'search'),
      btn('Search').click()
    ]);
    await page.locator('[aria-label="Family search results"]:not([aria-busy])').waitFor({ state: 'attached' });
  };
  const larger = async (large, small) => {
    const a = await large.boundingBox(), b = await small.boundingBox();
    assert(a.width > b.width && a.height > b.height, 'Primary action should be larger than reprint');
  };
  await mark('06', 'The signed-in volunteer chose Welcome Desk. The later service was locked with its opening time. Start check-in focused family search. Reload kept the service and switching campuses cleared it.', async () => {
    await station.waitFor();
    assert(await session.isDisabled(), 'initially locked');
    await station.selectOption(stations.desk);
    const future = session.locator('option[value="' + late.id + '"]');
    assert(await future.evaluate(el => el.disabled), 'later service must be locked');
    assert.match(await future.textContent(), /Opens/);
    await session.selectOption(sessions.service);
    await btn('Start check-in').click();
    assert(await query.evaluate(node => node === document.activeElement), 'focus');
    await page.reload();
    await query.waitFor();
    assert.equal(await session.inputValue(), sessions.service);
    await station.selectOption(stations.second);
    assert.equal(await session.inputValue(), '');
    await station.selectOption(stations.desk);
    await session.selectOption(sessions.service);
    if (printer) await printer.choose();
    await shot(page.locator('.classroom-daily'), '06-service');
    if (printer) await printer.cycle();
  });
  await mark('07', 'Last name, email, three and seven phone digits each found the household as typed. A miss left New Family available. The Search button also accepted a formatted phone number.', async () => {
    for (const [mode, text] of [['Last name', 'Migr'], ['Email', users.parent.email.toUpperCase()], ['Phone', '202'], ['Phone', '5550101']]) {
      await btn(mode).click();
      await query.fill(text);
      await card.waitFor();
      assert.match(await card.innerText(), /Sage Migration/);
      assert(!(await card.innerText()).toLowerCase().includes(users.parent.email));
    }
    await find('MissingFamily');
    await page.getByText('No matching households.').waitFor();
    assert(await btn('New Family').isVisible());
    await find('(202) 555-0101');
    await card.waitFor();
    await shot(label('Find a household'), '07-phone');
  });
  const select = name => card.getByRole('checkbox', { name, exact: true });
  const today = label('Classrooms today', card);
  await mark('08', 'The family card showed the child, room and allergy. Tapping Riley selected trusted drop-off. Continue was larger than Reprint Tags. Back kept the choice. Reprint without a receipt showed a stop.', async () => {
    assert.match(await card.innerText(), /Sage Migration · Age 8 · Elementary · Allergies: Peanut/);
    await larger(btn('Continue', card), btn('Reprint Tags', card));
    await btn('Reprint Tags', card).click();
    await card.getByText('This household has no labels for the selected session.').waitFor();
    const riley = card.getByRole('button', { name: /Riley Trusted/ });
    await riley.click();
    assert.equal(await riley.getAttribute('aria-pressed'), 'true');
    await continueHousehold(card);
    assert.equal(await label('Check-in contact', card).inputValue(), people.trusted);
    await btn('Back', card).click();
    assert.equal(await riley.getAttribute('aria-pressed'), 'true');
    await shot(card, '08-guardian');
  });
  await mark('09', 'Sage and Drew showed Elementary and Pre-K only. Removing Drew removed Pre-K. The room picker blocked an ineligible room. Back and Continue kept the chosen kids. The review named both children and rooms.', async () => {
    await continueHousehold(card);
    await select('Sage Migration').check();
    assert.match(await card.innerText(), /Birthday /);
    assert.deepEqual(await today.locator('.classroom-room-chip').allTextContents(), ['Elementary']);
    assert(await label('Room for Sage Migration', card).locator('option[value="' + rooms.preK + '"]').evaluate(el => el.disabled));
    await select('Drew Migration').check();
    await label('Room for Drew Migration', card).selectOption(rooms.preK);
    assert.deepEqual(await today.locator('.classroom-room-chip').allTextContents(), ['Elementary', 'Pre-K']);
    assert.equal(await label('Check-in contact', card).inputValue(), people.parent);
    await select('Drew Migration').uncheck();
    assert.deepEqual(await today.locator('.classroom-room-chip').allTextContents(), ['Elementary']);
    await select('Drew Migration').check();
    await btn('Back', card).click();
    await continueHousehold(card);
    assert(await select('Sage Migration').isChecked());
    await shot(card, '09-rooms');
    await btn('Check in selected participants', card).click();
    const review = page.getByRole('heading', { name: 'Review labels' }).locator('..');
    assert.match(await review.innerText(), /Drew Migration[\s\S]*Pre-K/);
    assert.match(await review.innerText(), /Sage Migration[\s\S]*Elementary/);
    await btn('Edit', review).click();
    assert(await review.isHidden());
  });
  await mark('10', 'New Family allowed cancel, contact-only mode, adding and removing a participant, and back navigation. The volunteer saved guardian, age, grade, room, allergy and emergency details. All three searches found the saved family.', async () => {
    await btn('New Family').click();
    const creation = page.locator('#classroom-new-family');
    const field = title => label(title, creation);
    await field('Household name').fill('Discard these edits');
    await btn('Cancel', creation).click();
    await btn('New Family').click();
    assert.equal(await field('Household name').inputValue(), '');
    await field('Only add the primary contact').check();
    assert(await field('Classroom').isHidden());
    await field('Only add the primary contact').uncheck();
    for (const [name, value] of Object.entries({
      'Household name': 'Synthetic Finch', 'Primary contact first name': 'Robin', 'Primary contact last name': 'Finch',
      'Primary contact phone': '+12025550180', 'Primary contact email': 'desk-finch@example.test',
      'Primary contact date of birth': '1991-04-05'
    })) await field(name).fill(value);
    await btn('Next: Participants').click();
    await btn('Back to parent').click();
    await btn('Add another participant').click();
    await btn('Remove this participant').click();
    await field('Participant first name').fill('River');
    await field('Participant last name').fill('Finch');
    await field('Household relationship').selectOption('child');
    await field('Date of birth').fill(new Date(Date.now() - 8 * 365.25 * 86400000).toISOString().slice(0, 10));
    await field('Grade').fill('3');
    await field('Classroom').selectOption(rooms.elementary);
    await field('Confirmed no known allergies').check();
    await field('Allergies, one per line').fill('Peanut');
    assert(!await field('Confirmed no known allergies').isChecked());
    await field('Medical notes').fill('Synthetic reminder');
    await field('Emergency note').fill('Blue bag');
    await field('Own treats from home').check();
    await btn('Review care').click();
    assert.match(await field('Care review').innerText(), /River Finch · Elementary · Peanut · Synthetic reminder · Blue bag · Own treats/);
    await btn('Edit care for River Finch').click();
    await btn('Back to participants').click();
    // Fit the full form above the pinned navigation for this evidence capture.
    const view = page.viewportSize();
    await page.setViewportSize({ ...view, height: 2600 });
    try {
      await creation.evaluate(el => el.scrollIntoView({ block: 'center' }));
      await shot(creation, '10-new-family');
    } finally {
      await page.setViewportSize(view);
    }
    await btn('Save household').click();
    const row = page.locator('article[data-household-id]').filter({ hasText: 'River Finch' });
    await row.getByText('New family today', { exact: true }).waitFor();
    await continueHousehold(row);
    assert.equal(await label('Room for River Finch', row).inputValue(), rooms.elementary);
    assert.match(await row.innerText(), /Peanut/);
    for (const term of ['Finch', 'desk-finch@example.test', '5550180']) {
      await find(term);
      await row.waitFor();
    }
  });
  await mark('11', 'Edit removed Drew before printing. Only Sage was checked in and printed. Reprint on both screens kept one label and one attendance record. Done cleared the search. An app pre-check showed its time and stopped reprint until arrival review.', async () => {
    await find('Migration');
    await continueHousehold(card);
    await select('Sage Migration').check();
    await select('Drew Migration').check();
    await btn('Check in selected participants', card).click();
    await shot(page.getByRole('heading', { name: 'Review labels' }).locator('..'), '11-review');
    await btn('Edit').click();
    await select('Drew Migration').uncheck();
    await btn('Check in selected participants', card).click();
    await confirmCheckIn(page);
    const oneLabel = async surface => {
      assert.equal(await surface.locator('.classroom-participant-label').count(), 1);
      assert.match(await surface.innerText(), /Sage Migration/);
      assert.doesNotMatch(await surface.innerText(), /Drew Migration/);
    };
    await pdf(page, oneLabel, { file: '11-edited.pdf' });
    const receipt = page.getByRole('heading', { name: 'Check-in labels', exact: true }).locator('..');
    await larger(btn('Done / Next Family', receipt), btn('Reprint tags', receipt));
    assert.match(await receipt.innerText(), /1 label · Security tag on phone · Code [A-F0-9]{8}/);
    await shot(receipt, '11-reprint');
    await btn('Reprint tags', receipt).click();
    await pdf(page, oneLabel);
    await btn('Done / Next Family', receipt).click();
    assert.equal(await query.inputValue(), '');
    assert.equal(await card.count(), 0);
    await find('Migration');
    await btn('Reprint Tags', card).click();
    await pdf(page, oneLabel);
    const known = await dbFixture.db.query('select participant_id from private.classroom_attendance where session_id=$1', [sessions.service]);
    assert.deepEqual(known.rows, [{ participant_id: people.child }]);
    await dbFixture.rpc('parent', 'classroom_checkin_family', { p_organization: organization, p_action: 'precheck',
      p_payload: parentOrder(sessions.arrival, [people.young], rooms.preK, 'arrival') });
    await session.selectOption(sessions.arrival);
    await find('Migration');
    assert.match(await card.innerText(), /Pre-checked in/);
    await btn('Reprint Tags', card).click();
    await card.getByText('Review the arrival tag before printing these labels.').waitFor();
    await shot(card, '08-prechecked');
  });
  await page.close();
}
