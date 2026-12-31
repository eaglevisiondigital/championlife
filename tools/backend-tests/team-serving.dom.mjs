import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { JSDOM } from 'jsdom';

const read = path => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8');
const wait = () => new Promise(resolve => setImmediate(resolve));
const org = '0922ef4d-aaad-45cf-821f-d109264e05e9';
const user = { id: 'fixture-user' };

async function open(t, { query = 'org=' + org, currentUser = user, rpc = async () => ({ data: { teams: [] } }) } = {}) {
  const browser = new JSDOM(read('staff-team-serving.html'), {
    url: 'https://tenant.example.test/staff-team-serving.html?' + query,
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
  assert.equal(b.root.textContent, 'Your account has no team schedule access. Ask your team leader to check your access.');
});

const youth = {
  organization_id: org, organization_name: 'Fixture Church',
  team_key: 'youth', team_name: 'Champion Youth', can_manage: false,
};

test('Youth links select only the granted team in the specified organization', async t => {
  const query = 'org=' + org + '&team=youth';
  const login = await open(t, { currentUser: null, query });
  assert.equal(new URL(login.root.querySelector('a').href).searchParams.get('next'), '/staff-team-serving.html?' + query);
  const others = [
    { ...youth, team_key: 'worship', team_name: 'Worship' },
    { ...youth, organization_id: 'elsewhere', organization_name: 'Elsewhere' }
  ];
  for (const [search, teams, allowed] of [
    [query, [...others, youth], true], [query, others, false], ['team=youth', [youth], false]
  ]) {
    const calls = [];
    const b = await open(t, { query: search, rpc: async (_method, args) => {
      if (args.p_action === 'context') return { data: { teams } };
      calls.push([args.p_action, args.p_org, args.p_team]);
      return { data: { items: [], more: false } };
    } });
    assert.deepEqual(calls, allowed ? [['list', org, 'youth']] : []);
    assert.equal(b.root.querySelectorAll('option').length, allowed ? 1 : 0);
    assert.doesNotMatch(b.root.textContent, /Elsewhere|Worship|Edit assignment|Add an assignment/);
    assert.match(b.root.textContent, allowed ? /Champion Youth/ : /no team schedule access/);
  }
});

async function serveTeams(t, rpc, query = 'org=' + org) {
  const browser = new JSDOM(read('serve-teams.html'), {
    url: 'https://tenant.example.test/serve-teams.html?' + query, runScripts: 'outside-only'
  });
  const { window } = browser;
  t.after(() => window.close());
  const { document } = window;
  const calls = [];
  window.ChampionLifeAuth = {
    getUser: async () => ({ ...user, email: 'staff@example.invalid' }),
    client: {
      auth: { onAuthStateChange() {} },
      rpc: async (name, args) => {
        calls.push([name, args?.p_action, args?.p_org, args?.p_team]);
        return rpc(name, args);
      }
    }
  };
  for (const script of document.querySelectorAll('script[src]')) {
    const path = script.getAttribute('src');
    if (['staff-session', 'outreach-staff-common', 'staff-team-serving', 'serve-teams'].some(file => path === 'assets/js/' + file + '.js')) {
      window.eval(read(path));
    }
  }
  await wait();
  return { document, calls, root: document.querySelector('#serve-workspace') };
}

test('Serve Teams opens scoped schedules when the full calendar RPC is not installed', async t => {
  const { document, root, calls } = await serveTeams(t, (name, args) => {
    if (name === 'serve_teams_context') return { status: 404, error: { code: 'PGRST202' } };
    if (args.p_action === 'context') return { data: { teams: [
      { ...youth, organization_id: 'other', organization_name: 'Other church', can_manage: true }, youth
    ] } };
    return { data: { items: [{ person_name: 'Avery Example', role: 'Host', starts_at: '2027-01-03T16:00:00Z' }] } };
  });
  assert.deepEqual(calls, [
    ['serve_teams_context', undefined, undefined, undefined],
    ['team_serving_workspace', 'context', null, null],
    ['team_serving_workspace', 'list', org, 'youth']
  ]);
  assert.ok(document.querySelector('.staff-portal .campaign-sidebar nav'));
  assert.equal(document.querySelector('#staff-session-email').textContent, 'staff@example.invalid');
  assert.equal(document.querySelector('#serve-status').textContent, '');
  assert.match(root.textContent, /Avery Example · Host/);
  assert.doesNotMatch(root.textContent, /Other church|2027-01-03T|Edit assignment|Add an assignment/);
  assert.equal(root.querySelectorAll('option').length, 1);
});

test('a team schedule link skips calendar discovery and never substitutes a different organization', async t => {
  const { root, calls } = await serveTeams(t, () => ({
    data: { teams: [{ ...youth, organization_id: 'other' }] }
  }), 'org=' + org + '&schedule=team');
  assert.deepEqual(calls, [['team_serving_workspace', 'context', null, null]]);
  assert.match(root.textContent, /no team schedule access/);
  assert.equal(root.querySelector('select, button'), null);
});

test('Serve Teams does not switch services on permission denial', async t => {
  const { document, root, calls } = await serveTeams(t, () => ({ status: 403, error: { code: '42501' } }));
  assert.deepEqual(calls.map(([name]) => name), ['serve_teams_context']);
  assert.match(document.querySelector('#serve-status').textContent, /unavailable for this account/);
  assert.equal(root.childElementCount, 0);
});

test('Serve Teams retries the same team, date and page without showing the server error', async t => {
  const requests = [];
  const { root } = await serveTeams(t, (_name, args) => {
    if (args.p_action === 'context') return { data: { teams: [youth] } };
    requests.push(JSON.stringify(args));
    if (requests.length === 2) return { error: { code: 'P0001', message: 'private.schedule_list failed' } };
    return { data: { items: [], more: !args.p_payload.offset } };
  }, 'schedule=team');
  root.querySelector('button').click();
  await wait();
  assert.equal(root.querySelector('[role=status]').textContent, 'We could not load the schedule for Champion Youth.');
  assert.doesNotMatch(root.textContent, /private|P0001/);
  const retry = root.querySelector('button');
  assert.equal(retry.textContent, 'Try again');
  retry.click();
  await wait();
  assert.equal(JSON.parse(requests[1]).p_payload.offset, 100);
  assert.equal(requests[2], requests[1]);
  assert.match(root.textContent, /Previous page/);
  assert.doesNotMatch(root.textContent, /Try again/);
});

test('calendar saves use staff instructions even for recognized database errors', async t => {
  let code;
  const { document, root } = await serveTeams(t, (name, args) => {
    if (name === 'serve_teams_context') return { data: [{ id: org, name: 'Fixture Church' }] };
    if (args.p_action === 'snapshot') return { data: {
      config: { label: 'Serve Teams', time_zone: 'UTC' }, can_admin: true,
      teams: [], plans: [], people: [], service_types: []
    } };
    assert.equal(args.p_action, 'save_service_type');
    return { error: { code, message: 'Database detail: private.serve_service_types_name_idx' } };
  });
  const status = document.querySelector('#serve-status');
  const setup = [...document.querySelectorAll('#serve-sections button')].find(b => b.textContent === 'Service setup');
  setup.click();
  const input = root.querySelector('input[name=name]');
  input.value = 'Sunday morning';
  const submit = input.form.querySelector('[type=submit]');
  for (const [error, nextStep] of [
    ['23505', /Choose a different name/], ['42501', /Ask your team leader/],
    ['22023', /Check the information/], ['23514', /Check the details/], ['XX000', /Try again/]
  ]) {
    code = error;
    submit.click();
    await wait();
    assert.match(status.textContent, nextStep);
    assert.doesNotMatch(document.body.textContent, /Database detail|private\./);
    assert.equal(input.value, 'Sunday morning');
    assert.equal(submit.disabled, false);
  }
});

for (const [role, response, expected] of [
  ['admin', { data: { can_admin: true, person_id: 'linked' } }, ['serve-teams', 'my-serving']],
  ['leader', { data: { teams: [{ can_schedule: true }], person_id: 'linked' } }, ['serve-teams', 'my-serving']],
  ['member', { data: { teams: [{ can_schedule: false }], person_id: 'linked' } }, ['my-serving']],
  ['scoped only', { error: { code: 'PGRST202' } }, []],
  ['revoked', { error: { code: '42501' } }, []],
]) {
  test('scoped schedule keeps planning links within the selected organization for ' + role, async t => {
    const { root, calls } = await serveTeams(t, (name, args) => {
      if (name === 'serve_teams') return response;
      if (args.p_action === 'context') return { data: { teams: [youth] } };
      return { data: { items: [] } };
    }, 'schedule=team');
    const links = root.querySelector('#service-planning');
    assert.equal(calls.length, 2);
    links.open = true;
    links.dispatchEvent(new links.ownerDocument.defaultView.Event('toggle'));
    await wait();
    assert.deepEqual(calls[2], ['serve_teams', 'snapshot', org, undefined]);
    assert.deepEqual([...links.querySelectorAll('a')].map(a => a.getAttribute('href')),
      expected.map(path => '/' + path + '.html?org=' + org));
    assert.match(root.textContent, /Champion Youth assignments/);
  });
}
