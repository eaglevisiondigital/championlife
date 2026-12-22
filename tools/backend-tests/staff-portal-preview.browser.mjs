// Exercise the deployed pages with fictional staff and intercepted requests.
// The browser may fetch only static files from this PR's isolated preview.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir, readFile } from 'node:fs/promises';
import { chromium } from 'playwright';
import * as registration from './fixtures/outreach-registration-ui.mjs';

const origin = process.env.STAFF_PREVIEW_ORIGIN;
assert.match(origin, /^https:\/\/deploy-preview-[1-9]\d*--championlifechurch\.netlify\.app$|^http:\/\/127\.0\.0\.1:\d+$/);
const dir = process.env.EVIDENCE_DIR;
await mkdir(dir, { recursive: true });
const sdk = await readFile(process.env.SUPABASE_SDK_PATH);
assert.equal(createHash('sha256').update(sdk).digest('hex'), '7e292638db9d08dad58ec85c3f00f7162bf6457f5c31ff3cbbedabf80721bc8d');
const config = '/assets/js/supabase-config.js';
const checked = new Set();
const scripts = ['serve-teams', 'staff-team-serving', 'staff-dream-track', 'staff-portal',
  'staff-sections', 'outreach-people', 'outreach-registration-staff'].map(name => '/assets/js/' + name + '.js');
