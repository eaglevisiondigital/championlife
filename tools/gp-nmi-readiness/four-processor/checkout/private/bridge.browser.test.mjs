// Actual private boot and client, intercepted documents and availability only.
// No listener, signed packet, issuer, SDK, token, reservation or submission.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {createCheckoutBridge} from './bridge.mjs';
import {createSupervisedPreview} from './online.mjs';
import {origin,project} from '../../plan.mjs';

const {chromium}=createRequire(new URL('../../../../backend-tests/package.json',import.meta.url))('playwright');
const browser=await chromium.launch({
  executablePath:process.env.TEST_CHROMIUM_BIN,
  args:['--disable-background-networking','--host-resolver-rules=MAP * ~NOTFOUND'],
});
const hash=v=>createHash('sha256').update(v).digest('hex');
const operator='d'.repeat(64), ticket='e'.repeat(64);
const now=1700000000000;
const session={
  sessionHash:hash(operator),ticketHash:hash(ticket),active:true,supervised:true,
  subject:'00000000-0000-4000-8000-000000000004',checkout:'00000000-0000-4000-8000-000000000005',
  exchangeId:'00000000-0000-4000-8000-000000000006',
  release:'be663a89df9ca90b951632e3a6f7f01ea7dc61d7',origin,project,merchant:'1370202',
  role:'runner',testMode:true,checkoutOpen:false,controlRevision:1,
  disabled:['8494014','8494076','8494077','8494089'],purpose:'gp-acceptance-once-v1',
  code:'1211',amountMinor:'500',currency:'USD',observedMs:now-1000,fromMs:now,
  ticketUntilMs:now+50000,untilMs:now+55000,expiresMs:now+90000,accessToken:'offline-operator-only',
};
let reads=0,modelledFetchHeaders=0;
const deps={
  sessions:{read:key=>key===session.sessionHash?session:null,bindOnce:()=>assert.fail('No ticket issuance')},
  now:()=>now,
  transport:async(url,init)=>{
    reads++;
    assert.equal(url,project+'/functions/v1/gp-1370202-acceptance-checkout');
    assert.equal(init.body,'{"action":"availability"}');
    assert.equal(init.headers.cookie,'__Host-gp-split='+ticket);
    const response=Response.json({available:true,merchant:'1370202',testMode:true,saveCard:false,currency:'USD'});
    return Object.defineProperty(response,'url',{value:url});
  },
};
const bridge=createCheckoutBridge(deps);
const env={CONTEXT:'deploy-preview',NETLIFY:'true',REVIEW_ID:'237',
  HEAD:'codex/gp-giving-hosted-prep-20261216',DEPLOY_PRIME_URL:origin,COMMIT_REF:'1'.repeat(40)};
let attempts=0;
const preview=createSupervisedPreview({...deps,env,sessions:{...deps.sessions,
  bindOrder(){attempts++;return false;},
  claimOnce(){attempts++;return false;}}});
