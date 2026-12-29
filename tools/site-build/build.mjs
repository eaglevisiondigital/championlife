import { readFile, writeFile, mkdir, copyFile, rm, lstat } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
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
const guestFlowConfigPath = 'assets/js/guest-flow-config.js';
const tenantPreviewContext = 'tenant-preview';
const tenantPreviewManifest = 'tenant-preview-files.json';
const serveProofBranch = 'codex/gp-serve-teams-20261206';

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

function tenantPreviewConfiguration(env, production) {
  const url = env.TENANT_PREVIEW_SUPABASE_URL || '';
  const publishableKey = env.TENANT_PREVIEW_SUPABASE_PUBLISHABLE_KEY || '';
  if (!isTenantPreviewLoopbackUrl(url) || !isTenantPreviewBrowserKey(publishableKey) || publishableKey === production.publishableKey) {
    throw new Error('Tenant preview requires a loopback Supabase URL and a local publishable or anon key.');
  }
  return { url, publishableKey, tenantPreview: true };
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

function classroomPreviewLogin(page) {
  const destination = "  const next = sanitizeNext(params.has('next') ? params.get('next') : storedNext);";
  if (!page.includes(destination)) throw new Error('Kids Preview sign-in destination hook is missing.');
  return page.replace(destination, destination + `
  if (/^\\/((staff-)?classroom-check-in)(\\.html)?$/.test(new URL(next, location.origin).pathname)) {
    document.title = 'Sign In · Champion Life Church';
    document.querySelector('.auth-head .eyebrow').textContent = 'Champion Life Church';
    document.querySelector('.auth-head h1').textContent = 'Sign in to Kids Check-In';
    document.querySelector('.auth-head p').textContent = 'Use your Champion Life Church account to continue to Kids Check-In.';
    const back = document.querySelector('.auth-links a');
    back.href = next;
    back.textContent = '← Back to Kids Check-In';
  }`);
}

// Only the isolated Partner builds supply this marker. Both slugs and hex
// colors have already passed readTenantPreviewSites' strict validation.
function partnerPreviewPage(page, sites, revision) {
  const accents = Object.fromEntries([...sites].map(([slug, site]) => [slug, site.brandColor]));
  const marker = ` data-partner-preview='${JSON.stringify(accents)}'`;
  const commit = /^[a-f0-9]{40}$/.test(revision) ? ` data-partner-revision="${revision}"` : '';
  if (!page.includes('<html lang="en">')) throw Error('Missing Partner preview page root');
  return page.replace('<html lang="en">', `<html lang="en"${marker}${commit}>`);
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
  // The Classroom walkthrough compares the same static routes in each preview. Only #218 uses the Kids Auth project.
  const classroomPasswordPreview = context === 'deploy-preview' && [
    'codex/gp-kids-checkin-full-build-20261206',
    'codex/gp-family-hub-combined-20261215',
    'codex/gp-partner-proof-20261216',
  ].includes(branch);
  if (classroomPasswordPreview) {
    files.push('discipleship-login.html', 'staff-finish-signup.html', 'assets/js/staff-finish-signup.js');
  }
  // Keep the synthetic intake and readback off all other builds.
  const intakePreview = context === 'deploy-preview' && env.NETLIFY === 'true' &&
    branch === 'codex/gp-partner-proof-20261216' &&
    env.DEPLOY_PRIME_URL === 'https://deploy-preview-242--championlifechurch.netlify.app';
  if (intakePreview) {
    files.push('tenant-intake.html', 'assets/js/tenant-intake.js', 'assets/js/tenant-partner-entry.js', 'assets/js/tenant-preview-brand.js');
  }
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
  const sandbox = { window: {} };
  vm.runInNewContext(sourceConfig, sandbox, { timeout: 1000 });
  const production = sandbox.window.CHAMPION_LIFE_SUPABASE;
  let config = tenantPreview ? tenantPreviewConfiguration(env, production) : null;
  // Candidate pins must be reviewed separately; no shared/prod fallback.
  if (isolated) {
    const targets = JSON.parse(await readFile(path.join(root, 'config/platform/acceptance-targets.json'), 'utf8'));
    const ref = targets.branches[branch];
    const url = `https://${ref}.supabase.co`;
    if (/^[a-z0-9]{20}$/.test(ref) && !targets.denied.includes(ref) && url !== production.url) {
      const deploy = targets.previewBuilds?.[branch];
      let previewUrl = env.CHAMPION_PREVIEW_SUPABASE_URL;
      let publishableKey = env.CHAMPION_PREVIEW_SUPABASE_PUBLISHABLE_KEY;
      if (deploy) {
        const matchesDeploy = context === 'deploy-preview' && env.NETLIFY === 'true' &&
          deploy.origin && env.DEPLOY_PRIME_URL === deploy.origin;
        previewUrl = matchesDeploy ? url : null;
        publishableKey = deploy.publishableKey;
      }
      if (previewUrl === url && typeof publishableKey === 'string' && /^sb_publishable_[A-Za-z0-9_-]+$/.test(publishableKey) &&
          publishableKey !== production.publishableKey) {
        config = { url, publishableKey, outreachSiteKey: '1x00000000000000000000AA' };
        if (deploy?.tenantAccountSlug === 'gp-phase-a-fixture-church') {
          config.tenantAccountSlug = deploy.tenantAccountSlug;
        }
      }
    }
  }
  // Check the dedicated widget before replacing any output. Never substitute a
  // different form's key when Guest Flow has no configuration.
  let guestSiteKey;
  if (files.includes(guestFlowConfigPath) && env.GUEST_FLOW_PUBLIC_SITE_KEY && (!isolated || config)) {
    guestSiteKey = env.GUEST_FLOW_PUBLIC_SITE_KEY.trim();
    const otherWidgets = [env.OUTREACH_PUBLIC_SITE_KEY, production.outreachSiteKey, env.FORMS_PUBLIC_SITE_KEY];
    if (!/^[A-Za-z0-9_-]{12,80}$/.test(guestSiteKey) || /^[123]x0+[A-Za-z]{2}$/.test(guestSiteKey) ||
        otherWidgets.some(key => key?.trim() === guestSiteKey)) {
      throw new Error('Set GUEST_FLOW_PUBLIC_SITE_KEY to the dedicated Champion Life Guest Flow widget sitekey.');
    }
  }
  const nmi=nmiPreviewConfiguration(env,isolated,config);
  const givingModule=files.includes('assets/js/nmi-giving-config.js') ? await import(pathToFileURL(path.join(root,'supabase/functions/_shared/payments/acceptance-pin.mjs')).href) : undefined;
  const giving=givingPreviewConfiguration(env,isolated,config,givingModule);
  const tenantSites = tenantPreview || intakePreview ? await import('./tenant-preview-sites.mjs') : null;
  const sites = tenantSites && await tenantSites.readTenantPreviewSites(root);
  const tenantPages = tenantPreview ? tenantSites.renderTenantPreviewSites(sites) : new Map();
  if (sites) {
    const partner = await readFile(path.join(root, 'partner-platform.html'), 'utf8');
    const entry = partner.replace('src="/assets/js/partner-platform.js"', 'src="/assets/js/tenant-partner-entry.js"');
    if (entry === partner) throw Error('Missing Partner entry module');
    for (const slug of sites.keys()) tenantPages.set(`tenants/${slug}/partner-platform.html`, entry);
  }
  await rm(output, { recursive: true, force: true });
  for (const file of files) {
    const destination = path.join(output, file);
    await mkdir(path.dirname(destination), { recursive: true });
    if(giving&&file==='assets/js/nmi-giving-config.js')await writeFile(destination,'// Public dedicated acceptance config only.\nwindow.CHAMPION_NMI_GIVING = '+JSON.stringify(giving)+';\n');
    else if(file==='assets/js/staff-workspace.js')await writeFile(destination,(await readFile(path.join(root,file),'utf8')).replace('/* GATE0_ROUTES */ []',JSON.stringify(files.filter(p=>/^staff-[a-z0-9-]+\.html$/.test(p)))));
    else if (classroomPasswordPreview && file === 'staff-classroom-check-in.html') {
      const page = await readFile(path.join(root, file), 'utf8');
      await writeFile(destination, page.replace('href="discipleship-login.html?next=%2Fstaff-classroom-check-in.html"', 'href="staff-finish-signup.html"'));
    }
    else if (classroomPasswordPreview && file === '_redirects') {
      const redirects = await readFile(path.join(root, file), 'utf8');
      const lines = redirects.split('\n').filter(line => !/^\/(?:discipleship-login|staff-finish-signup)(?:\.html|\/)?\s+\/tenant-account-legacy\.html\s/.test(line));
      await writeFile(destination, ['/discipleship-login /discipleship-login.html 200',
        '/discipleship-login/ /discipleship-login.html 200',
        '/staff-finish-signup /staff-finish-signup.html 200',
        '/staff-finish-signup/ /staff-finish-signup.html 200', ...lines].join('\n'));
    }
    else if (classroomPasswordPreview && file === 'discipleship-login.html') {
      await writeFile(destination, classroomPreviewLogin(await readFile(path.join(root, file), 'utf8')));
    }
    else if(nmi&&file==='assets/js/nmi-config.js')await writeFile(destination,'// Isolated sandbox public key only; never a REST credential.\nwindow.CHAMPION_NMI_SANDBOX = '+JSON.stringify(nmi)+';\n');
    else if (sites && ['partner-platform.html', 'family-hub.html', 'tenant-account-sign-in.html'].includes(file)) {
      const page = partnerPreviewPage(await readFile(path.join(root, file), 'utf8'), sites, intakePreview && env.COMMIT_REF);
      await writeFile(destination, file === 'tenant-account-sign-in.html'
        ? page.replace('</body>', '<script src="/assets/js/tenant-preview-brand.js"></script>\n</body>')
        : page);
    }
    else if (tenantPreview && file === 'staff-people.html') {
      // Serve Teams is not in the loopback preview.
      const page = await readFile(path.join(root, file), 'utf8');
      await writeFile(destination, page.replace(/<a id="serve-teams-staff-link"[^>]*>[^<]*<\/a>/, ''));
    }
    else if (tenantPreview && file === 'watch.html') {
      // Partner Watch reads two inert layout fragments. Do not load the public player.
      const watch = await readFile(path.join(root, file), 'utf8');
      const start = watch.indexOf('<div id="worship-workspace"');
      const end = watch.indexOf('</main>', start);
      const layout = watch.slice(start, end);
      if (start < 0 || end < 0 || !layout.includes('id="gatherings"') || /<script/i.test(layout)) {
        throw Error('Invalid Partner Watch layout');
      }
      await writeFile(destination, '<!doctype html><meta name="robots" content="noindex,nofollow"><main hidden>' + layout + '</main>');
    }
    else if ((isolated || tenantPreview) && file === configPath) await writeFile(destination, previewScript(config));
    else if (file === guestFlowConfigPath && guestSiteKey) {
      await writeFile(destination, '// Public Guest Flow challenge configuration.\nwindow.CHAMPION_LIFE_GUEST_FLOW = ' + JSON.stringify({ siteKey: guestSiteKey }) + ';\n');
    }
    else if(file==='assets/js/forms-config.js'&&env.FORMS_PUBLIC_SITE_KEY){
      const siteKey=env.FORMS_PUBLIC_SITE_KEY;
      if(!/^[A-Za-z0-9_-]{12,80}$/.test(siteKey)||(/^[123]x0+AA$/.test(siteKey)&&(!isolated||!config)))throw new Error('Invalid Forms public challenge configuration.');
      await writeFile(destination,'// Generated Forms-only public challenge configuration.\nwindow.CHAMPION_LIFE_FORMS = '+JSON.stringify({siteKey})+';\n');
    }
    else if(file===configPath && env.OUTREACH_PUBLIC_SITE_KEY && !/^[123]x0+/.test(env.OUTREACH_PUBLIC_SITE_KEY))await writeFile(destination,sourceConfig+'\nwindow.CHAMPION_LIFE_SUPABASE.outreachSiteKey='+JSON.stringify(env.OUTREACH_PUBLIC_SITE_KEY)+';\n');
    else await copyFile(path.join(root, file), destination);
  }
  if (tenantSites) await tenantSites.writeTenantPreviewSites(output, tenantPages);
  if (context === 'deploy-preview' && branch === serveProofBranch && env.NETLIFY === 'true') {
    const origin = env.DEPLOY_PRIME_URL || '';
    if (!/^https:\/\/deploy-preview-[1-9]\d*--championlifechurch\.netlify\.app$/.test(origin)) {
      throw new Error('Serve Teams email proof requires the Netlify Deploy Preview origin.');
    }
    execFileSync('npm', ['ci', '--prefix', 'tools/backend-tests', '--include=dev', '--ignore-scripts', '--no-audit', '--no-fund'], {
      cwd: root, stdio: 'inherit'
    });
    execFileSync(process.execPath, ['tools/backend-tests/serve-delivery.test.mjs'], {
      cwd: root, stdio: 'inherit', env: {
        ...process.env,
        TEST_NATIVE_PG: '0',
        SERVE_EMAIL_PROOF_DIR: path.join(output, 'serve-email-proof'),
        SERVE_EMAIL_PROOF_ORIGIN: origin,
        SERVE_EMAIL_PROOF_REVISION: env.COMMIT_REF || ''
      }
    });
  }
  if (isolated || tenantPreview) {
    // Preview pages are not search results; production output remains byte-for-byte.
    const passwordHeaders = classroomPasswordPreview
      ? ['/staff-finish-signup.html', '/staff-finish-signup'].map(route =>
        `${route}\n  Cache-Control: no-store\n  Referrer-Policy: no-referrer\n`).join('') : '';
    await writeFile(path.join(output, '_headers'), '/*\n  X-Robots-Tag: noindex, nofollow\n/assets/js/supabase-config.js\n  Cache-Control: no-store\n' + passwordHeaders);
    if(nmi)await writeFile(path.join(output,'_headers'),"/*\n  X-Robots-Tag: noindex, nofollow\n/assets/js/supabase-config.js\n  Cache-Control: no-store\n/assets/js/nmi-config.js\n  Cache-Control: no-store\n/checkout.html\n  Content-Security-Policy: default-src 'self'; script-src 'self' https://cdn.jsdelivr.net https://secure.networkmerchants.com; frame-src https://secure.nmi.com; connect-src 'self' https://bkbmjisprwmkptywtmih.supabase.co https://secure.nmi.com https://secure.networkmerchants.com; style-src 'self' 'unsafe-inline'; img-src 'self' data:; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'\n/checkout\n  Content-Security-Policy: default-src 'self'; script-src 'self' https://cdn.jsdelivr.net https://secure.networkmerchants.com; frame-src https://secure.nmi.com; connect-src 'self' https://bkbmjisprwmkptywtmih.supabase.co https://secure.nmi.com https://secure.networkmerchants.com; style-src 'self' 'unsafe-inline'; img-src 'self' data:; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'\n");
    if(giving){const csp="default-src 'self'; script-src 'self' https://cdn.jsdelivr.net https://secure.networkmerchants.com https://challenges.cloudflare.com; frame-src https://secure.nmi.com https://challenges.cloudflare.com; connect-src 'self' "+giving.project+" https://secure.nmi.com https://secure.networkmerchants.com; style-src 'self' 'unsafe-inline'; img-src 'self' data:; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'";const prior=await readFile(path.join(output,'_headers'),'utf8');await writeFile(path.join(output,'_headers'),prior+'\n/assets/js/nmi-giving-config.js\n  Cache-Control: no-store\n/nmi-giving.html\n  Content-Security-Policy: '+csp+'\n/nmi-giving\n  Content-Security-Policy: '+csp+'\n');}
    await writeFile(path.join(output, 'robots.txt'), 'User-agent: *\nDisallow: /\n');
  }
  const backend = tenantPreview ? 'local-tenant-preview' : isolated ? (config ? 'isolated-preview' : 'blocked') : 'unchanged-production-default';
  return { files: files.length + (tenantPages?.size ?? 0), context: context || 'local', backend, output };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try { console.log(JSON.stringify(await buildSite())); }
  catch (error) { console.error(error.message); process.exitCode = 1; }
}
