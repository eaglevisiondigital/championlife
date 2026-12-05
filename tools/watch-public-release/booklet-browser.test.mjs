// Local browser readback of two byte-pinned booklets through the public handler.
// Catalog and storage are isolated fixtures, and every request is intercepted.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {existsSync, readFileSync} from 'node:fs';
import {extname, join, resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createSermonNotesHandler} from '../../netlify/functions/sermon-notes.mjs';
import {catalog} from './sermon-catalog.fixture.mjs';

const root = resolve(process.env.WATCH_ROOT || '.');
const playwright = resolve(process.env.WATCH_PLAYWRIGHT || 'tools/backend-tests/node_modules/playwright/index.mjs');
const {chromium, webkit, devices} = await import(pathToFileURL(playwright));
const origin = 'https://championlifefwb.com';
const csp = /Content-Security-Policy\s*=\s*"([^"]*)"/.exec(readFileSync(join(root, 'netlify.toml'), 'utf8'))?.[1];
assert.ok(csp, 'Watch CSP required');
const mime = {
 '.html': 'text/html',
 '.js': 'text/javascript',
 '.mjs': 'text/javascript',
 '.css': 'text/css',
 '.json': 'application/json',
 '.png': 'image/png',
 '.webp': 'image/webp',
 '.svg': 'image/svg+xml'
};
const booklets = [
 {
  entry: catalog.current,
  sha256: 'af3c9111f5d50f6afb294e7c73b1e2e889269b2b0f5149df9b56cab4cd2dd875'
 },
 {
  entry: catalog.archive[0],
  sha256: '9465d539bc7c267a68cc24031d9de5f84a37bfec51037c15571931e89d72e4e1'
 }
];
const storage = new Map(booklets.map(({entry}) => [
 entry.slug,
 readFileSync(join(root, 'booklets', entry.slug, 'index.html'))
]));
const previewRef = 'abcdefghijklmnopqrst';
const handler = createSermonNotesHandler({
 env: {
  CONTEXT: 'deploy-preview',
  CHAMPION_SERMON_PREVIEW_BRANCH: 'sermon-browser-fixture',
  CHAMPION_PREVIEW_SUPABASE_URL: `https://${previewRef}.supabase.co`,
  CHAMPION_PREVIEW_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_browser_fixture'
 },
 targets: {denied: [], branches: {'sermon-browser-fixture': previewRef}},
 fetcher: async (url, options) => {
  const rpc = new URL(url).pathname;
  if (rpc.endsWith('/sermon_notes_catalog')) return Response.json(catalog);
  assert.ok(rpc.endsWith('/sermon_notes_booklet'));
  const {p_slug: slug} = JSON.parse(options.body);
  return Response.json(storage.get(slug)?.toString('base64') ?? null);
 }
});

async function proveBooklet(page, selector, {entry, sha256}, responsePromise) {
 const response = await responsePromise;
 assert.equal(response.status(), 200);
 assert.equal(createHash('sha256').update(await response.body()).digest('hex'), sha256);
 const iframe = page.locator(selector);
 assert.equal(await iframe.getAttribute('sandbox'), 'allow-scripts');
 assert.equal(await iframe.evaluate(frame => frame.contentDocument), null, 'booklet has an opaque origin');
 assert.equal(await iframe.getAttribute('src'), entry.href);
 const frame = page.frameLocator(selector);
 await frame.locator('.page.active').waitFor();
 assert.equal(await frame.locator('.face.page').count(), 6);
 assert.equal(await frame.locator('#prevBtn').isDisabled(), true);
 await frame.locator('#nextBtn').click();
 assert.equal(await frame.locator('#counter').textContent(), 'Page 2 of 6');
 await frame.locator('#flipper:not(.show)').waitFor({state: 'attached'});
 await frame.locator('#prevBtn').click();
 assert.equal(await frame.locator('#counter').textContent(), 'Cover');
}

