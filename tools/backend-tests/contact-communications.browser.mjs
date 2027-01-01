// Synthetic staff, contacts and backend. No external traffic or database connection.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cp, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { buildSite, readTenantPreviewAssets } from '../site-build/build.mjs';
import { communicationsAssets, communicationsSurfaces } from '../site-build/contact-communications.mjs';

const repo = fileURLToPath(new URL('../../', import.meta.url));
const local = {
  CONTEXT: 'tenant-preview', TENANT_PREVIEW_SUPABASE_URL: 'http://127.0.0.1:54321',
  TENANT_PREVIEW_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_fixture', CONTACT_COMMUNICATIONS_ACCEPTANCE: 'true'
};
const person = '11111111-1111-4111-8111-111111111111';
const origin = 'http://127.0.0.1:4177';

function stubAuth(person) {
  const user = { id: 'staff', email: 'staff@example.test' };
  const organizations = ['church', 'ministry'].map(id => ({ id, slug: id, name: 'Fixture ' + id }));
  const grants = organizations.flatMap(o => ['people.read', 'finance.read', 'outreach.view'].map(permission =>
    ({ organization_id: o.id, permission })));
  const initial = [
    { id: 'a', action: 'manual', channel: 'text', body: 'Manual body', staff_name: 'Fixture Ada' },
    { id: 'b', action: 'workflow', channel: 'email', subject: 'Hello', body: 'Automated body', staff_name: 'Fixture Sam',
      is_workflow: true, workflow_key: 'guest-welcome' }
  ].map(item => ({ ...item, status: 'simulated', occurred_at: new Date().toISOString() }));
  const contact = { id: person, person_id: person, first_name: 'Sample', last_name: 'Contact' };
  const intake = { ...contact, raw_submission: {}, history: [], followup_task_id: 'task' };
  const history = {
    staff_name: 'Fixture Pat', entries: initial, tasks: [{ id: 'task', title: 'Call back' }],
    can_send: true, channels: ['text','email','video'], video_allowed: true, simulated: true
  };
  window.fixture = { history, requests: [], reads: [], user };
  const fixture = window.fixture;
  const client = { auth: { onAuthStateChange() {} }, async rpc(op, params) {
    switch (op) {
      case 'staff_workspace_context': return { data: { organizations, grants } };
      case 'tenant_configuration': return { data: {} };
      case 'people_workspace': return { data: params.p_action === 'detail' ? { person: contact } : [contact] };
      case 'serve_member': return { data: {} };
      case 'outreach_partner_workspace': return { data: params.p_action === 'detail' ? intake : [intake] };
      case 'guest_team_context': return { data: organizations };
      case 'guest_flow_dashboard': return { data: {
        guests: [{ ...contact, visit_classification: 'first' }],
        decisions: [{ id: 'decision', name: 'Sample Decision', person_id: person }], prayers: []
      } };
      case 'contact_communication_history': {
        fixture.reads.push(params);
        if (fixture.denied) return { error: { code: '42501' } };
        if (fixture.slow) await new Promise(resolve => { fixture.release = resolve; });
        return { data: structuredClone(history) };
      }
      case 'contact_communication_record': {
        fixture.requests.push(params);
        if (fixture.denied) return { error: { code: '42501' } };
        if (fixture.drop) { fixture.drop = false; throw Error('connection lost'); }
        if (fixture.videoBlocked) return { error: { code: '22023', message: 'Video requires the approved video channel' } };
        const entry = {
          id: params.p_request_id, channel: params.p_channel, action: params.p_action, staff_name: history.staff_name,
          subject: params.p_subject, workflow_key: params.p_workflow_key, occurred_at: new Date().toISOString(),
          body: params.p_body || history.entries.find(row => row.id === params.p_source_id)?.body, status: 'simulated'
        };
        history.entries.unshift(entry);
        return { data: { simulated: true, delivered: false, entry } };
      }
      default: throw Error('Unexpected operation ' + op);
    }
  }};
  window.ChampionLifeAuth = { client, getUser: async () => fixture.user, getSession: async () => ({ user: fixture.user }) };
}

