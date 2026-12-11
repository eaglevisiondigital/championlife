import { access, readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { resolve, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { isTenantPreviewBrowserKey, isTenantPreviewLoopbackUrl, readTenantPreviewAssets } from '../site-build/build.mjs';
import { readTenantPreviewSites } from '../site-build/tenant-preview-sites.mjs';
import { createTenantPreviewServer } from './serve-tenant-preview.mjs';

const repository = fileURLToPath(new URL('../../', import.meta.url));
const configPath = '/assets/js/supabase-config.js';
const backendPrefix = '/_preview_supabase';
const contextRpc = '/rest/v1/rpc/partner_platform_context';
const partnerRpcs = new Set([
  'partner_platform_context', 'partner_course_catalog', 'partner_grip_lesson', 'partner_book', 'partner_shelf_book',
  'partner_study_state', 'partner_study_share', 'partner_value_add', 'partner_book_review',
  'partner_study_review_state', 'partner_study_review_share',
].map(name => `/rest/v1/rpc/${name}`));
const authMethods = new Map([
  ['/auth/v1/otp', 'POST'], ['/auth/v1/verify', 'POST'], ['/auth/v1/token', 'POST'],
  ['/auth/v1/user', 'GET'], ['/auth/v1/logout', 'POST'],
]);
const partnerAssets = [
  /^assets\/css\/(?:partner-|tenant-|grip-course\.css$|styles)/,
  /^assets\/js\/(?:partner-|tenant-courses\.js$|grip-course\.js$|champion-life-auth\.js$)/,
  /^assets\/downloads\/grip\//,
  /^worship\//,
];
const headers = {
  'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow',
  'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer',
};

function send(response, status, body = '', type = 'text/plain; charset=utf-8') {
  response.writeHead(status, { ...headers, 'Content-Type': type }).end(body);
}

function isAccountBearer(value) {
  try {
    const payload = /^Bearer [\w-]+\.([\w-]+)\.[\w-]+$/.exec(value)?.[1];
    return JSON.parse(Buffer.from(payload, 'base64url')).role === 'authenticated';
  } catch {
    return false;
  }
}

async function jsonRequest(request) {
  const chunks = [];
  let bytes = 0;
  for await (const chunk of request.iterator({ destroyOnReturn: false })) {
    bytes += chunk.length;
    if (bytes > 128 * 1024) throw new Error('Preview request too large');
    chunks.push(chunk);
  }
  const input = bytes ? JSON.parse(Buffer.concat(chunks)) : {};
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new Error('Expected a JSON object');
  return input;
}

export async function createPartnerTenantPreviewServer({
  root = repository, siteSlug, organizationId, port = 4177, hostedOrigin, accountEmails = [],
} = {}) {
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Use a port from 1 to 65535.');
  const local = new URL(`http://127.0.0.1:${port}`);
  const origin = hostedOrigin ? new URL(hostedOrigin) : local;
  if (hostedOrigin && (origin.protocol !== 'https:' || ![origin.origin, `${origin.origin}/`].includes(hostedOrigin))) {
    throw new Error('Supply the exact authenticated Cloud HTTP preview origin.');
  }
  if (!/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(organizationId)) {
    throw new Error('Supply the selected preview organization UUID.');
  }
  if (!accountEmails.length || !accountEmails.every(email => /^[\w.+-]+@[a-z0-9.-]+\.test$/i.test(email))) {
    throw new Error('Supply the disposable preview account email addresses under .test.');
  }
  const emails = new Set(accountEmails.map(email => email.toLowerCase()));
  const sites = await readTenantPreviewSites(root);
  if (!sites.get(siteSlug)?.partnerContent) throw new Error('Choose a site with Partner Platform preview content.');
  const tenantPath = `/tenants/${siteSlug}`;
  const output = join(root, '.supabase', 'tenant-preview');
  await access(join(output, tenantPath.slice(1), 'partner-platform.html'));
  const source = await readFile(join(output, configPath.slice(1)), 'utf8');
  const config = JSON.parse(/^window\.CHAMPION_LIFE_SUPABASE = (.*);$/m.exec(source)?.[1] || 'null');
  if (config?.tenantPreview !== true || !isTenantPreviewLoopbackUrl(config.url) ||
      !isTenantPreviewBrowserKey(config.publishableKey)) {
    throw new Error('Build the isolated tenant preview against a loopback backend first.');
  }
  const { url: backendUrl, publishableKey } = config;
  const configScript = `window.CHAMPION_LIFE_SUPABASE = ${JSON.stringify({
    tenantPreview: true, url: `${origin.origin}${backendPrefix}`, publishableKey,
  })};\n`;
  const partnerLogin = await readFile(join(output, 'partner-resources/discipleship-login.html'));
  const staticPaths = new Set(['/robots.txt']);
  for (const file of await readTenantPreviewAssets(root)) {
    if (partnerAssets.some(pattern => pattern.test(file))) staticPaths.add(`/${file}`);
    if (/^getting-a-grip(?:-\d+)?\.html$/.test(file)) staticPaths.add(`/partner-resources/${file}`);
  }
  const tenantServer = await createTenantPreviewServer({ root });
  const [serveStatic] = tenantServer.listeners('request');

  async function relay(request, response, pathname, query) {
    const rpc = partnerRpcs.has(pathname);
    const method = rpc ? 'POST' : authMethods.get(pathname);
    if (!method || request.method !== method) return send(response, 404, 'Preview endpoint unavailable');
    if ((request.headers.origin && request.headers.origin !== origin.origin) || request.headers.apikey !== publishableKey) {
      return send(response, 403, 'Preview request unavailable');
    }
    const authorization = request.headers.authorization;
    const accountBearer = isAccountBearer(authorization);
    if ((rpc && !accountBearer) || (authorization && authorization !== `Bearer ${publishableKey}` && !accountBearer)) {
      return send(response, 403, 'Preview account required');
    }
    let body = method === 'POST' ? await jsonRequest(request) : undefined;
    if (rpc && pathname !== contextRpc && body.p_org !== organizationId) {
      return send(response, 403, 'Preview organization unavailable');
    }
    const grant = query.get('grant_type');
    if (pathname === '/auth/v1/token' && !['password', 'refresh_token'].includes(grant)) {
      return send(response, 403, 'Preview sign-in method unavailable');
    }
    if (pathname === '/auth/v1/otp' || pathname === '/auth/v1/verify' || pathname === '/auth/v1/token' && grant === 'password') {
      const email = typeof body?.email === 'string' ? body.email.toLowerCase() : '';
      if (!emails.has(email)) return send(response, 403, 'Use a disposable preview account');
      if (pathname === '/auth/v1/otp') {
        body = { email, create_user: false };
      } else if (pathname === '/auth/v1/verify') {
        if (body.type !== 'email' || typeof body.token !== 'string' || !/^\d{6,8}$/.test(body.token)) {
          return send(response, 403, 'Use the disposable email sign-in code');
        }
        body = { email, token: body.token, type: 'email' };
      }
    }
    const upstream = new URL(pathname, backendUrl);
    if (pathname === '/auth/v1/token') upstream.searchParams.set('grant_type', grant);
    if (pathname === '/auth/v1/logout' && ['global', 'local', 'others'].includes(query.get('scope'))) {
      upstream.searchParams.set('scope', query.get('scope'));
    }
    const requestHeaders = { apikey: publishableKey };
    if (authorization) requestHeaders.authorization = authorization;
    if (body) requestHeaders['content-type'] = 'application/json';
    try {
      const result = await fetch(upstream, {
        method, headers: requestHeaders, body: body && JSON.stringify(body),
        redirect: 'error', signal: AbortSignal.timeout(15000),
      });
      if (result.ok && pathname === contextRpc) {
        const organizations = await result.json();
        const selected = Array.isArray(organizations) ? organizations.filter(org =>
          org?.id === organizationId && org.slug === siteSlug) : [];
        return send(response, 200, JSON.stringify(selected), 'application/json');
      }
      return send(response, result.status, Buffer.from(await result.arrayBuffer()),
        result.headers.get('content-type') || 'application/json');
    } catch {
      return send(response, 502, 'Isolated preview backend unavailable');
    }
  }

  return createServer({ requestTimeout: 15000 }, (request, response) => {
    if (request.headers.host !== origin.host) return send(response, 421, 'Preview host unavailable');
    const [pathname] = (request.url || '').split('?');
    if (!/^\/[a-z0-9_./-]*$/i.test(pathname) || pathname.includes('//') ||
        pathname.split('/').some(part => part.startsWith('.'))) {
      return send(response, 404, 'Preview route unavailable');
    }
    if (pathname.startsWith(`${backendPrefix}/`)) {
      const { searchParams } = new URL(request.url, origin);
      void relay(request, response, pathname.slice(backendPrefix.length), searchParams)
        .catch(() => send(response, 400, 'Invalid preview request'));
      return;
    }
    if (!['GET', 'HEAD'].includes(request.method)) return send(response, 405, 'Preview method unavailable');
    if (pathname === '/' || pathname === tenantPath) {
      return response.writeHead(307, { ...headers, Location: `${tenantPath}/` }).end();
    }
    if (pathname === '/discipleship-login.html') {
      return send(response, 200, request.method === 'HEAD' ? '' : partnerLogin, 'text/html; charset=utf-8');
    }
    if (pathname === configPath) {
      return send(response, 200, request.method === 'HEAD' ? '' : configScript, 'text/javascript; charset=utf-8');
    }
    if (staticPaths.has(pathname) || pathname.startsWith(`${tenantPath}/`)) return serveStatic(request, response);
    return send(response, 404, 'Preview route unavailable');
  });
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const { values, positionals } = parseArgs({ allowPositionals: true, options: {
      site: { type: 'string' }, organization: { type: 'string' },
      port: { type: 'string', default: '4177' }, 'hosted-origin': { type: 'string' },
    } });
    const port = Number(values.port);
    const server = await createPartnerTenantPreviewServer({
      siteSlug: values.site, organizationId: values.organization, port,
      hostedOrigin: values['hosted-origin'], accountEmails: positionals,
    });
    server.on('error', error => { console.error(error.message); process.exitCode = 1; });
    server.listen(port, values['hosted-origin'] ? '0.0.0.0' : '127.0.0.1', () =>
      console.log(`Partner tenant preview is listening on port ${port}.`));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
