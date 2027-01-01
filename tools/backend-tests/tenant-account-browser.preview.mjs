import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { chromium } from 'playwright';

const sdkUrl = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2';
const account = '/account/champion-life';
const signIn = `${account}/sign-in`;
const finish = `${account}/finish`;
const home = `${account}/home`;
const target = '/staff-people.html?org=synthetic-org&person=synthetic-person#details';
const frontend = new Map([
  [signIn, ['tenant-account-sign-in.html', 'text/html']],
  [home, ['tenant-account-home.html', 'text/html']],
  [finish, ['tenant-account-finish.html', 'text/html']],
  [`${finish}/sowgo`, ['tenant-account-finish.html', 'text/html']],
  ...['tenant-account-sign-in', 'tenant-account-home', 'staff-sections', 'my-contact']
    .map(sheet => [`/assets/css/${sheet}.css`, [`assets/css/${sheet}.css`, 'text/css']]),
  ['/assets/images/logo-gold.png', ['assets/images/logo-gold.png', 'image/png']],
  ['/assets/images/sowgo-logo.png', ['assets/images/sowgo-logo.png', 'image/png']],
  ...['champion-life-auth', 'staff-sections', 'tenant-account-routing', 'tenant-account-legacy', 'tenant-account-password',
    'tenant-account-sign-in', 'tenant-account-finish', 'my-contact', 'tenant-account-home']
    .map(script => [`/assets/js/${script}.js`, [`assets/js/${script}.js`, 'text/javascript']]),
]);

function newPassword() { return `Browser-${randomBytes(18).toString('hex')}`; }

