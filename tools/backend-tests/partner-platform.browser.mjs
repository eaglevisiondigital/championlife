// Exercise built pages with synthetic Auth and RPC responses. The database policy
// needs its own verification, even when these pages come from a hosted preview.
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdir, readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const preview = process.env.PARTNER_PREVIEW_ORIGIN;
if (preview && !/^https:\/\/deploy-preview-\d+--championlifechurch\.netlify\.app\/?$/.test(preview)) {
  throw Error('PARTNER_PREVIEW_ORIGIN must be a Champion Life Netlify Deploy Preview.');
}

const first = {
  id: '10000000-0000-4000-8000-000000000001', slug: 'fixture-north', name: 'North Harbor Fellowship',
  accent: '#215467',
  watch: {
    youtubeVideoId: 'alpha123456', channelId: 'UC0000000000000000000001',
    facebookPage: 'NorthHarborFellowship',
    booklets: [{ id: 'north-notes', kind: 'sermon', date: '2026-12-03', title: 'North Harbor Sermon Notes',
      url: '/booklets/light-be-part-two/index.html', current: true }],
  },
  giving: { label: 'North Harbor Giving', href: '/giving-portal.html' },
};
const second = {
  id: '10000000-0000-4000-8000-000000000002', slug: 'fixture-south', name: 'South Harbor Fellowship',
  accent: '#803448', watch: { youtubeVideoId: 'bravo123456', channelId: 'UC0000000000000000000002' }, giving: null,
};
const course = {
  id: '201', slug: 'getting-a-grip-on-the-basics',
  title: 'North Harbor Course', description: 'Courses for the North Harbor preview account.', total_lessons: 11,
  player: 'grip',
};
const otherCourse = {
  id: '202', slug: 'south-harbor-course', title: 'South Harbor Course', description: 'South Harbor participants only.',
  total_lessons: 4, player: null,
};
const ids = {
  first: '30000000-0000-4000-8000-000000000001', second: '30000000-0000-4000-8000-000000000002',
  untagged: '30000000-0000-4000-8000-000000000003',
};

function authFixture({ identity, organization, catalog, ids }) {
  const user = ids[identity] ? { id: ids[identity] } : null;
  const session = user ? { user } : null;
  window.fixtureCalls = [];
  const denied = { error: { code: '42501' } };
  const client = {
    auth: {
      async getSession() { return { data: { session } }; },
      onAuthStateChange(fn) {
        window.fixtureAuthChanged = fn;
        return { data: { subscription: { unsubscribe() {} } } };
      },
    },
    async rpc(name, args) {
      window.fixtureCalls.push([name, args]);
      if (name === 'partner_platform_context') return { data: organization ? [organization] : [] };
      if (name === 'family_hub') return { data: [] };
      if (args?.p_org !== organization?.id || !catalog) return denied;
      if (name === 'partner_course_catalog') return { data: [catalog] };
      if (name === 'partner_grip_lesson' && args.p_course === catalog.id && args.p_actor === user?.id) {
        return { data: { answers: [], progress: null, profile: null } };
      }
      throw Error(`Unexpected fixture RPC: ${name}`);
    },
  };
  window.ChampionLifeAuth = {
    getUser: async () => session?.user,
    getSession: async () => session,
    client,
  };
}

const dist = fileURLToPath(new URL('../../dist/', import.meta.url));
const mime = {
  '.css': 'text/css', '.html': 'text/html', '.jpg': 'image/jpeg', '.js': 'text/javascript',
  '.json': 'application/json', '.mjs': 'text/javascript', '.png': 'image/png', '.svg': 'image/svg+xml', '.webp': 'image/webp',
};
const server = createServer(async (request, response) => {
  const pathname = new URL(request.url, 'http://127.0.0.1').pathname;
  const file = resolve(dist, `.${pathname}`);
  try {
    if (relative(dist, file).startsWith('..')) throw Error('Outside the publish directory');
    const bytes = await readFile(file);
    response.writeHead(200, { 'Content-Type': mime[extname(file)] || 'application/octet-stream' }).end(bytes);
  } catch {
    response.writeHead(404).end();
  }
});

const evidence = process.env.EVIDENCE_DIR;
if (evidence) await mkdir(evidence, { recursive: true });
const log = message => console.log(`PASS ${message}`);
const routePath = '/partner-platform.html';
const views = ['', '?view=courses', '?view=watch', '?view=giving'];
let browser;

