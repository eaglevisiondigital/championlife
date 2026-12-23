// Chromium reads the real account page and assets from this checkout.
// Each profile gets a fresh context, fictional identity and intercepted RPCs.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir, readFile } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { chromium } from 'playwright';

const origin = 'https://member.example.test';
const home = '/account/champion-life/home';
const backend = 'https://synthetic-auth.supabase.co';
const root = new URL('../../', import.meta.url);
const sdk = await readFile(process.env.SUPABASE_SDK_PATH);
assert.equal(createHash('sha256').update(sdk).digest('hex'), '7e292638db9d08dad58ec85c3f00f7162bf6457f5c31ff3cbbedabf80721bc8d');
const youthLogo = '/brand-assets/champion-life/youth/champion-youth-logo.jpg';
const youthJpg = await readFile(new URL('.' + youthLogo, root));
assert.equal(createHash('sha256').update(youthJpg).digest('hex'), '50fbeb2e12b30933d4382777c4856063e9ad2fe4e8335ade434b9d9798776752');
const kidsLogo = '/brand-assets/champion-life/kids/champion-kids-logo-crown-color.jpg';
const kidsJpg = await readFile(new URL('.' + kidsLogo, root));
assert.equal(createHash('sha256').update(kidsJpg).digest('hex'), '7c86029e241adef5f6ee8684205bbd7cd92c1ad44e37d8980369cce177348a03');
const evidence = process.env.EVIDENCE_DIR;
if (evidence) await mkdir(evidence, { recursive: true });
const types = {
  '.js': 'text/javascript', '.html': 'text/html', '.css': 'text/css',
  '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.woff2': 'font/woff2',
};
const org = { id: '0922ef4d-aaad-45cf-821f-d109264e05e9', slug: 'champion-life', name: 'Champion Life' };
const minden = { id: 'd26b8337-d215-42d3-ac3b-c771f7f07db7', slug: 'minden-2026' };
const user = {
  id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', email: 'jordan@example.invalid',
  email_confirmed_at: '2026-12-07T00:00:00Z', role: 'authenticated', aud: 'authenticated',
};
const now = new Date('2026-12-22T17:00:00Z');
const exp = now.getTime() / 1000 + 3600;
const part = value => Buffer.from(JSON.stringify(value)).toString('base64url');
const session = {
  user, expires_at: exp, refresh_token: 'fixture', token_type: 'bearer',
  access_token: part({ alg: 'HS256', typ: 'JWT' }) + '.' + part({ sub: user.id, exp }) + '.fixture',
};

const personal = 'My Champion Life';
const family = 'Family Hub';
const classrooms = 'Kids Check-In and Classrooms';
const staff = { follow_up: true, outreach_registration: true };
const profiles = [
  { name: 'member', sections: [personal] },
  { name: 'children', dashboards: ['family-hub'], sections: [personal, family, 'Kids'] },
  { name: 'spouse', dashboards: ['family-hub'], sections: [personal, family] },
  { name: 'linked-spouse', dashboards: ['family-hub'], sections: [personal, family] },
  { name: 'connect', dashboards: ['connect-follow-up'], features: { guest_team: true },
    sections: [personal, 'Connect Team'] },
  { name: 'staff', dashboards: ['connect-follow-up'], features: staff, grants: ['people.read'],
    sections: [personal, 'Outreach', 'Connect Team', 'People'] },
  { name: 'finance', dashboards: ['connect-follow-up'], features: { ...staff, outreach_finance: true },
    grants: ['people.read', 'outreach.view', 'finance.read'],
    sections: [personal, 'Outreach', 'Connect Team', 'Partner Care', 'Giving and Finance', 'People'] },
  { name: 'kids-team', dashboards: ['kids'], features: { classroom_role: 'admin' },
    sections: [personal, 'Kids', classrooms] },
  { name: 'youth-team', dashboards: ['serve-teams'], sections: [personal, 'Youth'] },
];

