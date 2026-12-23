// Exercise built guest pages with synthetic Auth, Turnstile, and API responses.
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const dist = fileURLToPath(new URL('../../dist/', import.meta.url));
const mime = {
  '.css': 'text/css', '.html': 'text/html', '.js': 'application/javascript',
  '.png': 'image/png', '.svg': 'image/svg+xml', '.webp': 'image/webp',
};
const org = { id: '40ab87ca-a6ab-48bb-ac43-54ad5e18290a', name: 'Champion Life', slug: 'champion-life' };
const user = { id: '266caf00-ee8c-41c5-a8a5-12dd37b8d886', email: 'workspace-user@example.test' };
const invited = { id: '325cf131-b8b8-419c-8ecc-cca70353a0a1', email: 'guest@example.test' };
const person = '91d65fed-259f-4009-a0bb-4075bcb38765';
const serviceDate = '2026-12-02';
const inviteRequest = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const dashboard = { guests: [], decisions: [], prayers: [], notifications: [] };
const requests = [];
const browserErrors = [];
const publicAttempts = new Map();

function syntheticClient(initialUser) {
  let session = initialUser && !sessionStorage.getItem('fixture-signed-out') ? { user: initialUser } : null;
  const listeners = new Set();
  window.supabase = { createClient: () => ({
    auth: {
      getSession: async () => ({ data: { session }, error: null }),
      onAuthStateChange(callback) {
        listeners.add(callback);
        return { data: { subscription: { unsubscribe: () => listeners.delete(callback) } } };
      },
      async signOut() {
        session = null;
        sessionStorage.setItem('fixture-signed-out', 'true');
        for (const callback of listeners) callback('SIGNED_OUT', null);
        return { error: null };
      },
    },
    async rpc(name, args) {
      const reply = await fetch('/fixture/rpc/' + name, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ args, user: session?.user.id }),
      });
      return reply.json();
    },
  }) };
}

function syntheticChallenge() {
  let renderOptions;
  window.turnstile = {
    render(_mount, options) {
      if (options.action !== 'guest_flow_submit') throw Error('Unexpected challenge action');
      renderOptions = options;
      queueMicrotask(() => options.callback('synthetic-turnstile-token'));
      return 'synthetic-widget';
    },
    remove() {},
    reset() { queueMicrotask(() => renderOptions.callback('synthetic-turnstile-token')); },
  };
  const callback = new URL(document.currentScript.src).searchParams.get('onload');
  if (callback) window[callback]();
}

function recordIntake(submission) {
  const { kind, payload, request_id, turnstile_token, bot_field } = submission;
  assert.match(request_id, inviteRequest);
  assert.equal(turnstile_token, 'synthetic-turnstile-token');
  assert.equal(bot_field, '');
  const { first_name, last_name, email, phone, message } = payload;
  if (kind === 'visit') dashboard.guests.push({
    person_id: person, first_name, last_name, email, phone,
    visit_classification: 'first', gift_received: false, last_visit_on: '2026-11-29',
  });
  else if (kind === 'decision') dashboard.decisions.push({
    id: request_id, name: `${first_name} ${last_name}`, decision: payload.decision,
    message, water_baptism_interest: payload.water_baptism_interest,
    created_at: '2026-12-02T19:00:00Z', task_id: request_id,
    task_status: 'open', assigned_to: 'Fixture Coordinator',
  });
  else if (kind === 'prayer') dashboard.prayers.push({
    id: request_id, name: payload.name, email, phone, message, created_at: '2026-12-02T19:00:00Z',
  });
  else assert.fail(`Unexpected public intake ${kind}`);
  return { accepted: true };
}

