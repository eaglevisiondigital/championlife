import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { provisionPreviewTenant } from '../platform/provision-preview-tenant.mjs';

const root = new URL('../../', import.meta.url);
const html = readFileSync(new URL('tenant-owner-invite.html', root), 'utf8');
const script = readFileSync(new URL('assets/js/tenant-owner-invite.js', root), 'utf8');
const frontend = 'http://127.0.0.1:4177';
const backend = 'http://127.0.0.1:55481';
const organizationId = '12fe5678-1234-1234-1234-123456789abc';
const owner = { id: 'synthetic-owner', email: 'owner@harborlight.example' };
const configuration = {
  organization_id: organizationId, name: 'Harborlight Fellowship', brand_color: '#17344c',
  giving_label: 'Giving setup pending', revision: 1, payments_enabled: false, can_manage: true
};
const args = {
  'site-origin': frontend, slug: 'harborlight', name: configuration.name, kind: 'church',
  'owner-email': owner.email.toUpperCase(), 'owner-first-name': 'Alex', 'owner-last-name': 'Example',
  'brand-color': configuration.brand_color, 'giving-label': configuration.giving_label
};
const jwt = extra => `eyJhbGciOiJIUzI1NiJ9.${Buffer.from(JSON.stringify({ iss: 'supabase', role: 'service_role', ...extra })).toString('base64url')}.local-fixture-signature`;
const serviceKey = jwt();
const configScript = url => `window.CHAMPION_LIFE_SUPABASE = ${JSON.stringify({ url, publishableKey: 'sb_publishable_fixture', tenantPreview: true })};`;
const requests = [];
const request = async (url, options) => {
  requests.push({ url, options });
  if (url.endsWith('/supabase-config.js')) return new Response(configScript(backend));
  if (url.endsWith('/tenant-owner-invite.html')) return new Response(html);
  return Response.json({ organization_id: organizationId, slug: args.slug, invite_expires_at: '2026-12-05T18:00:00Z' });
};

await assert.rejects(provisionPreviewTenant({ ...args, 'site-origin': 'https://championlifechurch.netlify.app' }, serviceKey, request), /local proof server/);
await assert.rejects(provisionPreviewTenant(args, jwt({ ref: 'example-project-ref' }), request), /local Supabase service-role JWT/);
assert.equal(requests.length, 0);
await assert.rejects(provisionPreviewTenant(args, serviceKey, async () => new Response(configScript('https://some-project.supabase.co'))), /isolated local tenant preview/);

const invitation = await provisionPreviewTenant(args, serviceKey, request);
const token = new URL(invitation.invite_url).hash.replace('#token=', '');
assert.match(token, /^[a-f0-9]{64}$/);
assert.equal(requests.length, 3);
assert.ok(requests.every(call => call.options.redirect === 'error'));
assert.ok(requests.slice(0, 2).every(call => !call.options.headers));
const mutation = requests[2];
assert.equal(mutation.url, `${backend}/rest/v1/rpc/provision_tenant`);
assert.equal(mutation.options.headers.Authorization, `Bearer ${serviceKey}`);
assert.equal(JSON.parse(mutation.options.body).p_owner_email, owner.email);
assert.equal(JSON.parse(mutation.options.body).p_token_hash, createHash('sha256').update(token).digest('hex'));
assert.ok(!mutation.options.body.includes(token));

const configuredOwner = Object.fromEntries(Object.entries(args).filter(([key]) => key === 'site-origin' || key.startsWith('owner-')));
await assert.rejects(provisionPreviewTenant({ ...configuredOwner, site: 'missing' }, serviceKey, request), /Choose a tenant slug/);
await assert.rejects(provisionPreviewTenant({ ...configuredOwner, site: 'lockliel', slug: 'overridden' }, serviceKey, request), /either --site or explicit/);
for (const [slug, name, kind] of [['remnant-nation', 'Remnant Nation', 'church'], ['lockliel', 'LOCKLIEL', 'ministry']]) {
  const site = { ...configuredOwner, site: slug };
  const sitePath = `/tenants/${slug}/`;
  const actions = [];
  let failValueSetup = slug === 'remnant-nation';
  await assert.rejects(provisionPreviewTenant(site, serviceKey, (url, options) => {
    assert(!url.includes('/rpc/'));
    return url.endsWith(sitePath) ? new Response('', { status: 404 }) : request(url, options);
  }), /Build and serve the selected tenant/);
  const requestSite = (url, options) => {
    if (url.endsWith(sitePath)) return new Response(`<body data-tenant-slug="${slug}">`);
    if (!url.includes('/rpc/')) return request(url, options);
    const payload = JSON.parse(options.body);
    const action = url.split('/').at(-1);
    actions.push(action);
    if (action === 'configure_partner_preview_content') {
      assert.deepEqual(payload, {
        p_org: organizationId,
        p_video: 'getting-a-grip-on-the-basics',
        p_books: [
          { id: 'how-to-pray-for-our-nation', study: true },
          { id: 'healed-is-who-you-are', study: true },
          { id: 'love-is-who-you-are', study: false },
          { id: 'developing-the-mindset-of-a-champion', study: true }
        ]
      });
      return new Response(null, { status: 204 });
    }
    if (action === 'configure_partner_preview_value_adds') {
      assert.deepEqual(payload, {
        p_org: organizationId, p_views: ['prayer-zoom', 'prayer-covering', 'fruit-report']
      });
      return new Response(null, { status: failValueSetup ? 503 : 204 });
    }
    assert.equal(action, 'provision_tenant');
    assert.equal(payload.p_slug, slug);
    assert.equal(payload.p_name, name);
    assert.equal(payload.p_kind, kind);
    assert.equal(payload.p_giving_label, `${name} Quick Giving`);
    assert.equal(payload.p_owner_email, owner.email);
    return Response.json({ organization_id: organizationId, slug, invite_expires_at: '2026-12-05T18:00:00Z' });
  };
  if (failValueSetup) {
    await assert.rejects(provisionPreviewTenant(site, serviceKey, requestSite), /Partner preview setup failed \(HTTP 503\)/);
    assert.deepEqual(actions.splice(0), [
      'provision_tenant', 'configure_partner_preview_content', 'configure_partner_preview_value_adds'
    ]);
    failValueSetup = false;
  }
  const result = await provisionPreviewTenant(site, serviceKey, requestSite);
  assert.equal(result.slug, slug);
  assert.deepEqual(actions, slug === 'remnant-nation'
    ? ['provision_tenant', 'configure_partner_preview_content', 'configure_partner_preview_value_adds']
    : ['provision_tenant']);
}

