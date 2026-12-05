import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {JSDOM} from 'jsdom';

const read = path => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8');
const org = '00000000-0000-4000-8000-000000000001';
const household = '00000000-0000-4000-8000-000000000002';
const id = '00000000-0000-4000-8000-000000000003';
const member = '00000000-0000-4000-8000-000000000004';
const pending = '00000000-0000-4000-8000-000000000005';
const tick = () => new Promise(resolve => setTimeout(resolve, 0));

const review = {
  id, revision: 'review-version', status: 'review', display_name: 'Synthetic household',
  submitted_at: '2026-12-05T19:20:00Z',
  changes: [
    {role: 'primary', action: 'update', name: 'Synthetic Member', person_id: member, fields: [
      {field: 'last_name', old: 'Old name', new: 'New name', flag: true},
      {field: 'anniversary', old: null, new: '2020-06-01'}
    ]},
    {role: 'child', action: 'add', name: 'Fictional Child', fields: [{field: 'grade', new: '10th'}]}
  ]
};

async function harness(t, {query = '', canApprove = true, canExport = true, canManageTags = false, signedIn = true, handle}) {
  const page = 'staff-member-intake.html';
  const dom = new JSDOM(read(page), {url: `https://renewal.test/${page}${query}`, runScripts: 'outside-only'});
  t.after(() => dom.window.close());
  const w = dom.window;
  const requests = [];
  const deliveries = [];
  let session = signedIn ? {user: {id: 'staff-one'}, access_token: 'staff-jwt'} : null;
  let authChanged;
  let deliveryPending = false;
  let csv;
  let filename;
  w.URL.createObjectURL = file => {
    csv = new Promise(resolve => {
      const reader = new w.FileReader();
      reader.onload = () => resolve(reader.result);
      reader.readAsText(file);
    });
    return 'blob:https://renewal.test/test-csv';
  };
  w.URL.revokeObjectURL = () => {};
  w.HTMLAnchorElement.prototype.click = function () { filename = this.download; };
  w.CHAMPION_LIFE_SUPABASE = {url: 'https://backend.test/', publishableKey: 'public-key'};
  w.fetch = async (url, options) => {
    deliveries.push({url, ...options});
    return {ok: true, json: async () => ({pending: deliveryPending})};
  };
  w.ChampionLifeAuth = {
    getSession: async () => session,
    client: {
      auth: {onAuthStateChange(fn) { authChanged = fn; }},
      async rpc(name, args) {
        assert.equal(name, 'staff_member_renewal');
        const request = JSON.parse(JSON.stringify(args));
        requests.push(request);
        if (request.p_action === 'organizations') {
          return {data: {organizations: [{
            id: org, name: 'Champion Life', can_approve: canApprove, can_export: canExport, can_manage_tags: canManageTags
          }]}};
        }
        assert.equal(request.p_org, org);
        return handle(request);
      }
    }
  };
  for (const script of ['outreach-staff-common', 'giving-utils', 'member-intake', 'staff-member-renewal']) {
    w.eval(read(`assets/js/${script}.js`));
  }
  await tick();
  return {
    root: w.document.getElementById('staff-member-renewal'), document: w.document, w, requests, deliveries,
    setDeliveryPending(value) { deliveryPending = value; },
    readCsv() { return csv; },
    exportedFilename() { return filename; },
    signOut() { session = null; authChanged('SIGNED_OUT', null); }
  };
}

function button(root, name) {
  return [...root.querySelectorAll('button')].find(element => element.textContent === name);
}

test('pending submission stays private; a reviewed diff approves its revision, then retries delivery separately', async t => {
  let approved = false;
  const h = await harness(t, {handle: ({p_action, p_payload}) => {
    if (p_action === 'approve') {
      assert.deepEqual(p_payload, {id, revision: 'review-version'});
      approved = true;
      return {data: {status: 'approved', household_id: household}};
    }
    assert.equal(p_action, 'queue');
    return {data: {submissions: [
      {id: pending, status: 'awaiting_confirmation', submitted_at: '2026-12-04T20:00:00Z', changes: review.changes,
        display_name: 'Awaiting household'},
      approved ? {...review, status: 'approved', household_id: household, invite_pending: true} : review
    ]}};
  }});
  const [confirmed, awaiting] = h.root.querySelectorAll('article');
  assert.match(confirmed.textContent, /Old value.*New value.*Staff review required.*Old name.*New name/s);
  assert.match(confirmed.textContent, /Add child · Fictional Child/);
  assert.match(awaiting.textContent, /Awaiting email confirmation/);
  assert.doesNotMatch(awaiting.textContent, /Awaiting household/);
  assert.equal(awaiting.querySelector('table, button'), null);
  assert.equal(h.deliveries.length, 0);
  h.setDeliveryPending(true);
  button(confirmed, 'Approve renewal').click();
  await tick();
  assert.match(h.root.textContent, /Renewal approved\. Account invitation delivery is pending/);
  assert.equal(h.root.querySelector('a[href^="/family-hub.html"]').getAttribute('href'), `/family-hub.html?household=${household}`);
  assert.equal(h.deliveries[0].url, 'https://backend.test/functions/v1/member-renewal');
  assert.equal(h.deliveries[0].headers.authorization, 'Bearer staff-jwt');
  assert.deepEqual(JSON.parse(h.deliveries[0].body), {action: 'deliver_invites', payload: {submission_id: id}});
  h.setDeliveryPending(false);
  button(h.root, 'Retry account invitation').click();
  await tick();
  assert.match(h.root.textContent, /Account invitation delivered/);
  assert.equal(h.requests.filter(request => request.p_action === 'approve').length, 1);
  assert.equal(button(h.root, 'Retry account invitation'), undefined);
});

