// Disposable build and offline Chromium. Never read account configuration or call a host.
import assert from 'node:assert/strict';
import {copyFile, mkdir, mkdtemp, readFile, readdir, rm, symlink, writeFile} from 'node:fs/promises';
import {existsSync} from 'node:fs';
import {createRequire} from 'node:module';
import {tmpdir} from 'node:os';
import {dirname, extname, join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {buildSite} from '../site-build/build.mjs';
import {buildGivingPreview, resolvePreview} from './preview.mjs';

const {chromium} = createRequire(new URL('../backend-tests/package.json', import.meta.url))('playwright');
const source = fileURLToPath(new URL('../../', import.meta.url));
const origin = 'https://deploy-preview-237--championlifechurch.netlify.app';
const project = 'https://rypmibgtfdynbxcrdtvc.supabase.co';
const organization = '7fd20a07-1839-40fb-a852-3a99dd2cbb10';
const form = '7fd20a07-1839-40fb-a852-3a99dd2cbb11';
const checkout = '/nmi-giving.html?organization=' + organization + '&form=' + form;
const sentinel = 'SERVER_ONLY_FIXTURE_NO_VALUE';
const base = {
  CONTEXT:'deploy-preview', NETLIFY:'true', DEPLOY_PRIME_URL:origin, REVIEW_ID:'237',
  HEAD:'codex/gp-giving-hosted-prep-20261216', COMMIT_REF:'a'.repeat(40),
  NMI_GIVING_TURNSTILE_SECRET:sentinel, NMI_GIVING_NETWORK_PEPPER:sentinel,
  SUPABASE_SERVICE_ROLE_KEY:sentinel, CHAMPION_PREVIEW_SUPABASE_URL:'https://wrong.invalid',
};
const site = {NMI_GIVING_PUBLIC_SITE_KEY:'fixture_widget_public_only'};
const pub = {CHAMPION_PREVIEW_SUPABASE_PUBLISHABLE_KEY:'sb_publishable_fixture_unused'};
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
    ...['champion-life-auth','outreach-staff-common','giving-utils','nmi-component','nmi-public-giving',
        'nmi-giving-client','nmi-staff-execution','payment-operations','payments','payment-operations-summary',
        'staff-workspace'].map(x=>'assets/js/'+x+'.js'),
    'assets/images/logo-gold.png'
  ];
  for (const file of [...assets,'tools/site-build/public-files.json']) {
    await mkdir(dirname(join(root,file)),{recursive:true});
    await copyFile(join(source,file),join(root,file));
  }
  await writeFile(join(root,'assets/js/supabase-config.js'),sentinel);
  const expected = [...assets,'_headers','index.html','robots.txt','preview-status.json',
    'assets/js/nmi-giving-config.js','assets/js/supabase-config.js'];
  for (const patch of [
    {CONTEXT:'production'},{CONTEXT:'branch-deploy'},{NETLIFY:'false'},{REVIEW_ID:'238'},
    {DEPLOY_PRIME_URL:origin+'/'},{DEPLOY_PRIME_URL:'https://other.invalid'},
    {HEAD:'main',BRANCH:base.HEAD},{COMMIT_REF:''},{COMMIT_REF:'x'.repeat(40)}
  ]) assert.throws(()=>resolvePreview({...ready,...patch}),/unpinned/);
  assert.equal(resolvePreview({...ready,HEAD:'',BRANCH:base.HEAD}).enabled,true);
  await assert.rejects(buildGivingPreview({root,env:ready,output:join(root,'other')}), /output/);
  await assert.rejects(build({...ready,REVIEW_ID:'238'}), /unpinned/);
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
    assert.deepEqual(files.sort(),[...expected,...(enabled?['_redirects']:[])].sort());
    assert.equal(result.files,files.length);
    assert.deepEqual(JSON.parse(await read('preview-status.json')),{
      commit:base.COMMIT_REF, origin, project, merchant:'1376550', mode:'sandbox',
      publicConfiguration:enabled?'ready':'held'
    });
    assert.deepEqual(await config('supabase-config.js','CHAMPION_LIFE_SUPABASE'),
      enabled?{url:project,publishableKey:pub.CHAMPION_PREVIEW_SUPABASE_PUBLISHABLE_KEY}:null);
    assert.deepEqual(await config('nmi-giving-config.js','CHAMPION_NMI_GIVING'),
      {enabled,origin,project,...(enabled?{siteKey:site.NMI_GIVING_PUBLIC_SITE_KEY}:{})});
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
        for (const [,url] of text.matchAll(/(?:src|href)="(assets\/[^"]+)"/g))
          assert(files.includes(url),file+' references an absent file '+url);
      }
    }
    if (!enabled) {
      assert.equal(await read('index.html'),await read('nmi-giving.html'));
      assert.doesNotMatch(await read('nmi-giving.html'),/<(?:script|a |form|iframe|input)/i);
    } else {
      assert.equal(await read('_redirects'),'/give.html / 302\n/outreach-giving.html / 302\n');
      assert.equal(await read('nmi-giving.html'),await readFile(join(source,'nmi-giving.html'),'utf8'));
    }
    if (env===base || enabled) await offlineBrowser(enabled,new Set(files),headers);
  }
  console.log('PASS PR 237 isolated build, pin and input guards, exact files, held → ready → held, offline Chromium donor and origin checks. Zero external requests.');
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
    const types = {'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png'};
    await context.route('**/*',async route=>{
      const request=route.request(), url=new URL(request.url());
      const js=body=>route.fulfill({contentType:'text/javascript',body});
      if ([origin,alternate].includes(url.origin) && request.method()==='GET') {
        const file=url.pathname.slice(1)||'index.html';
        if (files.has(file)) return route.fulfill({path:join(output,file),contentType:types[extname(file)],
          headers:{'Content-Security-Policy':csp}});
      }
      if (url.href==='https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2') return js('');
      if (url.href===project+'/functions/v1/nmi-giving' && enabled && request.method()==='POST') {
        actions.push(request.postDataJSON());
        if(request.headers().apikey !== pub.CHAMPION_PREVIEW_SUPABASE_PUBLISHABLE_KEY) errors.push('apikey mismatch');
        return route.fulfill({headers:{'access-control-allow-origin':origin},json:{
          available:true, label:'Synthetic giving', recurring_allowed:false,
          funds:[{id:'fixture-one',label:'Online'},{id:'fixture-two',label:'Youth'}]
        }});
      }
      if (url.href==='https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit')
        return js("window.turnstile={render(el,opts){if(opts.action!=='nmi_giving'||opts.sitekey!=='fixture_widget_public_only')throw Error('Wrong challenge binding');opts.callback('synthetic');return 1}}");
      errors.push(url.origin+url.pathname);
      return route.abort();
    });
    const page=await context.newPage();
    page.on('pageerror',error=>errors.push(error.message));
    page.setDefaultTimeout(5000);
    await page.goto(origin+'/');
    if (enabled) {
      await page.getByRole('link',{name:'Check test availability'}).click();
      assert.equal(page.url(),origin+checkout);
      await page.getByRole('button',{name:'Add another designation'}).click();
      assert.equal(await page.getByLabel('Designation',{exact:true}).count(),2);
      assert(await page.getByRole('button',{name:'Continue to secure payment'}).isEnabled());
      await page.goto(alternate+checkout);
      await page.getByText(/Secure sandbox giving is unavailable/).waitFor();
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
