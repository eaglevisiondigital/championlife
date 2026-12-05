import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { JSDOM } from 'jsdom';

const root = new URL('../../', import.meta.url);
const loginPage = readFileSync(new URL('discipleship-login.html', root), 'utf8');
const page = new JSDOM(loginPage);
const loginScript = page.window.document.querySelector('script:not([src])').textContent;
page.window.close();
const home = new JSDOM(readFileSync(new URL('index.html', root), 'utf8'));
const handoffScript = home.window.document.getElementById('staff-invite-redirect').textContent;
home.window.close();

const origin = 'https://deploy-preview-4--championlifechurch.netlify.app';
const workspace = '/staff-people.html';
const staffLogin = '/discipleship-login.html';
const password = 'synthetic-staff-password';
const user = { id: 'synthetic-invite-user', email_confirmed_at: '2026-12-05T18:05:00Z', invited_at: '2026-12-05T18:00:00Z' };
const invitedSession = { user };
const token = 'synthetic'.padEnd(64, 'a');
const inviteHash = '#access_token=synthetic.token&refresh_token=synthetic-refresh&expires_in=3600&token_type=bearer&type=invite';
const flush = () => new Promise(resolve => setImmediate(resolve));

function handoff(path) {
  const location = new URL(path, origin);
  const destinations = [];
  location.replace = url => destinations.push(url);
  vm.runInNewContext(handoffScript, { location, URL, URLSearchParams });
  return destinations;
}

const [implicit] = handoff('/?next=https%3A%2F%2Fexample.test' + inviteHash + '&unused=discard');
assert.equal(implicit, origin + staffLogin + inviteHash);
const [direct] = handoff(`/index.html?token_hash=${token}&type=invite&next=//example.test`);
assert.equal(direct, `${origin}${staffLogin}?type=invite&token_hash=${token}`);
for (const path of ['/', '/?type=invite', '/?code=synthetic', '/?type=invite&token_hash=short',
  `/?type=invite&token_hash=${token}&token_hash=${token}`, `/?type=invite&token_hash=${token}${inviteHash}`,
  '/#access_token=synthetic&refresh_token=synthetic&type=invite', '/' + inviteHash + '&type=email',
  '/?type=email' + inviteHash, '/' + inviteHash.replace('invite', 'signup'), '/' + inviteHash.replace('invite', 'recovery'),
  '/' + inviteHash + '&error_code=expired']) {
  assert.deepEqual(handoff(path), [], `home handoff ignores ${path}`);
}

async function login(url, { session = null, stored = {}, weak = false, failSignIn = false } = {}) {
  const location = new URL(url, origin);
  const dom = new JSDOM(loginPage);
  const document = dom.window.document;
  const calls = { verifies: [], updates: [], passwordSignIns: [], navigations: [], scrubbed: [] };
  const storage = new Map(Object.entries(stored));
  let authEvent;
  vm.runInNewContext(loginScript, {
    document, URL, URLSearchParams,
    location: {
      origin: location.origin, pathname: location.pathname, search: location.search, hash: location.hash,
      set href(value) { calls.navigations.push(value); }
    },
    history: { replaceState(_state, _unused, url) { calls.scrubbed.push(url); } },
    sessionStorage: { getItem: key => storage.get(key), setItem: (key, value) => storage.set(key, value), removeItem: key => storage.delete(key) },
    setTimeout: fn => fn(),
    window: { ChampionLifeAuth: {
      getSession: async () => session,
      client: { auth: {
        initialize: async () => ({ error: null }),
        onAuthStateChange: fn => { authEvent = fn; },
        verifyOtp: async args => {
          calls.verifies.push(args);
          session = invitedSession;
          authEvent('SIGNED_IN', session);
          return { data: { session } };
        },
        updateUser: async args => {
          calls.updates.push(args);
          if (weak) return { error: { code: 'weak_password' } };
          authEvent('USER_UPDATED', session);
          return { data: { user: session.user } };
        },
        signInWithPassword: async args => {
          calls.passwordSignIns.push(args);
          authEvent('SIGNED_IN', invitedSession);
          return failSignIn ? { error: new Error('synthetic provider error') } : { data: { session: invitedSession } };
        }
      } }
    } }
  });
  await flush();
  const field = id => document.getElementById(id);
  const submit = async id => {
    field(id).dispatchEvent(new dom.window.Event('submit', { cancelable: true }));
    await flush();
  };
  return {
    calls, field, storage,
    switchUser(next, publish = true) {
      session = next;
      if (publish) authEvent(next ? 'SIGNED_IN' : 'SIGNED_OUT', next);
    },
    async submitSetup(confirmation = password) {
      field('setupPassword').value = password;
      field('confirmSetupPassword').value = confirmation;
      await submit('inviteSetup');
    },
    async signIn() {
      field('loginEmail').value = 'staff@example.test';
      field('openPasswordBtn').click();
      field('loginPassword').value = password;
      await submit('passwordLogin');
    },
    close() { dom.window.close(); }
  };
}