test('a stale review cannot be approved again until the diff is refreshed', async t => {
  const h = await harness(t, {handle: ({p_action}) => p_action === 'queue'
    ? {data: {submissions: [review]}}
    : {error: {code: '40001', message: 'Sensitive debugging information'}, status: 409}});
  button(h.root, 'Approve renewal').click();
  await tick();
  assert.match(h.root.textContent, /Refresh the queue and review the latest changes/);
  assert.doesNotMatch(h.root.textContent, /Sensitive debugging information/);
  assert.equal(button(h.root, 'Approve renewal').disabled, true);
  button(h.root, 'Refresh').click();
  await tick();
  assert.equal(button(h.root, 'Approve renewal').disabled, false);
  assert.equal(h.deliveries.length, 0);
});

test('a matching conflict is visible and has no approval action', async t => {
  const h = await harness(t, {handle: () => ({data: {submissions: [
    {...review, changes: [], review_blocker: 'Child details require staff reconciliation'}
  ]}})});
  assert.match(h.root.textContent, /Needs resolution.*Child details require staff reconciliation/s);
  assert.equal(button(h.root, 'Approve renewal'), undefined);
});

test('authorized export uses the filters across report pages and fresh data', async t => {
  const reportData = [
    {id: member, first_name: '=Synthetic', last_name: 'Parent', household_id: household, household_name: 'Test Family',
      membership_status: 'Member', tags: [{id: 'tag-id', name: 'Welcome Team'}], fields: {baptism_date: '2021-04-02'}},
    {id: pending, first_name: 'Other', last_name: 'Person', tags: [{id: 'tag-id-2', name: 'Youth Team'}]}
  ];
  const h = await harness(t, {query: `?org=${org}&view=not-renewed`, handle: ({p_action, p_payload}) => {
    assert.ok(['report', 'report_export'].includes(p_action));
    return p_payload.after_id
      ? {data: {people: [reportData[1]]}}
      : {data: {people: [reportData[0]], next_cursor: member}};
  }});
  assert.match(h.root.textContent, /2 members not yet renewed/);
  const filter = h.root.querySelector('[name=field]');
  assert.ok(filter.querySelector('option[value=baptism_date]'));
  filter.value = 'tags';
  const search = h.root.querySelector('[name=search]');
  search.value = 'Welcome Team';
  search.dispatchEvent(new h.w.Event('input'));
  assert.match(h.root.textContent, /1 member not yet renewed/);
  assert.doesNotMatch(h.root.textContent, /Other Person/);
  reportData[0].email = 'updated@example.test';
  button(h.root, 'Export CSV').click();
  await tick();
  assert.equal(h.exportedFilename(), 'champion-life-not-yet-renewed-2026.csv');
  const csv = await h.readCsv();
  assert.match(csv, /"'=Synthetic Parent"/);
  assert.match(csv, /updated@example\.test/);
  assert.doesNotMatch(csv, /Other Person/);
  assert.equal(h.requests.filter(request => request.p_action === 'report').length, 2);
  assert.equal(h.requests.filter(request => request.p_action === 'report_export').length, 2);
});

test('form tags can be changed only by eligible staff using the canonical tag revision', async t => {
  const tag = {id, name: 'Welcome Team', department_name: 'Connect', member_renewal_option: false, revision: 2};
  const h = await harness(t, {query: '?view=form-tags', canManageTags: true, handle: ({p_action, p_payload}) => {
    if (p_action === 'tag_options') return {data: {tags: [tag]}};
    assert.equal(p_action, 'set_tag_option');
    assert.deepEqual(p_payload, {id, revision: 2, enabled: true});
    return {data: {...tag, member_renewal_option: true, revision: 3}};
  }});
  assert.match(h.root.textContent, /Form tags.*Connect.*Welcome Team/s);
  const checkbox = h.root.querySelector('input[type=checkbox]');
  const save = h.root.querySelector('button[aria-label="Save Welcome Team"]');
  assert.equal(checkbox.checked, false);
  assert.equal(save.disabled, true);
  checkbox.click();
  assert.equal(save.disabled, false);
  save.click();
  await tick();
  assert.match(h.root.textContent, /Saved/);
  assert.equal(save.disabled, true);

  const denied = await harness(t, {query: '?view=form-tags', handle: () => assert.fail('Read tag settings without authority')});
  assert.match(denied.root.textContent, /does not have access/);
});

test('read-only staff cannot approve or export, and sign-out removes the loaded diff', async t => {
  const queue = await harness(t, {canApprove: false, handle: () => ({data: {submissions: [review]}})});
  assert.match(queue.root.textContent, /Synthetic household/);
  assert.equal(button(queue.root, 'Approve renewal'), undefined);
  queue.signOut();
  assert.equal(queue.root.textContent, '');

  const report = await harness(t, {query: '?view=not-renewed', canExport: false, handle: () => ({data: {people: []}})});
  assert.equal(button(report.root, 'Export CSV'), undefined);

  const denied = await harness(t, {query: `?org=${household}`, handle: () => assert.fail('Unauthorized organization was queried')});
  assert.match(denied.root.textContent, /does not have access/);
  assert.equal(denied.requests.length, 1);
});
