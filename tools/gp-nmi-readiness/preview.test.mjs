// Disposable build and offline Chromium. Never read account configuration or call a host.
import assert from 'node:assert/strict';
import {copyFile, mkdir, mkdtemp, readFile, readdir, rm, symlink, writeFile} from 'node:fs/promises';
import {existsSync} from 'node:fs';
import {createRequire} from 'node:module';
import {tmpdir} from 'node:os';
import {dirname, extname, join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {checkHeldForms} from './four-processor/held-check.mjs';
import {buildSite} from '../site-build/build.mjs';
import {buildGivingPreview, resolvePreview} from './preview.mjs';

const {chromium} = createRequire(new URL('../backend-tests/package.json', import.meta.url))('playwright');
const source = fileURLToPath(new URL('../../', import.meta.url));
const origin = 'https://deploy-preview-237--championlifechurch.netlify.app';
const project = 'https://rypmibgtfdynbxcrdtvc.supabase.co';
const organization = '7fd20a07-1839-40fb-a852-3a99dd2cbb10';
const form = '7fd20a07-1839-40fb-a852-3a99dd2cbb11';
const checkout = '/nmi-giving.html?organization=' + organization + '&form=' + form;
const general = '7777a1a0-d6b9-4d6c-91c4-7d50c2b2e432';
const outreach = {monthly:'a4de7e43-5ec3-4841-ba3d-0954fbb39f0f', once:'c93bd4fe-a42c-4d37-bfa5-e98e3c32e9b1'};
const funds = JSON.parse(await readFile(new URL('./target.json',import.meta.url))).funds;
const partnerPaths = ['/give.html','/outreach-giving.html','/outreach-partner.html','/outreach-give/'];
const pageFile = path => path.slice(1) + (path.endsWith('/')?'index.html':'');
const partnerLogo = 'assets/images/sowgo-logo-light.png';
const sentinel = 'SERVER_ONLY_FIXTURE_NO_VALUE';
const base = {
  CONTEXT:'deploy-preview', NETLIFY:'true', DEPLOY_PRIME_URL:origin, REVIEW_ID:'237',
  HEAD:'codex/gp-giving-hosted-prep-20261216', COMMIT_REF:'a'.repeat(40),
  NMI_GIVING_TURNSTILE_SECRET:sentinel, NMI_GIVING_NETWORK_PEPPER:sentinel,
  SUPABASE_SERVICE_ROLE_KEY:sentinel, CHAMPION_PREVIEW_SUPABASE_URL:'https://wrong.invalid',
};
const site = {NMI_GIVING_PUBLIC_SITE_KEY:'fixture_widget_public_only'};
const pub = {CHAMPION_PREVIEW_SUPABASE_PUBLISHABLE_KEY:'sb_publishable_fixture_unused'};
const financeSdkFixture="("+financeFixture.toString()+")("+JSON.stringify(project)+","+JSON.stringify(pub.CHAMPION_PREVIEW_SUPABASE_PUBLISHABLE_KEY)+");";
const ready = {...base,...site,...pub};

const root = await mkdtemp(join(tmpdir(),'gp-preview-test-'));
const output = join(root,'dist');
const build = env => buildSite({root,env});
const read = file => readFile(join(output,file),'utf8');
const config = async (file,variable) => {
  const value = await read('assets/js/' + file);
  const start = 'window.' + variable + ' = ';
  assert(value.startsWith(start) && value.endsWith(';\n'));
  return JSON.parse(value.slice(start.length,-2));
};

try {
  // The temp tree has no production config or keys. Copy only build inputs.
  const assets = [
    'nmi-giving.html','staff-nmi-execution.html',
    ...['operations','refund','work','issues','session','transactions','transaction-detail',
        'reconciliation','recurring','method-management'].map(x=>'staff-payment-'+x+'.html'),
    ...['giving','payments','outreach-campaigns','staff-workspace','payment-operations'].map(x=>'assets/css/'+x+'.css'),
    ...['champion-life-auth','outreach-staff-common','giving-utils','nmi-component',
        'nmi-giving-client','nmi-staff-execution','payment-operations','payments','payment-operations-summary',
        'staff-workspace'].map(x=>'assets/js/'+x+'.js'),
    'assets/images/logo-gold.png'
  ];
  for (const file of [...assets,partnerLogo,'tools/site-build/public-files.json']) {
    await mkdir(dirname(join(root,file)),{recursive:true});
    await copyFile(join(source,file),join(root,file));
  }
  await writeFile(join(root,'assets/js/supabase-config.js'),sentinel);
  const expected = [...assets,'_headers','index.html','robots.txt','preview-status.json',
    'assets/js/nmi-giving-config.js','assets/js/supabase-config.js','assets/js/nmi-public-giving.js'];
  for (const patch of [
    {CONTEXT:'production'},{CONTEXT:'branch-deploy'},{NETLIFY:'false'},{REVIEW_ID:'238'},
    {DEPLOY_PRIME_URL:origin+'/'},{DEPLOY_PRIME_URL:'https://other.invalid'},
    {HEAD:'main',BRANCH:base.HEAD},{COMMIT_REF:''},{COMMIT_REF:'x'.repeat(40)}
  ]) assert.throws(()=>resolvePreview({...ready,...patch}),/unpinned/);
  assert.equal(resolvePreview({...ready,HEAD:'',BRANCH:base.HEAD}).enabled,true);
  await assert.rejects(buildGivingPreview({root,env:ready,output:join(root,'other')}), /output/);
  await assert.rejects(build({...ready,REVIEW_ID:'238'}), /unpinned/);
  // CI can also build a different isolated site with this HEAD. Its host
  // must never satisfy the giving resolver or inherit the TEST package.
  const other = {CONTEXT:base.CONTEXT, NETLIFY:'true', GITHUB_ACTIONS:'true', HEAD:base.HEAD,
    DEPLOY_PRIME_URL:'https://deploy-preview-218--championlifechurch.netlify.app'};
  assert.throws(()=>resolvePreview(other),/unpinned/);
  for (const patch of [{GITHUB_ACTIONS:''},{REVIEW_ID:'237'},{COMMIT_REF:base.COMMIT_REF},
    {DEPLOY_PRIME_URL:origin},{DEPLOY_PRIME_URL:'https://other.invalid'}]) {
    await assert.rejects(build({...other,...patch}),/unpinned/);
  }
  for (const value of ['short','1x00000000000000AA','sk_fixture_no_value','sb_secret_fixture_only',
    pub.CHAMPION_PREVIEW_SUPABASE_PUBLISHABLE_KEY,'eyJ_fixture_only','xxxxxx-xxxxxx-xxxxxx-xxxxxx'])
    await assert.rejects(build({...ready,NMI_GIVING_PUBLIC_SITE_KEY:value}),/Invalid or shared/);
  for (const key of ['OUTREACH_PUBLIC_SITE_KEY','GUEST_FLOW_PUBLIC_SITE_KEY','FORMS_PUBLIC_SITE_KEY'])
    await assert.rejects(build({...ready,[key]:site.NMI_GIVING_PUBLIC_SITE_KEY}),/Invalid or shared/);
  for (const value of ['sb_secret_fixture','malformed','sb_publishable_a;'])
    await assert.rejects(build({...ready,CHAMPION_PREVIEW_SUPABASE_PUBLISHABLE_KEY:value}),/Invalid or shared/);
  for (const file of ['nmi-giving.html','assets/js/nmi-component.js']) {
    const path = join(root,file);
    await rm(path);
    await symlink(join(root,'assets/js/supabase-config.js'),path);
    await assert.rejects(build(ready),/symlink/);
    await rm(path);
    await copyFile(join(source,file),path);
  }

  for (const env of [base,{...base,...site},{...base,...pub},ready,base]) {
    const enabled = env === ready;
    const result = await build(env);
    assert.equal(result.backend,enabled?'acceptance':'held');
    assert.equal(result.output,output);
    const files = (await readdir(output,{recursive:true,withFileTypes:true}))
      .filter(entry=>entry.isFile()).map(entry=>join(entry.parentPath,entry.name).slice(output.length+1));
    const reports=['staff-giving-reports.html','giving-reports/index.html','giving-reports/reports.css',
      'giving-reports/reports.js','giving-reports/source.js','staff-giving-sign-in.html',
      'staff-test-routing.html','assets/js/four-processor.js','assets/css/four-processor.css',
      'assets/js/held-giving.js','assets/css/held-giving.css',
      'giving-care/index.html','giving-care/care.css','giving-care/care.js',
      'giving-care/1370202/index.html','giving-care/1370202/donor.js','giving-care/1376550/index.html',
      ...['online','sowgo','kids','youth'].map(route=>'giving-test/'+route+'/index.html')];
    assert.deepEqual(files.sort(),[...expected,...(enabled?['assets/css/donor.css',partnerLogo,...partnerPaths.map(pageFile),...reports]:[])].sort());
    if(enabled){
      assert.equal(await read(reports[0]),await read(reports[1]));
      assert.match(await read(reports[0]),/src="\/giving-reports\/source.js"/);
      for(const path of reports)assert.doesNotMatch(await read(path),/142b386e|960c7207|sb_secret_|service_role|GP_GIVING_1370202_|\b[0-9]{13}\b/i);
    }
    assert.equal(result.files,files.length);
    assert.equal(await read('assets/js/nmi-public-giving.js'),await readFile(new URL('./donor.js',import.meta.url),'utf8'));
    assert.deepEqual(JSON.parse(await read('preview-status.json')),{
      commit:base.COMMIT_REF, origin, project, merchant:'1376550', mode:'sandbox',
      publicConfiguration:enabled?'ready':'held'
    });
    assert.deepEqual(await config('supabase-config.js','CHAMPION_LIFE_SUPABASE'),
      enabled?{url:project,publishableKey:pub.CHAMPION_PREVIEW_SUPABASE_PUBLISHABLE_KEY}:null);
    assert.deepEqual(await config('nmi-giving-config.js','CHAMPION_NMI_GIVING'),
      {enabled,origin,project,...(enabled?{siteKey:site.NMI_GIVING_PUBLIC_SITE_KEY,funds}:{})});
    const headers = await read('_headers');
    assert.match(headers,/X-Robots-Tag: noindex, nofollow/);
    assert.match(headers,/Cache-Control: no-store/);
    assert.match(headers,/frame-ancestors 'none'/);
    assert(headers.includes("connect-src 'self' "+project+" "));
    assert.match(await read('robots.txt'),/Disallow: \//);
    for (const file of files) {
      const text = await read(file);
      assert(!text.includes(sentinel) && !text.includes('wrong.invalid'),file);
      if (!enabled) assert(!text.includes(site.NMI_GIVING_PUBLIC_SITE_KEY) &&
        !text.includes(pub.CHAMPION_PREVIEW_SUPABASE_PUBLISHABLE_KEY),file);
      if (file.endsWith('.html')) {
        for (const [,url] of text.matchAll(/(?:src|href)="\/?(assets\/[^"]+)"/g))
          assert(files.includes(url),file+' references an absent file '+url);
      }
    }
    if (!enabled) {
      assert.equal(await read('index.html'),await read('nmi-giving.html'));
      assert.doesNotMatch(await read('nmi-giving.html'),/<(?:script|a |form|iframe|input)/i);
    } else {
      for (const path of partnerPaths) {
        const html = await read(pageFile(path));
        assert.doesNotMatch(html,/givehub|https?:|<script|<iframe|<form|<input/i);
        for (const [,link] of html.matchAll(/href="([^"]+)"/g)) {
          const url = new URL(link.replaceAll('&amp;','&'),origin+path);
          assert.equal(url.origin,origin);
          assert(files.includes(pageFile(url.pathname)),'Missing local destination '+url.pathname);
        }
      }
      assert.match(await read('nmi-giving.html'),/assets\/css\/donor.css/);
      assert.match(await read('nmi-giving.html'),/SANDBOX · TEST 1376550/);
      assert.equal(await read('assets/css/donor.css'),await readFile(new URL('./donor.css',import.meta.url),'utf8'));
    }
    if (env===base || enabled) await offlineBrowser(enabled,new Set(files),headers);
  }
  console.log('PASS PR 237 isolated build, pin and input guards, exact files, held → ready → held, offline Chromium partner, donor and origin checks. Zero external requests.');
} finally {
  await rm(root,{recursive:true,force:true});
}

async function offlineBrowser(enabled,files,headers) {
  // Intercept every request, including documents. The browser has no online transport.
  const browser = await chromium.launch({
    executablePath: process.env.TEST_CHROMIUM_BIN || (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined),
    args:['--disable-background-networking','--host-resolver-rules=MAP * ~NOTFOUND']
  });
  try {
    const context = await browser.newContext({serviceWorkers:'block',offline:true});
    const csp = headers.match(/Content-Security-Policy: (.*)/)[1];
    const alternate = 'https://unapproved.invalid';
    const errors = [], actions = [];
    let formHeld = false;
    const types = {'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png'};
    await context.route('**/*',async route=>{
      const request=route.request(), url=new URL(request.url());
      const js=body=>route.fulfill({contentType:'text/javascript',body});
      if ([origin,alternate].includes(url.origin) && request.method()==='GET') {
        const file=pageFile(url.pathname);
        if (files.has(file)) return route.fulfill({path:join(output,file),contentType:types[extname(file)],
          headers:{'Content-Security-Policy':csp}});
      }
      if (url.href==='https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2') return js(new URL(request.frame().url()).pathname.startsWith('/staff-giving-') ? financeSdkFixture : '');
      if (url.href===project+'/functions/v1/gp-test-four-routes' && enabled && request.method()==='GET'){
        const routes={1211:'Online',1212:'Online',1217:'Online',1214:'Kids',1215:'Youth',21132:'SowGo',21131:'SowGo',4144:'SowGo'};
        const plans=[['1211','21132','1214','1215'],Object.keys(routes)].map(codes=>({
          order:crypto.randomUUID(),legs:codes.map(code=>({code,destination:routes[code],currency:'USD',amount_minor:'100'}))
        }));
        return route.fulfill({headers:{'access-control-allow-origin':origin},json:{
          simulated:true,payable:false,submissions:0,tokenizations:0,stage:'keys_required',plans
        }});
      }
      if (url.href===project+'/functions/v1/nmi-giving' && enabled && request.method()==='POST') {
        actions.push(request.postDataJSON());
        if(request.headers().apikey !== pub.CHAMPION_PREVIEW_SUPABASE_PUBLISHABLE_KEY) errors.push('apikey mismatch');
        if (formHeld) return route.fulfill({status:503,headers:{'access-control-allow-origin':origin},json:{status:'held'}});
        return route.fulfill({headers:{'access-control-allow-origin':origin},json:{
          available:true, sandbox:true, label:'Synthetic giving', form_id:form, currency:'USD',
          currencies:['USD','CAD'], monthly_allowed:true, recurring_allowed:false,
          line_frequencies:['once','weekly','biweekly','monthly'],
          funds:funds.map(({id,label})=>({id,label,purpose:'charitable_contribution'})), confirmation_ready:true
        }});
      }
      if (!formHeld && url.href==='https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit')
        return js("window.turnstile={render(el,opts){if(opts.action!=='nmi_giving'||opts.sitekey!=='fixture_widget_public_only')throw Error('Wrong challenge binding');opts.callback('synthetic');return 1}}");
      errors.push(url.origin+url.pathname);
      return route.abort();
    });
    const page=await context.newPage();
    page.on('pageerror',error=>errors.push(error.message));
    page.setDefaultTimeout(5000);
    await page.goto(origin+'/');
    if (enabled) {
      assert.equal(await page.getByRole('navigation',{name:'Partner pages'}).getByRole('link').count(),2);
      await page.getByRole('link',{name:'Manage recurring gifts · TEST 1370202'}).click();
      assert.equal(page.url(),origin+'/giving-care/');
      assert.ok(await page.getByRole('button',{name:'Sign in'}).isEnabled());
      assert.equal(await page.locator('.test').innerText(),'TEST · 1370202');
      assert.equal(await page.locator('iframe,article').count(),0);
      await page.goto(origin+'/giving-care/#staff');
      await page.waitForURL(origin+'/giving-care/1376550/#staff');
      await page.getByRole('heading',{name:'Staff sign-in'}).waitFor();
      assert.match(await page.locator('#feedback').innerText(),/Sign-in and card changes are on hold/);
      await page.goto(origin+'/giving-care/1376550/');
      await page.getByRole('heading',{name:'Donor sign-in'}).waitFor();
      assert.equal(await page.locator('input:visible,iframe,button:visible').count(),0);
      await page.getByRole('link',{name:'Manage gifts on TEST 1370202'}).click();
      assert.equal(page.url(),origin+'/giving-care/1370202/');
      assert.ok(await page.getByRole('button',{name:'Sign in'}).isEnabled());
      await page.goto(alternate+'/giving-care/1370202/');
      assert.ok(await page.getByRole('button',{name:'Sign in'}).isDisabled());
      await page.goto(origin+'/');
      await page.getByRole('link',{name:'Check test availability'}).click();
      assert.equal(page.url(),origin+checkout);
      assert.equal(await page.locator('#donor-fund').inputValue(),general);
      assert.deepEqual(await page.locator('#donor-fund option').allTextContents(),['General Offering','Tithe','Outreach','Guest Minister','Champion Kids','Champion Youth']);
      assert.equal(await page.locator('#donor-frequency :checked').inputValue(),'monthly');
      await page.locator('#donor-frequency [value=once]').check();
      await page.getByRole('button',{name:'Add another designation'}).click();
      assert.equal(await page.getByRole('combobox',{name:'Designation',exact:true}).count(),2);
      assert(await page.getByRole('button',{name:'Continue to secure payment'}).isEnabled());
      await page.goto(alternate+checkout);
      await page.getByText(/Secure sandbox giving is unavailable/).waitFor();
      assert.deepEqual(actions,[{action:'form',organization_id:organization,form_id:form}]);
      const held = await checkHeldForms(page,process.env.GP_HELD_FORM_EVIDENCE);
      assert.equal(held.views.length,8);
      assert.equal(held.mixed.length,2);
      assert.deepEqual(actions,[{action:'form',organization_id:organization,form_id:form}]);
      await page.setViewportSize({width:1280,height:900});
      await verifyPartnerPages(page,actions);
      // The partner pages can be reviewed while checkout is held, without opening payment fields.
      actions.length=0;
      formHeld=true;
      await page.goto(origin+'/outreach-partner.html');
      await page.getByRole('link',{name:'Give monthly'}).click();
      await page.getByText(/Secure sandbox giving is unavailable/).waitFor();
      assert.equal(await page.locator('form,button,input,iframe').count(),0);
      assert.deepEqual(actions,[{action:'form',organization_id:organization,form_id:form}]);
      await page.goto(origin+'/staff-giving-reports.html');
      await page.getByText(/Sign in through the TEST staff workspace/).waitFor();
      assert.equal(await page.locator('#report').isVisible(),false);
      await page.goto(origin+'/');
      await page.getByRole('link',{name:'Four-processor rehearsal'}).click();
      await page.getByText(/Waiting for the merchant keys/).waitFor();
      assert.equal(await page.locator('li').count(),4);
      assert.equal(await page.locator('input,form,iframe').count(),0);
      await page.getByRole('button',{name:'All eight funds'}).click();
      assert.equal(await page.locator('li').count(),8);
      for(const {label,code} of funds.filter(r=>r.code))
        assert.equal(await page.locator('li').filter({hasText:label+'Fund '+code}).count(),1);
      await page.goto(origin+'/staff-giving-reports.html');
      await page.getByText(/Sign in through the TEST staff workspace/).waitFor();
      await verifyFinance(page,alternate);
      assert.deepEqual(actions,[{action:'form',organization_id:organization,form_id:form}]);
    } else {
      await page.goto(origin+checkout);
      await page.getByRole('heading',{name:'Test checkout on hold'}).waitFor();
      assert.equal(await page.locator('form,button,input,iframe,script,a').count(),0);
      assert.deepEqual(actions,[]);
    }
    assert.deepEqual(errors,[]);
  } finally { await browser.close(); }
}

async function verifyPartnerPages(page,actions) {
  await page.setViewportSize({width:360,height:800});
  for (const path of partnerPaths) {
    const isChurch = path==='/give.html';
    for (const [index,frequency] of ['monthly','once'].entries()) {
      const fund = isChurch ? general : outreach[frequency];
      actions.length=0;
      await page.goto(origin+path);
      assert.equal(await page.locator('h1').innerText(),isChurch?'Give to Champion Life':'Partner with SowGo');
      assert(await page.getByText('TEST ONLY',{exact:true}).isVisible());
      assert(await page.locator('header img').evaluate(img=>img.naturalWidth>0));
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      const text=await page.locator('body').innerText();
      assert.doesNotMatch(text,/\$|\d|suggested|tier|DBA SowGo/i);
      const links=page.getByRole('navigation',{name:'Giving frequency'}).getByRole('link');
      assert.deepEqual(await links.allInnerTexts().then(labels=>labels.map(label=>label.replace(/\s*→$/,'').trim())),
        ['Give monthly','Make a one-time gift']);
      const link=links.nth(index);
      const description=await link.getAttribute('aria-describedby');
      assert.equal(description,'details');
      const details=page.locator('#'+description);
      assert(await details.isVisible());
      assert.match(await details.innerText(),/tax-deductible to the extent allowed by law\. Test gifts have no tax value\./);
      assert.match(await details.innerText(),/Preview hosted by Living Faith Christian Center INC DBA Champion Life\./);
      assert.deepEqual(actions,[]);
      await link.click();
      assert.equal(page.url(),origin+checkout+'&frequency='+frequency+'&fund='+fund);
      assert.equal(await page.locator('#donor-frequency :checked').inputValue(),frequency);
      if (isChurch) {
        assert.equal(await page.locator('#donor-fund').inputValue(),fund);
        assert.equal(await page.locator('#donor-fund option:checked').textContent(),'General Offering');
      } else {
        assert.equal(await page.locator('#donor-fund').inputValue(),'outreach');
        assert.equal(await page.locator('#donor-outreach :checked').inputValue(),fund);
        assert.equal(await page.locator('#donor-outreach :checked + span').textContent(),frequency==='monthly'?'Monthly Partner':'One-Time');
        assert.equal(await page.locator('.summary li div').evaluate(el=>el.firstChild.textContent),
          frequency==='monthly' ? 'SowGo Outreach Monthly Partner' : 'SowGo Outreach One Time');
      }
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      assert.deepEqual(actions,[{action:'form',organization_id:organization,form_id:form}]);
    }
  }
}

// The SDK seam is local. Simulate a session across full page navigations,
// including loss of authorization while the staff user is still signed in.
function financeFixture(project,key){
  window.supabase = {createClient(url,pub,{auth}){
    if(url!==project || pub!==key || auth.storage!==sessionStorage || auth.detectSessionInUrl!==false ||
      auth.storageKey!=='gp-237-finance') throw Error('Unpinned finance client');
    const session=()=>sessionStorage.getItem(auth.storageKey)?{user:{id:'local-analyst'}}:null;
    return {
      auth:{
        async getSession(){return {data:{session:session()}}},
        async signInWithPassword({email,password}){
          if(email!=='staff@example.invalid'||password!=='local-fixture-only')return {error:{message:'private error'}};
          sessionStorage.setItem(auth.storageKey,'user');
          return {data:{session:session()}};
        },
        async signOut({scope}){
          if(scope!=='local')throw Error('Wrong scope');
          sessionStorage.setItem('logout','called');
          if(sessionStorage.failLogout)return {error:{}};
          sessionStorage.removeItem(auth.storageKey);
          return {};
        }
      },
      async rpc(name){
        if(name!=='gp_test_giving_report'||!session())throw Error('Unexpected RPC');
        if(sessionStorage.denied)return {error:{message:'private grant error'}};
        return {data:{merchant:'1376550',sandbox:true,timezone:'UTC',as_of:'2026-12-22T18:00:00Z',
          entries:[],recurring:[],queue:[],can_export:false,
          funds:['1211','1212','21132','21131','1217','1214','1215','4144'].map(code=>({name:'Fund '+code,code,mapped:false}))}};
      }
    };
  }};
};
async function verifyFinance(page,alternate) {
  const login='/staff-giving-sign-in.html', report='/staff-giving-reports.html';
  const email=page.getByLabel('TEST staff email'), password=page.getByLabel('Password');
  const submit=page.getByRole('button',{name:'Sign in to reports'});
  const logout=page.getByRole('button',{name:'Sign out'});
  await page.getByRole('link',{name:'Staff sign-in'}).click();
  assert.equal(page.url(),origin+login);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  assert.equal(await page.locator('input[name]').count(),0);
  await email.fill('staff@example.invalid');
  await password.fill('wrong');
  await submit.click();
  await page.getByText(/Sign-in failed/).waitFor();
  assert.equal(await password.inputValue(),'');
  assert.doesNotMatch(await page.locator('body').innerText(),/private error/);
  await password.fill('local-fixture-only');
  await submit.click();
  await page.locator('#report:visible').waitFor();
  assert.equal(page.url(),origin+report);
  assert.equal(await page.locator('#usd').innerText(),'$0.00');
  assert.equal(await page.locator('#export').isVisible(),false);
  assert.equal(await page.evaluate(()=>localStorage.length),0);
  // A configuration change cannot redirect report traffic to another project.
  const blocked=await page.evaluate(async expected=>{
    window.CHAMPION_LIFE_SUPABASE.url='https://other.invalid';
    try { await window.readGivingReport(); return false; }
    catch { return true; }
    finally { window.CHAMPION_LIFE_SUPABASE.url=expected; }
  },project);
  assert.equal(blocked,true);
  await page.evaluate(()=>{sessionStorage.denied='yes'});
  await page.getByRole('button',{name:'Refresh'}).click();
  await page.getByText(/Check your finance permissions/).waitFor();
  assert.equal(await page.locator('#report').isVisible(),false);
  assert.equal(await page.locator('#grid').innerText(),'');
  await logout.click();
  await submit.waitFor();
  assert.equal(await page.evaluate(()=>sessionStorage.logout),'called');
  await page.goto(origin+report);
  await page.getByRole('link',{name:'Staff sign-in'}).waitFor();
  assert.equal(await page.locator('#report').isVisible(),false);
  await page.goto(alternate+login);
  assert(await submit.isDisabled());
  assert(await password.isDisabled());
  await page.goto(origin+login+'?next=https://other.invalid/');
  await email.fill('staff@example.invalid');
  await password.fill('local-fixture-only');
  await submit.click();
  await logout.waitFor();
  assert.equal(page.url(),origin+report);
  await page.evaluate(()=>{sessionStorage.failLogout='1'});
  await logout.click();
  await page.getByText(/Server sign-out could not be confirmed/).waitFor();
  assert.equal(await page.evaluate(()=>sessionStorage.getItem('gp-237-finance')),null);
  console.log('PASS standalone TEST sign-in, wrong password, signed-in report, permission denial, logout, wrong origin and fixed destination. Offline SDK fixture.');
}
