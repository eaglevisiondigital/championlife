import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile, readdir, mkdtemp, mkdir, writeFile, rm, symlink } from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { JSDOM } from 'jsdom';
import { withoutServeTeamsFiles } from './people-round-1-public-files.mjs';
import { buildSite, previewConfiguration, previewScript } from '../site-build/build.mjs';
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
withoutServeTeamsFiles(manifest);
const peopleRoutes = ['family-hub.html', 'member-intake.html', 'staff-member-intake.html', 'staff-serving.html'];
const classroomRoutes = ['classroom-check-in.html', 'staff-classroom-check-in.html', 'staff-classroom-import.html'];
for (const file of [...peopleRoutes, ...classroomRoutes, 'serve-teams.html', 'my-serving.html']) {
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

const roomConfiguration = { window: {} };
vm.runInNewContext(await readFile(path.join(root, 'assets/js/classroom-checkin-room-configuration.js'), 'utf8'), roomConfiguration);
for (const tenantArtwork of Object.values(roomConfiguration.window.ClassroomCheckinTenantArtwork)) {
  assert.equal(Object.hasOwn(tenantArtwork, 'rooms'), false, 'Room configuration belongs to the tenant database');
  for (const image of [...Object.values(tenantArtwork.labelLogos), ...Object.values(tenantArtwork.screenLogos ?? {})]) {
    assert(manifest.includes(image.slice(1)), `Unpublished classroom logo ${image}`);
  }
}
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
async function assertNoPartnerPreview() {
  assert.doesNotMatch(await readFile(path.join(root, 'dist', configPath), 'utf8'), /partnerPreview/);
  assert.doesNotMatch(await readFile(path.join(root, 'dist/tenant-account-sign-in.html'), 'utf8'), /tenant-preview-brand\.js/);
}
await assertNoPartnerPreview();
// A tenant name or query string alone must never opt production into preview routing.
for (const [file, script] of [['family-hub.html', 'partner-platform-navigation'], ['partner-platform.html', 'partner-platform']]) {
  const { window } = new JSDOM(await readFile(path.join(root, 'dist', file), 'utf8'), {
    url: 'https://example.test/' + file + '?view=giving&organization=own&partnerPreview=true',
    runScripts: 'outside-only', pretendToBeVisual: true,
  });
  let calls = 0;
  let notify;
  window.ChampionLifeAuth = {
    getSession: async () => ({ user: { id: 'participant' } }),
    client: {
      auth: { onAuthStateChange(listener) { notify = listener; } },
      rpc: async () => {
        calls++;
        return { data: [{ id: 'own', slug: 'lockliel', name: 'Test tenant', accent: '#123456' }] };
      },
    },
  };
  for (const module of ['supabase-config', 'partner-platform-access', script]) {
    window.eval(await readFile(path.join(root, 'dist/assets/js', module + '.js'), 'utf8'));
  }
  await new Promise(resolve => setTimeout(resolve, 0));
  const doc = window.document;
  if (file === 'family-hub.html') {
    assert.equal(doc.querySelector('[data-partner-navigation] a').getAttribute('href'), '/partner-platform.html');
    doc.getElementById('family-refresh').click();
  } else {
    assert.equal(doc.querySelector('main').style.getPropertyValue('--tenant-accent'), '#123456');
    assert.equal(doc.querySelector('.partner-header').hasAttribute('data-tenant-slug'), false);
    assert.equal(doc.querySelector('nav a').getAttribute('href'), '/partner-platform.html?view=courses');
    notify('TOKEN_REFRESHED');
    notify('SIGNED_IN', { user: { id: 'participant' } });
  }
  doc.dispatchEvent(new window.Event('visibilitychange'));
  await new Promise(resolve => setTimeout(resolve, 0));
  assert.equal(calls, 1, file + ' should keep existing access checks');
  window.close();
}
await buildSite({ root, env: { CONTEXT: 'deploy-preview' } });
await assertNoPartnerPreview();
assert.deepEqual(await inventory(path.join(root, 'dist')), [...manifest, '_headers', 'robots.txt'].sort());
// Check the original color artwork in the published build, separate from thermal labels.
const { screenLogos } = roomConfiguration.window.ClassroomCheckinTenantArtwork['champion-life'];
for (const [key, checksum] of Object.entries({
  crown: '7c86029e241adef5f6ee8684205bbd7cd92c1ad44e37d8980369cce177348a03',
  lion: 'efa157bbe3daa81cc498d060ef27497c8ae9e7f17b1f23dd0b2b174fcc5853b7',
})) {
  const bytes = await readFile(path.join(root, 'dist', screenLogos[key]));
  assert.equal(createHash('sha256').update(bytes).digest('hex'), checksum, screenLogos[key]);
}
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

const kidsPreview = await buildSite({ root, env: {
  CONTEXT: 'deploy-preview', NETLIFY: 'true', HEAD: 'codex/gp-kids-checkin-full-build-20261206',
  DEPLOY_PRIME_URL: 'https://deploy-preview-218--championlifechurch.netlify.app'
} });
assert.equal(kidsPreview.backend, 'isolated-preview');
await assertNoPartnerPreview();
assert.match(await readFile(path.join(root, 'dist', configPath), 'utf8'), /https:\/\/eoaewbocjejdiljemoht\.supabase\.co/);
assert.deepEqual(await inventory(path.join(root, 'dist')), [
  ...manifest, '_headers', 'robots.txt', 'discipleship-login.html', 'staff-finish-signup.html', 'assets/js/staff-finish-signup.js',
].sort());
const checkInPreview = await readFile(path.join(root, 'dist/staff-classroom-check-in.html'), 'utf8');
assert.match(checkInPreview, /id="classroom-sign-in"[^>]+href="staff-finish-signup\.html"/);
assert.match(await readFile(path.join(root, 'dist/discipleship-login.html'), 'utf8'), /Sign in to Kids Check-In/);
const kidsRedirects = await readFile(path.join(root, 'dist/_redirects'), 'utf8');
assert.doesNotMatch(kidsRedirects, /^\/(?:discipleship-login|staff-finish-signup)(?:\.html|\/)?\s+\/tenant-account-legacy\.html/m);
assert.match(kidsRedirects, /^\/staff-finish-signup \/staff-finish-signup\.html 200$/m);
assert.match(kidsRedirects, /^\/staff-finish-signup\/ \/staff-finish-signup\.html 200$/m);
const passwordHeaders = await readFile(path.join(root, 'dist/_headers'), 'utf8');
assert.match(passwordHeaders, /\/staff-finish-signup\.html\n  Cache-Control: no-store\n  Referrer-Policy: no-referrer\n/);
assert.match(passwordHeaders, /\/staff-finish-signup\n  Cache-Control: no-store\n  Referrer-Policy: no-referrer\n/);

// The hosted Partner binding belongs to exactly one branch / Netlify origin pair.
const partnerEnv = {
  CONTEXT: 'deploy-preview', NETLIFY: 'true', HEAD: 'codex/gp-partner-proof-20261216',
  DEPLOY_PRIME_URL: 'https://deploy-preview-242--championlifechurch.netlify.app',
  COMMIT_REF: 'a'.repeat(40),
};
const partnerBuild = await buildSite({ root, env: partnerEnv });
assert.equal(partnerBuild.backend, 'isolated-preview');
for (const file of ['family-hub.html', 'partner-platform.html']) {
  assert.deepEqual(await readFile(path.join(root, 'dist', file)), await readFile(path.join(root, file)), file);
}
for (const slug of ['remnant-nation', 'lockliel']) {
  const entry = await readFile(path.join(root, 'dist', 'tenants', slug, 'partner-platform.html'), 'utf8');
  assert.match(entry, /tenant-partner-entry\.js/);
  assert.doesNotMatch(entry, /src="\/assets\/js\/partner-platform\.js"/);
}
for (const file of ['tenant-intake.html', 'assets/js/tenant-intake.js', 'assets/js/tenant-partner-entry.js', 'assets/js/tenant-preview-brand.js']) {
  assert((await inventory(path.join(root, 'dist'))).includes(file));
}
const partnerConfig = await readFile(path.join(root, 'dist', configPath), 'utf8');
const partnerTargets = JSON.parse(await readFile(path.join(root, 'config/platform/acceptance-targets.json'), 'utf8'));
assert.equal(partnerConfig, previewScript({
  url: 'https://nlntehumnadomoianqxx.supabase.co',
  publishableKey: partnerTargets.previewBuilds[partnerEnv.HEAD].publishableKey,
  outreachSiteKey: '1x00000000000000000000AA',
  partnerPreview: {
    accents: { 'remnant-nation': '#784434', lockliel: '#34564b' },
    revision: partnerEnv.COMMIT_REF,
  },
}));
for (const override of [{ CONTEXT: 'branch-deploy' }, { NETLIFY: '' }, { HEAD: 'another-branch' }]) {
  const rejected = await buildSite({ root, env: { ...partnerEnv, ...override } });
  assert.equal(rejected.backend, 'blocked');
  await assertNoPartnerPreview();
  const rejectedFiles = await inventory(path.join(root, 'dist'));
  assert(!rejectedFiles.includes('tenant-intake.html'));
  assert(!rejectedFiles.some(file => file.startsWith('tenants/') || file.endsWith('tenant-partner-entry.js') || file.endsWith('tenant-preview-brand.js')));
  assert.equal(await readFile(path.join(root, 'dist', configPath), 'utf8'), blocked);
}

// Even a copied preview URL must not bind either to the #218 account project.
for (const branch of ['codex/gp-family-hub-combined-20261215', 'codex/gp-partner-proof-20261216']) {
  const walkthrough = await buildSite({ root, env: {
    CONTEXT: 'deploy-preview', NETLIFY: 'true', HEAD: branch,
    DEPLOY_PRIME_URL: 'https://deploy-preview-218--championlifechurch.netlify.app',
  } });
  assert.equal(walkthrough.backend, 'blocked');
  await assertNoPartnerPreview();
  assert.equal(await readFile(path.join(root, 'dist', configPath), 'utf8'), blocked);
  assert.equal(await readFile(path.join(root, 'dist/_redirects'), 'utf8'), kidsRedirects);
  assert.equal(await readFile(path.join(root, 'dist/_headers'), 'utf8'), passwordHeaders);
  assert.equal(await readFile(path.join(root, 'dist/staff-classroom-check-in.html'), 'utf8'), checkInPreview);
}

// Hostile/unlisted files stay out, invalid manifests and symlinks cannot escape the root.
const fixture = await mkdtemp(path.join(os.tmpdir(), 'champion-site-build-'));
try {
  await mkdir(path.join(fixture, 'tools/site-build'), { recursive: true });
  await mkdir(path.join(fixture, 'assets/js'), { recursive: true });
  await writeFile(path.join(fixture, configPath), source);
  await writeFile(path.join(fixture, '.env'), 'PRIVATE_SENTINEL');
  await mkdir(path.join(fixture,'config/platform'),{recursive:true});
  const targetsFile = path.join(fixture, 'config/platform/acceptance-targets.json');
  const denied = ['exdocjbmylgxssanymjk', 'bkbmjisprwmkptywtmih', 'niyovbgoalulzkhbvebt'];
  await writeFile(targetsFile, JSON.stringify({ denied, branches: {} }));
  const manifestFile = path.join(fixture, 'tools/site-build/public-files.json');
  await writeFile(manifestFile, JSON.stringify([configPath]));
  for (const context of ['deploy-preview', 'branch-deploy']) for(const accepted of [valid,minimal]) {
    const result = await buildSite({ root: fixture, env: { CONTEXT: context, ...accepted } });
    assert.equal(result.backend, 'blocked', 'unregistered preview branches never inherit old shared targets');
    assert(!(await readFile(path.join(fixture, 'dist', configPath), 'utf8')).includes(production.url));
  }
  const branch = 'codex/isolated-hosted-proof';
  const previewRef = 'aaaaaaaaaaaaaaaaaaaa';
  const previewUrl = `https://${previewRef}.supabase.co`;
  const origin = 'https://deploy-preview-123--championlifechurch.netlify.app';
  const publishableKey = 'sb_publishable_isolated_test';
  const targets = { denied, branches: { [branch]: previewRef }, previewBuilds: { [branch]: { origin, publishableKey } } };
  await writeFile(targetsFile, JSON.stringify(targets));
  const hosted = { ...valid, CONTEXT: 'deploy-preview', NETLIFY: 'true', HEAD: branch, BRANCH: 'main', DEPLOY_PRIME_URL: origin };
  const accepted = await buildSite({ root: fixture, env: hosted });
  assert.equal(accepted.backend, 'isolated-preview');
  const isolatedConfig = await readFile(path.join(fixture, 'dist', configPath), 'utf8');
  assert.deepEqual(isolatedConfig, previewScript({ url: previewUrl, publishableKey, outreachSiteKey: '1x00000000000000000000AA' }));
  for (const overrides of [
    { CONTEXT: 'branch-deploy' },
    { HEAD: 'another-branch', BRANCH: branch },
    { NETLIFY: 'false' },
    { DEPLOY_PRIME_URL: undefined },
    { DEPLOY_PRIME_URL: 'https://deploy-preview-124--championlifechurch.netlify.app' },
    { DEPLOY_PRIME_URL: 'https://deploy-preview-123--other-site.netlify.app' }
  ]) {
    const env = { ...hosted, CHAMPION_PREVIEW_SUPABASE_URL: previewUrl, CHAMPION_PREVIEW_SUPABASE_PUBLISHABLE_KEY: publishableKey, ...overrides };
    assert.equal((await buildSite({ root: fixture, env })).backend, 'blocked');
  }
  const unchanged = await buildSite({ root: fixture, env: { ...hosted, CONTEXT: 'production' } });
  assert.equal(unchanged.backend, 'unchanged-production-default');
  assert.equal(await readFile(path.join(fixture, 'dist', configPath), 'utf8'), source);
  for (const configuredKey of [production.publishableKey, 'sb_secret_never_publish', [publishableKey]]) {
    await writeFile(targetsFile, JSON.stringify({ ...targets, previewBuilds: { [branch]: { origin, publishableKey: configuredKey } } }));
    assert.equal((await buildSite({ root: fixture, env: hosted })).backend, 'blocked');
  }
  await writeFile(targetsFile, JSON.stringify({ ...targets, branches: { [branch]: denied[0] } }));
  assert.equal((await buildSite({ root: fixture, env: hosted })).backend, 'blocked');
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
console.log('PASS site build: public artifact equality/exclusions, production defaults, preview isolation, unsafe keys/hosts, visible blocked state, no-client guard and symlink rejection');
