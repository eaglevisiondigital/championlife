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

const member = { dashboard_ids: ['church', 'my-account'], organization_id: organization };
const family = { ...member, dashboard_ids: [...member.dashboard_ids, 'family-hub'] };
const viewer = { id: 'self', is_viewer: true, relationship: 'adult', serving: [] };
const spouse = { first_name: 'Sam', last_name: 'Smith', email: 'sam@example.test' };
const shift = { id: 'future', starts_at: '2099-01-03T16:00:00Z', area_name: 'Welcome', role: 'Host' };
const adult = { ...spouse, id: 'adult', is_viewer: false, relationship: 'adult', serving: [shift] };
const household = { id: 'family', organization_id: organization, is_family_manager: true, members: [viewer, adult] };
const child = { id: 'child', is_viewer: false, relationship: 'child', serving: [] };
const connect = { ...member, dashboard_ids: [...member.dashboard_ids, 'connect-follow-up'] };
const wait = () => new Promise(resolve => setImmediate(resolve));
const hrefs = root => Array.from(root?.querySelectorAll('a') || [], a => a.getAttribute('href'));

async function open(t, {
  data = member, error, query = '', rpc = {}, sources = [], book = false, reportStatus = 404, reportType = 'text/html',
} = {}) {
  const dom = new JSDOM(html, { url: 'https://tenant.example.test' + homePath + query, runScripts: 'outside-only' });
  const { window } = dom;
  const { document } = window;
  const calls = { verify: [], signOut: [], rpc: [], sources: [], book: [], fetch: [] };
  let current = session;
  let authChanged;
  const replies = {
    tenant_account_home_access: { data, error },
    staff_workspace_context: { data: { organizations: [], grants: [] } },
    classroom_checkin_context: { data: [] }, classroom_teacher_resources: { data: [] },
    outreach_registration_workspace: { data: [] }, outreach_volunteer_workspace: { data: [] },
    guest_team_context: { data: [] }, team_serving_workspace: { data: { teams: [] } },
    serve_teams_context: { data: [] }, serve_member_context: { data: [] }, family_hub: { data: [] },
    ...rpc,
  };
  t.after(() => {
    window.close();
    assert.deepEqual(calls.rpc.filter(([name]) => !Object.hasOwn(replies, name)), [], 'Unexpected requests');
  });
  window.HTMLDialogElement.prototype.showModal = function () { this.open = true; };
  window.HTMLDialogElement.prototype.close = function () { this.open = false; };
  window.CHAMPION_LIFE_SUPABASE = { tenantAccountSlug: 'fixture-church' };
  window.fetch = async (path, options) => {
    calls.fetch.push([new URL(path, window.location.href).href, options?.method]);
    return new Response(null, { status: reportStatus, headers: { 'content-type': reportType } });
  };
  window.ChampionLifeAuth = {
    getSession: async () => current,
    client: {
      auth: {
        getUser: async token => {
          calls.verify.push(token);
          return { data: { user: current.user } };
        },
        onAuthStateChange: callback => { authChanged = callback; },
        signOut: async ({ scope }) => {
          calls.signOut.push(scope);
          return { error: { message: 'Offline' } };
        },
      },
      rpc: async (name, args) => {
        calls.rpc.push([name, JSON.parse(JSON.stringify(args || {}))]);
        return typeof replies[name] === 'function' ? replies[name](args) : replies[name];
      },
      from: table => ({ select: columns => ({ eq: async (field, id) => {
        calls.sources.push([table, columns, field, id]);
        return { data: sources.map(source => ({ source })) };
      } }) }),
      storage: { from: bucket => ({ exists: async path => {
        calls.book.push([bucket, path]);
        return { data: await book };
      } }) },
    },
  };
  for (const name of ['tenant-account-routing', 'staff-sections', 'my-contact', 'tenant-account-home']) {
    window.eval(read('assets/js/' + name + '.js'));
  }
  await wait();
  const el = id => document.getElementById(id);
  return {
    window, document, calls, authChanged, el,
    setSession: value => { current = value; },
    views: () => Array.from(document.querySelectorAll('#member-links a'), link => link.dataset.dashboard),
    active: () => el('account-dashboard').dataset.dashboard,
    content: el('account-dashboard-content'),
    select: id => {
      document.querySelector('.portal-menu').click();
      el('member-links').querySelector('a[data-dashboard="' + id + '"]').click();
      assert.equal(el('member-links').querySelector('[aria-current="page"]').dataset.dashboard, id);
    },
  };
}

