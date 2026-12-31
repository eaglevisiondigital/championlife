import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';

export default async function ticketWalk({
  open, parentPage, selectedStation, dbFixture, organization, stations, sessions, rooms, people,
  mark, shot, pdf, printReviewedLabels, roster,
}) {
  const button = (root, name) => root.getByRole('button', { name, exact: true });
  const { db, rpc } = dbFixture;
  await rpc('administrator', 'classroom_checkin_tag_policy', { p_organization: organization, p_mode: 'immediate' });
  const parent = await open('parent', { signIn: parentPage, geolocation: { latitude: 0, longitude: 0 } });
  await parent.setViewportSize({ width: 390, height: 844 });
  await mark('1 nearby check-in on the open page',
    'The signed-in parent saw the campus prompt with simulated foreground location. The page explains that there is no closed-page alert. Not today dismissed the prompt.', async () => {
      const panel = parent.locator('#classroom-family-location');
      await panel.getByText(/near Synthetic Kids Church/).waitFor();
      assert.match(await panel.innerText(), /closed or in the background/);
      await shot(panel, '01-visible-nearby');
      await button(panel, 'Not today').click();
      assert(await parent.locator('#classroom-family-nearby').isHidden());
    });
  const form = parent.locator('form.classroom-family-checkin');
  await form.locator('select[name=session]').selectOption(sessions.immediate);
  await form.locator('[data-participant-id="' + people.sibling + '"] select').selectOption(rooms.elementary);
  await button(form, 'Pre-check in').click();
  const receipt = parent.locator('.classroom-family-receipt').first();
  await receipt.locator('li').filter({ hasText: 'Sky Migration' }).waitFor();
  const phoneTag = await receipt.getByRole('img', { name: 'Check-in security QR code' }).screenshot();
  const desk = await open('volunteer', { signIn: selectedStation(stations.desk, sessions.immediate), simulatedCamera: true });
  const arrival = desk.getByRole('heading', { name: 'Pre-check-in arrivals', exact: true }).locator('..');
  const pickup = desk.getByRole('region', { name: 'Family checkout', exact: true });
  const queue = desk.locator('[data-print-receipt]').filter({ hasText: 'Sky Migration' });
  const confirm = button(desk, 'Mark labels printed');
  const print = button(desk, 'Print ticket');
  const status = async () => (await db.query(`
    select a.status, r.printed_at, r.labels_collected_at
    from private.classroom_attendance a join private.classroom_receipts r
      on (r.organization_id,r.id)=(a.organization_id,a.receipt_id)
    where (a.organization_id,a.session_id,a.participant_id)=($1,$2,$3)`,
  [organization,sessions.immediate,people.sibling])).rows;
  const pending = [{ status: 'prechecked', printed_at: null, labels_collected_at: null }];
  const scan = async (panel, data) => {
    await desk.evaluate(pixels => { window.classroomPrintedPage = pixels; }, data);
    await button(panel, 'Scan with camera').click();
  };

  await mark('4 unknown tag and recovery',
    'Scanned an unissued QR at arrival and pickup. Both showed No tag found. The previous print action disappeared. No checkout opened and no state changed. Scanning the valid phone QR then showed the child again.', async () => {
      await button(queue, 'Review labels').click();
      await print.waitFor();
      const unknown = await desk.evaluate(code => window.ClassroomCheckinQr.image(code).src, randomUUID());
      for (const [name, panel] of [['arrival', arrival], ['pickup', pickup]]) {
        await scan(panel, unknown);
        await panel.getByText(/^No tag found\./).waitFor();
        assert.equal(await print.count(), 0);
        assert.equal(await pickup.getByRole('dialog').count(), 0);
        assert.equal(await desk.evaluate(() => window.kidsPrintCalls), 0);
        assert.deepEqual(await status(), pending);
        await shot(panel, '04-no-tag-' + name);
      }
      await scan(arrival, 'data:image/png;base64,' + phoneTag.toString('base64'));
      await print.waitFor();
      assert.match(await arrival.innerText(), /Sky Migration/);
      assert.doesNotMatch(await arrival.innerText(), /No tag found/);
    });

  await mark('4 one print action and explicit confirmation',
    'Repeated review left one Print ticket and one Mark labels printed button. Printed one child label. Closing the dialog left the job pending. Staff confirmed it, the phone showed ready and Done recorded arrival.', async () => {
      const reviewed = desk.waitForResponse(response => response.url().endsWith('/classroom_read_queued_review'));
      await button(queue, 'Review labels').click();
      assert((await reviewed).ok());
      await arrival.getByRole('heading', { name: 'Sky Migration', exact: true }).waitFor();
      await arrival.locator('.classroom-label-summary').getByText('Sky Migration', { exact: true }).waitFor();
      const actions = await desk.getByRole('button', { name: /^print ticket$/i }).allTextContents();
      assert.deepEqual(actions, ['Print ticket']);
      assert.equal(await confirm.count(), 1);
      assert(await confirm.isDisabled());
      assert.deepEqual(await status(), pending);
      await shot(arrival, '04-one-print');
      await printReviewedLabels(desk);
      await pdf(desk, async surface => {
        assert.equal(await surface.locator('.classroom-participant-label').count(), 1);
        assert.match(await surface.innerText(), /Sky Migration/);
        assert.equal(await surface.locator('.classroom-family-label').count(), 0);
      }, { file: '04-child-ticket.pdf', pageCount: 1 });
      await arrival.getByText('Mark the labels printed after checking the printer.').waitFor();
      assert.equal(await desk.evaluate(() => window.kidsPrintCalls), 1);
      assert.deepEqual(await status(), pending);
      assert(await button(arrival, 'Done / Next Family').isDisabled());
      assert.equal(await confirm.count(), 1);
      await shot(arrival, '04-awaiting-confirmation');
      await confirm.click();
      await button(arrival, 'Reprint tags').waitFor();
      assert.equal(await print.count(), 0);
      assert.equal(await confirm.count(), 0);
      const [printed] = await status();
      assert(printed.printed_at && !printed.labels_collected_at);
      await receipt.getByText('Your tags are waiting').waitFor({ timeout: 22000 });
      await shot(receipt, '04-phone-ready');
      await button(arrival, 'Done / Next Family').click();
      await roster(desk, 'Sky Migration').locator('[data-state=checked_in]').waitFor();
      const [finished] = await status();
      assert(finished.labels_collected_at && finished.status === 'checked_in');
    });
}
