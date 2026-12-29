// Decode the artwork actually painted by Chromium. Every HTTP route is offline.
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {existsSync} from 'node:fs';
import {mkdir,mkdtemp,readFile,rm} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {tmpdir} from 'node:os';
import {extname,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import './qr-artwork.mjs';
import {quickFiles} from './review.mjs';

const {chromium}=createRequire(new URL('../../backend-tests/package.json',import.meta.url))('playwright');
const host='https://deploy-preview-268--championlifechurch.netlify.app';
// Independent expectations, not read from the controller, generator or HTML.
const cases=[
  ['fuel','soul-fuel','21131','/q/qr.svg'],
  ['partner','soul-partner','21132','/q/partner.svg'],
  ['thomas','soul-thomas','4144','/q/thomas.svg']
];
const out=process.env.QUICK_EVIDENCE || await mkdtemp(join(tmpdir(),'soul-qr-'));
await mkdir(out,{recursive:true});
const expected=new Map();
const errors=[];
const files=await quickFiles('268');
for(const image of ['logo-gold.png','outreach-crowd.webp']){
  files['assets/images/'+image]=await readFile(new URL('../../../assets/images/'+image,import.meta.url));
}
const types={'.css':'text/css','.html':'text/html','.svg':'image/svg+xml',
  '.js':'application/javascript','.webp':'image/webp','.png':'image/png'};
const browser=await chromium.launch({
  executablePath:process.env.CHROMIUM_PATH || (existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined)
});
try {
  const page=await browser.newPage({offline:true,serviceWorkers:'block',deviceScaleFactor:1});
  page.setDefaultTimeout(4000);
  page.on('pageerror',err=>errors.push(err.message));
  await page.route('**/*',route=>{
    const u=new URL(route.request().url());
    const f=u.pathname.slice(1)+(u.pathname.endsWith('/')?'index.html':'');
    if(u.origin!==host || route.request().method()!=='GET' || !Object.hasOwn(files,f)){
      errors.push(u.href);
      return route.abort();
    }
    return route.fulfill({body:files[f],contentType:types[extname(f)]});
  });
  async function capture(target,id,url,width=0) {
    const file=id+'.png';
    assert(!expected.has(file));
    expected.set(file,{url,width});
    const path=join(out,file);
    if(target===page) return page.screenshot({path,fullPage:true});
    // At fractional grid offsets Chromium expands locator crops by a pixel.
    // Snap the origin to the device pixel while retaining the measured size.
    const box=await target.boundingBox();
    assert.equal(box.width,width);
    assert.equal(box.height,width);
    await page.screenshot({path,clip:{...box,x:Math.round(box.x),y:Math.round(box.y)}});
  }
  async function checkRoute(path,mode,url,code,svg) {
    await page.goto(host+path);
    assert.equal(await page.getAttribute('body','data-held'),'true');
    assert.equal(await page.getAttribute('body','data-view'),mode);
    assert.equal(await page.getAttribute('#soul-fuel-slot','data-fund'),code);
    assert.equal(await page.getAttribute('#qr','src'),svg);
    assert.equal(await page.getAttribute('#qrLink','href'),svg);
    for(const id of ['#scan','#share'])assert.equal(await page.locator(id).evaluate(a=>a.href),url);
    assert.equal(await page.locator('iframe,form,input[type=password]').count(),0);
    assert(await page.locator('#qr').evaluate(q=>q.complete && q.naturalWidth===784));
  }
  for(const [name,stream,code,svg] of cases){
    const query='?stream='+stream+'&fund='+code;
    const url=host+'/q/'+query;
    for(const [mode,path,width,height,qrWidth] of [
      ['web','/watch/',1366,940,196], ['app','/q/app/',375,812,147]
    ]){
      await page.setViewportSize({width,height});
      await checkRoute(path+query,mode,url,code,svg);
      await capture(page,mode+'-'+name,url);
      await capture(page.locator('#qr'),mode+'-'+name+'-display',url,qrWidth);
    }
    await page.setViewportSize({width:320,height:760});
    await checkRoute('/q/'+query,'web',url,code,svg);
    await capture(page.locator('#qr'),'compact-'+name,url,98);
    await page.setViewportSize({width:900,height:900});
    await page.goto(host+svg);
    for(const size of [784,256,156,171,116,114]){
      await page.locator('svg').evaluate((image,n)=>{
        image.setAttribute('width',String(n));
        image.setAttribute('height',String(n));
      },size);
      await capture(page.locator('svg'),'art-'+name+'-'+size,url,size);
    }
  }
  const oneTime=host+'/q/?stream=soul-fuel&fund=21131';
  for(const [path,alias] of [['/q/','q'],['/q/sowgo/','sowgo']]){
    await checkRoute(path,'web',oneTime,'21131','/q/qr.svg');
    await capture(page.locator('#qr'),'legacy-'+alias,oneTime,196);
  }
  assert.equal(files['q/sowgo/qr.svg'],files['q/qr.svg']);
  assert.deepEqual(errors,[]);
  const decoder=fileURLToPath(new URL('./qr-read.py',import.meta.url));
  const run=spawnSync('python3',['-B',decoder,...[...expected.keys()].map(file=>join(out,file))],{encoding:'utf8'});
  assert.equal(run.status,0,run.stderr || run.error?.message);
  for(const line of run.stdout.trim().split('\n')){
    const {file,size,zxing,zbar}=JSON.parse(line);
    const {url,width}=expected.get(file);
    if(width)assert.deepEqual(size,[width,width],file);
    assert.deepEqual(zxing,[url],'ZXing '+file);
    assert.deepEqual(zbar,[url],'ZBar '+file);
    expected.delete(file);
    console.log('PASS ZXing + ZBar',file,size.join('x'),url);
  }
  assert.equal(expected.size,0);
  console.log('PASS 6 full screens, 6 display crops, 3 compact crops, 18 artwork sizes, 2 legacy aliases. Offline only.');
} finally {
  await browser.close();
  if(!process.env.QUICK_EVIDENCE)await rm(out,{recursive:true,force:true});
}
