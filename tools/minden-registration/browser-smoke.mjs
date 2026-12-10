import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';

const productionSite = 'https://championlifefwb.com';
const productionSupabase = 'https://exdocjbmylgxssanymjk.supabase.co';
const campaign = 'minden-2026';
const registrationUrl = `${productionSite}/outreach-register.html?campaign=${campaign}`;
const defaultEntry = 'https://sowgo.org/register';
const configRpc = `${productionSupabase}/rest/v1/rpc/outreach_registration_config`;
const supabaseClient = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2';
const requireFromTests = createRequire(new URL('../backend-tests/package.json', import.meta.url));

export async function launchChromium() {
  const { chromium } = requireFromTests('playwright');
  return chromium.launch({ executablePath: process.env.MINDEN_CHROMIUM_EXECUTABLE });
}

function isConfigRead(request) {
  if (request.url() !== configRpc || request.method() !== 'POST') return false;
  try {
    const data = request.postDataJSON();
    return !!data && Object.keys(data).length === 1 && data.p_slug === campaign;
  } catch {
    return false;
  }
}

async function installReadOnlyGuard(context, blockedWrites) {
  await context.route('**/*', async route => {
    const request = route.request();
    const url = new URL(request.url());
    const method = request.method();
    if (method === 'GET' || method === 'HEAD') {
      if (url.origin === productionSite || url.href === defaultEntry || url.href === supabaseClient) {
        return route.fallback();
      }
    } else if (isConfigRead(request) || (method === 'OPTIONS' && url.href === configRpc)) {
      // PostgREST transports this read-only configuration function via POST.
      return route.fallback();
    } else {
      blockedWrites.push(`${method} ${url.origin}${url.pathname}`);
    }
    // The form can render without requesting a Turnstile challenge or opening other providers.
    return route.abort('blockedbyclient');
  });
}

async function checkEntry(browser, entry, { timeout, installFixture }) {
  const context = await browser.newContext({ serviceWorkers: 'block' });
  try {
    const blockedWrites = [];
    await installFixture?.(context);
    await installReadOnlyGuard(context, blockedWrites);
    const page = await context.newPage();
    page.setDefaultTimeout(timeout);
    const responses = [];
    page.on('response', response => {
      if (isConfigRead(response.request())) responses.push(response);
    });

    const navigation = await page.goto(entry, { waitUntil: 'domcontentloaded' });
    assert(navigation?.ok(), 'Registration page did not return an OK response');
    await page.waitForURL(registrationUrl, { waitUntil: 'domcontentloaded' });
    assert.equal(page.url(), registrationUrl, 'Registration did not reach the exact Champion Life Minden URL');
    const flags = await page.evaluate(expectedProject => {
      const config = window.CHAMPION_LIFE_SUPABASE;
      return {
        preview: !!window.CHAMPION_LIFE_CONFIG_ERROR || !!document.querySelector('#preview-config-error'),
        production: config?.url === expectedProject,
        keyConfigured: typeof config?.outreachSiteKey === 'string' &&
          !!config.outreachSiteKey.trim() && !/^[123]x0+/.test(config.outreachSiteKey.trim()),
      };
    }, productionSupabase);
    const previewWarning = page.getByText(/\bacceptance preview\b/i).filter({ visible: true });
    assert(!flags.preview && await previewWarning.count() === 0,
      'Registration is displaying the acceptance-preview configuration warning');
    assert(flags.production, 'Registration browser config does not use the production Supabase project');
    assert(flags.keyConfigured, 'Registration has no real public Turnstile site key configured');

    const app = page.locator('#outreach-registration-app');
    const form = app.locator('form');
    const closed = app.getByText('Registration is not open.', { exact: true });
    await form.or(closed).first().waitFor({ state: 'visible' });
    assert(!(await closed.isVisible()), 'Minden registration is not open');
    assert(await form.getByRole('button', { name: 'Submit Household Registration', exact: true }).isVisible(),
      'Minden household registration form is missing its submit control');
    assert.match(await page.locator('#registration-title').innerText(), /family fun day.*registration/i,
      'Minden registration did not render the Family Fun Day title');
    assert(await page.getByText('Hosted by Champion Life Church + Living Word Minden', { exact: true }).isVisible(),
      'Minden registration did not render the exact event host line');
    assert.equal(await previewWarning.count(), 0, 'Registration is displaying the acceptance-preview configuration warning');

    const rpc = responses.find(response => response.ok() && !response.fromServiceWorker());
    assert(rpc, 'No successful live production registration configuration RPC was observed');
    const configuration = await rpc.json().catch(() => null);
    assert.equal(configuration?.slug, campaign, 'Production registration configuration RPC returned the wrong campaign');
    assert.deepEqual(blockedWrites, [], 'Registration attempted an unexpected write request');
    return { entry, registrationUrl, campaign, rpcStatus: rpc.status() };
  } finally {
    await context.close();
  }
}

export async function checkMindenRegistration(browser, { timeout = 15_000, installFixture } = {}) {
  const checks = [];
  for (const entry of [registrationUrl, defaultEntry]) {
    try {
      checks.push(await checkEntry(browser, entry, { timeout, installFixture }));
    } catch (error) {
      throw new Error(`${entry} failed the read-only Minden registration check: ${error.message}`, { cause: error });
    }
  }
  return checks;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  let browser;
  try {
    browser = await launchChromium();
    for (const result of await checkMindenRegistration(browser)) {
      console.log(`PASS ${result.entry} → ${result.registrationUrl} (production config RPC HTTP ${result.rpcStatus})`);
    }
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  } finally {
    await browser?.close();
  }
}
