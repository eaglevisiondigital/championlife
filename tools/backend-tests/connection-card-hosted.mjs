// Run from the checkout or pass its absolute path. No secrets, test keys or storage state required.
// node tools/backend-tests/connection-card-hosted.mjs 247 [repo root] [output directory]
import assert from 'node:assert/strict';
import { createHash, randomBytes } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';

const [pr, checkout = '.', output = 'work/hosted/proof-' + pr] = process.argv.slice(2);
assert.equal(pr, '247', 'This proof is scoped to PR 247.');
const origin = 'https://deploy-preview-' + pr + '--championlifechurch.netlify.app';
const endpoint = origin + '/.netlify/functions/guest-intake';
const card = origin + '/connection-card';
const dreamPath = /^\/dream-track-access(?:\.html|\/)?$/;
const require = createRequire(resolve(checkout, 'tools/backend-tests/package.json'));
const { chromium } = require('playwright');
const { JSDOM } = require('jsdom');
const digest = data => createHash('sha256').update(data).digest('hex');
const rowan = {
  firstName: 'Rowan', lastName: 'TEST Preview',
  email: 'guest-preview+rowan-test-' + randomBytes(6).toString('hex') + '@example.invalid',
};
const casey = { firstName: 'Casey', lastName: 'TEST Original' };
const family = {
  spouseName: 'Avery Preview', kids: [{ firstName: 'Blair', age: 8 }, { firstName: 'Kai', age: 0 }],
  attendedClassToday: true,
};
const evidence = { origin, started: new Date().toISOString(), rowan, casey, family, assetChecks: [], submissions: [] };
await mkdir(output, { recursive: true });
const save = async () => writeFile(resolve(output, 'proof.json'), JSON.stringify(evidence, null, 2) + '\n');
const image = async (page, name) => page.screenshot({ path: resolve(output, name + '.png'), fullPage: true });

// Netlify Pretty URLs rewrite internal anchors. Deploy previews append a platform toolbar.
// Preserve the rest of the DOM, including child field templates, for the candidate comparison.
function htmlDigest(bytes, hosted) {
  const dom = new JSDOM(bytes.toString('utf8'), { url: card });
  try {
    const doc = dom.window.document;
    const toolbar = doc.body.lastElementChild;
    if (hosted && toolbar?.matches('div[data-netlify-deploy-id][data-netlify-site-id][data-vcs="github"][style="position:fixed"]')) {
      assert.equal(toolbar.dataset.netlifySiteId, '2b2af9ba-7001-4e96-9aef-44f012cc4397');
      assert.match(toolbar.dataset.netlifyDeployId, /^[a-f0-9]{24}$/);
      if (evidence.deployId) assert.equal(toolbar.dataset.netlifyDeployId, evidence.deployId);
      evidence.deployId = toolbar.dataset.netlifyDeployId;
      assert.equal(toolbar.children.length, 1);
      assert.ok(toolbar.firstElementChild.matches('script[async][src="/.netlify/scripts/cdp"]'));
      toolbar.remove();
    }
    for (const link of doc.querySelectorAll('a[href]')) {
      const url = new URL(link.href);
      if (url.origin === origin) {
        link.setAttribute('href', (url.pathname.replace(/\/index\.html$/, '/').replace(/\.html$/, '').replace(/\/$/, '') || '/') + url.search + url.hash);
      }
    }
    while (doc.body.lastChild?.nodeType === 3 && !doc.body.lastChild.textContent.trim()) doc.body.lastChild.remove();
    return digest(dom.serialize());
  } finally {
    dom.window.close();
  }
}

const files = ['connection-card.html', 'assets/js/connection-card.js', 'assets/css/connection-card.css',
  'assets/js/site.js', 'assets/css/styles.css'];
const expected = new Map(await Promise.all(files.map(async file => [file, await readFile(resolve(checkout, file))])));
const executablePath = process.env.TEST_CHROMIUM_BIN ||
  (!existsSync(chromium.executablePath()) && existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined);
