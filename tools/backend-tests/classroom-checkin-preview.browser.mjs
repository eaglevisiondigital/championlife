// Exercises the actual candidate pages against a disposable database. No provider
// calls, deliveries, browser traces, location trails or real accounts are used.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { readFile, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { dirname, extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { runInNewContext } from 'node:vm';
import { JSDOM } from 'jsdom';
import { chromium } from 'playwright';
import { handleGuestIntake } from '../../supabase/functions/_shared/guest-intake.mjs';
import {
  createClassroomPreviewFixture, verifyPreviewMigrationPrerequisite,
  organization, otherOrganization, household, otherHousehold, people, users, campuses, stations, sessions, rooms,
} from './classroom-checkin-preview.fixture.mjs';

const dist = fileURLToPath(new URL('../../dist/', import.meta.url));
const hosted = process.env.CLASSROOM_PREVIEW_URL;
const alias = process.env.CLASSROOM_PREVIEW_ALIAS;
const base = process.env.CLASSROOM_PROOF_BASE_SHA || 'origin/main';
if (hosted && !/^https:\/\/[a-f0-9]{24}--championlifechurch\.netlify\.app\/?$/.test(hosted)) {
  throw new Error('CLASSROOM_PREVIEW_URL must be the immutable Netlify candidate permalink.');
}
if (alias && (!hosted || !/^https:\/\/deploy-preview-[1-9][0-9]*--championlifechurch\.netlify\.app\/?$/.test(alias))) {
  throw new Error('CLASSROOM_PREVIEW_ALIAS must be the PR’s Netlify URL and requires its immutable permalink.');
}
const outputs = [];
const syntheticBackend = 'https://classroom-checkin-proof.invalid';
const otp = '624179';
const redirectCodes = new Set([301, 302, 303, 307, 308]);
const contentTypes = {
  '.css': 'text/css', '.html': 'text/html', '.js': 'application/javascript', '.mjs': 'application/javascript',
  '.json': 'application/json', '.jpg': 'image/jpeg', '.png': 'image/png', '.svg': 'image/svg+xml', '.webp': 'image/webp',
};
const artifact = process.env.CLASSROOM_PROOF_OUTPUT;
const geofenceBoundary = 0.5 * 180 / (Math.PI * 3958.7613);
const staffPage = '/staff-classroom-check-in.html';
const parentPage = '/classroom-check-in.html';
const importPage = '/staff-classroom-import.html';
const roomConfigurationPath = 'assets/js/classroom-checkin-room-configuration.js';
const catalog = { window: {} };
runInNewContext(await readFile(resolve(dist, roomConfigurationPath), 'utf8'), catalog);
const championArtwork = catalog.window.ClassroomCheckinTenantArtwork['champion-life'];
const logoAssets = championArtwork?.labelLogos ?? {};
const ownerLogosAvailable = Boolean(logoAssets.lion && logoAssets.crown);
const labelConfiguration = {
  'champion-life': championArtwork,
  'synthetic-classroom-preview': championArtwork,
};

// Ordinary previews use the tenant sign-in routes. Only dedicated Kids
// previews publish a standalone password page and discipleship login.
const redirects = await readFile(resolve(dist, '_redirects'), 'utf8');
const tenantLogin = redirects.includes('/discipleship-login.html /tenant-account-legacy.html 200!');
const localSignInRoutes = new Map();
if (tenantLogin) {
  for (const path of ['/discipleship-login.html', '/account/champion-life/sign-in', '/staff-finish-signup.html']) {
    const line = redirects.split('\n').find(rule => rule.startsWith(path + ' '));
    const [, destination, status] = line.trim().split(/\s+/);
    assert.match(status, /^200!?$/);
    localSignInRoutes.set(path, destination);
  }
}

const server = createServer(async (request, response) => {
  const target = new URL(request.url, 'http://127.0.0.1');
  const relative = localSignInRoutes.get(target.pathname) ??
    (target.pathname.endsWith('/') ? `${target.pathname}index.html` : target.pathname);
  const path = resolve(dist, '.' + relative);
  if (!['GET', 'HEAD'].includes(request.method) || !path.startsWith(resolve(dist) + sep)) {
    response.writeHead(404).end();
    return;
  }
  try {
    const data = await readFile(path);
    response.writeHead(200, { 'Content-Type': contentTypes[extname(path)] || 'application/octet-stream' }).end(data);
  } catch {
    response.writeHead(404).end();
  }
});
const isStatic = path => !/^\/(?:\.|api\/|rest\/|functions\/|auth\/)/i.test(path);

function browserSdk(user, project, initialSession) {
  const key = 'classroom-preview-disposable-session';
  let session = initialSession || JSON.parse(sessionStorage.getItem(key) || 'null');
  const listeners = new Set();
  const event = name => listeners.forEach(callback => callback(name, session));
  async function post(path, payload, token) {
    const headers = { 'Content-Type': 'application/json' };
    if (token) headers.Authorization = 'Bearer ' + token;
    const response = await fetch(project + path, { method: 'POST', headers, body: JSON.stringify(payload) });
    const body = await response.json();
    return { data: response.ok ? body : null, error: response.ok ? null : body };
  }
  const auth = {
    initialize: async () => ({ error: null }),
    getSession: async () => ({ data: { session }, error: null }),
    async setSession({ access_token, refresh_token }) {
      if (session?.access_token !== access_token || session?.refresh_token !== refresh_token) {
        return { error: { message: 'Unknown fixture session' } };
      }
      return { data: { session }, error: null };
    },
    getUser: async () => ({ data: { user: session?.user ?? null }, error: null }),
    onAuthStateChange(callback) {
      listeners.add(callback);
      queueMicrotask(() => {
        if (listeners.has(callback)) callback('INITIAL_SESSION', session);
      });
      return { data: { subscription: { unsubscribe: () => listeners.delete(callback) } } };
    },
    signInWithOtp: payload => post('/auth/v1/otp', payload),
    async verifyOtp(payload) {
      const response = await post('/auth/v1/verify', payload);
      if (response.data?.session?.user.id === user?.id) {
        session = response.data.session;
        sessionStorage.setItem(key, JSON.stringify(session));
        event('SIGNED_IN');
      }
      return response;
    },
    async signOut() {
      session = null;
      sessionStorage.removeItem(key);
      event('SIGNED_OUT');
      return { error: null };
    },
  };
  window.supabase = {
    createClient: () => ({
      auth,
      rpc: (name, parameters = {}) => post('/rest/v1/rpc/' + name, parameters, session?.access_token),
    }),
  };
}

const htmlBooleans = new Set(['allowfullscreen', 'async', 'autofocus', 'autoplay', 'checked', 'controls', 'default', 'defer',
  'disabled', 'formnovalidate', 'hidden', 'inert', 'ismap', 'loop', 'multiple', 'muted', 'nomodule', 'novalidate',
  'open', 'playsinline', 'readonly', 'required', 'reversed', 'selected']);
const aliasOrigin = alias ? new URL(alias).origin : null;
const netlifyPreviewFooter = alias ? new RegExp([
  String.raw`(</html>\r?\n)<div data-netlify-deploy-id="${new URL(hosted).hostname.split('--')[0]}"`,
  String.raw` data-netlify-site-id="2b2af9ba-7001-4e96-9aef-44f012cc4397" data-vcs="github" style="position:fixed">\r?\n`,
  String.raw`  <!-- This div is automatically inserted by Netlify for all Deploy Preview URLs\. -->\r?\n`,
  String.raw`  <script async src="/\.netlify/scripts/cdp"></script>\r?\n</div>\s*$`,
].join('')) : null;

function htmlFingerprint(html, filename) {
  const base = new URL(`https://preview-content.invalid/${filename}`);
  const dom = new JSDOM(html.toString(), { url: base.href });
  const digest = createHash('sha256');
  function hash(node) {
    digest.update(JSON.stringify([node.nodeType, node.namespaceURI, node.nodeName, node.nodeValue,
      node.publicId, node.systemId]));
    if (node.attributes) {
      for (const attribute of Array.from(node.attributes).sort((a, b) => a.name.localeCompare(b.name))) {
        let value = attribute.value;
        if (node.namespaceURI === 'http://www.w3.org/1999/xhtml' && htmlBooleans.has(attribute.name)) value = '';
        if (['href', 'src', 'action'].includes(attribute.name) && value) {
          const target = new URL(value, base);
          if (target.origin === base.origin) {
            // Netlify Pretty URLs rewrite links, preserving the route and query.
            const path = target.pathname.replace(/\/index\.html$/, '/').replace(/\.html$/, '').replace(/\/$/, '');
            value = (path || '/') + target.search + target.hash;
          }
        }
        digest.update(JSON.stringify([attribute.name, attribute.namespaceURI, value]));
      }
    }
    for (const child of node.childNodes) hash(child);
    if (node.content?.nodeType === 11) hash(node.content);
    digest.update('\0');
  }
  try {
    hash(dom.window.document);
    return digest.digest('hex');
  } finally {
    dom.window.close();
  }
}

function assertServedAsset(actual, expected, file, description, servingOrigin) {
  if (actual.equals(expected)) return;
  if (file.endsWith('.html')) {
    // The stable Netlify alias appends its feedback toolbar after the document.
    const appHtml = netlifyPreviewFooter && servingOrigin === aliasOrigin
      ? actual.toString().replace(netlifyPreviewFooter, '$1') : actual;
    assert.equal(htmlFingerprint(appHtml, file), htmlFingerprint(expected, file), description);
  } else {
    assert.equal(createHash('sha256').update(actual).digest('hex'), createHash('sha256').update(expected).digest('hex'), description);
  }
}

const hostedConfigs = [];
async function verifyHostedAssets(origin) {
  for (const filename of [
    'assets/js/supabase-config.js', 'classroom-check-in.html', 'staff-classroom-check-in.html', 'family-hub.html',
    'classroom-kiosk.html', 'assets/css/classroom-checkin-kiosk.css', 'assets/js/classroom-checkin-kiosk.js',
    'assets/css/classroom-checkin.css', 'assets/css/classroom-checkin-family.css',
    'assets/js/classroom-checkin-staff.js', 'assets/js/classroom-checkin-family.js', 'assets/js/classroom-checkin-geofence.js',
    'assets/js/classroom-checkin-profile.js', 'assets/js/family-hub.js',
    'assets/js/classroom-checkin-import.js', 'assets/js/classroom-checkin-print.js', 'assets/js/classroom-checkin-qr.js',
    roomConfigurationPath, 'assets/js/vendor/qrcode-generator.js',
    ...(tenantLogin ? ['assets/js/tenant-account-sign-in.js', 'assets/js/tenant-account-legacy.js', 'assets/js/tenant-account-password.js',
      'assets/js/tenant-account-routing.js'] : ['assets/js/staff-finish-signup.js']),
    'assets/js/staff-sections.js', 'assets/css/staff-sections.css',
    ...Object.values(logoAssets).map(path => path.slice(1)),
    ...Object.values(championArtwork.screenLogos).map(path => path.slice(1)),
  ]) {
    const url = new URL('/' + filename, origin);
    const response = await fetch(url, { redirect: 'error', signal: AbortSignal.timeout(12000) });
    assert.equal(response.status, 200, `Immutable preview serves ${filename}`);
    // Netlify supplies this file per deployment. Read only the public project
    // reference, without executing the downloaded script or logging the key.
    if (filename === 'assets/js/supabase-config.js') {
      const source = await response.text();
      const config = source.match(/^window\.CHAMPION_LIFE_SUPABASE\s*=\s*(\{.*\}|null);$/m)?.[1];
      let projectRef;
      try {
        const url = config && JSON.parse(config)?.url;
        projectRef = url?.match(/^https:\/\/([a-z0-9]{20})\.supabase\.co$/)?.[1] ?? null;
      } catch {
        throw new Error('Preview public configuration is malformed.');
      }
      hostedConfigs.push({ origin, projectRef });
      if (aliasOrigin === 'https://deploy-preview-265--championlifechurch.netlify.app') {
        assert.equal(projectRef, 'eoaewbocjejdiljemoht', 'Draft PR #265 must serve its isolated Supabase configuration');
      }
      continue;
    }
    assertServedAsset(Buffer.from(await response.arrayBuffer()), await readFile(resolve(dist, filename)), filename,
      `Preview asset ${filename} from ${origin} matches this candidate`, origin);
  }
  if (tenantLogin) {
    for (const [path, destination] of localSignInRoutes) {
      const response = await fetch(new URL(path, origin), { redirect: 'error', signal: AbortSignal.timeout(12000) });
      assert.equal(response.status, 200, `Preview serves ${path}`);
      const file = destination.slice(1);
      assertServedAsset(Buffer.from(await response.arrayBuffer()), await readFile(resolve(dist, file)), file,
        `Preview route ${path} serves ${destination}`, origin);
    }
    return;
  }
  const path = '/staff-finish-signup.html';
  const response = await fetch(new URL(path, origin), { redirect: 'error', signal: AbortSignal.timeout(12000) });
  assert.equal(response.status, 200, 'Immutable preview serves the staff password page');
  const local = new JSDOM(await readFile(resolve(dist, path.slice(1)), 'utf8'));
  const deployed = new JSDOM(await response.text());
  try {
    for (const selector of [
      '#staff-finish-password-form', '#staff-finish-signin-form', 'meta[name="referrer"]',
      'meta[http-equiv="Content-Security-Policy"]', 'script[src="assets/js/staff-finish-signup.js"]',
    ]) {
      assert.ok(local.window.document.querySelector(selector), `Candidate password page contains ${selector}`);
      assert.equal(deployed.window.document.querySelector(selector)?.outerHTML,
        local.window.document.querySelector(selector).outerHTML, `Deployed password page matches ${selector}`);
    }
  } finally {
    local.window.close();
    deployed.window.close();
  }
}

let dbFixture;
let browser;
let origin;
let proofError;
const contexts = new Set();
const signIns = [];
const apiRequests = [];
const apiErrors = [];

async function open(profile, { signIn, geolocation, simulatedCamera = false } = {}) {
  const context = await browser.newContext({
    serviceWorkers: 'block', viewport: simulatedCamera ? { width: 1024, height: 768 } : { width: 1350, height: 900 },
    ...(geolocation ? { geolocation, permissions: ['geolocation'] } : {}),
  });
  contexts.add(context);
  await context.addInitScript(() => {
    window.kidsPrintCalls = 0;
    window.print = () => { window.kidsPrintCalls++; };
  });
  if (simulatedCamera) await context.addInitScript(() => {
    // Supply a decoded QR to the real camera handler in headless Chromium.
    // The fixture never connects to a camera or printer.
    window.classroomTestScan = null;
    window.BarcodeDetector = class {
      async detect() {
        const rawValue = window.classroomTestScan;
        window.classroomTestScan = null;
        return rawValue ? [{ rawValue }] : [];
      }
    };
    navigator.mediaDevices.getUserMedia = async () => new MediaStream();
    HTMLMediaElement.prototype.play = async () => {};
  });
  const user = users[profile] ?? null;
  // seedPeople inserts a confirmed email for each disposable account.
  const session = user && { user: { ...user, email_confirmed_at: new Date().toISOString() }, access_token: 'synthetic-' + randomUUID(), refresh_token: randomUUID() };
  let requestedOtp = false;
  let verified = Boolean(user && !signIn);
  const headers = { 'Access-Control-Allow-Origin': origin };
  await context.route('**/*', async route => {
    const request = route.request();
    const target = new URL(request.url());
    const json = (body, status = 200) => route.fulfill({ status, json: body, headers });
    if (target.origin === 'https://cdn.jsdelivr.net' && target.pathname === '/npm/@supabase/supabase-js@2') {
      return route.fulfill({ contentType: 'application/javascript',
        body: `(${browserSdk})(${JSON.stringify(user)}, ${JSON.stringify(syntheticBackend)}, ${JSON.stringify(verified ? session : null)});` });
    }
    if (target.origin === origin && target.pathname === '/assets/js/supabase-config.js') {
      return route.fulfill({ contentType: 'application/javascript',
        body: `window.CHAMPION_LIFE_SUPABASE = ${JSON.stringify({ url: syntheticBackend, publishableKey: 'sb_publishable_SYNTHETIC_ONLY' })};` });
    }
    if (profile !== 'kiosk' && target.origin === origin && target.pathname === '/' + roomConfigurationPath) {
      return route.fulfill({ contentType: 'application/javascript',
        body: `window.ClassroomCheckinTenantArtwork = ${JSON.stringify(labelConfiguration)};
          window.ClassroomCheckinTenantTimeZones = { 'synthetic-classroom-preview': 'America/Chicago' };` });
    }
    if (target.origin === syntheticBackend) {
      if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: {
        ...headers, 'Access-Control-Allow-Methods': 'POST', 'Access-Control-Allow-Headers': 'content-type, authorization',
      } });
      if (request.method() !== 'POST') return route.abort();
      const payload = request.postDataJSON();
      if (target.pathname === '/auth/v1/otp' && signIn && !verified && payload.email === user.email) {
        requestedOtp = true;
        return json({});
      }
      if (target.pathname === '/auth/v1/verify' && requestedOtp && !verified &&
          payload.email === user.email && payload.token === otp && payload.type === 'email') {
        verified = true;
        signIns.push(profile);
        return json({ session });
      }
      const kiosk = profile === 'kiosk' && target.pathname === '/rest/v1/rpc/classroom_kiosk' &&
        !request.headers().authorization;
      if (!kiosk && (!target.pathname.startsWith('/rest/v1/rpc/') || !verified ||
          request.headers().authorization !== 'Bearer ' + session?.access_token)) {
        return json({ code: '42501', message: 'Synthetic session required' }, 403);
      }
      const name = target.pathname.split('/').at(-1);
      apiRequests.push({ profile, name, action: payload?.p_action, keys: Object.keys(payload?.p_payload || {}) });
      try {
        return json(await dbFixture.rpc(profile, name, payload, kiosk ? 'anon' : 'authenticated'));
      } catch (error) {
        apiErrors.push({ profile, name, action: payload.p_action, code: error.code, message: error.message });
        return json({ code: error.code || 'test_failure', message: error.message }, error.code === '42501' ? 403 : 400);
      }
    }
    if (target.origin === origin && target.pathname === '/.netlify/functions/guest-intake' && request.method() === 'POST') {
      const reply = await handleGuestIntake(new Request(request.url(), { method: 'POST', headers: request.headers(), body: request.postData() }), {
        url: syntheticBackend, key: 'synthetic-fixture-connection-card-key', expectedOrigin: origin, syntheticOnly: true,
        fetcher: async (rpcUrl, options) => {
          try {
            return Response.json(await dbFixture.rpc(null, rpcUrl.pathname.split('/').at(-1), JSON.parse(options.body), 'service_role'));
          } catch (error) {
            return Response.json({ code: error.code, message: error.message }, { status: 400 });
          }
        },
      });
      return route.fulfill({ status: reply.status, headers: Object.fromEntries(reply.headers), body: Buffer.from(await reply.arrayBuffer()) });
    }
    if (target.origin === origin && ['/api/youtube-live', '/.netlify/functions/youtube-live'].includes(target.pathname)) {
      return json({ isLive: false, videoId: null });
    }
    if (target.origin !== origin || !isStatic(target.pathname) || !['GET', 'HEAD'].includes(request.method())) return route.abort();
    let next = target;
    for (let hop = 0; hop < 4; hop++) {
      const response = await route.fetch({ url: next.href, maxRedirects: 0 });
      if (!redirectCodes.has(response.status())) return route.fulfill({ response });
      next = new URL(response.headers().location, next);
      if (next.origin !== origin || !isStatic(next.pathname)) break;
    }
    return route.abort();
  });
  const page = await context.newPage();
  page.setDefaultTimeout(10000);
  // A hosted sign-in navigates twice and can still be loading the station's
  // scripts after the auth callback. Give navigation its own network budget.
  if (hosted) page.setDefaultNavigationTimeout(45000);
  if (signIn) {
    const url = new URL(signIn, origin);
    await page.goto(new URL('/discipleship-login.html?' + new URLSearchParams({ next: url.pathname + url.search }), origin).href);
    if (tenantLogin) await page.waitForURL(u => u.pathname === '/account/champion-life/sign-in');
    if (tenantLogin) await page.locator('#open-email-sign-in').click();
    await page.getByRole('textbox', { name: /^Email address$/i }).fill(user.email);
    await page.getByRole('button', { name: tenantLogin ? 'Email me a sign-in code' : 'Send My Sign-In Code', exact: true }).click();
    await page.getByRole('textbox', { name: /^Sign-in code$/i }).fill(otp);
    await page.getByRole('button', { name: /^Sign in$/i }).click();
    await page.waitForURL(url.href);
    assert(verified);
  }
  return page;
}

