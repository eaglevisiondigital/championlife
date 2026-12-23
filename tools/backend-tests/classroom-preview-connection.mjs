// Only anonymous navigation. No routing overrides, identity fixtures or DB writes.
import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import { chromium } from 'playwright';

const output = process.env.CLASSROOM_PROOF_OUTPUT;
const origin = 'https://deploy-preview-265--championlifechurch.netlify.app';
const database = 'https://eoaewbocjejdiljemoht.supabase.co';
const report = { origin, database, sha: process.env.CLASSROOM_HEAD_SHA, screens: [] };
const browser = await chromium.launch(process.env.TEST_CHROMIUM_BIN ? { executablePath: process.env.TEST_CHROMIUM_BIN } : {});
try {
  const page = await browser.newPage();
  const config = await page.request.get(origin + '/assets/js/supabase-config.js', { maxRedirects: 0 });
  assert.equal(config.status(), 200);
  assert.deepEqual((await config.text()).match(/https:\/\/[a-z0-9]+\.supabase\.co/g), [database]);
  const capture = async name => {
    assert.equal(new URL(page.url()).origin, origin);
    assert.equal(await page.evaluate(() => window.CHAMPION_LIFE_SUPABASE?.url), database);
    const logos = await page.locator('img[src*="champion-kids-logo-"]:visible').evaluateAll(async nodes => {
      await Promise.all(nodes.map(node => node.decode()));
      return nodes.map(node => node.getAttribute('src'));
    });
    assert.equal(logos.filter(path => path.includes('crown-color')).length, 1, name);
    assert(!logos.some(path => path.includes('-bw')));
    await page.screenshot({path: output.replace(/\.json$/, '-' + name + '.png'), fullPage:true});
    report.screens.push({name, path:new URL(page.url()).pathname, logos});
  };
  await page.goto(origin + '/classroom-check-in.html');
  await page.locator('#classroom-family-sign-in').waitFor();
  await capture('parent-entry');
  await page.locator('#classroom-family-sign-in').click();
  await page.waitForURL('**/account/champion-life/sign-in**');
  await page.locator('#password-email').waitFor();
  await capture('parent-sign-in');
  await page.goto(origin + '/staff-classroom-check-in.html');
  await page.waitForURL('**/account/champion-life/sign-in**');
  await page.locator('#password-email').waitFor();
  await capture('station-entry');
  for (const [size,w,h] of [['6in',360,640],['8in',600,960]]) {
    for (const [width,height] of [[w,h],[h,w]]) {
      await page.setViewportSize({width,height});
      await page.goto(origin + '/classroom-kiosk.html');
      await page.locator('#kiosk-login').waitFor();
      assert.equal(await page.locator('#kiosk-count').count(),0);
      assert(await page.evaluate(() => document.documentElement.scrollWidth<=innerWidth && document.documentElement.scrollHeight<=innerHeight));
      await capture('station-' + size + '-' + (width > height ? 'landscape' : 'portrait'));
    }
  }
  console.log(JSON.stringify(report));
} finally {
  await writeFile(output, JSON.stringify(report,null,2));
  await browser.close();
}
