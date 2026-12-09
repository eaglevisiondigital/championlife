import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { JSDOM } from 'jsdom';

const read = path => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8');
const wait = () => new Promise(resolve => setImmediate(resolve));
const org = '0922ef4d-aaad-45cf-821f-d109264e05e9';
const user = { id: 'fixture-user' };

async function open(t, { currentUser = user, rpc = async () => ({ data: { teams: [] } }) } = {}) {
  const browser = new JSDOM(read('staff-team-serving.html'), {
    url: `https://tenant.example.test/staff-team-serving.html?org=${org}`,
    runScripts: 'outside-only',
  });
  t.after(() => browser.window.close());
  const { window } = browser;
  window.ChampionLifeAuth = {
    getUser: async () => currentUser,
    client: { auth: { onAuthStateChange: () => {} }, rpc },
  };
  window.eval(read('assets/js/outreach-staff-common.js'));
  window.eval(read('assets/js/staff-team-serving.js'));
  await wait();
  return { window, root: window.document.getElementById('team-serving-workspace') };
}

test('the workspace sign-in preserves the same-origin route', async t => {
  const b = await open(t, { currentUser: null });
  const href = new URL(b.root.querySelector('a').href);
  assert.equal(href.pathname, '/account/champion-life/sign-in');
  assert.equal(href.searchParams.get('next'), `/staff-team-serving.html?org=${org}`);
});

test('a revoked roster request clears names and controls already on screen', async t => {
  const b = await open(t, {
    rpc: async (_method, args) => {
      if (args.p_action === 'context') return { data: { teams: [{
        organization_id: org, organization_name: 'Fixture Church', team_key: 'youth',
        team_name: 'Champion Youth', can_manage: true,
      }] } };
      if (args.p_action === 'list') return { data: { items: [{
        id: 'fixture-entry', revision: 1, person_name: 'Fixture Volunteer', role: 'Serving',
        starts_at: '2027-01-03T16:00:00Z',
      }], more: false } };
      assert.equal(args.p_action, 'roster');
      return { error: { code: '42501' } };
    },
  });
  assert.match(b.root.textContent, /Fixture Volunteer/);
  const details = b.root.querySelector('details');
  details.open = true;
  details.dispatchEvent(new b.window.Event('toggle'));
  await wait();
  assert.equal(b.root.textContent, 'Your account has no team schedule access.');
});
