import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';
import { JSDOM } from 'jsdom';

const read = file => readFileSync(new URL(`../../${file}`, import.meta.url), 'utf8');
const path = 'assets/js/outreach-registration-workbooks.js';
const windowFixture = {};
runInNewContext(read(path), { window: windowFixture, TextEncoder });
const workbooks = windowFixture.OutreachRegistrationWorkbooks;
const campaign = '031beee0-42a4-4000-8000-000000000001';
const fixture = { campaign_id: campaign, campaign_name: 'Minden & Friends', campaign_slug: 'minden-2026' };
const householdReport = {
  ...fixture,
  totals: { families: 2, adults: 1, teens: 1, kids: 1, teens_by_age: { 13: 1 }, kids_by_age: { 0: 1 } },
  households: [
    { adults: ['=Example Adult'], teens: ['Example Teen'], kids: ['Example Infant'], email: 'example@example.test',
      phone: '+15555550100', address: '1 Example Street\nMinden, LA', waiver_signed: true, attendance: false },
    { adults: [], teens: [], kids: [], primary_name: 'Primary Without Attendees', waiver_signed: null, attendance: null }
  ]
};
const individualReport = {
  ...fixture,
  individuals: [
    { name: 'Example Infant', age: 0 },
    { name: 'Primary Without Attendees', email: 'sample@example.test', phone: '+15555550101', address: '1 Sample Street',
      follow_up_notes: 'Contact after event & confirm next steps.' }
  ]
};

function unpack(workbook) {
  const bytes = Buffer.from(workbook.bytes);
  const end = bytes.length - 22;
  assert.equal(bytes.readUInt32LE(end), 0x06054b50);
  const count = bytes.readUInt16LE(end + 10);
  let cursor = bytes.readUInt32LE(end + 16);
  const files = new Map();
  for (let index = 0; index < count; index++) {
    assert.equal(bytes.readUInt32LE(cursor), 0x02014b50);
    assert.equal(bytes.readUInt16LE(cursor + 10), 0);
    const nameLength = bytes.readUInt16LE(cursor + 28);
    const extraLength = bytes.readUInt16LE(cursor + 30);
    const commentLength = bytes.readUInt16LE(cursor + 32);
    const name = bytes.toString('utf8', cursor + 46, cursor + 46 + nameLength);
    const local = bytes.readUInt32LE(cursor + 42);
    assert.equal(bytes.readUInt32LE(local), 0x04034b50);
    const start = local + 30 + bytes.readUInt16LE(local + 26) + bytes.readUInt16LE(local + 28);
    files.set(name, bytes.toString('utf8', start, start + bytes.readUInt32LE(cursor + 24)));
    cursor += 46 + nameLength + extraLength + commentLength;
  }
  assert.equal(cursor, end);
  assert.ok(files.has('[Content_Types].xml') && files.has('_rels/.rels') && files.has('xl/styles.xml'));
  return files;
}

function sheet(t, workbook, expectedName) {
  const files = unpack(workbook);
  const contents = name => {
    const dom = new JSDOM(files.get(name), { contentType: 'application/xml' });
    t.after(() => dom.window.close());
    return dom.window.document;
  };
  assert.equal(contents('xl/workbook.xml').querySelector('sheet').getAttribute('name'), expectedName);
  const doc = contents('xl/worksheets/sheet1.xml');
  assert.equal(doc.querySelector('f'), null);
  return { cell: address => doc.querySelector(`c[r="${address}"]`), text: address => doc.querySelector(`c[r="${address}"]`)?.textContent };
}

test('pre-registration XLSX contains a numeric summary and four rows for each family', t => {
  const workbook = workbooks.build('households', householdReport);
  assert.equal(workbook.filename, 'minden-2026-pre-registration-list.xlsx');
  const { cell, text } = sheet(t, workbook, 'Pre-Registration List');
  assert.equal(text('A1'), 'Minden & Friends — Pre-Registration List');
  assert.deepEqual(['A', 'B', 'C', 'D'].map(column => text(column + '2')), ['Families', 'Adults', 'Teens', 'Kids']);
  assert.deepEqual(['A', 'B', 'C', 'D'].map(column => cell(column + '3').querySelector('v').textContent), ['2', '1', '1', '1']);
  assert.equal(text('B4'), '13: 1');
  assert.equal(text('D4'), '0: 1');
  assert.equal(text('B6'), '=Example Adult');
  assert.equal(cell('B6').getAttribute('t'), 'inlineStr');
  assert.equal(text('D6'), 'Example Teen\nExample Infant');
  assert.equal(text('D7'), '+15555550100');
  assert.equal(text('B8'), '1 Example Street\nMinden, LA');
  assert.equal(text('B9'), 'Yes');
  assert.equal(text('D9'), 'No');
  assert.equal(text('A11'), 'Primary contact');
  assert.equal(text('B11'), 'Primary Without Attendees');
  assert.equal(text('B14'), '');
  assert.equal(text('D14'), 'Not Known');
});

