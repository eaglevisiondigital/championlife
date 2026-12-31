import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';

export default async function auditPrint({
  open, staffPage, selectedStation, stationSearchLabel, roster, staff, dbFixture, at, order, mark, pdf,
  continueHousehold, confirmCheckIn, shot, managed, openProfile, saveDownload, organization, household, people, users, stations, sessions, rooms,
}) {
  const button = (page, name) => page.getByRole('button', { name, exact: true });
  const admin = await open('administrator', { signIn: staffPage });
  const printer = managed && await managed(admin);
  await admin.getByRole('link', { name: 'Manage', exact: true }).click();
  await admin.getByText('Tag printing settings', { exact: true }).click();
  const mode = admin.getByLabel('Tag printing policy', { exact: true });
  const separate = admin.getByLabel('Print a separate security tag', { exact: true });
  const save = button(admin, 'Save tag printing policy');
  const saveAndCheck = async (value, enabled) => {
    await save.click();
    await admin.getByText('Tag printing policy saved.', { exact: true }).waitFor();
    const saved = await dbFixture.rpc('administrator', 'classroom_checkin_tag_policy', { p_organization: organization });
    assert.equal(saved.mode, value);
    const setting = await dbFixture.rpc('administrator', 'classroom_walkthrough', { p_action: 'settings', p: { organization_id: organization } });
    assert.equal(setting.print_enabled, enabled);
  };
  await mark('19', 'Admin changed both print modes, checked the separate tag switch and read back the saved church policy.', async () => {
    await mode.selectOption('immediate');
    assert(!await separate.isChecked());
    const codeLength = admin.getByLabel('Security code length');
    const station = admin.getByLabel('This station', { exact: true });
    const service = admin.getByLabel('Default service', { exact: true });
    await separate.check();
    await codeLength.selectOption('12');
    await station.selectOption(stations.desk);
    await service.selectOption(sessions.service);
    const lockedDot = admin.getByLabel('Mark severe allergies on labels (always on)');
    assert(await lockedDot.isChecked() && await lockedDot.isDisabled());
    await saveAndCheck('immediate', true);
    if (printer) {
      await printer.choose();
      await admin.getByText('Preview test label', { exact: true }).click();
      await admin.locator('.classroom-label-preview img').waitFor();
    }
    await button(admin, 'Choose printer and print test label').click();
    if (printer) {
      await admin.getByText(/Test sent to TEST_Kids/).waitFor();
      await printer.verify('19-test-label.pdf', /Not valid for pickup/);
      await shot(mode.locator('xpath=ancestor::details[1]'), '19-printer');
    } else await pdf(admin, async surface => assert.match(await surface.innerText(), /Not valid for pickup/),
      { file: '19-test-label.pdf', pageCount: 1 });
    await shot(admin, '19-settings');
    await admin.getByRole('link', { name: 'Back to daily check-in' }).click();
    await admin.getByLabel(stationSearchLabel).waitFor();
    if (printer) await admin.getByText(/TEST_Kids · Queue accepting/).waitFor();
    assert.equal(await admin.getByLabel('Station', { exact: true }).inputValue(), stations.desk);
    assert.equal(await admin.getByLabel('Session', { exact: true }).inputValue(), sessions.service);
    await admin.getByRole('link', { name: 'Manage', exact: true }).click();
    await admin.getByText('Tag printing settings', { exact: true }).click();
    await button(admin, 'Reset to defaults').click();
    assert.equal(await codeLength.inputValue(), '8');
    assert.equal(await mode.inputValue(), 'arrival');
    assert(!await separate.isChecked());
    await saveAndCheck('arrival', false);
    await mode.selectOption('immediate');
    await mode.selectOption('arrival');
    await codeLength.selectOption('12');
    await separate.check();
    await saveAndCheck('arrival', true);
    await assert.rejects(dbFixture.rpc('volunteer','classroom_walkthrough', {
      p_action: 'settings', p: { organization_id: organization, code_length: 8 }
    }), { code: '42501' });
  });

  await dbFixture.db.query("update private.classroom_rooms set capacity=1,label_logo='lion' where id=$1", [rooms.elementary]);
  await dbFixture.rpc('administrator', 'classroom_teacher_resources', {
    p_action: 'assign', p_payload: { organization_id: organization, room_id: rooms.elementary, person_id: people.volunteer, role: 'teacher' },
  });
  const desk = await open('volunteer', { signIn: selectedStation(stations.desk, sessions.service) });
  await desk.getByLabel(stationSearchLabel).fill(users.parent.email);
  await button(desk, 'Search').click();
  const card = desk.locator('article[data-household-id="'+household+'"]');
  await continueHousehold(card);
  const jpeg = await desk.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 80;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#126779';
    ctx.fillRect(0, 0, 80, 80);
    ctx.fillStyle = 'white';
    ctx.font = 'bold 18px sans-serif';
    ctx.fillText('TEST', 14, 46);
    return canvas.toDataURL('image/jpeg').split(',')[1];
  });
  for (const name of ['Sage Migration','Avery Migration']) {
    const summary = card.getByText('Photo and care · ' + name, { exact: true }).first();
    await openProfile(summary);
    const profile = summary.locator('..');
    await profile.getByLabel('Upload photo').setInputFiles({ name: 'TEST.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(jpeg, 'base64') });
    await profile.getByText('Photo saved.', { exact: true }).waitFor();
    if (name === 'Sage Migration') {
      const pick = color => profile.getByLabel(new RegExp(color));
      await pick('YELLOW').check();
      await button(profile, 'Save care colors').click();
      await card.locator('.classroom-print-dot').filter({ hasText: 'YELLOW' }).waitFor();
      await pick('RED').check();
      await pick('GREEN').check();
      await pick('BLUE').check();
      await button(profile, 'Save care colors').click();
      await profile.getByText('Care colors saved.').waitFor();
    }
    await summary.click();
  }
  await card.getByRole('checkbox', { name: 'Sage Migration', exact: true }).check();
  await card.getByLabel('Room for Sage Migration').selectOption(rooms.elementary);
  await button(card, 'Check in selected participants').click();
  await confirmCheckIn(desk);
  const pages = await pdf(desk, async surface => {
    const child = surface.locator('.classroom-participant-label');
    const tag = surface.locator('.classroom-family-label');
    assert.equal(await child.count(), 1);
    assert.equal(await tag.count(), 1);
    assert.match(await child.innerText(), /Sage Migration/);
    assert.deepEqual((await child.locator('.classroom-print-label-dot text').allTextContents()).sort(), ['BLUE','GREEN','RED','YELLOW']);
    assert.doesNotMatch(await tag.innerText(), /Sage|Avery|Migration|Peanut/);
    assert.equal(await tag.locator('img.classroom-print-qr').count(), 1);
  }, { file: '15-16-labels.pdf' });
  assert.match(await desk.locator('[data-print-summary]').innerText(), /2 labels · Includes a security tag · Code [A-F0-9]{12}/);
  await mark('15-16', 'Printed one four-color child label and one nameless parent tag. Verified both pages.', async () => {
    const info = execFileSync('pdfinfo', ['-'], { input: pages, encoding: 'utf8' });
    assert.match(info, /Pages:\s+2\b/);
    assert.match(info, /Page size:\s+288 x 162 pts/);
    const output = execFileSync('pdftotext', ['-','-'], { input: pages, encoding: 'utf8' });
    assert.match(output, /Robin Volunteer/);
    assert.match(output, /Age 8/);
  });
  const room = await open('volunteer', { signIn: selectedStation(stations.classroom, sessions.service) });
  await roster(room, 'Sage Migration').locator('[data-state=checked_in]').waitFor();
  await mark('20', 'Opened Sunday at a glance, exported CSV, checked new family, allergy counts, peak occupancy and full room warning.', async () => {
    await room.getByRole('link', { name: 'Sunday at a glance' }).click();
    const report = room.locator('#sunday-report');
    const download = room.waitForEvent('download');
    await button(report, 'Export CSV').click();
    const file = await download;
    const csv = await readFile(await file.path(), 'utf8');
    await saveDownload(file, '20-attendance.csv');
    assert.match(csv, /"Total","All services","1","","","","1","1","0"/);
    assert.match(csv, /"Service","Synthetic Sunday Service","1"/);
    await shot(report, '20-report');
    assert.match(await report.innerText(), /1 first-time famil/);
    assert.match(await report.innerText(), /Elementary.+reached capacity/);
    assert.match(csv, /"Classroom","Elementary","1","1","1","1"/);
  });
  await mark('12', 'A manual code opened the right child, guardian and both photos. Denied pickup stayed blocked. Cancel kept attendance open, then an authorized pickup cleared the classroom.', async () => {
    const context = await dbFixture.rpc('parent', 'classroom_checkin_family', { p_organization: organization, p_action: 'context', p_payload: {} });
    const receipt = context.receipts.find(r => r.session_id === sessions.service);
    assert.match(receipt.security_code, /^[A-F0-9]{12}$/);
    await button(admin, 'Reset to defaults').click();
    await saveAndCheck('arrival', false);
    const checkout = desk.getByRole('region', { name: 'Family checkout' });
    const field = checkout.getByLabel('Family security code or QR scan', { exact: true });
    const dialog = checkout.getByRole('dialog');
    const picker = dialog.getByLabel('Pickup contact');
    await field.fill(receipt.security_code);
    await button(checkout, 'Review pickup').click();
    await picker.selectOption(people.denied);
    await dialog.getByRole('alert').filter({ hasText: /NOT AUTHORIZED/ }).waitFor();
    assert(await button(dialog, 'Confirm checkout').isDisabled());
    assert.equal(await dialog.getByRole('img').count(), 2);
    assert.equal(await picker.locator('option[value="'+people.sibling+'"]').count(), 0);
    await shot(dialog, '12-denied');
    await button(dialog, 'Cancel').click();
    await field.fill(receipt.security_code);
    await field.press('Enter');
    await picker.selectOption(people.parent);
    await button(dialog, 'Confirm checkout').click();
    await checkout.getByText('1 participant checked out.', { exact: true }).waitFor();
    await room.bringToFront();
    await button(room,'Refresh roster').click();
    await roster(room, 'Sage Migration').locator('[data-state=checked_out]').waitFor();
    await shot(room.locator('#sunday-report'), '20-after-pickup');
    await assert.rejects(async () => {
      const second = await staff('volunteer','check_in', at(stations.desk, sessions.arrival, {
        household_id: household, checkin_contact_id: people.parent, participants: order([people.sibling],rooms.elementary),
      }));
      assert.equal(second.security_code.length, 8);
      return dbFixture.db.query('update private.classroom_receipts set security_code=$1 where id=$2', [receipt.security_code,second.id]);
    }, /already issued/);
  });
}
