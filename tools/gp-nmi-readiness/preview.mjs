// Only the dedicated PR builds this package. Never import a production browser config.
import {readFile, writeFile, mkdir, copyFile, rm, realpath} from 'node:fs/promises';
import {join, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {heldPages} from './four-processor/held-pages.mjs';
import {partnerPages} from './partner-pages.mjs';
const target = JSON.parse(await readFile(new URL('./target.json',import.meta.url)));
const project = 'https://rypmibgtfdynbxcrdtvc.supabase.co';
const origin = 'https://deploy-preview-237--championlifechurch.netlify.app';
const donor = '/nmi-giving.html?organization=' + target.organization + '&form=' + target.form;
const staff = [
  'staff-nmi-execution.html','staff-payment-operations.html','staff-payment-refund.html',
  'staff-payment-work.html','staff-payment-issues.html','staff-payment-session.html',
  'staff-payment-transactions.html','staff-payment-transaction-detail.html',
  'staff-payment-reconciliation.html','staff-payment-recurring.html','staff-payment-method-management.html',
];
const assets = [
  'assets/css/giving.css','assets/css/payments.css','assets/css/outreach-campaigns.css',
  'assets/css/staff-workspace.css','assets/css/payment-operations.css','assets/images/logo-gold.png',
  'assets/js/champion-life-auth.js','assets/js/outreach-staff-common.js','assets/js/giving-utils.js',
  'assets/js/nmi-component.js','assets/js/nmi-giving-client.js',
  'assets/js/nmi-staff-execution.js','assets/js/payment-operations.js','assets/js/payments.js',
  'assets/js/payment-operations-summary.js','assets/js/staff-workspace.js',
  ...staff
];
export function resolvePreview(env) {
  if (env.CONTEXT !== 'deploy-preview' || env.NETLIFY !== 'true' ||
      (env.HEAD || env.BRANCH) !== target.branch || env.DEPLOY_PRIME_URL !== origin ||
      (env.REVIEW_ID && env.REVIEW_ID !== '237') || target.origin !== origin ||
      project !== 'https://' + target.projectRef + '.supabase.co' || target.mode !== 'sandbox' ||
      target.merchant !== '1376550' || !/^[a-f0-9]{40}$/.test(env.COMMIT_REF || '')) {
    throw Error('Refusing unpinned GP Giving preview.');
  }
  // Only these two public inputs may be supplied by the owner. Do not inherit a shared backend.
  const siteKey = env.NMI_GIVING_PUBLIC_SITE_KEY;
  const publishableKey = env.CHAMPION_PREVIEW_SUPABASE_PUBLISHABLE_KEY;
  if (!siteKey || !publishableKey) return {enabled:false,project,origin};
  if (!/^sb_publishable_[a-zA-Z0-9_-]+$/.test(publishableKey) ||
      !/^[a-zA-Z0-9_-]{12,80}$/.test(siteKey) || /^(?:[123]x0+|sb_|eyJ|sk_|0x4AAAAA.*-secret)/i.test(siteKey) ||
      siteKey===publishableKey || /^[A-Za-z0-9]{6}(-[A-Za-z0-9]{6}){3}$/.test(siteKey) ||
      [env.GUEST_FLOW_PUBLIC_SITE_KEY,env.FORMS_PUBLIC_SITE_KEY,env.OUTREACH_PUBLIC_SITE_KEY].includes(siteKey))
    throw Error('Invalid or shared GP Giving public configuration.');
  return {enabled:true,project,origin,siteKey,publishableKey,
    funds:target.funds.map(({id,label,code})=>({id,label,code}))};
}
function landing(enabled, sha) {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>GP Giving · NMI test preview</title><style>
body{margin:0;background:#f4f6f2;color:#183d36;font:17px/1.55 system-ui,sans-serif}main{margin:12vh auto;padding:2rem;max-width:34rem}
small{font-weight:700;letter-spacing:.08em}h1{font-size:clamp(2rem,6vw,3rem);letter-spacing:-.04em;line-height:1.1}
a{display:inline-block;background:#185f50;color:white;text-decoration:none;padding:.8rem 1.3rem;border-radius:.45rem}
nav{display:flex;flex-wrap:wrap;gap:1rem;margin-top:1.5rem}nav a{background:none;color:inherit;padding:0;text-decoration:underline}
footer{margin-top:2rem;border-top:1px solid #bbcec8;padding-top:1rem;font-size:.85rem}</style></head>
<body><main><small>GLOBAL PROPEL &nbsp; / &nbsp; GIVING</small><h1>${enabled?'NMI test checkout':'Test checkout on hold'}</h1>
<p>Champion Life Giving TEST · Gateway 1376550</p>
${enabled?'<p>For supervised testing only. Use synthetic donor details and approved NMI test cards.</p><a href="'+donor.replace('&','&amp;')+'">Check test availability</a>':'<p>Owner setup is pending. Payment entry is disabled. No donation can be made on this page.</p>'}
${enabled?'<nav aria-label="Partner pages"><a href="/give.html">Champion Life giving</a><a href="/outreach-partner.html">SowGo Outreach giving</a></nav>':''}
<footer>Acceptance preview 237 &nbsp;·&nbsp; Build ${sha.slice(0,12)}
${enabled?'<p><a href="/staff-giving-reports.html">Staff giving reports</a> <a href="/staff-giving-sign-in.html">Staff sign-in</a> <a href="/staff-test-routing.html">Four-processor rehearsal</a></p><p><a href="/giving-test/online/">Preview the four giving forms</a> <a href="/giving-care/">Manage recurring gifts · TEST 1370202</a> <a href="/giving-care/1376550/">Legacy donor preview · 1376550</a> <a href="/giving-care/#staff">Recurring gift follow-up</a></p>':''}</footer></main></body></html>`;
}
export async function buildGivingPreview({root,env,output}) {
  const {publishableKey,...config}=resolvePreview(env);
  if (resolve(output)!==resolve(root,'dist')) throw Error('Unexpected preview output.');
  const content=landing(config.enabled,env.COMMIT_REF);
  const donorScript=fileURLToPath(new URL('./donor.js',import.meta.url));
  if(await realpath(donorScript)!==donorScript)throw Error('Unexpected preview symlink.');
  const files={
    'index.html':content, 'nmi-giving.html':content, 'robots.txt':'User-agent: *\nDisallow: /\n',
    'preview-status.json':JSON.stringify({commit:env.COMMIT_REF,origin,project,merchant:target.merchant,
      mode:'sandbox',publicConfiguration:config.enabled?'ready':'held'})+'\n',
    '_headers':`/*
  X-Robots-Tag: noindex, nofollow
  Cache-Control: no-store
  Referrer-Policy: no-referrer
  Content-Security-Policy: default-src 'self'; script-src 'self' https://cdn.jsdelivr.net https://secure.networkmerchants.com https://challenges.cloudflare.com; frame-src https://secure.nmi.com https://challenges.cloudflare.com; connect-src 'self' ${project} https://secure.nmi.com https://secure.networkmerchants.com https://challenges.cloudflare.com; style-src 'self' 'unsafe-inline'; img-src 'self' data:; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'
`,
    'assets/js/supabase-config.js':'window.CHAMPION_LIFE_SUPABASE = '+JSON.stringify(config.enabled?{url:project,publishableKey}:null)+';\n',
    'assets/js/nmi-giving-config.js':'window.CHAMPION_NMI_GIVING = '+JSON.stringify(config)+';\n',
    'assets/js/nmi-public-giving.js':await readFile(donorScript,'utf8')
  };
  if (config.enabled) {
    const page=join(root,'nmi-giving.html');
    if(await realpath(page)!==resolve(page))throw Error('Unexpected preview symlink.');
    const stylesheet=fileURLToPath(new URL('./donor.css',import.meta.url));
    if(await realpath(stylesheet)!==stylesheet)throw Error('Unexpected preview symlink.');
    files['assets/css/donor.css']=await readFile(stylesheet,'utf8');
    const shell=await readFile(page,'utf8');
    const styles='<link rel="stylesheet" href="assets/css/giving.css"><link rel="stylesheet" href="assets/css/payments.css">';
    if(!shell.includes(styles) || !shell.includes('<body>'))throw Error('Unexpected TEST giving shell.');
    files['nmi-giving.html']=shell.replace(styles,'<link rel="stylesheet" href="/assets/css/donor.css">')
      .replace('<title>Giving · Champion Life</title>','<title>Giving · Champion Life TEST</title>')
      .replace('<body>',`<body>
<header class="brand"><div>
  <img src="/assets/images/logo-gold.png" alt="Champion Life Church" width="2049" height="400">
  <span>SANDBOX · TEST 1376550</span>
</div></header>`);
    // A read-only rehearsal separate from donations and enrollment. Never
    // copy the private processor inventory or any NMI key into this preview.
    const titles=config.funds.filter(f=>f.code).map(f=>[f.code,f.label]);
    if(titles.length!==8)throw Error('Unexpected TEST routing plan.');
    for(const [type,dest] of [['html','staff-test-routing.html'],['css','assets/css/four-processor.css'],
      ['js','assets/js/four-processor.js']]){
      const path=fileURLToPath(new URL('./four-processor/preview.'+type,import.meta.url));
      if(await realpath(path)!==path)throw Error('Unexpected rehearsal symlink.');
      const source=await readFile(path,'utf8');
      files[dest]=type==='js'?source.replace('/* APPROVED_TITLES */',JSON.stringify(titles)):source;
    }
    Object.assign(files,await heldPages(titles));
    // Generate sandbox pages, never copy the production pages or embed their payment links.
    Object.assign(files,partnerPages(donor,target.funds));
    // The care service, worker, SQL and TEST transports stay outside the public build.
    for(const name of ['care.html','care.css','care.js']){
      const src=fileURLToPath(new URL('./care/'+name,import.meta.url));
      if(await realpath(src)!==src)throw Error('Unexpected care symlink.');
      const ui=await readFile(src,'utf8');
      files['giving-care/'+(name==='care.html'?'1376550/index.html':name)]=name==='care.html'
        ? ui.replace('<body>', '<body data-held="true">')
          .replace('./care.css','/giving-care/care.css').replace('./care.js','/giving-care/care.js')
          .replace('<section id="login">','<section id="login"><p><a href="/giving-care/1370202/">Manage gifts on TEST 1370202</a></p>') : ui;
    }
    // This page uses only the acceptance project's authenticated 1370202 donor service.
    // The separate legacy card handler and staff screen remain held on 1376550.
    for(const [name,outputName] of [['donor-1370202.html','index.html'],['donor-1370202.js','donor.js']]){
      const src=fileURLToPath(new URL('./care/'+name,import.meta.url));
      if(await realpath(src)!==src)throw Error('Unexpected donor care symlink.');
      files['giving-care/1370202/'+outputName]=await readFile(src,'utf8');
    }
    files['giving-care/index.html']=files['giving-care/1370202/index.html'];
    // Publish only the staff UI. All data is fetched with a signed-in staff session.
    const reportDir=fileURLToPath(new URL('./reports',import.meta.url));
    for(const file of ['index.html','reports.js','reports.css','source.js','sign-in.html']){
      const src=join(reportDir,file);
      if(await realpath(src)!==src)throw Error('Unexpected report symlink.');
      files[file==='sign-in.html'?'staff-giving-sign-in.html':'giving-reports/'+file]=await readFile(src,'utf8');
    }
    const scripts=['https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2','/assets/js/supabase-config.js',
      '/giving-reports/source.js'].map(src=>'<script src="'+src+'"></script>').join('\n');
    files['staff-giving-sign-in.html']=files['staff-giving-sign-in.html'].replace('<!-- REPORT_SOURCE -->',scripts);
    const pageHtml=files['giving-reports/index.html'];
    if(pageHtml.split('<!-- REPORT_SOURCE -->').length!==2)throw Error('Report source marker missing.');
    files['staff-giving-reports.html']=files['giving-reports/index.html']=pageHtml
      .replace('<!-- REPORT_SOURCE -->',scripts)
      .replace('href="reports.css"','href="/giving-reports/reports.css"')
      .replace('src="reports.js"','src="/giving-reports/reports.js"');
  }
  const staticFiles=config.enabled?[...assets,'assets/images/sowgo-logo-light.png']:assets;
  await rm(output,{recursive:true,force:true});
  for (const file of [...Object.keys(files),...staticFiles]) {
    const dest=join(output,file);
    await mkdir(join(dest,'..'),{recursive:true});
    if (Object.hasOwn(files,file)) {await writeFile(dest,files[file]); continue;}
    const source=join(root,file);
    if(await realpath(source)!==resolve(source))throw Error('Unexpected preview symlink.');
    if(file==='assets/js/staff-workspace.js'){
      await writeFile(dest,(await readFile(source,'utf8')).replace('/* GATE0_ROUTES */ []',JSON.stringify(staff)));
    } else await copyFile(source,dest);
  }
  return {files:Object.keys(files).length+staticFiles.length,context:env.CONTEXT,backend:config.enabled?'acceptance':'held',output};
}
