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

const adminKeys = ['staff.manage', 'people.read', 'tags.read', 'tags.manage', 'portal.manage'];

async function open(t, { user = { id: 'manager' }, roster = rows, hash = '#guest-team-access',
  keys = adminKeys, scoped, preview = false, guestContext = { data: [] }, dashboard } = {}) {
  const dom = new JSDOM(read('staff-guests.html'), {
    url: 'https://church.example/staff-guests.html?person=untrusted' + hash, runScripts: 'outside-only'
  });
  t.after(() => dom.window.close());
  const { window } = dom;
  const state = { calls: [], writes: [], roster, user, keys, confirmations: [] };
  window.HTMLElement.prototype.scrollIntoView = function () { state.scrolled = this.id; };
  window.CHAMPION_LIFE_SUPABASE = { tenantPreview: preview };
  window.confirm = text => { state.confirmations.push(text); return state.confirmRemoval === true; };
  window.ChampionLifeAuth = {
    getUser: async () => state.user,
    client: {
      auth: { onAuthStateChange: callback => { state.authChange = callback; } },
      rpc: async name => {
        state.calls.push(name);
        if (name === 'guest_team_context') return guestContext;
        if (name === 'guest_flow_dashboard') return dashboard;
        if (name === 'staff_workspace_context') return { data: {
          organizations: [{ id: 'church', slug: 'champion-life' }],
          grants: state.keys.map(permission => ({
            organization_id: 'church', permission, department_ids: scoped === permission ? ['team'] : null
          }))
        }};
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
          async single() {
            if (state.result) return state.result;
            const active = op.update?.active ?? true;
            state.roster = state.roster.map(row => row.person_id === (op.insert || op.filters).person_id
              ? { ...row, active, assignment_id: row.assignment_id || 'created' } : row);
            return { data: { active } };
          }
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
  assert.deepEqual(page.calls, ['staff_workspace_context', 'guest_team_access_roster']);
  assert.deepEqual(page.writes, []);
  assert.deepEqual(page.buttons().map(b => b.textContent), [
    'Assign Guest Team Access to New', 'Assign Guest Team Access to Returning', 'Remove Guest Team Access from Existing'
  ]);
  const [add] = page.buttons();
  add.click();
  add.click();
  await tick();
  assert.match(page.app.textContent, /assigned to New/);
  page.buttons()[1].click();
  await tick();
  assert.deepEqual(page.writes, [
    { table: 'organization_person_tags', columns: 'active', filters: {},
      insert: { organization_id: 'church', person_id: 'id-New', tag_id: 'access' } },
    { table: 'organization_person_tags', columns: 'active', update: { active: true },
      filters: { id: 'old', organization_id: 'church', person_id: 'id-Returning', tag_id: 'access', active: false } }
  ]);
  assert.ok(page.buttons().every(button => button.textContent.startsWith('Remove ')));
  assert.deepEqual(page.confirmations, []);
});

test('removal needs confirmation and deactivates just the reviewed assignment before a fresh read', async t => {
  const page = await open(t);
  const remove = page.buttons()[2];
  remove.click();
  await tick();
  assert.match(page.confirmations[0], /Remove Guest Team Access from Existing/);
  assert.deepEqual(page.writes, []);
  page.confirmRemoval = true;
  remove.click();
  remove.click();
  await tick();
  assert.deepEqual(page.writes, [
    { table: 'organization_person_tags', columns: 'active', update: { active: false },
      filters: { id: 'current', organization_id: 'church', person_id: 'id-Existing', tag_id: 'access', active: true } }
  ]);
  assert.equal(page.calls.filter(name => name === 'guest_team_access_roster').length, 3);
  assert.match(page.app.textContent, /removed from Existing/);
  assert.equal(page.buttons()[2].textContent, 'Assign Guest Team Access to Existing');
  page.buttons()[2].click();
  await tick();
  assert.equal(page.writes[1].filters.id, 'current');
  assert.deepEqual(page.writes[1].update, { active: true });
  assert.match(page.app.textContent, /assigned to Existing/);
});

test('a stale removal or lost administrator grant cannot change an assignment', async t => {
  for (const mode of ['assignment', 'state', 'admin', 'account']) {
    const page = await open(t);
    page.confirmRemoval = true;
    if (mode === 'assignment') page.roster = [{ ...rows[2], assignment_id: 'different' }];
    if (mode === 'state') page.roster = [{ ...rows[2], active: false }];
    if (mode === 'admin') page.keys = adminKeys.filter(key => key !== 'staff.manage');
    if (mode === 'account') page.user = { id: 'other' };
    page.buttons()[2].click();
    await tick();
    assert.deepEqual(page.writes, []);
    assert.doesNotMatch(page.app.textContent, /removed from Existing/);
  }
});

test('an unchanged roster after an apparent removal is not reported as success', async t => {
  const page = await open(t);
  page.confirmRemoval = true;
  page.result = { data: { active: false } };
  page.buttons()[2].click();
  await tick();
  assert.doesNotMatch(page.app.textContent, /removed from Existing/);
  assert.match(page.app.textContent, /Could not confirm/);
  assert.ok(page.buttons().every(button => button.disabled));
});

const guestContext = { data: [{ id: 'church', slug: 'champion-life', name: 'Champion Life' }] };
const guestBoard = {
  guests: [{ person_id: 'guest', first_name: 'DTTEST', last_name: 'Guest', visit_classification: 'first' }],
  decisions: [], prayers: [],
  notifications: [{ title: 'A guest needs follow-up', href: '/staff-guests.html#follow-up' }],
  followups: [{
    task_id: 't1', person_id: 'guest', name: 'DTTEST Guest', source: 'Connection Card',
    submitted_at: '2026-12-20T13:42:41Z', message: '<b>Test prayer</b>', task_status: 'open', assigned_to: 'Team Member'
  }]
};

test('tagged managers see the guest list, tasks and a link to manage access', async t => {
  const page = await open(t, { hash: '#follow-up', guestContext, dashboard: { data: guestBoard } });
  assert.match(page.app.querySelector('#first-time').textContent, /DTTEST Guest/);
  const task = page.app.querySelector('#follow-up #task-t1');
  assert.equal(page.scrolled, 'follow-up');
  assert.equal(task.querySelector('h3').textContent, 'DTTEST Guest');
  assert.match(task.textContent, /Connection Card/);
  assert.equal(task.querySelector('time').dateTime, guestBoard.followups[0].submitted_at);
  assert.match(task.querySelector('time').textContent, /Dec 20, 2026.*7:42.*AM CST/);
  assert.equal(task.querySelector('.guest-workspace-message').textContent, '<b>Test prayer</b>');
  assert.equal(task.querySelector('b'), null);
  assert.match(task.textContent, /Status · open/);
  assert.match(task.textContent, /Assigned to Team Member/);
  assert.equal(task.querySelector('a').getAttribute('href'), 'staff-people.html?org=church&person=guest');
  assert.equal(page.app.querySelector('.guest-workspace-notifications a').getAttribute('href'), '?org=church#follow-up');
  assert.ok(page.app.querySelector('a[href="#guest-team-access"]'));
  assert.ok(!page.calls.includes('guest_team_access_roster'));
  page.authChange('SIGNED_OUT', null);
  assert.equal(page.app.textContent, '');
  assert.deepEqual(page.writes, []);
});

test('guest readers keep their roster with an empty or older task response and no management grant', async t => {
  for (const followups of [[], undefined]) {
    const page = await open(t, { hash: '', keys: [], guestContext, dashboard: { data: { ...guestBoard, followups } } });
    assert.match(page.app.querySelector('#first-time').textContent, /DTTEST Guest/);
    assert.match(page.app.querySelector('#follow-up').textContent, followups ? /No Connection Card tasks/ : /unavailable/);
    assert.equal(page.app.querySelector('a[href="#guest-team-access"]'), null);
    assert.ok(!page.calls.includes('guest_team_access_roster'));
  }
});

test('denied dashboard responses never display guests or prayer text', async t => {
  const page = await open(t, { hash: '#follow-up', guestContext, dashboard: {
    error: { code: '42501' }, status: 403, data: guestBoard
  } });
  assert.doesNotMatch(page.app.textContent, /DTTEST|Test prayer/);
  assert.match(page.app.textContent, /does not have guest-team access/);
});

test('untagged admin can open management from the bare guest page without guest data', async t => {
  const page = await open(t, { hash: '' });
  const link = page.app.querySelector('a');
  assert.equal(link.getAttribute('href'), '#guest-team-access');
  assert.doesNotMatch(page.app.textContent, /Returning/);
  const window = page.app.ownerDocument.defaultView;
  const opened = new Promise(resolve => window.addEventListener('hashchange', resolve, { once: true }));
  link.click();
  await opened;
  await tick();
  assert.equal(page.buttons().length, 3);
  assert.ok(!page.calls.includes('guest_flow_dashboard'));
  assert.deepEqual(page.writes, []);
});

test('forbidden guest reading still allows a separate admin check, expired session does not', async t => {
  const admin = await open(t, { hash: '', guestContext: { status: 403, error: { code: '42501' } } });
  assert.equal(admin.app.querySelector('a').getAttribute('href'), '#guest-team-access');
  assert.ok(!admin.calls.includes('guest_flow_dashboard'));
  const expired = await open(t, { hash: '', guestContext: { status: 401, error: { code: '42501' } } });
  assert.deepEqual(expired.calls, ['guest_team_context']);
  assert.match(expired.app.textContent, /Sign in/);
});

test('direct management denies missing or scoped admin grants, tenant preview and malformed rows', async t => {
  for (const options of [{ scoped: 'staff.manage' }, { preview: true },
    ...adminKeys.map(key => ({ keys: adminKeys.filter(value => value !== key) }))]) {
    const page = await open(t, options);
    assert.ok(!page.calls.includes('guest_team_access_roster'));
    assert.deepEqual(page.buttons(), []);
    assert.match(page.app.textContent, /unavailable/);
  }
  for (const roster of [[{ ...rows[0], active: true }], [rows[0], rows[0]], [{ ...rows[1], active: null }]]) {
    const page = await open(t, { roster });
    assert.deepEqual(page.buttons(), []);
    assert.match(page.app.textContent, /unavailable/);
  }
});

test('normal dashboard, signed-out and unauthorized visitors never see roster entries', async t => {
  const board = await open(t, { hash: '#first-time', keys: [] });
  assert.deepEqual(board.calls, ['guest_team_context', 'staff_workspace_context']);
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

const permissions = ['staff.manage', 'people.read', 'tags.read', 'tags.manage', 'portal.manage'];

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
