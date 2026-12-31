import assert from 'node:assert/strict';
import { createHmac, randomBytes, randomInt, randomUUID } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { chromium } from 'playwright';
import { openServeFixture, syntheticTenant } from './serve-teams.fixture.mjs';
import { createServeDeliveryHandler } from '../../supabase/functions/serve-delivery/worker.mjs';

// Browser UI and SQL are real. The sign-in email and PostgREST transport are local fixtures.
// Run with SUPABASE_SDK_PATH pointing to the browser bundle used by the app.
const root = new URL('../../', import.meta.url);
const remote = process.env.SERVE_UI_ORIGIN;
if (remote && !/^https:\/\/[a-z0-9-]+--championlifechurch\.netlify\.app$/.test(remote)) {
  throw new Error('SERVE_UI_ORIGIN must be the exact non-production Netlify Deploy Preview origin.');
}
const origin = remote || 'https://serve-ui.fixture.invalid';
const backend = `${origin}/__synthetic_backend`;
const sdkPath = process.env.SUPABASE_SDK_PATH;
if (!sdkPath) throw new Error('Set SUPABASE_SDK_PATH to the browser Supabase SDK bundle.');
const sdk = await readFile(sdkPath);
const evidence = process.env.EVIDENCE_DIR;
if (evidence) await mkdir(evidence, { recursive: true });

