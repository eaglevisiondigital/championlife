// Check the real PR #242 preview, never accepting a redirect to another site.
import assert from 'node:assert/strict';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { chromium } from 'playwright';
import { previewScript } from '../site-build/build.mjs';

const origin = 'https://deploy-preview-242--championlifechurch.netlify.app';
const url = 'https://nlntehumnadomoianqxx.supabase.co';
const branch = 'codex/gp-partner-proof-20261216';
const targets = JSON.parse(await readFile('config/platform/acceptance-targets.json', 'utf8'));
const { publishableKey } = targets.previewBuilds[branch];
assert.equal(targets.previewBuilds[branch].origin, origin);
assert.equal(targets.branches[branch], 'nlntehumnadomoianqxx');
assert.match(publishableKey, /^sb_publishable_[A-Za-z0-9_-]+$/);
const config = { url, publishableKey, outreachSiteKey: '1x00000000000000000000AA' };
const dir = process.env.EVIDENCE_DIR;
await mkdir(dir, { recursive: true });
const expected = previewScript(config);
async function deployed() {
  const response = await fetch(origin + '/assets/js/supabase-config.js', {
    redirect: 'error', cache: 'no-store', signal: AbortSignal.timeout(12000),
  });
  return response.ok && await response.text() === expected;
}
for (let i = 0; !await deployed(); i++) {
  if (i >= 35) throw Error('PR #242 has not published the isolated binding');
  await delay(5000);
}
const settings = await fetch(url + '/auth/v1/settings', {
  redirect: 'error', headers: { apikey: publishableKey }, signal: AbortSignal.timeout(12000),
});
assert.equal(settings.status, 200);
const policy = await settings.json();
console.log('Verified preview and Auth settings', origin, url, {
  password: policy.external?.email, autoConfirm: policy.mailer_autoconfirm, signupDisabled: policy.disable_signup,
});
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 840 }, serviceWorkers: 'block' });
  await page.route('**/*', route => {
    const target = new URL(route.request().url());
    if (target.origin === origin || target.origin === url ||
        (target.origin === 'https://cdn.jsdelivr.net' && target.pathname.startsWith('/npm/@supabase/supabase-js@2'))) {
      return route.continue();
    }
    return route.abort();
  });
  await page.goto(origin + '/account/champion-life/sign-in', { waitUntil: 'domcontentloaded' });
  assert.equal(new URL(page.url()).origin, origin);
  assert.deepEqual(await page.evaluate(() => window.CHAMPION_LIFE_SUPABASE), config);
  await page.locator('#open-password-sign-in').click();
  await page.locator('#password-email').waitFor();
  await page.screenshot({ path: join(dir, '01-sign-in.png'), fullPage: true });
  console.log('PASS Hosted password form with verified isolated configuration');
  assert(await deployed());
  await writeFile(join(dir, 'binding.json'), JSON.stringify({
    revision: process.env.GITHUB_SHA, preview: origin, project: url, verified: new Date().toISOString(),
  }, null, 2));
} finally {
  await browser.close();
}