test('the drawer, dock and history use one verified account and preserve group names as text', async t => {
  const b = await open(t, {
    data: { ...connect, dashboard_ids: [...connect.dashboard_ids, 'groups', 'unknown', 'kids'],
      features: { classroom_role: 'admin', follow_up: true, outreach_registration: true },
      groups: ['Wednesday group <script>'] },
  });
  const want = ['church', 'kids', 'outreach', 'connect-follow-up', 'classrooms'];
  assert.deepEqual(b.views(), want);
  assert.equal(b.active(), 'church');
  for (const view of want) {
    b.select(view);
    assert.equal(b.active(), view);
    if (view === 'kids' || view === 'classrooms') {
      assert.equal(b.document.body.dataset.portalBrand, 'kids');
      assert.deepEqual(Array.from(b.document.querySelectorAll('.portal-brand img'), image => image.getAttribute('src')),
        ['/brand-assets/champion-life/kids/champion-kids-logo-crown-color.jpg'], view);
    }
    assert.deepEqual([...hrefs(b.el('member-dock')), ...hrefs(b.el('member-more'))],
      hrefs(b.content.querySelector('.account-tiles')));
    assert.equal(b.document.querySelectorAll('#member-drawer').length, 1);
  }
  assert.equal(b.window.location.search, '?view=classrooms');
  assert.deepEqual(hrefs(b.content), [
    '/staff-classroom-check-in.html?org=' + organization,
    '/staff-classroom-check-in.html?org=' + organization + '&view=manage',
  ]);
  b.window.history.replaceState(null, '', homePath + '?view=groups');
  b.window.dispatchEvent(new b.window.PopStateEvent('popstate'));
  assert.equal(b.el('member-drawer').open, true);
  assert.equal(b.el('member-drawer').querySelector('details').open, true);
  assert.equal(b.el('member-drawer').querySelector('details p').textContent, 'Wednesday group <script>');
  assert.equal(b.el('member-drawer').querySelector('script'), null);
  assert.deepEqual(b.calls.verify, [session.access_token]);
  assert.deepEqual(b.calls.rpc.filter(([name]) => name === 'tenant_account_home_access'),
    [['tenant_account_home_access', { p_slug: 'fixture-church' }]]);
});

test('group-only accounts can still reach their groups without member or staff links', async t => {
  const b = await open(t, { data: { organization_id: organization, dashboard_ids: ['groups'], groups: ['Wednesday group'] },
    query: '?view=groups' });
  assert.equal(b.el('account-dashboard').hidden, false);
  assert.match(b.document.body.textContent, /Wednesday group/);
  assert.equal(b.document.querySelector('a[href^="/staff-"], a[href^="/giving-"], a[href="#profile"]'), null);
});

test('legacy personal views and allowed fragments survive while duplicate or unavailable views do not', async t => {
  for (const view of ['my-account', 'serve-teams']) {
    const b = await open(t, { query: '?view=' + view + '#profile' });
    assert.equal(b.active(), 'church');
    assert.equal(b.window.location.search, '');
    assert.equal(b.window.location.hash, '#profile');
    assert.match(b.el('profile').textContent, /home@example.test/);
    assert.ok(hrefs(b.content).includes('/member-intake.html'));
  }
  const b = await open(t, { data: { ...connect, features: { guest_team: true } },
    query: '?view=connect-follow-up&view=finance#cities' });
  assert.equal(b.active(), 'church');
  assert.equal(b.window.location.href, 'https://tenant.example.test' + homePath);
  assert.equal(b.document.querySelector('a[href*="staff-giving"]'), null);
});

