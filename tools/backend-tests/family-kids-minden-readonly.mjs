// Public, read-only release check. No form interaction, account or submission.
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { createHash } from 'node:crypto';

const entry = 'https://sowgo.org/register';
const site = 'https://championlifefwb.com';
const destination = site + '/outreach-register.html?campaign=minden-2026';
const canonical = destination.replace('.html?', '?');
const rpc = 'https://exdocjbmylgxssanymjk.supabase.co/rest/v1/rpc/outreach_registration_config';
const cdn = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2';
const assets = new Set(['css/outreach-campaigns.css', 'css/outreach-registration.css', 'images/logo-gold.png',
  'js/supabase-config.js', 'js/outreach-staff-common.js', 'js/outreach-registration-form.js',
  'js/outreach-registration-public.js'].map(path => site + '/assets/' + path));

async function verifyMinden(browser, capture) {
  const context = await browser.newContext({ serviceWorkers: 'block' });
  try {
    const page = await context.newPage();
    const sdk = await fetch(cdn + '.120.0', { redirect: 'error' });
    assert.equal(sdk.status, 200);
    const body = Buffer.from(await sdk.arrayBuffer());
    assert.equal(createHash('sha256').update(body).digest('hex'), '7e292638db9d08dad58ec85c3f00f7162bf6457f5c31ff3cbbedabf80721bc8d');
    let redirect, lookup;
    await context.routeWebSocket('**/*', ws => ws.close());
    await context.route('**/*', async route => {
      const req = route.request(), url = req.url(), method = req.method();
      if (method === 'GET' && url === cdn) return route.fulfill({ contentType: 'application/javascript', body });
      const read = url === rpc && method === 'POST' && req.postData() === '{"p_slug":"minden-2026"}';
      const allow = method === 'GET' && ([entry, destination, canonical].includes(url) || assets.has(url));
      if (!allow && !read && !(url === rpc && method === 'OPTIONS')) return route.abort();
      const response = await route.fetch({ maxRedirects: 0 });
      if (url === entry) {
        redirect = response.status();
        if (redirect !== 302 || response.headers().location !== destination) return route.abort();
      } else if (url === destination && [301, 302, 308].includes(response.status())) {
        if (new URL(response.headers().location, site).href !== canonical) return route.abort();
      } else if (!response.ok()) return route.abort();
      if (read) lookup = response.status();
      return route.fulfill({ response });
    });
    const res = await page.goto(entry, { waitUntil: 'domcontentloaded' });
    assert.equal(redirect, 302);
    assert.equal(res.status(), 200);
    assert([destination, canonical].includes(page.url()));
    await page.locator('#outreach-registration-app form input:visible').first().waitFor();
    assert.equal(lookup, 200);
    const title = await page.locator('#registration-title:visible').innerText();
    const host = await page.locator('#registration-hosted-by:visible').innerText();
    assert.match(title, /Family Fun Day Registration/i);
    assert.match(host, /Living Word Minden/i);
    const inputs = await page.locator('#outreach-registration-app form input:visible').count();
    assert(inputs > 0);
    console.log(JSON.stringify({ utc: new Date().toISOString(), entry, redirect, destination: page.url(),
      status: res.status(), lookup, title, host, inputs, submitted: false }));
    if (capture) await page.screenshot({ path: capture, fullPage: true });
  } finally {
    await context.close();
  }
}

const browser = await chromium.launch({ executablePath: process.env.TEST_CHROMIUM_BIN || undefined });
try {
  await verifyMinden(browser, process.env.MINDEN_CAPTURE);
} finally {
  await browser.close();
}
