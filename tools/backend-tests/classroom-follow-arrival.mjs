import assert from 'node:assert/strict';

export default async function arrivals({
  open, parentPage, mark, shot, dbFixture, users, organization, otherOrganization, sessions,
}) {
  const { db, rpc } = dbFixture;
  const parent = users.parent;
  const plan = (profile = 'parent', org = organization) =>
    rpc(profile, 'classroom_checkin_arrival_plan', { p_organization: org });
  const button = (page, name) => page.getByRole('button', {name, exact: true});
  await db.query("update private.classroom_sessions set ends_at=now()+interval '18 days' where id=$1", [sessions.addendum]);
  await db.query("update private.classroom_sessions set starts_at=now()+interval '2 days', ends_at=now()+interval '2 days 1 hour' where id=$1", [sessions.second]);
  const identity = { owner: parent.id, organization };
  const alert = { ...identity, session: sessions.service };
  const page = await open('parent', { signIn: parentPage });
  await page.setViewportSize({ width: 390, height: 844 });
  const panel = page.locator('#classroom-family-location');
  const prompt = page.locator('#classroom-family-nearby');

  // Exercise both ends of the web contract. Only the emulator can prove Android delivered an alert.
  async function connect(ready) {
    await panel.waitFor();
    await page.evaluate(data => {
      const {port1, port2} = new MessageChannel();
      const send = message => port1.postMessage(JSON.stringify(message));
      window.requests = [];
      port1.onmessage = event => {
        const request = JSON.parse(event.data);
        window.requests.push(request);
        if (request.type === 'connect') send({type: 'ready', ...data});
        if (request.type === 'enable') send({type: 'permitted'});
        if (request.type === 'sync') send({type: 'on', owner: request.plan.owner, organization: request.plan.organization});
        if (request.type === 'clear') send({type: 'off'});
      };
      window.dispatchEvent(new MessageEvent('message', { data: 'kids-arrival-1', ports: [port2] }));
    }, ready);
  }

  await mark('1 signed-in arrival registration', 'Enabled Android alerts on the signed-in page. Verified service times, campus radius, future services, expiry and household access. No child or pickup information went to the monitor. Turning off cleared registration.', async () => {
    await connect({});
    await button(page,'Turn on arrival alerts').click();
    await button(page,'Turn off arrival alerts').waitFor();
    const observed = await page.evaluate(() => window.requests.find(row => row.type === 'sync').plan);
    const scheduled = await plan();
    assert.deepEqual(observed, { ...identity, sessions: scheduled });
    assert(scheduled.some(row => row.id === sessions.second && row.opens > Date.now()));
    assert(!scheduled.some(row => row.id === sessions.addendum));
    assert.equal(scheduled.find(row => row.id === sessions.service).radiusMeters, 804.672);
    for (const row of scheduled) assert.deepEqual(Object.keys(row).sort(), ['ends','id','latitude','longitude','opens','radiusMeters']);
    await assert.rejects(plan('ordinary'), {code:'42501'});
    await assert.rejects(plan('parent',otherOrganization), {code:'42501'});
    await shot(panel, '01-enrolled');
    await button(page,'Turn off arrival alerts').click();
    await panel.getByText('Arrival alerts are off.').waitFor();
    assert(await page.evaluate(() => window.requests.some(row => row.type === 'clear')));
  });
  await mark('1 open from notification', 'The signed-in page refused another owner and a future service. A current service opened the nearby prompt with selected children. No check-in happened until confirmation. Reopening the same alert was refused. Sign-out cleared the device.', async () => {
    for (const invalid of [{ ...alert, owner: users.ordinary.id }, { ...alert, session: sessions.second }]) {
      await page.reload();
      await connect({...identity, tap: invalid});
      await panel.getByText(/no longer available/).waitFor();
      assert(await prompt.isHidden());
    }
    await page.reload();
    await connect({...identity, tap: alert});
    await prompt.getByText(/near Synthetic Kids Church/).waitFor();
    const checks = await prompt.getByRole('checkbox').all();
    assert(checks.length >= 2);
    for (const check of checks) assert(await check.isChecked());
    assert.equal((await db.query('select count(*)::int as n from private.classroom_attendance')).rows[0].n, 0);
    await shot(prompt, '01-tap');
    for (const check of checks) if (!/Sage Migration|Drew Migration/.test(await check.locator('..').innerText())) await check.uncheck();
    await button(prompt,'Check in 2 kids').click();
    await page.locator('.classroom-family-receipt').first().waitFor();
    assert.equal((await db.query('select count(*)::int as n from private.classroom_attendance where session_id=$1',[sessions.service])).rows[0].n, 2);
    assert(!(await plan()).some(row => row.id === sessions.service));
    await page.reload();
    await connect({...identity, tap: alert});
    await panel.getByText(/no longer available/).waitFor();
    assert(await prompt.isHidden());
    await button(page,'Sign out').click();
    await page.waitForFunction(() => window.requests.some(row => row.type === 'clear'));
    await page.getByRole('link',{name:'Sign in',exact:true}).waitFor();
  });
}
