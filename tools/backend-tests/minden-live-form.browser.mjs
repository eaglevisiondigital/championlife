// Public production check. Never send a registration, OTP or personal data.
// Exercise the real form handler up to its write, then check the prepared request.
import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const site = 'https://championlifefwb.com';
const browser = await chromium.launch({ headless: true });
try {
  const page = await browser.newPage({ serviceWorkers: 'block' });
  const writes = [];
  await page.route('**/*', async route => {
    const request = route.request();
    const url = new URL(request.url());
    if (request.method() === 'GET' && [site, 'https://cdn.jsdelivr.net'].includes(url.origin)) {
      return route.continue();
    }
    if (url.origin === 'https://exdocjbmylgxssanymjk.supabase.co' &&
        url.pathname === '/rest/v1/rpc/outreach_registration_config' &&
        ['POST', 'OPTIONS'].includes(request.method())) return route.continue();
    if (url.hostname === 'exdocjbmylgxssanymjk.supabase.co' &&
        url.pathname === '/rest/v1/outreach_registrations' && request.method() === 'POST') {
      writes.push(request.postDataJSON());
    }
    return route.abort();
  });
  const family = await page.goto(site + '/outreach-register.html?campaign=minden-2026', { waitUntil: 'domcontentloaded' });
  assert.equal(family.status(), 200);
  const household = page.locator('#outreach-registration-app form');
  await household.waitFor({ state: 'visible' });
  assert.match(await page.locator('#registration-title').innerText(), /family fun day/i);
  const primary = household.getByLabel('Primary Adult First Name', { exact: false }).first();
  await primary.fill('DTTEST');
  assert.equal(await primary.inputValue(), 'DTTEST');
  assert.ok(await household.getByRole('button', { name: 'Submit Household Registration' }).isEnabled());
  console.log('Minden Family Fun Day returned 200, loaded the live campaign and accepted input. No waiver or household was submitted.');

  const response = await page.goto(site + '/minden/', { waitUntil: 'domcontentloaded' });
  assert.equal(response.status(), 200);
  const form = page.locator('#mindenDecisionRegistrationForm[data-source="minden_la_2026"]');
  await form.waitFor({ state: 'visible' });
  const button = form.locator('#mindenDecisionSubmit');
  assert.ok(await button.isEnabled());
  console.log('Live Minden page returned 200 with an enabled registration form.');
  await form.locator('[name="first-name"]').fill('DTTEST');
  await form.locator('[name="last-name"]').fill('Form');
  await form.locator('[name="email"]').fill('dttest-form@example.invalid');
  await form.locator('[name="phone"]').fill('8505550184');
  await form.locator('[name="decision"]').selectOption('learn_more');
  await form.locator('[name="consent"]').check();
  await button.click();
  await page.locator('#mindenDecisionFormMsg.error').waitFor({ timeout: 8000 });
  assert.equal(writes.length, 1);
  assert.equal(writes[0].source, 'minden_la_2026');
  assert.equal(writes[0].decision, 'learn_more');
  assert.equal(writes[0].consent, true);
  console.log('Minden prepared one DTTEST registration. The browser stopped the request before transmission.');
} finally {
  await browser.close();
}
