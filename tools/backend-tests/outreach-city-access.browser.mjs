// City access cases in Chromium against disposable PostgreSQL (PGlite).
// Auth subjects and household records are synthetic. An optional hosted preview
// supplies static assets only. All workspace RPCs stay inside the fixture.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';
import { chromium } from 'playwright';
import { outreachOperationalOrder } from './outreach-operational-fixture-order.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));
const preview = process.env.OUTREACH_PREVIEW_URL;
const origin = preview ? new URL(preview).origin : 'https://outreach-city.local.test';
const routeFor = id => `${origin}/staff-outreach-registration.html?campaign=${id}`;
const db = new PGlite();
const load = async file => db.exec(await readFile(path.join(root, file), 'utf8'));
const query = (sql, parameters) => db.query(sql, parameters);
const value = async (sql, parameters) => (await query(sql, parameters)).rows[0].value;
const assignments = ['view', 'registration.view', 'registration.manage', 'registration.export', 'checkin.manage'];
const fullCampaign = [...assignments, 'team.view', 'team.manage', 'team.export', 'travel.view', 'travel.manage', 'travel.export'];
const subjects = {
  coordinator: { id: randomUUID(), email: 'champion-life-coordinator@example.test', name: 'Champion Life coordinator' },
  partner: { id: randomUUID(), email: 'minden-partner@example.test', name: 'Minden partner' },
  leader: { id: randomUUID(), email: 'huntsville-leader@example.test', name: 'Huntsville local leader' },
};

async function loadSchema() {
  await load('tools/backend-tests/fixtures/supabase-test-bootstrap.sql');
  await db.exec('alter table auth.users add column banned_until timestamptz, add column deleted_at timestamptz');
  await load('supabase/bootstrap/automatic-rls.sql');
  for (const migration of outreachOperationalOrder) await load(`supabase/migrations/${migration}`);
  await load('supabase/release/dream-track-v1-forward-candidate.sql');
  await load('supabase/migrations/20261117190320_outreach_volunteer_applications_v1.sql');
  await load('supabase/migrations/20261117191223_outreach_volunteer_review_list_fix.sql');
  for (const release of [
    'outreach-team-travel-v1-forward-candidate.sql',
    'outreach-staff-access-v1-forward-candidate.sql',
    'outreach-prechecklist-v1-forward-candidate.sql',
    'outreach-bessemer-campaign-forward-candidate.sql',
    'outreach-city-access-forward-candidate.sql',
  ]) await load(`supabase/release/${release}`);
}

async function seed() {
  const championLife = await value("select id as value from public.organizations where slug='champion-life'");
  const huntsville = await value("select id as value from public.outreach_campaigns where code='huntsville_al_2026'");
  const minden = await value("select id as value from public.outreach_campaigns where code='minden_la_2026'");
  const bessemer = await value("select id as value from public.outreach_campaigns where code='bessemer_al_2026'");
  await query(`insert into public.outreach_registration_settings(campaign_id,public_slug)
    values($1,'minden-2026')`, [minden]);
  for (const subject of Object.values(subjects)) {
    await query('insert into auth.users(id,email,email_confirmed_at) values($1,$2,now())', [subject.id, subject.email]);
  }
  await query(`insert into public.organization_staff_directory(organization_id,user_id,display_name)
    values($1,$2,$3)`, [championLife, subjects.coordinator.id, subjects.coordinator.name]);
  for (const [subject, campaign, role] of [
    [subjects.coordinator, huntsville, 'outreach_coordinator'],
    [subjects.coordinator, minden, 'outreach_coordinator'],
    [subjects.partner, minden, 'outreach_coordinator'],
    [subjects.leader, huntsville, 'local_leader'],
  ]) {
    await query(`insert into public.outreach_campaign_assignments(campaign_id,user_id,role_key,capabilities,reason)
      values($1,$2,$3,$4,'Synthetic city scope scenario')`,
    [campaign, subject.id, role, subject === subjects.leader ? fullCampaign : assignments]);
  }

  const markers = new Map([[huntsville, 'FixtureHuntsville'], [minden, 'FixtureMinden'], [bessemer, 'FixtureBessemer']]);
  for (const campaign of [huntsville, minden]) {
    const marker = markers.get(campaign);
    await query(`insert into public.outreach_event_registrations
      (campaign_id,organization_id,request_key,request_snapshot,first_name,last_name,email,phone,source)
      select id,organization_id,$2,'{}',$3,'Household',$4,'+15555550100','public'
      from public.outreach_campaigns where id=$1`, [campaign, randomUUID(), marker, `${marker.toLowerCase()}@example.test`]);
  }
  await query(`insert into public.outreach_registrations(first_name,last_name,email,phone,decision,consent,source)
    values($1,'Household','fixture-bessemer@example.test','+15555550100','salvation',true,'bessemer_al_2026')`, [markers.get(bessemer)]);
  return { huntsville, minden, bessemer, markers };
}