function fixtures({ name, dashboards = [], features = {}, grants = [] }) {
  const selfOnly = name === 'linked-spouse';
  const spouse = { first_name: 'Alex', last_name: 'Example', email: 'alex@example.invalid' };
  const viewer = { id: 'viewer', first_name: 'Jordan', last_name: 'Example', email: user.email,
    is_viewer: true, relationship: 'adult', serving: [], events: [] };
  const other = name === 'spouse'
    ? { ...spouse, id: 'spouse', is_viewer: false, relationship: 'adult', events: [],
      serving: [{ area_name: 'Welcome', starts_at: '2027-01-03T16:00:00Z', role: 'Host' }] }
    : { id: 'child', first_name: 'Riley', last_name: 'Example', is_viewer: false, relationship: 'child',
      events: [{ key: 'registered-event', name: 'Winter art class', starts_at: '2027-01-05T22:00:00Z',
        ends_at: '2027-01-05T23:00:00Z', time_zone: 'America/Chicago' }],
      serving: [{ area_name: 'Music', starts_at: '2027-01-03T16:00:00Z', role: 'Singer' }] };
  // One assignment appears in both the household feed and the child's schedule.
  const upcoming = [
    { person_name: 'Jordan Example', team_name: 'Ushers', position_name: 'Greeter', service_name: 'New Year',
      starts_at: '2027-01-01T02:00:00Z', time_zone: 'America/Chicago', state: 'pending' },
    { person_name: 'Riley Example', team_name: 'Music', position_name: 'Singer',
      starts_at: '2027-01-03T16:00:00Z', state: 'confirmed' },
  ];
  return {
    tenant_account_home_access: {
      dashboard_ids: ['church', 'my-account', ...dashboards], organization_id: org.id,
      finance: { personal: true }, features, groups: [], serving_teams: [],
    },
    family_hub: dashboards.includes('family-hub') ? [{
      id: 'family', name: 'Example family', organization_id: org.id, family_hub_eligible: true,
      // The linked spouse qualifies without exposing other household members or their schedules.
      is_family_manager: !selfOnly, ...(!selfOnly && { giving_totals: [] }),
      members: selfOnly ? [viewer] : [viewer, other], upcoming_serving: name === 'children' ? upcoming : [],
    }] : [],
    classroom_checkin_family: { households: [] },
    partner_platform_context: [],
    serve_member_context: [],
    serve_teams_context: [],
    team_serving_workspace: { teams: name === 'youth-team' ? [{
      organization_id: org.id, organization_name: org.name, team_key: 'youth', team_name: 'Champion Youth', can_manage: false,
    }] : [] },
    outreach_volunteer_workspace: [],
    staff_workspace_context: {
      organizations: [org], grants: grants.map(permission => ({ permission, organization_id: org.id, department_ids: null })),
    },
    guest_team_context: features.guest_team ? [org] : [],
    outreach_registration_workspace: features.outreach_registration
      ? [{ id: name === 'finance' ? minden.id : 'event', organization_id: org.id }] : [],
    classroom_checkin_context: features.classroom_role ? [{ ...org, role: 'admin' }] : [],
    classroom_teacher_resources: features.classroom_role ? [{ id: 'room', organization_id: org.id, name: 'Preschool' }] : [],
  };
}

