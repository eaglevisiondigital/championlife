// Synthetic browser only. Catch all HTTP(S) requests, including SDK loads, on both routes.
import {createRequire} from 'node:module';
import {existsSync} from 'node:fs';
import {mkdir, readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
const {chromium}=createRequire(new URL('../../backend-tests/package.json',import.meta.url))('playwright');
const path=file=>fileURLToPath(new URL(file,import.meta.url));
const html=await readFile(path('index.html'),'utf8');
const {origin,funds}=JSON.parse(await readFile(path('../target.json'),'utf8'));
const expected=funds.filter(f=>f.code).map(f=>[f.code,f.label]);
const evidence=process.env.QUICK_EVIDENCE;
if (evidence) await mkdir(evidence,{recursive:true});
const browser=await chromium.launch({
  executablePath:process.env.CHROMIUM_PATH || (existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined)
});
try {
  for (const [width,height] of [[375,812],[1366,900]]) {
    const page=await browser.newPage({viewport:{width,height},serviceWorkers:'block'});
    const errors=[], boot=[];
    let rehearsal=false;
    page.setDefaultTimeout(3000);
    page.on('pageerror',err=>errors.push(err.message));
    await page.route('**/*',route=>{
      const url=new URL(route.request().url());
      const p=url.pathname;
      if (url.origin===origin && route.request().method()==='GET') {
        if (['/q/','/q/sowgo/'].includes(p)) return route.fulfill({
          contentType:'text/html',body:rehearsal ? html.replace('data-held="true"','data-held="false"') : html
        });
        if (p==='/q/quick.js'||p==='/q/quick.css') return route.fulfill({path:path(p.slice(3))});
        if (p==='/assets/images/logo-gold.png') return route.fulfill({path:path('../../..'+p)});
        if (rehearsal && ['/assets/js/supabase-config.js','/q/bridge.js'].includes(p)) {
          boot.push(p);
          return route.fulfill({contentType:'application/javascript',body:p.endsWith('bridge.js') ? `
            window.plans=[];
            window.GPQuick={async mount(host,plan,update){
              window.plans.push(plan);
              window.notify=update;
              host.textContent='Synthetic '+plan.method;
              update({state:'ready'});
              return { destroy(){ window.removed=(window.removed||0)+1; } };
            }};
          ` : '/* Synthetic browser only */'});
        }
      }
      errors.push(url.href);
      return route.abort();
    });
    const open=route=>page.goto(origin+route);
    const shoot=async label=>{
      assert.ok(await page.evaluate(()=>document.body.scrollWidth<=innerWidth));
      if (evidence) await page.screenshot({path:join(evidence,'quick-'+width+'-'+label+'.png'),fullPage:true});
    };
    const frequency=()=>page.locator('[name=frequency]:checked').inputValue();
    const review=async()=>{
      await page.fill('#amount','12.34');
      await page.click('.primary');
      await page.waitForSelector('#review');
    };
    const select=val=>page.locator('label').filter({has:page.locator('[value="'+val+'"]')}).first().click();
    await open('/q/');
    assert.equal(await page.inputValue('#fund'),'1211');
    assert.equal(await page.inputValue('#amount'),'');
    assert.equal(await page.getAttribute('#amount','placeholder'),null);
    assert.deepEqual(await page.locator('#fund option').evaluateAll(opts=>opts.map(x=>[x.value,x.text])),expected);
    assert.deepEqual(await page.locator('[name=frequency]').evaluateAll(nodes=>nodes.map(n=>n.value)),['monthly','once']);
    assert.equal(await frequency(),'monthly');
    assert.equal(await page.getAttribute('a[href="/q/qr.svg"]','href'),'/q/qr.svg');
    assert.equal(await page.getAttribute('a[href="/q/sowgo/qr.svg"]','href'),'/q/sowgo/qr.svg');
    await shoot('general');
    for (const value of ['0','-2','2.345','1e3','10000000000.01']) {
      await page.fill('#amount',value);
      await page.click('.primary');
      assert.equal(await page.getAttribute('#amount','aria-invalid'),'true');
    }
    await open('/q/sowgo/');
    assert.equal(await page.inputValue('#fund'),'21132');
    assert.equal(await frequency(),'monthly');
    await shoot('sowgo');
    await select('once');
    assert.equal(await page.inputValue('#fund'),'21131');
    await open('/q/?fund=21131');
    assert.equal(await frequency(),'once');
    assert.equal(await page.inputValue('#fund'),'21131');
    await select('monthly');
    assert.equal(await page.inputValue('#fund'),'21132');
    for (const [code,label] of expected) {
      await page.selectOption('#fund',code);
      for (const method of ['card','saved','apple','google']) {
        await select(method);
        await page.selectOption('#currency',method==='card'||method==='apple'?'USD':'CAD');
        await review();
        assert.equal(await page.innerText('#destination'),label);
        assert.match(await page.innerText('#status'),/hold/);
        assert.equal(await page.locator('iframe,#component *,[type=password]').count(),0);
        if (code==='21132'&&method==='apple') await shoot('review');
        await page.click('#edit');
      }
    }
    for (const suffix of ['?fund=9999','?fund=','?fund=1211&fund=21131']) {
      await open('/q/'+suffix);
      assert.ok(await page.isVisible('#invalid'));
      assert.ok(await page.isHidden('#plan'));
    }
    assert.deepEqual(boot,[]);
    assert.deepEqual(errors,[]);
    rehearsal=true;
    await open('/q/?fund=21131');
    for (const method of ['saved','google','card','apple']) {
      await select(method);
      await page.selectOption('#currency','CAD');
      await review();
      await page.waitForSelector('#component:has-text("Synthetic")');
      assert.deepEqual(await page.evaluate(()=>window.plans.at(-1)),
        {code:'21131',currency:'CAD',cents:1234,frequency:'once',method});
      await page.evaluate(()=>window.notify({state:'busy'}));
      assert.ok(await page.isDisabled('#edit'));
      await page.evaluate(()=>window.notify({state:'declined'}));
      await page.click('#edit');
    }
    assert.deepEqual(boot,['/assets/js/supabase-config.js','/q/bridge.js']);
    assert.equal(await page.evaluate(()=>window.removed),4);
    await page.evaluate(()=>{window.stale=window.notify;});
    await review();
    await page.waitForSelector('#component:has-text("Synthetic")');
    await page.evaluate(()=>window.stale({state:'success'}));
    assert.ok(await page.isEnabled('#edit'));
    await page.evaluate(()=>window.notify({state:'review',message:'Order <synthetic>. Do not submit another gift.'}));
    assert.equal(await page.innerText('#status'),'Order <synthetic>. Do not submit another gift.');
    assert.ok(await page.isDisabled('#edit'));
    await page.evaluate(()=>window.notify({state:'ready'}));
    assert.ok(await page.isDisabled('#edit'));
    await page.evaluate(()=>document.querySelector('#plan').requestSubmit());
    assert.equal(await page.evaluate(()=>window.plans.length),5);
    await open('/q/');
    await review();
    await page.waitForSelector('#component:has-text("Synthetic")');
    await page.evaluate(()=>window.notify({state:'success',message:'Order synthetic. Check your receipt separately.'}));
    assert.equal(await page.innerText('#status'),'Order synthetic. Check your receipt separately.');
    assert.ok(await page.isDisabled('#edit'));
    await page.close();
    assert.deepEqual(errors,[]);
    console.log(width,'px PASS. 32 held reviews, 5 invalid amounts, 3 invalid routes, 4 synthetic methods, ambiguous outcome locked. No external requests.');
  }
} finally { await browser.close(); }
