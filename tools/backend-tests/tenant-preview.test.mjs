import assert from 'node:assert/strict';
import { once } from 'node:events';
import { cp, mkdtemp, readFile, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { JSDOM } from 'jsdom';
import { createTenantPreviewServer } from '../platform/serve-tenant-preview.mjs';
import { buildSite, isTenantPreviewBrowserKey, readTenantPreviewAssets } from '../site-build/build.mjs';
import { tenantSitesPath } from '../site-build/tenant-preview-sites.mjs';

const repository = fileURLToPath(new URL('../../', import.meta.url));
const source = file => readFile(path.join(repository, file), 'utf8');
const configPath = 'assets/js/supabase-config.js';
const manifestPath = 'tools/site-build/tenant-preview-files.json';
const files = await readTenantPreviewAssets(repository);
const productionFiles = JSON.parse(await source('tools/site-build/public-files.json'));
const production = { window: {} };
vm.runInNewContext(await source(configPath), production);

async function verifyPreviewLogin(root, output, artifact) {
  const server = await createTenantPreviewServer({ root });
  try {
    server.listen(0, '127.0.0.1');
    await once(server, 'listening');
    const origin = `http://127.0.0.1:${server.address().port}`;
    const account = '/account/champion-life';
    const pages = [
      [`${account}/sign-in`, 'tenant-account-sign-in.html'],
      [`${account}/finish`, 'tenant-account-finish.html'],
      [`${account}/finish/sowgo`, 'tenant-account-finish.html'],
      [`${account}/home`, 'tenant-account-home.html'],
      ['/discipleship-login', 'tenant-account-legacy.html'],
      ['/discipleship-login.html', 'tenant-account-legacy.html'],
      ['/outreach-login.html', 'tenant-account-legacy.html'],
      ['/staff-finish-signup.html', 'tenant-account-legacy.html']
    ];
    const accents = { 'remnant-nation': '#784434', lockliel: '#34564b' };
    const settings = '/tenant-owner-invite.html?organization=22222222-2222-4222-8222-222222222222';
    for (const [route, file] of pages) {
      const response = await fetch(`${origin}${route}?` + new URLSearchParams({ next: settings }));
      assert.equal(response.status, 200, route);
      assert.match(response.headers.get('x-robots-tag'), /noindex/);
      const page = await response.text();
      if (file === 'tenant-account-sign-in.html') {
        const brandScript = '<script src="/assets/js/tenant-preview-brand.js"></script>\n';
        const brandData = ` data-partner-preview='${JSON.stringify(accents)}'`;
        assert(page.includes(brandScript));
        assert(page.includes(brandData));
        assert.equal(page.replace(brandScript, '').replace(brandData, ''), await source(file), route);
      } else assert.equal(page, await source(file), route);
    }
    await assert.rejects(readFile(path.join(output, 'discipleship-login.html')), { code: 'ENOENT' });

    const location = new URL(origin + account + '/sign-in');
    const routing = await readFile(path.join(output, 'assets/js/tenant-account-routing.js'), 'utf8');
    vm.runInNewContext(routing, { ...artifact, location, URL, URLSearchParams });
    const { sanitizeNext } = artifact.window.ChampionLifeTenantAccount;
    assert.equal(sanitizeNext(settings), settings);
    assert.equal(sanitizeNext('/staff-people.html'), '/staff-people.html');
    const signIn = await readFile(path.join(output, 'tenant-account-sign-in.html'), 'utf8');
    const brand = await readFile(path.join(output, 'assets/js/tenant-preview-brand.js'), 'utf8');
    function signInAccent(next) {
      const url = location + '?' + new URLSearchParams({ next });
      const { window } = new JSDOM(signIn, { url, runScripts: 'outside-only' });
      window.CHAMPION_LIFE_SUPABASE = artifact.window.CHAMPION_LIFE_SUPABASE;
      window.eval(routing);
      window.eval(brand);
      const accent = window.document.body.style.getPropertyValue('--sign-in-accent');
      window.close();
      return accent;
    }
    assert.equal(signInAccent('/staff-people.html'), '#007bff');
    assert.equal(signInAccent('/tenants/foreign/partner-platform.html'), '');
    for (const [slug, accent] of Object.entries(accents)) {
      const entry = '/tenants/' + slug + '/partner-platform.html';
      assert.equal(sanitizeNext(entry), entry);
      const response = await fetch(origin + entry);
      assert.equal(response.status, 200);
      assert.match(await response.text(), /tenant-partner-entry\.js/);
      assert.equal(signInAccent(entry), accent, slug);
    }
    for (const unrelated of ['/tenants/foreign/partner-platform.html', '/staff-outreach-registration.html', 'https://foreign.invalid/']) {
      assert.equal(sanitizeNext(unrelated), account + '/home');
    }
  } finally {
    if (server.listening) await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
  }
}

const preview = {
  CONTEXT: 'tenant-preview',
  TENANT_PREVIEW_SUPABASE_URL: 'http://127.0.0.1:55481',
  TENANT_PREVIEW_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_fictional_preview_only'
};
const jwtSegment = value => Buffer.from(JSON.stringify(value)).toString('base64url');
const fixtureKey = (claims, alg = 'HS256') => `${jwtSegment({ alg, typ: 'JWT' })}.${jwtSegment(claims)}.fictional`;
for (const iss of ['supabase', 'supabase-demo']) assert(isTenantPreviewBrowserKey(fixtureKey({ iss, role: 'anon' })));
for (const invalid of [
  fixtureKey({ iss: 'supabase', role: 'service_role' }),
  fixtureKey({ iss: 'supabase', role: 'anon', ref: 'hosted-project' }),
  fixtureKey({ iss: 'foreign', role: 'anon' }),
  fixtureKey({ iss: 'supabase', role: 'anon' }, 'none')
]) assert(!isTenantPreviewBrowserKey(invalid));
const fixture = await mkdtemp(path.join(os.tmpdir(), 'tenant-preview-'));
try {
  for (const file of [manifestPath, tenantSitesPath, ...files]) {
    await cp(path.join(repository, file), path.join(fixture, file));
  }
  for (const env of [
    { ...preview, NETLIFY: 'true' },
    { ...preview, TENANT_PREVIEW_SUPABASE_URL: production.window.CHAMPION_LIFE_SUPABASE.url },
    { ...preview, TENANT_PREVIEW_SUPABASE_URL: 'http://localhost:55481' },
    { ...preview, TENANT_PREVIEW_SUPABASE_URL: 'http://localhost.evil.invalid:55481' },
    { ...preview, TENANT_PREVIEW_SUPABASE_URL: 'http://127.0.0.1:65536' },
    { ...preview, TENANT_PREVIEW_SUPABASE_PUBLISHABLE_KEY: 'sb_secret_fictional_preview' },
    { ...preview, TENANT_PREVIEW_SUPABASE_PUBLISHABLE_KEY: production.window.CHAMPION_LIFE_SUPABASE.publishableKey }
  ]) await assert.rejects(buildSite({ root: fixture, env }));

  const result = await buildSite({ root: fixture, env: preview });
  assert.equal(result.backend, 'local-tenant-preview');
  assert.equal(result.output, path.join(fixture, '.supabase', 'tenant-preview'));
  const artifact = { window: {} };
  vm.runInNewContext(await readFile(path.join(result.output, configPath), 'utf8'), artifact);
  assert.equal(artifact.window.CHAMPION_LIFE_SUPABASE.url, preview.TENANT_PREVIEW_SUPABASE_URL);
  assert.equal(artifact.window.CHAMPION_LIFE_SUPABASE.tenantPreview, true);
  assert.equal(artifact.window.CHAMPION_LIFE_SUPABASE.publishableKey, preview.TENANT_PREVIEW_SUPABASE_PUBLISHABLE_KEY);
  await verifyPreviewLogin(fixture, result.output, artifact);
  assert.doesNotMatch(await readFile(path.join(result.output, 'staff-people.html'), 'utf8'), /serve-teams-staff-link/);
  const layout = await readFile(path.join(result.output, 'watch.html'), 'utf8');
  assert.match(layout, /id="worship-workspace"/);
  assert.match(layout, /id="gatherings"/);
  assert.doesNotMatch(layout, /<script|Champion Life Church/i);
  for (const route of ['checkout.html', 'give.html', 'giving-portal.html', 'staff-payment-providers.html', 'staff-outreach-registration.html']) {
    await assert.rejects(readFile(path.join(result.output, route)), { code: 'ENOENT' });
  }
  assert(!productionFiles.includes('tenant-owner-invite.html'));
  assert(!productionFiles.some(file => /^tenants\/|tenant-(?:preview-site|courses|quick-giving|watch|config)\./.test(file)));
} finally {
  await rm(fixture, { recursive: true, force: true });
}

const championLife = { id: '11111111-1111-4111-8111-111111111111', slug: 'champion-life', name: 'Champion Life Church' };
const newChurch = { id: '22222222-2222-4222-8222-222222222222', slug: 'fictional-second-tenant', name: 'Fictional Church' };
const html = await source('staff-people.html');
const [ui, people] = await Promise.all(['assets/js/outreach-staff-common.js', 'assets/js/outreach-people.js'].map(source));
const settled = () => new Promise(resolve => setTimeout(resolve, 0));

for (const [own, foreign] of [[championLife, newChurch], [newChurch, championLife]]) {
  const dom = new JSDOM(html, {
    url: `http://localhost/staff-people.html?org=${foreign.id}&person=${foreign.id}`,
    runScripts: 'outside-only'
  });
  const { window } = dom;
  const calls = [];
  const account = { id: 'fictional-owner' };
  let active = true;
  let onAuthStateChange;
  window.CHAMPION_LIFE_SUPABASE = { tenantPreview: true };
  window.ChampionLifeAuth = {
    getUser: async () => active ? account : null,
    getSession: async () => active ? { user: account } : null,
    client: {
      auth: { onAuthStateChange(listener) { onAuthStateChange = listener; } },
      async rpc(name, args) {
        calls.push({ name, args });
        if (name === 'staff_workspace_context') return {
          data: {
            organizations: [own],
            grants: ['people.read', 'staff.manage', 'households.read', 'households.manage', 'people.update',
              'dream_team.application.read', 'dream_team.application.manage'].map(permission => ({ organization_id: own.id, permission }))
          }
        };
        assert.equal(args.p_org, own.id);
        if (name === 'tenant_configuration') return { data: { organization_id: own.id, name: own.name, brand_color: '#596A91' } };
        assert.equal(name, 'people_workspace');
        const person = { id: own.id, first_name: own.name, last_name: 'Participant' };
        if (args.p_action === 'detail') {
          assert.equal(args.p_payload.person_id, own.id);
          return { data: { person } };
        }
        assert.equal(args.p_action, 'list');
        return { data: [person] };
      }
    }
  };
  window.eval(ui);
  window.eval(people);
  await settled();
  assert.equal(window.document.querySelector('#people-workspace-topbar').textContent, own.name);
  assert.equal(window.document.querySelector('select[aria-label=Organization]').value, own.id);
  assert(window.document.querySelector('#outreach-people').textContent.includes(own.name));
  assert(!window.document.body.textContent.includes(foreign.name));
  assert(calls.some(call => call.name === 'people_workspace'));
  assert(!calls.some(call => call.args?.p_org === foreign.id || call.args?.p_action === 'detail'));
  assert(window.document.querySelector('#people-outreach-link').hidden);
  const personRoot = window.document.querySelector('#outreach-people');
  assert(!personRoot.textContent.includes('Member Intake'));
  assert(!personRoot.textContent.includes('Dream Team Applications'));
  [...personRoot.querySelectorAll('button')].find(button => button.textContent === 'Review Person & Follow-Up').click();
  await settled();
  assert(calls.some(call => call.name === 'people_workspace' && call.args.p_action === 'detail'));
  assert(!personRoot.textContent.includes('Serving Schedule'));
  assert(!personRoot.textContent.includes('Refresh Member Information'));
  assert(!personRoot.textContent.includes('Dream Team Applications'));
  const settings = window.document.querySelector('#tenant-settings-link');
  assert.equal(settings.hidden, own === championLife);
  if (!settings.hidden) {
    assert.equal(new URL(settings.href).searchParams.get('organization'), own.id);
    assert.equal(window.document.querySelector('#people-workspace-brand').style.getPropertyValue('--tenant-brand-color'), '#596A91');
  }

  active = false;
  onAuthStateChange('SIGNED_OUT', null);
  assert(!window.document.body.textContent.includes(own.name));
  assert(settings.hidden);
  await settled();
  window.close();
}
console.log('PASS tenant preview build limits, two-way People scope and branding, and session retirement');
