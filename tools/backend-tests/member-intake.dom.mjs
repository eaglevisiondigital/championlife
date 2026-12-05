import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {JSDOM} from 'jsdom';

const read = path => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8');
const source = read('assets/js/member-intake.js');
const org = '00000000-0000-4000-8000-000000000001';
const secondOrg = '00000000-0000-4000-8000-000000000002';
const person = '00000000-0000-4000-8000-000000000003';
const child = '00000000-0000-4000-8000-000000000004';
const primary = {first_name: 'Primary', last_name: 'Member', email: 'member@example.test', phone: '850-555-0101'};
const spouse = {first_name: 'Independent', last_name: 'Spouse', email: 'spouse@example.test', phone: '850-555-0102'};
const household = {name: 'Member household', marital_status: 'married', anniversary: '2020-05-02', home_address: '100 Sample Street'};
const tick = () => new Promise(resolve => setTimeout(resolve, 0));

async function harness(t, {staff = false, query = '', signedIn = true, getData}) {
  const page = staff ? 'staff-member-intake.html' : 'member-intake.html';
  const dom = new JSDOM(read(page), {url: `https://intake.test/${page}${query}`, runScripts: 'outside-only'});
  t.after(() => dom.window.close());
  const {window} = dom;
  const {document} = window;
  let session = signedIn ? {user: {id: 'account-one'}} : null;
  let authChanged;
  const calls = [];
  window.ChampionLifeAuth = {
    getSession: async () => session,
    client: {
      auth: {onAuthStateChange(fn) { authChanged = fn; }},
      async rpc(name, args) {
        assert.equal(name, 'member_household_intake');
        const request = JSON.parse(JSON.stringify(args));
        calls.push(request);
        const response = await getData?.(request);
        return response?.error ? response : {data: response};
      }
    }
  };
  window.eval(source);
  await tick();
  return {
    window,
    document,
    root: document.getElementById('member-intake'),
    calls,
    async changeAccount(user) {
      session = user ? {user} : null;
      authChanged(user ? 'SIGNED_IN' : 'SIGNED_OUT', session);
      await tick();
    }
  };
}

function group(root, name) {
  return [...root.querySelectorAll('fieldset')].find(field => field.querySelector('legend')?.textContent === name);
}

function set(container, name, value) {
  container.querySelector(`[name="${name}"]`).value = value;
}

function getButton(root, text) {
  return [...root.querySelectorAll('button')].find(element => element.textContent === text);
}

function submit(h) {
  h.root.querySelector('form').dispatchEvent(new h.window.Event('submit', {cancelable: true}));
}

test('anonymous staff and members see the right sign-in destination and no form', async t => {
  for (const staff of [false, true]) {
    const h = await harness(t, {staff, query: staff ? '?mode=edit' : '', signedIn: false});
    const next = staff ? '/staff-member-intake.html?mode=edit' : '/member-intake.html';
    assert.equal(h.root.querySelector('a').getAttribute('href'), `/discipleship-login.html?next=${encodeURIComponent(next)}`);
    assert.equal(h.root.querySelector('form'), null);
    assert.equal(h.calls.length, 0);
  }
});

test('staff sign-in retains only the validated intake organization and person', async t => {
  const h = await harness(t, {staff: true, signedIn: false, query: `?org=${org}&person=${person}&next=%2F%2Fevil.test`});
  const next = new URL(h.root.querySelector('a').href).searchParams.get('next');
  assert.equal(next, `/staff-member-intake.html?org=${org}&person=${person}`);

  const invalid = await harness(t, {staff: true, signedIn: false, query: `?mode=edit&org=%2F%2Fevil.test&person=${person}`});
  assert.equal(new URL(invalid.root.querySelector('a').href).searchParams.get('next'), '/staff-member-intake.html?mode=edit');
});

