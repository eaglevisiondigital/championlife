// Offline full stack. The unmodified pinned component runs inside Chromium.
// Both external wire boundaries are fixtures. The app and PostgreSQL are real.
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {writeFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {join} from 'node:path';
import {createApplication} from './app.mjs';
import {origin,exampleLines} from '../plan.mjs';
import {fixture,key} from './fixture.mjs';
import {fieldsFixture} from './fields.fixture.mjs';

const {chromium}=createRequire(new URL('../../../backend-tests/package.json',import.meta.url))('playwright');
const out=process.argv[3];
const {db,issued,query,enable}=await fixture(process.argv[2]);
async function save(page,file) {
  if (!out) return;
  const marker=page.locator('.eyebrow');
  const previous=await marker.textContent();
  await marker.evaluate(el=>{ el.textContent='Offline rehearsal · Synthetic data'; });
  await page.screenshot({path:join(out,file+'.png'),fullPage:true});
  await marker.evaluate((el,text)=>{ el.textContent=text; },previous);
}
let browser;
try {
  browser=await chromium.launch({
    executablePath:process.env.TEST_CHROMIUM_BIN || (existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined),
    args:['--disable-background-networking','--host-resolver-rules=MAP * ~NOTFOUND'],
  });
  for(const [width,all,currency] of [[1280,false,'USD'],[390,true,'CAD']]) {
    const lines=exampleLines(all).map((l,i)=>({...l,amount_minor:String(100+i*37)}));
    const session=await issued(lines,currency);
    const app=createApplication(session.deps);
    const current={created:0,fields:[],lookups:0};
    const token='mock-'+crypto.randomUUID();
    const context=await browser.newContext({offline:true,serviceWorkers:'block',viewport:{width,height:900}});
    await context.addCookies([{name:'__Host-gp-split',value:session.cookie,url:origin,secure:true,httpOnly:true,sameSite:'Strict'}]);
    const page=await context.newPage();
    const errors=[],actions=[];
    page.setDefaultTimeout(7000);
    page.on('pageerror',e=>errors.push(e.message));
    await context.route('**/*',async route=>{
      const req=route.request(), url=new URL(req.url());
      try {
        if (url.origin==='https://secure.nmi.com') {
          if(url.pathname==='/token/api/create') {
            const row=await session.snapshot();
            assert(row && !row.started && row.lines.every(l=>l.status==='ready'));
          }
          return await fieldsFixture(route,current,key,token);
        }
        assert.equal(url.origin,origin);
        const headers=await req.allHeaders();
        const body=req.postData();
        if(body) actions.push(JSON.parse(body).action);
        const result=await app(new Request(req.url(),{method:req.method(),headers,body}));
        return await route.fulfill({status:result.status,headers:Object.fromEntries(result.headers),
          body:Buffer.from(await result.arrayBuffer())});
      } catch(e) {errors.push(e.message);await route.abort();}
    });
    const url=origin+'/gp-split/';
    assert.equal((await app(new Request(url+'server.mjs'))).status,404);
    if (!all) {
      await page.goto(url);
      await page.waitForSelector('[role=alert]');
      assert.equal(current.created,0);
      assert.equal(await page.locator('input').count(),0);
      actions.length=0;
    }
    await enable();
    await page.goto(url);
    await page.selectOption('#currency',currency);
    for (const [i,line] of lines.entries()) {
      if (i) await page.click('#add');
      const fund=page.locator('.fund').nth(i);
      assert.equal(await fund.inputValue(),'1211');
      await fund.selectOption(line.code);
      await page.locator('.amount').nth(i).fill(line.amount_minor.slice(0,-2)+'.'+line.amount_minor.slice(-2));
    }
    await page.check('#consent');
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await save(page,'offline-'+currency+'-form');
    await page.click('#reserve');
    await page.waitForSelector('iframe:not([inert])');
    const children=page.frames().filter(f=>f.url().includes('/token/inline.php'));
    assert.equal(children.length,3);
    for (const frame of children) {
      await frame.waitForFunction(()=>typeof complete==='function');
      await frame.evaluate(()=>{complete();complete();});
    }
    await page.waitForSelector('#pay:enabled');
    await page.evaluate(()=>{const button=document.querySelector('#pay');button.click();button.click();});
    await page.waitForSelector('h2:text("TEST order")');
    assert.match(await page.locator('[role=status]').textContent(),/transactions settled/);
    await save(page,'offline-'+currency+'-result');
    const {plan}=await session.snapshot();
    const ledger=await query('select * from gp_split_test.ledger where order_id=$1 order by code',[plan.order]);
    const [{packet}]=await query('select packet from gp_split_test.completed where id=$1',[plan.order]);
    assert.equal(packet.legs.length,lines.length);
    assert.equal(ledger.length,lines.length);
    assert.equal(new Set(ledger.map(l=>l.processor)).size,4);
    assert.equal(new Set(ledger.map(l=>l.transaction_id)).size,lines.length);
    assert.equal(new Set(ledger.map(l=>l.posting)).size,lines.length);
    assert.equal(new Set(ledger.map(l=>l.order_id)).size,1);
    assert.equal(session.sales.filter(s=>s.payment_token===token).length,1);
    assert.equal(session.sales.filter(s=>s.initial_transaction_id===session.sales[0].transaction &&
      s.customer_vault_id==='synthetic-vault' && !s.payment_token).length,lines.length-1);
    const records=ledger.map(row=>{
      const line=plan.legs.find(l=>l.code===row.code);
      const sale=session.sales.find(s=>s.orderid===line.reference);
      assert.equal(row.mid,line.mid);
      assert.equal(row.processor,line.processor);
      assert.equal(sale.processor_id,line.processor);
      assert.equal(row.currency,currency);
      assert.equal(row.amount_minor,line.amount_minor);
      assert.equal(row.transaction_id,sale.transaction);
      assert.equal(row.reference,line.reference);
      assert(session.queries.some(q=>q.transaction_id===row.transaction_id && q.processor_id===row.processor));
      return {...row,destination:line.destination};
    });
    assert.deepEqual(actions,['availability','reserve','submit']);
    await page.reload();
    await page.waitForSelector('h2:text("TEST order")');
    assert.equal(current.created,1);
    assert.equal(session.sales.length,lines.length);
    assert.equal(session.queries.length,lines.length);
    assert.equal(await page.locator('iframe').count(),0);
    assert.deepEqual(errors,[]);
    if(out) await writeFile(join(out,'offline-'+currency+'.json'),JSON.stringify({
      scope:'OFFLINE SYNTHETIC ONLY',width,currency,actions,tokenizations:current.created,
      sales:session.sales.length,queries:session.queries.length,records,packet,
    },null,2)+'\n',{mode:0o600});
    console.log('PASS offline browser, app, native PostgreSQL and mock wire',width,currency,
      '1 order, 1 token,',lines.length,'sales, 4 processors,',lines.length,'distinct joined postings. Refresh read only.');
    await context.close();
  }
} finally {await browser?.close();await db.close();}
