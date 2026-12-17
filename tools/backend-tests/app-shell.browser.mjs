// Mobile browser proof with a simulated outer shell. No Auth or network traffic.
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { cp, mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { applyAppShell } from '../site-build/app-shell.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));
const pages = new Map([
  ['family-hub.html', '#family-legacy-home img'],
  ['tenant-account-sign-in.html', '#sign-in-logo'],
  ['tenant-account-finish.html', '#finish-logo'],
  ['tenant-account-home.html', '#account-home-logo'],
  ['discipleship-login.html', '.site-header .brand img'],
  ['index.html', '.site-header .brand img, .hero-mobile-logo img'],
  ['minden-serve.html', 'header.brand img'],
  ['outreach-register.html', '#registration-logo'],
  ['staff-outreach-registration.html', '.campaign-brand img'],
  ['watch.html', '.worship-header img'],
]);
const output = await mkdtemp(join(tmpdir(), 'gp-app-shell-'));
const origin = 'https://shell.test';
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined),
});
try {
  for (const name of pages.keys()) await cp(join(root, name), join(output, name));
  await applyAppShell(output, pages.keys());
  await applyAppShell(output, pages.keys());
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await context.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.origin !== origin) return route.abort();
    const name = url.pathname.slice(1);
    if (pages.has(name)) return route.fulfill({ path: join(output, name) });
    if (name === 'shell') return route.fulfill({
      contentType: 'text/html',
      body: '<img src="/assets/images/logo-gold.png" width="142" alt="Simulated shell"><iframe src="/family-hub.html?app=goodbarber"></iframe>',
    });
    if (name === 'assets/js/app-shell.js' || name === 'assets/images/logo-gold.png' ||
        /^assets\/css\/[a-z0-9-]+\.css$/.test(name)) return route.fulfill({ path: join(root, name) });
    return route.abort();
  });
  const page = await context.newPage();
  const family = origin + '/family-hub.html';
  await page.goto(family);
  assert(await page.locator('#family-legacy-home img').isVisible(), 'ordinary web keeps its logo');
  await page.goto(origin + '/shell');
  assert.equal(await page.locator('img:visible').count(), 1);
  const frame = page.frameLocator('iframe');
  assert.equal(await frame.locator('header img:visible').count(), 0, 'no repeated page logo');
  assert(await frame.getByRole('link', { name: 'Champion Life home' }).isVisible(), 'home link preserved');
  for (const [file, selector] of pages) {
    await page.goto(origin + '/' + file);
    assert.equal(await page.locator('script[src="/assets/js/app-shell.js"]').count(), 1);
    assert.equal(await page.locator('html').getAttribute('data-app-shell'), 'goodbarber', file);
    const logos = page.locator(selector);
    assert(await logos.count() > 0, file);
    // Some account and registration logos are only revealed by their own scripts.
    await logos.evaluateAll(nodes => nodes.forEach(node => { node.hidden = false; }));
    for (const logo of await logos.all()) {
      assert(!await logo.isVisible(), file);
      assert(await logo.evaluate(img => getComputedStyle(img).display === 'none' ||
        getComputedStyle(img.parentElement).display === 'none'), file);
    }
  }
  await page.goto(family);
  await page.evaluate(() => {
    document.querySelector('main').insertAdjacentHTML('beforeend',
      '<img data-kids-logo width="40" height="40"><img class="classroom-print-room-logo" width="40" height="40">');
    document.getElementById('family-sign-out').hidden = false;
  });
  assert(!await page.locator('[data-kids-logo]').isVisible());
  assert(await page.locator('.classroom-print-room-logo').isVisible());
  assert(await page.locator('#family-sign-out').isVisible());
  await page.goto(family + '?app=web');
  assert(await page.locator('#family-legacy-home img').isVisible());
  const bridge = await context.newPage();
  await bridge.addInitScript(() => { window.GoodBarber = {}; });
  await bridge.goto(family);
  assert(!await bridge.locator('#family-legacy-home img').isVisible());
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'userAgent', { value: 'Mobile GoodBarber/1.0' });
    Object.defineProperty(window, 'sessionStorage', { get() { throw Error('storage blocked'); } });
  });
  await page.goto(family);
  assert(!await page.locator('#family-legacy-home img').isVisible());
  console.log(`Passed shell simulation on ${pages.size} routes, including web, same-tab redirects, and UA without storage.`);
} finally {
  await browser.close();
  await rm(output, { recursive: true, force: true });
}
