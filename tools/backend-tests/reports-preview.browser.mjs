// Exercise candidate HTML and JavaScript with the actual report SQL and disposable synthetic data.
// The optional hosted URL supplies static assets only. No hosted function, Auth, or database is called.
import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { JSDOM } from 'jsdom';
import { chromium } from 'playwright';
import { handleGuestIntake } from '../../supabase/functions/_shared/guest-intake.mjs';
import { campaigns, createReportsFixture, organization, period, registrationReferences, unrelatedOrganization, users } from './reports-fixture.mjs';

const dist = fileURLToPath(new URL('../../dist/', import.meta.url));
const syntheticBackend = 'https://reports-fixture.invalid';
const syntheticOtp = '417329';
const hosted = process.env.REPORTS_PREVIEW_URL;
if (hosted && !/^https:\/\/(?:deploy-preview-\d+|[a-f0-9]{24})--championlifechurch\.netlify\.app\/?$/.test(hosted)) {
  throw new Error('Set REPORTS_PREVIEW_URL to the candidate Champion Life deploy preview.');
}
const contentTypes = {
  '.css': 'text/css', '.html': 'text/html', '.js': 'application/javascript', '.mjs': 'application/javascript',
  '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.webp': 'image/webp',
};
const moved = new Set([301, 302, 303, 307, 308]);
const staticPath = path => !/^\/(?:\.|api\/|rest\/|functions\/)/i.test(path);
const digest = bytes => createHash('sha256').update(bytes).digest('hex');

function verifyDashboardMarkup(actual, expected, url) {
  const hosted = new JSDOM(actual, { url: url.href });
  const built = new JSDOM(expected, { url: url.href });
  const attributes = {
    'html': ['lang'],
    '#staff-main': ['id', 'class', 'tabindex'],
    '#staff-reports': ['id'],
    '#staff-reports [role="status"]': ['role'],
    '#reports-staff-home': ['id'],
    '#reports-sign-out': ['id', 'type', 'hidden'],
  };
  try {
    assert.equal(hosted.window.document.title, built.window.document.title, 'Hosted dashboard title');
    for (const [selector, names] of Object.entries(attributes)) {
      const actualElement = hosted.window.document.querySelector(selector);
      const expectedElement = built.window.document.querySelector(selector);
      assert(actualElement && expectedElement, `Hosted dashboard element missing: ${selector}`);
      for (const name of names) {
        assert.equal(actualElement.getAttribute(name), expectedElement.getAttribute(name), `${selector} ${name}`);
      }
      if (['#reports-staff-home', '#reports-sign-out', '#staff-reports [role="status"]'].includes(selector)) {
        const text = element => element.textContent.trim().replace(/\s+/g, ' ');
        assert.equal(text(actualElement), text(expectedElement), `${selector} text`);
      }
    }
    for (const [selector, field] of [['script[src]', 'src'], ['link[rel="stylesheet"][href]', 'href']]) {
      const references = document => Array.from(document.querySelectorAll(selector), node => {
        const destination = new URL(node.getAttribute(field), document.baseURI);
        return destination.origin + destination.pathname;
      });
      const required = references(built.window.document);
      const present = references(hosted.window.document).filter(value => required.includes(value));
      assert.deepEqual(present, required, `Hosted dashboard ${selector} references match the candidate`);
    }
  } finally {
    hosted.window.close();
    built.window.close();
  }
}

async function verifyHostedFiles(origin) {
  for (const file of ['staff-reports.html', 'assets/css/staff-reports.css', 'assets/js/staff-reports.js']) {
    let target = new URL(`/${file}`, origin);
    for (let redirects = 0; redirects < 4; redirects++) {
      assert(target.origin === origin && staticPath(target.pathname), `Unexpected redirect for ${file}`);
      const response = await fetch(target, { redirect: 'manual', signal: AbortSignal.timeout(12000) });
      if (moved.has(response.status)) {
        target = new URL(response.headers.get('location'), target);
        continue;
      }
      assert(response.ok, `Hosted candidate ${file} returned HTTP ${response.status}`);
      const actual = Buffer.from(await response.arrayBuffer());
      const expected = await readFile(resolve(dist, file));
      if (file.endsWith('.html')) {
        assert.match(response.headers.get('content-type') || '', /^text\/html\b/i, 'Hosted dashboard has HTML content');
        verifyDashboardMarkup(actual, expected, target);
      } else {
        assert(actual.equals(expected), `Hosted candidate ${file} differs from this build (hosted ${digest(actual)}, build ${digest(expected)})`);
      }
      target = null;
      break;
    }
    assert.equal(target, null, `Too many redirects for ${file}`);
  }
}

