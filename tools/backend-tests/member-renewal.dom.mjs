import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {JSDOM} from 'jsdom';

const read = path => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8');
const script = read('assets/js/member-renewal.js');
const youthDate = years => `${new Date().getFullYear() - years}-01-01`;
const token = 'a'.repeat(64);
const tags = [
  {id: '00000000-0000-4000-8000-000000000001', name: 'Welcome Team'},
  {id: '00000000-0000-4000-8000-000000000002', name: 'Life Groups'}
];
const existingChildId = '00000000-0000-4000-8000-000000000003';
const pump = () => new Promise(resolve => setTimeout(resolve, 0));

function open(t, responder, suffix = '', configuration = {}) {
  const page = new JSDOM(read('member-intake.html'), {
    url: `https://site.test/member-intake.html${suffix}`,
    runScripts: 'outside-only'
  });
  t.after(() => page.window.close());
  const {window} = page;
  const {document} = window;
  if (configuration?.now) {
    const NativeDate = window.Date;
    window.Date = class extends NativeDate {
      constructor(...args) {
        super(...(args.length ? args : [configuration.now()]));
      }
    };
  }
  window.CHAMPION_LIFE_SUPABASE = configuration === null ? null : {
    url: 'https://backend.test', publishableKey: 'public-browser-test-key'
  };
  const calls = [];
  window.fetch = async (url, init) => {
    assert.equal(url, 'https://backend.test/functions/v1/member-renewal');
    assert.equal(init.headers.apikey, 'public-browser-test-key');
    assert.equal(init.cache, 'no-store');
    assert.equal(init.referrerPolicy, 'no-referrer');
    const data = JSON.parse(init.body);
    calls.push(data);
    const response = await responder(data);
    return {ok: response?.status === undefined, status: response?.status ?? 200, json: async () => response};
  };
  window.eval(script);
  const root = document.querySelector('#member-intake');
  function click(label, from = root) {
    const control = [...from.querySelectorAll('button')].find(button => button.textContent === label);
    assert(control, label);
    control.click();
  }
  function group(label, from = root) {
    const fieldset = [...from.querySelectorAll('fieldset')].find(candidate => candidate.firstElementChild.textContent === label);
    assert(fieldset, label);
    return fieldset;
  }
  function change(name, value, from = root) {
    const field = from.querySelector(`[name="${name}"]`);
    assert(field, name);
    field.value = value;
    field.dispatchEvent(new window.Event('change', {bubbles: true}));
  }
  return {window, root, calls, click, change, group};
}

test('lookup stays neutral and retries the same request before opening a blank form', async t => {
  let finds = 0;
  const h = open(t, ({action}) => {
    if (action === 'find' && ++finds === 1) return {status: 503};
    if (action === 'find') return {accepted: true};
    return {options: tags};
  });
  assert.match(h.root.textContent, /Find your record/);
  assert.equal(h.root.querySelector('input[name="first_name"]'), null);
  h.change('identifier', 'renewal@example.test');
  h.click('Find my record');
  await pump();
  assert.match(h.root.textContent, /temporarily unavailable/);
  h.click('Find my record');
  await pump();
  assert.equal(h.calls[0].payload.request_id, h.calls[1].payload.request_id);
  assert.match(h.root.textContent, /If there’s a match/);
  h.click('Continue with a blank form');
  await pump();
  assert.equal(h.calls[2].action, 'catalog');
  assert.equal(h.group('You').querySelector('[name=email]').value, 'renewal@example.test');
});

test('verified lookup prefill, household details, teen consent and tags are sent as one staged request', async t => {
  const h = open(t, ({action}) => {
    if (action === 'catalog') return {options: tags};
    if (action === 'prefill') return {
      accepted: true,
      primary: {first_name: 'Renewal', last_name: 'Example', email: 'old@example.test', newsletter_preference: true},
      children: [{person_id: existingChildId, first_name: 'Younger', last_name: 'Example', birth_date: youthDate(10)}],
      serve_tags: [tags[0].id]
    };
    return {accepted: true};
  }, `#lookup=${token}`);
  assert.equal(h.window.location.hash, '');
  assert.equal(h.calls.length, 0);
  assert.equal(h.root.textContent.includes('old@example.test'), false);
  h.click('Open my information');
  await pump();
  assert.deepEqual(h.calls.slice(0, 2), [{action: 'catalog', payload: {}}, {action: 'prefill', payload: {token}}]);
  h.change('last_name', 'Example-Smith', h.group('You'));
  h.change('email', 'new@example.test', h.group('You'));
  h.click('Add spouse', h.group('Spouse'));
  for (const [name, value] of Object.entries({first_name: 'Spouse', last_name: 'Example', email: 'spouse@example.test', anniversary: '2016-04-03'})) {
    h.change(name, value, h.group('Spouse'));
  }
  const younger = h.group('Child');
  assert.equal(younger.querySelector('[name=account_requested]').disabled, true);
  h.change('medical_notes', 'Synthetic care note', younger);
  h.click('Add child', h.group('Children'));
  const older = h.group('Children').querySelector('fieldset:last-child');
  for (const [name, value] of Object.entries({first_name: 'Older', last_name: 'Example', birth_date: youthDate(16)})) {
    h.change(name, value, older);
  }
  const today = new Date();
  const fourteenthBirthday = [today.getFullYear() - 14, today.getMonth() + 1, today.getDate()]
    .map(part => String(part).padStart(2, '0')).join('-');
  h.change('birth_date', fourteenthBirthday, older);
  assert.equal(older.querySelector('[name=account_requested]').disabled, false);
  h.change('birth_date', youthDate(16), older);
  older.querySelector('[name=account_requested]').click();
  assert.match(older.textContent, /every message sent to or from this account/);
  h.change('email', 'teen@example.test', older);
  h.click('Send confirmation email', h.group('Confirm'));
  await pump();
  assert.equal(h.calls.length, 2, 'A requested account requires affirmative consent.');
  older.querySelector('[name=account_disclosure_accepted]').click();
  h.change('membership_status', 'member', h.group('Church life'));
  h.change('prayer_request', 'Synthetic prayer request', h.group('Communication and care'));
  h.group("I'm interested in").querySelector(`[value="${tags[1].id}"]`).click();
  h.click('Send confirmation email', h.group('Confirm'));
  await pump();
  assert.equal(h.calls[2].action, 'submit');
  const {request_id: requestId, ...payload} = h.calls[2].payload;
  assert.match(requestId, /^[a-f0-9-]{36}$/);
  assert.deepEqual(payload, {
    lookup_token: token,
    primary: {first_name: 'Renewal', last_name: 'Example-Smith', email: 'new@example.test', membership_status: 'member', newsletter_preference: true},
    spouse: {first_name: 'Spouse', last_name: 'Example', email: 'spouse@example.test'},
    household: {marital_status: 'married', anniversary: '2016-04-03'},
    children: [
      {person_id: existingChildId, first_name: 'Younger', last_name: 'Example', birth_date: youthDate(10), medical_notes: 'Synthetic care note'},
      {first_name: 'Older', last_name: 'Example', birth_date: youthDate(16), email: 'teen@example.test', account_requested: true, account_disclosure_accepted: true}
    ],
    serve_tags: [tags[0].id], interest_tags: [tags[1].id], prayer_request: 'Synthetic prayer request'
  });
  assert.match(h.root.textContent, /Check your email/);
  assert.equal(h.root.querySelector('form'), null);
});