test('a teacher needs a classroom for this organization and receives no station or admin links', async t => {
  for (const id of ['other', organization]) {
    const b = await open(t, { query: '?view=classrooms',
      rpc: { classroom_teacher_resources: { data: [{ id: 'room', organization_id: id }] } } });
    if (id === organization) {
      assert.deepEqual(b.views(), ['church', 'kids', 'classrooms']);
      assert.deepEqual(hrefs(b.content), ['/staff-classroom-check-in.html?org=' + organization + '&teacher=1']);
      b.select('kids');
      assert.deepEqual(hrefs(b.content), ['/kids.html']);
    } else {
      assert.deepEqual(b.views(), ['church']);
      assert.equal(b.active(), 'church');
      assert.equal(b.window.location.search, '');
      assert.equal(b.document.querySelector('a[href="/staff-home.html"]'), null);
    }
  }
});

test('a managed household with a child gets Family Hub and family check-in, without staff access', async t => {
  const b = await open(t, { data: { ...family, finance: { household: true } }, query: '?view=family-hub',
    rpc: { family_hub: { data: [{ ...household, members: [viewer, child] }] } } });
  assert.deepEqual(b.views(), ['church', 'family-hub', 'kids']);
  assert.deepEqual(hrefs(b.content), ['/family-hub.html#household', '/family-hub.html#calendar',
    '/family-hub.html#dream-team', '/family-hub.html']);
  assert.equal(b.content.querySelector('[data-finance]').dataset.finance, 'household');
  b.select('kids');
  assert.deepEqual(hrefs(b.content), ['/classroom-check-in.html?organization=' + organization, '/kids.html']);
  assert.equal(b.document.querySelector('a[href^="/staff-"]'), null);
});

test('Family Hub uses the linked household result without requesting spouse contact details', async t => {
  const linked = { ...household, family_hub_eligible: true };
  for (const [description, home, allowed] of [
    ['linked spouse', linked, true],
    ['verified without a visible shift', { ...linked, is_family_manager: false, members: [viewer] }, true],
    ['adult with a shift and no verified link', household, false],
    ['unrelated adult', { ...linked, family_hub_eligible: false }, false],
    ['revoked', { ...linked, members: [viewer, child], family_hub_eligible: false }, false],
    ['unverified flag', { ...linked, family_hub_eligible: 'true' }, false],
    ['no matching viewer', { ...linked, members: [adult] }, false],
    ['foreign household', { ...linked, organization_id: 'other' }, false],
  ]) {
    const b = await open(t, { data: family, query: '?view=family-hub', rpc: { family_hub: { data: [home] } } });
    assert.deepEqual(b.views(), allowed ? ['church', 'family-hub'] : ['church'], description);
    assert.equal(b.active(), allowed ? 'family-hub' : 'church', description);
    assert.doesNotMatch(b.document.body.textContent, /sam@example.test|Household giving|Family check-in/);
    assert.ok(!b.calls.rpc.some(([name]) => name === 'member_household_intake' || name === 'platform_events'));
  }
});

test('Youth only links the current organization’s authorized Youth schedule', async t => {
  for (const [org, team, allowed] of [
    [organization, 'youth', true], [organization, 'worship', false], ['other', 'youth', false]
  ]) {
    const b = await open(t, {
      data: { ...member, serving_teams: ['Champion Youth'] }, query: '?view=youth',
      rpc: { team_serving_workspace: { data: { teams: [{ organization_id: org, team_key: team }] } } }
    });
    assert.deepEqual(b.views(), allowed ? ['church', 'youth'] : ['church']);
    assert.equal(b.active(), allowed ? 'youth' : 'church');
    if (allowed) {
      const link = '/staff-team-serving.html?org=' + organization + '&team=youth';
      assert.deepEqual(hrefs(b.content), [link]);
      assert.deepEqual(hrefs(b.el('member-dock')), [link]);
      assert.equal(b.document.querySelector('.portal-brand img').getAttribute('src'),
        '/brand-assets/champion-life/youth/champion-youth-logo.jpg');
    } else {
      assert.equal(b.document.querySelector('a[href*="team=youth"],img[alt="Champion Youth"]'), null);
    }
  }
});

