import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
import { JSDOM } from 'jsdom';

const read = path => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8');
const html = read('tenant-account-sign-in.html');
const scripts = ['tenant-account-routing', 'tenant-account-legacy', 'tenant-account-password', 'tenant-account-sign-in']
  .map(name => new vm.Script(read(`assets/js/${name}.js`), { filename: `${name}.js` }));
const origin = 'https://deploy-preview-tenant.example.test';
const signInPath = '/account/champion-life/sign-in';
const homePath = '/account/champion-life/home';
const finishPath = '/account/champion-life/finish';
const email = 'person@example.test';
const user = { id: 'verified-person', email, email_confirmed_at: '2026-12-07T12:00:00Z' };
const session = { access_token: 'synthetic-token', refresh_token: 'fixture-refresh', user };
const flush = () => new Promise(resolve => setImmediate(resolve));

async function browser(t, { query = '', hash = '', initialSession = null, api = {}, config, unavailable = false } = {}) {
  const url = new URL(signInPath + query + hash, origin);
  const dom = new JSDOM(html, { url });
  t.after(() => dom.window.close());
  const { document } = dom.window;
  const calls = { restore: 0, saved: 0, shared: 0, otp: [], verify: [], reset: [], password: [], users: [], destinations: [] };
  const defaultApi = {
    async getSession() { return { data: { session } }; },
    async setSession() { calls.shared += 1; return { data: { session } }; },
    async updateUser() { calls.saved += 1; return { data: { user } }; },
    async signInWithOtp(args) { calls.otp.push(args); return {}; },
    async verifyOtp(args) { calls.verify.push(args); return { data: { session } }; },
    async getUser(token) { calls.users.push(token); return { data: { user } }; },
    async signInWithPassword(args) { calls.password.push(args); return { data: { session } }; },
    async resetPasswordForEmail(...args) { calls.reset.push(args); return {}; },
  };
  const auth = {
    async getSession() { calls.restore += 1; return initialSession; },
    client: { auth: { ...defaultApi, ...api } },
  };
  const location = {
    origin, pathname: url.pathname, search: url.search, hash: url.hash,
    replace(destination) { calls.destinations.push(destination); },
  };
  const window = { ChampionLifeAuth: unavailable ? undefined : auth, CHAMPION_LIFE_SUPABASE: config ?? { url: origin, publishableKey: 'test' },
    addEventListener: (...args) => dom.window.addEventListener(...args),
    supabase: { createClient(url, key, { auth: settings }) {
      assert.equal(settings.persistSession, false);
      assert.equal(settings.autoRefreshToken, false);
      return { auth: { ...defaultApi, ...api } };
    } }
  };
  const context = vm.createContext({ document, location, window, URL, URLSearchParams });
  for (const script of scripts) script.runInContext(context);
  await flush();
  const id = name => document.getElementById(name);
  return {
    calls, document, id,
    async submit(form) {
      id(form).dispatchEvent(new dom.window.Event('submit', { cancelable: true }));
      await flush();
    },
    async click(name) { id(name).click(); await flush(); },
  };
}

test('both brands share the same sign-in and carry an exact deep link through the finish URL', async t => {
  for (const br of ['', 'sowgo']) {
    const next = '/staff-people.html?org=fixture&person=fixture#record';
    const b = await browser(t, { query: '?' + new URLSearchParams({ brand: br, next }) });
    assert.equal(b.id('sign-in-logo').alt, br ? 'SowGo' : 'Champion Life Church');
    assert.equal(b.id('password-sign-in').hidden, false);
    b.id('password-email').value = email.toUpperCase();
    await b.click('open-email-sign-in');
    assert.equal(b.id('sign-in-email').value, email.toUpperCase());
    await b.submit('email-sign-in');
    const [request] = b.calls.otp;
    assert.equal(request.email, email);
    assert.equal(request.options.shouldCreateUser, false);
    const callback = new URL(request.options.emailRedirectTo);
    assert.equal(callback.origin, origin);
    assert.equal(callback.pathname, finishPath + (br ? '/sowgo' : ''));
    assert.equal(callback.searchParams.get('next'), next);
    assert.equal(b.document.activeElement.id, 'sign-in-code');
    assert.equal(b.id('code-sign-in').hidden, false);
    b.id('sign-in-code').value = '1234567';
    await b.submit('code-sign-in');
    assert.equal(b.calls.verify.length, 0);
    b.id('sign-in-code').value = br ? '123456' : '12345678';
    await b.submit('code-sign-in');
    assert.equal(b.calls.verify[0].type, 'email');
    assert.equal(b.calls.verify[0].email, email);
    assert.deepEqual(b.calls.users, ['synthetic-token', 'synthetic-token']);
    assert.equal(b.id('finish-password-form').hidden, true);
    assert.equal(b.calls.shared, 1);
    assert.equal(b.calls.saved, 0);
    assert.deepEqual(b.calls.destinations, [next]);
  }
});

