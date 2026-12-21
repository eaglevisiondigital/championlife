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

async function open(t, { data, error, query = '', verification = user, rpcDelay, scheduleAccess, staffSections } = {}) {
  const dom = new JSDOM(html, { url: 'https://tenant.example.test' + homePath + query, runScripts: 'outside-only' });
  t.after(() => dom.window.close());
  const { window } = dom;
  const { document } = window;
  const calls = { verify: 0, access: 0 };
  let authChanged;
  window.CHAMPION_LIFE_SUPABASE = { tenantAccountSlug: 'fixture-church' };
  if (staffSections) window.StaffSections = { available: async () => staffSections, home: '/staff-home.html' };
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
        if (method === 'team_serving_workspace') {
          assert.equal(args.p_action, 'context');
          return scheduleAccess ?? { error: { code: '42883' } };
        }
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
  assert.equal(b.el('account-dashboard-content').querySelector(`a[href="/staff-classroom-check-in.html?org=${organization}"]`).textContent, 'Classroom Check-In');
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

test('a classroom grant adds Kids to this tenant without changing the initial dashboard', async t => {
  const data = { dashboard_ids: ['church', 'my-account'], organization_id: organization };
  const b = await open(t, { data, staffSections: [{ id: 'classroom', organizationIds: [organization] }] });
  assert.deepEqual(b.views(), ['kids', 'church', 'my-account']);
  assert.equal(b.active(), 'church');
  b.select('kids');
  assert.equal(b.el('account-dashboard-content').querySelector('a').getAttribute('href'),
    `/staff-classroom-check-in.html?org=${organization}`);
  b.select('church');
  assert.equal(b.window.location.search, '');
});

test('a bookmarked Kids view opens the assigned teacher workspace for the current organization', async t => {
  const b = await open(t, {
    data: { dashboard_ids: ['church'], organization_id: organization }, query: '?view=kids',
    staffSections: [{ id: 'classroom', organizationIds: ['other', organization], teacherOnlyIds: [organization] }],
  });
  assert.equal(b.active(), 'kids');
  assert.equal(b.el('account-dashboard-content').querySelector('a').getAttribute('href'),
    `/staff-classroom-check-in.html?org=${organization}&teacher=1`);
});

test('foreign classroom grants and denied home access cannot add Kids', async t => {
  const b = await open(t, {
    data: { dashboard_ids: ['church'], organization_id: organization }, query: '?view=kids',
    staffSections: [{ id: 'classroom', organizationIds: ['other'] }],
  });
  assert.deepEqual(b.views(), ['church']);
  assert.equal(b.active(), 'church');
  const denied = await open(t, {
    error: { code: '42501' }, staffSections: [{ id: 'classroom', organizationIds: [organization] }],
  });
  assert.deepEqual(denied.views(), []);
  assert.equal(denied.el('account-view-switcher').hidden, true);
});

test('late staff discovery cannot switch dashboards or restore a retired account', async t => {
  const data = { dashboard_ids: ['church', 'my-account'], organization_id: organization };
  const pending = Promise.withResolvers();
  const current = await open(t, { data, staffSections: pending.promise });
  const retired = await open(t, { data, staffSections: pending.promise });
  current.select('my-account');
  retired.window.dispatchEvent(new retired.window.PageTransitionEvent('pagehide'));
  pending.resolve([{ id: 'classroom', organizationIds: [organization] }]);
  await current.wait();
  assert.equal(current.active(), 'my-account');
  assert.deepEqual(current.views(), ['kids', 'church', 'my-account']);
  assert.deepEqual(retired.views(), []);
  assert.equal(retired.el('account-view-switcher').children.length, 0);
});

test('the SowGo financial shortcut opens the commitment review', async t => {
  const data = { dashboard_ids: ['connect-follow-up'], organization_id: organization, features: { outreach_finance: true } };
  const b = await open(t, { data });
  assert.equal(b.el('account-dashboard-content').querySelector('[data-finance="outreach"]').getAttribute('href'),
    '/staff-outreach-partners.html?view=financial');
});

test('the nonfinancial profile cannot open a financial action', async t => {
  const b = await open(t, {
    data: { ...full, finance: { personal: false, household: false, staff: false }, features: { classroom_role: 'admin' } },
    query: '?view=my-account',
  });
  assert.equal(b.active(), 'my-account');
  assert.equal(b.el('account-dashboard-content').querySelector('[data-finance]'), null);
});

test('Home links Team & Travel only for an eligible nonfinancial account', async t => {
  const data = {
    dashboard_ids: ['connect-follow-up', 'my-account'], organization_id: organization,
    finance: { personal: false, household: false, staff: false },
    features: { follow_up: true, outreach_registration: true, outreach_team_travel: true },
  };
  const b = await open(t, { data });
  assert.deepEqual(b.views(), ['connect-follow-up', 'my-account']);
  const links = b.el('account-dashboard-content').querySelectorAll('a');
  assert.deepEqual(Array.from(links, link => [link.textContent, link.getAttribute('href')]), [
    ['People & Follow-Up', '/staff-people.html'],
    ['SowGo Registration & Check-In', '/staff-outreach-registration.html'],
    ['SowGo Team & Travel', '/staff-outreach-team-travel.html?choose=campaign'],
  ]);
  assert.equal(b.el('account-dashboard-content').querySelector('[data-finance]'), null);

  const denied = await open(t, { data: { ...data, features: { ...data.features, outreach_team_travel: false } } });
  assert.equal(denied.el('account-dashboard-content').querySelector('a[href$="choose=campaign"]'), null);
});

test('Team & Travel campaign chooser opens only matching authorized campaign contexts', async t => {
  const campaigns = [
    { id: '0922ef4d-aaad-45cf-821f-d109264e05e9', name: 'Eligible Event' },
    { id: 'ea0ce3bf-f2ec-4eaa-95fc-1dbbd7d93062', name: 'Registration Only' },
    { id: '139ce02e-245c-48fc-a8df-a487cabb3b03', name: 'Wrong Context' },
  ];
  async function choose(query) {
    const dom = new JSDOM('<div id="outreach-team-travel"></div>', {
      url: 'https://tenant.example.test/staff-outreach-team-travel.html' + query, runScripts: 'outside-only',
    });
    t.after(() => dom.window.close());
    const { window } = dom;
    const calls = [];
    window.ChampionLifeAuth = {
      getUser: async () => user,
      client: {
        auth: { onAuthStateChange() {} },
        rpc: async (method, args) => {
          calls.push([method, args.p_action, args.p_campaign]);
          if (method === 'outreach_registration_workspace') return { data: campaigns };
          if (args.p_campaign === campaigns[1].id) return { error: { code: '42501' } };
          return { data: { campaign_id: campaigns[0].id, capabilities: ['team.view'] } };
        },
      },
    };
    window.eval(read('assets/js/outreach-team-travel.js'));
    await new Promise(resolve => setImmediate(resolve));
    return {
      calls, heading: window.document.querySelector('h1').textContent,
      hrefs: Array.from(window.document.querySelectorAll('nav a'), link => link.getAttribute('href')),
    };
  }

  const travel = await choose('?choose=campaign');
  assert.equal(travel.heading, 'Choose a Team & Travel Campaign');
  assert.deepEqual(travel.hrefs, [`staff-outreach-team-travel.html?campaign=${campaigns[0].id}`]);
  assert.deepEqual(travel.calls, [
    ['outreach_registration_workspace', 'campaigns', null],
    ...campaigns.map(campaign => ['outreach_team_workspace', 'context', campaign.id]),
  ]);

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

test('only a matching scoped grant adds Team Schedules while personal assignments remain visible', async t => {
  const scoped = await open(t, {
    data: full, query: '?view=serve-teams', scheduleAccess: { data: { teams: [{ organization_id: organization }] } },
  });
  assert.match(scoped.el('account-dashboard-content').textContent, /Hospitality/);
  assert.equal(scoped.el('account-dashboard-content').querySelector('a')?.getAttribute('href'),
    `/staff-team-serving.html?org=${organization}`);

  const otherTenant = await open(t, {
    data: full, query: '?view=serve-teams', scheduleAccess: { data: { teams: [{ organization_id: 'other-tenant' }] } },
  });
  assert.match(otherTenant.el('account-dashboard-content').textContent, /Hospitality/);
  assert.equal(otherTenant.el('account-dashboard-content').querySelector('a'), null);
});

test('switching dashboards drops stale schedule responses', async t => {
  let resolveSchedule;
  const scheduleAccess = new Promise(resolve => { resolveSchedule = resolve; });
  const b = await open(t, { data: full, query: '?view=serve-teams', scheduleAccess });
  b.select('church');
  resolveSchedule({ data: { teams: [{ organization_id: organization }] } });
  await b.wait();
  assert.equal(b.el('account-dashboard-content').querySelector('a[href^="/staff-team-serving.html"]'), null);
});