test('personal giving, household giving, staff reports and partner review stay independently gated', async t => {
  for (const personal of [false, true]) {
    const b = await open(t, { data: { ...member, finance: { personal, household: true, staff: true } },
      query: '?view=finance' });
    assert.deepEqual(b.views(), ['church']);
    assert.equal(hrefs(b.content).includes('/giving-dashboard.html'), personal);
    assert.equal(Boolean(b.el('my-giving')), !personal);
    assert.equal(b.document.querySelector('[data-finance]:not([data-finance="personal"])'), null);
    assert.equal(b.document.querySelector('a[href^="/staff-"]'), null);
    assert.deepEqual(b.calls.fetch, []);
  }
  const b = await open(t, { data: { ...connect, finance: { staff: true },
    features: { outreach_finance: true, finance_overview: true } }, query: '?view=finance',
    reportStatus: 200, reportType: 'text/html; charset=utf-8' });
  assert.deepEqual(b.views(), ['church', 'finance']);
  assert.deepEqual(b.calls.fetch, [['https://tenant.example.test/staff-giving-overview.html', 'HEAD']]);
  assert.deepEqual(hrefs(b.content), ['/staff-giving-overview.html', '/staff-outreach-partners.html?view=financial']);
});

test('unpublished or non-HTML reports do not create a finance section', async t => {
  const data = { ...member, finance: { staff: true }, features: { finance_overview: true } };
  for (const [reportStatus, reportType] of [[404, 'text/html'], [200, 'application/json']]) {
    const b = await open(t, { data, reportStatus, reportType, query: '?view=finance' });
    assert.deepEqual(b.views(), ['church']);
    assert.equal(b.document.querySelector('a[href^="/staff-giving-"]'), null);
  }
});

test('staff shortcuts use grants from one organization and exclude department-only grants', async t => {
  const grant = (permission, organization_id = organization) => ({ organization_id, permission });
  const context = grants => ({ staff_workspace_context: { data: { organizations: [{ id: organization }, { id: 'other' }], grants } } });
  const b = await open(t, { rpc: context([grant('outreach.view'), grant('finance.read'), grant('people.read')]) });
  assert.deepEqual(b.views(), ['church', 'partner-care', 'finance', 'people']);
  b.select('partner-care');
  assert.deepEqual(hrefs(b.content), ['/staff-outreach-partners.html']);
  b.select('people');
  assert.deepEqual(hrefs(b.content), ['/staff-people.html?org=' + organization]);
  const denied = await open(t, { rpc: context([grant('outreach.view'), grant('finance.read', 'other'),
    { ...grant('people.read'), department_ids: ['local'] }]), query: '?view=partner-care' });
  assert.deepEqual(denied.views(), ['church']);
  assert.equal(denied.active(), 'church');
});

test('travel, volunteers and Connect shortcuts require their own flags', async t => {
  const b = await open(t, { data: { ...connect, features: { follow_up: true, guest_team: true,
    outreach_registration: true, outreach_team_travel: true, outreach_volunteers: true } }, query: '?view=outreach' });
  assert.deepEqual(b.views(), ['church', 'outreach', 'connect-follow-up']);
  assert.deepEqual(hrefs(b.content), ['/staff-outreach-registration.html',
    '/staff-outreach-team-travel.html?choose=campaign', '/staff-outreach-volunteers.html']);
  b.select('connect-follow-up');
  assert.deepEqual(hrefs(b.content), ['/staff-people.html?org=' + organization, '/staff-guests.html?org=' + organization]);
  const denied = await open(t, { data: { ...connect, features: { outreach_registration: true } }, query: '?view=outreach' });
  assert.deepEqual(hrefs(denied.content), ['/staff-outreach-registration.html']);
  assert.deepEqual(denied.views(), ['church', 'outreach']);
});