const path = (url, params = {}) => `${url}?${new URLSearchParams(params)}`;
const launch = (page, destination) => page.goto(new URL(destination, origin).href);
const roster = (page, name) => page.locator('article[data-attendance-id]').filter({
  has: page.getByRole('heading', { name, exact: true }),
});
const selectedStation = (station, session) => path(staffPage, { organization, station, session });
const stationSearchLabel = 'Last name, email, or phone';
const staff = (profile, action, payload) => dbFixture.rpc(profile, 'classroom_checkin_staff', {
  p_organization: organization, p_action: action, p_payload: payload,
});
const parent = (action, payload = {}) => dbFixture.rpc('parent', 'classroom_checkin_family', {
  p_organization: organization, p_action: action, p_payload: payload,
});
const at = (station, session, other = {}) => ({ station_id: station, session_id: session, ...other });
const order = (childIds, roomId) => childIds.map(participant_id => ({ participant_id, room_id: roomId }));
const family = children => ({ household_id: household, checkin_contact_id: people.parent, participants: children });
const parentOrder = (session, childIds, room, printMode) => ({
  household_id: household, session_id: session, participants: order(childIds, room), print_mode: printMode,
});

async function mark(items, evidence, verify) {
  try {
    await verify();
    for (const item of [].concat(items)) outputs.push({ item, verdict: 'PROVEN', evidence });
  } catch (error) {
    for (const item of [].concat(items)) outputs.push({ item, verdict: 'DEFECT', evidence, failure: error.message });
    process.stderr.write(`${[].concat(items).join(', ')}: ${error.message.split('\n', 1)[0]}\n`);
  }
}

function block(items, evidence) {
  for (const item of [].concat(items)) outputs.push({ item, verdict: 'BLOCKED', evidence });
}

async function capture(page, name, focus) {
  if (!artifact) return;
  const path = artifact.replace(/(?:\.json)?$/, '-' + name);
  await page.screenshot({ path: path + '.png', fullPage: true, animations: 'disabled' });
  if (!focus) return;
  const options = { path: path + '-detail.png', animations: 'disabled' };
  if (!await page.locator('.portal-dock:visible').count() || await focus.evaluate(node => !!node.closest('dialog'))) {
    return focus.screenshot(options);
  }
  // Keep the original full page. For the staff detail only, center the panel
  // between the fixed navigation bars and restore the original viewport.
  const viewport = page.viewportSize();
  const scroll = await page.evaluate(() => scrollY);
  const height = Math.max(viewport.height, Math.ceil((await focus.boundingBox()).height) + 240);
  try {
    if (height !== viewport.height) await page.setViewportSize({ ...viewport, height });
    await focus.evaluate(node => node.scrollIntoView({ block: 'center', behavior: 'instant' }));
    await focus.screenshot(options);
  } finally {
    if (height !== viewport.height) await page.setViewportSize(viewport);
    await page.evaluate(top => scrollTo({ top, behavior: 'instant' }), scroll);
  }
}

async function pdf(page, verify, { file, pageCount } = {}) {
  const surface = page.locator('.classroom-print-surface');
  await surface.waitFor({ state: 'attached' });
  await page.waitForFunction(() => window.kidsPrintCalls > 0 && document.body.classList.contains('classroom-printing'));
  try {
    await page.emulateMedia({ media: 'print' });
    await surface.waitFor({ state: 'visible' });
    await verify(surface);
    const printOutput = await page.pdf({ printBackground: true, preferCSSPageSize: true });
    assert.equal(printOutput.subarray(0, 5).toString(), '%PDF-');
    assert(printOutput.length > 3000, 'Browser rendered print content');
    if (pageCount) assert.equal((printOutput.toString('latin1').match(/\/Type\s*\/Page\b/g) || []).length, pageCount);
    if (file && artifact) {
      const environment = hosted ? 'hosted' : 'local';
      await writeFile(resolve(dirname(artifact), `classroom-${environment}-${file}`), printOutput);
    }
  } finally {
    await page.emulateMedia({ media: 'screen' });
    await page.evaluate(() => window.dispatchEvent(new Event('afterprint')));
  }
}

async function continueHousehold(card) {
  await card.getByRole('button', { name: 'Continue', exact: true }).click();
  await card.getByLabel('Check-In Contact', { exact: true }).waitFor();
  return card;
}

async function confirmCheckIn(page) {
  await page.getByRole('heading', { name: 'Review Labels', exact: true }).waitFor();
  assert.equal(await page.locator('.classroom-print-surface').count(), 0);
  await page.getByRole('button', { name: 'Check In and Print', exact: true }).click();
}

async function printReviewedLabels(page) {
  const print = page.getByRole('button', { name: 'Print Labels', exact: true });
  await print.waitFor();
  assert.equal(await page.locator('.classroom-print-surface').count(), 0);
  assert(await page.getByRole('button', { name: 'Done / Next Family', exact: true }).isDisabled());
  await print.click();
}

async function settleCheckout(page, session, child, pickup, code) {
  const row = roster(page, child);
  await row.getByText('Verify checkout', { exact: true }).click();
  await row.getByLabel('Checkout contact', { exact: true }).selectOption(pickup);
  await row.getByLabel('Security code or QR scan').fill(code);
  await row.getByRole('button', { name: 'Complete checkout', exact: true }).click();
  await row.locator('[data-state=checked_out]').waitFor();
  assert.equal((await staff('volunteer', 'roster', at(stations.classroom, session)))
    .find(item => item.name === child).checked_out_by, users.volunteer.id);
}

async function regressions() {
  const page = await open();
  await launch(page, '/connection-card.html');
  await page.locator('[name="firstName"]').fill('Synthetic');
  await page.locator('[name="lastName"]').fill('Kids Preview Regression');
  await page.locator('[name="email"]').fill('guest-preview+classroom-regression@example.invalid');
  await page.locator('[name="localArea"]').selectOption('Yes');
  await page.locator('#connection-card-form button[type="submit"]').click();
  await page.locator('#connection-card-confirmation').waitFor();
  await launch(page, '/watch.html');
  await page.getByRole('heading', { name: /A Place To Worship/i }).waitFor();
  await page.getByRole('heading', { name: /Bible \/ Scripture Reader/i }).waitFor();
  await page.locator('#bible-passage').getByText(/In the beginning was the Word/i).waitFor();
  await launch(page, '/sermon-notes.html');
  await page.getByRole('heading', { name: 'Sermon Notes', exact: true }).waitFor();
  const booklet = await page.getByRole('link', { name: /open the sermon notes directly/i }).getAttribute('href');
  const archive = await page.getByRole('link', { name: /Open Light Be — Part Three/i }).getAttribute('href');
  await launch(page, booklet);
  await page.getByRole('heading', { name: 'Be It Unto Me', level: 1, exact: true }).waitFor();
  await page.getByRole('heading', { name: /Say It Tonight/i }).waitFor();
  await launch(page, '/sermon-notes.html');
  const december13 = await page.getByRole('link', { name: 'Open When Jesus Showed Up' }).getAttribute('href');
  await launch(page, december13);
  await page.getByRole('heading', { name: /When Jesus Showed Up/i, level: 1 }).waitFor();
  await page.getByRole('heading', { name: /Join the Joy/i }).waitFor();
  await launch(page, archive);
  assert.match(await page.locator('#counter').innerText(), /^cover$/i);
  await page.locator('#nextBtn').click();
  await page.waitForFunction(() => !/^cover$/i.test(document.querySelector('#counter').textContent));
  await launch(page, '/outreach.html');
  await page.getByRole('heading', { name: /reaching the lost/i }).waitFor();
  await page.getByRole('heading', { name: 'Minden, Louisiana', exact: true }).waitFor();
  await launch(page, '/outreach-register.html');
  await page.getByRole('heading', { name: 'Outreach Registration', exact: true }).waitFor();
}

async function verifyGeofence() {
  const { db } = dbFixture;
  const stored = (await db.query(`select geofence_address,latitude::float8,longitude::float8,radius_miles::float8,time_zone
    from private.classroom_campuses where organization_id=$1 and id=$2`, [organization, campuses.main])).rows[0];
  assert.deepEqual(stored, { geofence_address: '650 Denton Boulevard NW, Fort Walton Beach, FL 32547',
    latitude: 30.439878, longitude: -86.624367, radius_miles: 1, time_zone: 'America/Chicago' });
  const campus = { latitude: stored.latitude, longitude: stored.longitude };
  const boundary = { ...campus, latitude: campus.latitude + 180 / (Math.PI * 3958.7613) };
  const outside = { ...campus, latitude: boundary.latitude + .001 };
  const page = await open('parent', { geolocation: campus });
  const nearby = page.locator('#classroom-family-nearby');
  const prompts = () => apiRequests.filter(row => row.action === 'geofence_prompt');
  const route = path(parentPage, { organization });
  const screenshot = name => capture(page, 'geofence-' + name);
  const visit = async () => {
    const request = page.waitForResponse(response => response.url().endsWith('/rpc/classroom_checkin_family') &&
      response.request().method() === 'POST' && response.request().postDataJSON().p_action === 'geofence_sessions');
    await launch(page, route);
    const services = await (await request).json();
    await page.locator('#classroom-family-households form.classroom-family-checkin').waitFor();
    await page.getByText('Nearby prompts are enabled on this page.', { exact: true }).waitFor();
    return services;
  };
  try {
    await page.setViewportSize({ width: 390, height: 850 });
    await mark('Campus and service window', { stored, atCampus: true, minutesBeforeService: 61, alert: false }, async () => {
      await db.query("update private.classroom_sessions set starts_at=now()+interval '61 minutes' where id=$1", [sessions.service]);
      assert.deepEqual(await visit(), []);
      assert(await nearby.isHidden());
      assert.equal(prompts().length, 0);
      await screenshot('too-early');
    });
    await db.query("update private.classroom_sessions set starts_at=now()+interval '30 minutes' where id=$1", [sessions.service]);
    await mark('Outside one mile', 'At 1.07 miles, 30 minutes before service, no prompt or claim. Manual check-in is available.', async () => {
      await page.context().setGeolocation(outside);
      assert.equal((await visit())[0].session_id, sessions.service);
      assert(await nearby.isHidden());
      assert.equal(prompts().length, 0);
      await screenshot('outside');
    });
    await mark('Entry and deep link', 'At one mile, 30 minutes before service, one alert opens the matching family and service. Further fixes and a reload do not repeat the alert.', async () => {
      await page.context().setGeolocation(boundary);
      const start = nearby.getByRole('link', { name: 'Start Check-In' });
      await start.waitFor();
      const target = new URL(await start.getAttribute('href'), origin);
      assert.equal(target.searchParams.get('session'), sessions.service);
      assert.equal(target.hash, '#check-in-' + household);
      await page.context().setGeolocation(campus);
      await capture(page, 'geofence-alert', nearby);
      const options = nearby.locator('.kids-choice input');
      assert(await options.count() > 1);
      const omitted = await options.first().inputValue();
      await options.first().uncheck();
      await start.click();
      const session = page.locator('#check-in-' + household + ' select[name=session]');
      await page.waitForFunction(() => document.activeElement?.name === 'session');
      assert.equal(await session.inputValue(), sessions.service);
      assert.equal(await page.locator('#check-in-' + household + ' select[name="room-' + omitted + '"]').inputValue(), '');
      await screenshot('check-in');
      await visit();
      assert(await nearby.isHidden());
      for (const request of prompts()) assert.deepEqual(request.keys, ['session_id']);
      const rows = (await db.query('select household_id,session_id from private.classroom_geofence_prompts')).rows;
      assert.deepEqual(rows, [{ household_id: household, session_id: sessions.service }]);
    });
    await mark('Family Hub link', 'At the campus center, 40 minutes before a second service, Family Hub prompts once. Its link selects that service in Kids Check-In after the initial auth event.', async () => {
      await db.query("update private.classroom_sessions set starts_at=now()+interval '40 minutes' where id=$1", [sessions.arrival]);
      await launch(page, '/family-hub.html');
      const start = page.locator('#family-nearby').getByRole('link', { name: 'Start Check-In' });
      await start.waitFor();
      await screenshot('hub-alert');
      await start.click();
      await page.waitForFunction(() => document.activeElement?.name === 'session');
      assert.equal(await page.locator('#check-in-' + household + ' select[name=session]').inputValue(), sessions.arrival);
      assert.equal(new URL(page.url()).searchParams.has('session'), false);
      await screenshot('hub-check-in');
    });
    await mark('Location unavailable', 'With no location API, manual check-in remains available without a location prompt or error.', async () => {
      const manual = await open('parent');
      try {
        await manual.addInitScript(() => Object.defineProperty(navigator, 'geolocation', { value: undefined }));
        await launch(manual, route);
        await manual.locator('#classroom-family-households form.classroom-family-checkin').waitFor();
        assert(await manual.locator('#classroom-family-location').isHidden());
        assert(await manual.locator('#classroom-family-nearby').isHidden());
        assert.equal(await manual.locator('#classroom-family-status').innerText(), '');
        await capture(manual, 'geofence-unavailable');
      } finally {
        await manual.close();
      }
    });
    await mark('Location declined', 'Denied location access produces no error. The manual check-in form remains usable.', async () => {
      await page.context().clearPermissions();
      await page.addInitScript(() => {
        // A deterministic denial, even where headless browser defaults differ.
        Object.defineProperty(navigator, 'geolocation', { value: {
          getCurrentPosition(success, denied) { denied({ code: 1 }); }
        } });
      });
      await launch(page, route);
      await page.locator('#classroom-family-enable-location').click();
      await page.locator('#classroom-family-households form.classroom-family-checkin').waitFor();
      assert.equal(await page.locator('#classroom-family-location-status').innerText(), '');
      assert(await nearby.isHidden());
      const form = page.locator('#check-in-' + household);
      await form.locator('select[name=session]').selectOption(sessions.arrival);
      await form.locator(`[data-participant-id="${people.sibling}"] select`).selectOption(rooms.elementary);
      await screenshot('denied-manual-form');
      await form.getByRole('button', { name: 'Pre-Check In', exact: true }).click();
      const receipt = page.locator('#classroom-family-receipt-list article').first();
      await receipt.getByText(/Sky Migration/).waitFor();
      await receipt.getByRole('img', {name:'Check-in security QR code'}).waitFor();
      await capture(page, '03-qr-on-arrival', receipt);
    });
    await mark('Add a child', 'A parent created a child inside My Family, then refreshed and verified the saved profile and classroom options.', async () => {
      const setup = page.locator('.kids-add-child').first();
      await setup.getByText('Add a Child', {exact:true}).click();
      await setup.getByLabel('First Name').fill('Linden');
      await setup.getByLabel('Last Name').fill('Migration');
      // The Elementary fixture requires both an age of 7–10 and a grade of 2–4.
      await setup.getByLabel('Birthday').fill(new Date(Date.now() - 8 * 365.25 * 86_400_000).toISOString().slice(0, 10));
      await setup.getByLabel('Grade').fill('3');
      await setup.getByLabel('Allergies, one per line').fill('Kiwi');
      await setup.getByLabel('I confirm').check();
      await capture(page, '05-add-child', setup);
      await setup.getByRole('button', {name:'Save Child'}).click();
      await page.getByText('Linden was added to your family.').waitFor();
      await page.reload();
      const created = page.locator('.kids-child-profiles .kids-member-card').filter({hasText:'Linden Migration'});
      await created.getByText('Allergies · Kiwi').waitFor();
      assert.equal(await created.count(),1);
      const form = page.locator('#check-in-' + household);
      await form.locator('select[name=session]').selectOption(sessions.arrival);
      await form.getByLabel('Linden Migration', {exact:true}).selectOption(rooms.elementary);
      await capture(page, '05-added-child', created);
    });
  } finally {
    await page.close();
  }
}

