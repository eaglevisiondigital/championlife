import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { chromium } from 'playwright';

const sdkUrl = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2';
const account = '/account/champion-life';
const signIn = `${account}/sign-in`;
const finish = `${account}/finish`;
const target = '/staff-people.html?org=synthetic-org&person=synthetic-person#details';
const frontend = new Map([
  [signIn, ['tenant-account-sign-in.html', 'text/html']],
  [finish, ['tenant-account-finish.html', 'text/html']],
  [`${finish}/sowgo`, ['tenant-account-finish.html', 'text/html']],
  ['/assets/css/tenant-account-sign-in.css', ['assets/css/tenant-account-sign-in.css', 'text/css']],
  ['/assets/images/logo-gold.png', ['assets/images/logo-gold.png', 'image/png']],
  ['/assets/images/sowgo-logo.png', ['assets/images/sowgo-logo.png', 'image/png']],
  ...['champion-life-auth', 'staff-sections', 'tenant-account-routing', 'tenant-account-legacy', 'tenant-account-sign-in', 'tenant-account-finish']
    .map(script => [`/assets/js/${script}.js`, [`assets/js/${script}.js`, 'text/javascript']]),
]);

function newPassword() { return `Browser-${randomBytes(18).toString('hex')}`; }

export async function runTenantAccountBrowserPreview({ repo, previewSite, auth, inbox, admin }) {
  assert.equal(new URL(previewSite).hostname, 'tenant-auth-preview.example.invalid');
  for (const origin of [auth, inbox]) assert.equal(new URL(origin).hostname, '127.0.0.1');
  assert.ok(admin, 'An isolated test admin token is required');
  const sdk = execFileSync('curl', ['-fsS', '--max-time', '20', sdkUrl], { maxBuffer: 2_000_000 });
  const assets = new Map(await Promise.all([...frontend].map(async ([path, [file, contentType]]) => [
    path, { contentType, body: await readFile(join(repo, file)) },
  ])));
  const executablePath = process.env.TENANT_AUTH_CHROMIUM_PATH || (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined);
  const browser = await chromium.launch({ headless: true, executablePath });
  const key = `sb-${new URL(previewSite).hostname.split('.')[0]}-auth-token`;
  const syntheticConfig = { url: previewSite, publishableKey: 'sb_publishable_tenant_browser_fixture' };

  async function openPage(action) {
    const context = await browser.newContext({ serviceWorkers: 'block' });
    const page = await context.newPage();
    const unexpected = [];
    const errors = [];
    page.on('pageerror', error => errors.push(error.name));
    await context.route('**/*', async route => {
      const request = route.request();
      const url = new URL(request.url());
      if (url.href === sdkUrl) return route.fulfill({ contentType: 'text/javascript', body: sdk });
      if (url.origin !== previewSite) {
        unexpected.push(url.origin);
        return route.abort();
      }
      if (url.pathname.startsWith('/auth/v1/')) {
        const headers = request.headers();
        delete headers.host;
        delete headers['content-length'];
        const response = await fetch(auth + url.pathname.slice('/auth/v1'.length) + url.search, {
          method: request.method(), headers, body: request.postDataBuffer() ?? undefined,
          signal: AbortSignal.timeout(5000), redirect: 'manual',
        });
        return route.fulfill({ status: response.status, headers: Object.fromEntries(response.headers),
          body: Buffer.from(await response.arrayBuffer()) });
      }
      if (url.pathname === '/assets/js/supabase-config.js') {
        return route.fulfill({ contentType: 'text/javascript', body: `window.CHAMPION_LIFE_SUPABASE = ${JSON.stringify(syntheticConfig)};` });
      }
      if (url.pathname === '/staff-people.html') {
        return route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>Preview destination</title><h1>Preview destination</h1>' });
      }
      if (assets.has(url.pathname)) return route.fulfill(assets.get(url.pathname));
      if (url.pathname === '/favicon.ico') return route.fulfill({ status: 204, body: '' });
      unexpected.push(url.pathname);
      return route.abort();
    });
    try {
      await action(page);
      assert.deepEqual(errors, [], 'No unhandled browser errors');
      assert.deepEqual(unexpected, [], 'Browser requests stayed in the preview fixture');
    } finally {
      await context.close();
    }
  }

  function destination(path, brand) {
    const url = new URL(path, previewSite);
    if (path === signIn && brand === 'sowgo') url.searchParams.set('brand', brand);
    url.searchParams.set('next', target);
    return url;
  }

  async function adminPost(path, body) {
    const response = await fetch(auth + path, {
      method: 'POST', headers: { Authorization: `Bearer ${admin}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(body), signal: AbortSignal.timeout(5000),
    });
    assert.ok(response.ok, `Provider failed for ${path.split('?')[0]} (${response.status})`);
  }

  async function capture(email) {
    for (let attempt = 0; attempt < 30; attempt += 1) {
      const response = await fetch(`${inbox}/api/v1/search?query=${encodeURIComponent(`to:${email}`)}`,
        { signal: AbortSignal.timeout(5000) });
      assert.ok(response.ok, 'Mailpit search failed');
      const { messages } = await response.json();
      const match = messages.find(message => message.To?.some(({ Address }) => Address === email));
      if (match) {
        const message = await fetch(`${inbox}/api/v1/message/${encodeURIComponent(match.ID)}`, { signal: AbortSignal.timeout(5000) });
        assert.ok(message.ok, 'Mailpit message read failed');
        return (await message.json()).HTML;
      }
      await delay(250);
    }
    throw new Error('No matching message in the isolated SMTP inbox');
  }

  async function openCapturedLink(page, html, callbackType, expectedPath) {
    const url = /<a href="([^"]+)"[^>]*>/.exec(html)?.[1]?.replaceAll('&amp;', '&');
    assert.ok(url, 'Captured message is missing its button link');
    const link = new URL(url);
    assert.ok(link.origin === auth && link.pathname === '/verify' && link.searchParams.get('type') === callbackType,
      'Captured button points to the correct isolated Auth action');
    const response = await fetch(link, { redirect: 'manual', signal: AbortSignal.timeout(5000) });
    assert.equal(response.status, 303, 'Provider must verify the captured button link');
    const callback = new URL(response.headers.get('location'));
    assert.ok(callback.origin === previewSite && callback.pathname === expectedPath, 'Provider returned the expected finish route');
    try {
      await page.goto(callback.href);
    } catch {
      throw new Error('The browser could not load the isolated provider callback');
    }
    return callback;
  }

  async function verifyPasswordLink(page, html, callbackType, expectedPath) {
    const callback = await openCapturedLink(page, html, callbackType, expectedPath);
    try {
      await page.locator('#finish-password').waitFor({ timeout: 5000 });
    } catch {
      const fragment = new URLSearchParams(callback.hash.slice(1));
      const payload = fragment.get('access_token')?.split('.')[1];
      const claims = payload ? JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) : {};
      const status = await page.locator('#finish-status').textContent();
      const summary = {
        queryKeys: [...callback.searchParams.keys()], fragmentKeys: [...fragment.keys()],
        finishStatus: status, issuerMatches: claims.iss === `${previewSite}/auth/v1`,
        audienceMatches: claims.aud === 'authenticated', methods: claims.amr?.map(({ method }) => method),
      };
      throw new Error(`Finish did not open password setup for ${callbackType}: ${JSON.stringify(summary)}`);
    }
    const scrubbed = new URL(page.url());
    assert.ok(scrubbed.pathname === expectedPath && !scrubbed.search && !scrubbed.hash, 'Finish must scrub callback data immediately');
  }

  async function verifyContinuation(page, email) {
    await page.getByRole('heading', { name: 'Preview destination' }).waitFor();
    assert.equal(page.url(), previewSite + target);
    const verifiedEmail = await page.evaluate(storageKey => JSON.parse(localStorage.getItem(storageKey))?.user?.email, key);
    assert.equal(verifiedEmail, email);
  }

  async function choosePassword(page, password) {
    await page.getByLabel('New password', { exact: true }).fill(password);
    await page.getByLabel('Confirm new password').fill(password);
    await page.getByRole('button', { name: 'Save password and sign in' }).click();
  }

  async function passwordSignIn(brand, email, password) {
    await openPage(async page => {
      await page.goto(destination(signIn, brand).href);
      await page.getByRole('button', { name: 'Use a password' }).click();
      await page.getByLabel('Email address').filter({ visible: true }).fill(email);
      await page.getByLabel('Password', { exact: true }).fill(password);
      await page.getByRole('button', { name: 'Sign in', exact: true }).click();
      await verifyContinuation(page, email);
    });
  }

  try {
    for (const brand of ['champion-life', 'sowgo']) {
      const finishForBrand = finish + (brand === 'sowgo' ? '/sowgo' : '');
      const recoveryEmail = `ui-${brand}-recovery@example.invalid`;
      const inviteEmail = `ui-${brand}-invite@example.invalid`;
      const accountEmail = `ui-${brand}-otp@example.invalid`;
      const signupEmail = `ui-${brand}-signup@example.invalid`;
      await adminPost('/admin/users', { email: recoveryEmail, password: newPassword(), email_confirm: true });
      await adminPost('/admin/users', { email: accountEmail, password: newPassword(), email_confirm: true });

      await openPage(async page => {
        await page.goto(destination(signIn, brand).href);
        await page.getByLabel('Email address').filter({ visible: true }).fill(accountEmail);
        await page.getByRole('button', { name: 'Email me a sign-in code' }).click();
        const code = /letter-spacing:3px;">(\d{6})<\/p>/.exec(await capture(accountEmail))?.[1];
        assert.ok(code, 'No sign-in code in the SMTP capture');
        await page.getByLabel('Sign-in code').fill(code);
        await page.getByRole('button', { name: 'Sign in', exact: true }).click();
        await verifyContinuation(page, accountEmail);
      });
      console.log(`PASS ${brand} browser email code established one session and returned to the carried destination`);

      await openPage(async page => {
        await page.goto(destination(signIn, brand).href);
        await page.getByLabel('Email address').filter({ visible: true }).fill(signupEmail);
        await page.getByRole('button', { name: 'Email me a sign-in code' }).click();
        await openCapturedLink(page, await capture(signupEmail), 'signup', finishForBrand);
        await verifyContinuation(page, signupEmail);
      });
      console.log(`PASS ${brand} browser signup confirmation verified the new account and continued to the carried destination`);

      const recoveryPassword = newPassword();
      await openPage(async page => {
        await page.goto(destination(signIn, brand).href);
        await page.getByRole('button', { name: 'Use a password' }).click();
        await page.getByLabel('Email address').filter({ visible: true }).fill(recoveryEmail);
        await page.getByRole('button', { name: 'Email me a password reset link' }).click();
        await verifyPasswordLink(page, await capture(recoveryEmail), 'recovery', finishForBrand);
        await choosePassword(page, recoveryPassword);
        await verifyContinuation(page, recoveryEmail);
      });
      await passwordSignIn(brand, recoveryEmail, recoveryPassword);
      console.log(`PASS ${brand} browser recovery verified the recipient, saved a password, and supported fresh sign-in`);

      const invitePassword = newPassword();
      const redirect = destination(finishForBrand, brand);
      await adminPost(`/invite?redirect_to=${encodeURIComponent(redirect.href)}`, { email: inviteEmail });
      await openPage(async page => {
        await verifyPasswordLink(page, await capture(inviteEmail), 'invite', finishForBrand);
        await choosePassword(page, invitePassword);
        await verifyContinuation(page, inviteEmail);
      });
      await passwordSignIn(brand, inviteEmail, invitePassword);
      console.log(`PASS ${brand} browser invite verified the recipient, saved a password, and supported fresh sign-in`);
    }
  } finally {
    await browser.close();
  }
}