async function intercept(context, profile, errors) {
  const replies = fixtures(profile);
  await context.addInitScript(({ origin, home, session }) => {
    if (window === window.top && location.origin === origin && location.pathname === home) {
      localStorage.setItem('sb-synthetic-auth-auth-token', JSON.stringify(session));
    }
  }, { origin, home, session });
  await context.route('**/*', async route => {
    const request = route.request();
    const url = new URL(request.url());
    const method = request.method();
    if (url.origin === backend && request.headers().authorization === 'Bearer ' + session.access_token) {
      if (url.pathname.startsWith('/storage/v1/')) {
        // Some SDK versions check object metadata with GET instead of HEAD.
        if (profile.name !== 'finance' || !(method === 'HEAD' ||
            (method === 'GET' && url.pathname.includes('/object/info/')))) errors.push('Unexpected storage request');
        return route.fulfill({ status: 403, json: { message: 'Access denied' } });
      }
      if (method === 'GET' && url.pathname === '/rest/v1/outreach_registrations') {
        assert.equal(url.searchParams.get('user_id'), 'eq.' + user.id);
        assert.equal(url.searchParams.get('select'), 'source');
        return route.fulfill({ json: [] });
      }
      if (method === 'GET' && url.pathname === '/auth/v1/user') return route.fulfill({ json: user });
      if (method === 'POST' && url.pathname.startsWith('/rest/v1/rpc/')) {
        const name = url.pathname.split('/').pop();
        if (name === 'tenant_account_home_access' && request.postDataJSON().p_slug !== org.slug) errors.push('Wrong organization');
        if (name === 'team_serving_workspace' && request.postDataJSON().p_action !== 'context') {
          const { p_action, p_org, p_team } = request.postDataJSON();
          if (profile.name !== 'youth-team' || p_action !== 'list' || p_org !== org.id || p_team !== 'youth') {
            errors.push('Unexpected schedule read');
            return route.fulfill({ status: 403, json: { code: '42501' } });
          }
          return route.fulfill({ json: { items: [
            { person_name: 'Jordan Example', role: 'Host', starts_at: '2027-01-03T16:00:00Z' }
          ], more: false } });
        }
        if (name === 'outreach_registration_config') {
          if (profile.name === 'finance' && request.postDataJSON().p_slug === minden.slug) {
            return route.fulfill({ json: { slug: minden.slug } });
          }
          errors.push('Unexpected campaign configuration request');
          return route.fulfill({ status: 403, json: { code: '42501' } });
        }
        // Neither the staff event list nor a second household intake lookup belongs in this feed.
        if (!Object.hasOwn(replies, name)) {
          errors.push('Unexpected RPC ' + name);
          return route.fulfill({ status: 403, json: { code: '42501' } });
        }
        return route.fulfill({ json: replies[name] });
      }
    }
    if (method === 'GET' && url.href === 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2') {
      return route.fulfill({ contentType: types['.js'], body: sdk });
    }
    if (method === 'GET' && url.origin === origin) {
      if (url.href === origin + youthLogo) {
        if (profile.name !== 'youth-team') errors.push('Unexpected Youth logo');
        return route.fulfill({ contentType: 'image/jpeg', body: youthJpg });
      }
      if (url.href === origin + kidsLogo) {
        if (!profile.sections.includes('Kids')) errors.push('Unexpected Kids logo');
        return route.fulfill({ contentType: 'image/jpeg', body: kidsJpg });
      }
      if (url.pathname === '/assets/js/supabase-config.js') {
        const config = { url: backend, publishableKey: 'fictional' };
        return route.fulfill({ contentType: types['.js'], body: 'window.CHAMPION_LIFE_SUPABASE=' + JSON.stringify(config) });
      }
      const path = url.pathname === home ? '/tenant-account-home.html' : url.pathname;
      const contentType = types[extname(path)];
      if (contentType && (path.startsWith('/assets/') || ['/tenant-account-home.html', '/family-hub.html', '/staff-team-serving.html'].includes(path))) {
        try {
          return route.fulfill({ contentType, body: await readFile(new URL('.' + path, root)) });
        } catch (error) {
          errors.push(error.message);
        }
      }
    }
    errors.push(method + ' ' + url.origin + url.pathname);
    return route.abort();
  });
}

const logos = {
  church: ['logo-gold.png'],
  sowgo: ['sowgo-logo-light.png'],
  kids: ['champion-kids-logo-crown-color.jpg'],
  youth: ['champion-youth-logo.jpg'],
};