test('self-service creates spouse and children one at a time with independent emails', async t => {
  const h = await harness(t, {getData: ({p_action}) => p_action === 'self_context' ? {email: primary.email, organization_id: org, can_manage: true, spouse_editable: false} : {}});
  const details = group(h.root, 'Your contact details');
  assert.equal(details.querySelector('[name=email]').readOnly, true);
  set(details, 'first_name', primary.first_name);
  set(details, 'last_name', primary.last_name);
  set(details, 'phone', primary.phone);
  const home = group(h.root, 'Household');
  set(home, 'marital_status', 'married');
  home.querySelector('[name=marital_status]').dispatchEvent(new h.window.Event('change'));
  getButton(h.root, 'Add spouse').click();
  assert.equal(home.querySelector('[name=manager_choice] option[value=spouse]').disabled, true);
  assert.equal(home.querySelector('[name=manager_choice] option[value=both]').disabled, false);
  for (const [key, value] of Object.entries(spouse)) set(group(h.root, 'Spouse'), key, value);
  set(home, 'name', household.name);
  set(home, 'anniversary', household.anniversary);
  set(home, 'home_address', household.home_address);
  set(home, 'manager_choice', 'both');
  getButton(h.root, 'Add child').click();
  getButton(h.root, 'Add child').click();
  const children = [...h.root.querySelectorAll('fieldset')].filter(field => field.querySelector('legend').textContent === 'Child');
  for (const [index, row] of children.entries()) {
    set(row, 'first_name', ['Older', 'Younger'][index]);
    set(row, 'last_name', 'Member');
    set(row, 'age', 10 - index);
    set(row, 'birth_date', ['2016-01-01', '2017-01-01'][index]);
    set(row, 'grade', ['5', '4'][index]);
  }
  assert.equal(h.root.querySelectorAll('input[type=password]').length, 0);
  submit(h);
  await tick();
  assert.deepEqual(h.calls[1], {
    p_action: 'self_save', p_org: org, p_payload: {
      primary, spouse, household, manager_choice: 'both',
      children: [
        {first_name: 'Older', last_name: 'Member', birth_date: '2016-01-01', age: 10, grade: '5'},
        {first_name: 'Younger', last_name: 'Member', birth_date: '2017-01-01', age: 9, grade: '4'}
      ]
    }
  });
});

test('family manager preserves linked spouse contact and edits a child by stable identity', async t => {
  const data = {
    organization_id: org, email: primary.email, person: primary, can_manage: true, household, spouse, spouse_editable: false, spouse_active: true,
    manager_choice: 'both', children: [{person_id: child, first_name: 'Child', last_name: 'Member', grade: '4'}]
  };
  const h = await harness(t, {getData: () => data});
  assert.equal(group(h.root, 'Spouse').querySelector('[name=email]').disabled, true);
  assert.equal(group(h.root, 'Household').querySelector('[name=manager_choice] option[value=spouse]').disabled, false);
  assert.equal(group(h.root, 'Household').querySelector('[name=home_address]').value, household.home_address);
  assert.equal(h.root.querySelector('a[href="/family-hub.html"]').textContent, 'Open Family Hub');
  set(group(h.root, 'Child'), 'grade', '');
  submit(h);
  await tick();
  assert.deepEqual(h.calls[1].p_payload, {
    primary, household, children: [{person_id: child, first_name: 'Child', last_name: 'Member', grade: null}]
  });
});

test('regular spouse receives own profile controls and submits no household fields', async t => {
  const h = await harness(t, {getData: () => ({organization_id: org, email: spouse.email, person: spouse, can_manage: false, has_household: true})});
  assert.equal(group(h.root, 'Household'), undefined);
  assert.equal(group(h.root, 'Spouse'), undefined);
  assert.equal(group(h.root, 'Child'), undefined);
  assert.ok(h.root.querySelector('a[href="/family-hub.html"]'));
  set(group(h.root, 'Your contact details'), 'phone', '850-555-0103');
  submit(h);
  await tick();
  assert.deepEqual(h.calls[1].p_payload, {primary: {...spouse, phone: '850-555-0103'}});
});

