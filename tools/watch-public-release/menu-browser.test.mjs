// Offline regression for the public Watch header. No provider or account traffic.
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import {resolve,sep} from 'node:path';
import {pathToFileURL} from 'node:url';

const root=resolve(process.env.WATCH_ROOT||'.');
const {chromium,webkit}=await import(pathToFileURL(resolve(process.env.WATCH_PLAYWRIGHT||'tools/backend-tests/node_modules/playwright/index.mjs')));
const engine=process.env.WATCH_ENGINE==='webkit'?webkit:chromium;
const browser=await engine.launch(engine===chromium?{executablePath:process.env.WATCH_CHROMIUM}:{});
const origin='https://watch-menu.example.invalid';
const csp=/Content-Security-Policy\s*=\s*"([^"]*)"/.exec(readFileSync(resolve(root,'netlify.toml'),'utf8'))[1];
try {
  const page=await browser.newPage({hasTouch:true,viewport:{width:390,height:844}});
  page.setDefaultTimeout(5000);
  await page.route('**/*',route=>{
    const url=new URL(route.request().url());
    if(url.origin!==origin||route.request().method()!=='GET')return route.abort();
    if(url.pathname==='/.netlify/functions/youtube-live')return route.fulfill({json:{live:false,videoId:null}});
    const path=resolve(root,'.'+url.pathname);
    if(!path.startsWith(root+sep)||!existsSync(path))return route.abort();
    return route.fulfill({path,headers:{'Content-Security-Policy':csp}});
  });
  await page.goto(origin+'/watch.html');
  const header=page.locator('.worship-header'),button=header.locator('button'),nav=header.locator('nav');
  async function checkMenu(open){
    assert.equal(await nav.isVisible(),open);
    assert.equal(await button.getAttribute('aria-expanded'),String(open));
    assert.equal(await button.getAttribute('aria-label'),open?'Close menu':'Open menu');
  }
  assert.equal(await button.getAttribute('aria-controls'),await nav.getAttribute('id'));
  for(const width of [390,320,430,768,844,980]){
    const height=width===844?390:844;
    await page.setViewportSize({width,height});
    assert(await button.isVisible());
    assert((await header.boundingBox()).height<=74,'one-line banner');
    await checkMenu(false);
    await button.tap();
    await checkMenu(true);
    assert.equal(await nav.locator('a:visible').count(),9);
    assert(await nav.evaluate(n=>n.scrollWidth<=n.clientWidth&&n.getBoundingClientRect().bottom<=innerHeight));
    await nav.locator('a').first().focus();
    await page.keyboard.press('Escape');
    await checkMenu(false);
    assert(await button.evaluate(b=>document.activeElement===b));
    await button.press('Space');
    await checkMenu(true);
    await button.tap();
    await checkMenu(false);
  }
  await button.tap();
  for(const width of [981,1440]){
    await page.setViewportSize({width,height:900});
    await page.waitForFunction(()=>document.querySelector('.worship-header button').getAttribute('aria-expanded')==='false');
    assert(await button.isHidden());
    assert.equal(await nav.locator('a:visible').count(),9);
  }
  await page.setViewportSize({width:390,height:844});
  await checkMenu(false);
  await button.tap();
  await nav.locator('a[href="#gatherings"]').tap();
  await page.waitForURL(origin+'/watch.html#gatherings');
  await checkMenu(false);
  console.log('PASS '+engine.name()+': Watch menu at 320–980px, keyboard, touch, Gatherings and desktop resize');
} finally {
  await browser.close();
}