// The historical slot and its one closed attendance are created solely inside
// this browser suite's disposable PGlite fixture, never through a hosted API.
async function seedPriorSunday() {
  const { db } = dbFixture;
  await db.query('update private.classroom_rooms set capacity=12 where organization_id=$1 and id=$2',
    [organization, rooms.elementary]);
  await db.query(`
    with local_service as (
      select s.starts_at at time zone c.time_zone as local_start, c.time_zone
      from private.classroom_sessions s join private.classroom_campuses c
        on (s.organization_id,s.campus_id)=(c.organization_id,c.id)
      where (s.organization_id,s.id)=($1,$2)
    ), previous as (
      select (local_start-make_interval(days=>extract(isodow from local_start)::int)) at time zone time_zone as slot
      from local_service
    ), service as (
      insert into private.classroom_sessions(organization_id,campus_id,name,starts_at,ends_at)
      select $1,$3,'Synthetic Prior Sunday',slot,slot+interval '1 hour' from previous
      returning id,starts_at,ends_at
    ), receipt as (
      insert into private.classroom_receipts(organization_id,session_id,household_id,checkin_contact_id,
        dropoff_person_id,security_code,print_mode,created_by,created_at)
      select $1,id,$4,$5,$5,'00000001','arrival',$6,starts_at from service returning id
    )
    insert into private.classroom_attendance(organization_id,receipt_id,session_id,household_id,participant_id,
      room_id,status,checked_in_at,checked_in_by,checked_out_at,checked_out_by,pickup_person_id,closed_at)
    select $1,r.id,s.id,$4,$7,$8,'checked_out',s.starts_at,$6,s.ends_at,$6,$5,s.ends_at
    from receipt r cross join service s
  `, [organization, sessions.service, campuses.main, otherHousehold, people.eventGuardian, users.volunteer.id,
    people.eventChild, rooms.elementary]);
}

async function verifyKiosk() {
  await mark('Tablet kiosk', 'An authorized volunteer paired the family desk and a classroom. Login, family lookup, review and printed views fit 360 × 640 and 600 × 960 in both orientations without counts. Manual and simulated QR lookup found the same child. The tablet printed labels and waited for a signed-in volunteer to confirm them. The family completed arrival. Only the classroom showed a count.', async () => {
    const desk = await open('volunteer');
    const tablet = await open('kiosk', { simulatedCamera: true });
    async function snapshot(view, size, width, height) {
      await tablet.setViewportSize({ width, height });
      const logos = await tablet.locator('header img:visible, main img:visible').evaluateAll(async images => {
        await Promise.all(images.map(image => image.decode()));
        return images.map(image => [image.closest('header,main').localName, image.getAttribute('src')]);
      });
      assert.deepEqual(logos, [['header', championArtwork.screenLogos.crown], ['main', championArtwork.screenLogos.lion]]);
      assert.equal(await tablet.locator('a, nav').count(), 0);
      if (view !== 'room') {
        assert.equal(await tablet.locator('#kiosk-count').count(), 0);
        assert.doesNotMatch(await tablet.locator('body').innerText(), /checked in/i);
      }
      assert(await tablet.evaluate(() =>
        document.documentElement.scrollWidth <= innerWidth && document.documentElement.scrollHeight <= innerHeight &&
        [...document.querySelectorAll('input,button')].every(el =>
          !el.getClientRects().length || (el.offsetWidth >= 44 && el.offsetHeight >= 44))
      ), view + ' fits ' + width + ' × ' + height + ' with touch targets at least 44px square');
      await capture(tablet, 'kiosk-' + view + '-' + size + (width > height ? '-landscape' : '-portrait'));
    }
    async function snapshots(view) {
      for (const [size, width, height] of [['6in', 360, 640], ['8in', 600, 960]]) {
        await snapshot(view, size, width, height);
        await snapshot(view, size, height, width);
      }
    }
    async function pair() {
      await desk.getByText('Tablet Kiosk', { exact: true }).click();
      await desk.getByRole('button', { name: 'Get Station Code' }).click();
      const code = desk.locator('#classroom-kiosk-code');
      await code.waitFor();
      const digits = await code.innerText();
      assert.match(digits, /^\d{10}$/);
      for (const digit of digits) await tablet.getByRole('button', { name: digit, exact: true }).click();
      await tablet.locator('#kiosk-sign-in').click();
      await tablet.locator('#kiosk-sign-out').waitFor();
    }
    try {
      await Promise.all([
        launch(desk, selectedStation(stations.desk, sessions.service)),
        launch(tablet, '/classroom-kiosk.html'),
      ]);
      for (const view of ['login', 'family']) {
        if (view === 'family') {
          await pair();
          await tablet.locator('#kiosk-credential').waitFor();
        }
        await snapshots(view);
      }
      const receipt = await parent('precheck', parentOrder(sessions.service, [people.child], rooms.elementary, 'arrival'));
      await tablet.locator('#kiosk-credential').fill(receipt.security_code);
      await tablet.locator('#kiosk-review').click();
      const child = tablet.locator('#kiosk-participants').getByText('Sage Migration');
      await child.waitFor();
      await tablet.locator('#kiosk-edit').waitFor();
      await snapshots('review');
      await tablet.locator('#kiosk-edit').click();
      await tablet.getByText(/Staff can edit the labels before printing/).waitFor();
      await capture(tablet, 'kiosk-edit-at-desk');
      await tablet.locator('#kiosk-credential').fill(receipt.security_code);
      await tablet.locator('#kiosk-review').click();
      await child.waitFor();
      await tablet.locator('#kiosk-cancel').click();
      assert.equal(await tablet.locator('#kiosk-credential').inputValue(), '');
      await tablet.evaluate(token => { window.classroomTestScan = token; }, receipt.scan_token);
      await tablet.locator('#kiosk-scan').click();
      await child.waitFor();
      assert(await tablet.locator('#kiosk-complete').isHidden());
      await tablet.locator('#kiosk-print').click();
      await pdf(tablet, async surface => {
        assert.match(await surface.innerText(), /Sage Migration/);
        assert.doesNotMatch(await surface.innerText(), /Peanut|medical note|Phone:/i);
      }, { file: 'kiosk-labels.pdf' });
      await tablet.locator('#kiosk-check-print').waitFor();
      assert(await tablet.locator('#kiosk-complete').isHidden());
      await tablet.locator('#kiosk-check-print').click();
      await tablet.getByText('Waiting for staff confirmation.').waitFor();
      await snapshots('waiting');
      assert.equal((await parent('context')).receipts.find(item => item.id === receipt.id).printed_at, null);
      await desk.getByLabel('Arrival security code or QR scan', { exact: true }).fill(receipt.scan_token);
      await desk.getByText('Printed on a Tablet', { exact: true }).click();
      const acknowledge = desk.getByRole('button', { name: 'Mark labels printed', exact: true });
      assert(await acknowledge.isDisabled());
      await desk.getByLabel('I checked the tablet labels against these names and rooms.').check();
      await acknowledge.click();
      await desk.getByText('Labels are waiting for pickup.', { exact: false }).waitFor();
      assert((await parent('context')).receipts.find(item => item.id === receipt.id).printed_at);
      await tablet.locator('#kiosk-check-print').click();
      await tablet.locator('#kiosk-complete').waitFor();
      await snapshots('printed');
      await tablet.locator('#kiosk-complete').click();
      await tablet.locator('#kiosk-done').waitFor();
      await capture(tablet, 'kiosk-confirmed');
      await tablet.locator('#kiosk-done').click();
      assert.equal(await tablet.locator('#kiosk-participants').innerText(), '');
      assert.equal(await tablet.locator('#kiosk-count').count(), 0);
      assert(await tablet.evaluate(() => !localStorage.length && !sessionStorage.length));
      await tablet.locator('#kiosk-sign-out').click();
      await desk.getByLabel('Station', { exact: true }).selectOption(stations.classroom);
      await pair();
      assert.equal(await tablet.locator('#kiosk-count').innerText(), '1');
      assert.equal(await tablet.locator('#kiosk-capacity').innerText(), 'Capacity 12 · 11 open');
      assert.match(await tablet.locator('#kiosk-comparison').innerText(), /1 arrival.*1 at the same time on Sunday/);
      await snapshots('room');
    } finally {
      await Promise.all([desk.close(), tablet.close()]);
    }
  });
}

// Follow a single household from sign-in to release. This uses only the
// disposable fixture and the deployed candidate assets, never a live account.
async function verifyFamilyWalk() {
  await mark('Branded parent walk', 'Synthetic parent signed in and entered at the one-mile boundary in the opening minute. The same child went from pre-check to confirmed labels, arrival and pickup. Every Kids view had one full-color header crown, a lion by the heading and no horizontal overflow.', async () => {
    const service = randomUUID();
    const { db } = dbFixture;
    const child = (await parent('context')).households.find(row => row.id === household)
      .participants.find(row => row.first_name === 'Linden');
    assert(child);
    await staff('administrator', 'assign_participant_to_room', {
      household_id: household, room_id: rooms.support, participant_id: child.id,
    });
    const page = await open('parent', { signIn: path(parentPage, { organization }),
      geolocation: { latitude: 30.439878 + 180 / (Math.PI * 3958.7613), longitude: -86.624367 } });
    const desk = await open('volunteer');
    try {
      await page.setViewportSize({width:390,height:844});
      const form = page.locator('#check-in-' + household);
      const frame = async (name, focus) => {
        await focus.waitFor();
        const logos = await page.locator('img[src*="champion-kids-logo-"]:visible').evaluateAll(async images => {
          await Promise.all(images.map(image => image.decode()));
          return images.map(image => [image.parentElement.tagName, image.getAttribute('src')]);
        });
        assert.deepEqual(logos, [['HEADER', championArtwork.screenLogos.crown], ['H1', championArtwork.screenLogos.lion]]);
        assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
        await capture(page, 'walk-' + name, focus);
      };
      await frame('01-signed-in', form.locator('select[name=session]'));
      await db.query(`insert into private.classroom_sessions
        (id,organization_id,campus_id,name,starts_at,ends_at,opens_minutes_before,print_mode)
        values ($1,$2,$3,'Preview Family Service',now()+interval '1 hour',now()+interval '2 hours',90,'arrival')`,
      [service, organization, campuses.main]);
      await page.reload();
      const nearby = page.locator('#classroom-family-nearby');
      await nearby.getByText('Preview Family Service starts in 60 minutes.', {exact:true}).waitFor();
      await frame('02-one-hour', nearby);
      const choice = nearby.locator('.kids-choice input');
      for (const option of await choice.all()) if (await option.inputValue() !== child.id) await option.uncheck();
      await nearby.getByRole('link', {name:'Start Check-In'}).click();
      await page.waitForFunction(() => document.activeElement?.name === 'session');
      assert.equal(await form.locator('select[name=session]').inputValue(), service);
      const card = form.locator('[data-participant-id="' + child.id + '"]');
      assert.equal(await card.locator('select').inputValue(),rooms.support);
      await frame('03-classroom', card);
      const requested = page.waitForResponse(r => r.url().endsWith('/rpc/classroom_checkin_family') &&
        r.request().method() === 'POST' && r.request().postDataJSON().p_action === 'precheck');
      await form.getByRole('button', {name:'Pre-Check In',exact:true}).click();
      const pass = await (await requested).json();
      assert.equal(pass.session_id, service);
      assert.deepEqual(pass.participants.map(person => person.participant_id), [child.id]);
      const receipt = page.locator('#classroom-family-receipt-' + pass.id);
      await receipt.getByText('Scan When You Arrive').waitFor();
      await frame('04-receipt', receipt);
      await launch(desk, selectedStation(stations.desk, service));
      await desk.getByLabel('Arrival security code or QR scan', {exact:true}).fill(pass.scan_token);
      await printReviewedLabels(desk);
      await pdf(desk, async surface => assert.match(await surface.innerText(), /Linden Migration/), {file:'walk-labels.pdf'});
      await desk.getByRole('button', {name:'Mark labels printed',exact:true}).click();
      await desk.getByText(/Labels are waiting for pickup/).waitFor();
      await page.reload();
      await receipt.getByText('Your Tags Are Waiting').waitFor();
      await frame('05-printed',receipt);
      await desk.getByRole('button', {name:'Done / Next Family',exact:true}).click();
      await desk.getByText(/Linden Migration now present/).waitFor();
      await page.reload();
      await receipt.getByText('You’re All Set').waitFor();
      await frame('06-present', receipt);
      await staff('volunteer', 'checkout_family', at(stations.desk, service,
        {credential:pass.security_code, pickup_person_id:people.parent}));
      await page.reload();
      await receipt.getByText('Checked out', {exact:true}).waitFor();
      assert.equal(await receipt.locator('.kids-credential').count(),0);
      await frame('07-picked-up', receipt);
      const claim = await db.query(`select count(*)::int as total from private.classroom_geofence_prompts
        where session_id=$1 and household_id=$2`, [service,household]);
      assert.equal(claim.rows[0].total,1);
    } finally {
      await Promise.all([page.close(),desk.close()]);
    }
  });
}

async function verifyDailyClassroom() {
  await mark('Daily check-in', 'Saved station and session survived a reload. A bookmark took precedence. Only an administrator could switch to Manage and update the stored campus time zone.', async () => {
    assert.equal(catalog.window.ClassroomCheckinTenantTimeZones['champion-life'], 'America/Chicago');
    const page = await open('administrator');
    await launch(page, staffPage);
    const station = page.getByLabel('Station', { exact: true });
    const session = page.getByLabel('Session', { exact: true });
    assert.equal(await station.inputValue(), '');
    assert(await session.isDisabled());
    assert.equal(await page.locator('.classroom-setup-section').count(), 0);
    await capture(page, '06-station-open');
    await station.selectOption(stations.desk);
    const start = page.getByRole('button', { name: 'Start Check-In', exact: true });
    assert(await start.isEnabled());
    await capture(page, '06-printer-unchecked', page.locator('.station-service'));
    const printerName = page.getByLabel('Printer name on this device', { exact: true });
    await printerName.fill('Welcome Desk Labels');
    const testLabel = page.getByRole('button', { name: 'Print Test Label', exact: true });
    await testLabel.click();
    await pdf(page, async surface => {
      assert.match(await surface.innerText(), /TEST LABEL/);
      assert.match(await surface.innerText(), /all four edges/);
      assert.doesNotMatch(await surface.innerText(), /Emergency|Check-In Contact/i);
      assert.equal(await surface.locator('img, svg').count(), 0);
    }, { file: '06-test-label.pdf', pageCount: 1 });
    await page.getByText('Printer Not Checked', { exact: true }).waitFor();
    await page.getByRole('button', { name: 'No Label or Poor Print' }).click();
    await page.getByText(/Check the label roll/).waitFor();
    await testLabel.click();
    await pdf(page, async surface => assert.match(await surface.innerText(), /TEST LABEL/));
    await page.getByRole('button', { name: 'Yes, Label Printed' }).click();
    await page.getByText(/Printer Ready · Staff checked/).waitFor();
    await capture(page, '06-pick-service', page.locator('.station-service'));
    await page.reload();
    await page.getByText(/Printer Ready · Staff checked/).waitFor();
    assert.equal(await printerName.inputValue(), 'Welcome Desk Labels');
    await station.selectOption(stations.classroom);
    await session.selectOption(sessions.service);
    await page.locator('#attendance-board table').waitFor();
    await capture(page, '06-service-selected');
    await page.reload();
    assert.equal(await station.inputValue(), stations.classroom);
    assert.equal(await session.inputValue(), sessions.service);
    await station.selectOption(stations.second);
    assert.equal(await session.inputValue(), '', 'Switching campuses clears an incompatible session');
    await page.getByText('Printer Not Checked', { exact: true }).waitFor();
    assert.equal(await printerName.inputValue(), '');
    await page.reload();
    assert.equal(await station.inputValue(), stations.second);
    assert.equal(await session.inputValue(), '');
    await launch(page, selectedStation(stations.desk, sessions.arrival));
    assert.equal(await station.inputValue(), stations.desk);
    assert.equal(await session.inputValue(), sessions.arrival);
    await page.getByRole('link', { name: 'Manage', exact: true }).click();
    await page.getByRole('heading', { name: 'Manage Classroom Check-In' }).waitFor();
    assert.equal(await station.count(), 0);
    assert.equal(await page.getByLabel('Live roster').count(), 0);
    const row = page.locator('.classroom-time-zones .classroom-actions').filter({ hasText: 'Synthetic Second Campus' });
    await row.getByText('UTC', { exact: true }).waitFor();
    await capture(page, '19-station-management');
    await page.getByText('Tag Printing Settings', { exact: true }).click();
    await page.getByText(/Printer Ready · Staff checked/).waitFor();
    await page.waitForSelector('.kids-print-modes button:enabled');
    await capture(page, '19-station-settings', page.locator('form.kids-print-settings'));
    await page.getByRole('button', { name: 'Edit Station', exact: true }).click();
    assert.equal(await page.getByLabel('Saved station', { exact: true }).inputValue(), stations.desk);
    const saved = async () => (await staff('administrator', 'bootstrap', {})).campuses.find(c => c.id === campuses.second);
    const before = await saved();
    await row.getByRole('button', { name: 'Set America/Chicago for Synthetic Second Campus' }).click();
    await page.getByText('Synthetic Second Campus time zone saved.', { exact: true }).waitFor();
    const after = await saved();
    assert.equal(after.time_zone, 'America/Chicago');
    for (const key of ['id', 'latitude', 'longitude', 'name', 'radius_miles']) assert.equal(after[key], before[key]);
    assert(await row.getByRole('button').isDisabled());
    await page.getByRole('link', { name: 'Back to daily check-in' }).click();
    assert.equal(await session.inputValue(), sessions.arrival);
    await page.getByRole('button', { name: 'Sign Out', exact: true }).click();
    if (tenantLogin) await page.waitForURL(new URL('/account/champion-life/sign-in', origin).href);
    else await page.locator('#classroom-sign-in[href="staff-finish-signup.html"]').waitFor();
    await page.close();
  });

  await mark('Daily teacher resources', 'A volunteer could see only their assigned classroom materials, and a direct Manage URL did not expose setup.', async () => {
    const assignment = action => dbFixture.rpc('administrator', 'classroom_teacher_resources', {
      p_action: action, p_payload: { organization_id: organization, room_id: rooms.elementary, person_id: people.volunteer, role: 'teacher' },
    });
    await assignment('assign');
    try {
      const page = await open('volunteer');
      await launch(page, path(staffPage, { organization, view: 'manage' }));
      await page.getByText('Teacher resources · Elementary', { exact: true }).click();
      assert.equal(await page.locator('.classroom-teacher').count(), 1);
      await page.getByRole('button', { name: 'Lessons', exact: true }).waitFor();
      await page.getByText('No notes for this service.', { exact: true }).waitFor();
      assert.equal(await page.getByRole('link', { name: 'Manage', exact: true }).count(), 0);
      assert.equal(await page.locator('.classroom-setup-section').count(), 0);
      await page.close();
    } finally {
      await assignment('unassign');
    }
  });
}

async function checkClassroomWidths(page, check) {
  const original = page.viewportSize();
  try {
    for (const width of [320, 390, 1440]) {
      await page.setViewportSize({ width, height: original.height });
      await check(width);
    }
  } finally {
    await page.setViewportSize(original);
  }
}

