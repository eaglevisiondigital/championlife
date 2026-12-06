import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { appendFile, mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { chromium } from 'playwright';

const production = process.env.MOBILE_HEADER_PRODUCTION_ORIGIN || 'https://championlifefwb.com';
const evidence = process.env.EVIDENCE_DIR;
const desktop = { width: 1280, height: 900 };
const phone = { width: 375, height: 812 };
const watch = {
  name: 'watch', path: '/watch.html', header: '.worship-header',
  nav: 'nav', toggle: '.worship-menu-toggle', give: '.worship-give-mobile',
  links: ['Home', 'About', 'Watch', 'Ministries', 'Outreach', 'Events', 'Next Steps', 'Gatherings']
};
const church = {
  header: '.site-header', nav: '.nav-links', toggle: '.menu-btn', give: '.mobile-nav-give',
  links: ['Home', 'About', 'Watch', 'Supplements', 'Ministries', 'Outreach', 'Events', 'Next Steps']
};
const home = { ...church, name: 'home', path: '/' };
const about = { ...church, name: 'about', path: '/about' };

async function github(endpoint, head) {
  const response = await fetch(
    `${process.env.GITHUB_API_URL}/repos/${process.env.GITHUB_REPOSITORY}/commits/${head}/${endpoint}`,
    {
      headers: { Authorization: `Bearer ${process.env.GH_TOKEN}`, Accept: 'application/vnd.github+json' },
      signal: AbortSignal.timeout(15000)
    }
  );
  assert.ok(response.ok, `GitHub ${endpoint} returned HTTP ${response.status}`);
  return response.json();
}

async function deployPreview() {
  const head = process.env.PR_HEAD_SHA;
  const explicitOrigin = process.env.MOBILE_HEADER_PREVIEW_ORIGIN;
  if (explicitOrigin) return { origin: explicitOrigin, alias: explicitOrigin, head };

  assert.match(head || '', /^[a-f0-9]{40}$/, 'Expected the pull request head SHA');
  const alias = `https://deploy-preview-${process.env.PR_NUMBER}--championlifechurch.netlify.app`;
  const deadline = Date.now() + 6 * 60 * 1000;
  while (Date.now() < deadline) {
    const status = (await github('status', head)).statuses.find(
      entry => entry.context === 'netlify/championlifechurch/deploy-preview'
    );
    assert.ok(!['error', 'failure'].includes(status?.state), status?.description);
    if (status?.state === 'success') {
      assert.equal(new URL(status.target_url).origin, alias);
      const checks = (await github('check-runs', head)).check_runs;
      const deployCheck = checks.find(check => check.name === 'Redirect rules - championlifechurch');
      const deployId = deployCheck?.details_url?.match(/\/deploys\/([a-f0-9]{24})(?:[/?#]|$)/)?.[1];
      if (deployId) return { origin: `https://${deployId}--championlifechurch.netlify.app`, alias, head };
    }
    await delay(10000);
  }
  assert.fail(`Netlify did not report an immutable Deploy Preview for ${head} at ${alias}`);
}

async function openHeader(page, origin, route) {
  const response = await page.goto(new URL(route.path, origin).href, { waitUntil: 'domcontentloaded' });
  assert.equal(response?.status(), 200, `${origin}${route.path} loads successfully`);
  assert.equal(new URL(page.url()).origin, new URL(origin).origin, `${route.path} stays on the tested host`);
  const header = page.locator(route.header);
  await header.locator('img').evaluate(async image => {
    await image.decode();
    await document.fonts.ready;
  });
  return header;
}

async function capture(page, name, clip) {
  return page.screenshot({
    animations: 'disabled',
    ...(clip ? { clip } : {}),
    ...(evidence ? { path: join(evidence, `${name}.png`) } : {})
  });
}

async function desktopHeader(page, origin, route, label) {
  const header = await openHeader(page, origin, route);
  assert.equal(await header.locator(route.toggle).isVisible(), false);
  assert.equal(await header.locator(route.give).isVisible(), false);
  const graphics = await header.evaluate((element, navigationSelector) => {
    const navigation = element.querySelector(navigationSelector);
    const logo = element.querySelector('img');
    const nodes = [element, logo.closest('a'), logo, navigation, ...navigation.querySelectorAll('a')];
    return nodes.map(node => {
      const rect = node.getBoundingClientRect();
      const style = getComputedStyle(node);
      const properties = ['alignItems', 'backgroundColor', 'borderRadius', 'color', 'display',
        'fontFamily', 'fontSize', 'fontWeight', 'gap', 'lineHeight', 'padding'];
      const url = node.matches('a') ? new URL(node.href) : null;
      const destination = url && (url.origin === location.origin ? url.pathname + url.search + url.hash : url.href);
      return {
        destination, text: node.matches('a') ? node.textContent.trim() : null,
        rect: [rect.x, rect.y, rect.width, rect.height],
        style: Object.fromEntries(properties.map(property => [property, style[property]]))
      };
    });
  }, route.nav);
  const [x, y, width, height] = graphics[0].rect;
  const png = await capture(page, `${route.name}-desktop-${label}`, { x, y, width, height });
  return { graphics, screenshotSha256: createHash('sha256').update(png).digest('hex') };
}

async function tapOutsideMenu(page, nav) {
  const point = await nav.evaluate(panel => {
    const firstY = Math.ceil(panel.getBoundingClientRect().bottom) + 40;
    for (let y = firstY; y < innerHeight - 20; y += 16) {
      for (const x of [Math.floor(innerWidth / 2), 32, innerWidth - 32]) {
        const nearby = [[0, 0], [-16, 0], [16, 0], [0, -16], [0, 16]];
        const clear = nearby.every(([dx, dy]) => {
          const target = document.elementFromPoint(x + dx, y + dy);
          return target && !panel.contains(target) && !target.closest('a, button, iframe, input, select, textarea');
        });
        if (clear) return { x, y };
      }
    }
    return null;
  });
  assert.ok(point, 'Found a same-document tap target outside the menu');
  await page.touchscreen.tap(point.x, point.y);
}

async function testPhone(page, origin, route, desktopLinks) {
  const header = await openHeader(page, origin, route);
  const nav = header.locator(route.nav);
  const toggle = header.locator(route.toggle);
  const give = header.locator(route.give);
  const closed = async () => {
    assert.equal(await toggle.getAttribute('aria-expanded'), 'false');
    assert.equal(await nav.isVisible(), false);
  };

  await toggle.waitFor({ state: 'visible' });
  await closed();
  assert.equal(await toggle.getAttribute('aria-controls'), await nav.getAttribute('id'));
  assert.ok(await toggle.getAttribute('aria-controls'), 'The toggle identifies its navigation');
  const visibleControls = await header.locator('a:visible, button:visible').count();
  assert.equal(visibleControls, 3, `${route.path} shows only the lockup, Give and the toggle`);
  const [logoBox, giveBox, toggleBox, headerBox] = await Promise.all([
    header.locator('img').boundingBox(), give.boundingBox(), toggle.boundingBox(), header.boundingBox()
  ]);
  const center = box => box.y + box.height / 2;
  assert.ok(headerBox.height <= 86, `${route.path} header is compact at ${headerBox.height}px`);
  assert.ok(logoBox.x + logoBox.width <= giveBox.x && giveBox.x + giveBox.width <= toggleBox.x,
    `${route.path} fits the lockup, Give and toggle side by side`);
  assert.ok(Math.abs(center(logoBox) - center(giveBox)) <= 4 && Math.abs(center(giveBox) - center(toggleBox)) <= 4,
    `${route.path} mobile controls are aligned in one row`);
  assert.ok(toggleBox.x + toggleBox.width <= phone.width, `${route.path} toggle fits in the viewport`);
  assert.equal(await give.evaluate(link => new URL(link.href).pathname), desktopLinks.find(link => link.text === 'Give').destination);
  await capture(page, `${route.name}-mobile-closed`);

  await toggle.tap();
  assert.equal(await toggle.getAttribute('aria-expanded'), 'true');
  const links = await nav.locator('a:visible').evaluateAll(anchors => anchors.map(anchor => ({
    text: anchor.textContent.trim(),
    destination: new URL(anchor.href).pathname + new URL(anchor.href).search + new URL(anchor.href).hash,
    height: anchor.getBoundingClientRect().height
  })));
  assert.deepEqual(links.map(link => link.text), route.links);
  assert.ok(links.every(link => link.height >= 44), `${route.path} has 44px mobile navigation targets`);
  for (const { text, destination } of links) {
    assert.equal(destination, desktopLinks.find(link => link.text === text).destination, `${text} destination`);
  }
  await capture(page, `${route.name}-mobile-open`);

  await toggle.tap();
  await closed();
  await toggle.tap();
  await tapOutsideMenu(page, nav);
  await closed();

  await toggle.press('Enter');
  const firstLink = nav.locator('a:visible').first();
  await firstLink.focus();
  assert.equal(await firstLink.evaluate(link => {
    const style = getComputedStyle(link);
    return link.matches(':focus-visible') && style.outlineStyle !== 'none' && parseFloat(style.outlineWidth) > 0;
  }), true, `${route.path} links show keyboard focus`);
  await page.keyboard.press('Escape');
  await closed();
  assert.equal(await toggle.evaluate(button => button === document.activeElement), true);

  await toggle.tap();
  const targetLink = route === about ? 'Watch' : 'About';
  const destination = links.find(link => link.text === targetLink).destination;
  await Promise.all([
    page.waitForURL(url => url.origin === new URL(origin).origin &&
      url.pathname.replace(/\.html$/, '') === destination.replace(/\.html$/, ''), { waitUntil: 'domcontentloaded' }),
    nav.getByRole('link', { name: targetLink, exact: true }).tap()
  ]);
  assert.equal(await page.locator('.worship-header nav, .site-header .nav-links').isVisible(), false);
  await capture(page, `${route.name}-mobile-after-link`);
  return { path: route.path, height: headerBox.height, links: links.map(link => link.text), navigatedTo: page.url() };
}

if (evidence) await mkdir(evidence, { recursive: true });
const preview = await deployPreview();
console.log(`Testing ${preview.origin}, Deploy Preview ${preview.alias}, against ${production}`);
const browser = await chromium.launch({ executablePath: process.env.CHROME_EXECUTABLE || undefined });
try {
  const desktopContext = await browser.newContext({ viewport: desktop, reducedMotion: 'reduce' });
  const mobileContext = await browser.newContext({ viewport: phone, isMobile: true, hasTouch: true, reducedMotion: 'reduce' });
  const desktopPage = await desktopContext.newPage();
  const mobilePage = await mobileContext.newPage();
  const results = [];
  for (const route of [watch, home, about]) {
    const baseline = await desktopHeader(desktopPage, production, route, 'production');
    const candidate = await desktopHeader(desktopPage, preview.origin, route, 'preview');
    assert.deepEqual(candidate.graphics, baseline.graphics, `${route.path} desktop geometry, typography and destinations match`);
    assert.equal(candidate.screenshotSha256, baseline.screenshotSha256, `${route.path} desktop header pixels match`);
    const mobile = await testPhone(mobilePage, preview.origin, route, candidate.graphics.filter(item => item.text));
    results.push({ ...mobile, desktopHeaderSha256: candidate.screenshotSha256 });
    console.log(`PASS ${route.path}: desktop pixels match, ${mobile.height}px mobile header, ${mobile.links.length} links, navigated to ${mobile.navigatedTo}`);
  }
  if (evidence) await writeFile(join(evidence, 'results.json'), JSON.stringify({ production, preview, desktop, phone, results }, null, 2));
  if (process.env.GITHUB_STEP_SUMMARY) await appendFile(process.env.GITHUB_STEP_SUMMARY, [
    '## Mobile header browser evidence', '',
    `Tested [Deploy Preview](${preview.alias}) at [immutable deploy](${preview.origin}) against [production](${production}).`, '',
    '| Page | 375px closed height | Menu links | Mobile link tap | 1280px desktop |',
    '| --- | --- | --- | --- | --- |',
    ...results.map(result => `| ${result.path} | ${result.height}px | ${result.links.length} | ${new URL(result.navigatedTo).pathname} | Pixel-identical |`),
    '', 'Toggle, outside tap, keyboard focus and Escape passed on all three pages. Screenshots are in the mobile-header-preview-evidence artifact.', ''
  ].join('\n'));
} finally {
  await browser.close();
}