const server = createServer(async (request, response) => {
  const { pathname } = new URL(request.url, 'http://127.0.0.1');
  const file = resolve(dist, `.${pathname.endsWith('/') ? `${pathname}index.html` : pathname}`);
  if (!['GET', 'HEAD'].includes(request.method) || !file.startsWith(resolve(dist) + sep)) {
    response.writeHead(404).end();
    return;
  }
  try {
    const contents = await readFile(file);
    response.writeHead(200, { 'Content-Type': contentTypes[extname(file)] || 'application/octet-stream' }).end(contents);
  } catch {
    response.writeHead(404).end();
  }
});

function browserTransport(user, project, directSession) {
  const storageKey = 'reports-synthetic-proof-session';
  let session = directSession || JSON.parse(sessionStorage.getItem(storageKey) || 'null');
  const listeners = new Set();
  async function api(path, data, token) {
    const headers = { 'Content-Type': 'application/json' };
    if (token) headers.Authorization = `Bearer ${token}`;
    const reply = await fetch(`${project}${path}`, { method: 'POST', headers, body: JSON.stringify(data) });
    const response = await reply.json();
    return { data: reply.ok ? response : null, error: reply.ok ? null : response, status: reply.status };
  }
  const auth = {
    initialize: async () => ({ error: null }),
    getSession: async () => ({ data: { session }, error: null }),
    getUser: async () => ({ data: { user: session?.user }, error: null }),
    onAuthStateChange(callback) {
      listeners.add(callback);
      return { data: { subscription: { unsubscribe: () => listeners.delete(callback) } } };
    },
    signInWithOtp: payload => api('/auth/v1/otp', payload),
    async verifyOtp(payload) {
      const response = await api('/auth/v1/verify', payload);
      if (response.data?.session?.user.id === user.id) {
        session = response.data.session;
        sessionStorage.setItem(storageKey, JSON.stringify(session));
        for (const callback of listeners) callback('SIGNED_IN', session);
      }
      return response;
    },
    async signOut() {
      session = null;
      sessionStorage.removeItem(storageKey);
      for (const callback of listeners) callback('SIGNED_OUT', null);
      return { error: null };
    },
  };
  window.supabase = { createClient: () => ({ auth,
    rpc: (name, args) => api(`/rest/v1/rpc/${name}`, args || {}, session?.access_token),
  }) };
}

if (hosted) await verifyHostedFiles(new URL(hosted).origin);
const fixture = await createReportsFixture();
let browser;
const results = [];
const financeReports = ['giving-fund', 'giving-mid', 'giving-donor', 'giving-recurring'];
const ordinaryReports = ['guests', 'partners', 'followup', 'kids', 'attendance', 'sermon-notes', 'courses', 'outreach'];
const backendFailures = [];
const verifiedProfiles = [];

async function check(item, description, verify, blocked = false) {
  try {
    await verify();
    results.push({ item, status: blocked ? 'BLOCKED' : 'PROVEN', evidence: description });
  } catch (error) {
    results.push({ item, status: 'DEFECT', evidence: `${description}\n${error.message}` });
  }
}

