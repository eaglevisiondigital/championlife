import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { setImmediate as tick } from 'node:timers/promises';
import test from 'node:test';
import { JSDOM } from 'jsdom';

const read = path => readFileSync(new URL('../../' + path, import.meta.url), 'utf8');
const id = '00000000-0000-4000-8000-000000000001';
const org = { id: 'church', name: 'Test Church', slug: 'champion-life' };
const testGuest = {
  id, version: 'v1', first_name: 'Test', last_name: 'Guest', phone: '850-555-0199', email: null,
  can_edit: true, can_edit_notes: true, can_view_notes: true, can_edit_tags: true,
  tags: [{ id: 'first', name: 'First visit' }],
  tag_options: [{ id: 'first', name: 'First visit' }, { id: 'interest', name: 'Small groups' }],
  workflow: { can_text: false, can_email: false, task: null, history: [] }
};
const task = { id: 'task1', title: 'Follow up with a first-time guest', status: 'open' };
const resend = 'Resend the guest email';
const text = 'Send the follow-up text';
const restart = 'Restart the workflow';

async function page(t, route, contact = testGuest) {
  const guests = route === 'staff-guests';
  const file = route + '.html';
  const dom = new JSDOM(read(file), {
    url: 'https://example.test/' + file + '?org=church&person=' + id, runScripts: 'outside-only'
  });
  const { window } = dom;
  t.after(() => window.close());
  const state = {
    user: { id: 'test-staff' }, record: structuredClone(contact), calls: [], confirmations: [],
    app: window.document.querySelector(guests ? '#staff-guests' : '#outreach-people')
  };
  window.confirm = question => { state.confirmations.push(question); return state.confirm !== false; };
  window.ChampionLifeAuth = {
    getUser: async () => state.user, getSession: async () => ({ user: state.user }),
    client: {
      auth: { onAuthStateChange: callback => { state.authChange = callback; } },
      async rpc(name, args) {
        const { record } = state;
        if (name === 'staff_workspace_context') return { data: { organizations: [org], grants: [
          { organization_id: org.id, permission: 'people.read' },
          { organization_id: org.id, permission: 'followup.read' }
        ] }};
        if (name === 'guest_team_context') return { data: [org] };
        if (name === 'guest_flow_dashboard') return { data: {
          guests: [{ ...record, person_id: id, visit_classification: 'first' }], decisions: [], prayers: []
        }};
        if (name === 'people_workspace') return { data: { person: record } };
        if (name === 'serve_member') return { data: null };
        state.calls.push({ name, ...structuredClone(args) });
        if (state.reply) return state.reply();
        if (name === 'staff_contact_save') {
          const { tag_ids, ...changes } = args.p_changes;
          Object.assign(record, changes, { version: 'v2' });
          if (tag_ids) record.tags = record.tag_options.filter(tag => tag_ids.includes(tag.id));
          if (record.workflow && changes.email) {
            record.workflow.task = task;
            record.workflow.can_email = true;
            record.workflow.history.push({
              kind: 'first-visit', recipient: 'guest', channel: 'email', destination: changes.email,
              state: 'pending', created_at: '2026-12-27T19:00:00Z'
            });
          }
        }
        return { data: structuredClone(record) };
      },
      from() {
        return {
          select() { return this; }, eq() { return this; }, order() { return this; },
          async limit() { return { data: state.record.workflow?.task ? [task] : [] }; }
        };
      }
    }
  };
  for (const script of window.document.querySelectorAll('script[src]')) {
    const path = script.getAttribute('src');
    if (['outreach-staff-common', 'staff-contact-editor', 'outreach-people', 'staff-guests']
      .some(name => path === 'assets/js/' + name + '.js')) window.eval(read(path));
  }
  await tick();
  if (guests) {
    assert.equal(state.calls.length, 0, 'Opening the board does not read every contact');
    const details = state.app.querySelector('.guest-contact-details');
    const opened = new Promise(resolve => details.addEventListener('toggle', resolve, { once: true }));
    details.querySelector('summary').click();
    await opened;
    await tick();
  }
  state.button = label => [...state.app.querySelectorAll('button')].find(b => b.textContent === label);
  state.click = async label => { state.button(label).click(); await tick(); };
  state.field = name => state.app.querySelector('.staff-contact-editor [name="' + name + '"]');
  assert.deepEqual(state.calls, [{ name: 'staff_contact_record', p_person: id, p_org: org.id }]);
  return state;
}