test('partner-only access cannot select member actions by URL', async t => {
  const b = await open(t, { data: { organization_id: organization, dashboard_ids: ['connect-follow-up'],
    initial_dashboard_id: 'connect-follow-up', features: { sowgo_partner: true } }, query: '?view=my-account' });
  assert.deepEqual(b.views(), ['outreach']);
  assert.equal(b.window.location.search, '');
  assert.equal(b.document.body.dataset.portalBrand, 'sowgo');
  assert.deepEqual(hrefs(b.content), ['/partner-platform.html?organization=' + organization]);
});

const minden = 'd26b8337-d215-42d3-ac3b-c771f7f07db7';
const mission = '8949c6a5-437f-4aee-937c-7d9207e49b89';
test('city links use only authorized IDs or personal sources, exact open slugs and a private book check', async t => {
  const b = await open(t, { data: { ...connect, features: { outreach_registration: true } },
    query: '?view=outreach#cities', sources: ['huntsville_al_2026', 'minden_la_2026', 'unknown'], book: true,
    rpc: {
      outreach_registration_workspace: { data: [{ id: minden }, { id: mission }, { id: 'wrong', name: 'Bessemer' }] },
      outreach_registration_config: { data: { slug: 'minden-2026' } },
    } });
  assert.deepEqual(b.calls.sources, [['outreach_registrations', 'source', 'user_id', user.id]]);
  assert.deepEqual(b.calls.book, [['king-kind-books', 'king-kind/king-kind-english.pdf']]);
  assert.equal(b.window.location.hash, '#cities');
  const cities = Object.fromEntries(Array.from(b.el('cities').querySelectorAll('h3'), h => [h.textContent, hrefs(h.nextElementSibling)]));
  assert.deepEqual(Object.keys(cities), ['Huntsville', 'Minden', 'St Thomas']);
  assert.deepEqual(cities.Huntsville, ['/huntsville/#register', '/king-kind-reader.html?source=huntsville', '/getting-a-grip-1.html']);
  assert.deepEqual(cities.Minden, ['/outreach-register.html?campaign=minden-2026', '/minden/#mindenDecisionFormCard',
    '/king-kind-reader.html?source=minden', '/getting-a-grip-1.html',
    '/staff-outreach-registration.html?campaign=' + minden + '#decisions-discipleship']);
  assert.deepEqual(cities['St Thomas'], ['/st-thomas/#signup', '/staff-outreach-registration.html?campaign=' + mission + '#mission-signups']);
});

test('a linked city alone gives no staff, book, course or closed-registration access', async t => {
  const b = await open(t, { data: { ...member, dashboard_ids: ['my-account'] },
    query: '?view=outreach', sources: ['minden_la_2026'], rpc: {
      outreach_registration_workspace: { data: [{ id: mission }, { id: minden }] },
      outreach_registration_config: { error: { code: '42501' } },
    } });
  assert.deepEqual(hrefs(b.el('cities')), ['/minden/#mindenDecisionFormCard']);
  assert.equal(b.el('member-dock').querySelector('a[href^="/staff-outreach-"]'), null);
});

test('personal teams stay visible independently of access to team schedules', async t => {
  const data = { ...member, dashboard_ids: ['serve-teams'], serving_teams: ['Hospitality'] };
  for (const id of [organization, 'other']) {
    const b = await open(t, { data, query: '?view=serve-teams',
      rpc: { team_serving_workspace: { data: { teams: [{ organization_id: id, team_key: 'youth' }] } } } });
    assert.match(b.content.textContent, /Hospitality/);
    assert.equal(hrefs(b.el('member-drawer')).includes('/staff-team-serving.html?org=' + organization), id === organization);
  }
  const personal = await open(t, { data, rpc: { serve_member_context: { data: [{ id: organization }] } } });
  assert.deepEqual(hrefs(personal.content), ['/my-serving.html?org=' + organization]);
});

