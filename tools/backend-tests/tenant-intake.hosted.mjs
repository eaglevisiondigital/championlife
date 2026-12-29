// Check the real PR #242 preview, never accepting a redirect to another site.
import assert from 'node:assert/strict';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { chromium } from 'playwright';
import { previewScript } from '../site-build/build.mjs';

const origin = 'https://deploy-preview-242--championlifechurch.netlify.app';
const url = 'https://nlntehumnadomoianqxx.supabase.co';
const branch = 'codex/gp-partner-proof-20261216';
const targets = JSON.parse(await readFile('config/platform/acceptance-targets.json', 'utf8'));
const { publishableKey } = targets.previewBuilds[branch];
assert.equal(targets.previewBuilds[branch].origin, origin);
assert.equal(targets.branches[branch], 'nlntehumnadomoianqxx');
assert.match(publishableKey, /^sb_publishable_[A-Za-z0-9_-]+$/);
const config = {
  url, publishableKey, outreachSiteKey: '1x00000000000000000000AA',
  partnerPreview: {
    accents: { 'remnant-nation': '#784434', lockliel: '#34564b' },
    revision: process.env.GITHUB_SHA,
  },
};
const dir = process.env.EVIDENCE_DIR;
await mkdir(dir, { recursive: true });
const expected = previewScript(config);
async function deployed() {
  const response = await fetch(origin + '/assets/js/supabase-config.js', {
    redirect: 'error', cache: 'no-store', signal: AbortSignal.timeout(12000),
  });
  if (!response.ok || await response.text() !== expected) return false;
  for (const file of ['assets/js/tenant-preview-brand.js', 'assets/js/tenant-partner-entry.js', 'assets/js/tenant-intake.js', 'assets/js/tenant-account-sign-in.js', 'assets/js/partner-platform.js']) {
    const asset = await fetch(origin + '/' + file, { redirect: 'error', signal: AbortSignal.timeout(12000) });
    if (!asset.ok || await asset.text() !== await readFile(file, 'utf8')) return false;
  }
  return true;
}
for (let i = 0; !await deployed(); i++) {
  if (i >= 35) throw Error('PR #242 has not published the isolated binding');
  await delay(5000);
}
const settings = await fetch(url + '/auth/v1/settings', {
  redirect: 'error', headers: { apikey: publishableKey }, signal: AbortSignal.timeout(12000),
});
assert.equal(settings.status, 200);
const policy = await settings.json();
console.log('Verified preview and Auth settings', origin, url, {
  password: policy.external?.email, autoConfirm: policy.mailer_autoconfirm, signupDisabled: policy.disable_signup,
});
const staff = process.env.GP_INTAKE_PROOF_EMAIL;
const password = process.env.GP_INTAKE_PROOF_PASSWORD;
assert.equal(Boolean(staff), Boolean(password), 'Provide both synthetic staff credentials or neither');
if (staff) assert(/^[a-z0-9._+-]+@example\.test$/.test(staff), 'Use a synthetic staff address');
if (process.env.GP_INTAKE_REQUIRE_SIGN_IN === 'true') assert(staff, 'Missing synthetic staff credentials');
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 840 }, serviceWorkers: 'block' });
  await page.route('**/*', route => {
    const target = new URL(route.request().url());
    if (target.origin === origin || target.origin === url ||
        (target.origin === 'https://cdn.jsdelivr.net' && target.pathname.startsWith('/npm/@supabase/supabase-js@2'))) {
      return route.continue();
    }
    return route.abort();
  });
  page.on('response', response => {
    const u = new URL(response.url());
    if (u.origin === url && response.status() >= 400) console.log('Supabase HTTP', u.pathname, response.status());
  });
  page.setDefaultTimeout(20000);
  // A scoped link must reach the real sign-in and retain the incoming tenant.
  for (const slug of ['lockliel', 'remnant-nation']) {
    const entry = '/tenants/' + slug + '/partner-platform';
    await page.goto(origin + entry, { waitUntil: 'domcontentloaded' });
    await page.locator('#open-password-sign-in').waitFor();
    const label = slug === 'lockliel' ? 'LOCKLIEL' : 'Remnant Nation';
    await page.locator('.sign-in-header').getByText(label, { exact: true }).waitFor();
    if (slug === 'lockliel') await page.locator('#sign-in-logo').evaluate(img => img.decode());
    const border = await page.locator('.account-sign-in').evaluate(el => getComputedStyle(el).borderTopColor);
    assert.equal(border, slug === 'lockliel' ? 'rgb(52, 86, 75)' : 'rgb(120, 68, 52)');
    console.log('PASS', label, 'hosted sign-in border', border);
    await page.screenshot({ path: join(dir, slug + '-login.png'), fullPage: true });
    const login = new URL(page.url());
    assert.equal(login.origin, origin);
    assert.equal(login.pathname, '/account/champion-life/sign-in');
    assert.equal(login.searchParams.get('next')?.replace(/\.html$/, ''), entry);
  }
  console.log('PASS Both scoped Partner links reached the sign-in form');
  const signIn = origin + '/account/champion-life/sign-in?next=/partner-platform';
  await page.goto(signIn, { waitUntil: 'domcontentloaded' });
  assert.equal(new URL(page.url()).origin, origin);
  assert.deepEqual(await page.evaluate(() => window.CHAMPION_LIFE_SUPABASE), config);
  await page.locator('#open-password-sign-in').click();
  await page.locator('#password-email').waitFor();
  await page.screenshot({ path: join(dir, '01-sign-in.png'), fullPage: true });
  console.log('PASS Hosted password form with verified isolated configuration');
  async function submitIntake(contact, slug, mode) {
    await page.locator('#tenant[data-slug="' + slug + '"]').waitFor();
    await page.getByLabel('Record type').selectOption(mode);
    await page.getByLabel('First name').fill('Avery');
    await page.getByLabel('Last name').fill('Preview');
    await page.getByLabel('Email address').fill(contact);
    const capture = { fullPage: true, mask: [page.locator('#identity'), page.locator('input[type=email]')] };
    await page.screenshot({ path: join(dir, '03-submit.png'), ...capture });
    const submitted = page.waitForResponse(r => r.url() === url + '/rest/v1/rpc/submit_tenant_intake' &&
      r.request().method() === 'POST');
    await page.getByRole('button', { name: 'Submit intake' }).click();
    const response = await submitted;
    assert.equal(response.status(), 200);
    assert.equal(await response.request().headerValue('authorization'), null);
    const { p_slug, p_mode, p_request: request_id } = response.request().postDataJSON();
    assert.equal(p_slug, slug);
    assert.equal(p_mode, mode);
    assert.match(request_id, /^[0-9a-f-]{36}$/);
    return request_id;
  }

  if (staff) {
    await page.locator('#password-email').fill(staff);
    await page.locator('#sign-in-password').fill(password);
    const signedIn = page.waitForResponse(r => r.url() === url + '/auth/v1/token?grant_type=password' &&
      r.request().method() === 'POST');
    await page.locator('#password-sign-in button[type=submit]').click();
    assert.equal((await signedIn).status(), 200, 'Hosted password sign-in failed');
    const header = page.locator('.partner-header[data-tenant-slug]');
    await header.waitFor();
    const own = await header.getAttribute('data-tenant-slug');
    const sites = new Map([['lockliel', 'LOCKLIEL'], ['remnant-nation', 'Remnant Nation']]);
    assert(sites.has(own), 'Expected an isolated Partner account');
    const other = [...sites.keys()].find(slug => slug !== own);
    const course = sites.get(own) + ' proof course';
    await page.goto(origin + '/tenants/' + own + '/partner-platform');
    await page.getByRole('heading', { name: course, exact: true }).waitFor();
    assert.equal(await header.getAttribute('data-tenant-slug'), own);
    assert(!(await page.locator('main').innerText()).includes(sites.get(other)));
    await page.screenshot({ path: join(dir, '02-signed-in.png'), fullPage: true });
    await page.goto(origin + '/tenants/' + other + '/partner-platform');
    await page.getByRole('heading', { name: 'Page unavailable' }).waitFor();
    assert.equal(await page.locator('.partner-header, .partner-section').count(), 0);
    console.log('PASS Signed-in Partner direct link and foreign denial for tenant', own === 'lockliel' ? 3 : 2);
    await page.goto(origin + '/tenants/' + own + '/partner-platform');
    await page.getByRole('heading', { name: course, exact: true }).waitFor();

    // Fetch direct Edge JSON with the real session. No token enters the logs or evidence.
    // The Edge endpoint has no browser CORS support. Use a server-side request.
    const direct = await (async () => {
      const token = await page.evaluate(async () => (await window.ChampionLifeAuth.getSession()).access_token);
      const results = [];
      for (const slug of [own, other]) {
        const trace = crypto.randomUUID();
        const r = await fetch(url + '/functions/v1/gp-intake/tenants/' + slug + '/partner-platform.json', {
          redirect: 'error', cache: 'no-store',
          headers: { apikey: publishableKey, authorization: 'Bearer ' + token,
            'x-partner-request': trace, accept: 'application/json' },
        });
        const body = await r.json();
        results.push({ status: r.status, slug: body.organization?.slug, correlated: body.request_id === trace,
          course: body.courses?.[0]?.title });
      }
      return results;
    })();
    const checkDirect = () => {
      assert.equal(direct[0].status, 200);
      assert.equal(direct[0].slug, own);
      assert.equal(direct[0].course, course);
      assert.equal(direct[1].status, 403);
      assert.equal(direct[1].slug, undefined);
      assert(direct.every(r => r.correlated));
      console.log('PASS Direct Partner delivery 200, cross-tenant 403');
    };

    const deliveries = [];
    for (const mode of ['lead', 'one_time']) {
      const contact = 'preview-' + crypto.randomUUID() + '@example.test';
      const title = mode === 'lead' ? 'Lead delivered' : 'Donor record delivered';
      const detail = mode === 'lead' ? 'Lead' : 'One-time donor';
      await page.goto(origin + '/tenant-intake');
      await page.getByText('Signed in as ' + staff, { exact: true }).waitFor();
      const request_id = await submitIntake(contact, own, mode);
      await page.getByRole('heading', { name: title }).waitFor();
      assert.equal(new URL(page.url()).searchParams.get('request'), request_id);
      await page.reload();
      await page.getByRole('heading', { name: title }).waitFor();
      const fields = await page.locator('dd').allTextContents();
      assert(['Avery Preview', contact, detail, request_id].every(value => fields.includes(value)),
        'Unexpected receipt fields');
      await page.screenshot({ path: join(dir, '04-' + mode + '.png'), fullPage: true,
        mask: [page.locator('#identity'), page.locator('dd')] });
      deliveries.push({ request_id, mode, verifiedAfterReload: true });
      console.log('PASS Scoped receipt after reload', mode);
    }
    await page.getByRole('button', { name: 'Sign out' }).click();
    await page.locator('#login').waitFor();
    for (const { request_id } of deliveries) {
      await page.goto(origin + '/tenant-intake?request=' + request_id);
      await page.locator('#login').waitFor();
      assert.equal(await page.locator('dd').count(), 0);
    }
    console.log('PASS Receipts inaccessible after sign-out');
    await writeFile(join(dir, 'delivery.json'), JSON.stringify({ deliveries, direct }, null, 2));
    checkDirect();
  } else if (process.env.GP_INTAKE_PUBLIC_PROOF === 'true') {
    const submissions = [];
    for (const [slug, mode] of [['lockliel', 'lead'], ['lockliel', 'one_time'], ['remnant-nation', 'lead']]) {
      await page.goto(origin + '/tenant-intake?tenant=' + slug);
      const contact = 'preview-' + crypto.randomUUID() + '@example.test';
      const request_id = await submitIntake(contact, slug, mode);
      await page.getByRole('heading', { name: 'Intake accepted' }).waitFor();
      await page.getByText('Request ID · ' + request_id, { exact: true }).waitFor();
      assert.equal(new URL(page.url()).origin, origin);
      assert.equal(await page.locator('main :is(a[href^="http"],iframe,[action],input[type=number])').count(), 0);
      assert(!/https?:\/\//.test(await page.locator('main').innerText()));
      console.log('PASS Public intake accepted', submissions.length + 1, mode, request_id);
      await page.goto(origin + '/tenant-intake?request=' + request_id);
      await page.locator('#login').waitFor();
      assert.equal(await page.locator('dd').count(), 0);
      assert(!(await page.locator('body').innerText()).includes(contact));
      submissions.push({ request_id, mode, signedIn: false });
      await writeFile(join(dir, 'submission.json'), JSON.stringify(submissions, null, 2));
    }
    console.log('PASS No receipt details for anonymous visitors');
  } else {
    console.log('Binding only. No synthetic account was supplied for the signed-in proof.');
  }
  assert(await deployed());
  await writeFile(join(dir, 'binding.json'), JSON.stringify({
    revision: process.env.GITHUB_SHA, preview: origin, project: url, verified: new Date().toISOString(),
  }, null, 2));
} finally {
  await browser.close();
}
