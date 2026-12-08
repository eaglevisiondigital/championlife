import { readFile, writeFile, mkdir, copyFile, rm, lstat } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import vm from 'node:vm';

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
const productionSupabaseUrl = 'https://exdocjbmylgxssanymjk.supabase.co';
// Pin the production project's public browser key. Update the digest when rotating that key.
const productionPublishableKeyDigest = '2cb9d6bb4a007bd4ace9a73387eb676d2f4170ee50742e59dcd3e813ced6d2f8';
const productionDeployOrigins = new Set([
  'https://championlifefwb.com', 'https://www.championlifefwb.com', 'https://championlifechurch.netlify.app'
]);

function checkProductionConfiguration(browser, env, hosted) {
  const config = browser.CHAMPION_LIFE_SUPABASE;
  const invalid = [];
  if (config?.url !== productionSupabaseUrl) invalid.push('CHAMPION_LIFE_SUPABASE.url');
  if (typeof config?.publishableKey !== 'string' ||
      createHash('sha256').update(config.publishableKey).digest('hex') !== productionPublishableKeyDigest) {
    invalid.push('CHAMPION_LIFE_SUPABASE.publishableKey');
  }
  if (browser.CHAMPION_LIFE_CONFIG_ERROR || config?.tenantPreview || config?.tenantAccountSlug) {
    invalid.push('CHAMPION_LIFE_SUPABASE preview settings');
  }
  if (hosted) {
    if (env.SUPABASE_URL?.replace(/\/$/, '') !== productionSupabaseUrl) invalid.push('SUPABASE_URL');
    if (!env.SUPABASE_SERVICE_ROLE_KEY?.trim()) invalid.push('SUPABASE_SERVICE_ROLE_KEY');
    if (!/^[A-Za-z0-9_-]{12,80}$/.test(env.OUTREACH_PUBLIC_SITE_KEY || '') ||
        /^[123]x0+/.test(env.OUTREACH_PUBLIC_SITE_KEY)) invalid.push('OUTREACH_PUBLIC_SITE_KEY');
  }
  if (invalid.length) {
    throw new Error(`Production publish blocked: missing or invalid ${invalid.join(', ')}.`);
  }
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
  const output = path.join(root, 'dist');
  const context = env.CONTEXT || '';
  const productionBuild = context === 'production';
  const hosted = env.NETLIFY === 'true';
  const isolated = context === 'deploy-preview' || context === 'branch-deploy';
  if ((hosted && !context) ||
      (context && !['production', 'deploy-preview', 'branch-deploy', 'dev'].includes(context))) {
    throw new Error('Unrecognized deployment context; refusing to publish.');
  }
  if (hosted && !productionBuild && productionDeployOrigins.has(env.DEPLOY_PRIME_URL)) {
    throw new Error('Production publish blocked: CONTEXT must be production for the primary deploy URL.');
  }
  const files = JSON.parse(await readFile(path.join(root, 'tools/site-build/public-files.json'), 'utf8'));
  const branch = env.HEAD || env.BRANCH;
  if (isolated && branch === 'codex/r2-3-multi-fund-checkout-20261129') {
    const candidateFiles = JSON.parse(await readFile(path.join(root, 'tools/site-build/nmi-preview-files.json'), 'utf8'));
    if (!Array.isArray(candidateFiles)) throw new Error('Invalid NMI preview file manifest.');
    files.push(...candidateFiles);
  }
  if (!Array.isArray(files) || new Set(files).size !== files.length) {
    throw new Error('Invalid public file manifest.');
  }
  if (!files.includes(configPath)) {
    const message = `missing ${configPath} from the public file manifest.`;
    throw new Error(productionBuild ? `Production publish blocked: ${message}` : `Invalid public file manifest: ${message}`);
  }
  // Validate every entry and path component before copying; never follow symlinks.
  for (const file of files) {
    if (typeof file !== 'string' || file.includes('\\') || file.split('/').some(p => !p || p.startsWith('.')) ||
        /^(?:audit|docs|tools|supabase|netlify|HANDOFFS)\//i.test(file) ||
        !(/\.(?:html|css|js|png|jpe?g|webp|svg|gif|ico|pdf|woff2?|mp[34]|m4a|webm)$/i.test(file) || /^assets\/images\/food-outreach-hero-chunks\/0[0-8]\.txt$/.test(file) || file === '_redirects' || watchPublicAssets.has(file))) {
      throw new Error('Non-public file in public manifest.');
    }
    let target = root;
    for (const part of file.split('/')) {
      target = path.join(target, part);
      const entry = await lstat(target).catch(error => {
        if (productionBuild && file === configPath && error.code === 'ENOENT') {
          throw new Error(`Production publish blocked: missing ${configPath}.`);
        }
        throw error;
      });
      if (entry.isSymbolicLink()) throw new Error('Symlinks are not public assets.');
    }
    if (!(await lstat(target)).isFile()) throw new Error('Manifest entry is not a file.');
  }
  const sourceConfig = await readFile(path.join(root, configPath), 'utf8');
  const sandbox = { window: {} };
  try {
    vm.runInNewContext(sourceConfig, sandbox, { timeout: 1000 });
  } catch (error) {
    if (productionBuild) throw new Error(`Production publish blocked: invalid ${configPath}.`);
    throw error;
  }
  if (productionBuild) checkProductionConfiguration(sandbox.window, env, hosted);
  let config = isolated ? previewConfiguration(env, sandbox.window.CHAMPION_LIFE_SUPABASE) : null;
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
  await rm(output, { recursive: true, force: true });
  for (const file of files) {
    const destination = path.join(output, file);
    await mkdir(path.dirname(destination), { recursive: true });
    if(giving&&file==='assets/js/nmi-giving-config.js')await writeFile(destination,'// Public dedicated acceptance config only.\nwindow.CHAMPION_NMI_GIVING = '+JSON.stringify(giving)+';\n');
    else if(file==='assets/js/staff-workspace.js')await writeFile(destination,(await readFile(path.join(root,file),'utf8')).replace('/* GATE0_ROUTES */ []',JSON.stringify(files.filter(p=>/^staff-[a-z0-9-]+\.html$/.test(p)))));
    else if(nmi&&file==='assets/js/nmi-config.js')await writeFile(destination,'// Isolated sandbox public key only; never a REST credential.\nwindow.CHAMPION_NMI_SANDBOX = '+JSON.stringify(nmi)+';\n');
    else if (isolated && file === configPath) await writeFile(destination, previewScript(config));
    else if(file==='assets/js/forms-config.js'&&env.FORMS_PUBLIC_SITE_KEY){
      const siteKey=env.FORMS_PUBLIC_SITE_KEY;
      if(!/^[A-Za-z0-9_-]{12,80}$/.test(siteKey)||(/^[123]x0+AA$/.test(siteKey)&&(!isolated||!config)))throw new Error('Invalid Forms public challenge configuration.');
      await writeFile(destination,'// Generated Forms-only public challenge configuration.\nwindow.CHAMPION_LIFE_FORMS = '+JSON.stringify({siteKey})+';\n');
    }
    else if(file===configPath && env.OUTREACH_PUBLIC_SITE_KEY && !/^[123]x0+/.test(env.OUTREACH_PUBLIC_SITE_KEY))await writeFile(destination,sourceConfig+'\nwindow.CHAMPION_LIFE_SUPABASE.outreachSiteKey='+JSON.stringify(env.OUTREACH_PUBLIC_SITE_KEY)+';\n');
    else await copyFile(path.join(root, file), destination);
  }
  if (isolated) {
    // Preview pages are not search results; production output remains byte-for-byte.
    await writeFile(path.join(output, '_headers'), '/*\n  X-Robots-Tag: noindex, nofollow\n/assets/js/supabase-config.js\n  Cache-Control: no-store\n');
    if(nmi)await writeFile(path.join(output,'_headers'),"/*\n  X-Robots-Tag: noindex, nofollow\n/assets/js/supabase-config.js\n  Cache-Control: no-store\n/assets/js/nmi-config.js\n  Cache-Control: no-store\n/checkout.html\n  Content-Security-Policy: default-src 'self'; script-src 'self' https://cdn.jsdelivr.net https://secure.networkmerchants.com; frame-src https://secure.nmi.com; connect-src 'self' https://bkbmjisprwmkptywtmih.supabase.co https://secure.nmi.com https://secure.networkmerchants.com; style-src 'self' 'unsafe-inline'; img-src 'self' data:; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'\n/checkout\n  Content-Security-Policy: default-src 'self'; script-src 'self' https://cdn.jsdelivr.net https://secure.networkmerchants.com; frame-src https://secure.nmi.com; connect-src 'self' https://bkbmjisprwmkptywtmih.supabase.co https://secure.nmi.com https://secure.networkmerchants.com; style-src 'self' 'unsafe-inline'; img-src 'self' data:; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'\n");
    if(giving){const csp="default-src 'self'; script-src 'self' https://cdn.jsdelivr.net https://secure.networkmerchants.com https://challenges.cloudflare.com; frame-src https://secure.nmi.com https://challenges.cloudflare.com; connect-src 'self' "+giving.project+" https://secure.nmi.com https://secure.networkmerchants.com; style-src 'self' 'unsafe-inline'; img-src 'self' data:; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'";const prior=await readFile(path.join(output,'_headers'),'utf8');await writeFile(path.join(output,'_headers'),prior+'\n/assets/js/nmi-giving-config.js\n  Cache-Control: no-store\n/nmi-giving.html\n  Content-Security-Policy: '+csp+'\n/nmi-giving\n  Content-Security-Policy: '+csp+'\n');}
    await writeFile(path.join(output, 'robots.txt'), 'User-agent: *\nDisallow: /\n');
  }
  return { files: files.length, context: context || 'local', backend: isolated ? (config ? 'isolated-preview' : 'blocked') : 'unchanged-production-default', output };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try { console.log(JSON.stringify(await buildSite())); }
  catch (error) { console.error(error.message); process.exitCode = 1; }
}