try {
  if (!preview) {
    server.listen(0, '127.0.0.1');
    await once(server, 'listening');
  }
  const origin = preview ? new URL(preview).origin : `http://127.0.0.1:${server.address().port}`;
  console.log(`${preview ? 'Published-preview assets' : 'Local deploy-preview build'} with synthetic Auth/RPC at ${origin}`);
  const executablePath = process.env.TEST_CHROMIUM_BIN;
  const proxy = preview && (process.env.HTTPS_PROXY || process.env.https_proxy);
  browser = await chromium.launch({ executablePath, ...(proxy ? { proxy: { server: proxy } } : {}) });

  if (preview) {
    const context = await browser.newContext({ serviceWorkers: 'block' });
    try {
      const sdkPath = '/npm/@supabase/supabase-js@';
      await context.route('**/*', route => {
        const request = route.request();
        const url = new URL(request.url());
        if (request.method() === 'GET' &&
            (url.origin === origin || (url.hostname === 'cdn.jsdelivr.net' && url.pathname.startsWith(sdkPath)))) {
          return route.continue();
        }
        return route.abort();
      });
      const page = await context.newPage();
      for (const view of views) {
        assert.equal((await page.goto(origin + routePath + view))?.status(), 200);
        await page.getByRole('heading', { name: 'Page unavailable', exact: true }).waitFor();
      }
      assert.equal((await page.goto(origin + '/family-hub.html'))?.status(), 200);
      await page.locator('#family-status').filter({ hasNotText: 'Checking your account' }).waitFor();
      assert.equal(await page.getByRole('link', { name: 'Partner Platform', exact: true }).count(), 0);
      log('fresh browser sees no Partner Platform navigation or content on the hosted preview');
    } finally {
      await context.close();
    }
  }

  async function walkthrough(identity, organization, catalog, width, exercise) {
    const context = await browser.newContext({ viewport: { width, height: 900 } });
    const page = await context.newPage();
    const errors = [];
    const embedPaths = [];
    page.on('pageerror', error => errors.push(error.message));
    await context.route('**/*', async route => {
      const request = route.request();
      const url = new URL(request.url());
      if (url.origin === origin && ['GET', 'HEAD'].includes(request.method())) {
        if (url.pathname === '/assets/js/champion-life-auth.js') {
          const body = `(${authFixture.toString()})(${JSON.stringify({ identity, organization, catalog, ids })});`;
          return route.fulfill({ body, contentType: 'application/javascript' });
        }
        if (url.pathname === '/assets/js/supabase-config.js') {
          return route.fulfill({ body: '', contentType: 'application/javascript' });
        }
        if (!preview && url.pathname === '/getting-a-grip.html') {
          // Exercise both the source links and Netlify's clean URLs on every local run.
          const page = await readFile(join(dist, 'getting-a-grip.html'), 'utf8');
          const body = page.replaceAll('href="getting-a-grip-1.html"', 'href="/getting-a-grip-1"');
          return route.fulfill({ body, contentType: 'text/html' });
        }
        return route.continue();
      }
      if (url.hostname === 'cdn.jsdelivr.net' && url.pathname.startsWith('/npm/@supabase/supabase-js@')) {
        return route.fulfill({ body: '', contentType: 'application/javascript' });
      }
      if (url.hostname === 'www.youtube.com' && url.pathname.startsWith('/embed/')) {
        embedPaths.push(url.pathname);
        return route.fulfill({ body: '<!doctype html><title>Video Fixture</title>', contentType: 'text/html' });
      }
      if (url.hostname === 'www.youtube.com' && url.pathname === '/iframe_api') {
        return route.fulfill({ body: '', contentType: 'application/javascript' });
      }
      return route.abort();
    });
    try {
      const goto = async path => assert.equal((await page.goto(origin + path))?.status(), 200, path);
      await exercise({ page, goto, embedPaths });
      assert.deepEqual(errors, [], `${identity} browser errors`);
    } finally {
      await context.close();
    }
  }

  await walkthrough('first', first, course, 1440, async ({ page, goto, embedPaths }) => {
    await goto('/family-hub.html');
    const menu = page.getByRole('link', { name: 'Partner Platform', exact: true });
    await menu.waitFor();
    await menu.click();
    await page.getByText(first.name, { exact: true }).first().waitFor();
    assert.equal(await page.getByText(second.name, { exact: true }).count(), 0);
    log('tagged account sees the Partner Platform entry and its own tenant');
    if (evidence) await page.screenshot({ path: join(evidence, 'partner-platform-desktop.png'), fullPage: true });

    await goto(routePath + '?view=courses');
    await page.getByText(course.title, { exact: true }).first().waitFor();
    assert.equal(await page.getByText(otherCourse.title, { exact: true }).count(), 0);
    await page.locator('a[data-partner-course]').first().click();
    await page.locator('a[data-partner-course-lesson="1"]').first().waitFor();
    assert.equal(await page.locator('a[data-partner-course-lesson="12"]').count(), 0);
    await page.locator('a[data-partner-course-lesson="1"]').first().click();
    await page.waitForFunction(() => window.fixtureCalls?.some(([name]) => name === 'partner_grip_lesson'));
    const requested = await page.evaluate(() => window.fixtureCalls.find(([name]) => name === 'partner_grip_lesson')[1]);
    assert.equal(requested.p_org, first.id);
    assert.equal(requested.p_course, course.id);
    assert.equal(requested.p_actor, ids.first);
    log('tenant-scoped shared course catalog and lesson player open');

    await page.getByRole('link', { name: 'Watch Live', exact: true }).click();
    await page.locator('#worship-workspace').waitFor();
    await page.getByRole('button', { name: 'YouTube', exact: true }).waitFor();
    await page.getByRole('button', { name: 'Facebook', exact: true }).waitFor();
    await page.getByRole('heading', { name: 'John 1', exact: true }).waitFor();
    await page.getByRole('heading', { name: 'North Harbor Sermon Notes', exact: true }).waitFor();
    await page.locator('#worship-player[src*="/embed/alpha123456"]').waitFor();
    assert(embedPaths.includes('/embed/alpha123456'));
    assert(!embedPaths.includes('/embed/bravo123456'));
    await page.getByRole('button', { name: 'Next Chapter', exact: true }).click();
    await page.getByRole('heading', { name: 'John 2', exact: true }).waitFor();
    await page.evaluate(() => {
      Object.defineProperty(navigator, 'share', {
        value: async ({ url }) => { window.fixtureShareUrl = url; },
      });
    });
    await page.locator('#share').click();
    assert.equal(await page.evaluate(() => window.fixtureShareUrl),
      origin + routePath + '?view=watch&organization=' + first.id);
    assert.equal(await page.locator('[data-watch-giving]').getAttribute('href'),
      routePath + '?view=giving&organization=' + first.id);
    log('shared Watch Live, tenant sermon notes and Bible open with the tenant video');
    if (evidence) await page.screenshot({ path: join(evidence, 'partner-platform-watch.png'), fullPage: true });

    await page.getByRole('link', { name: first.giving.label, exact: true }).click();
    const giving = page.getByRole('link', { name: 'Continue to giving', exact: true });
    await giving.waitFor();
    assert.equal(await giving.getAttribute('href'), '/giving-portal.html');
    await giving.click();
    await page.waitForURL(originForGiving => originForGiving.pathname === '/giving-portal.html');
    const form = new URL(await page.getByTitle('Giving', { exact: true }).getAttribute('src'));
    assert.equal(form.origin, 'https://www.community.givehub.com');
    assert.equal(form.pathname, '/give/56');
    log('giving reaches the existing portal with the GiveHub form request blocked by the test');

    await goto(routePath + '?view=giving');
    await page.evaluate(() => window.fixtureAuthChanged('SIGNED_OUT', null));
    await page.getByRole('heading', { name: 'Page unavailable', exact: true }).waitFor();
    assert.equal(await giving.count(), 0);
    log('a simulated session-end notification removes protected content');
  });

  for (const identity of ['untagged', 'signed-out']) {
    await walkthrough(identity, null, null, 390, async ({ page, goto }) => {
      await goto('/family-hub.html');
      await page.locator('#family-status').filter({ hasNotText: 'Checking your account' }).waitFor();
      assert.equal(await page.getByRole('link', { name: 'Partner Platform', exact: true }).count(), 0);
      for (const view of views) {
        await goto(routePath + view);
        await page.getByRole('heading', { name: 'Page unavailable', exact: true }).waitFor();
        assert.equal(await page.locator('a[href*="giving-portal"], #worship-workspace, a[data-partner-course]').count(), 0);
        assert.equal(await page.getByText(first.name, { exact: true }).count(), 0);
      }
      log(`${identity} sees no Partner Platform menu or content on any view`);
    });
  }

  for (const [identity, own, other, ownCourse, foreignCourse] of [
    ['first', first, second, course, otherCourse], ['second', second, first, otherCourse, course],
  ]) {
    await walkthrough(identity, own, ownCourse, 390, async ({ page, goto }) => {
      await goto(`${routePath}?view=courses&organization=${own.id}`);
      await page.getByText(ownCourse.title, { exact: true }).first().waitFor();
      assert.equal(await page.getByText(foreignCourse.title, { exact: true }).count(), 0);
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
      await goto(`${routePath}?view=courses&organization=${own.id}&course=${foreignCourse.id}&lesson=1`);
      await page.getByText('This course is unavailable.', { exact: true }).waitFor();
      assert.deepEqual(await page.evaluate(() => window.fixtureCalls.map(([name]) => name)),
        ['partner_platform_context', 'partner_course_catalog']);
      for (const view of views) {
        const joiner = view ? '&' : '?';
        await goto(`${routePath}${view}${joiner}organization=${other.id}`);
        await page.getByRole('heading', { name: 'Page unavailable', exact: true }).waitFor();
        assert.equal(await page.getByText(other.name, { exact: true }).count(), 0);
        assert.deepEqual(await page.evaluate(() => window.fixtureCalls.map(([name]) => name)), ['partner_platform_context']);
      }
      log(`${identity} tagged account cannot select the other tenant on any view`);
    });
  }
} finally {
  await browser?.close();
  if (server.listening) server.close();
}
