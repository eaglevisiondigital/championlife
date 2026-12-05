import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import vm from 'node:vm';
import { JSDOM } from 'jsdom';

const read = path => readFileSync(new URL('../../' + path, import.meta.url), 'utf8');
const script = read('assets/js/outreach-city-switcher.js');
const huntsville = '031beee0-42a4-4000-8000-000000000001';
const minden = '031beee0-42a4-4000-8000-000000000002';
const camp = (id, city, modules) => ({ id, city, name: `${city} campaign`, modules });
const cities = [camp(huntsville, 'Huntsville', ['registration', 'team']), camp(minden, 'Minden', ['registration'])];
const defaultRoute = `/staff-outreach-team-travel.html?campaign=${huntsville}`;
const tick = () => new Promise(resolve => setTimeout(resolve, 0));

function open(t, { route = defaultRoute, rpc = async () => ({ data: { can_switch: true, campaigns: cities } }) } = {}) {
  const dom = new JSDOM(read(route.split('?')[0].slice(1)), { url: `https://outreach.test${route}` });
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
        assert.equal(name, 'outreach_city_scope');
        assert.equal(Object.keys(args).length, 0);
        return rpc();
      }
    }
  };
  vm.runInNewContext(script, {
    window, document, setTimeout, URL, URLSearchParams, Option: window.Option,
    location: { pathname: location.pathname, search: location.search, origin: location.origin, assign: target => navigations.push(target) }
  });
  return { window, document, navigations, signOut: () => onAuthChange('SIGNED_OUT', null) };
}

test('switching sections preserves city scope and clears the previous workspace', async t => {
  const { window, document, navigations } = open(t);
  await tick();
  const picker = document.querySelector('.staff-outreach-city select');
  assert.equal(picker.value, huntsville);
  assert.deepEqual([...picker.options].map(option => option.textContent), ['Choose a city', 'Huntsville', 'Minden']);
  const registration = document.querySelector('.campaign-sidebar nav a[href^="/staff-outreach-registration"]');
  assert.equal(registration.href, `https://outreach.test/staff-outreach-registration.html?campaign=${huntsville}`);

  // The Minden fixture can use Registration but lacks the originating Team module.
  picker.value = minden;
  picker.dispatchEvent(new window.Event('change'));
  assert.deepEqual(navigations, [`/staff-outreach-registration.html?campaign=${minden}`]);
  assert.equal(document.querySelector('#staff-main').childElementCount, 0);
  assert.equal(document.querySelector('.staff-outreach-city select'), null);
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
