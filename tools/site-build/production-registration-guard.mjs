import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

export const productionRegistrationPath = 'outreach-register.html';
export const supabaseConfigPath = 'assets/js/supabase-config.js';

const registrationOrigin = 'https://championlifefwb.com';
const productionBackend = 'https://exdocjbmylgxssanymjk.supabase.co';
const productionPublishableKeyHash = '2cb9d6bb4a007bd4ace9a73387eb676d2f4170ee50742e59dcd3e813ced6d2f8';
const registrationScript = 'assets/js/outreach-registration-public.js';
const providerScripts = new Set([
  'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2',
  'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit',
]);

function fail(reason) {
  throw new Error('Production registration guard: ' + reason);
}

async function readArtifact(output, file) {
  try {
    return await readFile(path.join(output, file), 'utf8');
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    fail('missing artifact ' + file);
  }
}

function checkPreviewContamination(source, file) {
  if (/CHAMPION_LIFE_CONFIG_ERROR|preview-config-error|Generated preview-only public configuration|\bAcceptance[\s-]+preview\b/i.test(source)) {
    fail('preview configuration or banner in ' + file);
  }
  for (const [host] of source.matchAll(/[\da-z-]+\.supabase\.co\b/gi)) {
    if ('https://' + host.toLowerCase() !== productionBackend) {
      fail('non-production Supabase project in ' + file);
    }
  }
}

function registrationAssets(source) {
  const html = source.replace(/<!--[\s\S]*?-->/g, '');
  if (/<base\b/i.test(html)) fail('registration cannot override the asset origin');

  const scripts = [];
  for (const [, attributes] of html.matchAll(/<script\b([^>]*)>/gi)) {
    const src = /\s+src\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i.exec(attributes);
    if (!src) fail('inline registration scripts are not allowed');
    let target;
    try {
      target = new URL(src[1] ?? src[2] ?? src[3], registrationOrigin);
    } catch {
      fail('invalid registration script URL');
    }
    if (target.username || target.password) fail('invalid registration script URL');
    if (target.origin !== registrationOrigin) {
      if (!providerScripts.has(target.href)) fail('unexpected external registration script');
      continue;
    }
    if (!/^\/assets\/js\/[a-z0-9-]+\.js$/i.test(target.pathname)) fail('unexpected local registration script');
    scripts.push({ file: target.pathname.slice(1), attributes });
  }

  const configIndex = scripts.findIndex(script => script.file === supabaseConfigPath);
  const appIndex = scripts.findIndex(script => script.file === registrationScript);
  if (configIndex < 0 || appIndex <= configIndex ||
      scripts.filter(script => script.file === supabaseConfigPath).length !== 1 ||
      scripts.filter(script => script.file === registrationScript).length !== 1 ||
      /\s(?:async|defer)(?=\s|=|$)/i.test(scripts[configIndex].attributes)) {
    fail('registration must load its single production Supabase config before the registration script');
  }
  return new Set(scripts.map(script => script.file));
}

export async function verifyProductionRegistration(output, { requireOutreachSiteKey = false } = {}) {
  const html = await readArtifact(output, productionRegistrationPath);
  checkPreviewContamination(html, productionRegistrationPath);
  for (const file of registrationAssets(html)) {
    const source = await readArtifact(output, file);
    checkPreviewContamination(source, file);
    if (file !== supabaseConfigPath) continue;

    const sandbox = { window: {} };
    try {
      vm.runInNewContext(source, sandbox, {
        timeout: 1000,
        contextCodeGeneration: { strings: false, wasm: false },
      });
    } catch {
      fail('invalid browser Supabase configuration');
    }
    const config = sandbox.window.CHAMPION_LIFE_SUPABASE;
    const keyHash = typeof config?.publishableKey === 'string'
      ? createHash('sha256').update(config.publishableKey).digest('hex')
      : null;
    if (config?.url !== productionBackend || keyHash !== productionPublishableKeyHash ||
        config.tenantPreview || config.tenantAccountSlug || /^[123]x0+/.test(config.outreachSiteKey || '')) {
      fail('browser config must use the approved production Supabase project and publishable key');
    }
    if (requireOutreachSiteKey && !/^0x[A-Za-z0-9_-]{12,80}$/.test(config.outreachSiteKey || '')) {
      fail('Netlify production needs a valid OUTREACH_PUBLIC_SITE_KEY');
    }
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    await verifyProductionRegistration(process.argv[2] ?? 'dist', {
      requireOutreachSiteKey: process.env.NETLIFY === 'true' && process.env.CONTEXT === 'production',
    });
    console.log('Production registration artifact passed.');
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
