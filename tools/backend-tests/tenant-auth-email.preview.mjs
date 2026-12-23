import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHmac, randomBytes } from 'node:crypto';
import { chmod, copyFile, mkdir, mkdtemp, readFile, rm } from 'node:fs/promises';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { prepareTenantInvite, sendTenantInvite } from '../tenant-auth/invite.mjs';

// Run with Node 22+ and Docker Compose. The stack uses disposable Postgres and
// only the Mailpit SMTP receiver. The public HTTP ports bind to loopback.
const repo = fileURLToPath(new URL('../..', import.meta.url));
const release = JSON.parse(await readFile(new URL('../../docs/releases/gp-tenant-auth-email.json', import.meta.url), 'utf8'));
const fixture = 'tools/backend-tests/fixtures/tenant-auth-email.compose.yml';
const previewSite = 'https://tenant-auth-preview.example.invalid';
const composeProject = `tenant-auth-email-${randomBytes(6).toString('hex')}`;
const jwtSecret = randomBytes(32).toString('hex');
const [authPort, inboxPort] = await findPorts();
const auth = `http://127.0.0.1:${authPort}`;
const inbox = `http://127.0.0.1:${inboxPort}`;
const admin = adminToken(jwtSecret);
const fixtureDir = await mkdtemp(join(tmpdir(), 'tenant-auth-email-'));

const brands = [
  { name: 'Champion Life', key: 'church', finish: release.finishPaths.championLife, logo: 'logo-gold.png', alt: 'Champion Life Church' },
  { name: 'SowGo', key: 'sowgo', finish: release.finishPaths.sowgo, logo: 'sowgo-logo.png', alt: 'SowGo Outreach' }
];
const flows = [
  { action: 'invite', endpoint: '/invite', type: 'invite', button: 'Accept invitation', password: true },
  { action: 'recovery', endpoint: '/recover', type: 'recovery', button: 'Reset password', password: true },
  { action: 'confirmation', endpoint: '/signup', type: 'signup', button: 'Confirm email', code: true },
  { action: 'magic_link', endpoint: '/otp', type: 'magiclink', button: 'Sign in', code: true }
];

function adminToken(secret) {
  const encode = (value) => Buffer.from(JSON.stringify(value)).toString('base64url');
  const claims = { role: 'service_role', exp: Math.floor(Date.now() / 1000) + 600 };
  const unsigned = `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode(claims)}`;
  return `${unsigned}.${createHmac('sha256', secret).update(unsigned).digest('base64url')}`;
}

async function findPorts() {
  const listeners = [createServer(), createServer()];
  try {
    await Promise.all(listeners.map((server) => new Promise((ready, reject) => {
      server.once('error', reject);
      server.listen(0, '127.0.0.1', ready);
    })));
    return listeners.map((server) => server.address().port);
  } finally {
    for (const server of listeners) server.close();
  }
}

async function prepareFixtures() {
  const templateDir = join(fixtureDir, 'templates');
  await mkdir(templateDir);
  await chmod(templateDir, 0o755);
  const dbInit = join(fixtureDir, 'database.sql');
  await copyFile(join(repo, 'tools/backend-tests/fixtures/tenant-auth-email-db.sql'), dbInit);
  await chmod(dbInit, 0o644);
  for (const template of Object.values(release.templateFiles)) {
    const destination = join(templateDir, basename(template));
    await copyFile(join(repo, template), destination);
    await chmod(destination, 0o644);
  }
}

function compose(...command) {
  const result = spawnSync('docker', ['compose', '--project-name', composeProject, '--file', fixture, ...command], {
    cwd: repo,
    env: {
      ...process.env,
      TENANT_EMAIL_AUTH_PORT: String(authPort),
      TENANT_EMAIL_MAILPIT_PORT: String(inboxPort),
      TENANT_EMAIL_SITE_ORIGIN: previewSite,
      TENANT_EMAIL_JWT_SECRET: jwtSecret,
      // Leave enough time for the SDK's early refresh window, then test an
      // actual expired access token by closing and relaunching Chromium.
      TENANT_EMAIL_JWT_EXP: process.env.TENANT_AUTH_BROWSER_PROOF === '1' ? '120' : '3600',
      TENANT_EMAIL_FIXTURE_DIR: fixtureDir,
      ...Object.fromEntries(flows.map(({ action }) => [
        `TENANT_EMAIL_${action.toUpperCase()}_SUBJECT`, release.authSettings[`mailer_subjects_${action}`]
      ]))
    },
    stdio: 'inherit',
    timeout: 180_000
  });
  if (result.error) throw result.error;
  assert.equal(result.status, 0, `Docker Compose ${command[0]} failed`);
}