test('invited spouses explicitly join without seeing household details before consent', async t => {
  let joined = false;
  const h = await harness(t, {getData: ({p_action}) => {
    if (p_action === 'self_save') joined = true;
    return {email: spouse.email, has_invitation: !joined, organization_id: org, can_manage: false, household};
  }});
  assert.equal(h.root.textContent.includes(household.name), false);
  assert.equal(group(h.root, 'Your contact details'), undefined);
  submit(h);
  assert.equal(h.calls.length, 1);
  h.root.querySelector('input[type=checkbox]').checked = true;
  submit(h);
  await tick();
  assert.deepEqual(h.calls[1], {p_action: 'self_save', p_org: org, p_payload: {accept_invitation: true}});
  assert.ok(group(h.root, 'Your contact details'));
});

test('invitees can decline without submitting profile or accepting household sharing', async t => {
  let declined = false;
  const h = await harness(t, {getData: ({p_action}) => {
    if (p_action === 'self_save') declined = true;
    return {email: spouse.email, has_invitation: !declined, organization_id: org, can_manage: false};
  }});
  getButton(h.root, 'Decline invitation').click();
  await tick();
  assert.deepEqual(h.calls[1], {p_action: 'self_save', p_org: org, p_payload: {decline_invitation: true}});
  assert.ok(group(h.root, 'Your contact details'));
});

test('staff prefill uses the selected tenant and person and cannot apply stale detail to another tenant', async t => {
  const organizations = [{id: org, name: 'Church One'}, {id: secondOrg, name: 'Church Two'}];
  const h = await harness(t, {staff: true, query: `?org=${org}&person=${person}`, getData: ({p_org}) => p_org ? {person: primary, household} : {organizations}});
  assert.deepEqual(h.calls[1], {p_action: 'staff_context', p_org: org, p_payload: {person_id: person}});
  assert.equal(group(h.root, 'Primary adult').querySelector('[name=email]').value, primary.email);
  submit(h);
  await tick();
  assert.equal(h.calls[2].p_payload.person_id, person);
  assert.equal(h.calls[2].p_org, org);
  const select = h.root.querySelector('[name=organization]');
  select.value = secondOrg;
  select.dispatchEvent(new h.window.Event('change'));
  assert.equal(group(h.root, 'Primary adult').querySelector('[name=email]').value, '');
  submit(h);
  await tick();
  assert.equal(h.calls[3].p_org, secondOrg);
  assert.equal(h.calls[3].p_payload.person_id, undefined);
});

test('unavailable tenant details are never requested and scope errors clear protected fields', async t => {
  const organizations = [{id: org, name: 'Church One'}];
  const h = await harness(t, {staff: true, query: `?org=${secondOrg}&person=${person}`, getData: () => ({organizations})});
  assert.equal(h.calls.length, 1);
  assert.equal(h.root.querySelector('form'), null);

  const denied = await harness(t, {getData: ({p_action}) => p_action === 'self_context'
    ? {organization_id: org, email: primary.email, person: primary, can_manage: true, household}
    : {error: {code: '42501', message: 'internal data'}, status: 403}});
  submit(denied);
  await tick();
  assert.equal(denied.root.querySelector('form'), null);
  assert.equal(denied.root.textContent.includes('internal data'), false);
  assert.match(denied.root.textContent, /does not have access/);
});

test('sign-out clears intake and ignores a late response', async t => {
  let resolveResponse;
  const h = await harness(t, {getData: ({p_action}) => p_action === 'self_context'
    ? {organization_id: org, email: primary.email, person: primary}
    : new Promise(resolve => {resolveResponse = resolve;})});
  submit(h);
  await h.changeAccount(null);
  resolveResponse({person: primary});
  await tick();
  assert.equal(h.root.querySelector('form'), null);
  assert.equal(h.root.textContent.includes('Member information saved'), false);
  assert.equal(h.calls.length, 2);
});