test('the personal schedule keeps the viewer’s own shifts when My Serving is installed', async t => {
  const mine = { ...viewer, serving: [{ ...shift, id: 'mine', area_name: 'Media', role: 'Camera' }] };
  const b = await open(t, { data: family, rpc: {
    family_hub: { data: [{ ...household, members: [mine, adult] }] },
    serve_member_context: { data: [{ id: organization }] }
  } });
  assert.match(b.el('my-schedule').textContent, /Media · Camera/);
  assert.doesNotMatch(b.content.textContent, /Welcome|Host|Family calendar/);
  assert.deepEqual(hrefs(b.el('my-schedule')), ['/my-serving.html?org=' + organization]);
});

test('denied Home reads do not trigger staff discovery or expose a menu', async t => {
  const b = await open(t, { error: { code: '42501' }, query: '?view=kids',
    rpc: { classroom_checkin_context: { data: [{ id: organization, role: 'admin' }] } } });
  assert.deepEqual(b.calls.rpc.map(([name]) => name), ['tenant_account_home_access']);
  assert.equal(b.el('account-view-switcher').hidden, true);
  assert.equal(b.el('account-dashboard').hidden, true);
  assert.equal(b.el('account-sign-out').hidden, false);
  assert.match(b.el('account-home-status').textContent, /does not have any dashboard access/);
});

test('leaving the page or changing accounts retires pending dashboard, schedule and city reads', async t => {
  for (const method of ['tenant_account_home_access', 'team_serving_workspace', 'book']) {
    const pending = Promise.withResolvers();
    const b = await open(t, method === 'book' ? { sources: ['minden_la_2026'], book: pending.promise,
      rpc: { outreach_registration_config: { data: { slug: 'minden-2026' } } } } : { rpc: { [method]: pending.promise } });
    if (method === 'book') {
      assert.equal(b.calls.book.length, 1);
      b.setSession({ user: { id: 'someone-else' } });
      pending.resolve(true);
    } else {
      assert.ok(b.calls.rpc.some(([name]) => method === name));
      b.window.dispatchEvent(new b.window.PageTransitionEvent('pagehide'));
      pending.resolve({ data: method === 'tenant_account_home_access' ? member : { teams: [{ organization_id: organization, team_key: 'youth' }] } });
    }
    await wait();
    assert.deepEqual(b.views(), [], method);
    assert.equal(b.el('account-dashboard').hidden, true);
    assert.equal(b.content.textContent, '');
  }
});

test('a failed local sign-out keeps account details and navigation closed', async t => {
  const b = await open(t);
  b.el('account-sign-out').click();
  assert.equal(b.content.textContent, '');
  assert.deepEqual(b.views(), []);
  await wait();
  assert.deepEqual(b.calls.signOut, ['local']);
  assert.equal(b.el('account-sign-out').disabled, false);
  assert.match(b.el('account-home-status').textContent, /try again/i);
});

test('switching accounts clears private details before checking the new session', async t => {
  let response = { data: { ...member, finance: { personal: true } } };
  const b = await open(t, { rpc: { tenant_account_home_access: () => response } });
  assert.ok(hrefs(b.content).includes('/giving-dashboard.html'));
  const next = { user: { ...user, id: 'next', email: 'next@example.test' }, access_token: 'next-token' };
  response = { error: { code: '42501' } };
  b.setSession(next);
  b.authChanged('SIGNED_IN', next);
  assert.deepEqual(b.views(), []);
  assert.equal(b.content.textContent, '');
  await new Promise(resolve => b.window.setTimeout(resolve, 0));
  await wait();
  assert.deepEqual(b.calls.verify, [session.access_token, next.access_token]);
  assert.equal(b.el('account-dashboard').hidden, true);
  assert.equal(b.document.querySelector('[data-finance], #member-dock, #member-drawer'), null);
});

