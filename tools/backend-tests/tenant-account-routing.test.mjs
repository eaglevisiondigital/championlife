import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';

const file = name => readFile(new URL('../../' + name, import.meta.url), 'utf8');
const [routing, legacy, redirects, discipleship] = await Promise.all([
  file('assets/js/tenant-account-routing.js'), file('assets/js/tenant-account-legacy.js'), file('_redirects'),
  file('my-discipleship.html'),
]);
const origin = 'https://preview.example.test';
const base = '/account/champion-life';
const next = '/staff-outreach-registration.html?campaign=bessemer#assignments';

function run(path, tenantPreview = false) {
  const nav = [];
  const location = new URL(path, origin);
  location.replace = value => nav.push(new URL(value));
  const window = { CHAMPION_LIFE_SUPABASE: { tenantPreview } };
  const context = vm.createContext({ location, URL, URLSearchParams, window });
  vm.runInContext(routing, context);
  vm.runInContext(legacy, context);
  return { nav, routes: window.ChampionLifeTenantAccount };
}

for (const alias of ['/discipleship-login', '/discipleship-login.html', '/outreach-login.html']) {
  const path = alias + '?' + new URLSearchParams({ next });
  const { nav: [result] } = run(path);
  assert.equal(result.pathname, base + '/sign-in');
  assert.equal(result.searchParams.get('next'), next);
  assert.equal(result.searchParams.get('brand'), alias.startsWith('/outreach') ? 'sowgo' : null);
}
const discipleshipAuth = [...discipleship.matchAll(/<script>([\s\S]*?)<\/script>/gi)]
  .map(([, source]) => source).find(source => source.includes('window.ChampionLifeAuth'));
assert(discipleshipAuth, 'My Discipleship session check is present');
for (const auth of [undefined, { getSession: async () => null }]) {
  const location = new URL('/my-discipleship.html', origin);
  const destination = { href: location.href };
  await vm.runInNewContext(discipleshipAuth, { location: destination, window: { ChampionLifeAuth: auth } });
  const { nav: [result] } = run(destination.href);
  assert.equal(result.pathname, base + '/sign-in');
  assert.equal(result.searchParams.get('next'), location.pathname);
}
for (const alias of ['/staff-finish-signup.html', '/index.html', '/', '/discipleship-login.html', '/outreach-login.html']) {
  const { nav: [result] } = run(alias + '?unrelated=absent#type=invite&access_token=fixture&refresh_token=fixture');
  assert.equal(result.pathname, base + '/finish' + (alias.startsWith('/outreach') ? '/sowgo' : ''));
  assert.equal(result.hash, '#type=invite&access_token=fixture&refresh_token=fixture');
  assert.equal(result.search, '');
}
const { nav: [pkce] } = run('/?code=synthetic-code-123&sb_flow_id=0123456789abcdef0123456789abcdef');
assert.equal(pkce.pathname, base + '/finish');
assert.equal(pkce.searchParams.get('sb_flow_id'), '0123456789abcdef0123456789abcdef');
assert.equal(run('/?code=community').nav.length, 0);
assert.equal(run(base + '/sign-in').nav.length, 0);
assert.equal(run('/discipleship-login?next=/staff-people.html&next=/give.html').nav[0].search, '');
assert.equal(run('/discipleship-login?next=/staff-outreach-registration.html', true).nav[0].search, '');

const { routes } = run(base + '/finish');
assert.equal(routes.sanitizeNext(next), next);
for (const bad of [
  '//external.example', '/%2Fexternal.example', '/%5cexternal.example', '/%0A',
  '/.%2e//external.example', '/./outreach-partner.html', '/%6futreach-giving/',
  base + '/sign-in', '/%64iscipleship-login', '/tenant-account-finish.html',
  '/valid.html#access_token=fixture', 'https://other.example/valid.html',
]) assert.equal(routes.sanitizeNext(bad), base + '/home', bad);
for (const [path, target] of [
  [base + '/sign-in', 'sign-in'], [base + '/finish', 'finish'],
  [base + '/finish/sowgo', 'finish'], [base + '/home', 'home'],
  ['/staff-finish-signup.html', 'legacy'], ['/outreach-login.html', 'legacy'], ['/discipleship-login.html', 'legacy'],
]) assert(redirects.split('\n').some(line => line.startsWith(path + ' /tenant-account-' + target + '.html 200')));
console.log('PASS canonical account routes, root and legacy callbacks, same-origin return validation and preview route scope');
