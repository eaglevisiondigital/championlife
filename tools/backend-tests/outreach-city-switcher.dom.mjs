import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import vm from 'node:vm';
import { JSDOM } from 'jsdom';
import { uiFixture } from './fixtures/outreach-team-travel-ui.mjs';

const read = path => readFileSync(new URL('../../' + path, import.meta.url), 'utf8');
const script = read('assets/js/outreach-city-switcher.js');
const huntsville = '031beee0-42a4-4000-8000-000000000001';
const minden = '031beee0-42a4-4000-8000-000000000002';
const camp = (id, city, modules) => ({ id, city, name: `${city} campaign`, modules });
const cities = [camp(huntsville, 'Huntsville', ['registration', 'team']), camp(minden, 'Minden', ['registration'])];
const defaultRoute = `/staff-outreach-team-travel.html?campaign=${huntsville}`;
const tick = () => new Promise(resolve => setTimeout(resolve, 0));

function open(t, { route = defaultRoute, rpc = async () => ({ data: { can_switch: true, campaigns: cities } }), workspaceRpc } = {}) {
  const dom = new JSDOM(read(route.split('?')[0].slice(1)), { url: `https://outreach.test${route}`, runScripts: 'outside-only' });
  t.after(() => dom.window.close());
  const { window } = dom;
  const { document, location } = window;
  const navigations = [];
  let onAuthChange;
  window.ChampionLifeAuth = {
    getUser: async () => ({ id: 'synthetic-user' }),
    client: {
      auth: { onAuthStateChange: callback => { onAuthChange = callback; } },
      rpc: (name, args) => {
        if (name !== 'outreach_city_scope') return workspaceRpc(name, args);
        assert.equal(Object.keys(args).length, 0);
        return rpc();
      }
    }
  };
  vm.runInNewContext(script, {
    window, document, setTimeout, URL, URLSearchParams, Option: window.Option,
    location: {
      pathname: location.pathname, get search() { return location.search; }, get href() { return location.href; },
      origin: location.origin, assign: target => navigations.push(target)
    }
  });
  return { window, document, navigations, signOut: () => onAuthChange('SIGNED_OUT', null) };
}

test('switching sections preserves city scope and clears the previous workspace', async t => {
  const { window, document, navigations } = open(t);
  await tick();
  const picker = document.querySelector('.staff-outreach-city select');
  assert.equal(picker.value, huntsville);
  assert.deepEqual([...picker.options].map(option => option.textContent), ['Choose a city', 'Huntsville', 'Minden']);
  window.dispatchEvent(new window.CustomEvent('outreach-campaign-resolved', { detail: minden }));
  assert.equal(new URL(window.location.href).searchParams.get('campaign'), huntsville);
  const registration = document.querySelector('.campaign-sidebar nav a[href^="/staff-outreach-registration"]');
  assert.equal(registration.href, `https://outreach.test/staff-outreach-registration.html?campaign=${huntsville}`);

  // The Minden fixture can use Registration but lacks the originating Team module.
  picker.value = minden;
  picker.dispatchEvent(new window.Event('change'));
  assert.deepEqual(navigations, [`/staff-outreach-registration.html?campaign=${minden}`]);
  assert.equal(document.querySelector('#staff-main').childElementCount, 0);
  assert.equal(document.querySelector('.staff-outreach-city select'), null);
});

test('a bare Team & Travel URL records the automatically selected campaign', async t => {
  const fixture = uiFixture();
  const { window, document } = open(t, {
    route: '/staff-outreach-team-travel.html',
    rpc: async () => ({ data: { can_switch: true, campaigns: [...cities, camp(fixture.ids.campaign, 'Team default', ['registration', 'team'])] } }),
    workspaceRpc: fixture.rpc
  });
  window.eval(read('assets/js/outreach-team-travel.js'));
  await tick();
  assert.equal(document.querySelector('#outreach-team-travel h1').textContent, 'Synthetic Minden outreach');
  assert.equal(new URL(window.location.href).searchParams.get('campaign'), fixture.ids.campaign);
  assert.equal(document.querySelector('.staff-outreach-city select').value, fixture.ids.campaign);
  assert.equal(document.querySelector('.campaign-sidebar nav a[href^="/staff-outreach-registration"]').href,
    `https://outreach.test/staff-outreach-registration.html?campaign=${fixture.ids.campaign}`);
});

test('a bare Volunteer Applications URL uses its single authorized default in the city selector', async t => {
  const volunteerCampaign = camp(minden, 'Minden', ['registration', 'volunteers']);
  const { window, document } = open(t, {
    route: '/staff-outreach-volunteers.html',
    rpc: async () => ({ data: { can_switch: true, campaigns: [cities[0], volunteerCampaign] } })
  });
  window.AbortSignal = AbortSignal;
  window.CHAMPION_LIFE_SUPABASE = { url: 'https://supabase.test', publishableKey: 'synthetic' };
  window.ChampionLifeAuth.getSession = async () => ({ user: { id: 'synthetic-user' }, access_token: 'synthetic' });
  window.fetch = async (_url, options) => {
    const { p_action, p_data } = JSON.parse(options.body);
    if (p_action === 'campaigns') return Response.json([volunteerCampaign]);
    assert.equal(p_action, 'list');
    assert.equal(p_data.campaign_id, minden);
    return Response.json({ name: 'Synthetic Minden volunteers', received: 0, applications: [] });
  };
  window.eval(read('assets/js/staff-outreach-volunteers.js'));
  await tick();
  assert.equal(document.querySelector('#staff-volunteers h2').textContent, 'Synthetic Minden volunteers');
  assert.equal(new URL(window.location.href).searchParams.get('campaign'), minden);
  assert.equal(document.querySelector('.staff-outreach-city select').value, minden);
  assert.equal(document.querySelector('[data-volunteer-campaign-picker]'), null);
});

test('a locked city displays as text and excludes selector options', async t => {
  const { document } = open(t, {
    route: `/staff-outreach-registration.html?campaign=${minden}`,
    rpc: async () => ({ data: { can_switch: false, campaigns: [cities[1]] } })
  });
  await tick();
  const city = document.querySelector('.staff-outreach-city');
  assert.equal(city.textContent, 'Outreach city: Minden');
  assert.equal(city.querySelector('select'), null);
});

test('a pending scope response cannot restore cities after signout', async t => {
  let respond;
  const { document, signOut } = open(t, { rpc: () => new Promise(resolve => { respond = resolve; }) });
  await tick();
  signOut();
  respond({ data: { can_switch: true, campaigns: cities } });
  await tick();
  const city = document.querySelector('.staff-outreach-city');
  assert.equal(city.hidden, true);
  assert.equal(city.textContent, '');
});
