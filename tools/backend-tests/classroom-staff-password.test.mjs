import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { JSDOM } from 'jsdom';

const read = path => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8');
const html = read('staff-finish-signup.html');
const code = read('assets/js/staff-finish-signup.js');
const script = new vm.Script(code, { filename: 'staff-finish-signup.js' });
const origin = 'https://deploy-preview-218--championlifechurch.netlify.app';
const project = 'https://eoaewbocjejdiljemoht.supabase.co';
const route = '/staff-finish-signup.html';
const station = '/staff-classroom-check-in.html';
const email = 'synthetic.staff@example.test';
const password = 'Synthetic-only-Password-82!';
const confirmationHash = 'synthetic_callback_hash_'.repeat(3);
const epoch = Math.floor(Date.now() / 1000);
const encode = value => Buffer.from(JSON.stringify(value)).toString('base64url');
const tokenWith = overrides => [encode({ alg: 'HS256' }), encode({ iss: `${project}/auth/v1`, aud: 'authenticated',
  iat: epoch, exp: epoch + 3600, amr: [{ method: 'otp', timestamp: epoch }], ...overrides }), 'c3ludGhldGlj'].join('.');
const callbackAccess = tokenWith();
const callbackRefresh = 'synthetic_refresh_token_'.repeat(3);
const privateError = 'synthetic-provider-diagnostic';
const user = { id: '00000000-0000-4000-8000-000000000001', email, email_confirmed_at: '2026-01-01T12:00:00Z',
  confirmed_at: '2026-01-01T12:00:00Z', is_anonymous: false };
const authenticated = { access_token: callbackAccess, refresh_token: callbackRefresh, token_type: 'bearer', user };
const tick = () => new Promise(resolve => setImmediate(resolve));
const clone = value => JSON.parse(JSON.stringify(value));

async function harness({ suffix = '', pagePath = route, site = origin, backend = project, existing = false, rejectVerification = false,
  failLookup = false, missingVerifySession = false, replacedImplicitToken = false, rejectPassword = false,
  rejectSignIn = false, mismatchedRefreshUser = false } = {}) {
  let pageUrl = new URL(pagePath + suffix, site);
  const dom = new JSDOM(html, { url: pageUrl.href });
  const calls = { sdk: [], verify: [], callbackSession: [], refresh: [], persist: [], getUser: [], update: [], login: [], buckets: [],
    replacements: [], navigations: [], outgoing: [], order: [], logs: [] };
  let temporarySession = existing ? authenticated : null;
  let persistentSession = existing ? authenticated : null;
  const expired = { message: privateError, status: 403 };
  const navigate = value => {
    calls.navigations.push(new URL(value, pageUrl).href);
    calls.order.push('navigate');
  };
  const location = {
    get origin() { return pageUrl.origin; },
    get hostname() { return pageUrl.hostname; },
    get protocol() { return pageUrl.protocol; },
    get pathname() { return pageUrl.pathname; },
    get search() { return pageUrl.search; },
    get hash() { return pageUrl.hash; },
    get href() { return pageUrl.href; },
    set href(value) { navigate(value); },
    assign: navigate, replace: navigate,
    toString() { return pageUrl.href; },
  };
  const history = {
    replaceState(_state, _title, value) {
      pageUrl = new URL(value, pageUrl);
      calls.replacements.push(pageUrl.href);
      calls.order.push('scrub');
    },
  };
  const temporary = {
    async getSession() { return { data: { session: temporarySession }, error: null }; },
    async verifyOtp(args) {
      calls.verify.push(clone(args)); calls.order.push('verify');
      if (rejectVerification) return { error: expired };
      if (missingVerifySession) return { data: { session: null, user }, error: null };
      temporarySession = authenticated;
      return { data: { session: authenticated, user }, error: null };
    },
    async setSession(tokens) {
      calls.callbackSession.push(clone(tokens)); calls.order.push('callback-session');
      if (rejectVerification) return { error: expired };
      temporarySession = replacedImplicitToken ? { ...authenticated, access_token: tokenWith({ exp: epoch + 5400 }) } : authenticated;
      return { data: { session: temporarySession, user }, error: null };
    },
    async getUser(token) {
      calls.getUser.push(token);
      if (failLookup) return { error: expired };
      return { data: { user: temporarySession?.user ?? null }, error: null };
    },
    async refreshSession(tokens) {
      calls.refresh.push(clone(tokens));
      temporarySession = mismatchedRefreshUser ? { ...authenticated, user: { ...user, id: 'other-user' } } : authenticated;
      return { data: { session: temporarySession }, error: null };
    },
    async updateUser(args) {
      calls.update.push(clone(args)); calls.order.push('update');
      if (rejectPassword) return { error: expired };
      return { data: { user }, error: null };
    },
    async signInWithPassword(args) {
      calls.login.push(clone(args)); calls.order.push('password-sign-in');
      if (rejectSignIn) return { error: expired };
      temporarySession = authenticated;
      return { data: { user, session: authenticated }, error: null };
    },
    async signOut() { temporarySession = null; return { error: null }; },
  };
  const persistent = {
    async setSession(tokens) {
      calls.persist.push(clone(tokens)); calls.order.push('persist');
      persistentSession = authenticated;
      return { data: { user, session: authenticated }, error: null };
    },
    async getSession() { return { data: { session: persistentSession }, error: null }; },
    async signOut() { persistentSession = null; return { error: null }; },
  };
  const supabase = { createClient(url, key, options) {
    calls.sdk.push({ url, key, auth: options?.auth ? clone(options.auth) : {} });
    return { auth: options?.auth?.persistSession === false ? temporary : persistent };
  } };
  const storage = {
    getItem: () => null,
    setItem(key, value) { calls.buckets.push([key, value]); },
    removeItem() {},
  };
  const logger = Object.fromEntries(['log', 'warn', 'error', 'info'].map(key => [key, (...args) => calls.logs.push(args.map(String).join(' '))]));
  const browser = { document: dom.window.document, location, history, supabase, localStorage: storage, sessionStorage: storage,
    CHAMPION_LIFE_SUPABASE: { url: backend, publishableKey: 'sb_publishable_synthetic_not_a_service_credential' },
    addEventListener: (...args) => dom.window.addEventListener(...args), console: logger,
    fetch: async (...args) => { calls.outgoing.push(args); throw Error('Unmocked network'); },
  };
  const context = { ...browser, window: browser, URL, URLSearchParams, atob, setTimeout, clearTimeout };
  script.runInNewContext(context);
  await tick();
  const byId = suffix => dom.window.document.getElementById('staff-finish-' + suffix);
  return { dom, calls, byId, close: () => dom.window.close(), submit: async (formName, values) => {
    for (const [name, value] of Object.entries(values)) byId(name).value = value;
    byId(formName).dispatchEvent(new dom.window.Event('submit', { cancelable: true, bubbles: true }));
    await tick();
  } };
}