test('invitation eligibility uses the current date when the form stays open into a new year', async t => {
  let today = new Date(2026, 11, 31, 23, 59).getTime();
  const h = open(t, ({action}) => {
    if (action === 'catalog') return {options: []};
    return {
      accepted: true,
      primary: {first_name: 'Renewal', last_name: 'Example', email: 'parent@example.test'},
      children: [{person_id: existingChildId, first_name: 'Child', last_name: 'Example', birth_date: '2013-02-01'}]
    };
  }, `#lookup=${token}`, {now: () => today});
  h.click('Open my information');
  await pump();
  const child = h.group('Child');
  const invite = child.querySelector('[name=account_requested]');
  assert.equal(invite.disabled, true);

  today = new Date(2027, 0, 1, 0, 1).getTime();
  h.change('birth_date', '2013-02-01', child);
  assert.equal(invite.disabled, true);
  h.change('birth_date', '2013-01-01', child);
  assert.equal(invite.disabled, false);
});

test('a matched non-manager can renew their individual record without household edits', async t => {
  const h = open(t, ({action}) => {
    if (action === 'catalog') return {options: []};
    if (action === 'prefill') return {
      accepted: true, can_manage: false,
      primary: {first_name: 'Individual', last_name: 'Member', email: 'individual@example.test'}
    };
    return {accepted: true};
  }, `#lookup=${token}`);
  h.click('Open my information');
  await pump();
  assert.equal([...h.root.querySelectorAll('legend')].some(legend => ['Spouse', 'Children'].includes(legend.textContent)), false);
  h.click('Send confirmation email');
  await pump();
  assert.equal('household' in h.calls[2].payload, false);
  assert.equal('children' in h.calls[2].payload, false);
});

test('a family manager can request a marital status correction without submitting former spouse profile details', async t => {
  const h = open(t, ({action}) => {
    if (action === 'catalog') return {options: []};
    if (action === 'prefill') return {
      accepted: true, can_manage: true,
      primary: {first_name: 'Family', last_name: 'Member', email: 'parent@example.test'},
      spouse: {first_name: 'Spouse', last_name: 'Member', email: 'spouse@example.test'},
      household: {marital_status: 'married', anniversary: '2015-04-19'}
    };
    return {accepted: true};
  }, `#lookup=${token}`);
  h.click('Open my information');
  await pump();
  const spouse = h.group('Spouse');
  const email = spouse.querySelector('[name=email]');
  assert.equal(email.value, 'spouse@example.test');
  h.change('marital_status', 'not_married', spouse);
  assert.equal(email.disabled, true);
  assert.equal(spouse.querySelector('[name=anniversary]').disabled, true);
  assert.equal(spouse.querySelector('p').hidden, false);
  h.change('marital_status', 'married', spouse);
  assert.equal(email.disabled, false);
  assert.equal(email.value, 'spouse@example.test');
  h.change('marital_status', 'not_married', spouse);
  h.click('Send confirmation email');
  await pump();
  assert.deepEqual(h.calls[2].payload.household, {marital_status: 'not_married', anniversary: null});
  assert.equal(h.calls[2].payload.spouse, null);
});

test('confirmation requires a deliberate action and an unavailable binding sends nothing', async t => {
  const h = open(t, () => ({accepted: true}), `?confirm=${token}`);
  assert.equal(h.window.location.search, '');
  assert.equal(h.calls.length, 0);
  h.click('Confirm my submission');
  await pump();
  assert.deepEqual(h.calls, [{action: 'confirm', payload: {token}}]);
  assert.match(h.root.textContent, /ready for staff review/);
  const unavailable = open(t, () => assert.fail('no request'), '', null);
  assert.match(unavailable.root.textContent, /temporarily unavailable/);
  assert.equal(unavailable.root.querySelector('form'), null);
});
