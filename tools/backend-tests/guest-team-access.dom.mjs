import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { setImmediate as tick } from 'node:timers/promises';
import test from 'node:test';
import { JSDOM } from 'jsdom';

const read = path => readFileSync(new URL('../../' + path, import.meta.url), 'utf8');
const makeRow = (name, assignmentId, active) => ({
  organization_id: 'church', person_id: 'id-' + name, display_name: name,
  tag_id: 'access', assignment_id: assignmentId, active
});
const rows = [makeRow('New', null, false), makeRow('Returning', 'old', false), makeRow('Existing', 'current', true)];

async function open(t, { user = { id: 'manager' }, roster = rows, hash = '#guest-team-access' } = {}) {
  const dom = new JSDOM(read('staff-guests.html'), {
    url: 'https://church.example/staff-guests.html?person=untrusted' + hash, runScripts: 'outside-only'
  });
  t.after(() => dom.window.close());
  const { window } = dom;
  const state = { calls: [], writes: [], roster, result: { data: { active: true } }, user };
  window.ChampionLifeAuth = {
    getUser: async () => state.user,
    client: {
      auth: { onAuthStateChange: callback => { state.authChange = callback; } },
      rpc: async name => {
        state.calls.push(name);
        return { data: name === 'guest_team_access_roster' ? state.roster : [] };
      },
      from: table => {
        const op = { table, filters: {} };
        state.writes.push(op);
        return {
          insert(values) { op.insert = { ...values }; return this; },
          update(values) { op.update = { ...values }; return this; },
          eq(key, value) { op.filters[key] = value; return this; },
          select(columns) { op.columns = columns; return this; },
          async single() { return state.result; }
        };
      }
    }
  };
  for (const file of ['outreach-staff-common.js', 'staff-guests.js']) window.eval(read('assets/js/' + file));
  await tick();
  state.app = window.document.querySelector('#staff-guests');
  state.buttons = () => [...state.app.querySelectorAll('button')];
  return state;
}

test('one explicit click per missing or inactive assignment, never accepts URL targets', async t => {
  const page = await open(t);
  assert.deepEqual(page.calls, ['guest_team_access_roster']);
  assert.deepEqual(page.writes, []);
  assert.deepEqual(page.buttons().map(b => b.textContent), [
    'Assign Guest Team Access to New', 'Assign Guest Team Access to Returning'
  ]);
  const [add, restore] = page.buttons();
  add.click();
  add.click();
  await tick();
  assert.match(page.app.textContent, /assigned to New/);
  restore.click();
  await tick();
  assert.deepEqual(page.writes, [
    { table: 'organization_person_tags', columns: 'active', filters: {},
      insert: { organization_id: 'church', person_id: 'id-New', tag_id: 'access' } },
    { table: 'organization_person_tags', columns: 'active', update: { active: true },
      filters: { id: 'old', organization_id: 'church', person_id: 'id-Returning', tag_id: 'access', active: false } }
  ]);
  assert.deepEqual(page.buttons(), []);
});

test('normal dashboard, signed-out and unauthorized visitors never see roster entries', async t => {
  const board = await open(t, { hash: '#first-time' });
  assert.deepEqual(board.calls, ['guest_team_context']);
  const signedOut = await open(t, { user: null });
  assert.deepEqual(signedOut.calls, []);
  assert.equal(new URL(signedOut.app.querySelector('a').href).searchParams.get('next'),
    '/staff-guests.html?person=untrusted#guest-team-access');
  const denied = await open(t, { roster: [] });
  assert.match(denied.app.textContent, /unavailable/);
  for (const page of [board, signedOut, denied]) {
    assert.deepEqual(page.buttons(), []);
    assert.doesNotMatch(page.app.textContent, /Returning/);
  }
});

test('a changed mapping, revoked authority, or switched account prevents a stale click', async t => {
  for (const mode of ['changed', 'revoked', 'switched', 'signed-out']) {
    const page = await open(t);
    const button = page.buttons()[0];
    if (mode === 'changed') page.roster = [{ ...rows[0], tag_id: 'different' }];
    if (mode === 'revoked') page.roster = [];
    if (mode === 'switched') page.user = { id: 'other' };
    button.click();
    if (mode === 'signed-out') page.authChange('SIGNED_OUT', null);
    await tick();
    assert.deepEqual(page.writes, []);
    if (mode !== 'changed') assert.doesNotMatch(page.app.textContent, /Returning/);
  }
});

test('a guard rejection or unconfirmed write never displays success', async t => {
  for (const result of [{ error: { code: '42501' } }, { data: null }]) {
    const page = await open(t);
    page.result = result;
    page.buttons()[0].click();
    await tick();
    assert.doesNotMatch(page.app.textContent, /assigned to New/);
    if (result.error) assert.deepEqual(page.buttons(), []);
    else assert.match(page.app.textContent, /Could not confirm/);
  }
});

