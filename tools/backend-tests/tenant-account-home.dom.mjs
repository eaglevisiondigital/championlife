import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { JSDOM } from 'jsdom';

const read = path => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8');
const html = read('tenant-account-home.html');
const homePath = '/account/champion-life/home';
const user = { id: 'synthetic-user', email: 'home@example.test', email_confirmed_at: '2026-12-07T00:00:00Z' };
const session = { user, access_token: 'synthetic-token' };
const organization = '0922ef4d-aaad-45cf-821f-d109264e05e9';
const full = {
  dashboard_ids: ['my-account', 'groups', 'serve-teams', 'unknown', 'kids', 'family-hub', 'connect-follow-up', 'church'],
  organization_id: organization,
  finance: { personal: true, household: true, staff: true },
  features: { classroom_role: 'admin', finance_overview: true, follow_up: true, outreach_registration: true },
  groups: ['Wednesday group <script>'],
  serving_teams: ['Hospitality'],
};

async function open(t, { data, error, query = '', verification = user, rpcDelay } = {}) {
  const dom = new JSDOM(html, { url: 'https://tenant.example.test' + homePath + query, runScripts: 'outside-only' });
  t.after(() => dom.window.close());
  const { window } = dom;
  const { document } = window;
  const calls = { verify: 0, access: 0 };
  let authChanged;
  window.CHAMPION_LIFE_SUPABASE = { tenantAccountSlug: 'fixture-church' };
  window.ChampionLifeAuth = {
    getSession: async () => session,
    client: {
      auth: {
        getUser: async token => {
          assert.equal(token, session.access_token);
          calls.verify++;
          return { data: { user: verification } };
        },
        onAuthStateChange: callback => { authChanged = callback; },
      },
      rpc: async (method, args) => {
        assert.equal(method, 'tenant_account_home_access');
        assert.equal(args.p_slug, 'fixture-church');
        calls.access++;
        await rpcDelay;
        return { data, error };
      },
    },
  };
  const wait = () => new Promise(resolve => setImmediate(resolve));
  for (const name of ['routing', 'home']) window.eval(read(`assets/js/tenant-account-${name}.js`));
  await wait();
  return {
    window, calls, wait, authChanged,
    el: id => document.getElementById(id),
    views: () => Array.from(document.querySelectorAll('#account-view-switcher button'), button => button.dataset.dashboard),
    active: () => document.getElementById('account-dashboard').dataset.dashboard,
    select: id => document.querySelector(`button[data-dashboard="${id}"]`).click(),
  };
}

test('Kids is pinned first and every eligible dashboard switches using the same account session', async t => {
  const b = await open(t, { data: full });
  const want = ['kids', 'church', 'serve-teams', 'family-hub', 'connect-follow-up', 'groups', 'my-account'];
  assert.deepEqual(b.views(), want);
  assert.equal(b.active(), 'kids');
  assert.match(b.el('account-dashboard-content').textContent, /Classroom administrator/);
  for (const view of want) {
    b.select(view);
    assert.equal(b.active(), view);
    assert.equal(b.el('account-view-switcher').querySelector('[aria-current]').dataset.dashboard, view);
  }
  assert.equal(b.window.location.search, '?view=my-account');
  assert.equal(b.el('account-dashboard-content').querySelectorAll('[data-finance]').length, 3);
  b.window.history.replaceState(null, '', homePath + '?view=groups');
  b.window.dispatchEvent(new b.window.PopStateEvent('popstate'));
  assert.equal(b.active(), 'groups');
  assert.equal(b.el('account-dashboard-content').textContent, 'Wednesday group <script>');
  assert.equal(b.el('account-dashboard-content').querySelector('script'), null);
  assert.deepEqual(b.calls, { verify: 1, access: 1 });
});

test('the nonfinancial profile cannot open a financial action', async t => {
  const b = await open(t, {
    data: { ...full, finance: { personal: false, household: false, staff: false }, features: { classroom_role: 'admin' } },
    query: '?view=my-account',
  });
  assert.equal(b.active(), 'my-account');
  assert.equal(b.el('account-dashboard-content').querySelector('[data-finance]'), null);
});

test('a SowGo-only account lands on outreach and cannot select a different dashboard by URL', async t => {
  const b = await open(t, {
    data: {
      dashboard_ids: ['connect-follow-up'], initial_dashboard_id: 'connect-follow-up',
      organization_id: organization, features: { sowgo_partner: true },
    },
    query: '?view=my-account',
  });
  assert.deepEqual(b.views(), ['connect-follow-up']);
  assert.equal(b.window.location.search, '');
  assert.equal(b.el('account-dashboard-title').textContent, 'SowGo Outreach');
  const links = b.el('account-dashboard-content').querySelectorAll('a');
  assert.deepEqual(Array.from(links, link => link.getAttribute('href')), [`/partner-platform.html?organization=${organization}`]);
});

test('a verified account without access sees no dashboard or switcher', async t => {
  const b = await open(t, { error: { code: '42501' }, query: '?view=groups' });
  assert.deepEqual(b.views(), []);
  assert.equal(b.el('account-view-switcher').hidden, true);
  assert.equal(b.el('account-dashboard').hidden, true);
  assert.match(b.el('account-home-status').textContent, /does not have any dashboard access/);
  assert.equal(b.el('account-sign-out').hidden, false);
});

test('leaving Home discards an in-flight access result', async t => {
  let resolveRpc;
  const rpcDelay = new Promise(resolve => { resolveRpc = resolve; });
  const b = await open(t, { data: full, rpcDelay });
  b.window.dispatchEvent(new b.window.PageTransitionEvent('pagehide'));
  resolveRpc();
  await b.wait();
  assert.equal(b.el('account-view-switcher').hidden, true);
  assert.equal(b.el('account-dashboard').hidden, true);
});
