// Offline Chromium. Use the checked-in NMI widget and intercept every URL
// locally, including token creation, hosted field messages and lookup.
import {fieldsFixture} from './fields.fixture.mjs';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {existsSync,readFileSync} from 'node:fs';
import {randomUUID} from 'node:crypto';

const {chromium} = createRequire(new URL('../../../backend-tests/package.json',import.meta.url))('playwright');
const target = JSON.parse(readFileSync(new URL('../../target.json',import.meta.url)));
const codes = target.funds.filter(f => f.code).map(f => f.code);
const browser = await chromium.launch({
  executablePath:process.env.TEST_CHROMIUM_BIN || (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined),
  args:['--disable-background-networking','--host-resolver-rules=MAP * ~NOTFOUND'],
});
const boot = `
  import {mount} from './client.mjs';
  const root = document.querySelector('#split-checkout');
  await mount({root,api:window.dispatchTest});
  await mount({root,api:window.dispatchTest});
`;
const key = 'PGLITE-NONKEY-FORSQL-MOCKUP';
const token = 'synthetic-card-token-1370202';
const errors = [];
let current;
try {
  const ctx = await browser.newContext({serviceWorkers:'block',offline:true});
  await ctx.route('**/*', async route => {
    const req = route.request();
    const {origin,pathname} = new URL(req.url());
    if (origin === target.origin) {
      if (pathname === '/boot.mjs') return route.fulfill({contentType:'application/javascript',body:boot});
      const app = ['/checkout.html','/checkout.css','/client.mjs'];
      const files = ['/assets/images/logo-gold.png','/assets/js/nmi-component.js'];
      if (app.includes(pathname) || files.includes(pathname)) {
        const base = app.includes(pathname) ? '.' : '../../../..';
        const body = readFileSync(new URL(base + pathname,import.meta.url));
        if (pathname.endsWith('/nmi-component.js')) current.sdk++;
        return route.fulfill({body,contentType:pathname.endsWith('.html')?'text/html':
          pathname.endsWith('.css')?'text/css':pathname.endsWith('.png')?'image/png':'application/javascript'});
      }
    } else if (origin === 'https://secure.nmi.com') {
      return fieldsFixture(route,current,key,token);
    }
    errors.push([req.method(),origin,pathname]);
    return route.abort();
  });
  async function pageFor(options = {}) {
    const page = await ctx.newPage();
    page.setDefaultTimeout(3500);
    page.on('pageerror', error => errors.push(error.message));
    const order = randomUUID();
    current = {order,requests:[],created:0,fields:[],lookups:0,sdk:0,...options};
    await page.exposeFunction('dispatchTest',async body => {
      current.requests.push(body);
      if (body.action === 'availability') return {merchant:'1370202',available:true,testMode:true,...options.gate};
      if (body.action === 'reserve') return {order,publicKey:key,...options.reservation};
      if (body.action === 'submit' && options.lost) throw Error('Lost reply');
      const result = current.requests.find(x => x.action === 'reserve');
      const status = body.action === 'status' ? 'settled' : options.outcome ?? 'settled';
      const lines = result.lines.map((line,i) => ({...line,currency:result.currency,
        status:status === 'partial' ? i ? 'review':'settled' : status}));
      return {order,status,lines,...(body.action==='submit' ? options.tamper : {})};
    });
    await page.goto(target.origin+'/checkout.html');
    return page;
  }
  async function fill(page,n=4) {
    await page.selectOption('#currency','CAD');
    for (let i=0;i<n;i++) {
      if (i) await page.click('#add');
      const fund = page.locator('.fund').nth(i);
      assert.equal(await fund.inputValue(),'1211');
      assert.equal(await fund.locator('optgroup[label=Outreach] option').count(),3);
      await fund.selectOption((n===4 ? ['1211','21132','1214','1215']:codes)[i]);
      await page.locator('.amount').nth(i).fill((i+1)+'.07');
    }
    await page.check('#consent');
  }
  async function submit(page,n) {
    await fill(page,n);
    await complete(page);
  }
  async function complete(page) {
    await page.evaluate(() => {
      const b=document.querySelector('#reserve');
      b.click(); b.click();
    });
    await page.waitForSelector('iframe:not([inert])');
    const fields = page.frames().filter(f => f.url().includes('/token/inline.php'));
    assert.equal(fields.length,3);
    for (const frame of fields) {
      await frame.waitForFunction(() => typeof complete === 'function');
      await frame.evaluate(() => { complete(); complete(); });
    }
    await page.waitForSelector('#pay:enabled');
    await page.evaluate(() => {
      const b=document.querySelector('#pay');
      b.click(); b.click();
    });
    await page.waitForSelector('h2:text("TEST order")');
    assert.equal(current.created,1);
    assert.equal(current.sdk,1);
    assert.equal(current.fields.length,3);
    assert.deepEqual(current.requests.map(x=>x.action),['availability','reserve','submit']);
    assert.deepEqual(current.requests[2],{action:'submit',order:current.order,payment_token:token});
    assert(!JSON.stringify(current.requests).includes('synthetic-do-not-copy'));
    assert(!/synthetic-card-token|synthetic-do-not-copy/.test(await page.content()));
    assert.equal(await page.locator('iframe').count(),0);
  }
  for (const gate of [{available:false},{merchant:'1376550'},{testMode:false},{saveCard:'false'},{saveCard:null},
      {saveCard:false},{saveCard:false,currency:'EUR'},{saveCard:false,currency:'cad'}]) {
    const page = await pageFor({gate});
    await page.waitForSelector('[role=alert]');
    assert.equal(current.sdk,0);
    assert.equal(await page.locator('input').count(),0);
    await page.close();
  }
  console.log('PASS held window, wrong merchant, mode, storage policy or currency load no SDK or card fields');
  for (const currency of ['USD','CAD']) {
    const page = await pageFor({gate:{saveCard:false,currency}});
    await page.setViewportSize({width:360,height:800});
    assert.equal(await page.locator('#add, .line button').count(),0);
    assert.equal(await page.locator('.fund').inputValue(),'1211');
    assert.equal(await page.locator('.fund').isDisabled(),true);
    assert.equal(await page.locator('#currency').inputValue(),currency);
    assert.equal(await page.locator('#currency option').count(),1);
    assert.equal(await page.locator('#currency').isDisabled(),true);
    assert.equal(await page.locator('.amount').inputValue(),'5.00');
    assert.equal(await page.locator('.amount').isEditable(),false);
    assert.equal(await page.locator('.consent').textContent(),
      `I authorize one ${currency} 5.00 TEST gift to General Offering. My card will not be saved for future use.`);
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await page.click('#reserve');
    assert.equal(current.requests.length,1);
    assert.equal(current.created,0);
    await page.check('#consent');
    await complete(page);
    assert.deepEqual(current.requests[1],{action:'reserve',currency,
      lines:[{code:'1211',amount_minor:'500'}],consent:'checkout-once-v1'});
    assert.match(await page.locator('[role=status]').textContent(),/settled/);
    await page.close();
  }
  for (const edit of ['amount','fund','currency','line','currency-back']) {
    const currency = edit==='currency-back' ? 'CAD' : 'USD';
    const page = await pageFor({gate:{saveCard:false,currency}});
    await page.check('#consent');
    await page.evaluate(edit => {
      const row = document.querySelector('.line');
      if (edit==='amount') row.querySelector('.amount').value='5.01';
      else if (edit==='line') row.after(row.cloneNode(true));
      else {
        const isFund = edit==='fund';
        const input = document.querySelector(isFund ? '.fund' : '#currency');
        const changedCurrency = edit==='currency-back' ? 'USD' : 'CAD';
        input.add(new Option('Changed',isFund ? '1212' : changedCurrency,false,true));
      }
    },edit);
    await page.click('#reserve');
    await page.waitForSelector('[role=alert]');
    assert.deepEqual(current.requests,[{action:'availability'}]);
    assert.equal(current.created,0);
    await page.close();
  }
  console.log('PASS USD and CAD 5.00 one-time TEST consent, one mocked token and submission per case, five modified plans held');
  {
    const page = await pageFor();
    await page.setViewportSize({width:360,height:800});
    await fill(page,1);
    await page.click('#add');
    assert.equal(await page.isChecked('#consent'),false);
    await page.locator('.amount').nth(1).fill('3');
    await page.check('#consent');
    await page.click('#reserve');
    assert.match(await page.locator('[role=alert]').textContent(),/different fund/);
    await page.locator('.fund').nth(1).selectOption('1212');
    for (const invalid of ['0','0.99','5.001','2e3','-1','10000']) {
      await page.locator('.amount').nth(1).fill(invalid);
      await page.check('#consent');
      await page.click('#reserve');
      assert.match(await page.locator('[role=alert]').textContent(),/different fund/);
    }
    assert.equal(current.requests.length,1);
    assert.equal(current.created,0);
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await page.close();
  }
  for (const options of [{reservation:{publicKey:'bad'}},{info:{merchantId:'1376550'}},
      {info:{testMode:false}},{info:{currencies:['USD']}},{info:{token:'0'.repeat(16)}}]) {
    const page = await pageFor(options);
    await fill(page,1);
    await page.click('#reserve');
    await page.waitForSelector('[role=alert]');
    assert.equal(current.created,options.reservation?0:1);
    assert.equal(current.fields.length,0);
    assert.equal(current.requests.length,2);
    await page.close();
  }
  console.log('PASS duplicate funds, malformed amounts, changed consent, key, merchant, mode, currency and invalid token held');
  for (const state of ['settled','review']) {
    const page = await pageFor({gate:{available:false,existing:{
      order:randomUUID(),status:state,lines:[{code:'1211',amount_minor:'500',currency:'USD',status:state}],
    }}});
    await page.waitForSelector('h2:text("TEST order")');
    assert.equal(current.created,0);
    assert.equal(await page.locator('#reserve, #pay, iframe').count(),0);
    assert.equal(await page.locator('#status').count(),state==='review'?1:0);
    await page.close();
  }
  console.log('PASS page refresh restores read-only results, no new form or token');
  for (const n of [4,8]) {
    const page = await pageFor();
    await submit(page,n);
    assert.match(await page.locator('[role=status]').textContent(),/settled/);
    const lines = current.requests[1].lines;
    assert.equal(lines.length,n);
    assert.equal(current.requests[1].consent,true);
    assert.equal(current.requests[1].currency,'CAD');
    assert.deepEqual(lines.map(x=>x.amount_minor),Array.from({length:n},(_,i)=>String(i+1)+'07'));
    if(n===8) assert.deepEqual(lines.map(x=>x.code),codes);
    await page.close();
    console.log('PASS offline widget',n,'funds, one token initialization, one submission, repeated completion and double clicks');
  }
  for(const options of [{lost:true},{outcome:'partial'},{outcome:'captured'},
       {tamper:{order:randomUUID()}},{tamper:{lines:[]}}]) {
    const page = await pageFor(options);
    await submit(page,4);
    assert.match(await page.locator('[role=status]').textContent(),/Do not submit again/);
    await page.click('#status');
    await page.waitForSelector('[role=status]:text("transactions settled")');
    assert.deepEqual(current.requests[3],{action:'status',order:current.order});
    assert.equal(current.created,1);
    assert.equal(current.requests.length,4);
    await page.close();
  }
  assert.deepEqual(errors,[]);
  console.log('PASS lost response, partial, captured and mismatched proofs allow status read only. All networking mocked.');
} finally {await browser.close()}