async function checkWidths(page, label) {
  const { height } = page.viewportSize();
  const brand = await page.locator('body').getAttribute('data-portal-brand');
  for (const width of [320, 390]) {
    await page.setViewportSize({ width, height });
    const fits = await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1);
    assert.ok(fits, label + ' overflows at ' + width + 'px');
    if (brand === 'kids' || brand === 'youth') {
      const [menu, mark, exit] = await Promise.all(['.portal-menu', '.portal-brand img', '#account-sign-out']
        .map(selector => page.locator(selector).boundingBox()));
      assert.ok(mark.width > 0 && mark.height > 0 && menu.x + menu.width <= mark.x && mark.x + mark.width <= exit.x,
        label + ' logo must fit between Menu and Sign out at ' + width + 'px');
    }
    if (brand === 'kids') {
      const crown = page.locator('.portal-brand img');
      assert.equal(await crown.evaluate(image => image.currentSrc), origin + kidsLogo, label);
      assert.ok(await crown.evaluate(image => {
        for (let node = image; node; node = node.parentElement) {
          const style = getComputedStyle(node);
          if (style.filter !== 'none' || style.mixBlendMode !== 'normal' || style.opacity !== '1') return false;
        }
        return true;
      }), label + ' crown must retain its original colors at ' + width + 'px');
    }
  }
}

async function checkSection(page, profile, section) {
  const dashboard = page.locator('#account-dashboard-content');
  const dock = page.locator('#member-dock');
  await dashboard.waitFor();
  await dock.waitFor();
  const label = profile.name + ' / ' + section;
  const brand = await page.locator('body').getAttribute('data-portal-brand');
  if (section === personal) assert.equal(brand, 'church', label);
  if (section === 'Outreach') assert.equal(brand, 'sowgo', label);
  if (section === 'Kids' || section === classrooms) assert.equal(brand, 'kids', label);
  const images = page.locator('.portal-brand img:visible');
  const files = await images.evaluateAll(async nodes => Promise.all(nodes.map(async image => {
    await image.decode();
    return new URL(image.src).pathname.split('/').pop();
  })));
  assert.deepEqual(files.sort(), [...logos[brand]].sort(), label);
  await checkWidths(page, label);
  assert.ok(await dock.locator('a, button').count(), label + ' has shortcuts');
  const destinations = links => links.evaluateAll(rows => rows.map(link => link.getAttribute('href')));
  assert.deepEqual(await destinations(page.locator('#member-dock a, #member-more a')),
    await destinations(dashboard.locator('.account-tiles a')), label + ' dock matches cards');
  assert.ok((await dashboard.innerText()).trim(), label + ' has content');
  if (section === 'Youth') {
    const schedule = '/staff-team-serving.html?org=' + org.id + '&team=youth';
    assert.equal(brand, 'youth');
    assert.equal(await images.evaluate(image => image.currentSrc), origin + youthLogo);
    assert.equal(await page.locator('#account-home-title').innerText(), 'Youth');
    assert.deepEqual(await dashboard.locator('.account-tiles a').allInnerTexts(), ['Champion Youth schedule']);
    assert.deepEqual(await dock.locator('a, button').allInnerTexts(), ['Schedule']);
    assert.deepEqual(await destinations(dock.locator('a')), [schedule]);
  } else {
    assert.equal(await page.locator('#member-dock a[href*="team=youth"], .account-tiles a[href*="team=youth"]').count(), 0);
  }
  if (profile.name === 'finance' && section === 'Outreach') {
    const cities = dashboard.locator('#cities');
    assert.deepEqual(await cities.locator('h3').allInnerTexts(), ['Minden']);
    assert.equal(await cities.getByRole('link', { name: 'Household registration' }).getAttribute('href'),
      '/outreach-register.html?campaign=' + minden.slug);
    assert.equal(await cities.getByRole('link', { name: 'Decisions and discipleship' }).getAttribute('href'),
      '/staff-outreach-registration.html?campaign=' + minden.id + '#decisions-discipleship');
    assert.equal(await cities.locator('a[href*="king-kind-reader"]').count(), 0);
  } else {
    assert.equal(await dashboard.locator('#cities').count(), 0, label);
  }

  // A personal giving link must never imply staff finance or partner access.
  for (const surface of [dashboard, dock, page.locator('#member-more')]) {
    if (!await surface.count()) continue;
    const text = await surface.textContent();
    const paths = await surface.locator('a').evaluateAll(links => links.map(link => link.pathname));
    const content = text + ' ' + paths.join(' ');
    if (profile.name !== 'finance') assert.doesNotMatch(content, /Partner Care|Giving and Finance|staff-giving|staff-outreach-partners/i, label);
    if (section !== 'Outreach') assert.doesNotMatch(content, /staff-outreach-(registration|volunteers|team-travel)/, label);
    if (section !== classrooms) assert.doesNotMatch(content, /staff-classroom-/, label);
    if (section !== 'Connect Team') assert.doesNotMatch(content, /staff-guests/, label);
    if (!['People', 'Connect Team'].includes(section)) assert.doesNotMatch(content, /staff-people/, label);
    if (!profile.sections.includes(family)) assert.doesNotMatch(content, /family hub|family-hub\.html/i, label);
    if (!profile.sections.includes('Kids')) assert.doesNotMatch(content, /\bkids\b|classroom/i, label);
    if (profile.name === 'linked-spouse') assert.doesNotMatch(content, /household giving|check-in/i, label);
  }
}