function rpc(name, { args, user: current }) {
  const tagged = current === user.id;
  if (name === 'staff_workspace_context') return { data: {
    organizations: tagged ? [org] : [], grants: tagged ? [{ organization_id: org.id, permission: 'people.read' }] : [],
  } };
  if (name === 'guest_team_context') return { data: tagged ? [org] : [] };
  if (name === 'classroom_checkin_context') {
    assert.equal(args, undefined);
    return { data: [] };
  }
  if (name === 'guest_flow_claim_dream_track') return { data: current === invited.id };
  assert(tagged, `Unscoped browser attempted ${name}`);
  assert.equal(args.p_org, org.id);
  if (name === 'people_workspace' && args.p_action === 'list') return { data: [] };
  if (name === 'guest_flow_dashboard') return { data: dashboard };
  assert.equal(name, 'guest_flow_action');
  assert.equal(args.p_person, person);
  if (args.p_action === 'visit') {
    assert.equal(args.p_payload.service_date, serviceDate);
    Object.assign(dashboard.guests[0], { visit_classification: 'second', last_visit_on: serviceDate });
  } else if (args.p_action === 'gift') {
    assert.equal(args.p_payload.received, true);
    dashboard.guests[0].gift_received = true;
  } else if (args.p_action === 'followup') {
    assert.match(args.p_payload.request_id, inviteRequest);
  } else assert.fail(`Unexpected guest action ${args.p_action}`);
  return { data: {
    saved: true, gift_received: dashboard.guests[0].gift_received,
    visit_classification: args.p_action === 'visit' ? 'second' : null,
  } };
}

const server = createServer(async (request, response) => {
  const pathname = new URL(request.url, 'http://localhost').pathname;
  try {
    if (request.method === 'POST') {
      const chunks = [];
      for await (const chunk of request) chunks.push(chunk);
      const data = JSON.parse(Buffer.concat(chunks).toString());
      requests.push({ pathname, data });
      let result;
      if (pathname === '/functions/v1/guest-flow-submit') {
        assert.equal(request.headers.apikey, 'sb_publishable_synthetic_only');
        const prior = publicAttempts.get(data.request_id);
        if (prior) {
          assert.deepEqual(data.payload, prior);
          result = { accepted: true };
        } else {
          result = recordIntake(data);
          publicAttempts.set(data.request_id, data.payload);
          // Exercise a response lost after the first visit has been saved.
          if (data.kind === 'visit') {
            response.writeHead(503, { 'Content-Type': 'application/json' }).end('{}');
            return;
          }
        }
      } else result = rpc(pathname.split('/').at(-1), data);
      response.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify(result));
      return;
    }
    assert.equal(request.method, 'GET');
    // Follow the same login rewrites as the deployed site.
    const rewrites = {
      '/discipleship-login.html': '/tenant-account-legacy.html',
      '/account/champion-life/sign-in': '/tenant-account-sign-in.html'
    };
    const file = resolve(dist, '.' + (rewrites[pathname] || pathname));
    if (!file.startsWith(resolve(dist) + sep)) throw Error('Outside the build directory');
    const bytes = await readFile(file);
    response.writeHead(200, { 'Content-Type': mime[extname(file)] || 'application/octet-stream' }).end(bytes);
  } catch (error) {
    if (request.method === 'POST') browserErrors.push(error.message);
    response.writeHead(request.method === 'POST' ? 500 : 404).end();
  }
});

async function browserContext(browser, origin, initialUser, viewport) {
  const context = await browser.newContext({ viewport, serviceWorkers: 'block' });
  await context.route('**/*', route => {
    const url = new URL(route.request().url());
    const javascript = { contentType: 'application/javascript' };
    if (url.origin === origin && url.pathname === '/assets/js/supabase-config.js') {
      const config = { url: origin, publishableKey: 'sb_publishable_synthetic_only', outreachSiteKey: '1x00000000000000000000AA' };
      return route.fulfill({ ...javascript, body: 'window.CHAMPION_LIFE_SUPABASE = ' + JSON.stringify(config) });
    }
    if (url.origin === origin && url.pathname === '/assets/js/guest-flow-config.js') {
      return route.fulfill({ ...javascript, body: 'window.CHAMPION_LIFE_GUEST_FLOW = { siteKey: "synthetic-guest-site-key" };' });
    }
    if (url.origin === 'https://cdn.jsdelivr.net' && url.pathname.startsWith('/npm/@supabase/supabase-js@')) {
      return route.fulfill({ ...javascript, body: `(${syntheticClient})(${JSON.stringify(initialUser)})` });
    }
    if (url.origin === 'https://challenges.cloudflare.com' && url.pathname === '/turnstile/v0/api.js') {
      return route.fulfill({ ...javascript, body: `(${syntheticChallenge})()` });
    }
    if (url.origin === origin) return route.continue();
    return route.abort();
  });
  context.on('page', page => page.on('pageerror', error => browserErrors.push(error.message)));
  return context;
}

