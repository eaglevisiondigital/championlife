// Block all outgoing requests. Exercise the form's real default-button behavior.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { chromium } from 'playwright';

const file = path => readFile(new URL('../../' + path, import.meta.url), 'utf8');
const browser = await chromium.launch({ headless: true });
try {
  for (const trigger of ['click', 'keyboard', 'tap']) {
    const page = await browser.newPage({
      viewport: { width: trigger === 'tap' ? 390 : 1200, height: 870 },
      hasTouch: trigger === 'tap'
    });
    const posts = [];
    await page.route('**/*', async route => {
      const request = route.request();
      const path = new URL(request.url()).pathname;
      if (path === '/connection-card') {
        return route.fulfill({ contentType: 'text/html', body: await file('connection-card.html') });
      }
      if (path === '/assets/js/connection-card.js') {
        return route.fulfill({ contentType: 'application/javascript', body: await file(path.slice(1)) });
      }
      if (path === '/.netlify/functions/guest-intake') {
        posts.push(request.postDataJSON());
        return route.fulfill({ json: { ok: true } });
      }
      return route.abort();
    });
    await page.goto('https://church.example.test/connection-card');
    const field = name => page.locator('[name="' + name + '"]');
    const submit = page.locator('#connection-card-form button[type=submit]');
    await field('firstName').fill('DTTEST');
    await field('lastName').fill('Card');
    await page.locator('[value="Prayer Request"]').check();
    await page.locator('[value="I\'m New"]').check();
    await field('notes').fill('DTTEST');
    await field('notes').press('End');
    await field('notes').press('Enter');
    await field('notes').pressSequentially('Prayer');
    await field('localArea').selectOption('Yes');
    await field('phone').press('Enter');
    await page.locator('#connection-card-form').evaluate(form => form.requestSubmit());
    assert.equal(await submit.isEnabled(), true);
    assert.equal(posts.length, 0);
    if (trigger === 'keyboard') await submit.press('Enter');
    else if (trigger === 'tap') await submit.tap();
    else await submit.click();
    await page.locator('#connection-card-confirmation').waitFor({ state: 'visible' });
    assert.equal(posts.length, 1);
    assert.equal(posts[0].firstName, 'DTTEST');
    assert.equal(posts[0].notes, 'DTTEST\nPrayer');
    assert.equal(posts[0].localArea, 'Yes');
    assert.deepEqual(posts[0].interests.sort(), ["I'm New", 'Prayer Request']);
    await page.close();
  }
} finally {
  await browser.close();
}
