// PR 237 public rehearsal only. No SDK, payment entry, login, donor data or payment requests.
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {restrict,revision} from '../partner-hosted.mjs';
import {checkHeldForms} from './held-check.mjs';
const {chromium}=createRequire(new URL('../../backend-tests/package.json',import.meta.url))('playwright');
const site='https://deploy-preview-237--championlifechurch.netlify.app';
const route='https://rypmibgtfdynbxcrdtvc.supabase.co/functions/v1/gp-test-four-routes';
const sha=process.env.EXPECTED_SHA;
assert.match(sha,/^[0-9a-f]{40}$/);
const funds={
  '1211':['General Offering','Online'],'1212':['Tithe','Online'],'1217':['Guest Minister','Online'],
  '21132':['SowGo Outreach Monthly Partner','SowGo'],'21131':['SowGo Outreach One Time','SowGo'],
  '4144':['St Thomas Missions Payments','SowGo'],'1214':['Champion Kids','Kids'],'1215':['Champion Youth','Youth']
};
const browser=await chromium.launch({executablePath:process.env.CHROME_EXECUTABLE});
try{
  const page=await browser.newPage({serviceWorkers:'block'});
  page.setDefaultTimeout(20000);
  const check=await restrict(page,{routing:true});
  const before=await revision(page,sha,0);
  const output='routing-evidence';
  await mkdir(output,{recursive:true});
  // Verify the visible donor target before inspecting any plans. A successful
  // plan display cannot establish a payable checkout on another merchant.
  const landing=await page.goto(site+'/');
  assert.equal(landing.status(),200);
  assert.equal(page.url(),site+'/');
  const label='Champion Life Giving TEST · Gateway '+before.merchant;
  assert(await page.getByText(label,{exact:true}).isVisible());
  const destination=async name=>{
    const link=page.getByRole('link',{name,exact:true});
    assert(await link.isVisible());
    const url=new URL(await link.getAttribute('href'),site);
    assert.equal(url.origin,site);
    return url.pathname;
  };
  const donor=await destination('Check test availability');
  const plan=await destination('Four-processor rehearsal');
  // Netlify may remove the final .html from published links.
  assert.deepEqual([donor,plan].map(path=>path.replace(/\.html$/,'')),
    ['/giving-test/online/','/staff-test-routing']);
  await page.screenshot({path:output+'/merchant.png',fullPage:true});
  const target={commit:sha,at:new Date().toISOString(),label,donor,plan,
    netlify:await landing.headerValue('x-nf-request-id')};
  console.log('Verified preview target',label,donor,plan,target.netlify);
  // Follow the donor link and check the compatibility URL on the deployed build.
  // No checkout POST, payment field, third-party SDK or gateway request is permitted.
  target.checkouts=[];
  for(const alias of [false,true]){
    const response=alias ? await page.goto(site+'/nmi-giving') : (await Promise.all([
      page.waitForNavigation(),page.getByRole('link',{name:'Check test availability',exact:true}).click()
    ]))[0];
    assert.equal(response.status(),200);
    assert.equal(page.url(),site+(alias?'/nmi-giving':before.checkout));
    const form=page.locator('main[data-form="gp-test-1370202-online"]');
    await form.locator('form:visible').waitFor();
    assert(await page.getByText('TEST · 1370202',{exact:true}).isVisible());
    assert(await form.getByText('Review only.',{exact:true}).isVisible());
    assert.equal(await form.locator('.fund').inputValue(),'1211');
    assert.equal(await form.locator('.frequency').inputValue(),'monthly');
    assert.equal(await page.locator('iframe,form[action],script[src*="nmi-"],[autocomplete^="cc-"]').count(),0);
    const policy=await page.locator('meta[http-equiv="Content-Security-Policy"]').getAttribute('content');
    assert(policy.includes("form-action 'none'"));
    assert.equal(policy.split('; ').find(d=>d.startsWith('connect-src ')),'connect-src '+site+'/gp-split/checkout');
    const screenshot=alias?'checkout-alias.png':'checkout.png';
    await page.screenshot({path:output+'/'+screenshot,fullPage:true});
    const proof={commit:sha,at:new Date().toISOString(),url:page.url(),status:response.status(),
      merchant:await page.locator('header strong').innerText(),form:await form.getAttribute('data-form'),
      designation:await form.locator('.fund option:checked').innerText(),policy,payable:false,
      netlify:await response.headerValue('x-nf-request-id'),screenshot};
    target.checkouts.push(proof);
    console.log('Verified deployed donor form',JSON.stringify(proof));
  }
  const views=[];
  const sampleRequests=[];
  page.on('request',r=>{if(r.url()===route)sampleRequests.push(r.method())});
  for(const width of [1366,360]){
    await page.setViewportSize({width,height:width===360?800:900});
    const [response,api]=await Promise.all([
      page.goto(site+'/staff-test-routing'),page.waitForResponse(r=>r.url()===route)
    ]);
    assert.equal(response.status(),200);
    assert.equal(api.status(),200);
    assert.equal(api.request().method(),'GET');
    const state=await api.json();
    assert.deepEqual(Object.keys(state).sort(),['payable','plans','simulated','stage','submissions','tokenizations']);
    assert.deepEqual([state.stage,state.payable,state.simulated,state.tokenizations,state.submissions],
      ['recheck_test_mode',false,true,0,0]);
    assert.equal(state.plans.length,2);
    await page.locator('section').waitFor({state:'visible'});
    assert.match(await page.locator('#status').innerText(),/^On hold\./);
    assert.equal(await page.locator('header strong').innerText(),'TEST PLAN ONLY');
    assert.equal(await page.locator('form, input, a, select, iframe, textarea, [contenteditable]').count(),0);
    assert.equal(await page.getByRole('button').count(),2);
    assert.match(await page.locator('main').innerText(),/0 card tokens created\s+·\s+0 payments sent/);
    for(const [index,label] of ['Four processors','All eight funds'].entries()){
      const button=page.getByRole('button',{name:label,exact:true});
      if(index)await button.click();
      assert.equal(await button.getAttribute('aria-pressed'),'true');
      const count=index?8:4, {order,legs}=state.plans[index];
      assert.deepEqual(Object.keys(state.plans[index]).sort(),['legs','order']);
      assert.match(order,/^[a-f0-9-]{36}$/);
      assert.equal(await page.locator('#ref').innerText(),'Sample order · '+order);
      assert.equal(await page.locator('#count').innerText(),count+' planned transactions');
      assert.equal(await page.locator('#total').innerText(),'USD '+count+'.00');
      assert.equal(await page.locator('li').count(),count);
      assert.equal(legs.length,count);
      const required=index?Object.keys(funds):['1211','21132','1214','1215'];
      assert.deepEqual(legs.map(l=>l.code).sort(),required.sort());
      for(const [i,leg] of legs.entries()){
        const {code}=leg;
        const [title,destination]=funds[code];
        assert.deepEqual(leg,{code,amount_minor:'100',currency:'USD',destination});
        const item=page.locator('li').nth(i);
        assert(await item.isVisible());
        assert.equal(await item.locator('div').evaluate(x=>x.firstChild.textContent),title);
        assert.equal(await item.locator('small').innerText(),'Fund '+code+' · '+destination+' processor');
        assert.equal(await item.locator('strong').innerText(),'$1.00');
      }
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      const screenshot='plan-'+count+'-'+width+'.png';
      await page.screenshot({path:output+'/'+screenshot,fullPage:true});
      views.push({width,count,screenshot,at:new Date().toISOString(),order,legs,
        netlify:await response.headerValue('x-nf-request-id'),acceptance:await api.headerValue('sb-request-id')});
      console.log('Verified held TEST plan',width,count,views.at(-1).netlify,views.at(-1).acceptance);
    }
  }
  assert.equal(new Set(views.map(v=>v.order)).size,4);
  assert.deepEqual(sampleRequests,['GET','GET']);
  // Separate page with a local GET list only. No route API or checkout calls.
  const donorPage=await browser.newPage({serviceWorkers:'block'});
  donorPage.setDefaultTimeout(15000);
  const checkDonor=await restrict(donorPage,{held:true});
  const heldForms=await checkHeldForms(donorPage,output);
  heldForms.blockedBeforeNetwork=checkDonor();
  await donorPage.close();
  const after=await revision(page,sha,0);
  const proof={before,views,after,heldForms,sampleRequests,blockedBeforeNetwork:check(),simulated:true,
    payable:false,submissions:0,tokenizations:0};
  await writeFile(output+'/merchant.json',JSON.stringify(target,null,2)+'\n');
  await writeFile(output+'/verified.json',JSON.stringify(proof,null,2)+'\n');
  console.log('PASS hosted route display only',sha,'4 routing views, 8 held donor views, USD and CAD with per-fund frequency checks, no checkout');
}finally{await browser.close()}