// Only calls made by the registration page are routed to the real local functions.
const rpc = new Map([
  ['outreach_city_scope', [['p_campaign'], 'select public.outreach_city_scope($1) as value']],
  ['outreach_registration_workspace', [['p_action', 'p_campaign', 'p_payload'], 'select public.outreach_registration_workspace($1,$2,$3) as value']],
  ['outreach_decision_registration_roster', [['p_campaign', 'p_search', 'p_offset'], 'select public.outreach_decision_registration_roster($1,$2,$3) as value']],
  ['outreach_team_workspace', [['p_action', 'p_campaign', 'p_payload'], 'select public.outreach_team_workspace($1,$2,$3) as value']],
  ['outreach_prechecklist_workspace', [['p_action', 'p_campaign', 'p_submission'], 'select public.outreach_prechecklist_workspace($1,$2,$3) as value']],
  ['outreach_prechecklist_setup', [['p_action', 'p_campaign', 'p_payload'], 'select public.outreach_prechecklist_setup($1,$2,$3) as value']],
]);
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png' };

async function as(subject) {
  await db.exec('reset role');
  await query("select set_config('request.jwt.claim.sub',$1,false)", [subject.id]);
  await db.exec('set role authenticated');
}

async function scenario(browser, subject, run) {
  await as(subject);
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const calls = [];
  const pageErrors = [];
  const unexpected = [];
  try {
    await context.route('**/*', async route => {
      const url = new URL(route.request().url());
      if (url.hostname === 'cdn.jsdelivr.net') return route.fulfill({ contentType: types['.js'], body: '' });
      if (url.origin !== origin) {
        unexpected.push(url.href);
        return route.abort();
      }
      if (url.pathname === '/fixture-rpc') {
        const { name, args } = route.request().postDataJSON();
        const definition = rpc.get(name);
        if (!definition) {
          unexpected.push(name);
          return route.fulfill({ json: { error: { message: 'Unexpected fixture RPC' } } });
        }
        const [parameters, sql] = definition;
        let result;
        try {
          result = { data: await value(sql, parameters.map(key => args?.[key] ?? null)) };
        } catch (error) {
          result = { error: { code: error.code, message: error.message } };
        }
        calls.push({ name, args, result });
        return route.fulfill({ json: result });
      }
      if (url.pathname === '/assets/js/champion-life-auth.js') {
        return route.fulfill({ contentType: types['.js'], body: `
          const fixtureUser = ${JSON.stringify({ id: subject.id, email: subject.email })};
          window.ChampionLifeAuth = {
            getUser: async () => fixtureUser,
            client: { auth: { onAuthStateChange() {} }, rpc: async (name,args) =>
              (await fetch('/fixture-rpc', { method: 'POST', headers: { 'Content-Type':'application/json' },
                body: JSON.stringify({name,args}) })).json() },
          };
        ` });
      }
      if (preview) {
        const staticAsset = url.pathname === '/staff-outreach-registration.html' || url.pathname.startsWith('/assets/');
        if (route.request().method() === 'GET' && staticAsset) return route.continue();
        unexpected.push(url.pathname);
        return route.abort();
      }
      const file = path.resolve(root, `.${url.pathname}`);
      if (!file.startsWith(root)) return route.abort();
      try {
        return route.fulfill({ contentType: types[path.extname(file)] ?? 'application/octet-stream', body: await readFile(file) });
      } catch (error) {
        if (error.code !== 'ENOENT') throw error;
        return route.fulfill({ status: 404, body: 'Not found' });
      }
    });
    const page = await context.newPage();
    page.setDefaultTimeout(10000);
    page.on('pageerror', error => pageErrors.push(error.message));
    const city = page.getByRole('combobox', { name: 'Outreach city', exact: true });
    await run(page, city, calls);
    assert.deepEqual(pageErrors, [], `${subject.name} browser errors`);
    assert.deepEqual(unexpected, [], `${subject.name} unexpected requests`);
  } finally {
    await context.close();
  }
}

