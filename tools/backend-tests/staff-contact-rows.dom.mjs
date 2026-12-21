import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { JSDOM } from 'jsdom';

const read = file => readFileSync(new URL('../../' + file, import.meta.url), 'utf8');
const tick = () => new Promise(resolve => setImmediate(resolve));
const date = '2026-12-20T12:00:00Z';
const contacts = Array.from({ length: 26 }, (_, i) => ({
  id: 'person-' + i, first_name: 'Sample', last_name: String(i),
  email: 'care+' + i + '@example.test', phone: '+12025550117', updated_at: date,
  relationships: ['team_member'], portal_active: true
}));
const tasks = [
  { person_id: contacts[0].id, status: 'open' },
  { person_id: contacts[0].id, status: 'completed' },
  { person_id: contacts[1].id, status: 'completed' }
];
function page(t, name) {
  const dom = new JSDOM(read(name), {
    url: 'https://example.test/' + name + '?campaign=synthetic', runScripts: 'outside-only'
  });
  t.after(() => dom.window.close());
  const w = dom.window;
  const script = file => {
    assert(w.document.querySelector('script[src="assets/js/' + file + '.js"]'));
    w.eval(read('assets/js/' + file + '.js'));
  };
  script('outreach-staff-common');
  script('staff-contact-rows');
  return { w, doc: w.document, script };
}
async function people(t, { readTasks = true, response = { data: tasks } } = {}) {
  const { w, doc, script } = page(t, 'staff-people.html');
  const user = { id: 'reader' };
  const keys = ['people.read', 'people.update', 'households.read', 'households.manage'];
  if (readTasks) keys.push('followup.read');
  const state = { queries: [], doc, keys };
  w.ChampionLifeAuth = {
    getUser: async () => user, getSession: async () => ({ user }),
    client: {
      auth: { onAuthStateChange() {} },
      rpc: async (name, args) => {
        if (name === 'staff_workspace_context') return { data: {
          organizations: [{ id: 'church', name: 'Example', slug: 'champion-life' }],
          grants: state.keys.map(permission => ({ permission, organization_id: 'church' }))
        } };
        if (name !== 'people_workspace') return { error: {} };
        if (args.p_action === 'list') return { data: contacts };
        state.opened = args.p_payload.person_id;
        return { data: { person: contacts.find(person => person.id === state.opened) } };
      },
      from(table) {
        const query = { table };
        state.queries.push(query);
        return {
          select(fields) { query.fields = fields; return this; },
          eq(key, value) { query[key] = value; return this; },
          in(key, values) { query[key] = Array.from(values); return this; },
          order(key, options) { query.order = [key, options.ascending]; return response; }
        };
      }
    }
  };
  script('outreach-people');
  await tick();
  return state;
}
test('People reads only the visible contacts in one scoped request and shows the latest task', async t => {
  const { doc, queries } = await people(t);
  assert.deepEqual(queries, [{
    table: 'followup_tasks', fields: 'person_id,status', organization_id: 'church',
    person_id: contacts.slice(0, 25).map(p => p.id), order: ['created_at', false]
  }]);
  const rows = doc.querySelectorAll('.staff-contact');
  assert.equal(rows.length, 25);
  assert.match(rows[0].textContent, /Team member/);
  assert.match(rows[0].textContent, /\(202\) 555-0117/);
  assert.match(rows[0].textContent, /Contact updated Dec 20, 2026/);
  assert.equal(rows[0].querySelector('a[href^="mailto:"]').href, 'mailto:care%2B0@example.test');
  assert.deepEqual([...rows].slice(0, 3).map(row => row.querySelector('strong').textContent),
    ['In progress', 'Completed', 'Not started']);
  assert.equal(doc.querySelectorAll('.staff-contact button').length, 25);
});
test('People-only access does not request tasks, and opens the right contact with distinct actions', async t => {
  const state = await people(t, { readTasks: false });
  const { doc } = state;
  assert.equal(state.queries.length, 0);
  assert.match(doc.body.textContent, /Portal account/);
  assert.doesNotMatch(doc.body.textContent, /Not started/);
  doc.querySelectorAll('.staff-contact button')[1].click();
  await tick();
  assert.equal(state.opened, contacts[1].id);
  assert.deepEqual([...doc.querySelectorAll('.staff-content > a.staff-action')].map(a => a.textContent),
    ['Serving Schedule', 'Refresh Member Information']);
});
test('failed or incomplete reads are not presented as Not started', async t => {
  for (const response of [{ error: { code: '42501' } }, { data: tasks, count: 10 }]) {
    const { doc } = await people(t, { response });
    assert.match(doc.body.textContent, /Status unavailable/);
    assert.doesNotMatch(doc.body.textContent, /Not started/);
  }
});
test('a late task response cannot restore revoked access', async t => {
  const pending = Promise.withResolvers();
  const state = await people(t, { response: pending.promise });
  state.keys = [];
  pending.resolve({ data: tasks });
  await tick();
  assert.equal(state.doc.querySelector('.staff-contact'), null);
  assert.match(state.doc.querySelector('[role="alert"]').textContent, /access is no longer available/);
});
test('Decisions rows retain course and prayer details with safe phone and email actions', async t => {
  const { w, doc, script } = page(t, 'staff-outreach-registration.html');
  const root = doc.querySelector('#outreach-registration-staff');
  root.innerHTML = '<section class="registration-summary"><div class="registration-summary-cards"></div></section>';
  const decisions = [
    { name: 'New', phone: '+12025550117', decision: 'prayer_followup', prayer_request: '<em>Private</em>' },
    { name: 'Active', started: true, lessons_completed: 2, current_lesson: 3 },
    { name: 'Finished', started: true, completed: true, lessons_completed: 13, email: '', phone: '+44 20 7946 0123' }
  ].map(row => ({ email: 'care+staff@example.test', created_at: date, ...row }));
  w.ChampionLifeAuth = { client: { rpc: async () => ({ data: { decisions, total_lessons: 13 } }) } };
  script('outreach-registration-decisions');
  await tick();
  const rows = root.querySelectorAll('.staff-contact');
  assert.deepEqual([...rows].map(row => row.querySelector('strong').textContent), ['Not started', 'In progress', 'Completed']);
  assert.match(rows[0].textContent, /Prayer follow-up/);
  assert.equal(rows[0].querySelector('details p').textContent, '<em>Private</em>');
  assert.equal(rows[0].querySelector('em'), null);
  assert.match(rows[0].textContent, /\(202\) 555-0117/);
  assert.match(rows[1].textContent, /Signed up Dec 20, 2026/);
  assert.match(rows[1].textContent, /2 of 13 complete · Lesson 3/);
  assert.equal(rows[1].querySelector('.campaign-button').href, 'mailto:care%2Bstaff@example.test');
  assert.equal(rows[2].querySelector('.campaign-button').href, 'tel:+442079460123');
  assert.doesNotMatch(root.textContent, /T12:00|prayer_followup|in_progress/);
});
test('a new registration list never reuses pending or cached decision data from an earlier session', async t => {
  const { w, doc, script } = page(t, 'staff-outreach-registration.html');
  const root = doc.querySelector('#outreach-registration-staff');
  const refresh = () => {
    root.innerHTML = '<section class="registration-summary"><div class="registration-summary-cards"></div></section>';
  };
  const pending = Promise.withResolvers();
  const responses = [pending.promise, { data: { decisions: [{ name: 'Current' }] } }, { error: { code: '42501' } }];
  w.ChampionLifeAuth = { client: { rpc: async () => responses.shift() } };
  refresh();
  script('outreach-registration-decisions');
  refresh();
  await tick();
  pending.resolve({ data: { decisions: [{ name: 'Previous' }] } });
  await tick();
  assert.match(root.textContent, /Current/);
  assert.doesNotMatch(root.textContent, /Previous/);
  refresh();
  await tick();
  assert.equal(responses.length, 0);
  assert.doesNotMatch(root.textContent, /Current|Previous/);
});
