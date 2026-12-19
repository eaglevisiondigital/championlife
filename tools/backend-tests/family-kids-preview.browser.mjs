// Non-publishing walkthrough. Requires synthetic, pre-linked parent and staff
// identities in the pinned Kids TEST project and a current week in each tenant.
// Never use a real family or application service credentials.
import assert from 'node:assert/strict';
import { readFile, mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium } from 'playwright';

const site = process.env.KIDS_TEST_ORIGIN || 'http://127.0.0.1:4178';
const api = 'https://eoaewbocjejdiljemoht.supabase.co';
const fixture = process.env.KIDS_TEST_IDENTITIES;
const output = process.env.KIDS_TEST_EVIDENCE;
if (site !== 'http://127.0.0.1:4178' &&
    !/^https:\/\/(?:deploy-preview-[1-9]\d*|[a-f0-9]{24})--championlifechurch\.netlify\.app$/.test(site)) {
  throw Error('Use the local Kids build or an isolated Netlify preview.');
}
if (!fixture) throw Error('Set KIDS_TEST_IDENTITIES to the private TEST fixture path.');
const accounts = JSON.parse(await readFile(fixture,'utf8'));
if (output) await mkdir(output,{recursive:true});
const capture = async (locator, name) => {
  if (output) await locator.screenshot({path:join(output,name + '.png')});
};
const button = (p, name) => p.getByRole('button',{name,exact:true});
const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH || undefined});
const churches = ['champion-life','harbor-kids-proof-1217'];
let passwordLogins = 0;
async function login(tenant,role) {
  const credentials = accounts[(tenant ? 'second-' : 'pilot-') + role];
  assert(/@example\.invalid$/.test(credentials.email));
  const p = await browser.newPage({viewport:{width:390,height:844},hasTouch:true});
  p.setDefaultTimeout(20000);
  const before = passwordLogins;
  await p.route('**/*', route => {
    const u = new URL(route.request().url());
    if (u.origin === api && u.pathname === '/auth/v1/token') passwordLogins++;
    if ([site,api,'https://cdn.jsdelivr.net'].includes(u.origin)) return route.continue();
    return route.abort();
  });
  const hub = site + '/family-hub.html';
  await p.goto(hub + (tenant ? '?organization=' + churches[tenant] : ''));
  assert.equal(await p.evaluate(() => window.CHAMPION_LIFE_SUPABASE?.url),api);
  await p.locator('#family-sign-in').click();
  await p.locator('#open-password-sign-in').click();
  if (tenant) assert(!await p.locator('#sign-in-logo').isVisible());
  await p.locator('#password-email').fill(credentials.email);
  await p.locator('#sign-in-password').fill(credentials.password);
  await p.locator('#password-sign-in button[type=submit]').click();
  await p.waitForURL(url => url.pathname === '/family-hub.html' || url.pathname === '/family-hub');
  await p.locator('.fk-lesson').waitFor();
  assert.equal(passwordLogins,before+1);
  assert.equal(await button(p,'Weekly setup').isVisible(),role === 'staff');
  assert.equal(await p.evaluate(() => document.documentElement.scrollWidth),390);
  const result = await p.evaluate(async scope => {
    const call = (action) => window.ChampionLifeAuth.client.rpc('family_kids',{p_organization:scope,p_action:action});
    const denied = await Promise.all([call('current'),call('manage')]);
    return denied.every(r => !r.data && r.error?.code === '42501');
  }, churches[1-tenant]);
  assert(result);
  console.log('PASS one login, role and cross-tenant denial',churches[tenant],role);
  return p;
}
try {
  const staff = await login(0,'staff');
  await button(staff,'Weekly setup').click();
  await button(staff,'New week').click();
  const field = staff.locator('[name=title]');
  await field.fill('In-memory lesson');
  // Model tab switching while a staff member copies a playlist.
  const visibility = state => staff.evaluate(value => {
    Object.defineProperty(document,'visibilityState',{configurable:true,value});
    document.dispatchEvent(new Event('visibilitychange'));
  },state);
  await visibility('hidden');
  assert.equal(await field.count(),0);
  await visibility('visible');
  await field.waitFor();
  assert.equal(await field.inputValue(),'In-memory lesson');
  console.log('PASS re-authorized staff editor resumes with unsaved text after an app switch');
  const p = await login(0,'parent');
  const other = await login(1,'parent');
  const hub = p.locator('#family-kids');
  const otherHub = other.locator('#family-kids');
  assert.doesNotMatch(await other.locator('body').innerText(),/Champion Kids|Parker|A light for my path/);
  assert.doesNotMatch(await p.locator('body').innerText(),/Harbor Kids|Rivera|Make a New Friend/);
  assert.equal(await other.locator('img:visible').count(),0);
  assert.equal(await hub.locator('[data-kids-logo]').evaluate(n => n.complete && n.naturalWidth > 0),true);
  assert.equal(await hub.locator('.fk-take-home li').count(),2);
  assert.match(await hub.locator('.fk-daily cite').innerText(),/ · WEB$/);
  assert.match(await hub.locator('a').first().getAttribute('href'),/^https:\/\/open\.spotify\.com\/playlist\/[\w]{22}$/);
  await capture(hub,'champion');
  await capture(otherHub,'harbor');
  for (const id of ['scramble','puzzle']) {
    await button(p,id === 'scramble' ? 'Scripture Scramble' : 'Picture Puzzle').click();
    const game = p.locator('[data-kids-game="'+id+'"]');
    assert.equal(await game.locator('.fkg-brand').innerText(),'Champion Kids');
    await capture(game,id+'-start');
    if (id === 'scramble') {
      const count = await game.locator('[data-tile]').count();
      assert(count>1);
      for (let i=0;i<count;i++) await game.locator('[data-tile="'+i+'"]').click();
    } else {
      const count = await game.locator('[data-slot]').count();
      assert.equal(count,6);
      for (let i=0;i<count;i++) {
        const piece = game.locator('[data-piece="'+i+'"]');
        if (Number(await piece.getAttribute('data-slot')) !== i) {
          await piece.click();
          await game.locator('[data-slot="'+i+'"]').click();
        }
      }
    }
    assert.equal(await game.getAttribute('data-state'),'solved');
    await capture(game,id+'-solved');
    await button(p,'Play again').click();
    assert.equal(await game.getAttribute('data-state'),'playing');
    await button(p,'Back to games').click();
    console.log('PASS',id,'completion and replay');
  }
  await p.goto(site+'/family-hub.html?app=goodbarber');
  await p.locator('.fk-lesson').waitFor();
  assert.equal(await p.locator('header img:visible,[data-kids-logo]:visible').count(),0);
  assert.equal(passwordLogins,3);
  const logout = p.waitForResponse(r=>r.url().startsWith(api+'/auth/v1/logout'));
  await button(p,'Sign out').click();
  await p.locator('#family-sign-in').waitFor();
  assert.equal((await logout).status(),204);
  assert.equal(await hub.innerHTML(),'');
  console.log('PASS web logo suppression, no second login and sign-out cleanup');
} finally {
  await browser.close();
}