async function verifyStaffAndParents() {
  // All identities and room assignments in this suite live in disposable PGlite.
  for (const [person, role] of [[people.volunteer, 'teacher'], [people.administrator, 'main_helper']]) {
    await dbFixture.rpc('administrator', 'classroom_teacher_resources', {
      p_action: 'assign', p_payload: { organization_id: organization, room_id: rooms.elementary, person_id: person, role },
    });
  }
  for (const [person, colors] of [[people.child, ['red', 'blue']], [people.sibling, ['yellow', 'green']]]) {
    await dbFixture.rpc('parent', 'classroom_walkthrough', {
      p_action: 'colors', p: { organization_id: organization, household_id: household, person_id: person, colors },
    });
  }
  const desk = await open('volunteer', { signIn: selectedStation(stations.desk, sessions.service) });
  const room = await open('volunteer');
  await launch(room, selectedStation(stations.classroom, sessions.service));
  await mark('Attendance board layout', 'Each room showed all six headings on phones. Desktop kept its column headers.', async () => {
    const table = room.locator('#attendance-board table');
    await table.locator('tbody tr').first().waitFor();
    await checkClassroomWidths(room, async width => {
      const headers = await table.getByRole('columnheader').allTextContents();
      assert.deepEqual(headers, ['Classroom', 'Checked In', 'Picked Up', 'Expected', 'Capacity', 'Staff']);
      const layout = await table.evaluate(node => {
        const cells = [...node.tBodies[0].rows[0].cells];
        const labels = cells.map(cell => getComputedStyle(cell, '::before'));
        const context = document.createElement('canvas').getContext('2d');
        return {
          overflow: node.scrollWidth - node.clientWidth,
          labelsFit: labels.every((label, index) => {
            const heading = node.tHead.rows[0].cells[index].textContent;
            context.font = label.font;
            return label.content.startsWith(JSON.stringify(heading)) &&
              context.measureText(heading).width <= parseFloat(label.width);
          }),
          labelsHidden: labels.every(label => label.content === 'none'),
          headerPosition: getComputedStyle(node.tHead).position,
        };
      });
      assert.equal(layout.overflow, 0, 'Attendance board fits at ' + width);
      if (width === 1440) {
        assert.equal(layout.headerPosition, 'static');
        assert(layout.labelsHidden);
      } else {
        assert(layout.labelsFit, 'All six labels fit on one line at ' + width);
      }
    });
  });
  const earlyDesk = await open('volunteer');
  await launch(earlyDesk, selectedStation(stations.desk, sessions.immediate));
  const parentRoute = path(parentPage, { organization });
  const viewer = await open('parent', { signIn: parentRoute, geolocation: { latitude: geofenceBoundary, longitude: 0 } });
  let receipt;

  await mark('Station email search', 'The volunteer searched by the synthetic guardian’s uppercase email. The same household appeared without exposing the stored email in the results.', async () => {
    const search = desk.getByLabel(stationSearchLabel);
    await search.waitFor();
    await capture(desk, '07-find-family', desk.locator('.station-search'));
    await search.fill(users.parent.email.toUpperCase());
    await desk.getByRole('button', { name: 'Search', exact: true }).click();
    const card = desk.locator(`article[data-household-id="${household}"]`);
    const proceed = card.getByRole('button', { name: 'Continue', exact: true });
    await proceed.waitFor();
    await capture(desk, '07-family-results', desk.locator('.station-search'));
    const reprint = card.getByRole('button', { name: 'Reprint Tags', exact: true });
    assert((await proceed.boundingBox()).height > (await reprint.boundingBox()).height);
    const contact = card.locator('.station-contacts button').filter({ hasText: 'Avery Migration' });
    await contact.click();
    assert.equal(await contact.getAttribute('aria-pressed'), 'true');
    assert(await card.locator('.classroom-parent-prompt').evaluate(el => {
      const style = getComputedStyle(el);
      return parseFloat(style.fontSize) >= 19 && Number(style.fontWeight) >= 700;
    }));
    await capture(desk, '08-family-found', card);
    await continueHousehold(card);
    await card.getByRole('checkbox', { name: 'Sage Migration', exact: true }).waitFor();
    assert.equal(await card.getByRole('checkbox', {name:'Avery Migration', exact:true}).count(), 0);
    await capture(desk, '08-parent-choice', card);
    assert(!((await card.innerText()).toLowerCase().includes(users.parent.email)));
  });
  await mark(1, 'Volunteer station searched by last name and formatted phone, then submitted household check-in from the browser.', async () => {
    const search = desk.getByLabel(stationSearchLabel);
    await search.fill('(202) 555-0101');
    await desk.getByRole('button', { name: 'Search', exact: true }).click();
    const card = desk.locator(`article[data-household-id="${household}"]`);
    await continueHousehold(card);
    await card.getByRole('checkbox', { name: 'Sage Migration', exact: true }).waitFor();
    await search.fill('Migration');
    await desk.getByRole('button', { name: 'Search', exact: true }).click();
    await continueHousehold(card);
    await card.getByRole('checkbox', { name: 'Sage Migration', exact: true }).check();
    await card.getByRole('checkbox', { name: 'Sky Migration', exact: true }).check();
    await card.getByLabel('Room for Sage Migration').selectOption(rooms.elementary);
    await card.getByLabel('Room for Sky Migration').selectOption(rooms.elementary);
    assert.deepEqual(await card.locator('.classroom-room-chip').allTextContents(), ['Elementary']);
    await capture(desk, '09-kids-and-classrooms', card);
    const submit = card.getByRole('button', { name: 'Check in selected participants', exact: true });
    await submit.click();
    const review = desk.getByRole('heading', { name: 'Review Labels', exact: true }).locator('..');
    await review.waitFor();
    assert.deepEqual((await review.locator('[data-care]').evaluateAll(nodes =>
      nodes.map(node => node.dataset.care))).sort(), ['blue', 'green', 'red', 'yellow']);
    await capture(desk, '11-review-labels', review);
    await review.getByRole('button', { name: 'Edit', exact: true }).click();
    await submit.waitFor();
    const sibling = card.getByRole('checkbox', { name: 'Sky Migration', exact: true });
    await sibling.uncheck();
    await capture(desk, '11-edit-before-print', card);
    await sibling.check();
    assert.equal(await card.getByLabel('Room for Sky Migration').inputValue(), rooms.elementary);
    await submit.click();
    await confirmCheckIn(desk);
    await roster(room, 'Sage Migration').locator('[data-state=checked_in]').waitFor();
    const pass = (await parent('context')).receipts.find(item => item.session_id === sessions.service);
    assert.equal(pass.participants.length, 2);
    receipt = pass;
  });

  // Keep independent checks runnable if an earlier browser action fails.
  if (!receipt) {
    receipt = (await parent('context')).receipts.find(item => item.session_id === sessions.service) ||
      await staff('volunteer', 'check_in', at(stations.desk, sessions.service, family(order([people.child, people.sibling], rooms.elementary))));
  }
  await mark('1 family creation', 'The volunteer completed guardian, classroom and family review steps, checked Back and Cancel, saved once, then verified the selected classroom and allergy confirmation.', async () => {
    const creation = await open('volunteer');
    await launch(creation, selectedStation(stations.desk, sessions.service));
    const find = creation.getByRole('region', { name: 'Find a household' });
    const newFamily = find.getByRole('button', { name: 'New Family', exact: true });
    await newFamily.click();
    const setup = find.locator('#classroom-new-family');
    const next = setup.getByRole('button', { name: 'Continue', exact: true });
    const reviewFamily = setup.getByRole('button', { name: 'Review Family', exact: true });
    const save = setup.getByRole('button', { name: 'Save household', exact: true });
    const householdName = find.getByLabel('Household name', { exact: true });
    await householdName.fill('Cancelled household');
    await setup.getByRole('button', { name: 'Cancel', exact: true }).click();
    await newFamily.click();
    assert.equal(await householdName.inputValue(), '');
    assert(await householdName.evaluate(input => input === document.activeElement));
    await next.click();
    assert(await householdName.isVisible());
    assert(await save.isHidden());
    assert(await householdName.evaluate(input => Boolean(input.compareDocumentPosition(
      document.querySelector('[aria-label="Family search results"]')) & Node.DOCUMENT_POSITION_FOLLOWING)));
    for (const [label, value] of Object.entries({
      'Household name': 'Synthetic New Household', 'Primary contact first name': 'Ellis', 'Primary contact last name': 'New',
      'Primary contact phone': '+12025550150', 'Primary contact email': 'classroom-preview-new@example.test',
    })) await creation.getByLabel(label, { exact: true }).fill(value);
    await capture(creation, '10-new-family-guardian', setup);
    await next.click();
    await reviewFamily.click();
    assert(await save.isHidden());
    for (const [label, value] of Object.entries({
      'Participant first name': 'Kai', 'Participant last name': 'New',
      'Date of birth': new Date(Date.now() - Math.round(8 * 365.25 * 86_400_000)).toISOString().slice(0, 10),
    })) await creation.getByLabel(label, { exact: true }).fill(value);
    await creation.getByLabel('Household relationship', { exact: true }).selectOption('child');
    await creation.getByLabel('Grade', { exact: true }).fill('3');
    await creation.getByLabel('Allergies, one per line', { exact: true }).fill('pears');
    const classroom = setup.getByLabel('Classroom', { exact: true });
    await classroom.selectOption(rooms.elementary);
    await capture(creation, '10-new-family', setup);
    await reviewFamily.click();
    await setup.getByRole('button', { name: 'Back', exact: true }).click();
    assert.equal(await classroom.inputValue(), rooms.elementary);
    await reviewFamily.click();
    assert.match(await setup.innerText(), /Kai New/);
    assert.match(await setup.innerText(), /pears/);
    await capture(creation, '10-new-family-review', setup);
    await save.click();
    await creation.getByText('Household saved. Choose participants and rooms to check in.').waitFor();
    await continueHousehold(creation.locator('article[data-household-id]').filter({ hasText: 'Kai New' }));
    assert(await creation.getByRole('checkbox', { name: 'Kai New', exact: true }).isChecked());
    assert.equal(await creation.getByLabel('Room for Kai New', { exact: true }).inputValue(), rooms.elementary);
    await creation.getByLabel(stationSearchLabel).fill('classroom-preview-new@example.test');
    await creation.getByRole('button', { name: 'Search', exact: true }).click();
    await continueHousehold(creation.locator('article[data-household-id]').filter({ hasText: 'Kai New' }));
    await creation.getByRole('checkbox', { name: 'Kai New', exact: true }).waitFor();
    const canonical = await dbFixture.db.query(
      `select p.is_child, k.allergies, k.allergy_confirmed_at from public.organization_people p
       join private.classroom_participant_profiles k on (k.organization_id,k.person_id)=(p.organization_id,p.id)
       where p.organization_id=$1 and p.first_name='Kai' and p.last_name='New'`, [organization]);
    assert.equal(canonical.rows[0].is_child, true);
    assert.deepEqual(canonical.rows[0].allergies, ['pears']);
    assert(Math.abs(Date.now() - new Date(canonical.rows[0].allergy_confirmed_at).getTime()) < 60_000);

    const classStation = await open('volunteer');
    await launch(classStation, selectedStation(stations.classroom, sessions.service));
    await classStation.getByLabel(stationSearchLabel).fill('Kai New');
    await classStation.getByRole('button', { name: 'Search', exact: true }).click();
    const familyRow = classStation.locator('article[data-household-id]').filter({ hasText: 'Kai New' });
    await continueHousehold(familyRow);
    await familyRow.getByRole('checkbox', { name: 'Kai New', exact: true }).check();
    await familyRow.getByLabel('Room for Kai New').selectOption(rooms.elementary);
    await familyRow.getByRole('button', { name: 'Check in selected participants' }).click();
    await confirmCheckIn(classStation);
    await pdf(classStation, async surface => assert.match(await surface.innerText(), /Kai New/));
    await roster(classStation, 'Kai New').locator('[data-state=checked_in]').waitFor();
  });
  await mark(3, 'Station session list excludes the second campus. The server rejects an ineligible third-grader and a different-campus session.', async () => {
    const values = await desk.getByLabel('Session').locator('option').evaluateAll(options => options.map(option => option.value));
    assert(values.includes(sessions.service));
    assert(!values.includes(sessions.second));
    const preK = desk.locator(`article[data-household-id="${household}"]`).getByLabel('Room for Sage Migration')
      .locator(`option[value="${rooms.preK}"]`);
    assert.equal(await preK.count(), 0);
    await assert.rejects(() => staff('volunteer', 'check_in', at(stations.desk, sessions.arrival,
      family(order([people.child], rooms.preK)))), /eligible|eligibility/i);
    await assert.rejects(() => staff('volunteer', 'roster', at(stations.desk, sessions.second)), { code: '42501' });
  });
  await mark([4, 7, 21], 'The selected browser print surface rendered a PDF with child, room, guardian, phone, emergency and medical notes, allergy text and red dot.', async () => {
    await pdf(desk, async surface => {
      const label = surface.locator('.classroom-participant-label').filter({ hasText: 'Sage Migration' });
      assert.match(await label.innerText(), /Elementary/);
      assert.match(await label.innerText(), /Avery Migration/);
      assert.match(await label.innerText(), /12025550101/);
      assert.match(await label.innerText(), /Peanut/);
      assert.match(await label.innerText(), /Synthetic medical note/);
      assert.match(await label.innerText(), /Emergency synthetic note/);
      const red = label.locator('.classroom-print-label-dot').filter({ hasText: 'RED' });
      assert.equal(await red.locator('circle').getAttribute('fill'), '#ac111c');
      assert.equal(await label.locator('.classroom-print-qr').count(), 1);
      assert.equal(await surface.locator('.classroom-family-label').count(), 0);
    }, { file: '15-child-labels.pdf' });
    const finished = desk.getByRole('heading', { name: 'Check-In Labels', exact: true }).locator('..');
    const done = finished.getByRole('button', { name: 'Done / Next Family', exact: true });
    const reprint = finished.getByRole('button', { name: 'Reprint Tags', exact: true });
    assert((await done.boundingBox()).height > (await reprint.boundingBox()).height);
    assert(await done.isDisabled());
    assert.equal((await parent('context')).receipts.find(item => item.id === receipt.id).printed_at, null);
    await capture(desk, '11-confirm-print', finished);
    await finished.getByRole('button', { name: 'Mark labels printed', exact: true }).click();
    await finished.getByText('Labels confirmed.', { exact: false }).waitFor();
    assert((await parent('context')).receipts.find(item => item.id === receipt.id).printed_at);
    await capture(desk, '11-printed-done', finished);
    await done.click();
    assert.equal(await desk.locator('article[data-household-id]').count(), 0);
  });
  await mark(22, 'Browser printed both the full and allergy-only classroom rosters with the allergy marker and own-treats information.', async () => {
    const classroom = room.locator('#classroom-roster');
    const board = room.locator('#attendance-board');
    for (const target of [classroom, board.locator('tbody tr').filter({ hasText: 'Elementary' }).first()]) {
      const staffing = target.locator('.classroom-staffing').first();
      await staffing.getByText('Synthetic volunteer', { exact: true }).waitFor();
      assert.deepEqual(await staffing.locator('dd').allTextContents(), ['Robin Volunteer', 'Morgan Administrator', 'Synthetic volunteer']);
    }
    await board.getByText('3/12 · 9 open', { exact: true }).waitFor();
    assert.match(await board.innerText(), /3 check-ins vs. 1 on Sunday/);
    for (const area of [classroom, board, room.locator('#sunday-report')]) {
      const markup = await area.innerHTML();
      assert(!markup.includes(receipt.security_code) && !markup.includes(receipt.scan_token));
    }
    await capture(room, '13-classroom-roster', classroom);
    await capture(room, '14-attendance-board', board);
    const sunday = room.locator('#sunday-report');
    await capture(room, '20-sunday-report', sunday);
    assert.equal(await sunday.getByRole('link', { name: /View pickup counts by classroom/ }).getAttribute('href'), '#attendance-board');
    const [download] = await Promise.all([
      room.waitForEvent('download'), sunday.getByRole('button', { name: 'Export CSV' }).click(),
    ]);
    const csv = await readFile(await download.path(), 'utf8');
    assert(csv.includes('Elementary') && csv.includes('Check-ins'));
    assert(!csv.includes(receipt.security_code) && !csv.includes(receipt.scan_token) && !csv.includes('Sage Migration'));
    for (const color of ['red', 'yellow', 'green', 'blue']) {
      const tab = classroom.locator(`[role="tab"][data-color="${color}"]`);
      await tab.click();
      assert.equal(await tab.getAttribute('aria-selected'), 'true');
      const selected = ['red', 'blue'].includes(color) ? 'Sage Migration' : 'Sky Migration';
      await classroom.getByRole('tabpanel').getByText(selected, { exact: true }).waitFor();
      await capture(room, '13-roster-' + color, classroom.locator('.classroom-care'));
    }
    await classroom.locator('[data-color=red]').click();
    await room.getByRole('button', { name: 'Print Classroom Roster', exact: true }).click();
    await pdf(room, async surface => {
      assert.match(await surface.innerText(), /Sage Migration/);
      assert.match(await surface.innerText(), /Sky Migration/);
      assert.match(await surface.innerText(), /Own treats from home/);
      assert(await surface.locator('.classroom-print-dot').count());
    }, { file: '17-marked-classroom-roster.pdf' });
    await room.getByRole('button', { name: 'Print Selected Care List', exact: true }).click();
    await pdf(room, async surface => {
      assert.match(await surface.innerText(), /Sage Migration.*Peanut/s);
      assert.doesNotMatch(await surface.innerText(), /Sky Migration/);
    }, { file: '18-allergy-list.pdf' });
  });
  await mark('Assigned teacher roster', 'An assigned teacher saw their room’s staff, capacity, prior-Sunday slot and four care lists. The campus board stayed hidden.', async () => {
    const teacher = await open('volunteer');
    try {
      const summary = await dbFixture.rpc('volunteer', 'classroom_attendance_summary',
        { p_organization: organization, p_station: stations.classroom, p_session: sessions.service });
      await launch(teacher, path(staffPage, { teacher: 1, class: rooms.elementary, tab: 'roster' }));
      await teacher.getByLabel('Service date', { exact: true }).fill(summary.date);
      await teacher.locator('#teacher-care-list').getByText('Sage Migration', { exact: true }).waitFor();
      assert.equal(await teacher.getByRole('tab').count(), 4);
      assert.equal(await teacher.locator('#attendance-board').count(), 0);
      assert.deepEqual(await teacher.locator('.classroom-staffing dd').allTextContents(),
        ['Robin Volunteer', 'Morgan Administrator', 'Synthetic volunteer']);
      await teacher.getByText('3/12 · 9 open', { exact: true }).waitFor();
      await capture(teacher, '13-teacher-roster');
      const profile = await uploadProfile(teacher, teacher.locator('#classroom-workspace'), 'Sage Migration', 'SM');
      await capture(teacher, '05-teacher-photo', profile);
    } finally {
      await teacher.close();
    }
  });
  await mark(9, 'An authenticated volunteer with Youth clearance alone saw the stop in a room requiring the Children’s Services clearance.', async () => {
    const uncleared = await open('uncleared', { signIn: selectedStation(stations.desk, sessions.service) });
    await uncleared.getByLabel(stationSearchLabel).fill('Sage Migration');
    await uncleared.getByRole('button', { name: 'Search', exact: true }).click();
    const card = uncleared.locator(`article[data-household-id="${household}"]`);
    await continueHousehold(card);
    await card.getByRole('checkbox', { name: 'Sage Migration', exact: true }).check();
    await card.getByLabel('Room for Sage Migration').selectOption(rooms.elementary);
    await card.getByRole('button', { name: 'Check in selected participants', exact: true }).click();
    await confirmCheckIn(uncleared);
    await uncleared.getByText('This room requires a cleared background check', { exact: true }).waitFor();
  });
  await mark('10 notice and email queue', 'Classroom contact created the in-platform notice and queued an email.', async () => {
    const child = roster(room, 'Sage Migration');
    await child.getByRole('button', { name: 'Contact household', exact: true }).click();
    await child.getByText('Account notice created. Email queued.').waitFor();
    const notices = await dbFixture.rpc('parent', 'classroom_account_notices', { p_organization: organization });
    assert.match(JSON.stringify(notices), /The check-in room is requesting you/);
  });
  await mark('10 contact custody', 'A pickup restriction hid the existing notice, stopped a second request, and prevented the queued email from leasing.', async () => {
    const addRestriction = `insert into private.classroom_pickup_people
      (organization_id, participant_id, person_id, status, updated_by) values ($1,$2,$3,'not_authorized',$4)`;
    const restriction = [organization, people.child, people.parent];
    const attendance = receipt.participants.find(item => item.participant_id === people.child);
    await dbFixture.db.query(addRestriction, [...restriction, users.administrator.id]);
    try {
      assert.deepEqual(await dbFixture.rpc('parent', 'classroom_account_notices', { p_organization: organization }), []);
      await assert.rejects(() => dbFixture.rpc('volunteer', 'classroom_contact_household', {
        p_organization: organization, p_station: stations.classroom, p_session: sessions.service,
        p_attendance: attendance.id, p_request: randomUUID(),
      }), /no verified parent/i);
      const result = await dbFixture.db.query('select private.classroom_claim_contact_email() as result');
      assert.equal(result.rows[0].result.state, 'unavailable');
    } finally {
      await dbFixture.db.query(`delete from private.classroom_pickup_people
        where (organization_id, participant_id, person_id) = ($1,$2,$3)`, restriction);
    }
  });
  await mark(6, 'Classroom pickup review surfaces both trusted and not-authorized people, and denies release to the latter even with a matching code.', async () => {
    const child = roster(room, 'Sage Migration');
    await child.getByText('Verify checkout', { exact: true }).click();
    const peopleList = child.getByRole('list', { name: 'Checkout contacts' });
    await peopleList.getByText('Riley Trusted · Trusted pickup').waitFor();
    await peopleList.getByText('Sam Denied · Not authorized').waitFor();
    await child.getByLabel('Checkout contact', { exact: true }).selectOption(people.denied);
    const codeField = child.getByLabel('Security code or QR scan');
    assert.equal(await codeField.getAttribute('type'), 'password');
    await codeField.fill(receipt.security_code);
    await capture(room, '13-masked-checkout', child);
    assert(await child.getByRole('button', { name: 'Complete checkout', exact: true }).isDisabled());
    await child.getByText(/Do not release this child to Sam Denied/).waitFor();
    const attendance = receipt.participants.find(item => item.participant_id === people.child);
    await assert.rejects(() => staff('volunteer', 'checkout', at(stations.classroom, sessions.service,
      { attendance_id: attendance.id, pickup_person_id: people.denied, credential: receipt.security_code })), /not authorized/i);
    await child.locator('[data-state=checked_in]').waitFor();
    await child.getByText('Verify checkout', { exact: true }).click();
    await room.waitForFunction(input => !input.value, await codeField.elementHandle());
    assert.equal(await codeField.inputValue(), '');
  });
  await mark([5, 8], 'Household children shared one rotating receipt code. Incorrect credentials failed, the matching code and supplied QR token released children, and the roster showed timestamps and actor.', async () => {
    const child = roster(room, 'Sage Migration');
    const attendance = receipt.participants.find(item => item.participant_id === people.child);
    const payload = at(stations.classroom, sessions.service, { attendance_id: attendance.id, pickup_person_id: people.trusted });
    const wrong = receipt.security_code === '00000000' ? 'FFFFFFFF' : '00000000';
    await assert.rejects(() => staff('volunteer', 'checkout', { ...payload, credential: wrong }), /match|credential/i);
    assert.equal(receipt.participants.length, 2);
    const linked = await dbFixture.db.query(`select participant_id from private.classroom_attendance where organization_id=$1 and receipt_id=$2`, [organization, receipt.id]);
    assert.deepEqual(linked.rows.map(row => row.participant_id).sort(), [people.child, people.sibling].sort());
    await settleCheckout(room, sessions.service, 'Sage Migration', people.trusted, receipt.security_code);
    await settleCheckout(room, sessions.service, 'Sky Migration', people.parent, receipt.scan_token);
    assert.match(await child.innerText(), /Checked in:.*Synthetic volunteer.*Checked out:.*Synthetic volunteer/s);
    const rotated = await parent('precheck', parentOrder(sessions.arrival, [people.child], rooms.elementary, 'arrival'));
    assert.notEqual(rotated.security_code, receipt.security_code, 'A new check-in issues a new security code');
  });
  await mark('11 registered child review', 'Event-enabled session shows its Classroom registration and checks the registered child in after staff review.', async () => {
    await launch(desk, selectedStation(stations.desk, sessions.event));
    await continueHousehold(desk.locator('article[data-household-id]').filter({ hasText: 'Phoenix Event Child' }));
    await desk.getByRole('button', { name: 'Check in Phoenix Event Child', exact: true }).click();
    await confirmCheckIn(desk);
    await roster(desk, 'Phoenix Event Child').locator('[data-state=checked_in]').waitFor();
    await pdf(desk, async surface => assert.match(await surface.innerText(), /Phoenix Event Child/));
  });

  await mark(16, 'Chromium simulated a device at the inclusive half-mile boundary. Foreground prompt reached the parent and its RPC sent only the session ID.', async () => {
    await viewer.locator('#classroom-family-nearby').getByRole('link', { name: 'Start Check-In' }).waitFor();
    const fields = apiRequests.filter(row => row.action === 'geofence_prompt').map(row => row.keys);
    assert(fields.length);
    for (const keys of fields) assert.deepEqual(keys, ['session_id']);
    const prompt = (await dbFixture.db.query(`
      select parent_user_id, fired_at from private.classroom_geofence_prompts where organization_id=$1
    `, [organization])).rows[0];
    assert.equal(prompt.parent_user_id, users.parent.id);
    assert(prompt.fired_at);

    const outside = await open('parent', { geolocation: { latitude: geofenceBoundary + 0.0001, longitude: 0 } });
    await launch(outside, parentRoute);
    await outside.getByText('Nearby prompts are enabled on this page.', { exact: true }).waitFor();
    assert(!await outside.locator('#classroom-family-nearby').isVisible());
    assert.equal(apiRequests.filter(row => row.action === 'geofence_prompt').length, fields.length);
  });

  const tagAdmin = await open('administrator');
  await launch(tagAdmin, selectedStation(stations.desk, sessions.service));
  await mark('Tenant tag policy', 'The admin UI exposed only arrival-scan and immediate printing. The tenant saved and read back immediate printing while station accounts could not alter it.', async () => {
    const args = { p_organization: organization };
    assert.deepEqual(await dbFixture.rpc('administrator', 'classroom_checkin_tag_policy', args), { mode: 'arrival' });
    await assert.rejects(() => dbFixture.rpc('volunteer', 'classroom_checkin_tag_policy', { ...args, p_mode: 'immediate' }), { code: '42501' });
    await assert.rejects(() => dbFixture.rpc('administrator', 'classroom_checkin_tag_policy', { ...args, p_mode: 'parent_choice' }), { code: '22023' });
    await tagAdmin.getByRole('link', { name: 'Manage', exact: true }).click();
    await tagAdmin.getByText('Tag Printing Settings', { exact: true }).click();
    const policy = tagAdmin.getByRole('group', { name: 'Tag Printing Policy', exact: true });
    assert.deepEqual(await policy.getByRole('button').evaluateAll(buttons => buttons.map(button => button.value)), ['arrival', 'immediate']);
    await policy.getByRole('button', { name: 'Queue Labels at Check-In' }).click();
    assert.equal(await policy.getByRole('button', { pressed: true }).getAttribute('value'), 'immediate');
    const securityTag = tagAdmin.getByLabel('Print a Separate Security Tag', { exact: true });
    await checkClassroomWidths(tagAdmin, async width => {
      const overflow = await securityTag.evaluate(box =>
        [box.closest('label'), box.form].map(node => node.scrollWidth - node.clientWidth));
      assert.deepEqual(overflow, [0, 0], 'Security tag and form fit at ' + width);
    });
    await capture(tagAdmin, '19-tag-settings-off', tagAdmin.locator('form').filter({ has: securityTag }));
    await securityTag.check();
    await capture(tagAdmin, '19-tag-settings-on', tagAdmin.locator('form').filter({ has: securityTag }));
    await tagAdmin.getByRole('button', { name: 'Save Tag Printing Policy', exact: true }).click();
    await tagAdmin.getByText('Tag printing policy saved.', { exact: true }).waitFor();
    assert.deepEqual(await dbFixture.rpc('administrator', 'classroom_checkin_tag_policy', args), { mode: 'immediate' });
  });
  await mark([2, 12, 17], 'Signed-in household parent selected an eligible room and child in the browser. The receipt immediately showed the child, room, code and QR, and the classroom displayed the child as expected.', async () => {
    await launch(room, selectedStation(stations.classroom, sessions.immediate));
    const form = viewer.locator(`form[data-household-id="${household}"]`);
    await form.locator('select[name=session]').selectOption(sessions.immediate);
    await form.locator(`[data-participant-id="${people.sibling}"] select`).selectOption(rooms.elementary);
    assert.equal(await form.locator('select[name=print_mode]').count(), 0);
    assert.equal(await viewer.getByRole('searchbox').count(), 0);
    await viewer.setViewportSize({ width: 390, height: 850 });
    await capture(viewer, '02-signed-in-form', form);
    await form.getByRole('button', { name: 'Pre-Check In', exact: true }).click();
    const panel = viewer.locator('#classroom-family-receipts');
    await panel.getByText('Sky Migration', { exact: false }).first().waitFor();
    const credential = panel.locator('article').first();
    await credential.locator('code').waitFor();
    assert.match(await credential.locator('code').textContent(), /^[0-9A-F]{8}$/);
    assert.equal(await credential.locator('code span').count(), 8);
    assert(await credential.getByRole('img', { name:'Check-In Security Barcode' }).isVisible());
    await capture(viewer, '02-prechecked-security-code', credential);
    await credential.getByText('Show QR Code', {exact:true}).click();
    await credential.getByRole('img', { name: 'Check-in security QR code' }).waitFor();
    await roster(room, 'Sky Migration').locator('[data-state=prechecked]').waitFor();
    await capture(room, '13-prechecked');
  });

  const serviceNote = 'Please send the water bottle home today.';
  await mark('Teacher note', 'The parent saved a note for this service only. It stayed off the expected list before check-in.', async () => {
    const card = viewer.locator('#classroom-family-receipts article').first();
    const notes = card.locator('.kids-service-note');
    await notes.locator('summary').click();
    await notes.locator('textarea').fill(serviceNote);
    await notes.getByRole('button', { name: 'Save Note' }).click();
    await notes.getByText('Note saved for this service.', { exact: true }).waitFor();
    await capture(viewer, '02-service-note', card);
    assert.equal(await roster(room, 'Sky Migration').locator('.roster-service-note').count(), 0);
  });

  await mark('Parent profile images', 'The signed-in synthetic parent saved initial images for the adult and child using a file upload and a simulated camera file.', async () => {
    const profiles = viewer.locator('#classroom-family-households');
    await capture(viewer, '05-my-family', profiles.locator('.kids-profiles').first());
    const adult = await uploadProfile(viewer, profiles, 'Avery Migration', 'AM');
    await capture(viewer, '05-parent-photo', adult);
    const child = await uploadProfile(viewer, profiles, 'Sage Migration', 'SM', true);
    await capture(viewer, '05-parent-child-photo', child);
  });
  await mark(18, 'The active desk reviewed the queued app labels and the arrival QR before printing. Both produced browser PDFs, and attendance remained expected until label pickup was confirmed.', async () => {
    for (const [session, childName] of [[sessions.arrival, 'Sage Migration'], [sessions.immediate, 'Sky Migration']]) {
      const arrivalDesk = session === sessions.immediate ? earlyDesk : desk;
      if (arrivalDesk === desk) await launch(desk, selectedStation(stations.desk, session));
      const current = (await parent('context')).receipts.find(item => item.session_id === session);
      assert(current, 'Parent receipt exists');
      assert.equal(current.state, 'prechecked');
      assert.equal(current.print_mode, session === sessions.immediate ? 'immediate' : 'arrival');
      if (current.print_mode === 'immediate') {
        const queued = earlyDesk.locator(`[data-print-receipt="${current.id}"]`);
        await queued.waitFor();
        await capture(earlyDesk, '11-queued', queued);
        await queued.getByRole('button', { name: 'Review Labels', exact: true }).click();
        await printReviewedLabels(earlyDesk);
        await pdf(earlyDesk, async surface => assert.match(await surface.innerText(), new RegExp(childName)), { file: 'reviewed-immediate-tags.pdf' });
        const competingClaim = { receipt_id: current.id, claim_token: randomUUID(), staff_confirmed: true };
        assert.equal(await staff('volunteer', 'print_claim', at(stations.desk, session, competingClaim)), null);
        await assert.rejects(() => staff('volunteer', 'print_ack', at(stations.desk, session, competingClaim)), /no longer holds/i);
        await queued.getByRole('button', { name: 'Mark labels printed', exact: true }).click();
        await roster(earlyDesk, childName).getByText(/labels waiting/i).first().waitFor();
        await viewer.reload();
        const printed = viewer.locator('#classroom-family-receipt-' + current.id);
        await printed.getByText('Your labels are waiting at the station.').waitFor();
        await capture(viewer, '04-tags-ready', printed);
        await printed.getByRole('button', { name: 'Show My Code' }).click();
        assert(await printed.locator('code').isVisible());
        await capture(viewer, '04-already-printed', printed);
      }
      const scan = current.print_mode === 'arrival' ? current.scan_token : current.security_code;
      await arrivalDesk.getByLabel('Arrival security code or QR scan', { exact: true }).fill(scan);
      if (current.print_mode === 'arrival') {
        await printReviewedLabels(arrivalDesk);
        await pdf(arrivalDesk, async surface => assert.match(await surface.innerText(), new RegExp(childName)), { file: 'reviewed-arrival-tags.pdf' });
        assert.equal((await parent('context')).receipts.find(item => item.id === current.id).printed_at, null);
        assert(await arrivalDesk.getByRole('button', { name: 'Done / Next Family', exact: true }).isDisabled());
        await arrivalDesk.getByRole('button', { name: 'Mark labels printed', exact: true }).click();
        await arrivalDesk.getByText('Labels are waiting for pickup.', { exact: false }).waitFor();
      } else await arrivalDesk.getByRole('button', { name: 'Review arrival', exact: true }).click();
      assert.equal((await parent('context')).receipts.find(item => item.id === current.id).state, 'prechecked');
      await arrivalDesk.getByRole('button', { name: 'Done / Next Family', exact: true }).click();
      await roster(arrivalDesk, childName).locator('[data-state=checked_in]').waitFor();
    }
  });
  await mark('Classroom note', 'The assigned teacher could open the note after arrival. The volunteer desk and Sunday report contained no note.', async () => {
    const child = roster(room, 'Sky Migration');
    await child.getByText('Note for this service', { exact: true }).click();
    await child.getByText(serviceNote, { exact: true }).waitFor();
    assert(!(await room.locator('#sunday-report').innerHTML()).includes(serviceNote));
    assert(!(await roster(earlyDesk, 'Sky Migration').innerHTML()).includes(serviceNote));
    await capture(room, '13-service-note', child);
  });
  await tagAdmin.getByRole('button', { name: 'Scan a QR Code on Arrival', exact: true }).click();
  await tagAdmin.getByRole('button', { name: 'Save Tag Printing Policy', exact: true }).click();
  await tagAdmin.getByText('Tag printing policy saved.', { exact: true }).waitFor();

  await mark(19, 'A pre-check never releases the child. Moving a synthetic session through its end made the linked no-show visible.', async () => {
    const pass = await parent('precheck', parentOrder(sessions.noShow, [people.young], rooms.preK, 'arrival'));
    await assert.rejects(() => staff('volunteer', 'checkout', at(stations.preK, sessions.noShow, {
      attendance_id: pass.participants[0].id, pickup_person_id: people.parent, credential: pass.security_code,
    })), /checked[ -]in|present|release/i);
    await dbFixture.db.query(`
      update private.classroom_sessions set starts_at=now()-interval '2 hours',ends_at=now()-interval '1 hour'
      where id=$1
    `, [sessions.noShow]);
    await launch(room, selectedStation(stations.preK, sessions.noShow));
    await roster(room, 'Drew Migration').locator('[data-state=no_show]').waitFor();
  });

  await mark([13, 14, 20], 'Family manager saw the stale allergy note while check-in still worked, saved a revised parent note, and a new confirmation timestamp was read back.', async () => {
    await launch(viewer, parentRoute);
    const card = viewer.locator(`[data-participant-profile-id="${people.child}"]`);
    await viewer.getByText(/confirm.*allerg|allerg.*confirm/i).first().waitFor();
    await viewer.getByText('Edit Profile · Sage Migration', { exact: true }).click();
    await card.getByLabel(/emergency/i).fill('Updated by the synthetic parent');
    await card.locator('[name=confirm_allergies]').check();
    const saveResult = viewer.waitForResponse(response => response.url().endsWith('/rest/v1/rpc/classroom_checkin_family') &&
      response.request().postDataJSON()?.p_action === 'update_profile');
    await card.getByRole('button', { name: 'Save Profile', exact: true }).click();
    assert((await saveResult).ok());
    const state = (await parent('context')).households.flatMap(item => item.participants).find(item => item.id === people.child);
    assert.equal(state.emergency_note, 'Updated by the synthetic parent');
    assert.equal(state.allergy_review_due, false);
    assert(Date.now() - new Date(state.allergy_confirmed_at) < 60_000);
  });

  await mark('tenant isolation', 'A verified volunteer cannot use a foreign organization ID or see another campus’s station sessions.', async () => {
    await assert.rejects(() => dbFixture.rpc('volunteer', 'classroom_checkin_staff', {
      p_organization: otherOrganization, p_action: 'bootstrap', p_payload: {},
    }), { code: '42501' });
    assert((await dbFixture.rpc('volunteer', 'classroom_checkin_context')).every(scope => scope.id === organization));
  });
}

