import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { setImmediate } from 'node:timers/promises';
import { createContext, runInContext } from 'node:vm';
import { JSDOM } from 'jsdom';

const source = file => readFileSync(new URL(`../../${file}`, import.meta.url), 'utf8');
const documentHtml = source('tenant-account-finish.html');
const routing = source('assets/js/tenant-account-routing.js');
const finish = source('assets/js/tenant-account-finish.js');
const origin = 'https://example.invalid';
const backend = 'https://preview-project.supabase.co';
const base = '/account/champion-life';
const tokenHash = 'synthetic_token_'.repeat(3);
const refreshToken = 'synthetic-refresh';
const user = { id: randomUUID(), email: 'fixture@example.invalid', email_confirmed_at: new Date().toISOString(),
  invited_at: new Date().toISOString() };
const now = Math.floor(Date.now() / 1000);

const signedToken = ({ sessionId = 'fixture-session', issuer = backend, method = 'otp' } = {}) => {
  const claims = { sub: user.id, iss: `${issuer}/auth/v1`, aud: 'authenticated', iat: now, exp: now + 300,
    session_id: sessionId, amr: [{ method, timestamp: now }] };
  return `header.${Buffer.from(JSON.stringify(claims)).toString('base64url')}.signature`;
};
const session = (access_token = signedToken(), refresh_token = refreshToken) => ({ access_token, refresh_token, user });

async function open(suffix, options = {}) {
  const initial = new URL(origin + base + suffix);
  const dom = new JSDOM(documentHtml, { url: initial.href });
  const document = dom.window.document;
  const events = [];
  let url = initial;
  const location = {
    get pathname() { return url.pathname; },
    get search() { return url.search; },
    get hash() { return url.hash; },
    get origin() { return origin; },
    replace(destination) { events.push(['navigate', destination]); },
  };
  let currentSession = session();
  const storage = dom.window.localStorage;
  options.seedStorage?.(storage);
  const sharedAuth = {
    setSession: async credentials => {
      events.push(['retain', credentials.access_token]);
      return { data: { session: session(credentials.access_token, credentials.refresh_token) } };
    },
    getUser: async () => ({ data: { user } }),
  };
  let created = false;
  const window = {
    CHAMPION_LIFE_SUPABASE: { url: backend, publishableKey: 'sb_publishable_fixture' },
    ChampionLifeAuth: { client: { auth: sharedAuth } },
    supabase: {
      createClient(url, key, { auth: settings }) {
        assert.equal(url, backend);
        assert.equal(key, 'sb_publishable_fixture');
        assert.equal(settings.detectSessionInUrl, false);
        assert.equal(location.search, '');
        assert.equal(location.hash, '');
        created = true;
        return { auth: {
          verifyOtp: async ({ token_hash, type }) => {
            events.push(['verify', token_hash, type]);
            return options.verifyError ? { error: {} } : { data: { session: currentSession } };
          },
          setSession: async credentials => {
            currentSession = session(credentials.access_token, credentials.refresh_token);
            return { data: { session: currentSession } };
          },
          getUser: async () => ({ data: { user: options.getUser?.() ?? user } }),
          refreshSession: async credentials => {
            events.push(['refresh', credentials.refresh_token]);
            currentSession = session(signedToken({ sessionId: options.otherSession ? 'another-session' : undefined }), 'rotated-refresh');
            return { data: { session: currentSession } };
          },
          getSession: async () => ({ data: { session: currentSession } }),
          updateUser: async input => {
            events.push(['password', input.password]);
            return { data: { user } };
          },
          exchangeCodeForSession: async (code, { flowId } = {}) => {
            events.push(['exchange', code, flowId]);
            return options.exchange?.(settings, currentSession) ?? { error: {} };
          },
        } };
      },
    },
    addEventListener: (...args) => dom.window.addEventListener(...args),
  };
  const history = { replaceState: (_value, _title, path) => { url = new URL(path, origin); } };
  const context = createContext({ window, document, location, history, URL, URLSearchParams, atob, localStorage: storage,
    crypto: { randomUUID } });
  runInContext(routing, context);
  runInContext(source('assets/js/tenant-account-password.js'), context);
  runInContext(finish, context);
  await setImmediate();
  const element = id => document.getElementById(id);
  async function submit(password, confirmation = password) {
    element('finish-password').value = password;
    element('finish-confirm-password').value = confirmation;
    element('finish-password-form').dispatchEvent(new dom.window.Event('submit', { cancelable: true }));
    await setImmediate();
  }
  return { element, events, submit, created, document, storage };
}

{
  const next = '/staff-people.html?campaign=bessemer';
  const invite = await open(`/finish/sowgo?type=invite&token_hash=${tokenHash}&next=${encodeURIComponent(next)}`);
  assert.equal(invite.document.body.dataset.accountBrand, 'sowgo');
  assert.equal(invite.element('finish-logo').getAttribute('src'), '/assets/images/sowgo-logo.png');
  assert.equal(invite.element('finish-account').textContent, user.email);
  assert.equal(invite.element('finish-password-form').hidden, false);
  assert.deepEqual(invite.events, [['verify', tokenHash, 'invite']]);
  await invite.submit('A candidate password', 'Another candidate password');
  assert.match(invite.element('finish-status').textContent, /same new password/);
  await invite.submit('A candidate password');
  assert.deepEqual(invite.events.slice(1), [['password', 'A candidate password'], ['retain', signedToken()], ['navigate', next]],
    'The invite sets the password before retaining the shared session and returning to its destination');
  assert.equal(invite.element('finish-password').value, '');
}