for (const route of ['staff-people', 'staff-guests']) {
  test(route + ' edits the scoped contact and shows the returned task, fields and message state', async t => {
    const ui = await page(t, route);
    assert.ok(ui.button(resend).disabled);
    assert.match(ui.app.textContent, /Add an email address/);
    assert.ok(ui.button(text).disabled);
    assert.match(ui.app.textContent, /permission from this guest/);
    await ui.click('Edit contact');
    const changes = {
      first_name: 'Updated', last_name: 'Contact', email: 'test@example.test', phone: '8505550137',
      street: '123 Test Dr', city: 'Test City', state: 'FL', zip: '32548', birthday: '1990-02-03',
      notes: 'Staff <strong>notes</strong>'
    };
    for (const [name, value] of Object.entries(changes)) ui.field(name).value = value;
    assert.ok(ui.field('tag_ids').checked);
    ui.field('tag_ids').click();
    ui.app.querySelector('[value="interest"]').click();
    await ui.click('Save changes');
    assert.deepEqual(ui.calls[1], {
      name: 'staff_contact_save', p_org: org.id, p_person: id, p_version: 'v1',
      p_changes: { ...changes, tag_ids: ['interest'] }
    });
    for (const value of [...Object.values(changes), 'Small groups', task.title, 'Contact saved.']) {
      assert.ok(ui.app.textContent.includes(value), value);
    }
    assert.doesNotMatch(ui.app.textContent, /No follow-up tasks|Accepted by provider/);
    assert.match(ui.app.querySelector('.contact-history').textContent, /Guest email.*Queued/);
    assert.equal(ui.app.querySelector('dd strong'), null);
    assert.equal(ui.button(resend).disabled, false);
    ui.record.workflow.history[0].state = 'accepted';
    ui.record.workflow.history[0].accepted_at = '2026-12-27T19:01:00Z';
    await ui.click('Refresh contact');
    assert.match(ui.app.textContent, /Accepted by provider/);
    assert.equal(ui.app.querySelector('time').getAttribute('datetime'), '2026-12-27T19:01:00Z');
    await ui.click(resend);
    assert.ok(ui.confirmations[0].includes(changes.email));
    const sent = ui.calls.at(-1);
    assert.equal(sent.name, 'staff_guest_action');
    assert.equal(sent.p_action, 'resend');
    assert.equal(sent.p_person, id);
    assert.equal(sent.p_org, org.id);
    assert.equal(sent.p_version, 'v2');
    assert.match(sent.p_request_id, /^[0-9a-f-]{36}$/);
    assert.ok(!Object.hasOwn(sent, 'email'));
    ui.authChange('SIGNED_OUT', null);
    assert.ok(!ui.app.textContent.includes(changes.email));
  });
}

test('messages require the right channel, use separate action IDs and reuse the ID on a retry', async t => {
  const ui = await page(t, 'staff-guests', { ...testGuest, phone: null });
  assert.ok(ui.button(text).disabled);
  assert.match(ui.app.textContent, /Add a phone number/);
  ui.record.phone = '+18505550191';
  ui.record.workflow.can_text = true;
  await ui.click('Refresh contact');
  ui.confirm = false;
  await ui.click(text);
  assert.equal(ui.calls.length, 2);
  ui.confirm = true;
  ui.reply = () => { throw Error('No response'); };
  await ui.click(text);
  assert.ok(ui.confirmations.at(-1).includes(ui.record.phone));
  assert.match(ui.app.textContent, /Could not confirm/);
  const sent = ui.calls.at(-1);
  assert.equal(sent.p_action, 'text');
  ui.reply = null;
  await ui.click(text);
  assert.deepEqual(ui.calls.at(-1), sent);
  await ui.click(restart);
  assert.notEqual(ui.calls.at(-1).p_request_id, sent.p_request_id);
  assert.equal(ui.calls.at(-1).p_action, 'restart');
});

test('read permission does not expose edit controls, unauthorized tags, notes or guest actions', async t => {
  const ui = await page(t, 'staff-people', {
    ...testGuest, can_edit: false, can_view_notes: false, can_edit_tags: false, notes: 'Hidden note', workflow: null
  });
  assert.equal(ui.button('Edit contact'), undefined);
  assert.equal(ui.button(resend), undefined);
  assert.doesNotMatch(ui.app.textContent, /Hidden note/);
  ui.record.can_edit = true;
  ui.record.can_edit_notes = false;
  await ui.click('Refresh contact');
  await ui.click('Edit contact');
  assert.equal(ui.field('notes'), null);
  assert.equal(ui.field('tag_ids'), null);
  ui.field('last_name').value = 'Changed';
  await ui.click('Save changes');
  assert.deepEqual(ui.calls.at(-1).p_changes, { last_name: 'Changed' });
});

test('stale edits require refresh and switching accounts prevents a write', async t => {
  const ui = await page(t, 'staff-people');
  await ui.click('Edit contact');
  ui.field('email').value = 'new@example.test';
  ui.reply = () => ({ error: { code: '40001' } });
  await ui.click('Save changes');
  assert.match(ui.app.textContent, /This contact changed/);
  assert.equal(ui.button('Save changes'), undefined);
  ui.reply = null;
  await ui.click('Refresh contact');
  await ui.click('Edit contact');
  ui.field('email').value = 'new@example.test';
  ui.user = { id: 'another-staff-account' };
  await ui.click('Save changes');
  assert.equal(ui.calls.filter(row => row.name === 'staff_contact_save').length, 1);
  assert.doesNotMatch(ui.app.textContent, /Test Guest|Contact saved/);
});

test('validation and in-flight delivery keep the draft, clearing a field saves an explicit removal', async t => {
  const ui = await page(t, 'staff-guests');
  await ui.click('Edit contact');
  ui.field('phone').value = '123';
  await ui.click('Save changes');
  assert.equal(ui.calls.length, 1);
  assert.equal(ui.field('phone').checkValidity(), false);
  ui.field('phone').value = '';
  ui.reply = () => ({ error: { code: '55P03' } });
  await ui.click('Save changes');
  assert.match(ui.app.textContent, /A message is being sent/);
  assert.equal(ui.field('phone').value, '');
  ui.reply = null;
  await ui.click('Save changes');
  assert.deepEqual(ui.calls.at(-1).p_changes, { phone: '' });
  assert.ok(ui.button(text).disabled);
  assert.match(ui.app.textContent, /Add a phone number/);
});

test('access revocation retires the guest record and its send controls', async t => {
  const ui = await page(t, 'staff-guests');
  ui.reply = () => ({ error: { code: '42501' } });
  await ui.click('Refresh contact');
  assert.equal(ui.button(restart), undefined);
  assert.doesNotMatch(ui.app.textContent, /Test Guest|850-555/);
});