// Initials are synthetic test files submitted through the app's real file pickers.
// Chromium cannot exercise a physical camera or its permission prompt here.
async function uploadProfile(page, container, name, initials, camera = false) {
  const image = await page.evaluate(text => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 120;
    const pen = canvas.getContext('2d');
    pen.fillStyle = { AC: '#24569c', RC: '#176c5c', GC: '#704090' }[text] || '#944628';
    pen.fillRect(0, 0, 120, 120);
    pen.font = 'bold 60px sans-serif';
    pen.textAlign = 'center';
    pen.fillStyle = 'white';
    pen.fillText(text, 60, 80);
    return canvas.toDataURL('image/png').split(',')[1];
  }, initials);
  const summary = container.getByText('Photo and Care · ' + name, { exact: true });
  const details = summary.locator('..');
  const [loaded] = await Promise.all([
    page.waitForResponse(response => response.url().endsWith('/rest/v1/rpc/classroom_walkthrough') &&
      response.request().method() === 'POST' && response.request().postDataJSON()?.p_action === 'profile'),
    summary.click(),
  ]);
  assert(loaded.ok());
  await loaded.finished();
  const picker = details.getByLabel(camera ? 'Take Photo' : 'Upload Photo');
  if (camera) assert.equal(await picker.getAttribute('capture'), 'environment');
  await picker.setInputFiles({ name: 'synthetic.png', mimeType: 'image/png', buffer: Buffer.from(image, 'base64') });
  await details.getByText('Photo saved.', { exact: true }).waitFor();
  await details.getByRole('img').evaluate(img => img.decode());
  return details;
}

