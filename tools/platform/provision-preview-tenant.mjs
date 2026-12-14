import { createHash, randomBytes } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { isTenantPreviewLoopbackUrl, isTenantPreviewBrowserKey } from '../site-build/build.mjs';

const invitePath = '/tenant-owner-invite.html';
const uuidPattern = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const keys = ['site-origin', 'slug', 'name', 'kind', 'owner-email', 'owner-first-name', 'owner-last-name', 'brand-color', 'giving-label'];
const siteIdentityKeys = ['slug', 'name', 'kind', 'brand-color', 'giving-label'];

function credentials(key) {
  if (typeof key === 'string' && key.length <= 4096 && /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(key)) {
    try {
      const [encodedHeader, encodedClaims] = key.split('.');
      const { alg } = JSON.parse(Buffer.from(encodedHeader, 'base64url'));
      const claims = JSON.parse(Buffer.from(encodedClaims, 'base64url'));
      if (alg === 'HS256' && claims.role === 'service_role' &&
          ['supabase', 'supabase-demo'].includes(claims.iss) && !Object.hasOwn(claims, 'ref')) {
        return { apikey: key, Authorization: `Bearer ${key}` };
      }
    } catch (_) {}
  }
  throw Error('Set CHAMPION_TENANT_LOCAL_SERVICE_ROLE_KEY to the local Supabase service-role JWT.');
}

async function verifyPreview(origin, request) {
  const config = await request(origin + '/assets/js/supabase-config.js', { redirect: 'error', cache: 'no-store' });
  if (!config.ok) throw Error('Supabase configuration is unavailable on the preview origin.');
  // Read the generated assignment as JSON. Source files, fallbacks and redirects fail closed.
  const match = /^window\.CHAMPION_LIFE_SUPABASE = (.+);$/m.exec(await config.text());
  let settings;
  try { settings = JSON.parse(match?.[1]); } catch (_) {}
  if (settings?.tenantPreview !== true || !isTenantPreviewLoopbackUrl(settings.url) ||
      !isTenantPreviewBrowserKey(settings.publishableKey)) {
    throw Error('The frontend must use the isolated local tenant preview build.');
  }
  const page = await request(origin + invitePath, { redirect: 'error', cache: 'no-store' });
  if (!page.ok || !(await page.text()).includes('src="assets/js/tenant-owner-invite.js"')) {
    throw Error('The preview does not contain the owner invitation route.');
  }
  return settings.url;
}

export async function provisionPreviewTenant(values, serviceKey, request = fetch) {
  const options = Object.fromEntries(keys.map(key => [key, values[key]?.trim()]));
  let partnerContent;
  if (values.site !== undefined) {
    if (siteIdentityKeys.some(key => options[key] !== undefined)) {
      throw Error('Use either --site or explicit tenant identity options.');
    }
    const { readTenantPreviewSites } = await import('../site-build/tenant-preview-sites.mjs');
    const site = (await readTenantPreviewSites()).get(values.site);
    if (!site) throw Error('Choose a tenant slug from config/platform/tenant-preview-sites.json.');
    Object.assign(options, {
      slug: site.slug, name: site.name, kind: site.kind, 'brand-color': site.brandColor,
      'giving-label': site.givingLabel
    });
    partnerContent = site.partnerContent;
  }
  if (keys.some(key => !options[key])) throw Error('Supply all tenant and owner options. Use --help for the command syntax.');
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(options.slug) || options.slug.length > 63 ||
      !['church', 'ministry'].includes(options.kind) || !/^#[a-fA-F0-9]{6}$/.test(options['brand-color']) ||
      options.name.length > 150 || options['owner-first-name'].length > 100 || options['owner-last-name'].length > 100 ||
      options['owner-first-name'].length + options['owner-last-name'].length + 1 > 150 ||
      options['owner-email'].length > 320 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(options['owner-email']) ||
      options['giving-label'].length > 100) {
    throw Error('Use a lowercase hyphenated slug, a church or ministry kind, a valid owner email, and a hex brand color.');
  }
  const origin = options['site-origin'];
  if (!isTenantPreviewLoopbackUrl(origin)) throw Error('Use a local proof server at http://127.0.0.1:<port>.');
  const headers = credentials(serviceKey);
  const previewDatabase = await verifyPreview(origin, request);
  if (values.site !== undefined) {
    const page = await request(`${origin}/tenants/${options.slug}/`, { redirect: 'error', cache: 'no-store' });
    if (!page.ok || !(await page.text()).includes(`data-tenant-slug="${options.slug}"`)) {
      throw Error('Build and serve the selected tenant’s preview site before provisioning it.');
    }
  }

  const token = randomBytes(32).toString('hex');
  const response = await request(previewDatabase + '/rest/v1/rpc/provision_tenant', {
    method: 'POST',
    redirect: 'error',
    headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      p_slug: options.slug,
      p_name: options.name,
      p_kind: options.kind,
      p_owner_email: options['owner-email'].toLowerCase(),
      p_owner_first_name: options['owner-first-name'],
      p_owner_last_name: options['owner-last-name'],
      p_token_hash: createHash('sha256').update(token).digest('hex'),
      p_brand_color: options['brand-color'].toLowerCase(),
      p_giving_label: options['giving-label']
    })
  });
  if (!response.ok) {
    throw Error(`Preview provisioning failed (HTTP ${response.status}). Check the preview migration and whether that slug is already provisioned.`);
  }
  const result = await response.json();
  if (!uuidPattern.test(result?.organization_id) || result.slug !== options.slug ||
      !Number.isFinite(Date.parse(result.invite_expires_at))) {
    throw Error('The preview returned an unexpected result. Check its pending invitation before retrying.');
  }
  if (partnerContent) {
    const books = new Map(partnerContent.books.map(({ id }) => [id, false]));
    for (const { id } of partnerContent.studies) books.set(id, true);
    const setup = [
      ['configure_partner_preview_content', {
        p_video: partnerContent.videoCourse,
        p_books: [...books].map(([id, study]) => ({ id, study }))
      }],
      ['configure_partner_preview_value_adds', { p_views: partnerContent.valueAdds }]
    ];
    for (const [rpc, payload] of setup) {
      const response = await request(`${previewDatabase}/rest/v1/rpc/${rpc}`, {
        method: 'POST', redirect: 'error',
        headers: { ...headers, 'Content-Type': 'application/json' },
        body: JSON.stringify({ p_org: result.organization_id, ...payload })
      });
      if (!response.ok) throw Error(`Partner preview setup failed (HTTP ${response.status}). Apply the local preview migrations and retry provisioning.`);
    }
  }
  return {
    organization_id: result.organization_id,
    slug: result.slug,
    invite_expires_at: result.invite_expires_at,
    invite_url: `${origin}${invitePath}#token=${token}`
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const options = Object.fromEntries(keys.map(key => [key, { type: 'string' }]));
    const { values } = parseArgs({ options: { ...options, site: { type: 'string' }, help: { type: 'boolean' } } });
    if (values.help) {
      console.log('Creates a tenant on the local proof stack and prints a private, expiring owner invitation.');
      console.log('Configured site: node tools/platform/provision-preview-tenant.mjs --site <slug> --site-origin <loopback-origin> --owner-email <email> --owner-first-name <name> --owner-last-name <name>');
      console.log(`Usage: node tools/platform/provision-preview-tenant.mjs ${keys.map(key => `--${key} <value>`).join(' ')}`);
    } else {
      const result = await provisionPreviewTenant(values, process.env.CHAMPION_TENANT_LOCAL_SERVICE_ROLE_KEY);
      console.log(JSON.stringify(result, null, 2));
    }
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
