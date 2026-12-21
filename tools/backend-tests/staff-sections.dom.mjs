import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { setImmediate as tick } from 'node:timers/promises';
import { JSDOM } from 'jsdom';

const read = file => readFileSync(new URL('../../' + file, import.meta.url), 'utf8');
const org = { id: 'church', slug: 'champion-life' };
const grant = permission => ({ organization_id: org.id, permission });
const home = '/account/champion-life/home';
const staffHome = '/staff-home.html';
const daily = '/staff-classroom-check-in.html';
const profile = () => ({ id: 'staff', user_metadata: { staff_start_champion_life: 'classroom' } });
const full = () => ({
  staff_workspace_context: {
    organizations: [org], grants: ['people.read', 'courses.manage', 'outreach.view', 'finance.read'].map(grant)
  },
  classroom_checkin_context: [org],
  outreach_registration_workspace: [{ id: 'event' }],
  outreach_volunteer_workspace: [{ id: 'event' }],
  team_serving_workspace: { teams: [{ organization_id: org.id, team_key: 'youth' }] },
});
const labels = ['Staff Home', 'People & Follow-Up', 'Classroom Check-In', 'Registration & Check-In',
  'Volunteer Applications', 'Dream Track', 'Serve Teams', 'Financial Outreach Review', 'Outreach Partner Review'];

function open(t, path = staffHome, responses = full()) {
  const url = new URL(path, 'https://preview.example.test');
  const dom = new JSDOM(read(url.pathname.slice(1)), { url, runScripts: 'outside-only' });
  const w = dom.window;
  const state = { user: profile(), calls: [], writes: [] };
  t.after(() => w.close());
  w.ChampionLifeAuth = {
    getUser: async () => state.user,
    getSession: async () => ({ user: state.user }),
    client: {
      auth: {
        onAuthStateChange: fn => { state.change = fn; },
        updateUser: async ({ data }) => {
          state.writes.push(JSON.parse(JSON.stringify(data)));
          return { data: { user: { ...state.user, user_metadata: data } } };
        }
      },
      async rpc(name, args) {
        state.calls.push([name, args]);
        return Object.hasOwn(responses, name) ? { data: await responses[name] } : { error: { code: '42501' } };
      }
    }
  };
  const run = name => w.eval(read('assets/js/' + name + '.js'));
  run('tenant-account-routing');
  run('staff-sections');
  const menu = () => Array.from(w.document.querySelectorAll('#staff-links a'), link => link.textContent);
  return { w, state, doc: w.document, sections: w.StaffSections, menu, run };
}

test('default sign-in uses the authorized preference and explicit bookmarks take priority', async t => {
  const { sections, state } = open(t);
  const bookmark = daily + '?organization=church&station=station#roster';
  assert.equal(await sections.landing(state.user, bookmark), bookmark);
  assert.equal(state.calls.length, 0);
  assert.equal(await sections.landing(state.user, home), daily);
  for (const value of ['home', 'https://untrusted.example', '/staff-people.html', undefined]) {
    state.user.user_metadata[sections.preference] = value;
    assert.equal(await sections.landing(state.user, home), staffHome);
  }
});

test('membership alone never becomes staff access and a session change cancels selection', async t => {
  const { sections, state } = open(t, staffHome, {});
  assert.equal(await sections.landing(state.user, home), home);
  await assert.rejects(() => sections.landing({ id: 'previous-user' }, home), /Account changed/);
});

test('revoked preferences, scoped grants and split-organization finance grants never authorize tiles', async t => {
  const { sections, state } = open(t, staffHome, {
    staff_workspace_context: {
      organizations: [org, { id: 'other' }], grants: [grant('people.read'), grant('outreach.view'),
        { ...grant('finance.read'), organization_id: 'other' }, { ...grant('courses.manage'), department_ids: ['dept'] }]
    }
  });
  assert.equal(await sections.landing(state.user, home), staffHome);
  assert.deepEqual(Array.from(await sections.available(), row => row.id), ['people']);
});

test('teachers without a station can still open their assigned resources', async t => {
  const { sections, state } = open(t, staffHome, {
    classroom_checkin_context: [], classroom_teacher_resources: [{ organization_id: org.id, id: 'class' }]
  });
  assert.equal(await sections.landing(state.user, home), daily);
});

