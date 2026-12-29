// Receipt rendering tests with synthetic rows. They do not test hosted RLS.
import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';

const read = path => readFileSync(new URL('../../' + path, import.meta.url), 'utf8');
const html = read('tenant-intake.html');
const script = read('assets/js/tenant-intake.js');
const origin = 'https://deploy-preview-242--championlifechurch.netlify.app';
const base = 'https://nlntehumnadomoianqxx.supabase.co';
const request = '11111111-2222-4333-8444-555555555555';
const flush = () => new Promise(resolve => setImmediate(resolve));

async function preview(t, { mode = 'lead', change = {}, search = '?request=' + request, user = true } = {}) {
  const dom = new JSDOM(html, { url: origin + '/tenant-intake' + search, runScripts: 'outside-only' });
  t.after(() => dom.window.close());
  const { window } = dom;
  const common = { organization_id: 'own', person_id: 'person' };
  const submission = { ...common, request_id: request, mode, submitted_at: '2026-12-01T00:00:00Z' };
  const tables = {
    organizations: { id: 'own', name: 'LOCKLIEL', slug: 'lockliel' },
    tenant_intake_submissions: submission,
    organization_people: { organization_id: 'own', id: 'person', first_name: 'Test', last_name: 'Preview', email: 'test@example.test' },
    organization_tags: { organization_id: 'own', id: 'tag', name: 'Lead', active: true },
    organization_person_tags: { ...common, tag_id: 'tag', active: true },
    tenant_donor_records: { ...submission, status: 'handoff_only' },
  };
  for (const [table, values] of Object.entries(change)) Object.assign(tables[table], values);
  const reads = [];
  window.CHAMPION_LIFE_SUPABASE = { url: base, publishableKey: 'sb_publishable_fixture' };
  window.supabase = { createClient: () => ({
    auth: {
      getUser: async () => ({ data: { user: user && { email: 'staff@example.test', email_confirmed_at: '2026-01-01' } } }),
      onAuthStateChange() {},
    },
    from(table) {
      const row = tables[table];
      reads.push(table);
      let match = true;
      return {
        select() { return this; },
        eq(key, value) { match &&= row[key] === value; return this; },
        in(key, values) { match &&= values.includes(row[key]); return this; },
        async single() { return { data: match ? row : null }; },
      };
    },
  }) };
  window.eval(script);
  await flush();
  return { window, doc: window.document, reads };
}

test('receipt requires an active Lead assignment to the same Person and organization', async t => {
  const { doc, reads } = await preview(t);
  assert.equal(doc.querySelector('h1').textContent, 'Lead delivered');
  assert(!reads.includes('tenant_donor_records'));
  for (const change of [
    { organization_person_tags: { active: false } }, { organization_tags: { active: false } },
    { organization_person_tags: { person_id: 'other' } }, { organization_people: { organization_id: 'other' } },
  ]) assert.equal((await preview(t, { change })).doc.querySelectorAll('dd').length, 0);
});

test('a donor receipt requires the entire submission key and handoff-only status', async t => {
  const mode = 'one_time';
  const { doc } = await preview(t, { mode });
  assert.equal(doc.querySelector('h1').textContent, 'Donor record delivered');
  assert.match(doc.querySelector('dl').textContent, /PaymentsDisabled/);
  for (const key of ['organization_id', 'person_id', 'mode', 'request_id', 'status']) {
    const denied = await preview(t, { mode, change: { tenant_donor_records: { [key]: 'different' } } });
    assert.equal(denied.doc.querySelectorAll('dd').length, 0);
    assert.equal(denied.doc.querySelector('dl').hidden, true);
  }
});

test('anonymous and ambiguous requests cannot read receipts', async t => {
  for (const options of [{ user: false }, { search: '?request=' + request + '&tenant=lockliel' },
    { search: '?tenant=lockliel&tenant=remnant-nation' }]) {
    const { doc, reads } = await preview(t, options);
    assert.deepEqual(reads, []);
    assert.equal(doc.querySelectorAll('dd').length, 0);
  }
});

test('one-time intake sends no session, never renders or opens a handoff', async t => {
  const { window, doc, reads } = await preview(t, { search: '?tenant=lockliel', user: false });
  const form = doc.querySelector('form');
  const calls = [];
  window.fetch = async (url, options) => {
    calls.push({ url, options });
    return { ok: true, json: async () => ({ accepted: true,
      request_id: JSON.parse(options.body).p_request, handoff: 'https://example.invalid/checkout' }) };
  };
  for (const [name, value] of Object.entries({ mode: 'one_time', first: 'Test', last: 'Preview', email: 'test@example.test' })) {
    form.elements.namedItem(name).value = value;
  }
  form.requestSubmit();
  await flush();
  assert.deepEqual(reads, []);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, base + '/rest/v1/rpc/submit_tenant_intake');
  assert.equal(calls[0].options.credentials, 'omit');
  assert.equal(calls[0].options.redirect, 'error');
  assert.deepEqual(Object.keys(calls[0].options.headers).sort(), ['apikey', 'content-type']);
  assert.equal(JSON.parse(calls[0].options.body).p_mode, 'one_time');
  assert.equal(doc.querySelector('h1').textContent, 'Intake accepted');
  assert(!doc.body.innerHTML.includes('example.invalid'));
  assert.equal(window.location.origin, origin);
});
