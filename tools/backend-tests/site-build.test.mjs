import assert from 'node:assert/strict';
import { copyFile, readFile, readdir, mkdtemp, mkdir, writeFile, rm, symlink } from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { JSDOM } from 'jsdom';
import { buildSite, previewConfiguration, previewScript, readTenantPreviewAssets } from '../site-build/build.mjs';
import { tenantSitesPath } from '../site-build/tenant-preview-sites.mjs';
const root = fileURLToPath(new URL('../../', import.meta.url));
const configPath = 'assets/js/supabase-config.js';
const source = await readFile(path.join(root, configPath), 'utf8');
const original = { window: {} };
vm.runInNewContext(source, original);
const production = original.window.CHAMPION_LIFE_SUPABASE;
assert.equal(production.url, 'https://exdocjbmylgxssanymjk.supabase.co');
assert.equal(production.publishableKey, 'sb_publishable_h2U_5DLZ0dtRi2QwwD_8Kw_nJ-qhYhu');
const valid = { CHAMPION_PREVIEW_SUPABASE_URL: 'https://bkbmjisprwmkptywtmih.supabase.co', CHAMPION_PREVIEW_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_synthetic_only' };
for (const env of [{}, { ...valid, CHAMPION_PREVIEW_SUPABASE_URL: production.url },
  { ...valid, CHAMPION_PREVIEW_SUPABASE_PUBLISHABLE_KEY: production.publishableKey },
  { ...valid, CHAMPION_PREVIEW_SUPABASE_PUBLISHABLE_KEY: 'sb_secret_not_for_browser' },
  { ...valid, CHAMPION_PREVIEW_SUPABASE_PUBLISHABLE_KEY: 'eyJhbGciOiJIUzI1NiJ9.eyJyb2xlIjoic2VydmljZV9yb2xlIn0.invalid' },
  { ...valid, CHAMPION_PREVIEW_SUPABASE_URL: 'https://exdocjbmylgxssanymjk.supabase.co@evil.example' },
  { ...valid, CHAMPION_PREVIEW_SUPABASE_URL: 'https://custom-alias.example' },
  { ...valid, CHAMPION_PREVIEW_SUPABASE_URL: 'https://aaaaaaaaaaaaaaaaaaaa.supabase.co' },
  { ...valid, CHAMPION_PREVIEW_SUPABASE_URL: valid.CHAMPION_PREVIEW_SUPABASE_URL + '/rest/v1' }]) assert.equal(previewConfiguration(env, production), null);
assert.equal(previewConfiguration(valid, production).url, valid.CHAMPION_PREVIEW_SUPABASE_URL);
const minimal = {...valid,CHAMPION_PREVIEW_SUPABASE_URL:'https://niyovbgoalulzkhbvebt.supabase.co'};
assert.equal(previewConfiguration(minimal,production).url,minimal.CHAMPION_PREVIEW_SUPABASE_URL);

// Browser behavior: blocked config must visibly explain the failure and create no client.
const auth = await readFile(path.join(root, 'assets/js/champion-life-auth.js'), 'utf8');
for (const cfg of [null, previewConfiguration(valid, production),previewConfiguration(minimal,production)]) {
  const dom = new JSDOM('<!doctype html><body></body>', { runScripts: 'outside-only', url: 'https://deploy-preview-1--example.netlify.app' });
  let calls = 0;
  dom.window.supabase = { createClient(url, key) { calls++; assert.equal(url, cfg.url); assert.equal(key, valid.CHAMPION_PREVIEW_SUPABASE_PUBLISHABLE_KEY); return {}; } };
  dom.window.console.warn = () => {};
  dom.window.eval(previewScript(cfg));
  dom.window.eval(auth);
  dom.window.document.dispatchEvent(new dom.window.Event('DOMContentLoaded'));
  assert.equal(calls, cfg ? 1 : 0);
  assert.equal(Boolean(dom.window.document.querySelector('[role=alert]')), !cfg);
  dom.window.close();
}

// Existing production files remain byte-identical. New shell receives only the reviewed route inventory.
const manifest = JSON.parse(await readFile(path.join(root, 'tools/site-build/public-files.json')));
const peopleRoutes = ['family-hub.html', 'member-intake.html', 'staff-member-intake.html', 'staff-serving.html'];
for (const file of peopleRoutes) {
  assert(manifest.includes(file), file);
  const page = new JSDOM(await readFile(path.join(root, file), 'utf8'), { url: 'https://example.test/' + file });
  assert.match(page.window.document.querySelector('meta[name="robots"]')?.content ?? '', /noindex/);
  for (const asset of page.window.document.querySelectorAll('script[src], link[href]')) {
    const url = new URL(asset.getAttribute('src') ?? asset.getAttribute('href'), page.window.location.href);
    if (url.origin === page.window.location.origin) assert(manifest.includes(url.pathname.slice(1)), `${file} uses unpublished ${url.pathname}`);
  }
  page.window.close();
}
const discipleship = new JSDOM(await readFile(path.join(root, 'my-discipleship.html'), 'utf8'));
for (const file of peopleRoutes.slice(0, 2)) assert(discipleship.window.document.querySelector(`a[href="${file}"]`));
discipleship.window.close();
// Released main pages must survive the development branch's explicit publish allowlist.
const retiredChristmasDinnerFiles = ['christmas-dinner-2026.html', 'assets/css/christmas-dinner-2026.css', 'assets/js/christmas-dinner-2026.js'];
for (const file of retiredChristmasDinnerFiles) assert(!manifest.includes(file), `Retired registration file stays unpublished: ${file}`);
for (const file of ['bessemer/index.html', 'assets/images/bessemer-qr.svg']) assert(manifest.includes(file), file);
const events = new JSDOM(await readFile(path.join(root, 'events.html'), 'utf8'));
assert.equal(events.window.document.querySelectorAll('#events-app').length, 0);
assert.equal(events.window.document.querySelectorAll('.christmas-feature').length, 1);
assert.equal(events.window.document.querySelector('[data-registration-cta]'), null);
assert.equal(events.window.document.querySelectorAll('script[src="assets/js/site.js"]').length, 1);
assert.equal(events.window.document.querySelectorAll('script#christmas-event-status').length, 1);
events.window.close();
const forms = new JSDOM(await readFile(path.join(root, 'netlify-forms.html'), 'utf8'));
assert.equal(forms.window.document.querySelectorAll('form[name="christmas-dinner-2026"]').length, 1);
assert.equal(forms.window.document.querySelectorAll('form[name="outreach-partner"]').length, 0, 'No parallel outreach capture');
forms.window.close();
await buildSite({ root, env: { CONTEXT: 'production', ...minimal } });
for (const file of manifest) {
 const bytes=await readFile(path.join(root,file));
 const expected=file==='assets/js/staff-workspace.js'?Buffer.from(bytes.toString().replace('/* GATE0_ROUTES */ []',JSON.stringify(manifest.filter(p=>/^staff-[a-z0-9-]+\.html$/.test(p))))):bytes;
 assert.deepEqual(await readFile(path.join(root,'dist',file)),expected,file);
}
async function inventory(dir, prefix = '') {
  const result = [];
  for (const item of await readdir(dir, { withFileTypes: true })) {
    const relative = prefix + item.name;
    if (item.isDirectory()) result.push(...await inventory(path.join(dir, item.name), relative + '/'));
    else result.push(relative);
  }
  return result.sort();
}
assert.deepEqual(await inventory(path.join(root, 'dist')), [...manifest].sort());
await buildSite({ root, env: { CONTEXT: 'deploy-preview' } });
assert.deepEqual(await inventory(path.join(root, 'dist')), [...manifest, '_headers', 'robots.txt'].sort());
const blocked = await readFile(path.join(root, 'dist', configPath), 'utf8');
assert(!blocked.includes(production.url));
assert(!blocked.includes(production.publishableKey));
assert(blocked.includes('window.CHAMPION_LIFE_SUPABASE = null'));
for (const file of await inventory(path.join(root, 'dist'))) {
  assert(!/(?:^|\/)(?:docs|audit|tools|supabase|netlify|HANDOFFS)(?:\/|$)|\.(?:md|sql|map|log|pem|key|toml)$/i.test(file), file);
  if (/\.(?:js|html|css)$/.test(file)) {
    const text = await readFile(path.join(root, 'dist', file), 'utf8');
    assert(!/christmas-dinner-2026\.(?:css|js)\b/i.test(text), 'Retired Christmas Dinner asset reference in ' + file);
    assert(!text.includes(production.url), 'Production backend reference in preview: ' + file);
    assert(!/sb_secret_|-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/.test(text), 'Privileged credential pattern in ' + file);
  }
}

const published = file => readFile(path.join(root, 'dist', file), 'utf8');
const gpTargetPath = 'config/platform/acceptance-targets.json';
const gpTargets = JSON.parse(await readFile(path.join(root, gpTargetPath), 'utf8'));
const rejectedGpRef = 'lyyunfsiiihivmelnvlt';
const gpFixtureRef = 'gpfixtureabcdefghijk';
const gpPreview = {
  NETLIFY: 'true',
  CONTEXT: 'deploy-preview',
  HEAD: 'codex/gp-preview-hosted-20261204',
  CHAMPION_PREVIEW_SUPABASE_URL: `https://${gpFixtureRef}.supabase.co`,
  CHAMPION_PREVIEW_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_synthetic_gp'
};
const rejectedGpPreview = { ...gpPreview, CHAMPION_PREVIEW_SUPABASE_URL: `https://${rejectedGpRef}.supabase.co` };
assert(gpTargets.denied.includes(rejectedGpRef));
assert.notEqual(gpTargets.branches[gpPreview.HEAD], rejectedGpRef);
await assert.rejects(buildSite({ root, env: rejectedGpPreview }), /GP preview requires its pinned Supabase branch/);
for (const CONTEXT of ['branch-deploy', 'production']) {
  await assert.rejects(buildSite({ root, env: { ...gpPreview, CONTEXT } }), /GP preview branch requires the deploy-preview context/);
}
assert.equal((await buildSite({ root, env: { ...gpPreview, HEAD: 'main' } })).backend, 'blocked');
assert.equal(await published('discipleship-login.html'), await readFile(path.join(root, 'discipleship-login.html'), 'utf8'));
await assert.rejects(published('tenants/remnant-nation/index.html'), { code: 'ENOENT' });

// Give the build an isolated fixture pin and a minimal public asset inventory.
const gpFixture = await mkdtemp(path.join(os.tmpdir(), 'champion-gp-site-build-'));
try {
  for (const file of [...await readTenantPreviewAssets(root), tenantSitesPath]) {
    const destination = path.join(gpFixture, file);
    await mkdir(path.dirname(destination), { recursive: true });
    await copyFile(path.join(root, file), destination);
  }
  await mkdir(path.join(gpFixture, 'tools/site-build'), { recursive: true });
  await writeFile(path.join(gpFixture, 'tools/site-build/public-files.json'), JSON.stringify([configPath, 'discipleship-login.html']));
  const setFixturePin = ref => writeFile(path.join(gpFixture, gpTargetPath), JSON.stringify({
    ...gpTargets, branches: { ...gpTargets.branches, [gpPreview.HEAD]: ref }
  }));
  await setFixturePin(rejectedGpRef);
  await assert.rejects(buildSite({ root: gpFixture, env: rejectedGpPreview }), /GP preview requires its pinned Supabase branch/);
  await setFixturePin(gpFixtureRef);
  for (const env of [
    { ...gpPreview, CHAMPION_PREVIEW_SUPABASE_URL: production.url },
    { ...gpPreview, CHAMPION_PREVIEW_SUPABASE_PUBLISHABLE_KEY: '' },
    { ...gpPreview, CHAMPION_PREVIEW_SUPABASE_PUBLISHABLE_KEY: production.publishableKey },
    { ...gpPreview, CHAMPION_PREVIEW_SUPABASE_PUBLISHABLE_KEY: 'sb_secret_do_not_ship' }
  ]) await assert.rejects(buildSite({ root: gpFixture, env }), /GP preview requires its pinned Supabase branch/);
  const publishedGp = file => readFile(path.join(gpFixture, 'dist', file), 'utf8');
  assert.equal((await buildSite({ root: gpFixture, env: gpPreview })).backend, 'isolated-preview');
  const gpConfig = { window: {} };
  vm.runInNewContext(await publishedGp(configPath), gpConfig);
  assert.equal(gpConfig.window.CHAMPION_LIFE_SUPABASE.url, gpPreview.CHAMPION_PREVIEW_SUPABASE_URL);
  assert.equal(gpConfig.window.CHAMPION_LIFE_SUPABASE.publishableKey, gpPreview.CHAMPION_PREVIEW_SUPABASE_PUBLISHABLE_KEY);
  for (const [slug, name] of [['remnant-nation', 'Remnant Nation'], ['lockliel', 'LOCKLIEL']]) {
    assert((await publishedGp(`tenants/${slug}/index.html`)).includes(`<h1>${name}</h1>`));
    const giving = new JSDOM(await publishedGp(`tenants/${slug}/give.html`));
    assert.match(giving.window.document.querySelector('main').textContent, /Payment processing is disabled/);
    assert.equal(giving.window.document.querySelector('form, iframe, button'), null);
    giving.window.close();
  }
  const gpLogin = await publishedGp('discipleship-login.html');
  for (const [next, signedIn, expected] of [
    ['https://example.test/staff-people.html', true, '/partner-platform.html'],
    ['/staff-people.html', true, '/staff-people.html'],
    ['/partner-platform.html', false, undefined]
  ]) {
    const dom = new JSDOM(gpLogin);
    const { document } = dom.window;
    const origin = 'https://preview.example.test';
    const location = { origin, search: '?' + new URLSearchParams({ next }), hash: '' };
    const calls = [];
    vm.runInNewContext(document.querySelector('script:not([src])').textContent, {
      document, location, URL, URLSearchParams, setTimeout,
      window: { ChampionLifeAuth: {
        getSession: async () => null,
        client: { auth: {
          initialize: async () => ({}), onAuthStateChange() {},
          async signInWithPassword({ email, password }) {
            calls.push([email, password]);
            return signedIn ? { data: { session: { user: { id: 'synthetic' } } } } : { error: Error('Synthetic SDK error') };
          }
        } }
      } }
    });
    await new Promise(resolve => setImmediate(resolve));
    document.querySelector('#loginEmail').value = 'participant@example.test';
    const password = document.querySelector('#loginPassword');
    assert.equal(password.type, 'password');
    password.value = 'fictional-preview-password';
    document.querySelector('#sendCodeBtn').click();
    await new Promise(resolve => setImmediate(resolve));
    assert.deepEqual(calls, [['participant@example.test', 'fictional-preview-password']]);
    assert.equal(location.href, expected);
    assert.equal(password.value, '');
    if (!signedIn) assert.equal(document.querySelector('#authMessage').textContent, 'Could not sign in with that email and password.');
    dom.window.close();
  }
} finally { await rm(gpFixture, { recursive: true, force: true }); }

// Hostile/unlisted files stay out, invalid manifests and symlinks cannot escape the root.
const fixture = await mkdtemp(path.join(os.tmpdir(), 'champion-site-build-'));
try {
  await mkdir(path.join(fixture, 'tools/site-build'), { recursive: true });
  await mkdir(path.join(fixture, 'assets/js'), { recursive: true });
  await writeFile(path.join(fixture, configPath), source);
  await writeFile(path.join(fixture, '.env'), 'PRIVATE_SENTINEL');
  await mkdir(path.join(fixture,'config/platform'),{recursive:true});
  await writeFile(path.join(fixture,'config/platform/acceptance-targets.json'),JSON.stringify({denied:['exdocjbmylgxssanymjk','bkbmjisprwmkptywtmih','niyovbgoalulzkhbvebt'],branches:{}}));
  const manifestFile = path.join(fixture, 'tools/site-build/public-files.json');
  await writeFile(manifestFile, JSON.stringify([configPath]));
  for (const context of ['deploy-preview', 'branch-deploy']) for(const accepted of [valid,minimal]) {
    const result = await buildSite({ root: fixture, env: { CONTEXT: context, ...accepted } });
    assert.equal(result.backend, 'blocked', 'unregistered preview branches never inherit old shared targets');
    assert(!(await readFile(path.join(fixture, 'dist', configPath), 'utf8')).includes(production.url));
  }
  await assert.rejects(buildSite({ root: fixture, env: { NETLIFY: 'true' } }), /context/);
  await assert.rejects(buildSite({ root: fixture, env: { CONTEXT: 'typo' } }), /context/);
  for (const file of ['../outside.js', 'docs/private.html', 'assets/.env', 'assets/debug.js.map']) {
    await writeFile(manifestFile, JSON.stringify([configPath, file]));
    await assert.rejects(buildSite({ root: fixture, env: {} }), /Non-public/);
  }
  await symlink(path.join(fixture, '.env'), path.join(fixture, 'assets/leak.js'));
  await writeFile(manifestFile, JSON.stringify([configPath, 'assets/leak.js']));
  await assert.rejects(buildSite({ root: fixture, env: {} }), /Symlinks/);
} finally { await rm(fixture, { recursive: true, force: true }); }
console.log('PASS site build: public artifact equality/exclusions, production defaults, preview isolation, stale GP pin rejection, unsafe keys/hosts, visible blocked state, no-client guard and symlink rejection');