export async function runTenantAccountBrowserPreview({ repo, previewSite, auth, inbox, admin, fixtureDir }) {
  assert.equal(new URL(previewSite).hostname, 'tenant-auth-preview.example.invalid');
  for (const origin of [auth, inbox]) assert.equal(new URL(origin).hostname, '127.0.0.1');
  assert.ok(admin, 'An isolated test admin token is required');
  const sdk = process.env.SUPABASE_SDK_PATH ? await readFile(process.env.SUPABASE_SDK_PATH) :
    execFileSync('curl', ['-fsS', '--max-time', '20', sdkUrl], { maxBuffer: 2_000_000 });
  const evidence = process.env.TENANT_AUTH_EVIDENCE_DIR;
  if (evidence) await mkdir(evidence, { recursive: true });
  const assets = new Map(await Promise.all([...frontend].map(async ([path, [file, contentType]]) => [
    path, { contentType, body: await readFile(join(repo, file)) },
  ])));
  const executablePath = process.env.TENANT_AUTH_CHROMIUM_PATH || (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined);
  const browser = await chromium.launch({ headless: true, executablePath });
  const key = `sb-${new URL(previewSite).hostname.split('.')[0]}-auth-token`;
  const syntheticConfig = { url: previewSite, publishableKey: 'sb_publishable_tenant_browser_fixture' };

  // Only the application data is synthetic. All Auth requests use the
  // disposable GoTrue server, including sign-out and token refresh.
  const memberData = new Map([
    ['rpc/tenant_account_home_access', { organization_id: '0922ef4d-aaad-45cf-821f-d109264e05e9', dashboard_ids: ['church', 'my-account'] }],
    ['rpc/staff_workspace_context', { organizations: [], grants: [] }],
    ['rpc/team_serving_workspace', { teams: [] }],
    ...['rpc/classroom_checkin_context', 'rpc/classroom_teacher_resources', 'rpc/outreach_registration_workspace',
      'rpc/outreach_volunteer_workspace', 'rpc/guest_team_context', 'rpc/serve_teams_context', 'rpc/serve_member_context',
      'outreach_registrations'].map(path => [path, []])
  ]);

  async function openPage(action, profile) {
    const context = profile
      ? await chromium.launchPersistentContext(profile, { headless: true, executablePath, serviceWorkers: 'block' })
      : await browser.newContext({ serviceWorkers: 'block' });
    const page = context.pages()[0] || await context.newPage();
    await page.setViewportSize({ width: 390, height: 844 });
    const unexpected = [];
    const errors = [];
    const calls = [];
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
        if (!response.ok) calls.push('failed ' + response.status);
        else calls.push(url.searchParams.get('grant_type') || request.method() + ' ' + url.pathname.slice('/auth/v1/'.length));
        return route.fulfill({ status: response.status, headers: Object.fromEntries(response.headers),
          body: Buffer.from(await response.arrayBuffer()) });
      }
      if (url.pathname.startsWith('/rest/v1/')) {
        const name = url.pathname.slice('/rest/v1/'.length);
        if (memberData.has(name)) return route.fulfill({ json: memberData.get(name) });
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
      await action(page, calls);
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

  async function messagesFor(email) {
    const response = await fetch(`${inbox}/api/v1/search?query=${encodeURIComponent(`to:${email}`)}`,
      { signal: AbortSignal.timeout(5000) });
    assert.ok(response.ok, 'Mailpit search failed');
    const { messages } = await response.json();
    return messages.filter(message => message.To?.some(({ Address }) => Address === email));
  }

  async function capture(email) {
    for (let attempt = 0; attempt < 30; attempt += 1) {
      const [match] = await messagesFor(email);
      if (match) {
        const message = await fetch(`${inbox}/api/v1/message/${encodeURIComponent(match.ID)}`, { signal: AbortSignal.timeout(5000) });
        assert.ok(message.ok, 'Mailpit message read failed');
        return (await message.json()).HTML;
      }
      await delay(250);
    }
    throw new Error('No matching message in the isolated SMTP inbox');
  }

  async function requestCode(page, brand, email, type, setup = type === 'signup') {
    await page.goto(destination(signIn, brand).href);
    if (evidence && type === 'signup') {
      await page.locator('#password-sign-in').waitFor();
      await page.screenshot({ path: join(evidence, `${brand}-sign-in.png`) });
    }
    await page.locator('#password-email').fill(email);
    await page.getByRole('button', { name: setup ? 'Set your password' : 'Use an email code', exact: true }).click();
    assert.ok(await page.locator('#sign-in-email').inputValue() === email, 'Email must carry over from the password form');
    await page.getByRole('button', { name: 'Email me a sign-in code' }).click();
    await page.getByLabel('Sign-in code').waitFor();
    const html = await capture(email);
    const code = /<p class="sign-in-code"[^>]*>(\d{6}|\d{8})<\/p>/.exec(html)?.[1];
    const href = /<a href="([^"]+)"/.exec(html)?.[1]?.replaceAll('&amp;', '&');
    assert.ok(code && URL.canParse(href), 'The delivered email needs both a numeric code and a link');
    const link = new URL(href);
    assert.ok(link.origin === auth && link.pathname === '/verify' && link.searchParams.get('type') === type &&
      link.searchParams.get('token'), 'Expected an isolated verification button');
    if (evidence) {
      // Render Mailpit's delivered HTML. Remove secrets before giving it to
      // Chromium and use only the matching local copy of the supplied logo.
      const redacted = html.replaceAll(code, '•'.repeat(code.length)).replace(/href="[^"]*"/g, 'href="#"')
        .replaceAll('https://championlifefwb.com/assets/images/', previewSite + '/assets/images/');
      assert.ok(!redacted.includes(code) && !redacted.includes(link.searchParams.get('token')), 'Mail redaction failed');
      const receipt = await page.context().newPage();
      try {
        await receipt.setViewportSize({ width: 390, height: 590 });
        await receipt.setContent(redacted);
        assert.ok(await receipt.locator('img').evaluate(image => image.complete && image.naturalWidth > 0), 'Missing email logo');
        assert.ok(await receipt.getByRole('link', { name: type === 'signup' ? 'Confirm email' : 'Sign in' }).isVisible());
        const codeStyle = await receipt.locator('.sign-in-code').evaluate(el => getComputedStyle(el).fontSize);
        assert.equal(codeStyle, '34px');
        await writeFile(join(evidence, `${brand}-${type}-mail.json`), JSON.stringify({
          brand, type, mailbox: 'Mailpit', numericCodeDigits: code.length, codeStyle, link: link.pathname,
          codeAboveLink: html.indexOf(code) < html.indexOf('<a href=')
        }, null, 2) + '\n');
        await receipt.screenshot({ path: join(evidence, `${brand}-${type}-mail.png`), fullPage: true });
      } finally {
        await receipt.close();
      }
    }
    return { code, html };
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

  async function enterPassword(page, email, password) {
    await page.locator('#password-email').fill(email);
    await page.getByLabel('Password', { exact: true }).fill(password);
    await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  }

  async function passwordSignIn(brand, email, password) {
    await openPage(async page => {
      await page.goto(destination(signIn, brand).href);
      await enterPassword(page, email, password);
      await verifyContinuation(page, email);
    });
  }

  async function verifyHome(page, email) {
    await page.locator('#account-dashboard #profile').waitFor();
    assert.equal(new URL(page.url()).pathname, home);
    assert.ok((await page.locator('#profile').innerText()).includes(email), 'The member home must show the verified account');
    await page.getByRole('button', { name: 'Sign out' }).waitFor();
  }

  const reopens = [];
  async function testPasswordSetup(brand, email, finishForBrand) {
    const profile = join(fixtureDir, brand + '-browser-profile');
    const password = newPassword();
    let expiresAt;
    let loginEvidence;
    await openPage(async (page, calls) => {
      const { html } = await requestCode(page, brand, email, 'signup');
      await verifyPasswordLink(page, html, 'signup', finishForBrand);
      if (evidence) await page.screenshot({
        path: join(evidence, `${brand}-setup.png`), maskColor: '#394451', mask: [page.locator('#finish-account')]
      });
      await choosePassword(page, password);
      await verifyContinuation(page, email);
      assert.ok(calls.includes('PUT user'), 'The password must be saved through GoTrue');
      await page.goto(previewSite + home);
      await verifyHome(page, email);
      await page.getByRole('button', { name: 'Sign out' }).click();
      await page.locator('#password-email').waitFor();
      assert.ok(calls.includes('POST logout'), 'The member sign-out must reach GoTrue');
      assert.ok(await page.evaluate(k => !localStorage.getItem(k), key), 'Sign-out must remove the local session');
      const before = (await messagesFor(email)).length;
      assert.equal(before, 1);
      const setupRequests = [...calls];
      calls.length = 0;
      await enterPassword(page, email, password);
      await verifyHome(page, email);
      // A short fixture token can trigger an early SDK refresh on Member Home.
      assert.deepEqual(calls.filter(method => !['GET user', 'refresh_token'].includes(method)), ['password']);
      const after = (await messagesFor(email)).length;
      assert.equal(after, before, 'Password sign-in requested another email');
      loginEvidence = { setupRequests, passwordSignInRequests: [...calls], passwordSignInAdditionalMessages: after - before };
      expiresAt = await page.evaluate(k => JSON.parse(localStorage.getItem(k)).expires_at * 1000, key);
      assert.ok(expiresAt > Date.now() && expiresAt < Date.now() + 150_000, 'Expected the short-lived fixture token');
    }, profile);
    reopens.push({ profile, brand, email, expiresAt, closedAt: Date.now(), loginEvidence });
    console.log(`PASS ${brand} signup link, password setup, member sign-out and password sign-in with one email total`);
  }

  async function reopenAfterExpiry({ profile, brand, email, expiresAt, closedAt, loginEvidence }) {
    await delay(Math.max(0, expiresAt + 1500 - Date.now()));
    const reopenedAt = Date.now();
    await openPage(async (page, calls) => {
      await page.goto(previewSite + home);
      await verifyHome(page, email);
      assert.ok(calls.includes('refresh_token'));
      assert.ok(calls.every(method => ['GET user', 'refresh_token'].includes(method)));
      assert.ok(calls.includes('GET user'), 'Reopened profile must revalidate identity with GoTrue');
      const messages = (await messagesFor(email)).length;
      assert.equal(messages, 1, 'Reopening the browser requested another email');
      if (evidence) {
        await page.screenshot({ path: join(evidence, `${brand}-reopened.png`), maskColor: '#394451', mask: [page.locator('#profile p')] });
        const proof = {
          brand, provider: 'GoTrue', mailbox: 'Mailpit', browser: 'Chromium',
          data: 'Synthetic member data with real local Auth and SMTP',
          closedAt: new Date(closedAt), accessExpiredAt: new Date(expiresAt), reopenedAt: new Date(reopenedAt),
          secondsClosed: Math.floor((reopenedAt - closedAt) / 1000),
          ...loginEvidence, signupMessagesAfterReopen: messages,
          reopenedAuthRequests: calls, sameVerifiedMember: true, dashboard: await page.locator('#account-home-title').innerText()
        };
        await writeFile(join(evidence, `${brand}-reopen.json`), JSON.stringify(proof, null, 2) + '\n');
      }
    }, profile);
    console.log(`PASS ${brand} reopened the same Chromium profile after expiry, refreshed the session and verified the same member without new mail`);
  }

  try {
    for (const brand of ['champion-life', 'sowgo']) {
      const finishForBrand = finish + (brand === 'sowgo' ? '/sowgo' : '');
      const recoveryEmail = `ui-${brand}-recovery@example.invalid`;
      const inviteEmail = `ui-${brand}-invite@example.invalid`;
      const accountEmail = `ui-${brand}-otp@example.invalid`;
      const linkEmail = `ui-${brand}-link@example.invalid`;
      const signupEmail = `ui-${brand}-signup@example.invalid`;
      await adminPost('/admin/users', { email: recoveryEmail, password: newPassword(), email_confirm: true });
      await adminPost('/admin/users', { email: accountEmail, password: newPassword(), email_confirm: true });
      await adminPost('/admin/users', { email: linkEmail, password: newPassword(), email_confirm: true });

      await openPage(async page => {
        const { code } = await requestCode(page, brand, accountEmail, 'magiclink');
        await page.getByLabel('Sign-in code').fill(code);
        await page.getByRole('button', { name: 'Sign in', exact: true }).click();
        await verifyContinuation(page, accountEmail);
      });
      console.log(`PASS ${brand} typed the delivered sign-in code and returned to the requested destination`);

      const existing = `ui-${brand}-existing@example.invalid`;
      await adminPost('/admin/users', { email: existing, email_confirm: true });
      const firstPassword = newPassword();
      await openPage(async page => {
        const { code } = await requestCode(page, brand, existing, 'magiclink', true);
        await page.getByLabel('Sign-in code').fill(code);
        await page.getByRole('button', { name: 'Sign in', exact: true }).click();
        await choosePassword(page, firstPassword);
        await verifyContinuation(page, existing);
      });
      await passwordSignIn(brand, existing, firstPassword);
      console.log(`PASS ${brand} existing account set a password by email code and signed in with that password`);

      await openPage(async page => {
        const { html } = await requestCode(page, brand, linkEmail, 'magiclink');
        await openCapturedLink(page, html, 'magiclink', finishForBrand);
        await verifyContinuation(page, linkEmail);
      });
      console.log(`PASS ${brand} used the delivered sign-in link and continued without changing the password`);
      await testPasswordSetup(brand, signupEmail, finishForBrand);

      const recoveryPassword = newPassword();
      await openPage(async page => {
        await page.goto(destination(signIn, brand).href);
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
    for (const reopen of reopens) await reopenAfterExpiry(reopen);
  } finally {
    await browser.close();
  }
}