const passwordValues = { password, confirm: password };
const transfer = { access_token: callbackAccess, refresh_token: callbackRefresh };
const hidden = element => element.hidden || Boolean(element.closest('[hidden]'));
const query = type => `?token_hash=${confirmationHash}&type=${type}`;
const fragment = (type, access = callbackAccess) => `#access_token=${access}&refresh_token=${callbackRefresh}&token_type=bearer&expires_in=3600&type=${type}`;

function assertPrivate(h) {
  const observed = [h.dom.window.document.body.textContent, h.dom.window.document.cookie,
    ...h.calls.replacements, ...h.calls.navigations, ...h.calls.logs, JSON.stringify(h.calls.buckets)].join('\n');
  for (const privateValue of [confirmationHash, callbackAccess, callbackRefresh, password, privateError]) {
    assert.ok(!observed.includes(privateValue), 'Callback material never leaks into URL, displayed text, logs, cookies or page-authored storage');
  }
  const persistedByPage = [...h.calls.replacements, ...h.calls.navigations, JSON.stringify(h.calls.buckets), h.dom.window.document.cookie].join('\n');
  assert.ok(!persistedByPage.includes(email), 'Page does not put the account email in URL, cookies or custom storage');
  assert.deepEqual(h.calls.outgoing, [], 'Only mocked Supabase Auth methods are used');
}