scripts.push('/assets/css/staff-sections.css');
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
try {
  const context = await browser.newContext({ locale: 'en-US', timezoneId: 'America/Chicago', serviceWorkers: 'block' });
  const preview = await context.request.get(origin + config);
  assert.equal(preview.status(), 200);
  assert.match(await preview.text(), /window\.CHAMPION_LIFE_SUPABASE = null;/);
  const org = { id: '0922ef4d-aaad-45cf-821f-d109264e05e9', name: 'Example Church', slug: 'champion-life' };
  const sowgo = { id: '11111111-2222-4333-8444-555555555555', name: 'SowGo', slug: 'sowgo' };
  const team = { organization_id: org.id, organization_name: org.name, team_key: 'youth', team_name: 'Champion Youth' };
  const user = { id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', email: 'staff@example.invalid', role: 'authenticated' };
  const exp = Math.floor(Date.now() / 1000) + 3600;
  const part = data => Buffer.from(JSON.stringify(data)).toString('base64url');
  const session = {
    user, expires_at: exp, refresh_token: 'fixture', token_type: 'bearer',
    access_token: part({ alg: 'HS256', typ: 'JWT' }) + '.' + part({ sub: user.id, exp }) + '.fixture'
  };
  await context.addInitScript(({ origin, session }) => {
    if (window === window.top && location.origin === origin) {
      localStorage.setItem('sb-synthetic-auth-auth-token', JSON.stringify(session));
    }
  }, { origin, session });
  const at = '2026-12-20T12:34:56.123456+00:00';
  const backend = 'https://synthetic-auth.supabase.co';
  const raw = 'duplicate key value violates unique constraint "serve_service_types_name_idx"';
  const listCalls = [];
  const errors = [];
  let saveCalls = 0;
  let checkPeople = false;
  function reply(name, body) {
    const action = body.p_action;
    if (checkPeople) {
      if (name === 'staff_workspace_context') return { json: {
        organizations: [org, sowgo], grants: [org, sowgo].map(o => ({ organization_id: o.id, permission: 'people.read' }))
      } };
      if (name === 'people_workspace' && action === 'list') return { json: [] };
      if (name === 'outreach_registration_workspace' && ['campaigns', 'context', 'list'].includes(action)) {
        return { json: registration.response(name, body) };
      }
      if (name === 'outreach_registration_decisions') return { json: { decisions: [], totals: {} } };
    }
    if (name === 'staff_workspace_context') return { json: {
      organizations: [org], grants: [{ organization_id: org.id, permission: 'courses.manage' }]
    } };
    if (name === 'team_serving_workspace' && action === 'context') return { json: { teams: [team] } };
    if (name === 'team_serving_workspace' && action === 'list') {
      listCalls.push(body);
      if (listCalls.length === 1) return { status: 503, json: { code: 'P0001', message: 'private.schedule_list failed' } };
      return { json: { items: [{ person_name: 'Avery Example', role: 'Host', starts_at: '2027-01-03T16:00:00Z' }] } };
    }
    if (name === 'serve_teams_context') return { json: [org] };
    if (name === 'serve_teams' && action === 'snapshot') return { json: {
      config: { label: 'Serve Teams', time_zone: 'America/Chicago' }, can_admin: true,
      teams: [], plans: [], people: [], service_types: [{ id: 'service-1', name: 'Sunday morning' }], templates: []
    } };
    if (name === 'serve_teams' && action === 'save_service_type') {
      saveCalls++;
      return { status: 409, json: { code: '23505', message: raw } };
    }
    if (name === 'dream_track_admin' && action === 'list') return { json: {
      learners: [{ id: 'learner', name: 'Avery Example', email: 'learner@example.invalid', passed_lessons: 7, badge_awarded_at: at }],
      invites: [{ recipient_email: 'invite@example.invalid', status: 'pending', send_status: 'not_sent', resend_count: 0 }]
    } };
    if (name === 'dream_track_admin' && action === 'detail') return { json: {
      status: 'completed',
      lessons: [1, 2, 3].map(number => ({ number, title: 'Lesson ' + number, watched_percent: 100, mastered: 20, best_score: 100,
        status: 'completed', first_submitted_at: at, passed_at: at, last_activity: at })),
      completion: { meeting_completed_at: at, badge_awarded_at: at, online_completed_at: at },
      attempts: [{ lesson_number: 1, question_number: 2, submitted_value: 'Example', correct: true, submitted_at: at, resulting_mastery: 1 }],
      history: [{ created_at: at, actor_user_id: 'reviewer', action: 'final_meeting_changed', metadata: { previous_meeting_at: at } }]
    } };
    return { json: [] };
  }
  await context.route('**/*', async route => {
    const req = route.request();
    const url = new URL(req.url());
    if (url.origin === backend && url.pathname.startsWith('/rest/v1/rpc/')) {
      return route.fulfill(reply(url.pathname.split('/').at(-1), req.postDataJSON() || {}));
    }
    if (req.method() !== 'GET') return route.abort();
    if (url.href === 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2') return route.fulfill({ body: sdk, contentType: 'text/javascript' });
    if (url.origin !== origin) return route.abort();
    if (url.pathname === config) return route.fulfill({ contentType: 'text/javascript',
      body: 'window.CHAMPION_LIFE_SUPABASE=' + JSON.stringify({ url: backend, publishableKey: 'fictional' }) });
    if (scripts.includes(url.pathname)) {
      const response = await route.fetch();
      const file = await readFile(new URL('../..' + url.pathname, import.meta.url));
      if (file.equals(await response.body())) checked.add(url.pathname);
      return route.fulfill({ response });
    }
    return route.continue();
  });
  const page = await context.newPage();
  page.setDefaultTimeout(10000);
  page.on('pageerror', error => errors.push(error.message));
  const button = name => page.getByRole('button', { name, exact: true });
  async function capture(file) {
    const text = await page.locator('main').innerText();
    assert.doesNotMatch(text, /23505|unique constraint|private\.|P0001|2026-12-20T|not_sent/);
    await page.screenshot({ path: dir + '/' + file + '.png', fullPage: true });
    console.log(file, text);
  }
  await page.goto(origin + '/serve-teams.html?schedule=team');
  await button('Try again').waitFor();
  assert.equal(await page.locator('#serve-workspace [role=status]').innerText(), 'We could not load the schedule for Champion Youth.');
  await capture('schedule-error');
  await button('Try again').click();
  await page.getByText('Avery Example · Host').waitFor();
  assert.equal(listCalls.length, 2);
  assert.deepEqual(listCalls[0], listCalls[1]);
  await capture('schedule-recovered');
  await page.goto(origin + '/serve-teams.html');
  await button('Service setup').click();
  await page.getByText('Add a service type', { exact: true }).click();
  await page.getByLabel('Service type name').filter({ visible: true }).fill('Sunday morning');
  await button('Add service type').click();
  await page.getByText('A service type with this name already exists. Choose a different name.', { exact: true }).waitFor();
  assert.equal(saveCalls, 1);
  assert.ok(await button('Add service type').isEnabled());
  await capture('calendar-error');
  await page.goto(origin + '/staff-dream-track.html');
  await button('Review progress').waitFor();
  await capture('dream-track-lists');
  await button('Review progress').click();
  await page.getByText('Completion history').waitFor();
  const times = page.locator('#staff-dream-app time');
  assert.equal(await times.count(), 14);
  assert.ok((await times.allInnerTexts()).every(value => value === 'Dec 20, 2026, 6:34:56 AM CST'));
  await capture('dream-track-dates');
  checkPeople = true;
  const color = (selector, property = 'backgroundColor') =>
    page.locator(selector).first().evaluate((node, key) => getComputedStyle(node)[key], property);
  const navy = 'rgb(20, 44, 72)';
  const orange = 'rgb(230, 83, 19)';
  const church = 'rgb(16, 18, 20)';
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(origin + '/staff-people.html?org=' + sowgo.id);
  await page.locator('#staff-dock').waitFor();
  const organization = page.getByLabel('Organization', { exact: true });
  const dock = () => page.locator('#staff-dock a').evaluateAll(links => links.map(link => link.href));
  await page.locator('.staff-search').waitFor();
  const links = await dock();
  for (const owner of [sowgo, org, sowgo, org]) {
    if (await organization.inputValue() !== owner.id) await organization.selectOption(owner.id);
    await page.locator('.staff-search').waitFor();
    const outreach = owner === sowgo;
    const file = outreach ? 'sowgo-logo-light.png' : 'logo-gold.png';
    assert.equal(await page.locator('.portal-identity img').getAttribute('src'), '/assets/images/' + file);
    assert.equal(await color('body'), outreach ? 'rgb(241, 245, 250)' : church);
    // The existing button border transitions for 150 ms when the workspace loads.
    await page.waitForFunction(expected => {
      const search = document.querySelector('.staff-search button');
      return search && getComputedStyle(search).borderTopColor === expected;
    }, outreach ? orange : 'rgb(226, 190, 115)');
    assert.deepEqual(await dock(), links);
  }
  await capture('church-people');
  await page.goto(origin + '/staff-outreach-registration.html?campaign=' + registration.campaign);
  await page.locator('#staff-dock').waitFor();
  await page.locator('[data-decisions-section]').waitFor();
  assert.equal(await color('.registration-summary', 'borderTopColor'), orange);
  assert.equal(await color('.campaign-stat'), navy);
  assert.equal(await color('.campaign-stat strong', 'color'), orange);
  assert.equal(await color('[data-decisions-section]'), 'rgb(25, 28, 32)');
  await capture('sowgo-registration');
  await button('Add Walk-Up').click();
  await page.getByLabel('Primary Adult First Name').waitFor();
  assert.equal(await color('.campaign-form input'), 'rgb(255, 255, 255)');
  assert.equal(await color('.campaign-form label', 'color'), navy);
  assert.deepEqual([...checked].sort(), scripts.sort());
  assert.deepEqual(errors, []);
  console.log('Passed both failure paths, recovery, 14 dates and the People and Registration colors on', origin);
} finally {
  await browser.close();
}