async function open(page, origin, route) {
  assert.equal((await page.goto(origin + route))?.status(), 200, `Built route ${route}`);
}

async function submit(page, form, expectedStatus = 200) {
  const response = page.waitForResponse(reply => reply.url().endsWith('/functions/v1/guest-flow-submit') && reply.request().method() === 'POST');
  await form.getByRole('button', { name: /submit|send|sign up/i }).click();
  assert.equal((await response).status(), expectedStatus);
}

async function action(page, button, name) {
  const response = page.waitForResponse(reply => reply.url().endsWith('/fixture/rpc/guest_flow_action') && reply.request().postDataJSON().args.p_action === name);
  await button.click();
  assert.equal((await response).status(), 200);
}

async function fill(form, fields) {
  for (const [name, value] of Object.entries(fields)) await form.locator(`[name="${name}"]`).fill(value);
}

let browser;
try {
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const origin = `http://127.0.0.1:${server.address().port}`;
  browser = await chromium.launch({ executablePath: process.env.TEST_CHROMIUM_BIN });
  const publicContext = await browserContext(browser, origin, null, { width: 390, height: 844 });
  const publicPage = await publicContext.newPage();
  await open(publicPage, origin, '/guest-visit-connection-card.html');
  await publicPage.getByRole('heading', { name: 'Connection Card', exact: true }).waitFor();
  const visit = publicPage.locator('[data-guest-flow="visit"]');
  const contact = { first_name: 'Fixture', last_name: 'Guest', email: 'guest@example.test', phone: '+18505550123' };
  await fill(visit, contact);
  await visit.locator('[name="communications_consent"]').check();
  await submit(publicPage, visit, 503);
  await publicPage.getByText(/could not confirm your submission/i).waitFor();
  await submit(publicPage, visit);
  await publicPage.getByRole('heading', { name: 'Thanks for connecting with us.' }).waitFor();
  assert.deepEqual(requests.at(-1).data.payload, { ...contact, communications_consent: true });
  assert.equal(requests[0].data.request_id, requests[1].data.request_id);
  assert.equal(dashboard.guests.length, 1);

  await open(publicPage, origin, '/decision-card.html');
  const decision = publicPage.locator('[data-guest-flow="decision"]');
  await fill(decision, { ...contact, message: 'Fixture decision' });
  await decision.locator('[name="decision"][value="Salvation"]').check();
  await submit(publicPage, decision);
  await publicPage.waitForURL('**/getting-a-grip.html');

  await open(publicPage, origin, '/prayer.html#prayer-request');
  const prayer = publicPage.locator('[data-guest-flow="prayer"]');
  await fill(prayer, { name: 'Fixture Prayer', message: 'Fixture prayer request' });
  await submit(publicPage, prayer);
  await publicPage.getByRole('heading', { name: 'Your prayer request was received.' }).waitFor();
  assert.deepEqual(requests.map(request => request.data.kind), ['visit', 'visit', 'decision', 'prayer']);
  await publicContext.close();
  console.log('PASS public guest, decision and prayer forms use the native gateway; an uncertain visit retries with the same request ID');

  const staffContext = await browserContext(browser, origin, user, { width: 1440, height: 1000 });
  const staffPage = await staffContext.newPage();
  await open(staffPage, origin, '/staff-people.html');
  const navigation = staffPage.getByRole('navigation', { name: 'Staff Workspace' });
  const guestLink = navigation.getByRole('link', { name: 'Guest Team' });
  await guestLink.waitFor();
  assert.equal(await navigation.getByRole('link', { name: 'Classroom Check-In' }).count(), 0);
  await guestLink.click();
  await staffPage.waitForURL('**/staff-guests.html');
  for (const group of ['First-Time Guests', 'Second-Time Guests', 'Decision Cards', 'Prayer Requests']) {
    await staffPage.getByRole('heading', { name: group, exact: true }).waitFor();
  }
  await staffPage.locator('#first-time').getByText('Fixture Guest', { exact: true }).waitFor();
  await staffPage.locator('#decision-cards').getByText('Fixture decision', { exact: true }).waitFor();
  await staffPage.locator('#decision-cards').getByText('Assigned to Fixture Coordinator', { exact: true }).waitFor();
  await staffPage.locator('#prayer-requests').getByText('Fixture prayer request', { exact: true }).waitFor();
  await staffPage.locator('#first-time').getByLabel('Service date').fill(serviceDate);
  await action(staffPage, staffPage.getByRole('button', { name: 'Record return visit', exact: true }), 'visit');
  const secondVisit = staffPage.locator('#second-time');
  await secondVisit.getByText('Fixture Guest', { exact: true }).waitFor();
  await secondVisit.getByLabel('Gift received', { exact: true }).check();
  await action(staffPage, secondVisit.getByRole('button', { name: 'Save gift status', exact: true }), 'gift');
  await action(staffPage, secondVisit.getByRole('button', { name: 'Send follow-up and Dream Track invite', exact: true }), 'followup');
  assert.equal(dashboard.guests[0].gift_received, true);
  await staffPage.getByRole('button', { name: 'Log Out' }).click();
  await staffPage.waitForURL(url => url.pathname === '/account/champion-life/sign-in' &&
    url.searchParams.get('next') === '/staff-people.html');
  assert.equal(await staffPage.getByText('Fixture prayer request', { exact: true }).count(), 0);
  await staffContext.close();
  console.log('PASS the People workspace opens four guest groups with the existing session, permits guest actions, and signs out through the shared login');

  const member = { ...user, id: '43b85524-5fc1-4672-95e3-b82a4872545c' };
  const memberContext = await browserContext(browser, origin, member, { width: 390, height: 844 });
  const memberPage = await memberContext.newPage();
  const staffRequests = requests.length;
  await open(memberPage, origin, '/staff-guests.html');
  await memberPage.getByText(/access unavailable|guest team access|do not have access|not have guest/i).first().waitFor();
  assert.equal(await memberPage.getByText('Fixture Guest', { exact: true }).count(), 0);
  assert.equal(await memberPage.locator('nav a[href^="staff-guests.html"]').isVisible(), false);
  assert(!requests.slice(staffRequests).some(request => request.pathname.endsWith('/guest_flow_dashboard')));
  assert.deepEqual(browserErrors, []);
  await memberContext.close();
  console.log('PASS a signed-in untagged member cannot expose the guest workspace or request its records');

  const signedOut = await browserContext(browser, origin, null, { width: 390, height: 844 });
  const signedOutPage = await signedOut.newPage();
  await open(signedOutPage, origin, '/staff-guests.html#prayer-requests');
  const signIn = signedOutPage.getByRole('link', { name: 'Sign in to your workspace' });
  await signIn.waitFor();
  const login = new URL(await signIn.getAttribute('href'), origin);
  assert.equal(login.pathname, '/discipleship-login.html');
  assert.equal(login.searchParams.get('next'), '/staff-guests.html#prayer-requests');
  assert.equal(await signedOutPage.getByText('Fixture prayer request', { exact: true }).count(), 0);
  await signedOut.close();
  console.log('PASS signed-out dashboard uses the shared login with a return path to the requested group');

  const invitedContext = await browserContext(browser, origin, invited, { width: 390, height: 844 });
  const invitedPage = await invitedContext.newPage();
  await open(invitedPage, origin, '/guest-dream-track.html');
  await invitedPage.getByRole('button', { name: 'Join Dream Track' }).click();
  const startDreamTrack = invitedPage.getByRole('link', { name: 'Start Dream Track' });
  await startDreamTrack.waitFor();
  assert.equal(new URL(await startDreamTrack.getAttribute('href'), origin).pathname, '/dream-track.html');
  await invitedContext.close();
  assert.deepEqual(browserErrors, []);
  console.log('PASS invited guest uses the same account to join and open Dream Track');
} finally {
  await browser?.close();
  await new Promise(resolveClose => server.close(resolveClose));
}