const tick = () => new Promise(resolve => setImmediate(resolve));
async function browser(url, { user = owner, storedToken, outsidePreview = false, canManage = true } = {}) {
  const dom = new JSDOM(html, { runScripts: 'outside-only', url });
  const { window } = dom;
  const element = name => window.document.getElementById('tenant-' + name);
  const calls = [];
  let authChanged;
  if (storedToken) window.sessionStorage.setItem('global-propel-owner-invitation', storedToken);
  window.CHAMPION_LIFE_SUPABASE = { tenantPreview: !outsidePreview };
  window.ChampionLifeAuth = { client: {
    auth: {
      getUser: async () => ({ data: { user } }),
      onAuthStateChange: callback => { authChanged = callback; }
    },
    rpc: async (name, params) => {
      calls.push({ name, params });
      if (name === 'claim_tenant_owner') return { data: { organization_id: organizationId } };
      if (name === 'tenant_configuration') return { data: { ...configuration, can_manage: canManage, ...params.p_changes } };
      throw Error('Unexpected RPC');
    }
  } };
  window.eval(script);
  await tick();
  return { dom, window, element, calls, signOut() { user = null; authChanged('SIGNED_OUT', null); } };
}

const anonymous = await browser(invitation.invite_url, { user: null });
assert.equal(anonymous.window.location.hash, '');
assert.equal(anonymous.window.sessionStorage.getItem('global-propel-owner-invitation'), token);
assert.equal(anonymous.element('sign-in').hidden, false);
assert.equal(new URL(anonymous.element('sign-in').href).searchParams.get('next'), '/tenant-owner-invite.html');
assert.equal(anonymous.calls.length, 0);
anonymous.dom.window.close();

const signedIn = await browser(`${frontend}/tenant-owner-invite.html`, { storedToken: token });
assert.equal(signedIn.element('email').textContent, owner.email);
signedIn.element('accept').click();
await tick();
assert.equal(signedIn.calls[0].params.p_token, token);
assert.equal(signedIn.window.sessionStorage.getItem('global-propel-owner-invitation'), null);
assert.equal(signedIn.element('settings').hidden, false);
assert.equal(signedIn.element('giving-status').textContent, 'Payments are disabled.');
assert.equal(new URL(signedIn.element('people').href).searchParams.get('org'), organizationId);
signedIn.element('name').value = 'Harborlight Community';
signedIn.element('settings').dispatchEvent(new signedIn.window.Event('submit', { cancelable: true }));
await tick();
assert.equal(signedIn.calls[2].params.p_revision, 1);
assert.equal(signedIn.calls[2].params.p_changes.name, 'Harborlight Community');
assert.equal(signedIn.element('title').textContent, 'Harborlight Community');
signedIn.signOut();
assert.equal(signedIn.element('settings').hidden, true);
assert.equal(signedIn.element('name').value, '');
signedIn.dom.window.close();

const settingsUrl = `${frontend}/tenant-owner-invite.html?organization=${organizationId}`;
const reader = await browser(settingsUrl, { canManage: false });
assert.equal(reader.element('settings').hidden, false);
assert.equal(reader.element('save').hidden, true);
assert.equal(reader.element('name').readOnly, true);
reader.element('settings').dispatchEvent(new reader.window.Event('submit', { cancelable: true }));
await tick();
assert.equal(reader.calls.length, 1);
reader.dom.window.close();

const productionConfig = await browser(settingsUrl, { outsidePreview: true });
assert.equal(productionConfig.calls.length, 0);
assert.equal(productionConfig.element('settings').hidden, true);
productionConfig.dom.window.close();

console.log('Tenant owner entry checks passed for preview pinning, token handling, signed-in settings and read-only access.');
