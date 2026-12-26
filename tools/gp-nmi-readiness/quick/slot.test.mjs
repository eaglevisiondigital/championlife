// Offline layout and moderation only. No SDK, express checkout, login or live stream.
import {createRequire} from 'node:module';
import {existsSync} from 'node:fs';
import {readFile} from 'node:fs/promises';
import {join} from 'node:path';
import assert from 'node:assert/strict';
import {quickFiles} from './review.mjs';
import {destination} from './watch-slot.mjs';
const {chromium}=createRequire(new URL('../../backend-tests/package.json',import.meta.url))('playwright');
const base='https://deploy-preview-268--championlifechurch.netlify.app';
const files=await quickFiles();
const source=await readFile(new URL('../../../watch.html',import.meta.url),'utf8');
const slot=source.match(/<div id="soul-fuel-slot".*?<div data-soul-fuel-alert-panel><\/div><\/div>/)?.[0];
assert(slot && source.includes('id="player-shell"'));
files['fixture.html']='<!doctype html><html><body><div id="player-shell"></div><nav></nav>'+slot+'</body></html>';
files['watch-slot.mjs']=await readFile(new URL('watch-slot.mjs',import.meta.url),'utf8');
for(const n of ['logo-gold.png','outreach-crowd.webp'])files['assets/images/'+n]=await readFile(new URL('../../../assets/images/'+n,import.meta.url));
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH || (existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined)});
try{
  const page=await browser.newPage({viewport:{width:375,height:830},offline:true});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.setDefaultTimeout(3500);
  await page.route('**/*',r=>{
    const u=new URL(r.request().url()),file=u.pathname.slice(1)+(u.pathname.endsWith('/')?'index.html':'');
    if(u.origin!==base||!Object.hasOwn(files,file)||r.request().method()!=='GET'){errors.push('unlisted');return r.abort();}
    const contentType=({html:'text/html',css:'text/css',js:'application/javascript',mjs:'application/javascript',svg:'image/svg+xml',png:'image/png',webp:'image/webp'})[file.split('.').at(-1)];
    return r.fulfill({contentType,body:files[file]});
  });
  for(const [stream,code] of [['soul-fuel','21131'],['soul-partner','21132'],['soul-thomas','4144']]){
    assert.equal(destination(stream,'app'),base+'/q/app/?stream='+stream+'&fund='+code);
    assert.equal(destination(stream),base+'/q/?stream='+stream+'&fund='+code);
    await page.goto(base+'/fixture.html');
    await page.evaluate(async stream=>{const m=await import('/watch-slot.mjs');window.release=m.mountWatch(document,stream);},stream);
    const frame=page.frameLocator('#player-shell + #soul-fuel-slot iframe');
    assert.match(await frame.locator('#destination').innerText(),new RegExp(code));
    await page.evaluate(()=>window.release());
    assert.equal(await page.locator('iframe').count(),0);
  }
  await page.goto(base+'/q/staff/');
  const rows=page.locator('#alerts article');
  assert.equal(await rows.count(),3);
  assert.equal(await rows.nth(2).locator('button').count(),0);
  assert.equal(await rows.nth(0).getByText('Approve first name').count(),0);
  await rows.nth(0).getByText('Thank anonymously').click();
  assert.match(await page.locator('#example').innerText(),/anonymous supporter/);
  await rows.nth(0).getByText('Hide').click();
  assert.match(await page.locator('#example').innerText(),/No acknowledgment/);
  await rows.nth(1).getByText('Approve first name').click();
  assert.match(await page.locator('#example').innerText(),/Thank you, Jo,/);
  assert.doesNotMatch(await page.locator('body').innerText(),/\$|CAD|USD|[0-9]/);
  if(process.env.QUICK_EVIDENCE)await page.screenshot({path:join(process.env.QUICK_EVIDENCE,'staff-sample.png'),fullPage:true});
  assert.deepEqual(errors,[]);
  console.log('PASS 3 stream tags in the actual Watch slot markup, 3 app links, 3 QR links, 3 unmounts. Synthetic alerts only. Private, anonymous, hide and name checks passed. No external requests.');
}finally{await browser.close();}
