// Review only. Supply every response from the draft's local files, including the QR images.
import {createRequire} from 'node:module';
import {existsSync} from 'node:fs';
import {mkdir} from 'node:fs/promises';
import {join,extname} from 'node:path';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
import {quickFiles} from './review.mjs';
const {chromium}=createRequire(new URL('../../backend-tests/package.json',import.meta.url))('playwright');
const origin='https://deploy-preview-268--championlifechurch.netlify.app';
const files=await quickFiles('268');
const mime={'.css':'text/css','.js':'application/javascript','.svg':'image/svg+xml','.html':'text/html'};
const evidence=process.env.QUICK_EVIDENCE;
if(evidence) await mkdir(evidence,{recursive:true});
const browser=await chromium.launch({
  executablePath:process.env.CHROMIUM_PATH || (existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined)
});
try {
  for(const [width,height] of [[375,812],[1366,940]]) {
    const page=await browser.newPage({viewport:{width,height},serviceWorkers:'block'});
    const errors=[];
    page.setDefaultTimeout(3000);
    page.on('pageerror',err=>errors.push(err.message));
    await page.route('**/*',route=>{
      const url=new URL(route.request().url());
      const path=url.pathname.slice(1)+(url.pathname.endsWith('/')?'index.html':'');
      if (url.origin===origin&&route.request().method()==='GET') {
        if (['assets/images/logo-gold.png','assets/images/outreach-crowd.webp'].includes(path)) {
          return route.fulfill({path:fileURLToPath(new URL('../../../'+path,import.meta.url))});
        }
        if (Object.hasOwn(files,path)&&mime[extname(path)]) {
          return route.fulfill({contentType:mime[extname(path)],body:files[path]});
        }
      }
      errors.push(url.href);
      return route.abort();
    });
    await page.addInitScript(()=>{
      window.intents=[];
      document.addEventListener('soul-fuel-preview',event=>window.intents.push(event.detail));
    });
    const open=path=>page.goto(origin+path);
    const shoot=async label=>{
      assert.ok(await page.evaluate(()=>document.body.scrollWidth<=innerWidth));
      assert.ok(await page.evaluate(()=>document.querySelector('#qr').naturalWidth>0));
      if(evidence) await page.screenshot({path:join(evidence,'soul-'+width+'-'+label+'.png'),fullPage:true});
    };
    const intents=()=>page.evaluate(()=>window.intents);
    const last=async()=>(await intents()).at(-1);
    const method=async name=>page.locator('[name=method][value="'+name+'"]').click();
    const privateOverlay=async()=>assert.equal(await page.locator('[data-soul-fuel-alert-panel]').innerText(),'');
    for(const route of ['/q/','/watch/','/q/app/','/q/sowgo/','/q/?fund=21131']) {
      await open(route);
      assert.equal(await page.getAttribute('#soul-fuel-slot','data-fund'),'21131');
      assert.equal(await page.inputValue('#recognition'),'off');
      assert.equal(await page.locator('form,iframe,[type=password]').count(),0);
      assert.deepEqual(await page.locator('[data-cents]').allInnerTexts(),['$2','$5','$50']);
      assert.deepEqual(await intents(),[]);
      assert.ok(await page.evaluate(()=>document.querySelector('.player').nextElementSibling.id==='soul-fuel-slot'));
      if(route==='/q/'||route==='/q/app/') await shoot(route==='/q/'?'web':'app');
    }
    for (const [stream,code,qr] of [
      ['soul-fuel','21131','qr.svg'],['soul-partner','21132','partner.svg'],['soul-thomas','4144','thomas.svg']
    ]) {
      const link='/q/?stream='+stream+'&fund='+code;
      const monthly=code==='21132';
      await open(link);
      assert.equal(await page.getAttribute('#scan','href'),link);
      assert.equal(await page.getAttribute('#share','href'),link);
      assert.equal(await page.getAttribute('#qr','src'),'/q/'+qr);
      assert.equal(await page.isVisible('#monthly'),monthly);
      if(code==='4144') await shoot('thomas');
      const previewAmount=async cents=>{
        if(monthly) {
          await page.fill('#amount',(cents/100).toFixed(2));
          await page.click('#choose');
        } else {
          await page.click('[data-cents="'+cents+'"]');
        }
      };
      if(monthly) {
        assert.equal(await page.locator('[data-cents],#other').count(),0);
        assert.equal(await page.inputValue('#amount'),'');
        assert.ok(await page.isVisible('#amount'));
        assert.equal(await page.isChecked('#monthly'),false);
        await previewAmount(200);
        assert.deepEqual(await intents(),[]);
        await page.check('#monthly');
        await shoot('monthly');
      }
      for(const cents of [200,500,5000]) {
        const n=(await intents()).length;
        await previewAmount(cents);
        assert.equal((await intents()).length,n+1);
        assert.deepEqual(await last(),{stream,code,currency:'USD',cents,frequency:monthly?'monthly':'once',
          method:'saved',consent:true,recurringConsent:monthly,saveConsent:false,anonymous:false,recognitionConsent:false});
      }
      await privateOverlay();
      await page.selectOption('#currency','CAD');
      for(const wallet of ['apple','google']) {
        await method(wallet);
        const n=(await intents()).length;
        await previewAmount(200);
        assert.equal((await intents()).length,n);
        await page.check('#save');
        if(monthly) await page.check('#monthly');
        await page.selectOption('#recognition',wallet==='apple'?'anonymous':'first_name');
        await previewAmount(200);
        assert.deepEqual(await last(),{stream,code,currency:'CAD',cents:200,frequency:monthly?'monthly':'once',
          method:wallet,consent:true,recurringConsent:monthly,saveConsent:true,anonymous:wallet==='apple',recognitionConsent:true});
        await privateOverlay();
        if(wallet==='apple'&&code==='21131') await shoot('wallet');
      }
      if(!monthly) await page.click('#other');
      for(const invalid of ['-1','0','1.234','1e3','10000000000.01']) {
        await page.fill('#amount',invalid);
        await page.click('#choose');
        assert.equal((await intents()).length,5);
      }
      await page.fill('#amount','7.45');
      await page.click('#choose');
      assert.equal((await last()).cents,745);
      assert.equal((await intents()).length,6);
      await open(link+'&view=embed');
      assert.ok(await page.isHidden('.player'));
      assert.ok(await page.isVisible('#soul-fuel-slot'));
      if(code==='4144') await shoot('embed');
      if(monthly) {
        assert.equal(await page.locator('[data-cents],#other').count(),0);
        assert.equal(await page.inputValue('#amount'),'');
      }
      await previewAmount(200);
      assert.equal((await intents()).length,monthly?0:1);
      if(monthly) {
        await open('/q/app/?stream='+stream+'&fund='+code);
        assert.equal(await page.locator('[data-cents],#other').count(),0);
        assert.equal(await page.inputValue('#amount'),'');
        assert.ok(await page.isVisible('#amount'));
        assert.equal(await page.isChecked('#monthly'),false);
        await shoot('partner-app');
      }
    }
    for(const mismatch of ['fund=1211','stream=soul-thomas','fund=4144','stream=soul-fuel&fund=21132',
      'stream=bad&fund=21131','stream=soul-thomas&fund=4144&fund=21131','stream=soul-partner&fund=21132&amount=500']) {
      await open('/q/?'+mismatch);
      assert.ok(await page.isVisible('#invalid'));
      assert.ok(await page.isHidden('#page'));
      assert.deepEqual(await intents(),[]);
    }
    await page.close();
    assert.deepEqual(errors,[]);
    console.log(width,'px PASS. Web, app and embed layouts, 3 pinned streams, 9 saved-method previews, 6 wallet intents, 3 custom amounts, 15 malformed amounts and 7 wrong links held. No external calls.');
  }
} finally { await browser.close(); }
