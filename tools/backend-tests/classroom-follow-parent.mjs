import assert from 'node:assert/strict';

export default async function parentHistory({
  open, selectedStation, parentPage, staff, dbFixture, at, order, mark, pdf, shot,
  organization, household, otherHousehold, people, users, stations, sessions, rooms,
  stationSearchLabel, confirmCheckIn, continueHousehold
}) {
  const button = (page, name) => page.getByRole('button', { name, exact: true });
  const station = at(stations.desk, sessions.service);
  const desk = await open('volunteer', { signIn: selectedStation(stations.desk, sessions.service) });
  await mark('19 parent pickup history', 'The desk checked in Sage and printed one label. The signed-in parent saw the active code, then a dated pickup in Elementary matching the saved checkout time. Refresh kept one pickup, without the old code, QR or another family’s visit.', async () => {
    const unrelated = await staff('volunteer', 'check_in', {
      ...station, household_id: otherHousehold, checkin_contact_id: people.eventGuardian,
      participants: order([people.allergyC], rooms.preK),
    });
    const other = await staff('volunteer', 'checkout_family', { ...station, credential: unrelated.security_code });
    assert.equal(other.released_count, 1);

    await desk.getByLabel(stationSearchLabel, { exact: true }).fill(users.parent.email);
    await button(desk, 'Search').click();
    const card = desk.locator('article[data-household-id="' + household + '"]');
    await continueHousehold(card);
    await card.getByRole('checkbox', { name: 'Sage Migration', exact: true }).check();
    await card.getByLabel('Room for Sage Migration').selectOption(rooms.elementary);
    await button(card, 'Check in selected participants').click();
    await confirmCheckIn(desk);
    await pdf(desk, async surface => {
      assert.match(await surface.innerText(), /Sage Migration/);
    }, { file: '19-before-pickup.pdf', pageCount: 1 });

    const parent = await open('parent', { signIn: parentPage });
    await parent.setViewportSize({ width: 390, height: 844 });
    const active = parent.locator('#classroom-family-receipts');
    const history = parent.getByRole('region', { name: 'Pickup history' });
    await active.getByText(/Sage Migration.*Elementary.*Checked in/).waitFor();
    await history.getByText('No recent pickups.').waitFor();
    const code = await active.locator('code').innerText();
    await shot(active, '19-active-receipt');

    const checkout = desk.getByRole('region', { name: 'Family checkout' });
    await checkout.getByLabel('Family security code or QR scan', { exact: true }).fill(code);
    await button(checkout, 'Review pickup').click();
    const dialog = checkout.getByRole('dialog');
    await dialog.getByLabel('Pickup contact').selectOption(people.parent);
    await button(dialog, 'Confirm checkout').click();
    await checkout.getByText('1 participant checked out.', { exact: true }).waitFor();
    await shot(checkout, '19-desk-pickup');
    const stored = await dbFixture.db.query(`select checked_out_at from private.classroom_attendance
      where organization_id=$1 and participant_id=$2 and session_id=$3 and status='checked_out'`,
    [organization, people.child, sessions.service]);
    assert.equal(stored.rows.length, 1);

    await parent.bringToFront();
    const verifyHistory = async () => {
      await history.getByText('Sage Migration', { exact: true }).waitFor({ timeout: 22000 });
      assert.equal(await history.getByRole('article').count(), 1);
      assert.match(await history.innerText(), /Elementary · Synthetic Sunday Service/);
      assert.match(await history.innerText(), /Picked up · /);
      assert.equal(Date.parse(await history.locator('time').getAttribute('datetime')), +stored.rows[0].checked_out_at);
      assert.doesNotMatch(await history.innerText(), /Synthetic Child C/);
      assert.equal(await history.locator('code,img').count(), 0);
      assert(!(await history.innerText()).includes(code));
      assert(await active.isHidden());
    };
    await verifyHistory();
    await shot(history, '19-parent-history');
    await button(parent, 'Refresh').click();
    await verifyHistory();
    await shot(history, '19-history-refreshed');
    const context = await dbFixture.rpc('parent', 'classroom_checkin_family', {
      p_organization: organization, p_action: 'context', p_payload: {},
    });
    assert.equal(context.receipts.length, 1);
    assert.equal(context.receipts[0].state, 'checked_out');
    assert.equal(context.receipts[0].security_code, undefined);
    assert.equal(context.receipts[0].scan_token, undefined);
    await button(parent, 'Sign out').click();
    await parent.locator('#classroom-family-sign-in').waitFor();
    assert.equal(await parent.locator('#classroom-family-history').textContent(), '');
  });
}