async function showOnly(page, active, markers) {
  await page.getByRole('heading', { name: `${markers.get(active)} Household`, exact: true }).waitFor();
  for (const [other, marker] of markers) {
    if (other !== active) assert.equal(await page.getByText(marker, { exact: false }).count(), 0);
  }
  assert.equal(new URL(page.url()).searchParams.get('campaign'), active);
}

async function denyForeign(page, campaign, calls, markers) {
  const index = calls.length;
  await page.goto(routeFor(campaign));
  await page.getByRole('heading', { name: 'Registration Access Unavailable', exact: true }).waitFor();
  assert.ok(calls.slice(index).some(call => call.name === 'outreach_registration_workspace'
    && call.args.p_campaign === campaign && call.result.error?.code === '42501'));
  for (const marker of markers.values()) assert.equal(await page.getByText(marker, { exact: false }).count(), 0);
}

async function assertAssignmentScope(subject, campaigns, canSwitch) {
  await as(subject);
  const data = await value(rpc.get('outreach_city_scope')[1], [null]);
  assert.deepEqual(new Set(data.campaigns.map(campaign => campaign.id)), new Set(campaigns));
  assert.equal(data.can_switch, canSwitch);
}

let browser;
try {
  await loadSchema();
  const { huntsville, minden, bessemer, markers } = await seed();
  const executablePath = process.env.OUTREACH_BROWSER_EXECUTABLE;
  browser = await chromium.launch({ headless: true, ...(executablePath ? { executablePath } : { channel: 'chrome' }) });

  await assertAssignmentScope(subjects.coordinator, [huntsville, minden], true);
  await scenario(browser, subjects.coordinator, async (page, city) => {
    await page.goto(routeFor(huntsville));
    await showOnly(page, huntsville, markers);
    await city.waitFor();
    const values = await city.locator('option:enabled').evaluateAll(options => options.map(option => option.value));
    assert.deepEqual(new Set(values), new Set([huntsville, minden]));
    assert.equal(await city.inputValue(), huntsville);
    await city.selectOption(minden);
    await showOnly(page, minden, markers);
    assert.equal(await city.inputValue(), minden);
    await city.selectOption(huntsville);
    await showOnly(page, huntsville, markers);
  });
  console.log('PASS Champion Life coordinator switches Huntsville → Minden → Huntsville and each workspace displays only its own household.');

  await assertAssignmentScope(subjects.partner, [minden], false);
  await scenario(browser, subjects.partner, async (page, city, calls) => {
    await page.goto(routeFor(minden));
    await showOnly(page, minden, markers);
    await page.getByText('Outreach city: Minden', { exact: true }).waitFor();
    assert.equal(await city.count(), 0);
    await denyForeign(page, huntsville, calls, markers);
    await denyForeign(page, bessemer, calls, markers);
  });
  console.log('PASS Minden partner has no switcher and direct Huntsville and Bessemer workspace requests are denied by SQL.');

  await assertAssignmentScope(subjects.leader, [huntsville], false);
  await scenario(browser, subjects.leader, async (page, city, calls) => {
    await page.goto(routeFor(huntsville));
    await showOnly(page, huntsville, markers);
    await page.getByText(/^Outreach city: (Huntsville|Madison)(\b|$)/).waitFor();
    assert.equal(await city.count(), 0);
    await denyForeign(page, minden, calls, markers);
    await denyForeign(page, bessemer, calls, markers);
  });
  console.log('PASS Huntsville local leader is Huntsville-only, with direct Minden and Bessemer workspace requests denied by SQL.');
  console.log(`Static assets: ${preview ? origin : 'local source'}. Auth and database: disposable fixtures.`);
} finally {
  await browser?.close();
  await db.close();
}
