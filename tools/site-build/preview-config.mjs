import { readFile } from 'node:fs/promises';
import path from 'node:path';
import vm from 'node:vm';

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

export async function generatePreviewSupabaseConfig({ root, env, context, sourceConfig }) {
  if (!['deploy-preview', 'branch-deploy', 'tenant-preview'].includes(context)) {
    throw new Error('Preview Supabase config requires a preview build context.');
  }

  const sandbox = { window: {} };
  vm.runInNewContext(sourceConfig, sandbox, { timeout: 1000 });
  const production = sandbox.window.CHAMPION_LIFE_SUPABASE;
  if (context === 'tenant-preview') {
    const config = tenantPreviewConfiguration(env, production);
    return { config, script: previewScript(config) };
  }

  // Candidate pins must be reviewed separately; no shared/prod fallback.
  let config = null;
  const branch = env.HEAD || env.BRANCH;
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
  return { config, script: previewScript(config) };
}
