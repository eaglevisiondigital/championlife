// Every request is fulfilled from disk or synthetic state. No real SDK or remote service runs.
import {createRequire} from 'node:module';
import {existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
const {chromium} = createRequire(new URL('../../backend-tests/package.json',import.meta.url))('playwright');
const origin = 'https://deploy-preview-237--championlifechurch.netlify.app';
const project = 'https://rypmibgtfdynbxcrdtvc.supabase.co';
const files = {
  '/giving-care/':'care.html','/giving-care/care.js':'care.js','/giving-care/care.css':'care.css',
  '/assets/images/logo-gold.png':'../../../assets/images/logo-gold.png'
};
const browser = await chromium.launch({
  executablePath:process.env.CHROMIUM_PATH || (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined)
});
const errors = [];
const rows = [
  ['Champion Life','General Offering','Online','active'],
  ['SowGo Outreach','SowGo Outreach Monthly Partner','SowGo','at_risk'],
  ['Champion Life','Champion Kids','Kids','lapsed'],
  ['Global Propel','Champion Youth','Youth','review'],
  ['Champion Life','Tithe','Online','cancelled']
].map(([brand,fund,processor,status],i)=>({
  brand,fund,processor,status,id:'schedule-'+i,version:3,cents:2000+i,
  currency:i%2?'CAD':'USD',frequency:'monthly',expiry:'2027-02',last4:'0049',
  followUp:i===2,nextDue:'2027-01-06',retryOn:'2027-01-09'
}));
try {
  for (const width of [360,1280]) {
    const page = await browser.newPage({viewport:{width,height:880},serviceWorkers:'block'});
    page.setDefaultTimeout(3000);
    page.on('pageerror',e=>errors.push(e.message));
    let calls = [], badConfig = false, refused = false, badFields = false;
    const js = body => ({contentType:'application/javascript',body});
    await page.route('**/*', async route => {
      const r=route.request(), url=new URL(r.url());
      if (url.origin === origin && Object.hasOwn(files,url.pathname)) {
        return route.fulfill({path:fileURLToPath(new URL(files[url.pathname],import.meta.url))});
      }
      if (url.href === origin+'/assets/js/supabase-config.js') return route.fulfill(js(
        'window.CHAMPION_LIFE_SUPABASE='+JSON.stringify({url:badConfig?'https://wrong.invalid':project,publishableKey:'sb_publishable_testonly'})
      ));
      if (url.href === origin+'/assets/js/nmi-component.js') return route.fulfill(js(`
        window.NmiSandboxComponent = {
          createNmiToken:async()=>({merchantId:'1376550',testMode:true,currencies:['USD','CAD'],...window.override}),
          mountNmiPayments:(div,options)=>{
            div.textContent='Synthetic hosted fields';
            window.receive = token=>options.onChange({complete:true,token});
            return {destroy(){window.destroyed=(window.destroyed||0)+1}};
          }
        };
      `));
      if (url.origin === project && ['/auth/v1/token','/auth/v1/logout'].includes(url.pathname)) {
        const headers = {'Access-Control-Allow-Origin':origin, 'Access-Control-Allow-Methods':'POST,OPTIONS',
          'Access-Control-Allow-Headers':'authorization,apikey,content-type'};
        if (r.method() === 'OPTIONS' || url.pathname.endsWith('logout')) return route.fulfill({status:204,headers});
        return route.fulfill({headers,json:{access_token:'synthetic-session',expires_in:900}});
      }
      if (url.href === origin+'/api/giving-care' && r.method() === 'POST') {
        if (r.headers().authorization !== 'Bearer synthetic-session') errors.push('invalid bearer');
        const data=r.postDataJSON();
        calls.push(data);
        if (refused) return route.fulfill({status:404,body:'missing'});
        if (['list','staff'].includes(data.action)) return route.fulfill({json:{gifts:rows}});
        if (data.action==='fields') return route.fulfill({json:{merchantId:badFields?'wrong':'1376550',testMode:true,
          currency:rows.find(x=>x.id===data.id).currency,component_key:'sample-sample-sample-sample'}});
        return route.fulfill({json:{ok:true}});
      }
      errors.push('Unexpected request '+url.pathname);
      return route.abort();
    });
    const click = name=>page.getByRole('button',{name,exact:true}).first().click();
    const login = async (hash='')=>{
      await page.goto(origin+'/giving-care/'+hash);
      await page.fill('#email','test@example.invalid');
      await page.fill('#password','synthetic-only');
      await click('Sign in');
      await page.waitForSelector(refused?'#feedback:has-text("unavailable")':'article');
    };
    const fits = async ()=>assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
    const done = async (expected,source='list')=>{
      await page.waitForSelector('article');
      assert.deepEqual(calls.slice(-2),[expected,{action:source}]);
      await fits();
    };
    const capture=async name=>{
      if(process.env.CARE_EVIDENCE)await page.screenshot({path:process.env.CARE_EVIDENCE+'/'+name+'-'+width+'.png',fullPage:true});
    };
    await login();
    await capture('donor');
    await fits();
    assert.equal(await page.locator('article').count(),5);
    assert.match(await page.innerText('article'), /•••• 0049/);
    assert.equal(await page.locator('article').last().locator('button').count(),0);
    assert.equal(await page.getByRole('link',{name:'Make a one-time gift'}).getAttribute('href'),'/give.html');
    assert.equal(await page.locator('article').nth(1).innerText().then(t=>t.includes('CAD')),true);
    assert.equal(await page.evaluate(()=>localStorage.length+sessionStorage.length),0);
    for (const i of [0,1]) {
      await page.locator('article').nth(i).getByText('Update card').click();
      await page.waitForSelector('#fields:has-text("Synthetic")');
      await page.check('#agree');
      await page.evaluate(()=>window.receive('1234567890123456'));
      assert.ok(await page.isDisabled('#confirm'));
      await page.evaluate(()=>window.receive('sample_token'));
      await page.uncheck('#agree');
      assert.ok(await page.isDisabled('#confirm'));
      await page.check('#agree');
      await click('Save new card');
      await done({action:'replace',id:'schedule-'+i,version:3,token:'sample_token',consent:true});
    }
    assert.equal(await page.evaluate(()=>window.destroyed),2);
    await click('Update card');
    await page.waitForSelector('#fields:has-text("Synthetic")');
    await page.evaluate(()=>{window.stale=window.receive;});
    await page.keyboard.press('Escape');
    await click('Update card');
    await page.waitForSelector('#fields:has-text("Synthetic")');
    await page.check('#agree');
    await page.evaluate(()=>window.stale('stale_token'));
    assert.ok(await page.isDisabled('#confirm'));
    await click('Go back');
    for (const mismatch of [{merchantId:'wrong'},{currencies:['CAD']},{testMode:false},null]) {
      badFields = !mismatch;
      await page.evaluate(data=>{window.override=data;},mismatch);
      await click('Update card');
      await page.waitForSelector('dialog',{state:'hidden'});
      assert.match(await page.innerText('#feedback'),/unavailable/);
    }
    assert.equal(calls.filter(x=>x.action==='replace').length,2);
    await click('Cancel gift');
    await click('Go back');
    assert.equal(calls.filter(x=>x.action==='cancel').length,0);
    await click('Cancel gift');
    await click('Cancel recurring gift');
    await done({action:'cancel',id:'schedule-0',version:3});
    await click('Sign out');
    assert.equal(await page.locator('article').count(),0);
    await login('#staff');
    await capture('staff');
    assert.equal(calls.at(-1).action,'staff');
    assert.equal(await page.getByText('Update card',{exact:true}).count(),0);
    await page.selectOption('#fund','Champion Kids');
    await page.selectOption('#status','lapsed');
    await page.selectOption('#processor','Kids');
    assert.equal(await page.locator('article').count(),1);
    for (const [name,confirm,action] of [['Resend update link','Request link','resend'],['Manual retry','Request retry','retry'],['Complete follow-up','Close task','complete']]) {
      await click(name);
      await click(confirm);
      await done({action,id:'schedule-2',version:3},'staff');
    }
    await page.selectOption('#fund','');
    await page.selectOption('#processor','');
    await page.selectOption('#status','review');
    assert.equal(await page.locator('article button').count(),0);
    refused=true;
    await click('Refresh');
    await page.waitForSelector('#feedback:has-text("unavailable")');
    assert.equal(await page.locator('article').count(),0);
    badConfig=true;
    await page.reload();
    assert.ok(await page.isDisabled('#email'));
    await page.close();
    assert.deepEqual(errors,[]);
    console.log('PASS',width,'px, USD + CAD updates, 4 metadata refusals, cancel, 3 staff actions, filters, TEST origin and access guards');
  }
} finally { await browser.close(); }
