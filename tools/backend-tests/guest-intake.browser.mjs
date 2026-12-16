// Run after a site build. Every page, function and RPC runs in this process or
// Chromium. No external origin, provider, credentials or live customer data.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { extname } from 'node:path';
import { chromium } from 'playwright';
import { PGlite } from '@electric-sql/pglite';
import guestIntake from '../../netlify/functions/guest-intake.mjs';
import { nmiMigrationOrder } from './migration-order.mjs';

const root = new URL('../../', import.meta.url);
const load = path => readFile(new URL(path, root), 'utf8');
const origin = 'https://deploy-preview-00000--championlifechurch.netlify.app';
const endpoint = origin + '/.netlify/functions/guest-intake';
const env = {
  GUEST_INTAKE_PREVIEW_ORIGIN: origin,
  GUEST_INTAKE_PREVIEW_SUPABASE_URL: 'https://abcdefghijklmnopqrst.supabase.co',
  GUEST_INTAKE_PREVIEW_SUPABASE_SERVICE_ROLE_KEY: 'offline-guest-intake-fixture',
};
const email = 'guest-preview+browser@example.invalid';
const mime = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css',
  '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml' };
const previous = { fetch: globalThis.fetch, Netlify: globalThis.Netlify };
const db = new PGlite();
const first = async (sql, params) => (await db.query(sql, params)).rows[0];
let browser;
try {
  console.log('Target: disposable in-memory PGlite. Inspecting initial read-only state before fixtures.');
  await db.exec('begin read only');
  assert.equal((await first('show transaction_read_only')).transaction_read_only, 'on');
  await db.exec('rollback');
  await db.exec(await load('tools/backend-tests/fixtures/supabase-test-bootstrap.sql'));
  await db.exec(await load('supabase/bootstrap/automatic-rls.sql'));
  for (const file of nmiMigrationOrder) await db.exec(await load('supabase/migrations/' + file));
  await db.exec('set role service_role');

  const receipts = [];
  const errors = [];
  globalThis.Netlify = { env: { get: key => env[key] ?? '' } };
  globalThis.fetch = async (url, options) => {
    assert.equal(url.origin, env.GUEST_INTAKE_PREVIEW_SUPABASE_URL);
    assert.equal(options.method, 'POST');
    assert.equal(options.headers.apikey, env.GUEST_INTAKE_PREVIEW_SUPABASE_SERVICE_ROLE_KEY);
    const args = JSON.parse(options.body);
    if (url.pathname === '/rest/v1/rpc/guest_intake_prefill') {
      const result = await first('select public.guest_intake_prefill($1) as value', [args.p_token_hash]);
      return Response.json(result.value);
    }
    assert.equal(url.pathname, '/rest/v1/rpc/record_guest_intake');
    const result = await first('select public.record_guest_intake($1) as value', [args.p_payload]);
    receipts.push(result.value);
    return Response.json(result.value);
  };

  browser = await chromium.launch({ executablePath: process.env.TEST_CHROMIUM_BIN });
  const context = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  page.on('pageerror', error => errors.push(error.message));
  await context.route('**/*', async route => {
    const req = route.request();
    const url = new URL(req.url());
    if (url.origin !== origin) return route.abort();
    if (url.href === endpoint && req.method() === 'POST') {
      const response = await guestIntake(new Request(endpoint, {
        headers: await req.allHeaders(), method: 'POST', body: req.postData(),
      }), { deploy: { context: 'deploy-preview', published: false } });
      // Lose the first successful response, including the return cookie.
      if (receipts.length === 1 && response.ok) return route.fulfill({ status: 503, json: {} });
      return route.fulfill({ status: response.status, headers: Object.fromEntries(response.headers),
        body: await response.text() });
    }
    if (req.method() !== 'GET' || !mime[extname(url.pathname)]) return route.abort();
    const file = new URL('dist' + url.pathname, root);
    if (!file.href.startsWith(new URL('dist/', root).href)) return route.abort();
    return route.fulfill({ path: file.pathname, contentType: mime[extname(url.pathname)] });
  });
  const card = origin + '/connection-card.html';
  const submit = async status => {
    const reply = page.waitForResponse(response => response.url() === endpoint);
    await page.locator('#connection-card-form button[type=submit]').click();
    assert.equal((await reply).status(), status);
  };
  await page.goto(card);
  await page.locator('[name=firstName]').fill('Synthetic');
  await page.locator('[name=lastName]').fill('Guest');
  await page.locator('[name=email]').fill(email);
  await page.locator('[value="Prayer Request"]').check();
  await submit(503);
  await page.locator('#connection-card-error').waitFor();
  await submit(200);
  await page.locator('#connection-card-confirmation').waitFor();
  assert.deepEqual(receipts[1], { ...receipts[0], replayed: true });
  const [cookie] = await context.cookies(endpoint);
  assert.ok(cookie.httpOnly && cookie.secure && cookie.sameSite === 'Strict');
  for (const visit of [2, 3]) {
    await page.goto(card);
    await page.selectOption('[name=visitNumber]', String(visit));
    await page.waitForFunction(value => document.querySelector('[name=email]').value === value, email);
    await submit(200);
    await page.waitForURL(origin + '/dream-track-access.html');
    assert.equal(receipts.at(-1).personId, receipts[0].personId);
    assert.equal(receipts.at(-1).visitNumber, visit);
  }
  assert.deepEqual(errors, []);
  await db.exec('reset role; begin read only');
  assert.equal((await first('show transaction_read_only')).transaction_read_only, 'on');
  const proof = await first(`select
    (select count(*)::int from private.guest_registrations) as visits,
    (select count(distinct person_id)::int from private.guest_registrations) as people,
    (select count(*)::int from private.guest_prayer_routes) as routes,
    (select count(*)::int from private.guest_team_notifications) as notices,
    (select count(*)::int from private.guest_delivery_targets where channel='sms') as texts,
    (select count(*)::int from private.guest_delivery_targets where recipient_key='guest' and channel='email') as followups`);
  assert.deepEqual(proof, { visits: 3, people: 1, routes: 3, notices: 1, texts: 0, followups: 2 });
  await db.exec('rollback');
  console.log('PASS built Connection Card, lost response retry, prefill, two Dream Track redirects, queue only', proof);
} finally {
  Object.assign(globalThis, previous);
  await browser?.close();
  await db.close();
}
