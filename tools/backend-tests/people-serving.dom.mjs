import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';

const root = new URL('../../', import.meta.url);
const read = name => readFileSync(new URL(name, root), 'utf8');
const org = '00000000-0000-4000-8000-000000000001';
const person = '00000000-0000-4000-8000-000000000002';
const staff = '00000000-0000-4000-8000-000000000003';
const uid = { id: staff };
const base = { person: { first_name: 'Serving', last_name: 'Member' }, can_assign: true, entries: [] };
let count = 0;

function ok(value, label) {
  assert.ok(value, label);
  count++;
  console.log('PASS ' + label);
}

async function fixture(onRpc, user = uid, query = new URLSearchParams({ org, person })) {
  const dom = new JSDOM(read('staff-serving.html'), {
    runScripts: 'outside-only',
    url: 'https://church.example.test/staff-serving.html?' + query
  });
  const win = dom.window;
  let changeAuth;
  const calls = [];
  win.ChampionLifeAuth = {
    getUser: async () => user,
    client: {
      auth: {
        onAuthStateChange: callback => {
          changeAuth = change => {
            user = change;
            callback(change ? 'SIGNED_IN' : 'SIGNED_OUT', change ? { user: change } : null);
          };
        }
      },
      rpc: async (name, args) => {
        calls.push({ name, ...args });
        return onRpc(args);
      }
    }
  };
  win.eval(read('assets/js/outreach-staff-common.js'));
  win.eval(read('assets/js/staff-serving.js'));
  const tick = () => new Promise(resolve => win.setTimeout(resolve, 20));
  await tick();
  return { win, app: win.document.getElementById('staff-serving'), calls, tick, changeAuth, close: () => win.close() };
}

function select(win, form, selector, value) {
  const control = form.querySelector(selector);
  control.value = value;
  control.dispatchEvent(new win.Event('change', { bubbles: true }));
}

const entry = {
  id: 'entry',
  area_name: 'Champion Kids',
  role: 'Welcome',
  starts_at: '2026-12-06T16:00:00.000Z',
  background_check_passed: false,
  warning: 'Background check passed is not recorded for this area.'
};

const assign = await fixture(args => ({ data: args.p_action === 'assign' ? { ...base, entries: [entry] } : base }));
try {
  const { win, app, calls, tick } = assign;
  ok(calls.length === 1 && calls[0].name === 'staff_person_serving' && calls[0].p_org === org &&
    calls[0].p_person === person && calls[0].p_action === 'read', 'serving page reads only the linked tenant Person');
  ok(app.textContent.includes('Serving Member') && app.textContent.includes('No serving assignments.'),
    'serving page identifies the Person and empty schedule');
  ok(!app.textContent.includes('Save background-check status'), 'staff without care access see no background-check editor');

  const form = app.querySelector('form');
  select(win, form, '#serving-area', 'other');
  ok(!form.querySelector('input').parentElement.hidden && form.querySelector('input').required, 'other assignment requires an area name');
  select(win, form, '#serving-area', 'kids');
  const acknowledgement = form.querySelector('[type="checkbox"]');
  ok(!form.querySelector('.campaign-status').hidden && acknowledgement.required,
    'Kids assignment displays its warning and requires acknowledgement');
  form.querySelectorAll('[type="text"]')[1].value = 'Welcome';
  form.querySelector('[type="datetime-local"]').value = '2026-12-06T10:00';
  form.requestSubmit();
  await tick();
  ok(calls.length === 1, 'the browser prevents submitting an unacknowledged warning');
  acknowledgement.checked = true;
  form.requestSubmit();
  await tick();
  const saved = calls[1];
  ok(saved.p_action === 'assign' && saved.p_payload.area === 'kids' && saved.p_payload.role === 'Welcome' &&
    saved.p_payload.acknowledge_warning === true && saved.p_payload.starts_at.endsWith('Z'),
    'assignment sends an explicit acknowledgement and a timezone-qualified instant');
  ok(app.textContent.includes('Serving assignment saved.') && app.textContent.includes(entry.warning) &&
    app.querySelector('time')?.getAttribute('datetime') === entry.starts_at,
    'saved schedule still shows the outstanding warning and exact timestamp');
} finally {
  assign.close();
}

const passedCheck = { area: 'kids', passed: true, set_at: '2026-12-01T16:00:00Z', set_by: staff, set_by_name: 'Test staff' };
const care = await fixture(args => ({
  data: {
    ...base,
    can_record_check: true,
    background_checks: args.p_action === 'record_check' ? [passedCheck] : [],
    entries: args.p_action === 'record_check' ? [{ ...entry, background_check_passed: true, warning: null }] : [entry],
    assignment_clearance: args.p_action === 'record_check' ? { kids: true } : null
  }
}));
try {
  const { win, app, calls, tick, changeAuth } = care;
  const form = app.querySelector('#serving-check-area').form;
  select(win, form, '#serving-check-area', 'kids');
  form.querySelectorAll('select')[1].value = 'passed';
  form.requestSubmit();
  await tick();
  ok(calls[1].p_action === 'record_check' && calls[1].p_payload.area === 'kids' && calls[1].p_payload.passed === true,
    'authorized staff submit area-level clearance through the guarded RPC');
  ok(app.textContent.includes('Background check passed') && app.textContent.includes('Recorded by Test staff'),
    'staff sees recorded clearance along with the staff name and time');
  select(win, app.querySelector('form'), '#serving-area', 'kids');
  ok(app.querySelector('form .campaign-status').hidden, 'current Kids clearance removes the Kids assignment warning');
  select(win, app.querySelector('form'), '#serving-area', 'youth');
  ok(!app.querySelector('form .campaign-status').hidden, 'Youth still requires its own background-check acknowledgement');
  changeAuth(null);
  ok(!app.textContent.includes('Serving Member'), 'person serving data clears as soon as staff signs out');
  await tick();
  ok(app.querySelector('a')?.getAttribute('href').startsWith('discipleship-login.html?next='),
    'signed-out user sees a scoped return link to sign in');
} finally {
  care.close();
}

const denied = await fixture(() => ({ error: { code: '42501' } }));
try {
  ok(denied.app.textContent.includes('unavailable') && !denied.app.querySelector('form'),
    'serving access denial renders no private schedule or assignment controls');
} finally {
  denied.close();
}

const missing = await fixture(() => { throw Error('Unexpected RPC'); }, uid, new URLSearchParams({ org, person: 'invalid' }));
try {
  ok(missing.calls.length === 0 && missing.app.textContent.includes('Choose a Person'),
    'unrecognized Person route cannot request a serving schedule');
} finally {
  missing.close();
}

console.log(count + ' staff serving DOM checks passed');