test('classroom access distinguishes assignment-only and station organizations', async t => {
  const { sections } = open(t, staffHome, {
    classroom_checkin_context: [org],
    classroom_teacher_resources: [{ id: 'class', organization_id: org.id },
      { id: 'second', organization_id: 'other' }, { id: 'third', organization_id: 'other' }]
  });
  const [classroom] = await sections.available();
  assert.deepEqual(Array.from(classroom.organizationIds), [org.id, 'other']);
  assert.deepEqual(Array.from(classroom.teacherOnlyIds), ['other']);
});

test('an empty team schedule does not mask an authorized full calendar', async t => {
  const { sections } = open(t, staffHome, {
    staff_workspace_context: { organizations: [org], grants: [grant('staff.manage')] },
    team_serving_workspace: { teams: [] }, serve_teams_context: [org], serve_teams: { can_admin: true }
  });
  assert.deepEqual(Array.from(await sections.available(), row => row.href), ['/serve-teams.html']);
});

test('only administrators and scheduling leaders get a calendar tile from member discovery', async t => {
  const responses = {
    serve_teams_context: [{ id: 'other' }], serve_teams: { can_admin: false, teams: [{ can_schedule: true }] }
  };
  const { sections, state } = open(t, staffHome, responses);
  assert.deepEqual(Array.from(await sections.available(), row => row.id), ['serve']);
  assert.equal(state.calls.find(([name]) => name === 'serve_teams')[1].p_org, 'other');
  responses.staff_workspace_context = { organizations: [org], grants: [grant('staff.manage')] };
  responses.serve_teams.teams[0].can_schedule = false;
  assert.equal(await sections.landing(state.user, home), home);
});

test('access management and travel bookmarks keep a current marker without adding unauthorized links', async t => {
  const manager = open(t, '/staff-guests.html?org=church#guest-team-access', full());
  manager.run('staff-portal');
  await tick();
  assert.equal(manager.doc.querySelector('#staff-links [aria-current]').textContent, 'People & Follow-Up');
  assert.deepEqual(manager.menu(), labels);
  const travel = open(t, '/staff-outreach-team-travel.html?campaign=example', {});
  travel.run('staff-portal');
  await tick();
  assert.equal(travel.doc.querySelector('#staff-links [aria-current]').textContent, 'Team & Travel');
  assert.deepEqual(travel.menu(), ['Staff Home']);
});

test('the ordered menu and one current page are shared across published staff screens', async t => {
  const pages = JSON.parse(read('tools/site-build/public-files.json')).filter(path => /^(staff-.*|serve-teams)\.html$/.test(path));
  for (const path of [...pages, 'staff-outreach-partners.html?view=financial']) {
    const { menu, doc, run } = open(t, '/' + path, { ...full(), guest_team_context: [org] });
    for (const module of ['staff-sections', 'staff-portal']) assert(doc.querySelector('script[src="/assets/js/' + module + '.js"]'), path);
    run('staff-portal');
    await tick();
    assert.deepEqual(menu(), [...labels, 'Guest Team'], path);
    assert.equal(doc.querySelectorAll('#staff-links [aria-current="page"]').length, 1, path);
    assert.equal(doc.querySelectorAll('.campaign-sidebar:not([hidden])').length, 1);
  }
});

test('a save writes only the section ID to the active profile and sign-out removes the tiles', async t => {
  const { doc, state, run, menu } = open(t);
  run('staff-portal');
  await tick();
  assert.equal(doc.querySelectorAll('.staff-tile').length, 8);
  const picker = doc.getElementById('staff-start');
  assert.equal(picker.value, 'classroom');
  picker.value = 'people';
  doc.querySelector('#staff-preference button').click();
  await tick();
  assert.deepEqual(state.writes, [{ staff_start_champion_life: 'people' }]);
  assert.match(doc.getElementById('staff-save-status').textContent, /Saved/);
  state.change('SIGNED_OUT', null);
  assert.equal(doc.querySelectorAll('.staff-tile').length, 0);
  assert.equal(picker.options.length, 0);
  assert.deepEqual(menu(), []);
});

test('a late access response cannot repopulate the menu after account change', async t => {
  let resolve;
  const { state, run, menu } = open(t, daily, {
    classroom_checkin_context: new Promise(done => { resolve = done; })
  });
  run('staff-portal');
  await tick();
  state.change('SIGNED_IN', { user: { id: 'other' } });
  resolve([org]);
  await tick();
  assert.deepEqual(menu(), []);
});