const files=new Map([
  ['/gp-split/',['../checkout.html','text/html']],
  ['/gp-split/boot.mjs',['../boot.mjs','application/javascript']],
  ['/gp-split/client.mjs',['../client.mjs','application/javascript']],
  ['/gp-split/checkout.css',['../checkout.css','text/css']],
  ['/assets/images/logo-gold.png',['../../../../../assets/images/logo-gold.png','image/png']],
]);
const results=[],errors=[];
try {
  for(const access of ['both','ticket only','operator only','revoked','supervised','stale build','stop unavailable','no grant']){
    const full=access==='supervised';
    const hosted=full||['stale build','stop unavailable','no grant'].includes(access);
    if(hosted && access!=='no grant') session.online={
      previewCommit:access==='stale build'?'2'.repeat(40):env.COMMIT_REF,subject:session.subject,
      checkout:session.checkout,exchangeId:session.exchangeId,ticketHash:session.ticketHash,
      untilMs:session.ticketUntilMs,processor:'8494014',supervised:true,dispatch:true,singleUse:true,
      stopReady:access!=='stop unavailable'};
    else delete session.online;
    const path=hosted?'/giving-test/online/':'/gp-split/';
    session.active=access!=='revoked';
    const ctx=await browser.newContext({offline:true,serviceWorkers:'block'});
    const cookies=[];
    if(access!=='ticket only') cookies.push({name:'__Host-gp-operator',value:operator});
    if(access!=='operator only') cookies.push({name:'__Host-gp-split',value:ticket});
    await ctx.addCookies(cookies.map(c=>({...c,url:origin+'/',secure:true,httpOnly:true,sameSite:'Strict'})));
    const statuses=[];
    await ctx.route('**/*',async route=>{
      const req=route.request(), url=new URL(req.url());
      if(url.origin===origin && url.href===origin+url.pathname) {
        if(hosted && req.method()==='GET' && url.pathname!=='/assets/images/logo-gold.png'){
          const r=await preview.handle(new Request(req.url(),{headers:await req.allHeaders()}));
          if(r===null && path===url.pathname) return route.fulfill({contentType:'text/html',body:'Static fallback'});
          if(!r || !r.ok || url.pathname==='/assets/js/nmi-component.js'){
            errors.push(['unexpected private resource',url.pathname]);
            return route.abort();
          }
          assert.match(r.headers.get('cache-control'),/private, no-store/);
          return route.fulfill({status:r.status,headers:Object.fromEntries(r.headers),body:await r.text()});
        }
        const entry=files.get(url.pathname);
        if(req.method()==='GET' && entry) {
          const body=await readFile(new URL(entry[0],import.meta.url));
          return route.fulfill({contentType:entry[1],body});
        }
        if(req.method()==='POST' && url.pathname==='/gp-split/checkout' &&
            req.postData()==='{"action":"availability"}'){
          // Chromium intercepts these requests before the network stack adds
          // Fetch Metadata. Model only that header, after checking frame and
          // actual browser Origin. Never infer either cookie in this adapter.
          const headers=await req.allHeaders();
          assert.equal(req.frame().url(),origin+path);
          assert.equal(headers.origin,origin);
          if(!headers['sec-fetch-site']){
            headers['sec-fetch-site']='same-origin';
            modelledFetchHeaders++;
          }
          const result=await (hosted?preview:bridge).handle(new Request(req.url(),{
            method:req.method(),headers,body:req.postData(),
          }));
          statuses.push(result.status);
          return route.fulfill({status:result.status,headers:Object.fromEntries(result.headers),body:await result.text()});
        }
      }
      errors.push([req.method(),url.pathname]);
      return route.abort();
    });
    const page=await ctx.newPage();
    page.setDefaultTimeout(5000);
    page.on('pageerror',e=>errors.push(e.message));
    await page.goto(origin+path);
    if(full){
      await page.getByRole('heading',{name:'One-time TEST gift'}).waitFor();
      assert.equal(await page.locator('#currency').inputValue(),'USD');
      assert.equal(await page.locator('.fund').inputValue(),'1211');
      assert.equal(await page.locator('.amount').inputValue(),'5.00');
      assert(await page.locator('.fund').isDisabled() && await page.locator('#currency').isDisabled());
      assert(await page.locator('.amount').evaluate(x=>x.readOnly));
      assert.equal(await page.locator('#consent').isChecked(),false);
      assert.deepEqual(statuses,[200]);
    }else if(hosted){
      await page.getByText('Static fallback').waitFor();
      assert.deepEqual(statuses,[]);
    }else if(access==='both'){
      await page.getByRole('heading',{name:'Test checkout review'}).waitFor();
      await page.getByText('General Offering · USD 5.00 · One time',{exact:true}).waitFor();
      assert.equal(await page.locator('form,button,input,select,#consent,#reserve').count(),0);
      assert.deepEqual(statuses,[200]);
    }else{
      await page.getByText(/No payment was submitted/).waitFor();
      assert.equal(await page.locator('form').count(),0);
      assert.deepEqual(statuses,[403]);
    }
    assert.equal(await page.locator('iframe,#pay').count(),0);
    assert.equal(await page.evaluate(()=>document.cookie),'');
    results.push({access,statuses});
    await ctx.close();
  }
  assert.equal(reads,2);
  assert.equal(attempts,0);
  assert.deepEqual(errors,[]);
  console.log(JSON.stringify({runtime:'offline Chromium private client',results,
    inProcessRunnerReads:reads,modelledFetchHeaders,externalRequests:0,cardFrames:0,reservations:0,submissions:0},null,2));
}finally{await browser.close();}