test('the password option and recovery use the same account, choose Home for a bare sign-in', async t => {
  const b = await browser(t, { query: '?brand=sowgo' });
  b.id('sign-in-email').value = email;
  await b.click('open-password-sign-in');
  assert.equal(b.id('password-email').value, email);
  await b.click('forgot-sign-in-password');
  const [[to, options]] = b.calls.reset;
  const callback = new URL(options.redirectTo);
  assert.equal(to, email);
  assert.equal(callback.origin, origin);
  assert.equal(callback.pathname, finishPath + '/sowgo');
  assert.equal(callback.searchParams.get('next'), homePath);
  assert.equal(b.calls.destinations.length, 0);
  b.id('sign-in-password').value = 'synthetic password';
  await b.submit('password-sign-in');
  assert.equal(b.calls.password[0].email, email);
  assert.equal(b.calls.password[0].password, 'synthetic password');
  assert.deepEqual(b.calls.destinations, [homePath]);
});

test('an existing verified session ignores unusable or duplicated destinations', async t => {
  for (const query of [
    '?next=https%3A%2F%2Fexample.invalid', '?next=%2F%2Fexample.invalid',
    '?next=%2F%255cexample.invalid', '?next=%2Fstaff-people.html&next=%2Ffamily-hub.html',
    '?next=' + encodeURIComponent(signInPath),
  ]) {
    const b = await browser(t, { query, initialSession: session });
    assert.deepEqual(b.calls.users, ['synthetic-token']);
    assert.deepEqual(b.calls.destinations, [homePath]);
  }
});

test('a server-side identity mismatch stops continuation and keeps provider errors private', async t => {
  const b = await browser(t, {
    initialSession: session,
    api: {
      async getUser() { return { data: { user: { ...user, id: 'different-user' } } }; },
      async signInWithPassword() { throw new Error('synthetic-provider-secret'); },
    },
  });
  assert.equal(b.id('password-sign-in').hidden, false);
  assert.match(b.id('sign-in-message').textContent, /could not restore/i);
  await b.click('open-password-sign-in');
  b.id('password-email').value = email;
  b.id('sign-in-password').value = 'synthetic input';
  await b.submit('password-sign-in');
  assert.match(b.id('sign-in-message').textContent, /could not sign in/i);
  assert.doesNotMatch(b.id('sign-in-message').textContent, /synthetic/);
  assert.deepEqual(b.calls.destinations, []);
});

test('provider callbacks go to finish before the sign-in page restores a session', async t => {
  const b = await browser(t, {
    query: '?brand=sowgo&next=%2Fstaff-people.html',
    hash: '#type=recovery&access_token=synthetic-token&refresh_token=synthetic-refresh',
    initialSession: session,
  });
  assert.equal(b.calls.restore, 0);
  const [target] = b.calls.destinations.map(value => new URL(value));
  assert.equal(target.pathname, finishPath + '/sowgo');
  assert.equal(target.searchParams.get('next'), '/staff-people.html');
  assert.equal(new URLSearchParams(target.hash.slice(1)).get('type'), 'recovery');
});

test('a preview without an isolated backend gives a usable error and makes no requests', async t => {
  const b = await browser(t, { unavailable: true });
  assert.equal(b.id('email-sign-in').hidden, true);
  assert.match(b.id('sign-in-message').textContent, /unavailable/i);
  assert.equal(b.calls.restore, 0);
});

test('password setup by code stays isolated until save and never allows skipping', async t => {
  for (const brand of ['champion-life', 'sowgo']) {
    const b = await browser(t, { query: '?brand=' + brand });
    b.id('password-email').value = email;
    await b.click('open-password-setup');
    await b.submit('email-sign-in');
    const options = b.calls.otp[0].options;
    assert.equal(options.shouldCreateUser, true);
    assert.equal(new URL(options.emailRedirectTo).searchParams.get('setup'), '1');
    b.id('sign-in-code').value = '123456';
    await b.submit('code-sign-in');
    assert.equal(b.calls.shared, 0);
    b.id('finish-password').value = b.id('finish-confirm-password').value = 'new fixture password';
    await b.submit('finish-password-form');
    assert.equal(b.calls.saved, 1);
    assert.equal(b.calls.shared, 1);
    assert.deepEqual(b.calls.destinations, [homePath]);
  }
});

test('a code for another user never starts password setup or replaces the shared session', async t => {
  const b = await browser(t, { api: { getUser: async () => ({ data: { user: { ...user, email: 'other@example.test' } } }) } });
  await b.click('open-password-setup');
  b.id('sign-in-email').value = email;
  await b.submit('email-sign-in');
  b.id('sign-in-code').value = '12345678';
  await b.submit('code-sign-in');
  assert.equal(b.id('finish-password-form').hidden, true);
  assert.equal(b.calls.shared, 0);
  assert.equal(b.calls.saved, 0);
  assert.match(b.id('sign-in-message').textContent, /could not be verified/);
});