test('follow-up XLSX groups the four contact fields on line one and leaves unknown fields blank', t => {
  const workbook = workbooks.build('individuals', individualReport);
  assert.equal(workbook.filename, 'minden-2026-follow-up-list.xlsx');
  const { cell, text } = sheet(t, workbook, 'Follow-Up List');
  assert.deepEqual(['A', 'C', 'E', 'G'].map(column => text(column + '3')), ['Name', 'Age', 'Email', 'Phone']);
  assert.equal(cell('D3').querySelector('v').textContent, '0');
  assert.equal(text('F3'), '');
  assert.equal(text('A4'), 'Address');
  assert.equal(text('B6'), 'Primary Without Attendees');
  assert.equal(text('D6'), '');
  assert.equal(text('F6'), 'sample@example.test');
  assert.equal(text('H6'), '+15555550101');
  assert.equal(text('B7'), '1 Sample Street');
  assert.equal(text('B8'), '');
  assert.equal(text('B9'), 'Contact after event & confirm next steps.');
});

const tick = () => new Promise(resolve => setTimeout(resolve, 0));
async function dashboard(t, { capabilities, exportResult }) {
  const dom = new JSDOM(read('staff-outreach-registration.html'), {
    url: `https://outreach.test/staff-outreach-registration.html?campaign=${campaign}`,
    runScripts: 'outside-only'
  });
  t.after(() => dom.window.close());
  const { window } = dom;
  const calls = [];
  const downloads = [];
  window.TextEncoder = TextEncoder;
  window.ChampionLifeAuth = {
    getUser: async () => ({ id: 'synthetic-staff' }),
    client: { auth: { onAuthStateChange() {} }, async rpc(name, args) {
      if (name === 'outreach_registration_exports') {
        calls.push(args);
        return { data: await exportResult() };
      }
      if (name === 'outreach_team_workspace') return { data: null };
      if (args.p_action === 'context') return { data: { name: fixture.campaign_name, capabilities, config: {} } };
      if (args.p_action === 'list') return { data: { summary: {}, registrations: [] } };
      throw Error(`Unexpected RPC ${name}`);
    } }
  };
  for (const script of ['outreach-staff-common.js', 'outreach-registration-form.js', 'outreach-registration-workbooks.js']) {
    window.eval(read(`assets/js/${script}`));
  }
  window.OutreachRegistrationForm.download = (bytes, mime, filename) => downloads.push({ bytes, mime, filename });
  window.eval(read('assets/js/outreach-registration-staff.js'));
  await tick();
  const button = text => [...window.document.querySelectorAll('button')].find(candidate => candidate.textContent === text);
  return { window, calls, downloads, button };
}

test('both workbook actions require export scope and request only the current campaign and kind', async t => {
  const readOnly = await dashboard(t, { capabilities: ['registration.view'] });
  assert.equal(readOnly.button('Export Pre-Registration List'), undefined);
  assert.equal(readOnly.button('Export Follow-Up List'), undefined);
  const exporter = await dashboard(t, { capabilities: ['registration.view', 'registration.export'], exportResult: () => individualReport });
  assert.ok(exporter.button('Export CSV') && exporter.button('Print Backup Roster'));
  exporter.button('Export Follow-Up List').click();
  await tick();
  assert.deepEqual(JSON.parse(JSON.stringify(exporter.calls)), [{ p_campaign: campaign, p_kind: 'individuals' }]);
  assert.equal(exporter.downloads[0].mime, workbooks.mime);
  assert.equal(exporter.downloads[0].filename, 'minden-2026-follow-up-list.xlsx');
});

test('foreign and stale workbook responses cannot download', async t => {
  const capabilities = ['registration.view', 'registration.export'];
  const foreign = await dashboard(t, { capabilities, exportResult: () => ({ ...householdReport, campaign_id: 'foreign-city' }) });
  foreign.button('Export Pre-Registration List').click();
  await tick();
  assert.equal(foreign.downloads.length, 0);
  assert.match(foreign.window.document.querySelector('[role="alert"]').textContent, /could not be loaded/);

  let respond;
  const stale = await dashboard(t, { capabilities, exportResult: () => new Promise(resolve => { respond = resolve; }) });
  stale.button('Export Pre-Registration List').click();
  stale.window.dispatchEvent(new stale.window.PageTransitionEvent('pagehide'));
  respond(householdReport);
  await tick();
  assert.equal(stale.downloads.length, 0);
});
