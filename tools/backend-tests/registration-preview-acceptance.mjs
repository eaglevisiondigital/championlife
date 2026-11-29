import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { chromium } from 'playwright';

const preview = 'https://6b0c22ecd8ca064a7ef8eff5--championlifechurch.netlify.app';
const previewAlias = 'https://deploy-preview-178--championlifechurch.netlify.app';
const aliasResponse = await fetch(previewAlias + '/bessemer/');
assert.equal(aliasResponse.status, 200);
console.log(`PASS GET ${previewAlias}/bessemer/ reached Netlify (HTTP ${aliasResponse.status})`);
const cities = [
  {
    path: '/bessemer/', source: 'bessemer_al_2026', lang: 'en',
    confirmation: 'Account access is a separate step.',
    error: 'We could not complete your registration',
  },
  {
    path: '/huntsville/', source: 'huntsville_al_2026', lang: 'en',
    confirmation: 'Account access is a separate step.',
    error: 'We could not complete your registration',
  },
  {
    path: '/huntsville/es/', source: 'huntsville_al_2026', lang: 'es',
    confirmation: 'El acceso a una cuenta es un paso separado.',
    error: 'No pudimos completar tu registro',
  },
];

const browser = await chromium.launch({
  executablePath: process.env.CHROME_BINARY ?? '/usr/bin/google-chrome',
});
try {
  for (const city of cities) {
    const context = await browser.newContext({ serviceWorkers: 'block' });
    try {
      const page = await context.newPage();
      const unsafeRequests = [];
      await context.route('**/*', (route) => {
        const request = route.request();
        const url = new URL(request.url());
        if (!['GET', 'HEAD'].includes(request.method())) {
          unsafeRequests.push([request.method(), url.pathname]);
          return route.abort();
        }
        if (url.origin !== preview) return route.abort();
        if (url.pathname === '/assets/js/champion-life-auth.js') {
          return route.fulfill({
            contentType: 'application/javascript',
            body: `window.acceptance = { writes: [], otpCalls: 0 };
              window.ChampionLifeAuth = { client: {
                from(table) {
                  return { async insert(payload) {
                    window.acceptance.writes.push({ table, payload });
                    return { error: window.acceptance.writes.length === 1
                      ? new Error('Synthetic retry') : null };
                  } };
                },
                auth: { async signInWithOtp() {
                  window.acceptance.otpCalls++;
                  return { error: null };
                } },
              } };`,
          });
        }
        return route.continue();
      });
      const response = await page.goto(preview + city.path, { waitUntil: 'domcontentloaded' });
      assert.equal(response.status(), 200);
      const source = await readFile(new URL('../..' + city.path + 'index.html', import.meta.url), 'utf8');
      const formScript = [...source.matchAll(/<script>([\s\S]*?)<\/script>/g)]
        .map((match) => match[1].trim())
        .find((script) => script.includes(".from('outreach_registrations')"));
      assert.ok(formScript, 'Checked-out registration script exists');
      const hostedScripts = (await page.locator('script:not([src])').allTextContents())
        .map((script) => script.trim());
      assert.ok(hostedScripts.includes(formScript), 'Hosted registration script matches this branch');
      assert.equal(await page.locator('html').getAttribute('lang'), city.lang);
      const form = page.locator('.bes-form-card form');
      await form.locator('[name="first-name"]').fill('Synthetic');
      await form.locator('[name="last-name"]').fill('Round Two');
      await form.locator('[name="email"]').fill('SYNTHETIC@EXAMPLE.TEST');
      await form.locator('[name="phone"]').fill('2025550123');
      await form.locator('[name="decision"]').selectOption('learn_more');
      await form.locator('[name="consent"]').check();
      const button = form.locator('[type="submit"]');
      await button.click();
      await form.locator('div[role="status"].error').waitFor({ state: 'visible' });
      assert.ok((await form.locator('div[role="status"].error').textContent()).includes(city.error));
      assert.equal(await page.locator('.bes-registration-success').isVisible(), false);
      await button.click();
      const confirmation = page.locator('.bes-registration-success');
      await confirmation.waitFor({ state: 'visible' });
      assert.ok((await confirmation.textContent()).includes(city.confirmation));
      assert.equal(await confirmation.locator('a[href^="/getting-a-grip-1"]').isVisible(), true);
      assert.equal(await confirmation.locator('a[href^="/king-kind-reader"]').isVisible(), true);
      const result = await page.evaluate(() => ({
        ...window.acceptance,
        storage: [...Object.entries(localStorage), ...Object.entries(sessionStorage)],
      }));
      const expected = {
        table: 'outreach_registrations',
        payload: {
          source: city.source,
          first_name: 'Synthetic',
          last_name: 'Round Two',
          email: 'synthetic@example.test',
          phone: '2025550123',
          decision: 'learn_more',
          prayer_request: null,
          consent: true,
        },
      };
      assert.deepEqual(result.writes, [expected, expected]);
      assert.equal(result.otpCalls, 0);
      assert.equal(result.storage.some(([key, value]) => /registered|synthetic@example.test/i.test(key + value)), false);
      assert.deepEqual(unsafeRequests, []);
      const hash = createHash('sha256').update(formScript).digest('hex');
      console.log(`PASS ${city.path} HTTP 200, lang=${city.lang}, registration script matched SHA-256 ${hash}, ${city.source}: ` +
        'synthetic error and retry, correct relationship insert, confirmation and resource links, zero OTP/storage/external writes');
    } finally {
      await context.close();
    }
  }
} finally {
  await browser.close();
}