const fixture = await openServeFixture();
const { org, members, month, plans, positions, teams, as, scalar, serving } = fixture;
const evidenceTime = new Date(`${month.start_date}T18:00:00Z`);
let browser;
try {
  browser = await chromium.launch({ headless: true, executablePath: process.env.CHROMIUM_PATH || undefined });
  async function assignment(actor, plan, position_id, person, confirmed = false, acknowledgements = []) {
    const result = await serving(actor, 'assign', {
      plan_id: plan.id, position_id, person_id: person.person, confirmed, acknowledged_warnings: acknowledgements,
    });
    assert.ok(result.id, `Could not seed ${person.firstName}'s synthetic assignment.`);
  }
  await assignment(members.worshipLeader, plans[0], positions.keys, members.firstParent, true);
  await assignment(members.worshipLeader, plans[1], positions.vocals, members.worshipLeader, true);
  await assignment(members.worshipLeader, plans[2], positions.vocals, members.worshipMember);
  await assignment(members.worshipLeader, plans[0], positions.sound, members.secondMember);
  await assignment(members.ushersLeader, plans[0], positions.captain, members.ushersLeader, true, ['household']);
  await serving(members.firstParent, 'add_blockout', { start_date: plans[0].plan_date, end_date: plans[0].plan_date });

  const authorizations = new Map();
  const signingKey = randomBytes(32);
  const byteTypes = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.png': 'image/png' };
  const toBase64 = value => Buffer.from(JSON.stringify(value)).toString('base64url');
  const rpc = {
    serve_teams: ['select public.serve_teams($1::uuid, $2::text, $3::jsonb) as result', ['p_org', 'p_action', 'p_payload']],
    serve_rotation: ['select public.serve_rotation($1::uuid, $2::jsonb) as result', ['p_org', 'p_payload']],
    serve_teams_by_slug: ['select public.serve_teams_by_slug($1::text, $2::text, $3::jsonb) as result', ['p_organization', 'p_action', 'p_payload']],
    serve_attendance: ['select public.serve_attendance($1::uuid, $2::jsonb) as result', ['p_org', 'p_payload']],
    serve_teams_context: ['select public.serve_teams_context() as result', []],
    serve_swap: ['select public.serve_swap($1::uuid, $2::jsonb) as result', ['p_org', 'p_payload']],
    serve_member_context: ['select public.serve_member_context() as result', []],
    serve_member: ['select public.serve_member($1::uuid, $2::uuid) as result', ['p_org', 'p_person']],
    serve_notice_read: ['select public.serve_notice_read($1::uuid, $2::uuid) as result', ['p_org', 'p_notice']],
    classroom_checkin_family: ['select public.classroom_checkin_family($1, $2, $3) as result', ['p_action', 'p_payload', 'p_organization']],
    family_hub: ['select public.family_hub($1::text) as result', ['p_organization']],
    staff_workspace_context: ['select public.staff_workspace_context() as result', []],
    shared_platform_context: ['select public.shared_platform_context() as result', []],
  };
  let dbWork = Promise.resolve();

  async function isolatedRpc(name, member, body) {
    const contract = rpc[name];
    if (!contract) return { status: 404, json: { code: 'PGRST202', message: 'RPC does not exist in the serving fixture.' } };
    const [sql, keys] = contract;
    const run = dbWork.then(() => as(member.user, 'authenticated', () => scalar(sql, keys.map(key => body[key] ?? null))));
    dbWork = run.catch(() => {});
    try {
      return { json: await run ?? null };
    } catch (error) {
      return { status: error.code === '42501' ? 403 : 400, json: { code: error.code, message: error.message } };
    }
  }

  async function signIn(member, next) {
    const context = await browser.newContext({ viewport: { width: 1240, height: 900 }, timezoneId: 'America/Chicago' });
    const outbox = new Map();
    await context.route('**/*', async route => {
      const request = route.request();
      const url = new URL(request.url());
      if (url.hostname === 'cdn.jsdelivr.net' && url.pathname === '/npm/@supabase/supabase-js@2') {
        return route.fulfill({ body: sdk, contentType: 'text/javascript' });
      }
      if (url.origin !== origin) return route.abort();
      if (url.pathname.startsWith('/__synthetic_backend/')) {
        const body = request.method() === 'POST' ? request.postDataJSON() : {};
        const session = authorizations.get(request.headers().authorization?.slice('Bearer '.length));
        if (url.pathname.endsWith('/auth/v1/otp') && request.method() === 'POST') {
          if (body.email === member.email) outbox.set(member.email, String(randomInt(100000, 1000000)));
          return route.fulfill({ json: {} });
        }
        if (url.pathname.endsWith('/auth/v1/verify') && request.method() === 'POST') {
          if (body.email !== member.email || body.token !== outbox.get(member.email)) {
            return route.fulfill({ status: 400, json: { message: 'Invalid synthetic sign-in code.' } });
          }
          outbox.delete(member.email);
          const exp = Math.floor(evidenceTime.getTime() / 1000) + 3600;
          const user = {
            id: member.user, email: member.email, aud: 'authenticated', role: 'authenticated',
            email_confirmed_at: '2025-01-01T00:00:00Z', app_metadata: {}, user_metadata: {},
          };
          const unsigned = `${toBase64({ alg: 'HS256', typ: 'JWT' })}.${toBase64({ sub: user.id, aud: user.aud, role: user.role, exp })}`;
          const token = `${unsigned}.${createHmac('sha256', signingKey).update(unsigned).digest('base64url')}`;
          authorizations.set(token, { member, user });
          return route.fulfill({ json: { access_token: token, refresh_token: randomBytes(24).toString('base64url'), token_type: 'bearer', expires_in: 3600, user } });
        }
        if (!session || session.member !== member) {
          return route.fulfill({ status: 401, json: { message: 'No isolated verified session.' } });
        }
        if (url.pathname.endsWith('/auth/v1/user') && request.method() === 'GET') return route.fulfill({ json: session.user });
        if (url.pathname.includes('/rest/v1/rpc/') && request.method() === 'POST') {
          return route.fulfill(await isolatedRpc(url.pathname.split('/').at(-1), session.member, body));
        }
        return route.fulfill({ status: 404 });
      }
      if (url.pathname === '/assets/js/supabase-config.js') {
        return route.fulfill({ body: `window.CHAMPION_LIFE_SUPABASE = ${JSON.stringify({ url: backend, publishableKey: 'synthetic-browser-only' })};`, contentType: 'text/javascript' });
      }
      if (request.method() !== 'GET') return route.abort();
      if (remote) return route.continue();
      // Mirror the two Netlify account rewrites when running on the local fixture.
      const file = url.pathname === '/discipleship-login.html' ? '/tenant-account-legacy.html'
        : url.pathname === '/account/champion-life/sign-in' ? '/tenant-account-sign-in.html'
        : url.pathname;
      const path = new URL(`.${file}`, root);
      if (!path.href.startsWith(root.href)) return route.abort();
      try {
        return route.fulfill({ body: await readFile(path), contentType: byteTypes[extname(file)] || 'application/octet-stream' });
      } catch {
        return route.fulfill({ status: 404 });
      }
    });

    const page = await context.newPage();
    page.setDefaultTimeout(8000);
    await page.clock.setFixedTime(evidenceTime);
    await page.goto(`${origin}/discipleship-login.html?${new URLSearchParams({ next })}`);
    await page.waitForURL(url => url.pathname === '/account/champion-life/sign-in' && url.searchParams.get('next') === next);
    await page.locator('#open-email-sign-in').click();
    await page.locator('#sign-in-email').fill(member.email);
    await page.locator('#email-sign-in button[type="submit"]').click();
    await page.locator('#sign-in-code').waitFor();
    await page.locator('#sign-in-code').fill(outbox.get(member.email));
    await page.locator('#code-sign-in button[type="submit"]').click();
    const expected = new URL(next, origin);
    await page.waitForURL(url => url.pathname === expected.pathname &&
      url.hash === expected.hash && [...expected.searchParams].every(([key, value]) => url.searchParams.get(key) === value));
    return { page, context };
  }

  const myServing = `/my-serving.html?org=${org}`;
  const schedule = `/serve-teams.html?${new URLSearchParams({ org, date: plans[0].plan_date, view: 'month' })}`;

  const scheduler = await signIn(members.admin, schedule);
  let browserRequestId;
  try {
    const { page } = scheduler;
    const monthly = page.locator('[aria-label="Monthly schedule"]');
    const planButtons = '[aria-controls="serve-plan-detail"]';
    await monthly.waitFor();
    assert.equal(await monthly.locator(planButtons).count(), plans.length);
    assert.equal(await page.locator('select[name="team"]').inputValue(), '');
    const first = monthly.locator(planButtons).first();
    assert.match(await first.innerText(), /Worship.*filled/s);
    assert.match(await first.innerText(), /Ushers.*filled/s);
    assert.match(await first.innerText(), /Riley Arden · Confirmed/);
    assert.match(await first.innerText(), /Morgan Brooks · Confirmed/);
    if (evidence) await page.screenshot({ path: join(evidence, 'serve-month.png'), fullPage: true });

    await page.getByRole('button', { name: 'Week', exact: true }).click();
    const week = page.locator('[aria-label="Weekly schedule"]');
    await week.waitFor();
    assert.equal(await week.locator(planButtons).count(), 1);
    assert.match(await week.innerText(), /Riley Arden · Confirmed/);
    if (evidence) await page.screenshot({ path: join(evidence, 'serve-week.png'), fullPage: true });

    const greeter = page.locator('[data-team="Ushers"] [data-position="Greeter"]');
    await greeter.locator('select[name="person_id"]').selectOption(members.firstParent.person);
    await greeter.getByRole('button', { name: 'Assign Greeter' }).click();
    const conflicts = greeter.getByRole('alert');
    await conflicts.getByText(/blocked out the service date/).waitFor();
    await conflicts.getByText(/another team at the same service time/).waitFor();
    assert.equal(await greeter.getByLabel('Acknowledge scheduling warnings').isChecked(), false);
    if (evidence) await page.screenshot({ path: join(evidence, 'serve-conflicts.png'), fullPage: true });

    const vocals = page.locator('[data-team="Worship"] [data-position="Vocals"]');
    await vocals.locator('select[name="person_id"]').selectOption(members.worshipLeader.person);
    await vocals.getByRole('button', { name: 'Assign Vocals' }).click();
    await vocals.getByRole('alert').getByText(/parent or guardian in this household/).waitFor();
    await vocals.locator('select[name="person_id"]').selectOption(members.worshipMember.person);
    const created = page.waitForResponse(response => {
      if (!response.url().endsWith('/rest/v1/rpc/serve_teams') || response.request().method() !== 'POST') return false;
      const data = response.request().postDataJSON();
      return data?.p_action === 'assign' && data.p_payload?.person_id === members.worshipMember.person;
    });
    await vocals.getByRole('button', { name: 'Assign Vocals' }).click();
    await page.getByText('Scheduling request created.', { exact: true }).waitFor();
    const request = await (await created).json();
    browserRequestId = request.id;
    assert.match(browserRequestId, /^[0-9a-f-]{36}$/i);

    const print = page.getByRole('dialog');
    await page.getByRole('button', { name: 'View printable roster for Worship' }).click();
    await print.getByRole('heading', { name: 'Worship roster', exact: true }).waitFor();
    assert.ok(await print.locator('[data-state="confirmed"]').count());
    assert.ok(await print.locator('[data-state="pending"]').count());
    const teamPdf = await page.pdf({ path: evidence ? join(evidence, 'serve-worship-roster.pdf') : undefined, format: 'Letter' });
    assert.equal(teamPdf.subarray(0, 5).toString(), '%PDF-');
    await page.evaluate(() => { window.print = () => { document.documentElement.dataset.printRequested = 'true'; }; });
    await print.getByRole('button', { name: 'Print roster' }).click();
    assert.equal(await page.locator('html').getAttribute('data-print-requested'), 'true');
    await print.getByRole('button', { name: 'Close' }).click();
    await page.getByRole('button', { name: 'View combined roster' }).click();
    await print.getByRole('heading', { name: 'Combined service roster' }).waitFor();
    assert.deepEqual((await print.locator('h3').allTextContents()).sort(), ['Ushers', 'Worship']);
    assert.equal(await print.locator('h4').count(), 5);
    assert.ok(await print.locator('[data-state="confirmed"]').count());
    assert.ok(await print.locator('[data-state="pending"]').count());
    const combinedPdf = await page.pdf({ path: evidence ? join(evidence, 'serve-combined-roster.pdf') : undefined, format: 'Letter' });
    assert.equal(combinedPdf.subarray(0, 5).toString(), '%PDF-');
    if (evidence) await page.screenshot({ path: join(evidence, 'serve-combined-roster.png'), fullPage: true });
    await print.getByRole('button', { name: 'Close' }).click();
    const sound = page.locator('[data-team="Worship"] [data-position="Sound"]');
    await sound.getByText('Rotate Sound', { exact: true }).click();
    await sound.getByLabel('Rotate through').fill(plans[1].plan_date);
    await sound.getByRole('button', { name: 'Send rotation requests' }).click();
    await page.getByText('0 requests created. 1 opening remains.', { exact: true }).waitFor();
    console.log('PASS rotation leaves an unmet requirement open');
    await page.getByRole('button', { name: 'Needs', exact: true }).click();
    await page.getByRole('heading', { name: 'Needs for the next 4 services' }).waitFor();
    assert.equal(await page.locator('.serve-needs').count(), 4);
    assert.match(await page.locator('.serve-needs').first().innerText(), /Ushers · Greeter · 4 open/);
    if (evidence) await page.screenshot({ path: join(evidence, 'serve-needs.png'), fullPage: true });
  } finally {
    await scheduler.context.close();
  }
  console.log('PASS admin month, week, both teams, conflict warnings and household warning');
  console.log('PASS printable per-team and combined rosters with statuses and four upcoming needs');

  // Run the actual delivery worker against the browser's same disposable SQL
  // database. The only provider transport captures the rendered message in memory.
  await dbWork;
  const captured = [];
  const invokeSecret = 'synthetic-serve-browser-invocation-key';
  const worker = createServeDeliveryHandler({
    enabled: true, supabaseUrl: 'https://serve-browser.example.invalid',
    serviceKey: 'synthetic-server-key', invokeSecret, siteOrigin: origin,
    resendKey: 'synthetic-no-send-key', emailFrom: 'Serving Team <serving@example.invalid>',
    syntheticTransport: true
  }, {
    rpc: (action, id = null, lease = null, data = {}) => scalar(
      'select public.serve_delivery($1::text, $2::uuid, $3::uuid, $4::jsonb) as result', [action, id, lease, data]
    ),
    fetcher: async (url, options) => {
      assert.equal(url, 'https://api.resend.com/emails');
      const message = JSON.parse(options.body);
      assert.ok(message.to.every(email => email.endsWith('@example.invalid')));
      captured.push(message);
      return Response.json({ id: randomUUID() });
    }
  });
  const delivery = await as(null, 'service_role', () => worker(new Request('https://worker.example.invalid', {
    method: 'POST', headers: { Authorization: `Bearer ${invokeSecret}` }
  })));
  assert.equal(delivery.status, 200, await delivery.clone().text());
  const [requestEmail] = captured.filter(email => email.subject === 'New serving request' &&
    email.to.includes(members.worshipMember.email) && email.text.includes(`#request-${browserRequestId}`));
  assert.ok(requestEmail, 'the browser-created assignment generated the member email');
  assert.deepEqual(requestEmail.to, [members.worshipMember.email]);
  const requestHref = new URL(requestEmail.text.match(/^Respond in My Serving: (https:\/\/\S+)$/m)[1]);
  assert.equal(requestHref.origin, origin);
  assert.equal(requestHref.pathname, '/my-serving.html');
  assert.equal(requestHref.searchParams.get('organization'), syntheticTenant);
  assert.equal(requestHref.hash, `#request-${browserRequestId}`);
  assert.ok(requestEmail.html.includes(requestHref.href));
  if (evidence) {
    await writeFile(join(evidence, 'serve-request-email.html'), requestEmail.html);
    await writeFile(join(evidence, 'serve-request-email.txt'), requestEmail.text);
  }

  const member = await signIn(members.worshipMember, requestHref.pathname + requestHref.search + requestHref.hash);
  try {
    await member.page.getByRole('heading', { name: 'My Serving' }).waitFor();
    await member.page.locator(requestHref.hash).getByRole('button', { name: /^Accept / }).click();
    await member.page.getByText('Confirmed', { exact: true }).first().waitFor();
    await member.page.getByRole('button', { name: /^Accept / }).waitFor();
    assert.equal(await member.page.getByText('Ushers', { exact: true }).count(), 0);
    if (evidence) await member.page.screenshot({ path: join(evidence, 'serve-my-serving.png'), fullPage: true });
    await member.page.getByRole('button', { name: 'Post swap request' }).click();
    await member.page.getByText('Swap request posted.').waitFor();
    await member.page.getByRole('button', { name: 'Cancel swap' }).click();
    await member.page.getByText('Swap cancelled.').waitFor();
    console.log('PASS confirmed volunteer posts and cancels a coverage request');
    await member.page.goto(`${origin + schedule}&team=${teams.ushers}`);
    await member.page.locator('[aria-label="Monthly schedule"]').waitFor();
    assert.equal(await member.page.locator('select[name="team"]').inputValue(), teams.worship);
    assert.equal(await member.page.locator('[data-team="Ushers"]').count(), 0);
  } finally {
    await member.context.close();
  }
  const acceptedRoster = await serving(members.admin, 'snapshot', { start_date: month.start_date, end_date: month.end_date });
  assert.ok(acceptedRoster.assignments.some(row => row.id === browserRequestId && row.plan_id === plans[0].id
    && row.person_id === members.worshipMember.person && row.state === 'confirmed'));
  console.log(`PASS browser-created request ${browserRequestId} rendered its member email and was accepted from that email link`);

  const declining = await signIn(members.secondMember, myServing);
  try {
    await declining.page.getByRole('button', { name: /^Decline / }).click();
    await declining.page.getByRole('button', { name: /^Decline / }).waitFor({ state: 'hidden' });
  } finally {
    await declining.context.close();
  }
  const roster = await serving(members.admin, 'snapshot', { start_date: month.start_date, end_date: month.end_date });
  assert.ok(roster.assignments.some(row => row.person_id === members.secondMember.person && row.state === 'declined'));
  console.log('PASS second member declines and the persisted roster records a declined assignment');

  const leader = await signIn(members.worshipLeader, myServing);
  try {
    await leader.page.getByText('Serving request declined', { exact: true }).waitFor();
    assert.match(await leader.page.getByText(/Alex Brooks declined/).innerText(), /slot is open/);
    if (evidence) await leader.page.screenshot({ path: join(evidence, 'serve-decline-notice.png'), fullPage: true });
    await leader.page.goto(`${origin + schedule}&team=${teams.ushers}`);
    await leader.page.locator('[aria-label="Monthly schedule"]').waitFor();
    assert.equal(await leader.page.locator('[data-team="Ushers"]').count(), 0);
    assert.match(await leader.page.locator('[data-team="Worship"] [data-position="Sound"]').innerText(), /1 open of 1/);
    const attempt = await leader.page.evaluate(async ({ org, plan_id, position_id, person_id }) => {
      const result = await window.ChampionLifeAuth.client.rpc('serve_teams', {
        p_org: org, p_action: 'assign', p_payload: { plan_id, position_id, person_id, confirmed: true, acknowledged_warnings: [] },
      });
      return result.error?.code;
    }, { org, plan_id: plans[0].id, position_id: positions.greeter, person_id: members.usherMember.person });
    assert.equal(attempt, '42501');
  } finally {
    await leader.context.close();
  }
  console.log('PASS leader sees the decline notice and reopened position and cannot schedule another team');

  const family = await signIn(members.firstParent, `/family-hub.html?organization=${syntheticTenant}`);
  try {
    const upcoming = family.page.getByRole('heading', { name: 'Upcoming household serving', exact: true });
    await upcoming.waitFor();
    await family.page.getByText(/Riley Arden.*Keys/).waitFor();
    await family.page.getByText(/Casey Arden.*Vocals/).waitFor();
    const { page } = family;
    const editor = page.locator(`[data-allergy-profile-id="${members.worshipMember.person}"]`);
    const checkInLink = page.getByRole('link', { name: 'Classroom Check-In', exact: true });
    const myServingLink = page.getByRole('link', { name: 'My Serving', exact: true });
    assert.equal(await checkInLink.getAttribute('href'), `/classroom-check-in.html?organization=${org}`);
    assert.equal(await myServingLink.getAttribute('href'), myServing);
    const schedule = page.locator('.family-household > .family-serving li');
    const originalSchedule = await schedule.allInnerTexts();
    assert.ok(originalSchedule.some(entry => /Rowan Arden.*Vocals/.test(entry)));

    await editor.locator('summary').click();
    await editor.locator('[name="allergies"]').fill('Synthetic pecans');
    await editor.locator('[name="confirm_allergies"]').check();
    await editor.getByRole('button', { name: 'Save allergy information' }).click();
    await page.getByText('Rowan’s allergy information was saved.', { exact: true }).waitFor();
    assert.deepEqual(await schedule.allInnerTexts(), originalSchedule);

    // Re-enter with the same tenant UUID used by the Classroom return link.
    await page.goto(`${origin}/family-hub.html?organization=${org}`);
    await editor.locator('summary').click();
    assert.equal(await editor.locator('[name="allergies"]').inputValue(), 'Synthetic pecans');
    assert.deepEqual(await schedule.allInnerTexts(), originalSchedule);
    if (evidence) await page.screenshot({ path: join(evidence, 'serve-family-hub.png'), fullPage: true });
  } finally {
    await family.context.close();
  }
  console.log('PASS household browser preserves both parents’ and child’s upcoming serving after a child allergy edit and UUID return');
  await fixture.query('update private.serve_plans set starts_at=now() where id=$1', [plans[0].id]);
  const desk = await signIn(members.worshipLeader, schedule);
  try {
    const page = desk.page;
    await page.getByText('Volunteer check-in', { exact: true }).click();
    const arrive = page.getByRole('button', { name: 'Check in Riley Arden · Keys' });
    await arrive.click();
    await page.getByRole('button', { name: 'Undo check-in Riley Arden · Keys' }).click();
    await arrive.waitFor();
    assert.equal(await page.getByRole('button', { name: /Check in Morgan/ }).count(), 0);
    console.log('PASS leader marks and corrects volunteer attendance on their own service roster');
  } finally {
    await desk.context.close();
  }
  console.log(remote ? 'Verified hosted UI with disposable local SQL and isolated synthetic auth.' : 'Verified local UI with disposable SQL and isolated synthetic auth.');
} finally {
  await browser?.close();
  await fixture.db.close();
}