async function verifyFamilyCheckout() {
  const instant = Date.now();
  const session = await staff('administrator', 'save_session', {
    campus_id: campuses.main, name: 'Synthetic family checkout service',
    starts_at: new Date(instant - 60_000).toISOString(), ends_at: new Date(instant + 3_600_000).toISOString(),
  });
  const station = at(stations.desk, session.id);
  const desk = await open('volunteer', { simulatedCamera: true });
  await launch(desk, selectedStation(stations.desk, session.id));
  const checkout = desk.getByRole('region', { name: 'Family checkout' });
  const credential = checkout.getByLabel('Family security code or QR scan', { exact: true });
  const resultList = checkout.getByRole('list', { name: 'Family checkout results' });
  const pickup = checkout.getByRole('dialog', { name: 'Review family pickup' });
  const contact = pickup.getByLabel('Pickup Contact', { exact: true });
  const confirm = pickup.getByRole('button', { name: 'Confirm Checkout' });
  const call = scan => staff('volunteer', 'checkout_family', { ...station, credential: scan });
  const create = (lastName, email, phone, entries) => staff('volunteer', 'create_family', {
    ...station, household_name: `Synthetic ${lastName} Household`, checkin_contact_first_name: 'Guardian',
    checkin_contact_last_name: lastName, checkin_contact_email: email, checkin_contact_phone: phone,
    participants: entries.map(([first_name, years, grade]) => ({
      first_name, last_name: lastName, relationship: 'child', grade,
      birth_date: new Date(instant - Math.round(years * 365.25 * 86_400_000)).toISOString().slice(0, 10),
    })),
  });
  const tagEmail = 'synthetic-family-checkout@example.test';
  const scanHousehold = await create('Checkout', tagEmail, '+12025550185', [['Avery', 8, 3], ['Robin', 4, -1]]);
  const unrelated = await create('Separate', 'synthetic-other-checkout@example.test', '+12025550187', [['Sky', 8, 3]]);
  const unrelatedId = unrelated.participants.find(entry => entry.relationship === 'child').id;
  const borrowed = (house, participants) => ({ ...station,
    household_id: house.household_id, checkin_contact_id: house.checkin_contact_id, participants });
  const third = await staff('volunteer', 'check_in', borrowed(unrelated, order([unrelatedId], rooms.elementary)));
  const eldest = scanHousehold.participants.find(entry => entry.name === 'Avery Checkout').id;
  const youngest = scanHousehold.participants.find(entry => entry.name === 'Robin Checkout').id;

  await mark('Family scan checkout', 'The printed family tag carried one barcode. A simulated tablet camera decode opened a pickup review with three synthetic profile images. An authorized contact checked out both participants across two rooms, and listed each name and classroom. A duplicate scanner submission made no extra writes.', async () => {
    await desk.getByLabel(stationSearchLabel).fill(tagEmail);
    await desk.getByRole('button', { name: 'Search', exact: true }).click();
    const card = desk.locator(`article[data-household-id="${scanHousehold.household_id}"]`);
    await continueHousehold(card);
    await uploadProfile(desk, card, 'Guardian Checkout', 'GC');
    await uploadProfile(desk, card, 'Avery Checkout', 'AC', true);
    await uploadProfile(desk, card, 'Robin Checkout', 'RC');
    await capture(desk, '05-staff-photos', card);
    for (const [name, room] of [['Avery Checkout', rooms.elementary], ['Robin Checkout', rooms.preK]]) {
      await card.getByRole('checkbox', { name, exact: true }).check();
      await card.getByLabel(`Room for ${name}`, { exact: true }).selectOption(room);
    }
    const submitted = desk.waitForResponse(response => response.url().endsWith('/rest/v1/rpc/classroom_checkin_staff') &&
      response.request().postDataJSON()?.p_action === 'check_in');
    await card.getByRole('button', { name: 'Check in selected participants', exact: true }).click();
    await confirmCheckIn(desk);
    const receipt = await (await submitted).json();
    assert.equal(receipt?.participants.length, 2);
    await pdf(desk, async surface => {
      const tag = surface.locator('.classroom-family-label');
      const labels = surface.locator('.classroom-participant-label');
      await labels.filter({ hasText: 'Avery Checkout' }).getByText('Elementary', { exact: true }).waitFor();
      await labels.filter({ hasText: 'Robin Checkout' }).getByText('Pre-K', { exact: true }).waitFor();
      assert.doesNotMatch(await tag.innerText(), /Avery Checkout|Robin Checkout|Guardian Checkout/);
      assert(!((await tag.innerText()).includes(receipt.security_code)));
      assert.equal(await tag.locator('.classroom-print-barcode').count(), 1);
    }, { file: 'family-checkout-tag.pdf' });

    await capture(desk, '12-pickup-scan', checkout);
    await checkout.getByRole('button', { name: 'Scan with camera', exact: true }).click();
    await desk.evaluate(value => { window.classroomTestScan = value; }, receipt.security_code);
    await contact.selectOption(scanHousehold.checkin_contact_id);
    assert.equal(await pickup.getByRole('img').count(), 3);
    await pickup.getByRole('img').evaluateAll(images => Promise.all(images.map(img => img.decode())));
    await capture(desk, '12-pickup-authorized', pickup);
    await confirm.click();
    await checkout.getByText('2 participants checked out.', { exact: true }).waitFor();
    const entries = resultList.getByRole('listitem');
    assert.equal(await entries.count(), 2);
    await entries.filter({ hasText: 'Avery Checkout' }).getByText('Elementary', { exact: true }).waitFor();
    await entries.filter({ hasText: 'Robin Checkout' }).getByText('Pre-K', { exact: true }).waitFor();
    assert.equal(await credential.inputValue(), '');
    for (const name of ['Avery Checkout', 'Robin Checkout']) {
      await roster(desk, name).locator('[data-state=checked_out]').waitFor();
    }
    const readBack = async () => (await dbFixture.db.query(`
      select a.participant_id,a.status,a.checked_out_at,a.checked_out_by,
        (select count(*)::int from private.classroom_audit j where (j.organization_id,j.attendance_id)=(a.organization_id,a.id)
          and j.event_type='checked_out' and j.station_id=$4) as checkout_audits
      from private.classroom_attendance a where a.organization_id=$1 and a.receipt_id in ($2,$3) order by a.participant_id
    `, [organization, receipt.id, third.id, stations.desk])).rows;
    const records = await readBack();
    const familyRows = records.filter(row => row.participant_id !== unrelatedId);
    assert.equal(familyRows.length, 2);
    assert(familyRows.every(row => row.status === 'checked_out' && row.checkout_audits === 1 && row.checked_out_by === users.volunteer.id));
    assert.equal(String(familyRows[0].checked_out_at), String(familyRows[1].checked_out_at));
    assert.equal(records.find(row => row.participant_id === unrelatedId).status, 'checked_in');
    await credential.fill(receipt.scan_token);
    await credential.press('Enter');
    await contact.selectOption(scanHousehold.checkin_contact_id);
    await confirm.click();
    await checkout.getByText('This family has already checked out.', { exact: true }).waitFor();
    assert.deepEqual(await readBack(), records);
  });

  await mark('Family scan checkout boundaries', 'Wrong credentials, a different station or session, and a missing staff grant were refused. A revoked pickup permission left the entire family checked in and added no checkout audit.', async () => {
    const receipt = await staff('volunteer', 'check_in', borrowed(scanHousehold, [
      ...order([eldest], rooms.elementary), ...order([youngest], rooms.preK),
    ]));
    await assert.rejects(() => call(randomUUID()), { code: '42501' });
    await assert.rejects(() => staff('volunteer', 'checkout_family', at(stations.classroom, session.id, { credential: receipt.scan_token })), { code: '42501' });
    await assert.rejects(() => staff('volunteer', 'checkout_family', at(stations.desk, sessions.service, { credential: receipt.scan_token })), { code: '42501' });
    await assert.rejects(() => staff('ordinary', 'checkout_family', { ...station, credential: receipt.scan_token }), { code: '42501' });
    await dbFixture.db.query(`insert into private.classroom_pickup_people (organization_id,participant_id,person_id,status,updated_by)
      values($1,$2,$3,'not_authorized',$4)`, [organization, youngest, scanHousehold.checkin_contact_id, users.administrator.id]);
    try {
      await credential.fill(receipt.security_code);
      await credential.press('Enter');
      await contact.selectOption(scanHousehold.checkin_contact_id);
      await pickup.getByRole('alert').filter({ hasText: /NOT AUTHORIZED/ }).waitFor();
      assert(await confirm.isDisabled());
      await capture(desk, '12-pickup-blocked', pickup);
      await pickup.getByRole('button', { name: 'Cancel' }).click();
      assert.equal((await call(receipt.scan_token)).reason, 'pickup_not_authorized');
      const attendance = (await dbFixture.db.query(`select status,checked_out_at from private.classroom_attendance
        where organization_id=$1 and receipt_id=$2`, [organization, receipt.id])).rows;
      assert.deepEqual(attendance, Array.from({ length: 2 }, () => ({ status: 'checked_in', checked_out_at: null })));
      assert.equal((await dbFixture.db.query(`select count(*)::int as total from private.classroom_audit j
        join private.classroom_attendance a on (a.organization_id,a.id)=(j.organization_id,j.attendance_id)
        where a.organization_id=$1 and a.receipt_id=$2 and j.event_type='checked_out'`, [organization, receipt.id])).rows[0].total, 0);
    } finally {
      await dbFixture.db.query(`delete from private.classroom_pickup_people where (organization_id,participant_id,person_id)=($1,$2,$3)`,
        [organization, youngest, scanHousehold.checkin_contact_id]);
    }
    assert.equal((await call(receipt.scan_token)).released_count, 2);
    assert.equal((await call(third.scan_token)).released_count, 1);
  });
}

async function verifyRoomAssignments() {
  const assignment = { room_id: rooms.support, household_id: household, participant_id: people.assigned };
  const supportSelection = at(stations.support, sessions.addendum, family(order([people.assigned], rooms.support)));
  const home = selectedStation(stations.desk, sessions.addendum);
  const admin = await open('administrator', { signIn: home });
  const desk = await open('volunteer');
  await launch(desk, home);
  const classroom = await open('volunteer');
  await launch(classroom, selectedStation(stations.support, sessions.addendum));
  const parentViewer = await open('parent');
  const parentOption = async () => {
    await launch(parentViewer, path(parentPage, { organization }));
    const form = parentViewer.locator(`form[data-household-id="${household}"]`);
    await form.locator('select[name=session]').selectOption(sessions.addendum);
    return form.locator(`[data-participant-id="${people.assigned}"] option[value="${rooms.support}"]`);
  };

  const eligible = async () => (await parent('context')).sessions
    .find(session => session.id === sessions.addendum).rooms.find(room => room.id === rooms.support)
    .eligible_people_by_household[household] || [];
  const loadSearch = async (page, query) => {
    await page.getByLabel(stationSearchLabel).fill(query);
    await page.getByRole('button', { name: 'Search', exact: true }).click();
    return continueHousehold(page.locator(`article[data-household-id="${household}"]`));
  };

  await mark('Addendum 2 assignment gating and tenant isolation', 'Staff and parent eligibility rejected an unassigned child. A station operator cannot assign children, and administrators are limited to their own tenant and rooms.', async () => {
    assert(!(await eligible()).includes(people.assigned));
    assert.equal(await (await parentOption()).count(), 0);
    await assert.rejects(() => staff('volunteer', 'check_in', supportSelection), /eligib|assign/i);
    await assert.rejects(() => parent('precheck', parentOrder(sessions.addendum, [people.assigned], rooms.support, 'arrival')), /eligib|assign/i);
    await assert.rejects(() => staff('volunteer', 'assign_participant_to_room', assignment), { code: '42501' });
    assert((await dbFixture.rpc('foreignAdmin', 'classroom_checkin_context')).some(entry => entry.id === otherOrganization && entry.role === 'admin'));
    await assert.rejects(() => staff('foreignAdmin', 'assign_participant_to_room', assignment), { code: '42501' });
    await assert.rejects(() => staff('administrator', 'assign_participant_to_room', { ...assignment, room_id: rooms.foreign }));
    assert.deepEqual(await staff('administrator', 'list_room_assignments', { room_id: rooms.support }), []);
  });

  await mark('Addendum 2 assignment and roster', 'A Classroom administrator assigned one synthetic child through family search. The admin list, parent room eligibility and station booking all reflected the assignment.', async () => {
    const card = await loadSearch(admin, 'Rowan Synthetic');
    const destination = card.getByLabel('Assignment room for Rowan Synthetic', { exact: true });
    await destination.selectOption(rooms.support);
    const [mutation] = await Promise.all([
      admin.waitForResponse(response => response.url().endsWith('/rest/v1/rpc/classroom_checkin_staff') &&
        response.request().postDataJSON()?.p_action === 'assign_participant_to_room'),
      card.getByRole('button', { name: 'Assign Rowan Synthetic to room', exact: true }).click(),
    ]);
    assert(mutation.ok());
    assert((await eligible()).includes(people.assigned));
    const assigned = await parentOption();
    await assigned.waitFor({ state: 'attached' });
    assert.deepEqual(await assigned.locator('..').locator('option:not([value=""])').evaluateAll(options =>
      options.map(option => option.value)), [rooms.support]);
    await capture(parentViewer, '02-assigned-room', assigned.locator('../..'));
    assert.deepEqual((await staff('administrator', 'list_room_assignments', { room_id: rooms.support }))
      .map(item => [item.participant_id, item.household_id]), [[people.assigned, household]]);
    await admin.getByRole('link', { name: 'Manage', exact: true }).click();
    const section = admin.locator('details').filter({ has: admin.getByText('Room assignments', { exact: true }) });
    await section.getByText('Room assignments', { exact: true }).click();
    await section.getByLabel('Assignment-only room', { exact: true }).selectOption(rooms.support);
    await section.getByRole('button', { name: 'Load room assignments', exact: true }).click();
    await section.getByRole('button', { name: 'Remove assignment for Rowan Synthetic', exact: true }).waitFor();
    const familyRow = await loadSearch(desk, 'Rowan Synthetic');
    const option = familyRow.getByLabel('Room for Rowan Synthetic', { exact: true }).locator(`option[value="${rooms.support}"]`);
    assert.equal(await option.evaluate(node => node.disabled), false);
    assert.deepEqual(await option.locator('..').locator('option:not([value=""])').evaluateAll(options =>
      options.map(option => option.value)), [rooms.support]);
  });

  await mark('Addendum 2 classroom acceptance', 'A mixed-room check-in printed labels and the classroom roster included only the participant checked into that room.', async () => {
    await launch(desk, home);
    const card = await loadSearch(desk, 'Rowan Synthetic');
    for (const [name, id] of [['Rowan Synthetic', rooms.support], ['Ari Synthetic', rooms.elementary], ['Drew Migration', rooms.preK]]) {
      await card.getByRole('checkbox', { name, exact: true }).check();
      await card.getByLabel(`Room for ${name}`, { exact: true }).selectOption(id);
    }
    await capture(desk, '09-mixed-assigned-rooms', card);
    await card.getByRole('button', { name: 'Check in selected participants', exact: true }).click();
    await confirmCheckIn(desk);
    await pdf(desk, async surface => {
      assert.equal(await surface.locator('.classroom-participant-label').count(), 3);
      assert.equal(await surface.locator('.classroom-participant-label img.classroom-print-room-logo').count(), 0);
    });
    await roster(classroom, 'Rowan Synthetic').locator('[data-state=checked_in]').waitFor();
    assert.equal(await roster(classroom, 'Ari Synthetic').count(), 0);
  });

  await mark('Addendum 2 revoked room assignment', 'Revoking the assignment removed future eligibility and the assignment listing, while the child already in the room kept a recorded check-out and could not re-enter that assignment-only room.', async () => {
    const section = admin.locator('details').filter({ has: admin.getByText('Room assignments', { exact: true }) });
    if (!(await section.evaluate(element => element.open))) {
      await section.getByText('Room assignments', { exact: true }).click();
    }
    await section.getByLabel('Assignment-only room', { exact: true }).selectOption(rooms.support);
    await section.getByRole('button', { name: 'Load room assignments', exact: true }).click();
    const [mutation] = await Promise.all([
      admin.waitForResponse(response => response.url().endsWith('/rest/v1/rpc/classroom_checkin_staff') &&
        response.request().postDataJSON()?.p_action === 'revoke_participant_from_room'),
      section.getByRole('button', { name: 'Remove assignment for Rowan Synthetic', exact: true }).click(),
    ]);
    assert(mutation.ok());
    assert.deepEqual(await staff('administrator', 'list_room_assignments', { room_id: rooms.support }), []);
    assert(!(await eligible()).includes(people.assigned));
    const record = (await staff('volunteer', 'roster', at(stations.support, sessions.addendum))).find(row => row.participant_id === people.assigned);
    assert.equal(record.status, 'checked_in');
    const receipt = (await parent('context')).receipts.find(row => row.session_id === sessions.addendum);
    assert.equal((await staff('volunteer', 'checkout', at(stations.support, sessions.addendum, {
      attendance_id: record.id, pickup_person_id: people.parent, credential: receipt.security_code,
    }))).status, 'checked_out');
    await assert.rejects(() => staff('volunteer', 'check_in', supportSelection), /eligib|assign/i);
  });
}