for (const [url, options] of [[implicit, { session: invitedSession }], [direct, { stored: { 'championlife-auth-next': '/outreach.html' } }]]) {
  const h = await login(url, options);
  assert.equal(h.calls.verifies.length, url === direct ? 1 : 0);
  if (url === direct) assert.equal(h.calls.verifies[0].type, 'invite');
  assert.deepEqual(h.calls.scrubbed, [staffLogin + '?next=%2Fstaff-people.html']);
  assert.deepEqual(h.calls.navigations, []);
  assert.ok(h.field('inviteSetup').classList.contains('active'));
  await h.submitSetup('different-password');
  assert.equal(h.calls.updates.length, 0);
  await h.submitSetup();
  assert.equal(h.calls.updates.length, 1);
  assert.equal(h.calls.updates[0].password, password);
  assert.deepEqual(h.calls.navigations, [workspace]);
  assert.equal(h.field('setupPassword').value, '');
  assert.equal(h.storage.has('championlife-invite-setup'), false);
  h.close();
}

{
  const h = await login(implicit, { session: { user: { id: user.id } } });
  assert.equal(h.field('inviteSetup').classList.contains('active'), false);
  assert.equal(h.calls.scrubbed.length, 1);
  assert.deepEqual(h.calls.navigations, []);
  h.close();
}

{
  const options = { session: invitedSession, stored: { 'championlife-invite-setup': user.id } };
  const h = await login(staffLogin + '?next=%2Fstaff-people.html', { ...options, weak: true });
  assert.ok(h.field('inviteSetup').classList.contains('active'));
  await h.submitSetup();
  assert.match(h.field('authMessage').textContent, /stronger password/);
  assert.deepEqual(h.calls.navigations, []);
  assert.equal(h.storage.get('championlife-invite-setup'), user.id);
  h.switchUser({ user: { id: 'different-user' } });
  await h.submitSetup();
  assert.equal(h.calls.updates.length, 1);
  assert.equal(h.storage.has('championlife-invite-setup'), false);
  h.close();

  const changed = await login(staffLogin + '?next=%2Fstaff-people.html', options);
  changed.switchUser({ user: { id: 'different-user' } }, false);
  await changed.submitSetup();
  assert.equal(changed.calls.updates.length, 0);
  assert.match(changed.field('authMessage').textContent, /setup session has ended/);
  changed.close();
}

for (const failSignIn of [false, false, true]) {
  const h = await login(staffLogin + '?next=%2Fstaff-people.html', { failSignIn });
  await h.signIn();
  assert.equal(h.calls.passwordSignIns[0].email, 'staff@example.test');
  assert.equal(h.calls.passwordSignIns[0].password, password);
  assert.equal(h.calls.updates.length, 0);
  assert.equal(h.calls.verifies.length, 0);
  assert.deepEqual(h.calls.navigations, failSignIn ? [] : [workspace]);
  assert.doesNotMatch(h.field('authMessage').textContent, /provider error/);
  h.close();
}

console.log('PASS staff invite handoff, password setup, callback cleanup, account binding, and repeat password sign-in (synthetic Auth)');