async function checkCalendars(page, profile, capture) {
  const children = profile.name === 'children';
  const selfOnly = profile.name === 'linked-spouse';
  const person = children ? 'Riley Example' : 'Alex Example';
  const team = children ? 'Music' : 'Welcome';
  const assignment = children ? 'Singer · Confirmed' : 'Host';
  const month = page.locator('#family-month');
  const events = month.locator('.family-agenda li');
  const dates = month.locator('.family-scheduled');
  const button = name => month.getByRole('button', { name, exact: true });
  const cards = page.locator('#account-dashboard-content');
  assert.equal(await cards.getByRole('link', { name: 'Dream Team calendar' }).getAttribute('href'), '/family-hub.html#dream-team');
  await cards.getByRole('link', { name: 'Family calendar' }).click();
  await page.waitForURL(origin + '/family-hub.html#calendar');
  await month.getByRole('heading', { name: 'Family calendar' }).waitFor();
  assert.ok(await page.locator('#household').isHidden());
  assert.ok(await page.locator('#family-my-serving').isHidden());
  assert.equal(await page.locator('#family-classroom-checkin').isVisible(), children);
  assert.equal(await month.locator('[aria-current="date"]').innerText(), '22');
  assert.equal(await page.locator('#family-month-name').innerText(), 'December 2026');
  assert.deepEqual(await dates.allInnerTexts(), children ? ['31'] : []);
  if (children) {
    assert.deepEqual(await events.locator('strong').allInnerTexts(), ['Jordan Example · Ushers']);
    assert.match(await events.innerText(), /Greeter · New Year · Pending/);
    assert.match(await events.locator('time').innerText(), /Dec 31, 2026, 8:00 PM CST/);
  } else {
    assert.match(await month.innerText(), /No family events or serving assignments for December 2026\./);
  }
  await button('Next month').click();
  await month.getByRole('table', { name: 'January 2027' }).waitFor();
  assert.deepEqual(await dates.allInnerTexts(), selfOnly ? [] : children ? ['3', '5'] : ['3']);
  assert.equal(await events.count(), selfOnly ? 0 : children ? 2 : 1);
  if (!selfOnly) {
    const shift = events.first();
    assert.equal(await shift.locator('strong').innerText(), person + ' · ' + team);
    assert.equal(await shift.locator('span').innerText(), assignment);
    assert.match(await shift.locator('time').innerText(), /Jan 3, 2027, 10:00 AM CST/);
  }
  if (children) {
    const event = await events.nth(1).innerText();
    assert.match(event, /Winter art class/);
    assert.match(event, /Riley Example/);
    assert.match(event, /Jan 5, 2027, 4:00\s+–\s+5:00 PM CST/);
    assert.doesNotMatch(event, /2027-01-05T/);
  }
  await checkWidths(page, 'Family calendar');
  await capture('family-calendar', true);
  await page.locator('#family-destinations').getByRole('link', { name: 'Dream Team' }).click();
  await month.getByRole('heading', { name: 'Dream Team calendar' }).waitFor();
  assert.equal(await page.locator('#family-month-name').innerText(), 'January 2027');
  assert.deepEqual(await dates.allInnerTexts(), selfOnly ? [] : ['3']);
  assert.deepEqual(await events.locator('strong').allInnerTexts(), selfOnly ? [] : [team + ' · ' + person]);
  if (!selfOnly) assert.equal(await events.locator('span').innerText(), assignment);
  assert.doesNotMatch(await month.innerText(), /Winter art class|@example|giving|2027-01-03T/i);
  await checkWidths(page, 'Dream Team calendar');
  await capture('dream-team-calendar', true);
  await button('Next month').click();
  assert.match(await month.innerText(), /No serving assignments for February 2027/);
  await button('Previous month').click();
  assert.equal(await events.count(), selfOnly ? 0 : 1);
  await button('This month').click();
  assert.equal(await page.locator('#family-month-name').innerText(), 'December 2026');
  await page.locator('#family-destinations').getByRole('link', { name: 'Household' }).click();
  await month.waitFor({ state: 'hidden' });
  assert.equal(await events.count(), 0);
  if (selfOnly) {
    const household = page.locator('#household');
    assert.equal(await household.locator('.family-member').count(), 1);
    assert.match(await household.innerText(), /Jordan Example/);
    assert.doesNotMatch(await page.locator('body').innerText(), /Riley|Alex|household giving|classroom|check-in|\bkids\b/i);
    await capture('own-household-record', true);
  }
  await page.goto(origin + home);
}

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
try {
  for (const profile of profiles) {
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 }, locale: 'en-US', timezoneId: 'America/Chicago', serviceWorkers: 'block',
    });
    try {
      const errors = [];
      await intercept(context, profile, errors);
      const page = await context.newPage();
      page.on('pageerror', error => errors.push(error.message));
      page.setDefaultTimeout(6000);
      await page.clock.setFixedTime(now);
      await page.goto(origin + home);
      const menu = page.getByRole('button', { name: 'Menu', exact: true });
      const links = page.locator('#member-links');
      async function capture(name, fullPage = false) {
        if (evidence) await page.screenshot({ path: join(evidence, profile.name + '-' + name + '.png'), animations: 'disabled', fullPage });
      }
      for (const section of profile.sections) {
        await menu.click();
        await links.waitFor();
        const labels = await links.locator('a').allInnerTexts();
        assert.deepEqual(labels.sort(), [...profile.sections].sort(), profile.name + ' menu');
        if (section === personal) {
          await checkWidths(page, profile.name + ' menu');
          await capture('menu');
        }
        await links.getByRole('link', { name: section, exact: true }).click();
        await page.locator('#member-links a[aria-current="page"]').filter({ hasText: section }).waitFor({ state: 'attached' });
        await checkSection(page, profile, section);
        await capture(section.toLowerCase().replaceAll(' ', '-'), section === 'Outreach' && profile.name === 'finance');
        if (section === family) await checkCalendars(page, profile, capture);
        if (section === 'Youth') {
          await page.locator('#member-dock').getByRole('link', { name: 'Schedule' }).click();
          const schedule = page.locator('#team-serving-workspace');
          await schedule.getByText('Jordan Example · Host').waitFor();
          assert.match(await schedule.innerText(), /Champion Youth assignments/);
          assert.equal(await schedule.locator('option').count(), 1);
          assert.equal(await schedule.locator('button, details').count(), 0);
          await page.goto(origin + home);
        }
      }
      if (profile.name === 'member') {
        await page.goto(origin + '/family-hub.html#calendar');
        await page.getByText(/no active household record/i).waitFor();
        assert.ok(await page.locator('#family-destinations').isHidden());
        assert.ok(await page.locator('#family-month').isHidden());
        assert.equal(await page.locator('#family-month-events').textContent(), '');
      }
      assert.deepEqual(errors, [], profile.name);
      console.log(profile.name, profile.sections.join(', '));
    } finally {
      await context.close();
    }
  }
} finally {
  await browser.close();
}