async function waitFor(label, check) {
  const deadline = Date.now() + 30_000;
  while (Date.now() < deadline) {
    const value = await check();
    if (value) return value;
    await delay(250);
  }
  throw new Error(`${label} did not become available`);
}

async function authRequest(path, body, { method = 'POST', token } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const response = await fetch(`${auth}${path}`, { method, headers, body: JSON.stringify(body), signal: AbortSignal.timeout(5000) });
  assert.ok(response.ok, `GoTrue ${method} ${path.split('?')[0]} returned HTTP ${response.status}`);
  const payload = await response.text();
  return payload ? JSON.parse(payload) : null;
}

async function capture(email) {
  const message = await waitFor('SMTP capture', async () => {
    const response = await fetch(`${inbox}/api/v1/messages`, { signal: AbortSignal.timeout(5000) });
    assert.ok(response.ok, 'Mailpit inbox request failed');
    const { messages } = await response.json();
    return messages.find((item) => item.To?.some(({ Address }) => Address === email));
  });
  const response = await fetch(`${inbox}/api/v1/message/${encodeURIComponent(message.ID)}`, { signal: AbortSignal.timeout(5000) });
  assert.ok(response.ok, 'Mailpit message request failed');
  return response.json();
}

function validateMail(message, brand, flow, callback, email) {
  assert.equal(message.Subject, release.authSettings[`mailer_subjects_${flow.action}`]);
  assert.ok(message.To?.length === 1 && message.To[0].Address === email, 'Unexpected SMTP recipients');
  assert.ok(message.HTML.includes(`src="${release.canonicalOrigin}/assets/images/${brand.logo}"`), 'Expected image is missing');
  assert.ok(message.HTML.includes(`alt="${brand.alt}"`), 'Expected logo alt text is missing');
  assert.ok(message.HTML.includes('role="presentation"'), 'Expected formatted layout is missing');
  assert.ok(!message.HTML.includes(`/${brands.find(({ key }) => key !== brand.key).logo}"`), 'Unexpected brand image');
  const button = [...message.HTML.matchAll(/<a href="([^"]+)"[^>]*>([^<]+)<\/a>/g)]
    .find(([, , label]) => label.trim() === flow.button);
  assert.ok(button, 'Expected button is missing');
  const href = button[1].replaceAll('&amp;', '&');
  assert.ok(URL.canParse(href), 'The email button has a malformed provider URL');
  const link = new URL(href);
  assert.ok(link.origin === auth && link.pathname === '/verify', 'The button does not use the isolated provider verify URL');
  assert.ok(link.searchParams.get('type') === flow.type && link.searchParams.has('token'), 'Unexpected provider verify URL');
  assert.ok(link.searchParams.get('redirect_to') === callback.href, 'Finish path or return destination was lost');
  const code = /letter-spacing:3px;">(\d{6})<\/p>/.exec(message.HTML)?.[1];
  if (flow.code) assert.ok(code, 'Expected one-time code is missing');
  return { link, code };
}

async function click(link, callback, email) {
  const response = await fetch(link, { redirect: 'manual', signal: AbortSignal.timeout(5000) });
  assert.equal(response.status, 303, 'GoTrue did not redirect after verifying the link');
  const location = response.headers.get('location');
  assert.ok(URL.canParse(location), 'GoTrue did not return an absolute finish URL');
  const destination = new URL(location);
  assert.ok(destination.origin === callback.origin && destination.pathname === callback.pathname && destination.search === callback.search,
    'Provider did not return to the matching finish path and destination');
  const token = new URLSearchParams(destination.hash.slice(1)).get('access_token');
  assert.ok(token, 'GoTrue did not issue a session');
  const account = await authRequest('/user', undefined, { method: 'GET', token });
  assert.ok(account.email === email && account.email_confirmed_at, 'Provider session did not verify the synthetic recipient');
  return token;
}