test('staff communications acceptance', async t => {
  const root = await mkdtemp(path.join(tmpdir(), 'contact-communications-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const publicFiles = [...communicationsSurfaces, 'assets/js/supabase-config.js', 'staff-classroom-check-in.html',
    'classroom-check-in.html', 'kids.html', 'partner-platform.html'];
  const inputs = new Set([...await readTenantPreviewAssets(repo), ...publicFiles, ...communicationsAssets,
    'assets/css/staff-guests.css', 'tools/site-build/tenant-preview-files.json', 'config/platform/tenant-preview-sites.json',
    'config/platform/acceptance-targets.json']);
  for (const file of inputs) await cp(path.join(repo, file), path.join(root, file));
  await writeFile(path.join(root, 'tools/site-build/public-files.json'), JSON.stringify(publicFiles));
  const read = (dir, file) => readFile(path.join(dir, file), 'utf8');

  await t.test('no assets or altered pages on production, unrelated previews or unrequested builds', async () => {
    for (const env of [
      { CONTEXT: 'production', CONTACT_COMMUNICATIONS_ACCEPTANCE: 'true' },
      { CONTEXT: 'deploy-preview', CONTACT_COMMUNICATIONS_ACCEPTANCE: 'true', HEAD: 'other' },
      { ...local, CONTACT_COMMUNICATIONS_ACCEPTANCE: '' }
    ]) {
      const { output } = await buildSite({ root, env });
      for (const asset of communicationsAssets) await assert.rejects(read(output, asset), { code: 'ENOENT' });
      assert.equal(await read(output, 'staff-people.html'), await read(repo, 'staff-people.html'));
      if (env.CONTEXT === 'production') for (const file of publicFiles) assert.equal(await read(output, file), await read(repo, file));
    }
  });
  await t.test('hosted build requires explicit approval, exact origin and a reviewed non-production target', async () => {
    const branch = 'fixture';
    const target = 'rypmibgtfdynbxcrdtvc';
    const prime = 'https://deploy-preview-999--championlifechurch.netlify.app';
    const config = { branches: { [branch]: target }, denied: [], previewBuilds: { [branch]: {
      origin: prime, publishableKey: 'sb_publishable_fixture', contactCommunicationsAcceptance: true
    } } };
    const env = { HEAD: branch, CONTEXT: 'deploy-preview', NETLIFY: 'true', CONTACT_COMMUNICATIONS_ACCEPTANCE: 'true' };
    const save = () => writeFile(path.join(root, 'config/platform/acceptance-targets.json'), JSON.stringify(config));
    await save();
    let result = await buildSite({ root, env });
    await assert.rejects(read(result.output, communicationsAssets[0]), { code: 'ENOENT' });
    env.DEPLOY_PRIME_URL = prime;
    result = await buildSite({ root, env });
    assert.match(await read(result.output, 'staff-guests.html'), /contact-communications.js/);
    assert.doesNotMatch(await read(result.output, 'staff-classroom-check-in.html'), /contact-communications/);
    config.branches[branch] = 'aaaaaaaaaaaaaaaaaaaa';
    await save();
    await assert.rejects(buildSite({ root, env }), /approved GP acceptance project/);
    config.branches[branch] = target;
    config.denied.push(target);
    await save();
    await assert.rejects(buildSite({ root, env }), /approved GP acceptance project/);
  });
  const { output } = await buildSite({ root, env: local });
  const browser = await chromium.launch({ executablePath: process.env.TEST_CHROMIUM_BIN || undefined });
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 390, height: 900 }, serviceWorkers: 'block' });
  page.setDefaultTimeout(3500);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.hostname === 'cdn.jsdelivr.net') return route.fulfill({ contentType: 'text/javascript', body: '' });
    if (url.origin !== origin) {
      errors.push('Unexpected request ' + url.origin);
      return route.abort();
    }
    if (url.pathname === '/assets/js/champion-life-auth.js') return route.fulfill({
      contentType: 'text/javascript', body: '(' + stubAuth.toString() + ')(' + JSON.stringify(person) + ')'
    });
    return route.fulfill({ path: path.join(output, url.pathname) }).catch(() => route.abort());
  });
  const people = '/staff-people.html?org=ministry&person=' + person;
  const panel = page.locator('.contact-communications').first();
  const click = label => panel.getByRole('button', { name: label, exact: true }).click();
  const write = async value => {
    await panel.locator('textarea').fill(value);
    await panel.locator('[type=submit]').click();
    await panel.getByText('Simulation saved. Nothing was sent.', { exact: true }).waitFor();
  };
  const requests = () => page.evaluate(() => fixture.requests);
  await t.test('People shows sender, manual and automated history, typed actions and exact retries', async () => {
    await page.goto(origin + people);
    await panel.getByText('Past 30 days').waitFor();
    assert.match(await panel.innerText(), /Fixture Ada sent a text/);
    assert.match(await panel.innerText(), /Workflow · guest-welcome/);
    assert.match(await panel.innerText(), /Fixture Sam sent an email/);
    await click('Send text');
    await page.evaluate(() => { fixture.drop = true; });
    await panel.locator('textarea').fill('Sample text');
    await panel.locator('[type=submit]').click();
    await click('Retry same request');
    await panel.getByText('Sample text').waitFor();
    const [first, second] = await requests();
    assert.deepEqual(first, second);
    assert.equal(first.p_organization_id, 'ministry');
    assert.equal(first.p_person_id, person);
    assert.equal(Object.hasOwn(first, 'staff_name'), false);
    await click('Send email');
    await panel.getByLabel('Subject').fill('An update');
    await write('Sample email');
    await click('Send video');
    await panel.getByLabel('Video link').fill('http://example.test/video');
    assert.equal(await panel.getByLabel('Video link').evaluate(input => input.checkValidity()), false);
    await panel.getByLabel('Video link').fill('https://example.test/video');
    await panel.locator('[type=submit]').click();
    await panel.getByText('Fixture Pat sent a video (simulated)').waitFor();
    await click('Resend video');
    await panel.locator('[type=submit]').click();
    await panel.getByText('Fixture Pat resent a video (simulated)').waitFor();
    const rows = await requests();
    assert.equal(rows[2].p_subject, 'An update');
    assert.equal(rows[4].p_source_id, rows[3].p_request_id);
    assert.equal(rows[4].p_body, null);
    assert.equal(rows[4].p_channel, 'video');
    assert.equal(await page.evaluate(() => document.body.scrollWidth <= innerWidth), true);
  });
  await t.test('missing age proof or an ineligible channel removes all video actions, including workflow and resend', async () => {
    for (const approved of [false, undefined, true]) {
      await page.evaluate(approved => {
        fixture.history.video_allowed = approved;
        fixture.history.entries.find(item => item.id === 'b').media_hidden = true;
        fixture.history.channels = approved ? ['text', 'email'] : ['text', 'email', 'video'];
      }, approved);
      await click('Refresh history');
      await panel.getByRole('button', { name: 'Send video' }).waitFor({ state: 'detached' });
      assert.doesNotMatch(await panel.innerText(), /https:\/\/example.test\/video|Automated body|Hello/);
      await click('Trigger workflow');
      assert.equal(await panel.locator('option[value="video"], .cc-resend:text("video")').count(), 0);
      for (const channel of ['text','email']) assert.equal(await panel.locator('option[value="' + channel + '"]').count(), 1);
    }
    await click('Resend follow-up');
    assert.equal(await panel.locator('option[value="video"]').count(), 0);
    await write('Task reminder');
    assert.equal((await requests()).at(-1).p_task_id, 'task');
    await click('Send email');
    await page.evaluate(() => { fixture.videoBlocked = true; });
    await panel.locator('textarea').fill('https://example.test/clip.mp4');
    await panel.locator('[type=submit]').click();
    await panel.getByText(/Remove the video from this message/).waitFor();
    assert.equal(await panel.locator('li').getByText('https://example.test/clip.mp4').count(), 0);
  });
  await t.test('Guest and linked decision cards use simulated workflow actions only', async () => {
    await page.goto(origin + '/staff-guests.html');
    await panel.locator('summary').click();
    assert.equal(await page.locator('.contact-communications').count(), 2);
    assert.equal(await page.getByText('Send follow-up and Dream Track invite').count(), 0);
    await click('Trigger workflow');
    await write('Fixture invitation');
    const [row] = await requests();
    assert.equal(row.p_workflow_key, 'guest-follow-up');
    assert.equal(row.p_action, 'trigger');
    assert.equal(row.p_organization_id, 'church');
    assert.equal(await panel.evaluate(node => node.scrollWidth <= node.clientWidth), true);
    await page.evaluate(() => { fixture.denied = true; });
    await click('Refresh history');
    await panel.getByText(/Staff permission needed/).waitFor();
    assert.doesNotMatch(await panel.innerText(), /Fixture Sam|Send text/);
  });
  await t.test('Partner intake loads only for a linked contact and clears stale history after switching organization', async () => {
    await page.goto(origin + '/staff-outreach-partners.html');
    assert.equal(await page.locator('.contact-communications').count(), 0);
    await page.getByRole('button', { name: 'Review Intake' }).click();
    await click('Trigger workflow');
    await write('Partner message');
    assert.equal((await requests())[0].p_workflow_key, 'partner-follow-up');
    await page.evaluate(() => { fixture.slow = true; });
    await click('Refresh history');
    await page.waitForFunction(() => Boolean(fixture.release));
    await page.getByLabel('Organization').selectOption('ministry');
    await page.evaluate(() => fixture.release());
    assert.equal(await page.locator('.contact-communications').count(), 0);
    assert.doesNotMatch(await page.locator('body').innerText(), /Partner message/);
  });
  await t.test('read-only staff and session changes do not expose send actions or old contact details', async () => {
    await page.goto(origin + people);
    await click('Send text');
    await panel.locator('textarea').fill('No longer active');
    await page.evaluate(() => { fixture.user = { id: 'other' }; });
    await panel.locator('[type=submit]').click();
    await panel.getByText(/Staff permission needed/).waitFor();
    assert.equal((await requests()).length, 0);
    await page.evaluate(() => { fixture.user = { id: 'staff' }; fixture.history.can_send = false; });
    await click('Refresh history');
    await panel.getByText('Past 30 days').waitFor();
    assert.equal(await panel.getByRole('button').count(), 1);
    assert.match(await panel.innerText(), /Fixture Ada/);
  });
  await t.test('Kids Check-In, youth and member pages cannot mount the panel', async () => {
    assert.equal(await page.evaluate(() => {
      const parent = document.createElement('div');
      document.body.append(parent);
      const cfg = window.CHAMPION_LIFE_SUPABASE;
      window.CHAMPION_LIFE_SUPABASE = { ...cfg, url:'https://aaaaaaaaaaaaaaaaaaaa.supabase.co' };
      ContactCommunications.mount(parent, { org:'church', personId:'child', userId:'staff' });
      window.CHAMPION_LIFE_SUPABASE = cfg;
      for (const path of ['/kids.html', '/classroom-check-in.html', '/staff-classroom-check-in.html', '/youth.html', '/partner-platform.html']) {
        history.replaceState(null, '', path);
        ContactCommunications.mount(parent, { org:'church', personId:'child', userId:'staff' });
      }
      return parent.childElementCount;
    }), 0);
  });
  assert.deepEqual(errors, []);
});
