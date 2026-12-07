import { readFile, writeFile, mkdir, copyFile, rm, lstat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import vm from 'node:vm';
import { gpLoopbackOrigin, gpUuid } from '../../supabase/functions/_shared/giving/gp-giving-rehearsal.mjs';
import { GP_GIVING_SANDBOX, gpSandboxCandidateSha, gpSandboxPreviewOrigin } from '../../supabase/functions/_shared/giving/gp-giving-sandbox-config.mjs';

const repository = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
// Explicit reviewed Watch modules and public-domain Scripture; no general JSON/module publication.
const watchPublicAssets = new Set([
  "worship/bible.mjs",
  "worship/config.mjs",
  "worship/core.mjs",
  "worship/engagement.mjs",
  "worship/public-bridge.mjs",
  "worship/scripture/1CH.json",
  "worship/scripture/1CO.json",
  "worship/scripture/1JO.json",
  "worship/scripture/1KI.json",
  "worship/scripture/1PE.json",
  "worship/scripture/1SA.json",
  "worship/scripture/1TH.json",
  "worship/scripture/1TI.json",
  "worship/scripture/2CH.json",
  "worship/scripture/2CO.json",
  "worship/scripture/2JO.json",
  "worship/scripture/2KI.json",
  "worship/scripture/2PE.json",
  "worship/scripture/2SA.json",
  "worship/scripture/2TH.json",
  "worship/scripture/2TI.json",
  "worship/scripture/3JO.json",
  "worship/scripture/ACT.json",
  "worship/scripture/AMO.json",
  "worship/scripture/COL.json",
  "worship/scripture/DAN.json",
  "worship/scripture/DEU.json",
  "worship/scripture/ECC.json",
  "worship/scripture/EPH.json",
  "worship/scripture/EST.json",
  "worship/scripture/EXO.json",
  "worship/scripture/EZE.json",
  "worship/scripture/EZR.json",
  "worship/scripture/GAL.json",
  "worship/scripture/GEN.json",
  "worship/scripture/HAB.json",
  "worship/scripture/HAG.json",
  "worship/scripture/HEB.json",
  "worship/scripture/HOS.json",
  "worship/scripture/ISA.json",
  "worship/scripture/JAM.json",
  "worship/scripture/JDG.json",
  "worship/scripture/JER.json",
  "worship/scripture/JOB.json",
  "worship/scripture/JOE.json",
  "worship/scripture/JOH.json",
  "worship/scripture/JON.json",
  "worship/scripture/JOS.json",
  "worship/scripture/JUD.json",
  "worship/scripture/LAM.json",
  "worship/scripture/LEV.json",
  "worship/scripture/LUK.json",
  "worship/scripture/MAL.json",
  "worship/scripture/MAR.json",
  "worship/scripture/MAT.json",
  "worship/scripture/MIC.json",
  "worship/scripture/NAH.json",
  "worship/scripture/NEH.json",
  "worship/scripture/NUM.json",
  "worship/scripture/OBA.json",
  "worship/scripture/PHI.json",
  "worship/scripture/PHM.json",
  "worship/scripture/PRO.json",
  "worship/scripture/PROVENANCE.json",
  "worship/scripture/PSA.json",
  "worship/scripture/REV.json",
  "worship/scripture/ROM.json",
  "worship/scripture/RUT.json",
  "worship/scripture/SOL.json",
  "worship/scripture/TIT.json",
  "worship/scripture/ZEC.json",
  "worship/scripture/ZEP.json",
  "worship/scripture/index.json",
  "worship/watch.mjs"
]);

const configPath = 'assets/js/supabase-config.js';
const gpConfigPath = 'assets/js/gp-giving-config.js';
const quickGivingModules = new Set(['assets/js/gp-quick-giving.mjs', 'assets/js/vendor/uqr-0.1.2.mjs']);

function publicRehearsalKey(value) {
  if (/^sb_publishable_[a-zA-Z0-9_-]+$/.test(value)) return true;
  if (!/^[a-zA-Z0-9_-]+\.[a-zA-Z0-9_-]+\.[a-zA-Z0-9_-]+$/.test(value)) return false;
  try {
    return JSON.parse(Buffer.from(value.split('.')[1], 'base64url').toString()).role === 'anon';
  } catch {
    return false;
  }
}

const guestFlowConfigPath = 'assets/js/guest-flow-config.js';
const tenantPreviewContext = 'tenant-preview';
const tenantPreviewManifest = 'tenant-preview-files.json';

export async function readTenantPreviewAssets(root = repository) {
  const { tenantWatchAssets } = await import('./tenant-watch.mjs');
  const manifest = JSON.parse(await readFile(path.join(root, 'tools/site-build', tenantPreviewManifest), 'utf8'));
  if (!Array.isArray(manifest)) throw new Error('Invalid tenant preview file manifest.');
  return [...manifest, ...tenantWatchAssets, ...[...watchPublicAssets].filter(file => file.startsWith('worship/scripture/'))];
}

export function isTenantPreviewLoopbackUrl(value) {
  return typeof value === 'string' && /^http:\/\/127\.0\.0\.1:[1-9]\d{0,4}$/.test(value) &&
    Number(value.slice(value.lastIndexOf(':') + 1)) <= 65535;
}

export function isTenantPreviewBrowserKey(value) {
  if (typeof value !== 'string' || value.length > 4096) return false;
  if (/^sb_publishable_[A-Za-z0-9_-]+$/.test(value)) return true;
  if (!/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(value)) return false;
  try {
    const [header, payload] = value.split('.').map(part => Buffer.from(part, 'base64url').toString('utf8'));
    const { alg } = JSON.parse(header);
    const claims = JSON.parse(payload);
    return alg === 'HS256' && claims.role === 'anon' &&
      ['supabase', 'supabase-demo'].includes(claims.iss) && !Object.hasOwn(claims, 'ref');
  } catch {
    return false;
  }
}

function gpRehearsalRequested(env) {
  return env.CONTEXT === 'dev' && !env.NETLIFY && env.GP_GIVING_REHEARSAL_ENABLED === 'true';
}

export function gpRehearsalConfiguration(env, production) {
  if (!gpRehearsalRequested(env)) return null;
  const project = env.GP_GIVING_LOCAL_SUPABASE_URL || '';
  const publishableKey = env.GP_GIVING_LOCAL_PUBLISHABLE_KEY || '';
  const organizationId = env.GP_GIVING_ORGANIZATION_ID || '';
  if (!gpLoopbackOrigin(project) || !publicRehearsalKey(publishableKey) ||
      publishableKey === production.publishableKey || !gpUuid.test(organizationId)) {
    throw new Error('Invalid local GP Giving rehearsal configuration.');
  }
  return { project, publishableKey, organizationId };
}

export function gpSandboxPreviewConfiguration(env, production) {
  if (env.CONTEXT !== 'deploy-preview' || (env.HEAD || env.BRANCH) !== GP_GIVING_SANDBOX.branch ||
      env.GP_GIVING_SANDBOX_PREVIEW_ENABLED !== 'true') return null;
  const origin = env.DEPLOY_PRIME_URL || '';
  const candidateSha = env.COMMIT_REF || '';
  const publishableKey = env.GP_GIVING_SANDBOX_PUBLISHABLE_KEY || '';
  const tokenizationKey = env.GP_GIVING_SANDBOX_PUBLIC_TOKENIZATION_KEY || '';
  const merchantReference = env.GP_GIVING_SANDBOX_MERCHANT_REFERENCE || '';
  if (!gpSandboxPreviewOrigin(origin) || !gpSandboxCandidateSha(candidateSha) ||
      candidateSha !== env.GP_GIVING_SANDBOX_APPROVED_CANDIDATE_SHA ||
      !/^sb_publishable_[A-Za-z0-9_-]+$/.test(publishableKey) || publishableKey === production.publishableKey ||
      !/^[A-Za-z0-9]{6}(?:-[A-Za-z0-9]{6}){3}$/.test(tokenizationKey) ||
      !/^[A-Za-z0-9_-]{1,120}$/.test(merchantReference)) {
    throw new Error('Reviewed GP Giving sandbox preview configuration is incomplete.');
  }
  return { sandbox: true, project: GP_GIVING_SANDBOX.project, organizationId: GP_GIVING_SANDBOX.organizationId,
    origin, candidateSha, publishableKey, tokenizationKey, merchantReference };
}

function tenantPreviewConfiguration(env, production) {
  const url = env.TENANT_PREVIEW_SUPABASE_URL || '';
  const publishableKey = env.TENANT_PREVIEW_SUPABASE_PUBLISHABLE_KEY || '';
  if (!isTenantPreviewLoopbackUrl(url) || !isTenantPreviewBrowserKey(publishableKey) || publishableKey === production.publishableKey) {
    throw new Error('Tenant preview requires a loopback Supabase URL and a local publishable or anon key.');
  }
  return { url, publishableKey, tenantPreview: true };
}

function tenantPreviewLogin(source) {
  const replacements = [
    [/^<header class="site-header">[^\n]+<\/header>\n/gm, ''],
    [/^      <div class="auth-links">[^\n]+<\/div>\n/gm, ''],
    [/^<script src="assets\/js\/site\.js"><\/script>\n/gm, ''],
    [/<title>Discipleship Login \| Champion Life Church<\/title>/g, '<title>Staff Workspace Sign-In</title>'],
    [/<meta name="description" content="Sign in to Champion Life Discipleship to save course progress and continue across devices\.">/g,
      '<meta name="description" content="Sign in to your staff workspace.">'],
    [/<span class="eyebrow">Champion Life Discipleship<\/span>/g, '<span class="eyebrow">Staff Workspace</span>'],
    [/<h1>Pick up where you left off\.<\/h1>/g, '<h1>Sign in to your workspace</h1>'],
    [/<p>Sign in with your email so your Getting a Grip progress and answers can follow you across your phone, tablet and computer\.<\/p>/g,
      '<p>Use the email address associated with your staff access or invitation.</p>'],
    [/const fallback = '\/my-discipleship\.html';/g, "const fallback = '/staff-people.html';"],
    [/if \(url\.origin !== location\.origin \|\| !\/\^https\?:\$\/\.test\(url\.protocol\) \|\|/g,
      "if (url.origin !== location.origin || !/^https?:$/.test(url.protocol) ||\n          !['/staff-people.html', '/tenant-owner-invite.html'].includes(url.pathname) ||"],
    [/\(fragment\.has\('type'\) && !\['magiclink','email'\]\.includes\(fragment\.get\('type'\)\)\)/g,
      "(params.has('type') || (fragment.has('type') && (fragment.getAll('type').length!==1 || !['magiclink','email','signup'].includes(fragment.get('type')))))"],
    [/Check your email for your Champion Life sign-in code or secure sign-in link\./g,
      'Check your email for your sign-in code or secure sign-in link.']
  ];
  for (const [pattern, replacement] of replacements) {
    if ([...source.matchAll(pattern)].length !== 1) throw new Error('Review the changed canonical sign-in page before building the tenant preview.');
    source = source.replace(pattern, () => replacement);
  }
  return source;
}

export function previewConfiguration(env, production) {
  const url = env.CHAMPION_PREVIEW_SUPABASE_URL || '';
  const publishableKey = env.CHAMPION_PREVIEW_SUPABASE_PUBLISHABLE_KEY || '';
  // Only canonical project hosts: custom aliases could conceal a production backend.
  if (!/^https:\/\/[a-z0-9]{20}\.supabase\.co$/.test(url) ||
      url === production.url ||
      !/^sb_publishable_[A-Za-z0-9_-]+$/.test(publishableKey) ||
      publishableKey === production.publishableKey) return null;
  if(!['https://bkbmjisprwmkptywtmih.supabase.co','https://niyovbgoalulzkhbvebt.supabase.co'].includes(url))return null;
  return { url, publishableKey, outreachSiteKey:'1x00000000000000000000AA' };
}

export function previewScript(config) {
  const message = 'Acceptance preview: isolated Supabase configuration is missing or invalid. Sign-in and database access are disabled.';
  return `// Generated preview-only public configuration. Never falls back to production.\n` +
    `window.CHAMPION_LIFE_SUPABASE = ${JSON.stringify(config)};\n` +
    (config ? '' : `window.CHAMPION_LIFE_CONFIG_ERROR = ${JSON.stringify(message)};\n` +
    `(() => { const show = () => { const notice = document.createElement('div'); notice.id = 'preview-config-error'; notice.setAttribute('role', 'alert'); notice.textContent = window.CHAMPION_LIFE_CONFIG_ERROR; notice.style.cssText = 'position:relative;z-index:2147483647;padding:1rem;background:#fff2cc;color:#332600;border:2px solid #946200;font:16px/1.5 sans-serif'; document.body.prepend(notice); }; if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', show, {once:true}); else show(); })();\n`);
}

export function nmiPreviewConfiguration(env,isolated,backend){
  if(!isolated||!backend||backend.url!=='https://bkbmjisprwmkptywtmih.supabase.co'||env.NMI_SANDBOX_COMPONENT_ENABLED!=='true')return null;
  const fields=['NMI_SANDBOX_ORGANIZATION_ID','NMI_SANDBOX_GATEWAY_ID'];
  if(!fields.every(k=>/^[a-f0-9]{8}-[a-f0-9-]{27}$/.test(env[k]||''))||!/^[A-Za-z0-9]{6}(?:-[A-Za-z0-9]{6}){3}$/.test(env.NMI_SANDBOX_PUBLIC_TOKENIZATION_KEY||'')||!/^[A-Za-z0-9_-]{1,120}$/.test(env.NMI_SANDBOX_MERCHANT_REFERENCE||''))throw Error('Invalid NMI sandbox public configuration.');
  return {project:backend.url,environment:'sandbox',enabled:true,organization_id:env.NMI_SANDBOX_ORGANIZATION_ID,gateway_id:env.NMI_SANDBOX_GATEWAY_ID,public_key:env.NMI_SANDBOX_PUBLIC_TOKENIZATION_KEY,merchant_reference:env.NMI_SANDBOX_MERCHANT_REFERENCE};
}

export function givingPreviewConfiguration(env,isolated,backend,{NMI_GIVING_ACCEPTANCE_PIN,dedicatedAcceptance}={dedicatedAcceptance:()=>false}){
 if(!isolated||!backend||env.NMI_GIVING_PUBLIC_ENABLED!=='true'||!dedicatedAcceptance({project:backend.url,acceptance_pin:NMI_GIVING_ACCEPTANCE_PIN}))return null;
 const origin=env.DEPLOY_PRIME_URL||'';if(!NMI_GIVING_ACCEPTANCE_PIN.origins.includes(origin)||!/^https:\/\/[a-z0-9-]+--championlifechurch\.netlify\.app$/.test(origin)||!/^[A-Za-z0-9_-]{12,80}$/.test(env.NMI_GIVING_PUBLIC_SITE_KEY||''))throw Error('Invalid dedicated NMI preview configuration.');
 return {enabled:true,project:backend.url,origin,siteKey:env.NMI_GIVING_PUBLIC_SITE_KEY};
}

export async function buildSite({ root = repository, env = process.env } = {}) {
  const context = env.CONTEXT || '';
  const tenantPreview = context === tenantPreviewContext;
  const isolated = context === 'deploy-preview' || context === 'branch-deploy';
  if ((env.NETLIFY === 'true' && (!context || tenantPreview)) ||
      (context && !['production', 'deploy-preview', 'branch-deploy', 'dev', tenantPreviewContext].includes(context))) {
    throw new Error('Unrecognized deployment context; refusing to publish.');
  }
  const output = tenantPreview ? path.join(root, '.supabase', 'tenant-preview') : path.join(root, 'dist');
  const files = tenantPreview ? await readTenantPreviewAssets(root) :
    JSON.parse(await readFile(path.join(root, 'tools/site-build/public-files.json'), 'utf8'));
  const previewWatchAssets = tenantPreview ? (await import('./tenant-watch.mjs')).tenantWatchAssets : [];
  const branch = env.HEAD || env.BRANCH;
  const gpCandidate = context === 'deploy-preview' && branch === GP_GIVING_SANDBOX.branch;
  if (gpRehearsalRequested(env) || gpCandidate) {
    const rehearsalFiles = JSON.parse(await readFile(path.join(root, 'tools/site-build/gp-giving-rehearsal-files.json'), 'utf8'));
    if (!Array.isArray(rehearsalFiles)) throw new Error('Invalid GP Giving rehearsal file manifest.');
    files.push(...rehearsalFiles);
  }
  if (gpCandidate) files.push('assets/js/nmi-component.js');
  if (isolated && branch === 'codex/r2-3-multi-fund-checkout-20261129') {
    const candidateFiles = JSON.parse(await readFile(path.join(root, 'tools/site-build/nmi-preview-files.json'), 'utf8'));
    if (!Array.isArray(candidateFiles)) throw new Error('Invalid NMI preview file manifest.');
    files.push(...candidateFiles);
  }
  if (!Array.isArray(files) || new Set(files).size !== files.length || !files.includes(configPath)) {
    throw new Error('Invalid public file manifest.');
  }
  // Validate every entry and path component before copying; never follow symlinks.
  for (const file of files) {
    if (typeof file !== 'string' || file.includes('\\') || file.split('/').some(p => !p || p.startsWith('.')) ||
        /^(?:audit|docs|tools|supabase|netlify|HANDOFFS)\//i.test(file) ||
        !(/\.(?:html|css|js|png|jpe?g|webp|svg|gif|ico|pdf|woff2?|mp[34]|m4a|webm)$/i.test(file) || /^assets\/images\/food-outreach-hero-chunks\/0[0-8]\.txt$/.test(file) || file === '_redirects' || watchPublicAssets.has(file) || previewWatchAssets.includes(file) || quickGivingModules.has(file))) {
      throw new Error('Non-public file in public manifest.');
    }
    let target = root;
    for (const part of file.split('/')) {
      target = path.join(target, part);
      if ((await lstat(target)).isSymbolicLink()) throw new Error('Symlinks are not public assets.');
    }
    if (!(await lstat(target)).isFile()) throw new Error('Manifest entry is not a file.');
  }
  const sourceConfig = await readFile(path.join(root, configPath), 'utf8');
  const sandbox = { window: {} };
  vm.runInNewContext(sourceConfig, sandbox, { timeout: 1000 });
  const gpRehearsal = gpRehearsalConfiguration(env, sandbox.window.CHAMPION_LIFE_SUPABASE);
  const gpSandbox = gpSandboxPreviewConfiguration(env, sandbox.window.CHAMPION_LIFE_SUPABASE);
  let config = isolated ? previewConfiguration(env, sandbox.window.CHAMPION_LIFE_SUPABASE) : null;
  if (tenantPreview) config = tenantPreviewConfiguration(env, sandbox.window.CHAMPION_LIFE_SUPABASE);
  // Candidate pins must be reviewed separately; no shared/prod fallback.
  if(isolated) {
    const targets=JSON.parse(await readFile(path.join(root,'config/platform/acceptance-targets.json'),'utf8'));
    const ref=targets.branches[branch];
    config=null;
    if(ref && /^[a-z0-9]{20}$/.test(ref) && !targets.denied.includes(ref) && env.CHAMPION_PREVIEW_SUPABASE_URL===`https://${ref}.supabase.co` && /^sb_publishable_[A-Za-z0-9_-]+$/.test(env.CHAMPION_PREVIEW_SUPABASE_PUBLISHABLE_KEY||'') && env.CHAMPION_PREVIEW_SUPABASE_PUBLISHABLE_KEY!==sandbox.window.CHAMPION_LIFE_SUPABASE.publishableKey) config={url:env.CHAMPION_PREVIEW_SUPABASE_URL,publishableKey:env.CHAMPION_PREVIEW_SUPABASE_PUBLISHABLE_KEY,outreachSiteKey:'1x00000000000000000000AA'};
  }
  const nmi=nmiPreviewConfiguration(env,isolated,config);
  const givingModule=files.includes('assets/js/nmi-giving-config.js') ? await import(pathToFileURL(path.join(root,'supabase/functions/_shared/payments/acceptance-pin.mjs')).href) : undefined;
  const giving=givingPreviewConfiguration(env,isolated,config,givingModule);
  const previewLogin = tenantPreview ? tenantPreviewLogin(await readFile(path.join(root, 'discipleship-login.html'), 'utf8')) : null;
  const tenantSites = tenantPreview ? await import('./tenant-preview-sites.mjs') : null;
  const tenantPages = tenantSites ? tenantSites.renderTenantPreviewSites(await tenantSites.readTenantPreviewSites(root)) : null;
  await rm(output, { recursive: true, force: true });
  for (const file of files) {
    const destination = path.join(output, file);
    await mkdir(path.dirname(destination), { recursive: true });
    if(giving&&file==='assets/js/nmi-giving-config.js')await writeFile(destination,'// Public dedicated acceptance config only.\nwindow.CHAMPION_NMI_GIVING = '+JSON.stringify(giving)+';\n');
    else if(file==='assets/js/staff-workspace.js')await writeFile(destination,(await readFile(path.join(root,file),'utf8')).replace('/* GATE0_ROUTES */ []',JSON.stringify(files.filter(p=>/^staff-[a-z0-9-]+\.html$/.test(p)))));
    else if (previewLogin && file === 'discipleship-login.html') await writeFile(destination, previewLogin);
    else if(nmi&&file==='assets/js/nmi-config.js')await writeFile(destination,'// Isolated sandbox public key only; never a REST credential.\nwindow.CHAMPION_NMI_SANDBOX = '+JSON.stringify(nmi)+';\n');
    else if((gpRehearsal||gpSandbox)&&file===gpConfigPath)await writeFile(destination,'window.CHAMPION_GP_GIVING = '+JSON.stringify(gpRehearsal||gpSandbox)+';\n');
    else if(gpCandidate&&file===gpConfigPath)await writeFile(destination,'window.CHAMPION_GP_GIVING = { sandbox: true };\n');
    else if(gpRehearsal&&file===configPath)await writeFile(destination,previewScript({url:gpRehearsal.project,publishableKey:gpRehearsal.publishableKey}));
    else if ((isolated || tenantPreview) && file === configPath) await writeFile(destination, previewScript(config));
    else if (file === guestFlowConfigPath && env.GUEST_FLOW_PUBLIC_SITE_KEY && (!isolated || config)) {
      const siteKey = env.GUEST_FLOW_PUBLIC_SITE_KEY;
      if (!/^[A-Za-z0-9_-]{12,80}$/.test(siteKey) || /^[123]x0+AA$/.test(siteKey)) throw new Error('Invalid Guest Flow public challenge configuration.');
      await writeFile(destination, '// Public Guest Flow challenge configuration.\nwindow.CHAMPION_LIFE_GUEST_FLOW = ' + JSON.stringify({ siteKey }) + ';\n');
    }
    else if(file==='assets/js/forms-config.js'&&env.FORMS_PUBLIC_SITE_KEY){
      const siteKey=env.FORMS_PUBLIC_SITE_KEY;
      if(!/^[A-Za-z0-9_-]{12,80}$/.test(siteKey)||(/^[123]x0+AA$/.test(siteKey)&&(!isolated||!config)))throw new Error('Invalid Forms public challenge configuration.');
      await writeFile(destination,'// Generated Forms-only public challenge configuration.\nwindow.CHAMPION_LIFE_FORMS = '+JSON.stringify({siteKey})+';\n');
    }
    else if(file===configPath && env.OUTREACH_PUBLIC_SITE_KEY && !/^[123]x0+/.test(env.OUTREACH_PUBLIC_SITE_KEY))await writeFile(destination,sourceConfig+'\nwindow.CHAMPION_LIFE_SUPABASE.outreachSiteKey='+JSON.stringify(env.OUTREACH_PUBLIC_SITE_KEY)+';\n');
    else await copyFile(path.join(root, file), destination);
  }
  if (tenantPages) await tenantSites.writeTenantPreviewSites(output, tenantPages);
  if (isolated || tenantPreview) {
    // Preview pages are not search results; production output remains byte-for-byte.
    await writeFile(path.join(output, '_headers'), '/*\n  X-Robots-Tag: noindex, nofollow\n/assets/js/supabase-config.js\n  Cache-Control: no-store\n');
    if(nmi)await writeFile(path.join(output,'_headers'),"/*\n  X-Robots-Tag: noindex, nofollow\n/assets/js/supabase-config.js\n  Cache-Control: no-store\n/assets/js/nmi-config.js\n  Cache-Control: no-store\n/checkout.html\n  Content-Security-Policy: default-src 'self'; script-src 'self' https://cdn.jsdelivr.net https://secure.networkmerchants.com; frame-src https://secure.nmi.com; connect-src 'self' https://bkbmjisprwmkptywtmih.supabase.co https://secure.nmi.com https://secure.networkmerchants.com; style-src 'self' 'unsafe-inline'; img-src 'self' data:; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'\n/checkout\n  Content-Security-Policy: default-src 'self'; script-src 'self' https://cdn.jsdelivr.net https://secure.networkmerchants.com; frame-src https://secure.nmi.com; connect-src 'self' https://bkbmjisprwmkptywtmih.supabase.co https://secure.nmi.com https://secure.networkmerchants.com; style-src 'self' 'unsafe-inline'; img-src 'self' data:; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'\n");
    if(giving){const csp="default-src 'self'; script-src 'self' https://cdn.jsdelivr.net https://secure.networkmerchants.com https://challenges.cloudflare.com; frame-src https://secure.nmi.com https://challenges.cloudflare.com; connect-src 'self' "+giving.project+" https://secure.nmi.com https://secure.networkmerchants.com; style-src 'self' 'unsafe-inline'; img-src 'self' data:; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'";const prior=await readFile(path.join(output,'_headers'),'utf8');await writeFile(path.join(output,'_headers'),prior+'\n/assets/js/nmi-giving-config.js\n  Cache-Control: no-store\n/nmi-giving.html\n  Content-Security-Policy: '+csp+'\n/nmi-giving\n  Content-Security-Policy: '+csp+'\n');}
    if (gpCandidate) {
      const headersPath = path.join(output, '_headers');
      const prior = await readFile(headersPath, 'utf8');
      const csp = "default-src 'self'; script-src 'self' https://cdn.jsdelivr.net https://secure.networkmerchants.com; " +
        `frame-src https://secure.nmi.com; connect-src 'self' ${GP_GIVING_SANDBOX.project} https://secure.nmi.com https://secure.networkmerchants.com; ` +
        "style-src 'self' 'unsafe-inline'; img-src 'self' data:; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'";
      const paths = ['/gp-giving-checkout', '/gp-giving-checkout.html', '/gp-giving-enrollment', '/gp-giving-enrollment.html'];
      await writeFile(headersPath, prior + '\n/assets/js/gp-giving-config.js\n  Cache-Control: no-store\n' +
        paths.map(route => `${route}\n  Content-Security-Policy: ${csp}\n`).join(''));
    }
    await writeFile(path.join(output, 'robots.txt'), 'User-agent: *\nDisallow: /\n');
  }
  const backend = gpSandbox ? 'gp-sandbox-preview' : gpRehearsal ? 'local-gp-rehearsal' : tenantPreview ? 'local-tenant-preview' : isolated ? (config ? 'isolated-preview' : 'blocked') : 'unchanged-production-default';
  return { files: files.length + (tenantPages?.size ?? 0), context: context || 'local', backend, output };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try { console.log(JSON.stringify(await buildSite())); }
  catch (error) { console.error(error.message); process.exitCode = 1; }
}
