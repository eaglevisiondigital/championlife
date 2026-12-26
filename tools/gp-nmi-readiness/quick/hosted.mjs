// Static preview proof for draft 268 only. Never submit, load a payment SDK
// or use a site selected by an input other than the pinned Netlify deploy ID.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {join,dirname} from 'node:path';
import {quickFiles} from './review.mjs';

const branch='codex/gp-quick-give-1376550-draft-20261226';
const alias='https://deploy-preview-268--championlifechurch.netlify.app';
const pin=/^[a-f0-9]{40}$/;
const git=(...args)=>execFileSync('git',args,{encoding:'utf8'}).trim();
const cases=[
  ['soul-fuel','21131','SowGo Outreach One Time','qr.svg'],
  ['soul-partner','21132','SowGo Outreach Monthly Partner','partner.svg'],
  ['soul-thomas','4144','St Thomas Missions Payments','thomas.svg']
];
const assets=['/q/quick.css','/q/quick.js','/q/overlay.js','/q/qr.svg','/q/partner.svg','/q/thomas.svg',
  '/assets/images/logo-gold.png','/assets/images/outreach-crowd.webp'];

export function scope(base,sha) {
  assert.match(base,pin);
  assert.match(sha,pin);
  assert.equal(git('rev-parse','HEAD'),sha);
  const parent='63566ab43b8556598a94744d2e0c7c016c12a574';
  const builder=':tools/site-build/build.mjs';
  assert.equal(git('merge-base',parent,sha),parent);
  assert.equal(git('rev-parse',parent+builder),'491653e3abfdbdb7df1949a5c032fa63a8e26633');
  assert.equal(git('rev-parse',sha+builder),'c4697f727d460e751e79015f723ebe488ff9b804');
  const allowed=['tools/site-build/build.mjs','.github/workflows/classroom-checkin.yml'];
  const changed=range=>git('diff','--no-renames','--name-only',range).split('\n');
  for(const path of changed(parent+'..'+sha)){
    assert(path.startsWith('tools/gp-nmi-readiness/quick/') || allowed.includes(path),'Unreviewed change '+path);
  }
  // A preview based directly on main can include only the exact reviewed
  // giving parent and the same isolated Quick diff. No Classroom files.
  const common=git('merge-base',base,sha);
  assert([parent,'db094706402cda8ff2a8ccdd202c956172b4ee37'].includes(common));
  for(const path of changed(common+'..'+sha)){
    assert(/^(tools|docs)\/gp-nmi-readiness\//.test(path)||allowed.includes(path)||
      path==='.github/workflows/giving-partner-preview.yml','Classroom scope changed '+path);
  }
}

export async function verifyStatic(sha,immutable,request=fetch){
  assert.match(sha,pin);
  assert.match(immutable,/^https:\/\/[0-9a-f]{24}--championlifechurch\.netlify\.app$/);
  const manifest=JSON.parse(readFileSync(new URL('../../site-build/public-files.json',import.meta.url)));
  const hidden=manifest.filter(s=>/^(?:assets\/(?:css|js)\/)?(?:staff-)?(?:classroom|family-hub)[-.]/.test(s));
  for(const path of ['classroom-check-in.html','staff-classroom-check-in.html','family-hub.html',
    'assets/js/classroom-checkin-staff.js','assets/js/classroom-checkin-family.js','assets/js/family-hub.js'])
    assert(hidden.includes(path));
  const negatives=[...hidden,...hidden.filter(s=>s.endsWith('.html')).map(s=>s.slice(0,-5)),
    'staff-finish-signup.html','staff-finish-signup','assets/js/staff-finish-signup.js',
    'q/bridge.js','q/saved.mjs','q/soul.mjs','nmi-giving','nmi-giving.html','giving-care/'];
  const files=await quickFiles();
  const checks=[];
  for(const origin of [immutable,alias]){
    async function read(path,status){
      assert.match(path,/^[a-z0-9][a-z0-9./-]+$/);
      assert(!path.includes('..'));
      const res=await request(origin+'/'+path,{redirect:'error',signal:AbortSignal.timeout(14000)});
      assert.equal(res.status,status,origin+'/'+path);
      const id=res.headers.get('x-nf-request-id');
      assert(id,'Expected a Netlify request ID');
      checks.push({origin,path,status,id});
      return res;
    }
    const revision=async()=>assert.deepEqual(await (await read('preview-status.json',200)).json(),
      {commit:sha,review:'268',held:true,payments:false});
    await revision();
    for(const p of negatives)await (await read(p,404)).body?.cancel();
    for(const path of assets.filter(p=>p.startsWith('/q/'))){
      const data=await (await read(path.slice(1),200)).text();
      assert.equal(createHash('sha256').update(data).digest('hex'),
        createHash('sha256').update(files[path.slice(1)]).digest('hex'),path);
    }
    await revision();
  }
  return checks;
}