async function verifyApprovedClassroomArtwork() {
  const item = 'Addendum 2 approved PNGs';
  if (!ownerLogosAvailable) {
    block(item, 'The owner’s Lion and Crown PNGs are unavailable in the build. No substitute images were loaded.');
  }
  const evidence = ownerLogosAvailable
    ? 'The Lion PNG loaded on Nursery, Toddlers and Early Elementary labels. The Crown PNG loaded on Upper Elementary and Level Up labels. The unconfigured room label had no logo and the family receipt carried the church logo.'
    : 'The named-room print path rendered all six participant labels and left labels unbranded where owner artwork was unavailable.';
  await mark(ownerLogosAvailable ? item : 'Addendum 2 missing-artwork fallback', evidence, async () => {
    if (ownerLogosAvailable) assert.notEqual(logoAssets.lion, logoAssets.crown, 'Lion and Crown must resolve to distinct files');
    const campus = await staff('administrator', 'save_campus', { name: 'Synthetic Artwork Campus', time_zone: 'UTC' });
    const station = await staff('administrator', 'save_station', {
      campus_id: campus.id, name: 'Synthetic Artwork Desk', mode: 'volunteer',
    });
    const session = await staff('administrator', 'save_session', {
      campus_id: campus.id, name: 'Synthetic Artwork Session', print_mode: 'arrival',
      starts_at: new Date(Date.now() - 60_000).toISOString(), ends_at: new Date(Date.now() + 3_600_000).toISOString(),
    });
    const roomCases = [
      { room: 'Nursery', key: 'lion', firstName: 'Ivy' },
      { room: 'Toddlers', key: 'lion', firstName: 'Ash' },
      { room: 'Early Elementary', key: 'lion', firstName: 'River' },
      { room: 'Upper Elementary', key: 'crown', firstName: 'Sage' },
      { room: 'Level Up', key: 'crown', firstName: 'Sky', assignmentOnly: true },
      { room: 'Generic Classroom', key: null, firstName: 'Lake' },
    ];
    const roomsByName = new Map();
    for (const entry of roomCases) {
      const room = await staff('administrator', 'save_room', {
        campus_id: campus.id, name: entry.room, label_logo: entry.key, assignment_only: entry.assignmentOnly === true,
      });
      roomsByName.set(entry.room, room.id);
    }
    const artworkHousehold = await staff('volunteer', 'create_family', at(station.id, session.id, {
      household_name: 'Synthetic Artwork Household', checkin_contact_first_name: 'Taylor',
      checkin_contact_last_name: 'Artwork Proof', checkin_contact_phone: '+12025550196',
      participants: roomCases.map(entry => ({ first_name: entry.firstName, last_name: 'Artwork Proof', relationship: 'child' })),
    }));
    for (const entry of roomCases.filter(item => item.assignmentOnly)) {
      const participant = artworkHousehold.participants.find(person => person.name === `${entry.firstName} Artwork Proof`);
      await staff('administrator', 'assign_participant_to_room', {
        room_id: roomsByName.get(entry.room), household_id: artworkHousehold.household_id, participant_id: participant.id,
      });
    }

    const desk = await open('volunteer');
    await launch(desk, selectedStation(station.id, session.id));
    await desk.getByLabel(stationSearchLabel).fill('Synthetic Artwork Household');
    await desk.getByRole('button', { name: 'Search', exact: true }).click();
    const card = desk.locator(`article[data-household-id="${artworkHousehold.household_id}"]`);
    await continueHousehold(card);
    for (const entry of roomCases) {
      const name = `${entry.firstName} Artwork Proof`;
      await card.getByRole('checkbox', { name, exact: true }).check();
      await card.getByLabel(`Room for ${name}`, { exact: true }).selectOption(roomsByName.get(entry.room));
    }
    await card.getByRole('button', { name: 'Check in selected participants', exact: true }).click();
    await confirmCheckIn(desk);
    await pdf(desk, async surface => {
      assert.equal(await surface.locator('.classroom-participant-label').count(), roomCases.length);
      for (const entry of roomCases) {
        const name = `${entry.firstName} Artwork Proof`;
        const label = surface.locator('.classroom-participant-label').filter({
          has: desk.getByRole('heading', { name, exact: true }),
        });
        assert.equal(await label.getByText(entry.room, { exact: true }).count(), 1);
        const logo = label.locator('img.classroom-print-room-logo');
        const expectedAsset = entry.key ? logoAssets[entry.key] : null;
        assert.equal(await logo.count(), expectedAsset ? 1 : 0);
        if (expectedAsset) {
          assert.equal(new URL(await logo.getAttribute('src'), origin).pathname, expectedAsset);
          assert(await logo.evaluate(node => node.complete && node.naturalWidth > 0));
          assert.equal(await logo.evaluate(node => getComputedStyle(node).filter), 'grayscale(1)');
        }
      }
      const receipt = surface.locator('.classroom-family-label');
      assert.equal(await receipt.count(), 1);
      assert.equal(await receipt.locator('img.classroom-print-room-logo').getAttribute('src'), '/assets/images/logo-gold.png');
    });
  });
}

async function verifyImport() {
  await mark([15, 24], 'A synthetic administrator signs in from the preview, loads a Planning Center CSV, reviews the overwrite plan, confirms, and re-runs with zero children or households created.', async () => {
    const enabled = await open('migration', { signIn: importPage });
    const disabled = await open('volunteer');
    await launch(disabled, importPage);
    await disabled.getByText('Classroom administrator access is required.', { exact: true }).waitFor();
    assert(!await disabled.locator('#planning-center-file').isVisible());
    await enabled.locator('#planning-center-file').setInputFiles(fileURLToPath(new URL('fixtures/classroom-planning-center-synthetic.csv', import.meta.url)));
    const report = enabled.locator('#planning-center-report');
    const review = enabled.getByRole('button', { name: 'Run dry run', exact: true });
    await review.click();
    await report.getByText('Households matched 1, created 2.').waitFor();
    await report.getByText('Children matched 1, created 4.').waitFor();
    await report.getByText(/Children with allergies in this export 1/).waitFor();
    await report.getByText(/grade/i).first().waitFor();
    await enabled.getByRole('button', { name: 'Confirm import', exact: true }).click();
    await report.getByRole('heading', { name: 'Import complete', exact: true }).waitFor();
    await review.click();
    await report.getByText('Households matched 3, created 0.').waitFor();
    await report.getByText('Children matched 5, created 0.').waitFor();
    await enabled.getByRole('button', { name: 'Confirm import', exact: true }).click();
    await report.getByRole('heading', { name: 'Import complete', exact: true }).waitFor();
    await report.getByText('Households matched 3, created 0.').waitFor();
    await report.getByText('Children matched 5, created 0.').waitFor();
    const mixed = [
      'Household ID,Child ID,First Name,Last Name,Parent First Name,Parent Last Name,Parent Email,Birthday',
      'pc-review,pc-1,Lee,Sample,Avery,Sample,avery-review@example.test,9/1/2020',
      'pc-review,pc-2,River,Sample,Avery,Sample,avery-review@example.test,2/30/2020',
      ',,,,,,,'
    ].join('\r\n');
    await enabled.locator('#planning-center-file').setInputFiles({
      name: 'review.csv', mimeType: 'text/csv', buffer: Buffer.from(mixed)
    });
    await review.click();
    await report.getByText('Source records 3. Ready 1. Excluded 2.').waitFor();
    await report.getByText(/Invalid date of birth.*Records 2\./).waitFor();
    await report.getByText(/Empty record.*Records 3\./).waitFor();
    await enabled.getByRole('button', { name: 'Confirm import', exact: true }).click();
    await report.getByText('Source records 3. Confirmed 1. Excluded 2.').waitFor();
    await report.getByText(/Invalid date of birth.*Records 2\./).waitFor();
    await report.getByText(/Empty record.*Records 3\./).waitFor();
    assert(signIns.includes('migration'));
  });
}

async function verifyTenantClassrooms() {
  await mark('Tenant classroom configuration and all-age eligibility', 'A tenant administrator configured a campus time zone and created age- and grade-based rooms from scratch. A volunteer checked in an adult and a teen in their eligible rooms, and the server refused cross-band and other-tenant access.', async () => {
    const campus = campuses.main;
    const page = await open('administrator');
    await launch(page, path(staffPage, { organization }));
    await page.getByRole('link', { name: 'Manage', exact: true }).click();
    const campusSettings = page.locator('details').filter({ has: page.getByText('Campus settings', { exact: true }) });
    await campusSettings.getByText('Campus settings', { exact: true }).click();
    assert.equal(await campusSettings.getByLabel('Time zone', { exact: true }).inputValue(), 'America/Chicago');
    await campusSettings.getByLabel('Saved campus', { exact: true }).selectOption(campus);
    assert.equal(await campusSettings.getByLabel('Time zone', { exact: true }).inputValue(), 'UTC');
    await campusSettings.getByLabel('Time zone', { exact: true }).fill('America/Chicago');
    await campusSettings.getByRole('button', { name: 'Save campus', exact: true }).click();
    await page.getByText('Campus saved.', { exact: true }).waitFor();
    const configuredCampus = (await staff('administrator', 'bootstrap', {})).campuses.find(entry => entry.id === campus);
    assert.equal(configuredCampus.time_zone, 'America/Chicago');
    const settings = page.locator('details').filter({ has: page.getByText('Room settings', { exact: true }) });
    for (const [name, fields] of [
      ['Synthetic Adult Room', { 'Minimum age in years': '30', 'Maximum age in years': '55' }],
      ['Synthetic Teen Room', { 'Minimum grade': '6', 'Maximum grade': '12' }],
    ]) {
      await settings.getByText('Room settings', { exact: true }).click();
      assert.equal(await settings.getByLabel('Room preset', { exact: true }).count(), 0);
      await settings.getByLabel('Room name', { exact: true }).fill(name);
      await settings.getByLabel('Campus', { exact: true }).selectOption(campus);
      for (const [label, value] of Object.entries(fields)) {
        const field = settings.getByLabel(label, { exact: true });
        if (await field.evaluate(el => el.tagName) === 'SELECT') await field.selectOption(value);
        else await field.fill(value);
      }
      if (name === 'Synthetic Teen Room') {
        await settings.getByLabel('Require a cleared background check', { exact: true }).check();
        await settings.getByLabel('Background check category', { exact: true }).selectOption('youth');
      }
      await settings.getByRole('button', { name: 'Save room', exact: true }).click();
      await page.getByText('Room saved.', { exact: true }).waitFor();
    }
    const saved = (await staff('administrator', 'bootstrap', {})).rooms;
    const adult = saved.find(room => room.name === 'Synthetic Adult Room' && room.campus_id === campus);
    const teen = saved.find(room => room.name === 'Synthetic Teen Room' && room.campus_id === campus);
    assert.deepEqual([adult.min_age, adult.max_age, teen.min_grade, teen.max_grade], [30, 55, 6, 12]);
    assert.equal(teen.background_check_area, 'youth');
    const eventTime = { starts_at: new Date(Date.now() - 60_000).toISOString(), ends_at: new Date(Date.now() + 3_600_000).toISOString() };
    const session = await staff('administrator', 'save_session', { ...eventTime, name: 'Synthetic Mixed Ages', campus_id: campus });
    await assert.rejects(() => staff('volunteer', 'check_in', at(stations.desk, session.id, family(order([people.youth], adult.id)))), /eligib/i);
    const selection = [{ participant_id: people.parent, room_id: adult.id }, { participant_id: people.youth, room_id: teen.id }];
    await assert.rejects(() => staff('volunteer', 'check_in', at(stations.desk, session.id, family(selection))), { code: '42501' });
    const checked = await staff('uncleared', 'check_in', at(stations.desk, session.id, family(selection)));
    assert.deepEqual(checked.participants.map(entry => entry.room_id).sort(), [adult.id, teen.id].sort());
    const station = await open('volunteer');
    await launch(station, selectedStation(stations.desk, session.id));
    for (const name of ['Avery Migration', 'Morgan Teen']) await roster(station, name).locator('[data-state=checked_in]').waitFor();
    const foreign = await dbFixture.rpc('foreignAdmin', 'classroom_checkin_staff', {
      p_organization: otherOrganization, p_action: 'bootstrap', p_payload: {},
    });
    assert(foreign.rooms.every(room => room.id !== adult.id && room.id !== teen.id));
  });
}

async function verifyLinkedEvent() {
  await mark(11, 'A tenant event registration flowed into a linked classroom session. The station listed and checked in the registered participant after staff review, without a manual check-in registration.', async () => {
    const dates = { starts_at: new Date(Date.now() - 60_000).toISOString(), ends_at: new Date(Date.now() + 3_600_000).toISOString() };
    const platformEvent = (action, payload) => dbFixture.rpc('administrator', 'platform_events', {
      p_organization: organization, p_action: action, p_payload: payload,
    });
    const event = await platformEvent('save_event', { ...dates, name: 'Synthetic Linked Community Event' });
    const enrolled = await platformEvent('register_person', {
      event_id: event.id, household_id: household, person_id: people.assigned,
    });
    assert.equal(enrolled.status, 'registered');
    const key = `platform:${event.id}`;
    const catalog = await dbFixture.rpc('administrator', 'classroom_checkin_event_catalog', { p_organization: organization });
    assert(catalog.some(entry => entry.key === key && entry.name === event.name));
    const session = await staff('administrator', 'save_session', {
      ...dates, name: 'Synthetic Linked Community Event Check-In', campus_id: campuses.main, event_key: key,
    });
    const page = await open('volunteer');
    await launch(page, selectedStation(stations.desk, session.id));
    await continueHousehold(page.locator('article[data-household-id]').filter({ hasText: 'Rowan Synthetic' }));
    await page.getByRole('button', { name: 'Check in Rowan Synthetic', exact: true }).click();
    await confirmCheckIn(page);
    await pdf(page, async surface => assert.match(await surface.innerText(), /Rowan Synthetic/));
    await roster(page, 'Rowan Synthetic').locator('[data-state=checked_in]').waitFor();
    const manual = await dbFixture.db.query(`select count(*)::int as count from private.classroom_event_registrations
      where organization_id=$1 and session_id=$2`, [organization, session.id]);
    assert.equal(manual.rows[0].count, 0);
  });
}

