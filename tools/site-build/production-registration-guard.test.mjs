import assert from 'node:assert/strict';
import { copyFile, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { buildSite, previewScript } from './build.mjs';
import {
  productionRegistrationPath, supabaseConfigPath, verifyProductionRegistration,
} from './production-registration-guard.mjs';

const repository = fileURLToPath(new URL('../../', import.meta.url));
const registrationAssets = [
  productionRegistrationPath,
  supabaseConfigPath,
  'assets/js/outreach-staff-common.js',
  'assets/js/outreach-registration-form.js',
  'assets/js/outreach-registration-public.js',
];
const fixtureRef = 'abcdefghijklmnopqrst';
const fixtureURL = 'https://' + fixtureRef + '.supabase.co';
const environment = {
  NETLIFY: 'true',
  HEAD: 'isolated-registration-test',
  CHAMPION_PREVIEW_SUPABASE_URL: fixtureURL,
  CHAMPION_PREVIEW_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_synthetic_preview',
  OUTREACH_PUBLIC_SITE_KEY: '0x-synthetic-production-challenge',
};

async function fixture(t) {
  const root = await mkdtemp(path.join(tmpdir(), 'minden-registration-guard-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  await mkdir(path.join(root, 'tools/site-build'), { recursive: true });
  await writeFile(path.join(root, 'tools/site-build/public-files.json'), JSON.stringify(registrationAssets));
  for (const file of registrationAssets) {
    const target = path.join(root, file);
    await mkdir(path.dirname(target), { recursive: true });
    await copyFile(path.join(repository, file), target);
  }
  return root;
}

test('production ignores preview targets and preserves the production challenge setting', async t => {
  const root = await fixture(t);
  // Production succeeds without the preview target manifest despite a supplied preview identity.
  const result = await buildSite({ root, env: { ...environment, CONTEXT: 'production' } });
  await verifyProductionRegistration(result.output);
  const original = await readFile(path.join(root, supabaseConfigPath), 'utf8');
  const built = await readFile(path.join(result.output, supabaseConfigPath), 'utf8');
  assert.equal(built, original + '\nwindow.CHAMPION_LIFE_SUPABASE.outreachSiteKey=' +
    JSON.stringify(environment.OUTREACH_PUBLIC_SITE_KEY) + ';\n');
  assert(!built.includes(fixtureURL));
  assert(!built.includes(environment.CHAMPION_PREVIEW_SUPABASE_PUBLISHABLE_KEY));
});

test('preview contexts retain the isolated or blocked browser configuration', async t => {
  const root = await fixture(t);
  await mkdir(path.join(root, 'config/platform'), { recursive: true });
  await writeFile(path.join(root, 'config/platform/acceptance-targets.json'), JSON.stringify({
    denied: [],
    branches: { [environment.HEAD]: fixtureRef },
  }));
  const env = { ...environment, CONTEXT: 'deploy-preview' };
  const isolated = await buildSite({ root, env });
  assert.equal(isolated.backend, 'isolated-preview');
  assert.equal(await readFile(path.join(isolated.output, supabaseConfigPath), 'utf8'), previewScript({
    url: fixtureURL,
    publishableKey: environment.CHAMPION_PREVIEW_SUPABASE_PUBLISHABLE_KEY,
    outreachSiteKey: '1x00000000000000000000AA',
  }));
  await assert.rejects(verifyProductionRegistration(isolated.output), /preview configuration or banner/);
  const blocked = await buildSite({ root, env: { ...env, HEAD: 'unregistered-preview' } });
  assert.equal(blocked.backend, 'blocked');
  assert.equal(await readFile(path.join(blocked.output, supabaseConfigPath), 'utf8'), previewScript(null));
});

test('a preview banner in the production registration page vetoes the build and removes its artifact', async t => {
  const root = await fixture(t);
  const location = path.join(root, productionRegistrationPath);
  const html = await readFile(location, 'utf8');
  await writeFile(location, html.replace('<body>', '<body><p id="preview-config-error">Acceptance preview</p>'));
  await assert.rejects(buildSite({ root, env: { ...environment, CONTEXT: 'production' } }), /preview configuration or banner/);
  await assert.rejects(readFile(path.join(root, 'dist', productionRegistrationPath)), { code: 'ENOENT' });
});

test('a production page referencing a staging backend or an unexpected config loader is rejected', async t => {
  const root = await fixture(t);
  const app = path.join(root, 'assets/js/outreach-registration-public.js');
  const original = await readFile(app, 'utf8');
  await writeFile(app, original + '\nwindow.registrationBackend = ' + JSON.stringify(fixtureURL) + ';\n');
  const env = { ...environment, CONTEXT: 'production' };
  await assert.rejects(buildSite({ root, env }), /non-production Supabase project/);

  await writeFile(app, original);
  const page = path.join(root, productionRegistrationPath);
  const html = await readFile(page, 'utf8');
  await writeFile(page, html.replace(supabaseConfigPath, '/assets/js/outreach-staff-common.js'));
  await assert.rejects(buildSite({ root, env }), /single production Supabase config/);
});

test('the production project paired with the wrong browser key is rejected', async t => {
  const root = await fixture(t);
  const location = path.join(root, supabaseConfigPath);
  const config = await readFile(location, 'utf8');
  await writeFile(location, config + '\nwindow.CHAMPION_LIFE_SUPABASE.publishableKey = "sb_publishable_invalid";\n');
  await assert.rejects(buildSite({ root, env: { ...environment, CONTEXT: 'production' } }), /approved production Supabase project and publishable key/);
});

test('Netlify production refuses missing, malformed, or test challenge keys', async t => {
  const root = await fixture(t);
  const env = { ...environment, CONTEXT: 'production' };
  for (const siteKey of [undefined, 'bad-site-key', '1x00000000000000000000AA']) {
    await assert.rejects(buildSite({ root, env: { ...env, OUTREACH_PUBLIC_SITE_KEY: siteKey } }), /valid OUTREACH_PUBLIC_SITE_KEY/);
  }
  const local = await buildSite({ root, env: { CONTEXT: 'production' } });
  await verifyProductionRegistration(local.output);
});

test('other registration scripts cannot be injected inline', async t => {
  const root = await fixture(t);
  const page = path.join(root, productionRegistrationPath);
  const html = await readFile(page, 'utf8');
  await writeFile(page, html.replace('</body>', '<script>window.otherLoader = true;</script></body>'));
  await assert.rejects(buildSite({ root, env: { ...environment, CONTEXT: 'production' } }), /inline registration scripts/);
});