test('access route refuses an organization that does not match the roster', async t => {
  const state = await open(t, { hash: '&org=other#guest-team-access' });
  assert.match(state.app.textContent, /unavailable/);
  assert.doesNotMatch(state.app.textContent, /Returning/);
  assert.deepEqual(state.buttons(), []);
  assert.deepEqual(state.writes, []);
});

const permissions = ['people.read', 'tags.read', 'tags.manage', 'portal.manage'];

async function people(t, options = {}) {
  const dom = new JSDOM(read('staff-people.html'), {
    url: 'https://church.example/staff-people.html?org=church', runScripts: 'outside-only'
  });
  const { window } = dom;
  t.after(() => window.close());
  const state = { user: { id: 'manager' }, calls: [], roster: rows, keys: permissions, ...options };
  const organizations = [{ id: 'church', slug: 'champion-life' }, { id: 'other', slug: 'sowgo' }];
  const contacts = ['New', 'Existing', 'Outside'].map(name =>
    ({ first_name: name, last_name: 'Sample', id: 'id-' + name }));
  window.CHAMPION_LIFE_SUPABASE = { tenantPreview: state.preview };
  window.ChampionLifeAuth = {
    getUser: async () => state.user,
    getSession: async () => ({ user: state.user }),
    client: {
      auth: { onAuthStateChange: callback => { state.authChange = callback; } },
      rpc: async (name, args) => {
        state.calls.push(name);
        if (name === 'staff_workspace_context') return { data: {
          organizations, grants: organizations.flatMap(org => state.keys.map(permission => ({
            organization_id: org.id, permission, department_ids: permission === state.scoped ? ['dept'] : null
          })))
        }};
        if (name === 'people_workspace') return { data: args.p_action === 'list' ? contacts :
          { person: contacts.find(p => p.id === args.p_payload.person_id) } };
        if (name === 'guest_team_access_roster') return { data: await state.roster, error: state.error };
        throw Error('Unexpected RPC ' + name);
      }
    }
  };
  for (const name of ['outreach-staff-common.js', 'outreach-people.js']) window.eval(read('assets/js/' + name));
  await tick();
  state.root = window.document.querySelector('#outreach-people');
  state.link = () => state.root.querySelector('a[href*="#guest-team-access"]');
  state.click = async (label, index = 0) => {
    [...state.root.querySelectorAll('button')].filter(button => button.textContent === label)[index].click();
    await tick();
  };
  state.switchOrg = async () => {
    const select = state.root.querySelector('select');
    select.value = 'other';
    select.dispatchEvent(new window.Event('change'));
    await tick();
  };
  return state;
}

test('People offers roster management separately from guest reading, with per-person status', async t => {
  const page = await people(t);
  assert.equal(page.link().getAttribute('href'), 'staff-guests.html?org=church#guest-team-access');
  assert.ok(!page.calls.includes('guest_team_context'));
  for (const [index, expected] of [[0, 'Not assigned'], [1, 'Assigned'], [2, null]]) {
    await page.click('Review Person & Follow-Up', index);
    assert.equal(page.link()?.parentElement.querySelector('p').textContent ?? null, expected);
    await page.click('Back to People');
  }
  page.keys = ['people.read'];
  await page.click('Search');
  assert.equal(page.link(), null);
});

test('missing or scoped grants, tenant preview, and other organizations never request the roster', async t => {
  for (const options of [{ preview: true }, { scoped: 'tags.manage' },
    ...permissions.map(key => ({ keys: permissions.filter(value => value !== key) }))]) {
    const page = await people(t, options);
    assert.equal(page.link(), null);
    assert.ok(!page.calls.includes('guest_team_access_roster'));
  }
  const page = await people(t);
  await page.switchOrg();
  assert.equal(page.link(), null);
  assert.equal(page.calls.filter(name => name === 'guest_team_access_roster').length, 1);
});

test('denied, malformed and wrong-organization responses preserve People without showing access', async t => {
  for (const options of [{ roster: [] }, { roster: null }, { error: { code: '42501' } },
    { roster: [{ ...rows[0], active: null }] }, { roster: [{ ...rows[0], organization_id: 'other' }] }]) {
    const page = await people(t, options);
    assert.equal(page.link(), null);
    assert.match(page.root.textContent, /Review Person/);
  }
});

test('late roster responses cannot restore a link after sign-out or a tenant switch', async t => {
  for (const signOut of [true, false]) {
    let release;
    const page = await people(t, { roster: new Promise(resolve => { release = resolve; }) });
    assert.ok(page.calls.includes('guest_team_access_roster'));
    assert.equal(page.link(), null);
    if (signOut) {
      page.user = null;
      page.authChange('SIGNED_OUT', null);
    } else await page.switchOrg();
    release(rows);
    await tick();
    assert.equal(page.link(), null);
  }
});
