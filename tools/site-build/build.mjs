import { readFile, writeFile, mkdir, copyFile, rm, lstat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { generatePreviewSupabaseConfig } from './preview-config.mjs';
import {
  productionRegistrationPath, supabaseConfigPath as configPath, verifyProductionRegistration,
} from './production-registration-guard.mjs';

export {
  isTenantPreviewBrowserKey, isTenantPreviewLoopbackUrl, previewConfiguration, previewScript,
} from './preview-config.mjs';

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

const guestFlowConfigPath = 'assets/js/guest-flow-config.js';
const tenantPreviewContext = 'tenant-preview';
const tenantPreviewManifest = 'tenant-preview-files.json';

export async function readTenantPreviewAssets(root = repository) {
  const { tenantWatchAssets } = await import('./tenant-watch.mjs');
  const manifest = JSON.parse(await readFile(path.join(root, 'tools/site-build', tenantPreviewManifest), 'utf8'));
  if (!Array.isArray(manifest)) throw new Error('Invalid tenant preview file manifest.');
  return [...manifest, ...tenantWatchAssets, ...[...watchPublicAssets].filter(file => file.startsWith('worship/scripture/'))];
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

function productionSupabaseScript(source, outreachSiteKey) {
  if (!outreachSiteKey || /^[123]x0+/.test(outreachSiteKey)) return source;
  return source + '\nwindow.CHAMPION_LIFE_SUPABASE.outreachSiteKey=' + JSON.stringify(outreachSiteKey) + ';\n';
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
        !(/\.(?:html|css|js|png|jpe?g|webp|svg|gif|ico|pdf|woff2?|mp[34]|m4a|webm)$/i.test(file) || /^assets\/images\/food-outreach-hero-chunks\/0[0-8]\.txt$/.test(file) || file === '_redirects' || watchPublicAssets.has(file) || previewWatchAssets.includes(file))) {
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
  // Only preview contexts may read acceptance target pins or generate a preview script.
  // Production keeps the committed browser config and may add its public challenge key.
  const preview = isolated || tenantPreview
    ? await generatePreviewSupabaseConfig({ root, env, context, sourceConfig })
    : null;
  const config = preview?.config ?? null;
  const browserConfig = preview ? preview.script : productionSupabaseScript(sourceConfig, env.OUTREACH_PUBLIC_SITE_KEY);
  const nmi=nmiPreviewConfiguration(env,isolated,config);
  const givingModule=files.includes('assets/js/nmi-giving-config.js') ? await import(pathToFileURL(path.join(root,'supabase/functions/_shared/payments/acceptance-pin.mjs')).href) : undefined;
  const giving=givingPreviewConfiguration(env,isolated,config,givingModule);
  const tenantSites = tenantPreview ? await import('./tenant-preview-sites.mjs') : null;
  const tenantPages = tenantSites ? tenantSites.renderTenantPreviewSites(await tenantSites.readTenantPreviewSites(root)) : null;
  await rm(output, { recursive: true, force: true });
  for (const file of files) {
    const destination = path.join(output, file);
    await mkdir(path.dirname(destination), { recursive: true });
    if(giving&&file==='assets/js/nmi-giving-config.js')await writeFile(destination,'// Public dedicated acceptance config only.\nwindow.CHAMPION_NMI_GIVING = '+JSON.stringify(giving)+';\n');
    else if(file==='assets/js/staff-workspace.js')await writeFile(destination,(await readFile(path.join(root,file),'utf8')).replace('/* GATE0_ROUTES */ []',JSON.stringify(files.filter(p=>/^staff-[a-z0-9-]+\.html$/.test(p)))));
    else if(nmi&&file==='assets/js/nmi-config.js')await writeFile(destination,'// Isolated sandbox public key only; never a REST credential.\nwindow.CHAMPION_NMI_SANDBOX = '+JSON.stringify(nmi)+';\n');
    else if (file === configPath) await writeFile(destination, browserConfig);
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
    else await copyFile(path.join(root, file), destination);
  }
  if (tenantPages) await tenantSites.writeTenantPreviewSites(output, tenantPages);
  if (isolated || tenantPreview) {
    // Preview pages are not search results; production output remains byte-for-byte.
    await writeFile(path.join(output, '_headers'), '/*\n  X-Robots-Tag: noindex, nofollow\n/assets/js/supabase-config.js\n  Cache-Control: no-store\n');
    if(nmi)await writeFile(path.join(output,'_headers'),"/*\n  X-Robots-Tag: noindex, nofollow\n/assets/js/supabase-config.js\n  Cache-Control: no-store\n/assets/js/nmi-config.js\n  Cache-Control: no-store\n/checkout.html\n  Content-Security-Policy: default-src 'self'; script-src 'self' https://cdn.jsdelivr.net https://secure.networkmerchants.com; frame-src https://secure.nmi.com; connect-src 'self' https://bkbmjisprwmkptywtmih.supabase.co https://secure.nmi.com https://secure.networkmerchants.com; style-src 'self' 'unsafe-inline'; img-src 'self' data:; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'\n/checkout\n  Content-Security-Policy: default-src 'self'; script-src 'self' https://cdn.jsdelivr.net https://secure.networkmerchants.com; frame-src https://secure.nmi.com; connect-src 'self' https://bkbmjisprwmkptywtmih.supabase.co https://secure.nmi.com https://secure.networkmerchants.com; style-src 'self' 'unsafe-inline'; img-src 'self' data:; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'\n");
    if(giving){const csp="default-src 'self'; script-src 'self' https://cdn.jsdelivr.net https://secure.networkmerchants.com https://challenges.cloudflare.com; frame-src https://secure.nmi.com https://challenges.cloudflare.com; connect-src 'self' "+giving.project+" https://secure.nmi.com https://secure.networkmerchants.com; style-src 'self' 'unsafe-inline'; img-src 'self' data:; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'";const prior=await readFile(path.join(output,'_headers'),'utf8');await writeFile(path.join(output,'_headers'),prior+'\n/assets/js/nmi-giving-config.js\n  Cache-Control: no-store\n/nmi-giving.html\n  Content-Security-Policy: '+csp+'\n/nmi-giving\n  Content-Security-Policy: '+csp+'\n');}
    await writeFile(path.join(output, 'robots.txt'), 'User-agent: *\nDisallow: /\n');
  }
  if (context === 'production' && (path.resolve(root) === repository || files.includes(productionRegistrationPath))) {
    try {
      await verifyProductionRegistration(output, { requireOutreachSiteKey: env.NETLIFY === 'true' });
    } catch (error) {
      await rm(output, { recursive: true, force: true });
      throw error;
    }
  }
  const backend = tenantPreview ? 'local-tenant-preview' : isolated ? (config ? 'isolated-preview' : 'blocked') : 'unchanged-production-default';
  return { files: files.length + (tenantPages?.size ?? 0), context: context || 'local', backend, output };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try { console.log(JSON.stringify(await buildSite())); }
  catch (error) { console.error(error.message); process.exitCode = 1; }
}