test('Profile edits only changed fields on the linked contact, keeping the sign-in identity', async t => {
  const original = { id: 'reviewed-person', first_name: 'Lee', last_name: 'Example', version: 'A',
    email: 'contact@example.test', phone: '+1 (850) 555-0101', birthday: '1988-05-12', notes: 'Private care notes' };
  const b = await open(t, { query: '#profile', rpc: {
    my_contact_record: { data: original },
    my_contact_save: ({ p_changes }) => ({ data: { ...original, ...p_changes, version: 'B' } })
  } });
  const button = b.el('profile').querySelector('.my-contact-open');
  button.click();
  await wait();
  const dialog = b.document.querySelector('dialog.my-contact');
  assert.ok(dialog.open);
  assert.equal(dialog.querySelector('[name=email]').value, original.email);
  assert.equal(dialog.querySelector('[name=birthday]').value, original.birthday);
  assert.equal(dialog.querySelector('[name=notes],[name=tag_ids],[name=id],[name=user_id]'), null);
  assert.doesNotMatch(dialog.textContent, /Private care notes/);
  dialog.querySelector('[name=email]').value = 'contact.updated@example.test';
  dialog.querySelector('[name=phone]').value = '';
  dialog.querySelector('[type=submit]').click();
  await wait();
  assert.deepEqual(b.calls.rpc.filter(([name]) => name.startsWith('my_contact_')), [
    ['my_contact_record', { p_slug: 'fixture-church' }],
    ['my_contact_save', { p_slug: 'fixture-church', p_changes: { email: 'contact.updated@example.test', phone: '' }, p_version: 'A' }]
  ]);
  assert.match(dialog.textContent, /information was saved/);
  assert.match(b.el('profile').textContent, /home@example.test/);
  dialog.querySelector('[name=city]').value = 'Austin';
  dialog.querySelector('[type=submit]').click();
  await wait();
  assert.equal(b.calls.rpc.at(-1)[1].p_version, 'B');
});

test('linked guests and partners can open contact editing without a church dashboard or member actions', async t => {
  for (const account of [{ error: { code: '42501' } }, { error: { code: 'PGRST202' } }, {
    data: { organization_id: organization, dashboard_ids: ['connect-follow-up'], features: { sowgo_partner: true } }
  }]) {
    const b = await open(t, { ...account, rpc: { my_contact_record: { error: { code: '42501' } } } });
    assert.equal(b.document.querySelector('a[href="/member-intake.html"]'), null);
    b.el('account-contact').querySelector('button').click();
    await wait();
    assert.match(b.document.querySelector('dialog.my-contact').textContent, /check the link/);
    assert.equal(b.document.querySelector('.my-contact input'), null);
  }
});

test('a stale contact must reload before saving and a changed session cannot receive the response', async t => {
  const pending = Promise.withResolvers();
  let reads = 0;
  const b = await open(t, { rpc: {
    my_contact_record: () => reads++ ? pending.promise :
      { data: { id: 'linked', first_name: 'Jo', last_name: 'Sample', version: 'V1' } },
    my_contact_save: { error: { code: '40001' } }
  } });
  b.document.querySelector('.my-contact-open').click();
  await wait();
  const dialog = b.document.querySelector('dialog.my-contact');
  dialog.querySelector('[name=state]').value = 'TX';
  dialog.querySelector('[type=submit]').click();
  await wait();
  assert.ok(dialog.querySelector('[type=submit]').hidden);
  assert.match(dialog.textContent, /changed elsewhere/);
  dialog.querySelector('button[type=button]').click();
  await wait();
  b.setSession({ user: { id: 'different-user' } });
  pending.resolve({ data: { id: 'linked', first_name: 'Old user', version: 'V2' } });
  await wait();
  assert.equal(dialog.open, false);
  assert.equal(dialog.querySelector('[name=first_name]').value, 'Jo');
});
