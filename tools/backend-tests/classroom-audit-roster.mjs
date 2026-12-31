import assert from 'node:assert/strict';

export default async function ({ open, managed, parentPage, selectedStation, staff, roster, dbFixture, at, order, mark, pdf, shot, openProfile, organization, household, otherHousehold, people, stations, sessions, rooms, stationSearchLabel, confirmCheckIn, continueHousehold }) {
  const { db, rpc } = dbFixture;
  const session = sessions.service;
  const desk = at(stations.desk, session);
  const button = (target, name) => target.getByRole('button', { name, exact: true });
  const press = (target, name) => button(target, name).click();
  await db.query("update private.classroom_rooms set capacity=4 where organization_id=$1 and id=$2", [organization, rooms.elementary]);
  await db.query("insert into private.classroom_teacher_assignments values($1,$2,$3,'teacher'), ($1,$2,$4,'main_helper')",
    [organization, rooms.elementary, people.administrator, people.volunteer]);
  await rpc('parent', 'classroom_walkthrough', { p_action: 'colors', p: {
    organization_id: organization, household_id: household, person_id: people.sibling, colors: ['yellow', 'green'],
  } });
  await rpc('parent', 'classroom_walkthrough', { p_action: 'colors', p: {
    organization_id: organization, household_id: household, person_id: people.child, colors: ['green'],
  } });
  const receipt = await staff('volunteer', 'check_in', {
    ...desk, household_id: household, checkin_contact_id: people.parent, participants: order([people.child, people.sibling], rooms.elementary),
  });
  const marked = receipt.participants.find(child => child.participant_id === people.child);
  assert.deepEqual(marked.colors.slice().sort(), ['blue', 'green', 'red']);
  await staff('volunteer', 'check_in', {
    ...desk, household_id: otherHousehold, checkin_contact_id: people.eventGuardian, participants: order([people.allergyC], rooms.preK),
  });
  await rpc('parent', 'classroom_checkin_family', { p_organization: organization, p_action: 'precheck',
    p_payload: { household_id: household, session_id: session, participants: order([people.allergyA], rooms.elementary) } });
  const room = await open('volunteer', { signIn: selectedStation(stations.classroom, session) });
  const board = room.locator('#attendance-board');
  const roll = room.locator('#classroom-roster');
  const child = roster(room, 'Sage Migration');
  await child.locator('[data-state=checked_in]').waitFor();
  await press(room, 'Refresh roster');
  await room.getByRole('link', { name: 'Attendance board' }).click();
  await board.getByText('3 kids checked in').waitFor();
  await room.getByRole('link', { name: 'Classroom roster' }).click();
  const deskPage = await open('volunteer', { signIn: selectedStation(stations.desk, session) });
  const care = deskPage.getByRole('region', { name: 'Allergy Roster', exact: true });
  await care.getByText('Sage Migration', { exact: true }).waitFor();
  await mark(14, 'Opened Attendance board. Verified 3 here and two first-time families, allergy counts for Elementary and Pre-K, 2 of 4 capacity, staff names, session-specific volunteer sign-in, refresh and sign-out.', async () => {
    await board.getByText(/First-time families: 2 · Volunteers signed in: 0 of 2/).waitFor();
    const row = board.getByRole('row').filter({ hasText: 'Elementary' });
    assert.match(await row.innerText(), /2\/4 · 2 spots left/);
    assert.match(await row.innerText(), /1 with allergies/);
    assert.match(await row.innerText(), /Morgan Administrator.*Robin Volunteer.*Synthetic volunteer/);
    assert.match(await board.getByRole('row').filter({ hasText: 'Pre-K' }).innerText(), /1 with allergies/);
    assert.match(await board.innerText(), /prior-Sunday/);
    await press(room, 'Sign in to help');
    await board.getByText(/Volunteers signed in: 1 of 2/).waitFor();
    const presence = (station_id, session_id, p_action) => rpc('volunteer', 'classroom_walkthrough', {
      p_action, p: { organization_id: organization, station_id, session_id, present: true },
    });
    await assert.rejects(presence(stations.preK, session, 'room_presence'), { code: '42501' });
    assert.equal((await presence(stations.classroom, sessions.arrival, 'room_staff'))[rooms.elementary].signed_in, 0);
    await shot(board, '14-board');
    await press(room, 'Sign out of this room');
    await board.getByText(/Volunteers signed in: 0 of 2/).waitFor();
  });
  await mark(13, 'Refreshed the roster, opened the child and parent photo tools, saved care colors, selected a child for a parent notice, verified the test inbox and checked out Sky. The board updated without reloading.', async () => {
    assert.match(await roll.innerText(), /Morgan Administrator.*Robin Volunteer.*Synthetic volunteer/);
    assert.match(await child.innerText(), /Age 8 · Code ending/);
    assert((await child.innerText()).includes(receipt.security_code.slice(-4)));
    assert(!(await child.innerText()).includes(receipt.security_code));
    for (const name of ['Avery Migration', 'Sage Migration']) {
      const editor = child.locator('details').filter({ hasText: 'Photo and care · ' + name });
      await openProfile(editor.locator('summary'));
      const upload = editor.locator('input[type=file]');
      const image = await room.evaluate(() => document.createElement('canvas').toDataURL().split(',')[1]);
      for (const index of [0,1]) {
        const saved = room.waitForResponse(response => response.url().endsWith('/classroom_walkthrough') &&
          response.request().postDataJSON()?.p_action === 'photo');
        await upload.nth(index).setInputFiles({name:'synthetic.png', mimeType:'image/png', buffer:Buffer.from(image,'base64')});
        assert((await saved).ok());
        await editor.getByText('Photo saved.').waitFor();
      }
      if (name.startsWith('Sage')) {
        await editor.getByLabel(/^RED/).check();
        await editor.getByLabel(/^BLUE/).check();
        await press(editor, 'Save care colors');
        await editor.getByText('Care colors saved.').waitFor();
      }
      await editor.locator('summary').click();
    }
    const parent = managed && await open('parent', { signIn: parentPage });
    if (parent) {
      await parent.locator('#classroom-family-refresh:enabled').waitFor();
      assert.equal(await parent.locator('#classroom-family-notice-list article').count(), 0);
    }
    await press(room, 'Message parents');
    await room.getByLabel('Message parents for').selectOption({label:'Sage Migration'});
    assert(await button(child,'Contact household').evaluate(node => node === document.activeElement));
    await press(child, 'Contact household');
    await child.getByText('Account notice created. Email queued.').waitFor();
    assert.match(JSON.stringify(await rpc('parent', 'classroom_account_notices', {p_organization:organization})), /requesting you/);
    if (parent) {
      const inbox = parent.locator('#classroom-family-notices');
      await inbox.getByText(/room is requesting you/).waitFor({ timeout: 22000 });
      assert.equal(await inbox.locator('article').count(), 1);
      await shot(inbox, '13-parent-inbox');
    }
    const sibling = roster(room,'Sky Migration');
    await sibling.getByText('Verify checkout', { exact:true }).click();
    await sibling.getByLabel('Checkout contact', {exact:true}).selectOption(people.parent);
    await sibling.getByLabel('Security code or QR scan').fill(receipt.security_code);
    await press(sibling,'Complete checkout');
    await sibling.locator('[data-state=checked_out]').waitFor();
    await board.getByText('2 kids checked in').waitFor();
    await shot(roll, '13-roster');
    await shot(board, '14-after-pickup');
  });
  await mark(17, 'Printed one Elementary sheet with here, checked-out and expected children, allergy text, in/out fields, staff and a code ending. Pre-K was excluded.', async () => {
    await press(room, 'Print classroom roster');
    await pdf(room, async surface => {
      const text = await surface.innerText();
      for (const expected of ['Sage Migration', 'Sky Migration', 'Synthetic Child A','Peanut','Morgan Administrator','Robin Volunteer','Synthetic volunteer', 'Checked out', 'Expected', receipt.security_code.slice(-4)]) assert(text.includes(expected), expected);
      assert(!text.includes(receipt.security_code));
      assert.doesNotMatch(text, /Synthetic Child C/);
    }, {file:'17-marked-roster.pdf', pageCount:1});
  });
  await mark('13 walk-in', 'Add walk-in focused search. Found Synthetic Child B, chose Elementary, confirmed and printed a new label. The roster gained a child and the board returned to 3.', async () => {
    await press(room, 'Add walk-in');
    const query = room.getByLabel(stationSearchLabel);
    assert(await query.evaluate(node => node === document.activeElement));
    await query.fill('Synthetic Child B');
    await press(room, 'Search');
    const card = room.locator('article[data-household-id]').filter({ hasText: 'Synthetic Child B' });
    await continueHousehold(card);
    await card.getByRole('checkbox', {name:'Synthetic Child B',exact:true}).check();
    await card.getByLabel('Room for Synthetic Child B').selectOption(rooms.elementary);
    await press(card,'Check in selected participants');
    await confirmCheckIn(room);
    await pdf(room,async surface => assert.match(await surface.innerText(),/Synthetic Child B/));
    await roster(room,'Synthetic Child B').locator('[data-state=checked_in]').waitFor();
    await board.getByText('3 kids checked in').waitFor();
  });
  await mark(18, 'Opened all four care lists. Verified Blue displays medical notes, Red groups by classroom, toggled the own treats flag and filter, printed the selected lists and verified individual room copies.', async () => {
    await rpc('parent', 'classroom_walkthrough', {p_action:'colors', p: {
      organization_id:organization, household_id:household, person_id:people.allergyB, colors:['green','yellow'],
    }});
    await press(deskPage,'Refresh roster');
    for (const [color,name,detail] of [['YELLOW','Synthetic Child B',/prefer|milder/i],['GREEN','Synthetic Child B',/snack preference/i],['BLUE','Sage Migration',/Synthetic medical note/],['RED','Sage Migration',/Peanut/]]) {
      await care.getByRole('button',{name:new RegExp('^'+color)}).click();
      await care.getByText(name,{exact:true}).waitFor();
      const list=care.locator('.classroom-allergy-roster');
      assert.match(await list.innerText(),detail);
      if(color==='BLUE') assert.doesNotMatch(await list.innerText(),/Peanut/);
      if(color==='GREEN'){
        const treats=care.getByLabel('Own treats from home for Synthetic Child B');
        await treats.check();
        await care.getByText('Own treats marked for Synthetic Child B.').waitFor();
        const filter=care.getByLabel('Only participants with own treats');
        await filter.check();
        // Saving removes the filtered row. A locator.uncheck() retries on
        // detachment, so verify the actual update and restored row instead.
        assert(await treats.isChecked());
        const saved = deskPage.waitForResponse(r => r.url().endsWith('/classroom_checkin_staff') &&
          r.request().postDataJSON()?.p_action === 'set_own_treats');
        await treats.click();
        assert.equal((await (await saved).json()).own_treats, false);
        await care.getByText('Own treats cleared for Synthetic Child B.').waitFor();
        await treats.waitFor({ state: 'detached' });
        // Sage also has a snack preference and still brings treats from home.
        await list.getByText('Sage Migration', { exact: true }).waitFor();
        await filter.uncheck();
        await treats.waitFor();
        assert.equal(await treats.isChecked(), false);
      }
      await shot(care, '18-'+color.toLowerCase());
      await press(care, 'Print selected care list');
      await pdf(deskPage,async surface=>{
        const master=surface.locator('.classroom-print-desk-copy');
        assert.match(await master.innerText(),detail);
        assert.match(await master.innerText(),/Confidential/);
        if(color==='RED'){
          assert.match(await master.innerText(),/Synthetic Child C/);
          const copy=surface.locator('.classroom-print-room-copy[data-room-id="'+rooms.elementary+'"]');
          assert.doesNotMatch(await copy.innerText(),/Synthetic Child C/);
        }
      },{file:'18-'+color.toLowerCase()+'.pdf'});
    }
  });

  await mark('18 all services', 'A second service added Drew to the same-day list only. Printing all services retained separate room copies and left the on-screen roster scoped to the selected service.', async () => {
    await rpc('parent','classroom_walkthrough',{ p_action:'colors',p:{
      organization_id:organization,person_id:people.young,household_id:household,colors:['red'],
    }});
    await staff('volunteer','check_in',at(stations.desk,sessions.arrival,{
      household_id:household,checkin_contact_id:people.parent,participants:order([people.young],rooms.preK),
    }));
    await care.getByRole('button',{name:/^RED/}).click();
    assert.doesNotMatch(await care.innerText(), /Drew Migration/);
    await care.getByLabel('Only participants with own treats').uncheck();
    await care.getByLabel('Print all services on this date').check();
    await press(care,'Print selected care list');
    await pdf(deskPage,async surface=>{
      const master = await surface.locator('.classroom-print-desk-copy').innerText();
      assert.match(master,/All services/);
      assert.match(master,/Drew Migration/);
      assert.match(master,/Sage Migration/);
      assert.doesNotMatch(await surface.locator('.classroom-print-room-copy[data-room-id="'+rooms.elementary+'"]').innerText(),/Drew Migration/);
    },{file:'18-all-services.pdf',pageCount:3});
  });
}
