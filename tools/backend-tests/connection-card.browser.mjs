// Local browser contract only. Every request is intercepted, including guest intake.
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const root = fileURLToPath(new URL('../../', import.meta.url));
const origin = 'https://connection-card.example.invalid';
const guest = { firstName: 'Rowan', lastName: 'TEST Preview', email: 'guest-preview+rowan@example.invalid' };
const browser = await chromium.launch({ executablePath: process.env.TEST_CHROMIUM_BIN });

async function exercise(width, visit) {
  const mobile = width < 600;
  const context = await browser.newContext({
    viewport: { width, height: mobile ? 844 : 960 }, isMobile: mobile, hasTouch: mobile,
    serviceWorkers: 'block',
  });
  const submissions = [];
  const errors = [];
  await context.route('**/*', async route => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.origin !== origin) return route.abort();
    if (request.method() === 'POST' && url.pathname === '/.netlify/functions/guest-intake') {
      const card = request.postDataJSON();
      if (card.action === 'prefill') return route.fulfill({ json: { ok: true, details: guest } });
      submissions.push(card);
      // A retry must keep the answers and reuse the request ID.
      if (visit > 1 && submissions.length === 1) return route.fulfill({ status: 503, json: {} });
      return route.fulfill({ json: { ok: true } });
    }
    if (request.method() !== 'GET') return route.abort();
    if (url.pathname === '/dream-track-access.html') return route.fulfill({ contentType: 'text/html', body: '' });
    if (url.pathname === '/connection-card') return route.fulfill({ path: resolve(root, 'connection-card.html') });
    if (url.pathname.startsWith('/assets/')) return route.fulfill({ path: resolve(root, url.pathname.slice(1)) });
    return route.abort();
  });
  const page = await context.newPage();
  page.setDefaultTimeout(5000);
  page.on('pageerror', err => errors.push(err.message));
  await page.goto(origin + '/connection-card');
  const field = name => page.locator(`[name="${name}"]`);
  const spouse = page.getByLabel("Spouse's Name");
  const attended = page.getByRole('checkbox', { name: 'I attended a class today' });
  const add = page.getByRole('button', { name: 'Add another child' });
  const submit = page.getByRole('button', { name: 'Submit', exact: true });
  const names = field('childFirstName');
  const ages = field('childAge');
  const screenshot = async () => {
    if (!process.env.EVIDENCE_DIR) return;
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
    await page.screenshot({
      path: resolve(process.env.EVIDENCE_DIR, `connection-card-${width}-visit-${visit}.png`),
      fullPage: true,
    });
  };
  assert.equal(await spouse.isVisible(), false);
  assert.equal(await attended.isChecked(), false);
  assert.equal(await names.count(), 1);
  if (visit === 1) {
    // A fresh browser with only the two original required fields.
    await field('firstName').fill(guest.firstName);
    await field('lastName').fill(guest.lastName);
    await submit.click();
    await page.getByText('Thank you for connecting!').waitFor();
    await screenshot();
    assert.equal(submissions.length, 1);
    const [card] = submissions;
    assert.equal(card.visitNumber, 1);
    assert.equal(card.firstName, guest.firstName);
    assert.equal(card.lastName, guest.lastName);
    assert.ok(!card.spouseName);
    assert.deepEqual(card.kids, []);
    assert.equal(card.attendedClassToday, false);
  } else {
    await field('visitNumber').selectOption(String(visit));
    await page.waitForFunction(email => document.querySelector('[name=email]').value === email, guest.email);
    await spouse.fill('Avery');
    await submit.click();
    assert.equal(submissions.length, 0, 'A spouse needs a first and last name when provided');
    await spouse.fill(' Avery TEST Preview ');
    await attended.check();
    await page.getByLabel('Small Groups').check();
    await page.getByLabel('Volunteering').check();
    await names.first().fill(' Blair ');
    for (const age of ['', '-1', '1.5', '121']) {
      await ages.first().fill(age);
      await submit.click();
      assert.equal(submissions.length, 0, `Invalid age "${age}" must not submit`);
    }
    await ages.first().fill('8');
    for (let i = 1; i < 6; i++) await add.click();
    assert.equal(await names.count(), 6);
    assert.equal(await ages.count(), 6);
    await ages.last().fill('0');
    await submit.click();
    assert.equal(submissions.length, 0, 'An age without a name must not submit');
    await names.last().fill('Kai');
    await names.nth(1).fill('Removed');
    await ages.nth(1).fill('5');
    for (let i = 0; i < 4; i++) await page.getByRole('button', { name: 'Remove child 2' }).click();
    assert.equal(await names.count(), 2);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
    await screenshot();
    await submit.click();
    await page.getByRole('alert').waitFor();
    await submit.click();
    await page.waitForURL(origin + '/dream-track-access.html');
    assert.equal(submissions.length, 2);
    const [card, retry] = submissions;
    assert.match(card.requestId, /^[0-9a-f-]{36}$/);
    assert.deepEqual(retry, card);
    assert.equal(card.visitNumber, visit);
    assert.equal(card.spouseName, 'Avery TEST Preview');
    assert.deepEqual(card.kids, [{ firstName: 'Blair', age: 8 }, { firstName: 'Kai', age: 0 }]);
    assert.equal(card.attendedClassToday, true);
    assert.deepEqual(card.interests, ['Volunteering', 'Small Groups']);
    for (const key of ['childFirstName', 'childAge', 'firstName', 'lastName', 'email']) {
      assert.ok(!(key in card), `Unexpected raw or unedited prefilled field ${key}`);
    }
  }
  assert.deepEqual(errors, []);
  await context.close();
  console.log(`PASS connection card Chromium ${width}px, visit ${visit} (intercepted guest intake)`);
}

try {
  await exercise(390, 1);
  await exercise(390, 2);
  await exercise(1440, 3);
} finally {
  await browser.close();
}