const targets = [
 {name: 'chromium desktop', engine: chromium, options: {viewport: {width: 1440, height: 900}}, executablePath: process.env.WATCH_CHROMIUM_EXECUTABLE},
 {name: 'webkit mobile', engine: webkit, options: devices['iPhone 13']}
];
const results = [];
for (const {name, engine, options, executablePath} of targets.slice(0, process.env.WATCH_CHROMIUM_ONLY === '1' ? 1 : 2)) {
 const browser = await engine.launch({executablePath});
 try {
  const context = await browser.newContext(options);
  const blocked = [];
  const errors = [];
  await context.route('**/*', async route => {
   const request = route.request();
   const {origin: requestOrigin, pathname} = new URL(request.url());
   if (request.method() === 'GET' && requestOrigin === 'https://fonts.googleapis.com') {
    return route.fulfill({contentType: 'text/css', body: ''});
   }
   if (request.method() === 'GET' && requestOrigin === origin) {
    if (pathname === '/api/sermon-notes/catalog' || pathname.startsWith('/booklets/')) {
     const response = await handler(new Request(request.url()));
     return route.fulfill({status: response.status, headers: Object.fromEntries(response.headers), body: Buffer.from(await response.arrayBuffer())});
    }
    if (pathname === '/.netlify/functions/youtube-live') return route.fulfill({json: {live: false, videoId: null}});
    const file = resolve(root, '.' + (pathname === '/sermon-notes' ? '/sermon-notes.html' : pathname));
    if (file.startsWith(root + '/') && existsSync(file)) {
     const headers = pathname === '/watch.html' ? {'Content-Security-Policy': csp} : {};
     return route.fulfill({contentType: mime[extname(file)], body: readFileSync(file), headers});
    }
   }
   blocked.push(request.url());
   return route.abort();
  });
  const page = await context.newPage();
  page.setDefaultTimeout(10000);
  page.on('pageerror', error => errors.push(error.message));

  const currentResponse = page.waitForResponse(response => response.url() === origin + catalog.current.href);
  await page.goto(origin + '/sermon-notes');
  await proveBooklet(page, '#sermon-booklet', booklets[0], currentResponse);
  assert.equal(await page.locator('#sermon-notes-title').textContent(), catalog.current.title + ' · December 2, 2026');
  assert.equal(await page.locator('#sermon-notes-byline').textContent(), catalog.current.speaker + ' · Wednesday Worship');
  assert.equal(await page.getByRole('link', {name: 'Open Full Booklet'}).getAttribute('href'), catalog.current.href);
  assert.deepEqual(await page.locator('#sermon-archive a').evaluateAll(links => links.map(link => link.getAttribute('href'))), catalog.archive.map(entry => entry.href));
  results.push(name + ' sermon notes');

  await page.clock.setFixedTime(new Date('2026-11-22T16:35:00Z'));
  const archiveResponse = page.waitForResponse(response => response.url() === origin + catalog.archive[0].href);
  await page.goto(origin + '/watch.html');
  await page.locator('#published-booklet-host iframe').scrollIntoViewIfNeeded();
  await proveBooklet(page, '#published-booklet-host iframe', booklets[1], archiveResponse);
  const selection = page.locator('#booklet-selection');
  assert.equal(await selection.inputValue(), catalog.archive[0].slug);
  assert.deepEqual(await selection.locator('option').evaluateAll(nodes => nodes.map(node => node.value)), [catalog.current.slug, ...catalog.archive.map(entry => entry.slug)]);
  await selection.selectOption(catalog.current.slug);
  assert.equal(await page.locator('#published-booklet-host iframe').getAttribute('src'), catalog.current.href);
  await page.goto(origin + '/watch.html?gathering=prayer');
  assert.equal(await page.locator('#pastor').isHidden(), true);
  assert.equal(await page.locator('#published-booklet-host iframe').count(), 0);
  assert.deepEqual(blocked, []);
  assert.deepEqual(errors, []);
  results.push(name + ' Watch');
 } finally {
  await browser.close();
 }
}
console.log(JSON.stringify({status: 'PASS', cases: results, mode: 'isolated browser and storage fixtures', hostedProof: 'HOSTED-PROOF-PENDING'}));