for (const type of ['signup', 'invite', 'recovery']) for (const implicit of [false, true]) {
  const h = await harness({ suffix: implicit ? fragment(type) : query(type) });
  try {
    assert.deepEqual(h.calls.replacements, [origin + route]);
    assert.deepEqual(h.calls.verify, implicit ? [] : [{ token_hash: confirmationHash, type }]);
    assert.deepEqual(h.calls.callbackSession, implicit ? [transfer] : []);
    assert.deepEqual(h.calls.refresh, implicit ? [{ refresh_token: callbackRefresh }] : []);
    const operation = implicit ? 'callback-session' : 'verify';
    assert.ok(h.calls.order.indexOf('scrub') < h.calls.order.indexOf(operation), 'URL scrub precedes token verification');
    assert.deepEqual(h.calls.getUser, [callbackAccess], 'The exact callback credential is checked with Auth');
    assert.equal(h.calls.sdk[0].auth.persistSession, false);
    assert.equal(h.calls.sdk[0].auth.detectSessionInUrl, false);
    assert.equal(hidden(h.byId('password-form')), false);
    assert.deepEqual(h.calls.update, []);
    await h.submit('password-form', { ...passwordValues, confirm: 'Different-password-91!' });
    assert.deepEqual(h.calls.update, [], 'Confirmation mismatch stays local');
    await h.submit('password-form', passwordValues);
    assert.deepEqual(h.calls.update, [{ password }]);
    assert.deepEqual(h.calls.persist, [transfer]);
    assert.deepEqual(h.calls.navigations, [origin + station]);
    assert.ok(h.calls.order.indexOf('update') < h.calls.order.indexOf('persist'));
    assert.ok(h.calls.order.indexOf('persist') < h.calls.order.indexOf('navigate'));
    assertPrivate(h);
  } finally { h.close(); }
}

for (const options of [
  { existing: true },
  { suffix: `?token_hash=${confirmationHash}&type=magiclink`, existing: true },
  { suffix: `${query('signup')}&type=recovery`, existing: true },
  { suffix: query('recovery') + fragment('recovery'), existing: true },
  { suffix: `#access_token=${callbackAccess}&type=signup`, existing: true },
  { suffix: query('recovery'), rejectVerification: true, existing: true },
  { suffix: query('signup'), missingVerifySession: true, existing: true },
  { suffix: fragment('recovery'), failLookup: true, existing: true },
  { suffix: fragment('recovery', tokenWith({ exp: epoch - 1 })), existing: true },
  { suffix: fragment('signup'), replacedImplicitToken: true, existing: true },
  { suffix: fragment('signup'), mismatchedRefreshUser: true, existing: true },
  { suffix: query('recovery'), backend: 'https://production.example.test', existing: true },
  { suffix: query('recovery'), site: 'https://another-preview.example.test', existing: true },
]) {
  const h = await harness(options);
  try {
    assert.equal(hidden(h.byId('password-form')), true);
    await h.submit('password-form', passwordValues);
    assert.deepEqual(h.calls.update, []);
    assert.deepEqual(h.calls.persist, []);
    assert.deepEqual(h.calls.navigations, []);
    if (options.suffix?.includes('access_token=') && options.suffix.includes(tokenWith({ exp: epoch - 1 }))) {
      assert.deepEqual(h.calls.callbackSession, [], 'An expired implicit credential is rejected before an Auth session request');
    }
    assertPrivate(h);
  } finally { h.close(); }
}

{
  const pagePath = '/staff-finish-signup';
  const h = await harness({ pagePath, suffix: query('recovery') });
  try {
    assert.deepEqual(h.calls.replacements, [origin + pagePath]);
    assert.equal(hidden(h.byId('password-form')), false);
    await h.submit('password-form', passwordValues);
    assert.deepEqual(h.calls.navigations, [origin + station]);
    assertPrivate(h);
  } finally { h.close(); }
}

{
  const h = await harness({ suffix: query('recovery'), rejectPassword: true });
  try {
    await h.submit('password-form', passwordValues);
    assert.deepEqual(h.calls.update, [{ password }]);
    assert.deepEqual(h.calls.persist, []);
    assert.deepEqual(h.calls.navigations, []);
    assertPrivate(h);
  } finally { h.close(); }
}

for (const rejectSignIn of [false, true]) {
  const h = await harness({ rejectSignIn });
  try {
    assert.equal(hidden(h.byId('signin-form')), false);
    await h.submit('signin-form', { email, 'signin-password': password });
    assert.deepEqual(h.calls.login, [{ email, password }]);
    assert.deepEqual(h.calls.update, []);
    assert.deepEqual(h.calls.persist, rejectSignIn ? [] : [transfer]);
    assert.deepEqual(h.calls.navigations, rejectSignIn ? [] : [origin + station]);
    assertPrivate(h);
  } finally { h.close(); }
}

console.log('PASS preview-native staff signup and recovery, stored-session refusal, private callback scrubbing, password update, and classroom station sign-in');