{
  const recoveryFragment = `#access_token=${signedToken()}&refresh_token=${refreshToken}&type=recovery&sb=`;
  const recovery = await open(`/finish?next=${encodeURIComponent('//foreign.invalid')}${recoveryFragment}`);
  assert.equal(recovery.element('finish-password-form').hidden, false);
  assert.deepEqual(recovery.events, [['refresh', refreshToken]]);
  await recovery.submit('Updated password');
  assert.deepEqual(recovery.events.map(event => event[0]), ['refresh', 'password', 'retain', 'navigate']);
  assert.deepEqual(recovery.events.at(-1), ['navigate', `${base}/home`]);

  const mismatched = await open(`/finish${recoveryFragment}`, { otherSession: true });
  assert.match(mismatched.element('finish-status').textContent, /invalid, expired, or already used/);
  assert.equal(mismatched.element('finish-password-form').hidden, true);
  assert.deepEqual(mismatched.events, [['refresh', refreshToken]]);

  const foreign = signedToken({ issuer: 'https://obsolete-project.supabase.co' });
  const old = await open(`/finish#access_token=${foreign}&refresh_token=${refreshToken}&type=recovery`);
  assert.equal(old.element('finish-retry').hidden, false);
  assert.deepEqual(old.events, []);
}

{
  const openInvite = await open(`/finish?type=invite&token_hash=${tokenHash}`, { getUser: () => ({ ...user, invited_at: null }) });
  assert.equal(openInvite.element('finish-password-form').hidden, true);
  const mixed = await open(`/finish?type=invite&token_hash=${tokenHash}#access_token=${signedToken()}`);
  assert.equal(mixed.created, false);
  const control = await open(`/finish#access_token=${signedToken()}&refresh_token=${refreshToken}&type=recovery&sb=invalid`);
  assert.equal(control.created, false);
  const duplicated = await open(`/finish?type=invite&token_hash=${tokenHash}&next=/one&next=/two`);
  assert.equal(duplicated.created, false);
  const failed = await open(`/finish?type=signup&token_hash=${tokenHash}`, { verifyError: true });
  assert.equal(failed.element('finish-retry').hidden, false);
  assert.deepEqual(failed.events, [['verify', tokenHash, 'signup']]);
  const changed = { ...user };
  const identity = await open(`/finish?type=invite&token_hash=${tokenHash}`, { getUser: () => changed });
  changed.id = randomUUID();
  await identity.submit('Unused password');
  assert.deepEqual(identity.events, [['verify', tokenHash, 'invite']]);
}

{
  const magic = await open(`/finish?type=magiclink&token_hash=${tokenHash}&next=/my-discipleship.html`);
  assert.equal(magic.element('finish-password-form').hidden, true);
  assert.deepEqual(magic.events.map(event => event[0]), ['verify', 'retain', 'navigate']);
  assert.deepEqual(magic.events.at(-1), ['navigate', '/my-discipleship.html']);

  const signup = await open(`/finish?type=signup&token_hash=${tokenHash}`);
  assert.equal(signup.element('finish-password-form').hidden, false);
  await setImmediate();
  assert.deepEqual(signup.events.map(event => event[0]), ['verify']);
  await signup.submit('Password for a new member');
  assert.deepEqual(signup.events.map(event => event[0]), ['verify', 'password', 'retain', 'navigate']);
  assert.deepEqual(signup.events.at(-1), ['navigate', `${base}/home`]);

  const setup = await open(`/finish?setup=1&type=magiclink&token_hash=${tokenHash}`);
  assert.equal(setup.element('finish-password-form').hidden, false);
  await setup.submit('Password for an existing account');
  assert.deepEqual(setup.events.map(event => event[0]), ['verify', 'password', 'retain', 'navigate']);
  for (const suffix of ['/finish?setup=1', '/finish?setup=0', `/finish?setup=1&setup=1&type=magiclink&token_hash=${tokenHash}`]) {
    const invalid = await open(suffix);
    assert.deepEqual(invalid.events, []);
    assert.equal(invalid.element('finish-password-form').hidden, true);
  }

  const flowId = 'a'.repeat(32);
  const code = randomUUID();
  const verifier = 'synthetic-verifier/recovery';
  const shared = 'sb-preview-project-auth-token';
  const slot = key => `${key}-flow-${flowId}-code-verifier`;
  const pkce = await open(`/finish?code=${code}&sb_flow_id=${flowId}`, {
    seedStorage: storage => {
      storage.setItem(shared, 'unchanged existing session');
      storage.setItem(slot(shared), verifier);
    },
    exchange: ({ storage, storageKey, persistSession, flowType }, session) => {
      assert.equal(flowType, 'pkce');
      assert.equal(persistSession, true);
      assert.equal(storage.getItem(slot(storageKey)), verifier);
      storage.removeItem(slot(storageKey));
      storage.setItem(storageKey, 'temporary callback session');
      return { data: { session, redirectType: 'recovery' } };
    },
  });
  assert.equal(pkce.storage.getItem(shared), 'unchanged existing session');
  assert.equal(pkce.storage.getItem(slot(shared)), null);
  assert.equal(pkce.storage.length, 1);
  assert.deepEqual(pkce.events, [['exchange', code, flowId]]);
  assert.equal(pkce.element('finish-password-form').hidden, false);
}

console.log('PASS tenant finish callback, branding, password setup, return path, token project and session identity, and PKCE storage isolation');