async function sendInvite(email, brand, next, callback) {
  const target = { production: false, origin: previewSite, projectUrl: auth };
  const invite = prepareTenantInvite({ recipient: email, brand: brand.key === 'sowgo' ? 'sowgo' : 'champion-life', next }, target);
  assert.equal(invite.redirect, callback.href, 'Invite sender did not use the matching shared finish route');
  const userId = await sendTenantInvite(invite, target, admin, (input, options) => {
    const url = new URL(input);
    assert.ok(url.origin === auth && url.pathname.startsWith('/auth/v1/'), 'Invite sender used an unexpected target');
    url.pathname = url.pathname.slice('/auth/v1'.length);
    return fetch(url, options);
  });
  const account = await authRequest(`/admin/users/${userId}`, undefined, { method: 'GET', token: admin });
  assert.equal(account.app_metadata.gp_invite_brand, invite.brand, 'Invite sender did not save the account-ready brand');
}

async function previewEmail(brand, flow, suffix = '') {
  const email = `preview-${brand.key}-${flow.action.replace('_', '-')}${suffix}@example.invalid`;
  const password = () => `Preview-${randomBytes(12).toString('hex')}`;
  const callback = new URL(brand.finish, previewSite);
  const next = brand.key === 'sowgo' ? '/partner-platform.html?tab=outreach' : '/my-discipleship.html';
  callback.searchParams.set('next', next);

  if (flow.action === 'recovery' || flow.action === 'magic_link') {
    await authRequest('/admin/users', { email, password: password(), email_confirm: true }, { token: admin });
  }
  if (flow.action === 'invite') {
    await sendInvite(email, brand, next, callback);
  } else {
    const payload = { email };
    if (flow.action === 'confirmation') payload.password = password();
    if (flow.action === 'magic_link') payload.create_user = false;
    await authRequest(`${flow.endpoint}?redirect_to=${encodeURIComponent(callback.href)}`, payload);
  }

  const message = await capture(email);
  const { link, code } = validateMail(message, brand, flow, callback, email);
  if (suffix) {
    const session = await authRequest('/verify', { email, token: code, type: 'email' });
    assert.ok(session.access_token && session.user.email === email, 'Provider did not accept the typed one-time code');
    console.log(`PASS ${brand.name} typed sign-in code issued a session`);
    return;
  }

  const token = await click(link, callback, email);
  if (flow.password) {
    const newPassword = password();
    await authRequest('/user', { password: newPassword }, { method: 'PUT', token });
    const session = await authRequest('/token?grant_type=password', { email, password: newPassword });
    assert.ok(session.access_token && session.user.email === email, 'Fresh password sign-in failed');
  }
  const reused = await fetch(link, { redirect: 'manual', signal: AbortSignal.timeout(5000) });
  const deniedLocation = reused.headers.get('location');
  assert.ok(URL.canParse(deniedLocation), 'GoTrue did not issue a redirect for the expired link');
  const returned = new URL(deniedLocation);
  assert.equal(new URLSearchParams(returned.hash.slice(1)).get('error_code'), 'otp_expired', 'Provider accepted a reused link');
  console.log(`PASS ${brand.name} ${flow.action.replace('_', ' ')} subject, logo, button, finish destination, session and single-use link${flow.password ? ', then fresh password sign-in' : ''}`);
}

try {
  await prepareFixtures();
  compose('up', '--detach');
  const health = await waitFor('GoTrue', async () => {
    try {
      const response = await fetch(`${auth}/health`, { signal: AbortSignal.timeout(1500) });
      return response.ok && await response.json();
    } catch {
      return false;
    }
  });
  assert.equal(health.version, 'v2.199.0');
  for (const flow of flows) {
    for (const brand of brands) await previewEmail(brand, flow);
  }
  for (const brand of brands) await previewEmail(brand, flows.find(({ action }) => action === 'magic_link'), '-typed');
  console.log('PASS GoTrue used the isolated SMTP inbox for all ten messages');
  if (process.env.TENANT_AUTH_BROWSER_PROOF === '1') {
    const { runTenantAccountBrowserPreview } = await import('./tenant-account-browser.preview.mjs');
    await runTenantAccountBrowserPreview({ repo, previewSite, auth, inbox, admin, fixtureDir });
  }
} finally {
  try {
    compose('down', '--volumes');
  } finally {
    await rm(fixtureDir, { recursive: true, force: true });
  }
}