const browser = await chromium.launch({ executablePath });
const fresh = async () => {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, serviceWorkers: 'block',
  });
  assert.equal((await context.cookies()).length, 0);
  const page = await context.newPage();
  page.setDefaultTimeout(25000);
  const field = name => page.locator('[name="' + name + '"]');
  let authorized = null;
  let reply;
  let denied = null;

  // Chromium sends the requests itself. The guard permits no foreign hosts, including redirect hops.
  // No DOM injection, request rewrites, mock responses, or cookies supplied by the runner.
  const cdp = await context.newCDPSession(page);
  await cdp.send('Network.enable');
  await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
  await cdp.send('Fetch.enable', { patterns: [
    { urlPattern: '*', requestStage: 'Request' },
    { urlPattern: endpoint, requestStage: 'Response' },
  ] });
  cdp.on('Fetch.requestPaused', async ({ requestId, request, networkId, responseStatusCode }) => {
    const abort = () => cdp.send('Fetch.failRequest', { requestId, errorReason: 'BlockedByClient' }).catch(() => {});
    try {
      const url = new URL(request.url);
      if (url.origin !== origin || url.username || url.password) return abort();
      if (responseStatusCode) {
        // Read only the public JSON before the return visit navigates away.
        if (responseStatusCode === 200) {
          const { body, base64Encoded } = await cdp.send('Fetch.getResponseBody', { requestId });
          reply = JSON.parse(base64Encoded ? Buffer.from(body, 'base64').toString() : body);
        }
        await cdp.send('Fetch.continueResponse', { requestId });
        return;
      }
      if (request.method === 'GET') {
        if (!(url.href === card || dreamPath.test(url.pathname) || url.pathname.startsWith('/assets/'))) return abort();
      } else if (request.method === 'POST' && url.href === endpoint && authorized) {
        const permitted = authorized;
        authorized = null;
        const raw = request.postData ?? (await cdp.send('Network.getRequestPostData', { requestId: networkId })).postData;
        const { requestId: id, ...body } = JSON.parse(raw);
        if (!permitted.action) {
          assert.match(id, /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/);
        }
        const nonempty = Object.fromEntries(Object.entries(body).filter(([, value]) => value !== ''));
        assert.deepEqual(nonempty, permitted, 'Unexpected card payload');
      } else return abort();
      await cdp.send('Fetch.continueRequest', { requestId });
    } catch {
      denied = 'Request failed the preview guard';
      await abort();
    }
  });

  async function openCard() {
    const [html, ...assets] = await Promise.all([
      page.goto(card, { waitUntil: 'load' }),
      ...files.slice(1).map(file => page.waitForResponse(origin + '/' + file)),
    ]);
    assert.equal(page.url(), card);
    for (const [i, response] of [html, ...assets].entries()) {
      const file = files[i];
      assert.equal(response.status(), 200, file);
      const bytes = await response.body();
      const local = expected.get(file);
      const actualHash = digest(bytes);
      const candidateHash = digest(local);
      const check = { file, http: response.status(), actualHash, candidateHash };
      evidence.assetChecks.push(check);
      if (i === 0) {
        check.actualDOM = htmlDigest(bytes, true);
        check.candidateDOM = htmlDigest(local, false);
        assert.equal(check.actualDOM, check.candidateDOM, 'Unexpected Connection Card DOM');
      } else assert.equal(actualHash, candidateHash, 'Unexpected ' + file);
    }
    assert.equal(await page.locator('#connection-card-form').evaluate(form => form.action), endpoint);
    console.log('Verified hosted Connection Card and assets', evidence.deployId || origin);
    await save();
  }

  async function send(expectedPayload, click) {
    assert.equal(page.url(), card);
    assert.equal(denied, null);
    reply = undefined;
    authorized = expectedPayload;
    const [response] = await Promise.all([
      page.waitForResponse(r => r.url() === endpoint && r.request().method() === 'POST'), click(),
    ]);
    assert.equal(authorized, null);
    assert.equal(denied, null);
    const body = response.request().postDataJSON();
    const entry = { action: body.action || 'submit', visitNumber: body.visitNumber,
      requestId: body.requestId, http: response.status(), received: new Date().toISOString() };
    evidence.submissions.push(entry);
    await save();
    console.log(JSON.stringify(entry));
    assert.equal(response.status(), 200, 'Guest intake rejected ' + entry.action);
    const json = reply;
    assert.equal(json.ok, true);
    if (body.action === 'prefill') {
      assert.equal(json.details?.email, rowan.email);
      assert.equal(json.details.firstName, rowan.firstName);
      assert.equal(json.details.lastName, rowan.lastName);
    } else assert.deepEqual(json, { ok: true });
    return entry;
  }

  const submit = () => page.locator('#connection-card-form button[type="submit"]').click();
  async function first(person, label) {
    await openCard();
    for (const [name, value] of Object.entries(person)) await field(name).fill(value);
    await image(page, label + '-card');
    const entry = await send({ visitNumber: 1, ...person, interests: [], kids: [], attendedClassToday: false }, submit);
    await page.getByRole('heading', { name: 'Thank you for connecting!' }).waitFor();
    entry.thankYou = true;
    console.log('Thank you in fresh context', person.firstName, person.lastName);
    entry.namesOnly = !person.email;
    await image(page, label + '-thanks');
    await save();
  }

  async function returning() {
    await openCard();
    await send({ action: 'prefill' }, () => field('visitNumber').selectOption('2'));
    await page.waitForFunction(email => document.querySelector('[name=email]').value === email, rowan.email);
    await field('spouseName').fill(family.spouseName);
    for (const [index, child] of family.kids.entries()) {
      if (index) await page.getByRole('button', { name: 'Add another child' }).click();
      await field('childFirstName').nth(index).fill(child.firstName);
      await field('childAge').nth(index).fill(String(child.age));
    }
    await field('attendedClassToday').check();
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await image(page, '02-family-card');
    const [entry, navigation] = await Promise.all([
      send({ visitNumber: 2, ...family, interests: [] }, submit),
      page.waitForResponse(r => r.request().isNavigationRequest() && dreamPath.test(new URL(r.url()).pathname) && r.status() === 200),
    ]);
    await page.waitForURL(url => url.origin === origin && dreamPath.test(url.pathname), { waitUntil: 'domcontentloaded' });
    await page.getByRole('heading', { name: 'Join Dream Track' }).waitFor();
    entry.redirect = page.url();
    console.log('Returned to Dream Track', entry.redirect);
    entry.destinationHTTP = navigation.status();
    await image(page, '03-dream-track');
    await save();
  }
  async function readSavedCard() {
    const submitted = evidence.submissions.at(-1);
    const response = await context.request.post(endpoint, {
      headers: { Origin: origin }, data: { action: 'proof', requestId: submitted.requestId }, maxRedirects: 0
    });
    assert.equal(response.status(), 200, 'Separate database read failed');
    const { record } = await response.json();
    console.log('PostgreSQL readback', JSON.stringify(record));
    submitted.readback = record;
    await save();
    assert.equal(record.requestId, submitted.requestId);
    assert.equal(record.visitNumber, submitted.visitNumber);
    assert.ok(record.personId && record.registrationId);
    if (submitted.namesOnly) {
      assert.equal(record.name, 'Casey TEST Original');
      assert.equal(record.attendedClassToday, false);
      assert.equal(record.householdId, null);
      assert.deepEqual(record.members, []);
      assert.equal(record.lastClassOn, null);
    } else {
      assert.equal(record.name, 'Rowan TEST Preview');
      assert.equal(record.attendedClassToday, true);
      assert.match(record.lastClassOn, /^\d{4}-\d{2}-\d{2}$/);
      assert.ok(record.householdId && record.spouseId);
      assert.equal(record.members.length, 4);
      assert.equal(new Set(record.members.map(m => m.personId)).size, 4);
      assert.equal(record.members.find(m => m.personId === record.personId)?.name, record.name);
      assert.equal(record.members.find(m => m.personId === record.spouseId)?.name, family.spouseName);
      assert.deepEqual(record.members.filter(m => m.relationship === 'child').map(m => [m.name, m.age]),
        [['Blair TEST Preview', 8], ['Kai TEST Preview', 0]]);
    }
  }
  return { context, first, returning, readSavedCard };
};

try {
  const named = await fresh();
  await named.first(rowan, '01-rowan');
  await named.returning();
  await named.readSavedCard();
  await named.context.close();
  const minimum = await fresh();
  await minimum.first(casey, '04-casey');
  await minimum.readSavedCard();
  await minimum.context.close();
  evidence.complete = true;
} finally {
  await save();
  await browser.close();
}