export async function walk(browser,out){
  const results=[];
  for(const [stream,code,fund,art] of cases){
    const query='?stream='+stream+'&fund='+code;
    const expected=alias+'/q/'+query;
    for(const [view,base,width,height] of [['web','/watch/',1366,940],['app','/q/app/',375,812]]){
      const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1,serviceWorkers:'block'});
      try{
        const blocked=[],ids=[];
        const source=alias+base+query;
        const allow=new Set([source,expected,...assets.map(s=>alias+s)]);
        page.on('pageerror',e=>blocked.push(e.message));
        const session=await page.context().newCDPSession(page);
        session.on('Fetch.requestPaused',async({requestId,request,resourceType})=>{
          const u=new URL(request.url);
          if(request.method==='GET'&&allow.has(u.href)){
            await session.send('Fetch.continueRequest',{requestId}).catch(()=>{});
            return;
          }
          const decoration=request.method==='GET'&&(u.href===alias+'/favicon.ico'||
            (resourceType==='Script'&&(u.origin==='https://netlify.live'||(u.origin===alias&&u.pathname.startsWith('/.netlify/')))));
          if(!decoration)blocked.push(request.method+' '+u.pathname);
          await session.send('Fetch.failRequest',{requestId,errorReason:'BlockedByClient'}).catch(()=>{});
        });
        await session.send('Fetch.enable',{patterns:[{urlPattern:'*',requestStage:'Request'}]});
        async function open(url,mode){
          const response=await page.goto(url,{waitUntil:'load',timeout:20000});
          assert.equal(response.status(),200);
          assert.equal(page.url(),url);
          const id=response.headers()['x-nf-request-id'];
          assert(id);
          ids.push(id);
          assert.equal(await page.getAttribute('body','data-held'),'true');
          assert.equal(await page.getAttribute('body','data-view'),mode);
          assert.equal(await page.getAttribute('#soul-fuel-slot','data-stream'),stream);
          assert.equal(await page.getAttribute('#soul-fuel-slot','data-fund'),code);
          assert.equal(await page.locator('#destination').innerText(),fund+' · '+code);
          assert.match(await page.locator('.hold').innerText(),/Checkout held/i);
          assert.equal(await page.locator('form,iframe,input[type=password]').count(),0);
          for(const id of ['#scan','#share'])assert.equal(await page.locator(id).evaluate(a=>a.href),expected);
          assert.equal(await page.getAttribute('#qrLink','href'),'/q/'+art);
          assert.equal(await page.locator('#ongoing').isVisible(),code==='21132');
          assert.equal(await page.locator('#monthly').isChecked(),false);
          assert.equal(await page.getAttribute('#qr','src'),'/q/'+art);
          assert(await page.locator('#qr').evaluate(q=>q.complete&&q.naturalWidth===784));
          assert.deepEqual(blocked,[]);
        }
        await open(source,view);
        const name=view+'-'+code;
        await page.screenshot({path:join(out,name+'.png'),fullPage:true});
        const box=await page.locator('#qr').boundingBox();
        assert(box&&box.width===box.height&&box.width>96);
        const file=join(out,name+'-qr.png');
        await page.screenshot({path:file,clip:{...box,x:Math.round(box.x),y:Math.round(box.y)}});
        const decoded=JSON.parse(execFileSync('python3',['-B',fileURLToPath(new URL('./qr-read.py',import.meta.url)),file],{encoding:'utf8'}));
        assert.deepEqual(decoded.zxing,[expected]);
        assert.deepEqual(decoded.zbar,[expected]);
        await open(decoded.zxing[0],'web');
        await page.screenshot({path:join(out,name+'-landed.png'),fullPage:true});
        results.push({source,view,fund,code,landed:expected,ids,decoded,monthlyConsentShown:code==='21132',consentChecked:false,held:true});
        console.log('PASS Soul Fuel QR',view,code,ids.join(' '),expected);
      }finally{await page.close();}
    }
  }
  assert.equal(results.length,6);
  return results;
}

if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
  const {PREVIEW_SHA:sha,CLASSROOM_PROOF_BASE_SHA:base,CLASSROOM_PREVIEW_URL:immutable,
    CLASSROOM_PREVIEW_ALIAS,CLASSROOM_PROOF_OUTPUT,GITHUB_HEAD_REF,PREVIEW_PR}=process.env;
  assert.equal(GITHUB_HEAD_REF,branch);
  assert.equal(PREVIEW_PR,'268');
  assert.equal(CLASSROOM_PREVIEW_ALIAS,alias);
  scope(base,sha);
  const checks=await verifyStatic(sha,immutable);
  const out=join(dirname(CLASSROOM_PROOF_OUTPUT),'soul-fuel');
  mkdirSync(out,{recursive:true});
  const {chromium}=createRequire(new URL('../../backend-tests/package.json',import.meta.url))('playwright');
  const browser=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--disable-background-networking']});
  try{
    const views=await walk(browser,out);
    const final=await fetch(alias+'/preview-status.json',{redirect:'error',signal:AbortSignal.timeout(12000)});
    assert.equal(final.status,200);
    assert.deepEqual(await final.json(),{commit:sha,review:'268',held:true,payments:false});
    writeFileSync(CLASSROOM_PROOF_OUTPUT,JSON.stringify({sha,immutable,checks,views},null,2)+'\n');
    console.log('PASS held Soul Fuel preview',sha,checks.length,'static checks, 6 QR targets, no checkout');
  }finally{await browser.close();}
}