try {
  if (!hosted) {
    const listening = once(server, 'listening');
    server.listen(0, '127.0.0.1');
    await listening;
  }
  const origin = hosted ? new URL(hosted).origin : `http://127.0.0.1:${server.address().port}`;
  const url = (report, campaign) => {
    const target = new URL('/staff-reports.html', origin);
    target.search = new URLSearchParams({ period: 'custom', start: period.p_start, end: period.p_end,
      ...(report ? { report } : {}), ...(campaign ? { campaign } : {}) });
    return target.href;
  };
  const call = (profile, report, campaign, org = organization) => fixture.rpc(profile, 'staff_reports', {
    p_org: org, p_report: report, ...period, p_campaign: campaign ?? null,
  });
  const forbidden = action => assert.rejects(action, { code: '42501' });
  const card = (page, report) => page.locator(`#staff-reports [data-report-id="${report}"]`);
  const ready = page => page.locator('#staff-reports').getByText('New Guests', { exact: false }).first().waitFor();
  async function downloadedCsv(page) {
    const [download] = await Promise.all([
      page.waitForEvent('download', { timeout: 8000 }),
      page.locator('#staff-reports').getByRole('button', { name: /export.*csv/i }).click(),
    ]);
    assert.match(download.suggestedFilename(), /\.csv$/);
    return readFile(await download.path(), 'utf8');
  }

  browser = await chromium.launch(process.env.TEST_CHROMIUM_BIN ? { executablePath: process.env.TEST_CHROMIUM_BIN } : {});
  async function open(profile, signInAt = null) {
    const context = await browser.newContext({ acceptDownloads: true, serviceWorkers: 'block' });
    const user = { id: users[profile], email: `${profile}@example.test` };
    const session = { user, access_token: `synthetic-${randomUUID()}` };
    let requestedOtp = false;
    let verified = !signInAt;
    await context.route('**/*', async route => {
      const request = route.request();
      const target = new URL(request.url());
      const statics = ['GET', 'HEAD'].includes(request.method());
      const routeJSON = (value, status = 200) => route.fulfill({ status, json: value, headers: { 'Access-Control-Allow-Origin': origin } });
      if (target.origin === 'https://cdn.jsdelivr.net' && target.pathname === '/npm/@supabase/supabase-js@2') {
        return route.fulfill({ contentType: 'application/javascript',
          body: `(${browserTransport})(${JSON.stringify(user)}, ${JSON.stringify(syntheticBackend)}, ${JSON.stringify(signInAt ? null : session)});` });
      }
      if (target.origin === origin && target.pathname === '/assets/js/supabase-config.js') {
        return route.fulfill({ contentType: 'application/javascript',
          body: `window.CHAMPION_LIFE_SUPABASE = ${JSON.stringify({ url: syntheticBackend, publishableKey: 'sb_publishable_SYNTHETIC_ONLY' })};` });
      }
      if (target.origin === syntheticBackend && /^\/(?:auth\/v1\/|rest\/v1\/rpc\/)/.test(target.pathname)) {
        if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: {
          'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Methods': 'POST', 'Access-Control-Allow-Headers': 'content-type, authorization',
        } });
        if (request.method() !== 'POST') return route.abort();
        const payload = request.postDataJSON();
        if (target.pathname === '/auth/v1/otp' && signInAt && !verified && payload.email === user.email) {
          requestedOtp = true;
          return routeJSON({});
        }
        if (target.pathname === '/auth/v1/verify' && requestedOtp && !verified &&
            payload.email === user.email && payload.token === syntheticOtp && payload.type === 'email') {
          verified = true;
          verifiedProfiles.push(profile);
          return routeJSON({ session });
        }
        if (!target.pathname.startsWith('/rest/v1/rpc/') || !verified ||
            request.headers().authorization !== `Bearer ${session.access_token}`) {
          return routeJSON({ code: '42501', message: 'Synthetic session required' }, 403);
        }
        const name = target.pathname.split('/').at(-1);
        try {
          return routeJSON(await fixture.rpc(profile, name, payload));
        } catch (error) {
          if (error.code !== '42501') backendFailures.push(`${name}: ${error.message}`);
          return routeJSON({ code: error.code || 'fixture_failure', message: error.message }, error.code === '42501' ? 403 : 400);
        }
      }
      if (target.origin === origin && target.pathname === '/.netlify/functions/guest-intake' && request.method() === 'POST') {
        const reply = await handleGuestIntake(new Request(request.url(), { method: 'POST', headers: request.headers(), body: request.postData() }), {
          url: syntheticBackend, key: 'synthetic-server-fixture-key', expectedOrigin: origin, syntheticOnly: true,
          fetcher: async (rpcUrl, options) => {
            try {
              return Response.json(await fixture.guestIntake(rpcUrl.pathname.split('/').at(-1), JSON.parse(options.body)));
            } catch (error) {
              return Response.json({ code: error.code, message: error.message }, { status: 400 });
            }
          },
        });
        return route.fulfill({ status: reply.status, headers: Object.fromEntries(reply.headers), body: Buffer.from(await reply.arrayBuffer()) });
      }
      if (target.origin === origin && ['/api/youtube-live', '/.netlify/functions/youtube-live'].includes(target.pathname)) {
        return routeJSON({ isLive: false, videoId: null });
      }
      if (target.origin === origin && statics && staticPath(target.pathname)) {
        // Netlify may redirect a pretty URL. Resolve only same-origin static destinations.
        let destination = target;
        for (let redirects = 0; redirects < 4; redirects++) {
          const candidate = await route.fetch({ url: destination.href, maxRedirects: 0 });
          if (!moved.has(candidate.status())) return route.fulfill({ response: candidate });
          destination = new URL(candidate.headers().location, destination);
          if (destination.origin !== origin || !staticPath(destination.pathname)) break;
        }
      }
      return route.abort();
    });
    const page = await context.newPage();
    page.setDefaultTimeout(8000);
    page.on('pageerror', error => backendFailures.push(`${profile} browser: ${error.message}`));
    if (signInAt) {
      const next = new URL(signInAt);
      try {
        await page.goto(next.href);
        await page.locator('#staff-reports').getByRole('link', { name: 'Sign in', exact: true }).click();
        await page.getByLabel('Email Address').fill(user.email);
        await page.getByRole('button', { name: 'Send My Sign-In Code' }).click();
        await page.getByLabel('Sign-In Code').fill(syntheticOtp);
        await page.getByRole('button', { name: 'Sign In', exact: true }).click();
        await page.waitForURL(next.href);
        assert(verified, `Synthetic application sign-in for ${profile} reached code verification`);
      } catch (error) {
        await context.close();
        throw error;
      }
    }
    return { page, close: () => context.close() };
  }

  await check(1, 'Fixed range Dec 1–6 2026: $175.00 giving, two new guests, two new partners and three outreach registrations match manual counts. Kids source is absent.', async () => {
    const { page, close } = await open('leader');
    try {
      const data = await call('leader', 'home');
      const expected = new Map([['giving-fund', 17500], ['guests', 2], ['partners', 2], ['outreach', 3]]);
      for (const [report, count] of expected) assert.equal(Number(data.reports.find(row => row.id === report)?.count), count, report);
      await page.goto(url());
      await ready(page);
      for (const [report, count] of expected) {
        const number = card(page, report).locator('[data-report-count]');
        const value = (await number.innerText()).trim();
        if (report === 'giving-fund') assert.match(value, /^(?:\$|USD\s*)175\.00$/, report);
        else assert.equal(value, String(count), report);
        const drilldown = new URL(await number.getAttribute('href'), origin);
        assert.equal(drilldown.searchParams.get('report'), report);
        assert.equal(drilldown.searchParams.get('start'), period.p_start);
        assert.equal(drilldown.searchParams.get('end'), period.p_end);
      }
      await page.emulateMedia({ media: 'print' });
      assert(await card(page, 'guests').isVisible(), 'Guest card prints');
      assert(!await page.getByRole('button', { name: /print/i }).isVisible(), 'Print control stays off paper');
    } finally { await close(); }
  }, true);

  await check(2, 'General 10000/10000 and Building 2500/2500 matched. Outreach 5000/4500 was shown as Mismatch with a 500 minor-unit difference.', async () => {
    const { page, close } = await open('leader');
    try {
      const data = await call('leader', 'giving-fund');
      const pairs = new Map([['Synthetic General', [10000, 10000, 0, 'Matched']],
        ['Synthetic Outreach', [5000, 4500, 500, 'Mismatch']], ['Synthetic Building', [2500, 2500, 0, 'Matched']]]);
      assert.equal(data.rows.length, 3);
      for (const row of data.rows) assert.deepEqual([Number(row.platform_minor), Number(row.gateway_minor), Number(row.difference_minor), row.reconciliation], pairs.get(row.fund), row.fund);
      await page.goto(url('giving-fund'));
      const row = page.getByRole('row').filter({ hasText: 'Synthetic Outreach' });
      await row.getByText('Mismatch', { exact: true }).waitFor();
      const cells = await row.getByRole('cell').allTextContents();
      assert(cells.some(value => /^(?:\$|USD\s*)50\.00$/.test(value)), 'Platform amount shown');
      assert(cells.some(value => /^(?:\$|USD\s*)45\.00$/.test(value)), 'Gateway amount shown');
    } finally { await close(); }
  });

  await check(3, 'Finance-only, nonfinancial leader, city and member were exercised in separate browser sessions. Server RPC denies omitted financial reports/CSV and another city.', async () => {
    const full = await call('finance', 'home');
    assert(full.reports.length >= 1 && full.reports.every(report => financeReports.includes(report.id)), 'Finance-only scope');
    const nonfinancial = await call('nonfinancial', 'home');
    const ids = nonfinancial.reports.map(report => report.id);
    for (const report of ordinaryReports) assert(ids.includes(report), `Missing nonfinancial report ${report}`);
    for (const report of financeReports) {
      assert(!ids.includes(report), `Financial family ${report} leaked`);
      await forbidden(() => call('nonfinancial', report));
    }
    for (const [profile, total, tasks] of [['leader', 3, 1], ['nonfinancial', 2, 0]]) {
      const partnerships = await call(profile, 'partners');
      const followup = await call(profile, 'followup');
      assert.equal(Number(partnerships.rows.find(row => row.metric === 'Total partners').partners), total);
      assert.equal(Number(followup.rows.find(row => row.status === 'Pending').people), tasks);
    }
    await forbidden(() => fixture.rpc('nonfinancial', 'giving_reports', {
      p_action: 'export', p_org: organization, p_payload: { report: 'fund' },
    }));
    await forbidden(() => fixture.rpc('nonfinancial', 'giving_reports', {
      p_action: 'export', p_org: organization, p_payload: { report: 'donor' },
    }));
    const city = await call('city', 'outreach');
    assert.match(JSON.stringify(city), /Synthetic North/);
    assert.doesNotMatch(JSON.stringify(city), /Synthetic South|Synthetic Foreign/);
    await forbidden(() => call('city', 'outreach', campaigns.south));
    await forbidden(() => call('city', 'outreach-export', campaigns.south));
    await forbidden(() => call('member', 'home'));
    await forbidden(() => call('leader', 'home', null, unrelatedOrganization));
    for (const profile of ['finance', 'nonfinancial', 'city', 'member']) {
      const { page, close } = await open(profile, url(profile === 'city' ? 'outreach' : null));
      try {
        const area = page.locator('#staff-reports');
        if (profile === 'finance') await card(page, 'giving-fund').waitFor();
        if (profile === 'nonfinancial') {
          await ready(page);
          for (const report of financeReports) assert.equal(await card(page, report).count(), 0);
          const exported = await downloadedCsv(page);
          assert.match(exported, /New Guests/i);
          assert.doesNotMatch(exported, /Giving by Fund|Donor Giving|Synthetic General|Synthetic Alpha Donor|17500|USD/i);
          await page.goto(url('giving-donor'));
          await area.getByRole('heading', { name: 'Reports access unavailable', exact: true }).waitFor();
          assert.equal(await area.getByRole('button', { name: /export|download/i }).count(), 0);
          assert.doesNotMatch(await area.innerText(), /Synthetic Alpha Donor|175\.00/);
        }
        if (profile === 'city') {
          await area.getByText('Synthetic North', { exact: true }).first().waitFor();
          assert.doesNotMatch(await area.innerText(), /Synthetic South|Synthetic Foreign/);
        }
        if (profile === 'member') await area.getByRole('heading', { name: 'Reports access unavailable', exact: true }).waitFor();
      } finally { await close(); }
    }
  });

  await check(4, 'The downloaded North campaign CSV matches the existing canonical CSV bytes, with exactly the two North household registration references.', async () => {
    const existing = await fixture.rpc('leader', 'outreach_registration_workspace', {
      p_action: 'csv', p_campaign: campaigns.north,
    });
    const report = await call('leader', 'outreach-export', campaigns.north);
    assert.equal(report.csv, existing.csv);
    const references = report.csv.trimEnd().split(/\r?\n/).slice(1).map(line => /^(?:"([^"]+)"|([^,]+))/.exec(line)?.slice(1).find(Boolean));
    assert.deepEqual(references.sort(), [...registrationReferences.north].sort());
    const { page, close } = await open('leader');
    try {
      await page.goto(url('outreach', campaigns.north));
      try {
        assert.equal(await downloadedCsv(page), report.csv);
      } catch (error) {
        throw new Error(`${error.message}\nCampaign page: ${await page.locator('#staff-reports').innerText()}`);
      }
      await page.emulateMedia({ media: 'print' });
      assert(await page.locator('#staff-reports table').first().isVisible(), 'Campaign table prints');
      assert(!await page.locator('#staff-reports').getByRole('button', { name: /csv/i }).isVisible(), 'Export control stays off paper');
    } finally { await close(); }
  });

  await check(5, 'Kids check-ins shows “not tracked yet” in the dashboard card and drilldown, with no numeric total.', async () => {
    const { page, close } = await open('nonfinancial');
    try {
      const data = await call('nonfinancial', 'kids');
      assert.equal(data.count ?? null, null);
      await page.goto(url());
      const kids = card(page, 'kids');
      await kids.getByText(/not tracked yet/i).first().waitFor();
      assert.equal(await kids.locator('[data-report-count]').count(), 0);
      await page.goto(url('kids'));
      await page.locator('#staff-reports').getByRole('heading', { name: 'Not tracked yet', exact: true }).waitFor();
      assert.equal(await page.locator('#staff-reports table').count(), 0);
    } finally { await close(); }
  });

  await check(6, 'Connection Card completed a synthetic submit, Watch loaded its reader, and sermon notes opened the current booklet. Existing public Kids page was checked, but no kids check-in surface exists.', async () => {
    const { page, close } = await open('member');
    try {
      await page.goto(new URL('/connection-card.html', origin).href);
      await page.locator('[name="firstName"]').fill('Synthetic');
      await page.locator('[name="lastName"]').fill('Reports Regression');
      await page.locator('[name="email"]').fill('guest-preview+reports@example.invalid');
      await page.locator('[name="localArea"]').selectOption('Yes');
      await page.locator('#connection-card-form button[type="submit"]').click();
      await page.locator('#connection-card-confirmation').waitFor();
      await page.goto(new URL('/watch.html', origin).href);
      await page.getByRole('heading', { name: /A Place To Worship/i }).waitFor();
      await page.getByRole('heading', { name: /Bible \/ Scripture Reader/i }).waitFor();
      await page.locator('#bible-passage').getByText(/In the beginning was the Word/i).waitFor();
      await page.goto(new URL('/sermon-notes.html', origin).href);
      await page.getByRole('heading', { name: 'Sermon Notes', exact: true }).waitFor();
      const booklet = await page.getByRole('link', { name: /open the sermon notes directly/i }).getAttribute('href');
      assert.equal(booklet, '/booklets/light-be-part-three/');
      await page.goto(new URL(booklet, origin).href);
      assert.match(await page.locator('#counter').innerText(), /^cover$/i);
      await page.locator('#nextBtn').click();
      await page.waitForFunction(() => !/^cover$/i.test(document.querySelector('#counter').textContent));
      await page.goto(new URL('/kids.html', origin).href);
      await page.getByRole('heading', { name: /raising world changers/i }).waitFor();
    } finally { await close(); }
  }, true);

  console.log(JSON.stringify({ frontend: origin, data: 'Disposable SQL with synthetic Auth transport', verifiedProfiles, results, backendFailures }, null, 2));
  if (results.some(row => row.status === 'DEFECT') || backendFailures.length) process.exitCode = 1;
} finally {
  await browser?.close();
  if (server.listening) await new Promise(resolveClose => server.close(resolveClose));
  await fixture.close();
}
