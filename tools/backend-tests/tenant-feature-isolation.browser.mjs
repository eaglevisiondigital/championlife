import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { cp, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { buildSite, readTenantPreviewAssets } from '../site-build/build.mjs';
import { createTenantPreviewServer } from '../platform/serve-tenant-preview.mjs';

const repository = fileURLToPath(new URL('../../', import.meta.url));
const configPath = 'config/platform/tenant-preview-sites.json';
const fixtures = [
  { slug: 'remnant-nation', name: 'Remnant Nation', channel: `UC${'a'.repeat(22)}`, video: 'RemnantDemo',
    facebookPage: 'RemnantPreviewFixture', facebookVideo: '11111111111', amount: 1525, formatted: '$15.25' },
  { slug: 'lockliel', name: 'LOCKLIEL', channel: `UC${'b'.repeat(22)}`, video: 'Lockliel123',
    facebookPage: 'LocklielPreviewFixture', facebookVideo: '22222222222', amount: 2675, formatted: '$26.75' },
].map(tenant => ({
  ...tenant,
  route: `/tenants/${tenant.slug}/`,
  notesTitle: `${tenant.name} Preview Sermon`,
  notesBody: `Sermon content for ${tenant.name}.`,
  gathering: `${tenant.name} Preview Gathering`,
  facebookURL: `https://www.facebook.com/${tenant.facebookPage}/videos/${tenant.facebookVideo}/`,
}));
const env = {
  CONTEXT: 'tenant-preview',
  TENANT_PREVIEW_SUPABASE_URL: 'http://127.0.0.1:55481',
  TENANT_PREVIEW_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_tenant_browser_fixture',
};
const sandbox = await mkdtemp(path.join(tmpdir(), 'tenant-feature-browser-'));
let browser;
let server;

async function serve(root, detector) {
  const preview = await createTenantPreviewServer({ root, detector });
  await new Promise((resolve, reject) => {
    preview.once('error', reject);
    preview.listen(0, '127.0.0.1', resolve);
  });
  return preview;
}

function close(preview) {
  if (preview) return new Promise((resolve, reject) => preview.close(error => error ? reject(error) : resolve()));
}

async function go(page, url) {
  const response = await page.goto(url);
  assert.equal(response.status(), 200, url);
}

async function verifyBible(page) {
  await page.getByRole('heading', { name: 'John 1', exact: true }).waitFor();
  assert.equal(await page.locator('#bible-book option').count(), 66);
  await page.locator('#bible-chapter').fill('3');
  await page.locator('#bible-read').click();
  await page.getByRole('heading', { name: 'John 3', exact: true }).waitFor();
  assert.match(await page.locator('#bible-passage').textContent(), /God so loved the world/i);
}

async function verifyCourse(page, origin, own, foreign) {
  const course = 'discipleship-foundations';
  const lesson = `${own.route}courses.html?course=${course}&lesson=1&tenant=${foreign.slug}`;
  await go(page, origin + lesson);
  const form = page.locator('[data-course-lesson="1"]:visible [data-course-work]');
  const answers = form.locator('[data-course-answer]');
  const notes = form.locator('[data-course-notes]');
  assert.equal(await page.locator('[data-tenant-course-site]').getAttribute('data-tenant-course-site'), own.slug);
  await form.waitFor();
  assert.equal(await answers.first().inputValue(), '');
  assert.equal(await notes.inputValue(), '');
  for (let index = 0; index < await answers.count(); index++) {
    await answers.nth(index).fill(`${own.name} Worksheet answer ${index + 1}`);
  }
  await notes.fill(`${own.name} Lesson draft`);
  await form.getByRole('button', { name: 'Mark lesson complete' }).click();
  assert.match(await form.locator('[data-course-save-status]').textContent(), /Lesson complete/);
  await page.reload();
  await form.waitFor();
  assert.equal(await answers.first().inputValue(), `${own.name} Worksheet answer 1`);
  assert.equal(await notes.inputValue(), `${own.name} Lesson draft`);
  assert.equal(await form.getByRole('button', { name: 'Mark lesson complete' }).isVisible(), false);
  await go(page, `${origin}${own.route}courses.html`);
  assert.equal(await page.locator('[data-course-completion]:visible').textContent(), '1 of 3 lessons completed');
}

async function verifyHome(page, origin, own, foreign) {
  await go(page, `${origin}${own.route}?tenant=${foreign.slug}`);
  assert.equal(await page.locator('h1').textContent(), own.name);
  const links = await page.locator('.tenant-site-nav a').evaluateAll(anchors => anchors.map(anchor => anchor.getAttribute('href')));
  assert.deepEqual(links, ['', 'courses.html', 'watch.html', 'sermon-notes.html', 'give.html'].map(route => own.route + route));
  assert.ok(!(await page.locator('body').innerText()).includes(foreign.name));
}

async function verifyGiving(page, origin, own, foreign) {
  await go(page, `${origin}${own.route}give.html?tenant=${foreign.slug}`);
  const giving = page.locator('.quick-giving');
  assert.match(await giving.locator('h1').textContent(), new RegExp(own.name, 'i'));
  assert.match(await giving.innerText(), /Payment processing is disabled/);
  assert.deepEqual(await giving.locator('.quick-giving-amounts li').allTextContents(), [own.formatted]);
  assert.equal(await giving.locator('a,button,form,iframe,input,script').count(), 0);
  assert.ok(!(await giving.innerText()).includes(foreign.formatted));
}

async function verifyWatch(page, origin, own, foreign) {
  await go(page, `${origin}${own.route}watch.html?tenant=${foreign.slug}`);
  await page.waitForFunction(() => document.querySelector('#broadcast-state')?.dataset.state === 'live');
  const player = page.locator('#worship-player');
  await player.waitFor();
  assert.doesNotMatch(await page.locator('body').textContent(), /Champion Life|ChampionLifeFWB/);
  assert.equal(new URL(await player.getAttribute('src')).pathname, `/embed/${own.video}`);
  assert.equal(new URL(await page.locator('#open-broadcast').getAttribute('href')).searchParams.get('v'), own.video);
  assert.match(await page.locator('#gatherings').innerText(), new RegExp(own.gathering));
  const booklet = page.locator('#published-booklet-host');
  await booklet.getByRole('heading', { name: own.notesTitle }).waitFor();
  assert.ok((await booklet.innerText()).includes(own.notesBody));
  assert.ok(!(await booklet.innerText()).includes(foreign.notesBody));
  await verifyBible(page);
  assert.equal(await page.locator('#guest-notes').inputValue(), '');
  await page.locator('#guest-notes').fill(`${own.name} Private watch note`);
  await page.locator('#watch-participate').click();
  assert.equal(await page.locator('#watch-participate').getAttribute('aria-pressed'), 'true');
  assert.equal(new URL(await page.locator('#youtube-chat-link').getAttribute('href')).searchParams.get('v'), own.video);
  await page.locator('#watch-only').click();
  assert.equal(await page.locator('#conversation-panel').isVisible(), false);
  await page.locator('#share').click();
  assert.equal(await page.evaluate(() => window.fixtureShareUrl), `${origin}${own.route}watch.html`);
  await page.locator('#watch-tv').click();
  assert.equal(await page.locator('#watch-tv').getAttribute('aria-expanded'), 'true');
  await page.locator('#provider-facebook').click();
  assert.equal(await page.locator('#provider-facebook').getAttribute('aria-pressed'), 'true');
  assert.equal(await page.locator('#open-broadcast').getAttribute('href'), own.facebookURL);
  const facebookPlayer = page.locator('#facebook-player');
  await facebookPlayer.waitFor();
  assert.equal(new URL(await facebookPlayer.getAttribute('src')).searchParams.get('href'), own.facebookURL);
  assert.equal(await page.locator('#guest-notes').inputValue(), `${own.name} Private watch note`);
  await page.locator('#provider-youtube').click();
  assert.equal(new URL(await player.getAttribute('src')).pathname, `/embed/${own.video}`);
  await go(page, `${origin}${own.route}sermon-notes.html?tenant=${foreign.slug}`);
  const notes = page.locator('main');
  assert.ok((await notes.innerText()).includes(own.notesBody));
  assert.ok(!(await notes.innerText()).includes(foreign.notesBody));
}

try {
  const manifest = 'tools/site-build/tenant-preview-files.json';
  for (const file of new Set([manifest, configPath, ...await readTenantPreviewAssets(repository)])) {
    await cp(path.join(repository, file), path.join(sandbox, file));
  }
  const siteConfigFile = path.join(sandbox, configPath);
  const defaults = JSON.parse(await readFile(siteConfigFile, 'utf8'));
  await buildSite({ root: sandbox, env });
  server = await serve(sandbox);
  const pathToChromium = process.env.TEST_CHROMIUM_EXECUTABLE || (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined);
  browser = await chromium.launch({ executablePath: pathToChromium, headless: true });
  let origin = `http://127.0.0.1:${server.address().port}`;
  const defaultContext = await browser.newContext();
  await defaultContext.route('**/*', route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
  const defaultPage = await defaultContext.newPage();
  for (const own of fixtures) {
    await go(defaultPage, origin + own.route);
    assert.equal(await defaultPage.locator('h1').textContent(), own.name);
    const mark = await defaultPage.locator('.tenant-wordmark').evaluate(el => getComputedStyle(el).backgroundImage);
    assert.equal(mark.includes('lockliel-powered-logo.webp'), own.slug === 'lockliel');
    if (own.slug === 'lockliel') {
      const logo = await defaultContext.request.get(origin + '/assets/images/lockliel-powered-logo.webp');
      assert.equal(logo.status(), 200);
      assert.equal(logo.headers()['content-type'], 'image/webp');
    }
    const accent = await defaultPage.locator('.tenant-site-nav [aria-current]').evaluate(el => getComputedStyle(el).borderBottomColor);
    assert.equal(accent, own.slug === 'remnant-nation' ? 'rgb(120, 68, 52)' : 'rgb(52, 86, 75)');
    const trim = await defaultPage.locator('.tenant-site-header').evaluate(el => getComputedStyle(el).borderBottomColor);
    assert.equal(trim, 'rgb(168, 169, 173)');
    await go(defaultPage, `${origin}${own.route}watch.html`);
    await defaultPage.getByText('BROADCAST NOT SET UP', { exact: true }).waitFor();
    assert.equal(await defaultPage.locator('#worship-player').isVisible(), false);
    await defaultPage.getByRole('heading', { name: 'John 1', exact: true }).waitFor();
  }
  await defaultContext.close();
  await close(server);
  server = null;
  console.log('PASS checked-in preview sites render their own tenant and Bible without an unintended broadcast');

  const testConfig = defaults.map(tenant => {
    const own = fixtures.find(fixture => tenant.slug === fixture.slug);
    assert.ok(own, tenant.slug);
    return {
      ...tenant,
      quickGiving: { currency: 'USD', suggestedAmountsMinor: [own.amount] },
      watch: {
        timezone: 'America/Chicago',
        schedule: [{ key: 'sunday-worship', name: own.gathering, days: [0], hour: 10, minute: 0, durationMinutes: 150 }],
        youtubeChannelId: own.channel,
        facebookPage: own.facebookPage,
        facebookVideoUrl: own.facebookURL,
        sermonNotes: [{ id: 'preview-fixture', title: own.notesTitle, kind: 'sunday-worship', date: '2026-12-06',
          blocks: [{ type: 'text', text: own.notesBody }] }],
      },
    };
  });
  await writeFile(siteConfigFile, JSON.stringify(testConfig), 'utf8');
  await buildSite({ root: sandbox, env });
  const detectedChannels = new Set();
  server = await serve(sandbox, async ({ youtubeChannelId: channel }) => {
    const own = fixtures.find(fixture => fixture.channel === channel);
    assert.ok(own, channel);
    detectedChannels.add(channel);
    return { channelId: channel, live: true, videoId: own.video, candidateVideoId: null };
  });
  origin = `http://127.0.0.1:${server.address().port}`;
  const context = await browser.newContext({ viewport: { width: 1440, height: 1024 } });
  await context.addInitScript(() => {
    Object.defineProperty(navigator, 'share', {
      value: ({ url }) => { window.fixtureShareUrl = url; },
    });
  });
  const requests = [];
  const errors = [];
  await context.route('**/*', route => {
    const url = new URL(route.request().url());
    requests.push({ url, method: route.request().method() });
    if (url.origin === origin) return route.continue();
    if (url.hostname === 'www.youtube.com' && url.pathname === '/iframe_api') {
      return route.fulfill({ contentType: 'text/javascript', body: `window.YT = { Player: class { constructor(frame) { this.frame = frame; } getIframe() { return this.frame; } destroy() {} } }; window.onYouTubeIframeAPIReady();` });
    }
    if (['www.youtube.com', 'www.facebook.com'].includes(url.hostname)) {
      return route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>Simulated video provider</title>' });
    }
    return route.abort();
  });
  const page = await context.newPage();
  page.setDefaultTimeout(10000);
  page.on('pageerror', error => errors.push(error.message));
  await page.clock.setFixedTime(new Date('2026-12-06T16:30:00Z'));

  for (const own of fixtures) {
    const foreign = fixtures.find(fixture => fixture.slug !== own.slug);
    await verifyHome(page, origin, own, foreign);
    await verifyCourse(page, origin, own, foreign);
    await verifyWatch(page, origin, own, foreign);
    await verifyGiving(page, origin, own, foreign);
    console.log(`PASS ${own.name} preview navigation, course, Watch, Bible, sermon notes and giving setup stay scoped`);
  }
  for (const own of fixtures) {
    await go(page, `${origin}${own.route}courses.html?course=discipleship-foundations&lesson=1`);
    assert.equal(await page.locator('[data-course-lesson="1"]:visible [data-course-notes]').inputValue(), `${own.name} Lesson draft`);
  }
  assert.deepEqual([...detectedChannels].sort(), fixtures.map(({ channel }) => channel).sort());
  const watchRequests = requests.filter(({ url }) => url.pathname.endsWith('/youtube-live'));
  assert.ok(watchRequests.length >= fixtures.length);
  assert.deepEqual(new Set(watchRequests.map(({ url }) => url.pathname)), new Set(fixtures.map(({ route }) => route + 'youtube-live')));
  assert.ok(watchRequests.every(({ url }) => url.search === ''));
  for (const own of fixtures) {
    const foreign = fixtures.find(fixture => fixture.slug !== own.slug);
    const response = await context.request.get(`${origin}${own.route}youtube-live?channel=${foreign.channel}`);
    assert.equal(response.status(), 200);
    const receipt = await response.json();
    assert.equal(receipt.channelId, own.channel);
    assert.equal(receipt.videoId, own.video);
  }
  assert.ok(requests.every(({ method, url }) => method === 'GET' && !/givehub|checkout|\/rest\/|\/auth\//i.test(url.href)));
  assert.deepEqual(errors, []);
  assert.equal((await context.request.get(`${origin}/tenants/unknown-organization/watch.html`)).status(), 404);
  assert.equal((await context.request.get(`${origin}/checkout.html`)).status(), 404);
  await context.close();
  console.log('PASS same-browser tenant separation, tenant-pinned broadcast HTTP and no payment requests');
} finally {
  await browser?.close();
  await close(server);
  await rm(sandbox, { recursive: true, force: true });
}
