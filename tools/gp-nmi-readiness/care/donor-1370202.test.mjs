// Local UI fixtures only. Offline Chromium intercepts every request. No real login,
// gateway, component, hosted schedule, merchant credential or payment is used.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
const {chromium} = createRequire(new URL('../../backend-tests/package.json',import.meta.url))('playwright');
const origin = 'https://deploy-preview-237--championlifechurch.netlify.app';
const project = 'https://rypmibgtfdynbxcrdtvc.supabase.co';
const path = '/giving-care/1370202/';
const ownerId = crypto.randomUUID();
const scope = {ownerId,merchantId:'1370202',testMode:true};
const browser = await chromium.launch({
  executablePath:process.env.TEST_CHROMIUM_BIN || (existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined),
  args:['--disable-background-networking','--host-resolver-rules=MAP * ~NOTFOUND']
});
try {
  for (const width of [360,1366]) {
    const page = await browser.newPage({viewport:{width,height:900},serviceWorkers:'block',offline:true});
    page.setDefaultTimeout(4000);
    const files = new Map([[path,'donor-1370202.html'],[path+'donor.js','donor-1370202.js'],
      ['/giving-care/care.css','care.css'],['/assets/images/logo-gold.png','../../../assets/images/logo-gold.png']]);
    const row = {id:crypto.randomUUID(),version:1,fund:'General Offering',cents:1000,currency:'USD',
      frequency:'monthly',status:'active',methodBound:true,last4:'1122',editable:['amount','frequency','replace']};
    const sibling = {...row,id:crypto.randomUUID(),fund:'Tithe',methodBound:false};
    const errors = [], calls = [];
    let state = 'missing', sdk = 0, tokens = 0, writes = 0;
    page.on('pageerror',e=>errors.push(e.message));
    await page.route('**/*',async route=>{
      const r = route.request(), url = new URL(r.url());
      const script = body => route.fulfill({contentType:'text/javascript',body});
      const headers = {'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Methods':'POST,OPTIONS',
        'Access-Control-Allow-Headers':'authorization,apikey,content-type'};
      if (url.origin === origin && r.method() === 'GET') {
        if (files.has(url.pathname)) return route.fulfill({path:fileURLToPath(new URL(files.get(url.pathname),import.meta.url))});
        if (url.pathname === '/assets/js/supabase-config.js')
          return script("window.CHAMPION_LIFE_SUPABASE={url:'"+project+"',publishableKey:'sb_publishable_offline_only'}");
        if (url.pathname === '/assets/js/nmi-component.js') {
          sdk++;
          return script(`window.NmiSandboxComponent = {
            mountNmiPayments(host,opts){
              fetch('https://secure.nmi.com/token/api/create',{method:'POST',body:'tokenizationKey='+opts.tokenizationKey})
                .then(r=>r.json()).then(info=>{
                  host.textContent='Offline widget';
                  opts.onFieldsAvailable();
                  opts.onChange({complete:true, token:info.token});
                }).catch(()=>{});
              return {destroy(){}};
            }
          }`);
        }
      }
      if (url.origin === project) {
        if (r.method() === 'OPTIONS') return route.fulfill({headers,status:204});
        assert.equal(r.method(),'POST');
        assert.equal(r.headers().apikey,'sb_publishable_offline_only');
        if (url.pathname === '/auth/v1/token') return route.fulfill({headers,json:{
          user:{id:ownerId},access_token:'offline-session',expires_in:600}});
        assert.equal(r.headers().authorization,'Bearer offline-session');
        if (url.pathname === '/auth/v1/logout') return route.fulfill({headers,status:204});
        if (url.pathname === '/functions/v1/gp-1370202-donor-care') {
          const data = r.postDataJSON();
          calls.push(data.action);
          if (state === 'missing') return route.fulfill({headers,status:404,json:{error:'absent'}});
          if (data.action === 'list') {
            assert.deepEqual(data,{action:'list'});
            return route.fulfill({headers,json:{...scope,
              ...(state === 'wrong-owner' ? {ownerId:crypto.randomUUID()} : {}),
              ...(state === 'wrong-merchant' ? {merchantId:'1376550'} : {}),
              ...(state === 'wrong-mode' ? {testMode:false} : {}),
              gifts:state === 'empty' ? [] : [row,sibling]}});
          }
          assert.equal(data.id,row.id);
          assert.equal(data.version,row.version);
          if (data.action === 'fields') return route.fulfill({headers,json:{...scope,id:row.id,version:row.version,
            currency:row.currency,component_key:'sample-sample-sample-sample',
            ...(state === 'bad-fields' ? {merchantId:'1376550'} : {})}});
          assert.equal(data.consent,true);
          assert.match(data.requestId,/^[a-f0-9-]{36}$/);
          writes++;
          if (data.action === 'amount') row.cents = data.cents;
          else if (data.action === 'frequency') row.frequency = data.frequency;
          else {
            assert.equal(data.action,'replace');
            assert.equal(data.token,'test_component_token');
            row.last4 = '3344';
          }
          const ack = {...scope,ok:true,verified:true,id:row.id,requestId:data.requestId,last4:row.last4,
            version:row.version+1};
          if (state !== 'stale') row.version++;
          return route.fulfill({headers,json:ack});
        }
      }
      if (url.href === 'https://secure.nmi.com/token/api/create' && r.method() === 'POST') {
        tokens++;
        return route.fulfill({headers,json:{token:'test_component_token',
          testMode:true,merchantId:state === 'wrong-widget'?'1376550':'1370202',currencies:['USD']}});
      }
      errors.push('Unexpected request '+url.pathname);
      return route.abort();
    });
    const click = name => page.getByRole('button',{name,exact:true}).first().click();
    const feedback = text => page.locator('#feedback').filter({hasText:text}).waitFor();
    const fits = async () => assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    const confirm = async () => {
      assert(await page.isDisabled('#confirm'));
      await page.check('#agree');
      await click('Confirm change');
    };
    await page.goto(origin + path);
    assert.deepEqual(calls,[]);
    await fits();
    await page.fill('#email','test@example.invalid');
    await page.fill('#password','offline-only');
    await click('Sign in');
    await feedback('unavailable');
    for (state of ['wrong-owner','wrong-merchant','wrong-mode','empty']) {
      await click('Refresh gifts');
      if (state !== 'empty') await feedback('unavailable');
      if (state === 'empty') await page.getByText(/No recurring gifts/).waitFor();
      assert.equal(await page.locator('article, iframe').count(),0);
    }
    assert.equal(sdk,0);
    state = 'ready';
    await click('Refresh gifts');
    await page.locator('article').first().waitFor();
    await fits();
    assert.equal(await page.locator('article').last().locator('button:disabled').count(),3);
    await click('Change amount');
    await page.fill('#amount','0.25');
    assert(await page.isDisabled('#agree'));
    await page.fill('#amount','10.00');
    assert(await page.isDisabled('#agree'));
    await page.fill('#amount','13.50');
    await page.check('#agree');
    await page.fill('#amount','14.25');
    assert.equal(await page.isChecked('#agree'),false);
    await confirm();
    await feedback('Change verified');
    assert.equal(row.cents,1425);
    await click('Change frequency');
    assert(await page.isDisabled('#agree'));
    await page.selectOption('#frequency','biweekly');
    await confirm();
    await feedback('Change verified');
    assert.equal(row.frequency,'biweekly');
    assert.equal(sdk,0);
    state = 'bad-fields';
    await click('Update card');
    await feedback('fields are unavailable');
    assert.equal(sdk,0);
    state = 'wrong-widget';
    await click('Update card');
    await page.locator('dialog').waitFor({state:'hidden'});
    assert.equal(writes,2);
    state = 'ready';
    await click('Update card');
    await page.waitForSelector('#agree:enabled');
    await confirm();
    await feedback('Change verified');
    assert.equal(tokens,2);
    assert.equal(writes,3);
    assert.match(await page.locator('article').first().innerText(),/3344/);
    state = 'stale';
    await click('Change amount');
    await page.fill('#amount','15.00');
    await confirm();
    await feedback('could not be confirmed');
    assert.equal(await page.locator('article, iframe').count(),0);
    assert.equal(writes,4);
    assert.equal(await page.evaluate(()=>localStorage.length+sessionStorage.length),0);
    await click('Sign out');
    await page.locator('#signin').waitFor();
    assert.equal(await page.inputValue('#password'),'');
    await page.close();
    assert.deepEqual(errors,[]);
    console.log('PASS offline TEST 1370202 donor controls at',width,'px. Synthetic auth, edits, held states, metadata and stale readback. No external requests.');
  }
} finally { await browser.close(); }