async function verifyAllergyRound() {
  const nameA = 'Synthetic Child A';
  const nameB = 'Synthetic Child B';
  const nameC = 'Synthetic Child C';
  const emergencyA = 'Synthetic emergency plan in the blue bag';
  const session = await staff('administrator', 'save_session', {
    campus_id: campuses.main, name: 'Synthetic Allergy proof service', print_mode: 'arrival',
    starts_at: new Date(Date.now() - 60_000).toISOString(), ends_at: new Date(Date.now() + 3_600_000).toISOString(),
  });
  const deskRoute = selectedStation(stations.desk, session.id);
  const familyRoute = path(parentPage, { organization });
  const desk = await open('volunteer');
  const viewer = await open('parent', { signIn: familyRoute });
  const squad = await open('volunteer');
  await launch(desk, deskRoute);
  await launch(squad, selectedStation(stations.classroom, session.id));
  const status = participant => roster(desk, participant).locator('[data-state=checked_in]');
  const readProfile = async personId => (await parent('context')).households
    .flatMap(item => item.participants).find(item => item.id === personId);
  const noProfile = async () => assert.equal((await dbFixture.db.query(`select count(*)::int as count
    from private.classroom_participant_profiles where organization_id=$1 and person_id=$2`,
  [organization, people.allergyB])).rows[0].count, 0, 'Child B has no participant allergy profile');
  let receipt;
  let receiptC;

  await mark('Allergy 4', 'The parent saw the stale and never-filled prompts, continued into check-in with both outstanding, then used Confirm to stamp a new timestamp displayed in the allergy section. Edit opened the profile and the confirmed allergies and emergency note were preserved.', async () => {
    const form = viewer.locator(`form[data-household-id="${household}"]`);
    await form.locator('select[name=session]').selectOption(session.id);
    const control = form.locator(`[data-participant-id="${people.allergyA}"]`);
    const neverFilled = form.locator(`[data-participant-id="${people.allergyB}"]`);
    const stale = control.getByText(/^Please confirm .*allergy information is current\.?$/);
    await stale.waitFor();
    await neverFilled.getByText(/^Please confirm .*allergy information is current\.?$/).waitFor();
    assert.equal((await readProfile(people.allergyA)).allergy_review_due, true);
    await control.getByRole('button', { name: 'Edit', exact: true }).click();
    const editor = viewer.locator(`[data-participant-profile-id="${people.allergyA}"]`);
    await editor.getByLabel('Emergency note', { exact: true }).waitFor();
    await viewer.setViewportSize({ width: 390, height: 850 });
    await capture(viewer, '05-child-profile', editor);
    await control.locator('select').selectOption(rooms.elementary);
    await neverFilled.locator('select').selectOption(rooms.elementary);
    await form.getByRole('button', { name: 'Pre-Check In', exact: true }).click();
    await viewer.locator('#classroom-family-receipts').getByText(nameA, { exact: false }).first().waitFor();
    receipt = (await parent('context')).receipts.find(item => item.session_id === session.id);
    assert.equal(receipt.state, 'prechecked');
    assert.equal((await readProfile(people.allergyA)).allergy_review_due, true);
    const [confirmed] = await Promise.all([
      viewer.waitForResponse(response => response.url().endsWith('/rest/v1/rpc/classroom_checkin_family') &&
        response.request().postDataJSON()?.p_payload?.confirm_allergies === true),
      control.getByRole('button', { name: 'Confirm', exact: true }).click(),
    ]);
    assert(confirmed.ok());
    await stale.waitFor({ state: 'hidden' });
    const state = await readProfile(people.allergyA);
    assert.equal(state.allergy_review_due, false);
    assert(Math.abs(Date.now() - Date.parse(state.allergy_confirmed_at)) < 60_000);
    if (!(await editor.isVisible())) await viewer.getByText(`Edit Profile · ${nameA}`, { exact: true }).click();
    const displayed = await editor.locator('time').getAttribute('datetime');
    assert.equal(Date.parse(displayed), Date.parse(state.allergy_confirmed_at));
    assert.deepEqual(state.allergies, ['food dye', 'oranges']);
    assert.equal(state.emergency_note, emergencyA);
    await noProfile();
  });

  receipt ??= (await parent('context')).receipts.find(item => item.session_id === session.id) ||
    await parent('precheck', parentOrder(session.id, [people.allergyA, people.allergyB], rooms.elementary, 'arrival'));

  await mark('Allergy 1', 'The check-in desk’s arrival QR prompted staff to review and print two participant labels and the security receipt. A had a 0.56 in red care marker, with food dye and oranges printed. B and the receipt had no allergy marker or text.', async () => {
    await desk.getByLabel('Arrival security code or QR scan', { exact: true }).fill(receipt.scan_token);
    await printReviewedLabels(desk);
    try {
      await pdf(desk, async surface => {
        const labels = surface.locator('.classroom-participant-label');
        const a = labels.filter({ has: desk.getByRole('heading', { name: nameA, exact: true }) });
        const b = labels.filter({ has: desk.getByRole('heading', { name: nameB, exact: true }) });
        assert.equal(await labels.count(), 2);
        await a.getByText('Allergies: food dye, oranges', { exact: true }).waitFor();
        const dot = a.locator('.classroom-print-label-dot');
        const [width, height, fill] = await dot.evaluate(node => {
          const style = getComputedStyle(node);
          return [parseFloat(style.width), parseFloat(style.height),
            getComputedStyle(node.querySelector('circle')).fill];
        });
        assert.equal(fill, 'rgb(172, 17, 28)');
        assert.equal(await dot.textContent(), 'RED');
        for (const actual of [width, height]) {
          assert(Math.abs(actual - 96 * .56) <= .1);
        }
        assert.equal(await b.locator('.classroom-print-label-dot, .classroom-print-dot').count(), 0);
        assert.doesNotMatch(await b.innerText(), /allerg|food dye|oranges/i);
        const familyLabel = surface.locator('.classroom-family-label');
        assert.equal(await familyLabel.locator('.classroom-print-label-dot').count(), 0);
        assert.doesNotMatch(await familyLabel.innerText(), /allerg|food dye|oranges/i);
      }, { file: 'allergy-labels.pdf', pageCount: 3 });
    } finally {
      await desk.getByRole('button', { name: 'Mark labels printed', exact: true }).click();
      await desk.getByRole('button', { name: 'Done / Next Family', exact: true }).click();
    }
    await status(nameB).waitFor();
  });

  await mark('Allergy 2', 'The desk roster grouped checked-in A, with both allergies and the emergency note, and C, with Own treats, into Elementary and Pre-K. B was absent. The Own treats filter selected C. One print action generated a desk copy and two separate classroom copies.', async () => {
    receiptC = await staff('volunteer', 'check_in', at(stations.desk, session.id, {
      household_id: otherHousehold, checkin_contact_id: people.eventGuardian,
      participants: order([people.allergyC], rooms.preK),
    }));
    const allergies = desk.getByRole('region', { name: 'Allergy Roster', exact: true });
    const elementary = allergies.locator(`[data-room-id="${rooms.elementary}"]`);
    const preK = allergies.locator(`[data-room-id="${rooms.preK}"]`);
    await elementary.getByText(nameA, { exact: true }).waitFor();
    await elementary.getByText(/food dye, oranges/).waitFor();
    await elementary.getByText(new RegExp(emergencyA)).waitFor();
    await preK.getByText(nameC, { exact: true }).waitFor();
    assert.equal(await allergies.getByText(nameB, { exact: true }).count(), 0);
    const cTreats = preK.getByRole('checkbox', { name: `Own treats from home for ${nameC}` });
    assert.equal(await cTreats.isChecked(), true);
    const aTreats = elementary.getByRole('checkbox', { name: `Own treats from home for ${nameA}` });
    for (const checked of [true, false]) {
      const [update] = await Promise.all([
        desk.waitForResponse(response => response.url().endsWith('/rest/v1/rpc/classroom_checkin_staff') &&
          response.request().postDataJSON()?.p_action === 'set_own_treats'),
        aTreats.setChecked(checked),
      ]);
      assert(update.ok());
      assert.equal((await readProfile(people.allergyA)).own_treats, checked);
    }
    const filter = allergies.getByRole('checkbox', { name: 'Only participants with own treats' });
    await filter.check();
    await elementary.waitFor({ state: 'hidden' });
    await preK.getByText(nameC, { exact: true }).waitFor();
    await filter.uncheck();
    await elementary.getByText(nameA, { exact: true }).waitFor();
    await allergies.getByRole('button', { name: 'Print Selected Care List', exact: true }).click();
    await pdf(desk, async surface => {
      const master = surface.locator('.classroom-print-allergy-roster');
      const copy = master.locator('.classroom-print-desk-copy');
      const roomCopies = master.locator('.classroom-print-room-copy');
      assert.equal(await copy.count(), 1);
      assert.equal(await roomCopies.count(), 2);
      assert.match(await copy.innerText(), /Synthetic Child A/);
      assert.match(await copy.innerText(), /Synthetic Child C/);
      assert.doesNotMatch(await master.innerText(), /Synthetic Child B/);
      for (const [room, expected, excluded, detail] of [[rooms.elementary, nameA, nameC, emergencyA], [rooms.preK, nameC, nameA, 'Own treats']]) {
        const text = await roomCopies.filter({ has: desk.locator(`[data-room-id="${room}"]`) }).innerText();
        assert(text.includes(expected));
        assert(text.includes(detail));
        assert(!text.includes(excluded));
      }
    }, { file: 'allergy-roster.pdf', pageCount: 3 });
  });

  await mark('Allergy classroom room isolation', 'The Elementary station printed A and B, with a red dot and inline allergies only for A. C was checked into Pre-K and stayed outside the Elementary printout.', async () => {
    await squad.getByRole('button', { name: 'Print Classroom Roster', exact: true }).click();
    await pdf(squad, async surface => {
      const full = surface.locator('.classroom-print-full-roster');
      const rowA = full.getByRole('row').filter({ hasText: nameA }).locator('.classroom-print-roster-name');
      const rowB = full.getByRole('row').filter({ hasText: nameB }).locator('.classroom-print-roster-name');
      assert.equal(await rowA.locator('.classroom-print-dot').count(), 1);
      assert.match(await rowA.locator('.classroom-print-dot').evaluate(node => getComputedStyle(node).color), /^rgb\((1[5-9]\d|2\d\d), (\d|[1-7]\d), (\d|[1-7]\d)\)$/);
      assert.match(await rowA.locator('.classroom-print-inline-allergies').innerText(), /food dye, oranges/);
      assert.equal(await rowB.locator('.classroom-print-dot, .classroom-print-inline-allergies').count(), 0);
      assert.doesNotMatch(await full.innerText(), /Synthetic Child C/);
    }, { pageCount: 1 });
  });

  await mark('Allergy 3', 'Through signed-in Family Hub, the synthetic parent edited A’s structured allergy list, emergency note and Own treats flag. They had no visibility into C, no right to write C, and no staff roster. Signed-out browser and direct database role requests were refused.', async () => {
    const hub = viewer;
    await launch(hub, '/family-hub.html?organization=synthetic-classroom-preview');
    const editor = hub.locator(`[data-allergy-profile-id="${people.allergyA}"]`);
    await editor.getByText('Edit allergy information', { exact: true }).click();
    const allergyList = editor.getByLabel('Allergies, one per line', { exact: true });
    assert.equal(await allergyList.inputValue(), 'food dye\noranges');
    await allergyList.fill('food dye\noranges\nkiwi');
    await editor.getByLabel('Emergency note', { exact: true }).fill('Synthetic Family Hub updated emergency note');
    await editor.getByRole('checkbox', { name: 'Brings their own treats from home' }).check();
    const [saved] = await Promise.all([
      hub.waitForResponse(response => response.url().endsWith('/rest/v1/rpc/classroom_checkin_family') &&
        response.request().postDataJSON()?.p_action === 'update_profile'),
      editor.getByRole('button', { name: 'Save allergy information', exact: true }).click(),
    ]);
    assert(saved.ok());
    const edited = await readProfile(people.allergyA);
    assert.deepEqual(edited.allergies, ['food dye', 'oranges', 'kiwi']);
    assert.equal(edited.emergency_note, 'Synthetic Family Hub updated emergency note');
    assert.equal(edited.own_treats, true);
    assert.equal(await hub.locator(`[data-allergy-profile-id="${people.allergyC}"]`).count(), 0);
    assert.equal(await readProfile(people.allergyC), undefined);
    await assert.rejects(() => parent('update_profile', { household_id: otherHousehold, person_id: people.allergyC,
      allergies: ['fictional'], version: 'invalid', confirm_allergies: true }), { code: '42501' });
    await launch(viewer, deskRoute);
    await viewer.getByText('This account has no Classroom Check-In access.', { exact: true }).waitFor();
    assert.equal(await viewer.getByRole('region', { name: 'Allergy Roster', exact: true }).count(), 0);
    const visitor = await open();
    await launch(visitor, deskRoute);
    if (tenantLogin) {
      await visitor.waitForURL(url => url.pathname === '/account/champion-life/sign-in' &&
        url.searchParams.get('next') === deskRoute);
    } else await visitor.getByText('Sign in with an account that has Classroom Check-In access.', { exact: true }).waitFor();
    assert.equal(await visitor.getByRole('region', { name: 'Allergy Roster', exact: true }).count(), 0);
    const rosterRequest = { p_organization: organization, p_action: 'allergy_roster', p_payload: at(stations.desk, session.id) };
    await assert.rejects(() => dbFixture.rpc('parent', 'classroom_checkin_staff', rosterRequest), { code: '42501' });
    await assert.rejects(() => dbFixture.rpc(null, 'classroom_checkin_staff', rosterRequest, 'anon'), { code: '42501' });
  });

  await mark('Allergy 5', 'B had no profile allergy row before or after pre-check, printing, label pickup and matched-code checkout. Watch, sermon notes and Connection Card files matched the base or the exact reviewed December 16 booklet changes. Served assets matched too, allowing Netlify’s equivalent HTML link and attribute formatting.', async () => {
    await noProfile();
    await roster(squad, nameB).locator('[data-state=checked_in]').waitFor();
    await settleCheckout(squad, session.id, nameB, people.parent, receipt.security_code);
    await noProfile();
    const files = [
      'watch.html', 'worship/watch.mjs', 'worship/public-bridge.mjs', 'sermon-notes.html',
      'booklets/be-it-unto-me/index.html', 'booklets/when-jesus-showed-up/index.html', 'booklets/light-be-part-three/index.html',
      'connection-card.html', 'guest-visit-connection-card.html',
      'assets/js/connection-card.js', 'assets/css/connection-card.css',
    ];
    // Restrict this release to the reviewed bytes, including the original HTML line endings.
    const bookletHashes = {
      'booklets/be-it-unto-me/index.html': '36ef5ca08c09d51ec297a0cd570720204d17d85dd362d0a4deff5579b3e2d755',
      'worship/public-bridge.mjs': '4df821ec832d2d5244c40bc3a2a2445e6939c62a76390509c3c683d797889f6c',
      'sermon-notes.html': 'df2fea0f0c2adeb2da3aa1ed9b2cebedca8fa569b960d6d6883d49ed52c8016b',
    };
    for (const file of files) {
      const baseline = await readFile(resolve(dist, file));
      if (bookletHashes[file]) {
        assert.equal(createHash('sha256').update(baseline).digest('hex'), bookletHashes[file], `${file} reviewed December 16 source`);
      } else {
        const original = execFileSync('git', ['show', `${base}:${file}`], {
          cwd: fileURLToPath(new URL('../../', import.meta.url)), maxBuffer: 20 * 1024 * 1024,
        });
        assert(baseline.equals(original), `${file} source matches the base commit byte for byte`);
      }
      const response = await fetch(new URL('/' + file, origin), { signal: AbortSignal.timeout(12000) });
      assert.equal(response.status, 200, `Preview serves ${file}`);
      assertServedAsset(Buffer.from(await response.arrayBuffer()), baseline, file, `${file} matches the reviewed source`, origin);
    }
  });

  await mark('Allergy full classroom roster', 'One synthetic classroom held A, B and C concurrently. Its one-page full roster printed a red dot beside each of A and C, with their allergy text inline. B appeared without a marker or allergy text.', async () => {
    for (const [prior, person, roomStation, contact] of [
      [receipt, people.allergyA, stations.classroom, people.parent],
      [receiptC, people.allergyC, stations.preK, people.eventGuardian],
    ]) {
      const attendance = prior.participants.find(entry => entry.participant_id === person);
      await staff('volunteer', 'checkout', at(roomStation, session.id, {
        attendance_id: attendance.id, pickup_person_id: contact, credential: prior.security_code,
      }));
    }
    const sharedRoom = await staff('administrator', 'save_room', {
      campus_id: campuses.main, name: 'Synthetic shared classroom',
    });
    const classroom = await staff('administrator', 'save_station', {
      campus_id: campuses.main, room_id: sharedRoom.id, name: 'Synthetic shared classroom station', mode: 'classroom',
    });
    const sharedSession = await staff('administrator', 'save_session', {
      campus_id: campuses.main, name: 'Synthetic full-roster proof service', print_mode: 'arrival',
      starts_at: new Date(Date.now() - 60_000).toISOString(), ends_at: new Date(Date.now() + 3_600_000).toISOString(),
    });
    await staff('volunteer', 'check_in', at(stations.desk, sharedSession.id, family(order([people.allergyA, people.allergyB], sharedRoom.id))));
    await staff('volunteer', 'check_in', at(stations.desk, sharedSession.id, {
      household_id: otherHousehold, checkin_contact_id: people.eventGuardian,
      participants: order([people.allergyC], sharedRoom.id),
    }));
    await launch(squad, selectedStation(classroom.id, sharedSession.id));
    await squad.getByRole('button', { name: 'Print Classroom Roster', exact: true }).click();
    await pdf(squad, async surface => {
      const rows = surface.locator('.classroom-print-full-roster tbody tr');
      assert.equal(await rows.count(), 3);
      for (const [name, allergy] of [[nameA, /food dye, oranges/], [nameB, null], [nameC, /peanuts/]]) {
        const cell = rows.filter({ hasText: name }).locator('.classroom-print-roster-name');
        await cell.waitFor();
        const dot = cell.locator('.classroom-print-dot');
        const inline = cell.locator('.classroom-print-inline-allergies');
        assert.equal(await dot.count(), allergy ? 1 : 0);
        assert.equal(await inline.count(), allergy ? 1 : 0);
        if (allergy) {
          assert.equal(await dot.evaluate(node => getComputedStyle(node).color), 'rgb(176, 0, 32)');
          assert.match(await inline.innerText(), allergy);
        }
      }
    }, { file: 'full-roster.pdf', pageCount: 1 });
  });
}

try {
  if (!hosted) {
    const listening = once(server, 'listening');
    server.listen(0, '127.0.0.1');
    await listening;
  }
  origin = hosted ? new URL(alias || hosted).origin : `http://127.0.0.1:${server.address().port}`;
  if (hosted) await verifyHostedAssets(new URL(hosted).origin);
  if (alias) await verifyHostedAssets(origin);
  await mark('25 disposable migration replay', 'Reproduced the old branch’s missing automatic RLS prerequisite, then verified the canonical bootstrap clears the first historical migration error.', verifyPreviewMigrationPrerequisite);
  browser = await chromium.launch(process.env.TEST_CHROMIUM_BIN ? { executablePath: process.env.TEST_CHROMIUM_BIN } : {});
  dbFixture = await createClassroomPreviewFixture({ staffNavigation: true, championCampus: true });
  await seedPriorSunday();
  await verifyKiosk();
  await verifyGeofence();
  await verifyFamilyWalk();
  await dbFixture.close();
  apiRequests.length = 0;
  dbFixture = await createClassroomPreviewFixture({ staffNavigation: true });
  await seedPriorSunday();
  await verifyDailyClassroom();
  await verifyStaffAndParents();
  await verifyRoomAssignments();
  await verifyApprovedClassroomArtwork();
  await verifyTenantClassrooms();
  await verifyLinkedEvent();
  await verifyImport();
  await verifyAllergyRound();
  await verifyFamilyCheckout();
  await mark('regressions', 'Synthetic Connection Card submit, Watch reader, sermon booklet navigation and public outreach pages ran on this build.', regressions);
  assert.deepEqual(apiErrors.filter(error => error.code === 'PGRST202'), [], 'Every browser RPC has a matching SQL fixture');
  block(23, 'Real named staff grants and sign-in are separate from this synthetic test. Synthetic station, parent and import access exercised.');
  block(25, 'The application project migration status is separate from the clean disposable replay. This test never contacts remote Supabase.');
  block(10, 'External email delivery was not exercised. See the synthetic notice and email queue result.');
  block('background geofence push', 'Foreground geofence tested with a simulated location. App-store build and background push unavailable to this harness.');
} catch (error) {
  proofError = error.message;
  console.error(error.stack || proofError);
} finally {
  // Stop page activity before draining intercepted requests. Closing a context
  // with route.fetch in flight disposes its request client and masks the result.
  await Promise.all([...contexts].map(async context => {
    await Promise.all(context.pages().map(page => page.close()));
    await context.unrouteAll({ behavior: 'wait' });
    await context.close();
  }));
  await browser?.close();
  if (server.listening) await new Promise(done => server.close(done));
  await dbFixture?.close();
  const report = JSON.stringify({ frontend: origin, immutableFrontend: hosted, hostedConfigs, regressionBase: base,
    data: 'Disposable PGlite migration replay with synthetic Auth transport',
    signIns, results: outputs, apiErrors, ...(proofError ? { proofError } : {}) }, null, 2) + '\n';
  if (artifact) await writeFile(artifact, report);
  process.stdout.write(report);
  if (proofError || outputs.some(row => row.verdict === 'DEFECT')) process.exitCode = 1;
}
