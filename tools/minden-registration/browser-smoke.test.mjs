import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { after, before, test } from 'node:test';

import { config } from '../backend-tests/fixtures/outreach-registration-ui.mjs';
import { checkMindenRegistration, launchChromium } from './browser-smoke.mjs';

const site = 'https://championlifefwb.com';
const project = 'https://exdocjbmylgxssanymjk.supabase.co';
const campaign = 'minden-2026';
const registrationUrl = `${site}/outreach-register.html?campaign=${campaign}`;
const defaultEntry = 'https://sowgo.org/register';
const rpc = `${project}/rest/v1/rpc/outreach_registration_config`;
const registrationHtml = await readFile(new URL('../../outreach-register.html', import.meta.url), 'utf8');
const scripts = new Set([
  '/assets/js/outreach-staff-common.js',
  '/assets/js/outreach-registration-form.js',
  '/assets/js/outreach-registration-public.js',
]);
const configuration = { ...config, slug: campaign, event_profile: { public_name: 'FAMILY FUN DAY' } };
const configClient = `window.supabase = { createClient: url => ({ rpc: async (name, data) => {
  const response = await fetch(url + '/rest/v1/rpc/' + name, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data)
  });
  return response.ok ? { data: await response.json() } : { error: true };
} }) };`;

let browser;
before(async () => { browser = await launchChromium(); });
after(async () => { await browser?.close(); });

function fixture(scenario = {}) {
  return async context => {
    await context.route('**/*', async route => {
      const request = route.request();
      const url = new URL(request.url());
      if (url.href === defaultEntry) {
        // Playwright only intercepts the first URL of a server redirect. Start a new
        // browser navigation so the synthetic destination is intercepted too.
        const destination = JSON.stringify(scenario.redirect || registrationUrl);
        return route.fulfill({ contentType: 'text/html',
          body: `<script>addEventListener('load', () => setTimeout(() => location.replace(${destination}), 0));</script>` });
      }
      if (url.href === registrationUrl) {
        return route.fulfill({ contentType: 'text/html', body: registrationHtml });
      }
      if (url.origin === site && url.pathname === '/assets/js/supabase-config.js') {
        const settings = { url: project, outreachSiteKey: 'fixture-site-key', ...scenario.settings };
        const preview = scenario.preview ? 'window.CHAMPION_LIFE_CONFIG_ERROR = "Acceptance preview";' : '';
        const textPreview = scenario.textPreview ? `document.body.insertAdjacentHTML('afterbegin',
          '<div>Acceptance preview: sign-in and database access are disabled.</div>');` : '';
        const write = scenario.tryWrite ? `fetch('${site}/fixture-write', { method: 'POST' }).catch(() => {});` : '';
        return route.fulfill({ contentType: 'application/javascript',
          body: `window.CHAMPION_LIFE_SUPABASE = ${JSON.stringify(settings)};${preview}${textPreview}${write}` });
      }
      if (url.origin === site && scripts.has(url.pathname)) {
        return route.fulfill({ contentType: 'application/javascript',
          body: await readFile(new URL(`../..${url.pathname}`, import.meta.url)) });
      }
      if (url.href === 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2') {
        return route.fulfill({ contentType: 'application/javascript', body: scenario.client || configClient });
      }
      if (url.href === rpc) {
        const headers = { 'access-control-allow-origin': site, 'access-control-allow-methods': 'POST, OPTIONS',
          'access-control-allow-headers': 'content-type' };
        if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers });
        assert.deepEqual(request.postDataJSON(), { p_slug: campaign });
        return route.fulfill({ headers, status: scenario.rpcStatus || 200, json: configuration });
      }
      if (url.pathname === '/fixture-write') assert.fail('Unexpected write reached the underlying fixture');
      return route.abort();
    });
  };
}

const verify = scenario => checkMindenRegistration(browser, { timeout: 3500, installFixture: fixture(scenario) });

test('opens the registration form through the canonical and default entries', async () => {
  assert.deepEqual(await verify(), [registrationUrl, defaultEntry].map(entry => ({
    entry, registrationUrl, campaign, rpcStatus: 200,
  })));
});

test('rejects the preview warning even when the configured project is production', async () => {
  await assert.rejects(verify({ preview: true }), /acceptance-preview configuration warning/);
});

test('rejects a visible text-only acceptance preview warning without its standard ID or global', async () => {
  await assert.rejects(verify({ textPreview: true }), /acceptance-preview configuration warning/);
});

test('rejects a missing or isolated Supabase project and a dummy challenge key', async () => {
  await assert.rejects(verify({ settings: { url: 'https://isolated.example.test' } }), /production Supabase project/);
  await assert.rejects(verify({ settings: { outreachSiteKey: '1x00000000000000000000AA' } }), /real public Turnstile/);
});

test('rejects a closed form and a form rendered without an observed RPC', async () => {
  await assert.rejects(verify({ rpcStatus: 403 }), /Minden registration is not open/);
  await assert.rejects(verify({ client: `window.supabase = { createClient: () => ({
    rpc: async () => ({ data: ${JSON.stringify(configuration)} })
  }) };` }), /No successful live production registration configuration RPC/);
});

test('rejects incorrect default redirects and blocks unexpected write requests', async () => {
  await assert.rejects(verify({ redirect: `${site}/minden/` }), /https:\/\/sowgo\.org\/register failed/);
  await assert.rejects(verify({ tryWrite: true }), /Registration attempted an unexpected write request/);
});
