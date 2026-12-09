import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';

const PROJECT_URL = /^https:\/\/([a-z0-9]{20})\.supabase\.co$/;
const PRODUCTION_REF = 'exdocjbmylgxssanymjk';
const EMAIL = /^[^\s\p{Cc},<>@]+@[^\s\p{Cc},<>@]+\.[^\s\p{Cc},<>@]+$/u;
const SYNTHETIC_EMAIL = /@example\.(?:test|invalid)$/i;
const UUID = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const FINISH = '/account/champion-life/finish';
const SIGN_IN = '/account/champion-life/sign-in';
const BAD_PATH = /[\\\s\u0000-\u001f\u007f]/u;
const CALLBACK_FIELDS = new Set([
  'access_token', 'refresh_token', 'token_hash', 'code', 'sb_flow_id', 'error', 'error_code', 'error_description'
]);

function readConfig(path) {
  return JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'));
}

export function inviteTarget(projectUrl, origin, routeContract, previewTargets) {
  const ref = PROJECT_URL.exec(projectUrl ?? '')?.[1];
  if (ref === PRODUCTION_REF && origin === routeContract.canonicalOrigin) {
    return { projectUrl, origin, production: true };
  }
  const previewMatch = Object.entries(previewTargets.previewBuilds ?? {}).some(([branch, build]) =>
    previewTargets.branches[branch] === ref && build.origin === origin);
  if (!ref || previewTargets.denied.includes(ref) || !previewMatch ||
      !/^https:\/\/deploy-preview-[1-9]\d*--championlifechurch\.netlify\.app$/.test(origin ?? '')) {
    throw new Error('Use the canonical tenant Auth target or a pinned Champion Life Deploy Preview.');
  }
  return { projectUrl, origin, production: false };
}

function destinationPath(next, origin) {
  let decoded;
  try { decoded = decodeURIComponent(next); } catch { throw new Error('Invalid invite destination.'); }
  if (next.length > 2048 || BAD_PATH.test(next) || /%(?:2f|5c|25)/i.test(next) ||
      /[\u0000-\u001f\u007f]/u.test(decoded) || !/^\/(?!\/)/.test(next)) {
    throw new Error('Invite destination must be a path on the tenant site.');
  }
  const url = new URL(next, origin);
  const path = decodeURIComponent(url.pathname).replace(/\/$/, '').toLowerCase();
  if (url.origin !== origin || /^\/\./.test(path) || path === SIGN_IN || path === FINISH ||
      path.startsWith(FINISH + '/') || /^\/(?:tenant-account-[a-z-]+\.html|discipleship-login(?:\.html)?|staff-finish-signup(?:\.html)?|outreach-(?:login|partner|giving)(?:\.html)?)$/.test(path) ||
      [...url.searchParams.keys(), ...new URLSearchParams(url.hash.slice(1)).keys()].some(key => CALLBACK_FIELDS.has(key))) {
    throw new Error('Invalid invite destination.');
  }
  return url.pathname + url.search + url.hash;
}

export function prepareTenantInvite(input, target) {
  const { recipient, brand, next } = input;
  if (typeof recipient !== 'string' || recipient.length > 320 || !EMAIL.test(recipient)) {
    throw new Error('Provide one valid recipient email address.');
  }
  if (!target.production && !SYNTHETIC_EMAIL.test(recipient)) {
    throw new Error('Deploy Previews may send invitations only to synthetic fixture addresses.');
  }
  if (brand !== 'champion-life' && brand !== 'sowgo') {
    throw new Error('Select champion-life or sowgo for the invitation.');
  }
  const redirect = new URL(brand === 'sowgo' ? FINISH + '/sowgo' : FINISH, target.origin);
  if (next) redirect.searchParams.set('next', destinationPath(next, target.origin));
  return { recipient, brand, redirect: redirect.href };
}

export async function sendTenantInvite(invite, target, adminKey, fetcher = fetch) {
  if (typeof adminKey !== 'string' || adminKey.length < 32 || /\s/.test(adminKey)) {
    throw new Error('Set GP_TENANT_AUTH_ADMIN_KEY using the target project’s server credential.');
  }
  const headers = { apikey: adminKey, Authorization: `Bearer ${adminKey}`, 'Content-Type': 'application/json' };
  const endpoint = new URL('/auth/v1/invite', target.projectUrl);
  endpoint.searchParams.set('redirect_to', invite.redirect);
  let response;
  try {
    response = await fetcher(endpoint.href, { method: 'POST', headers, body: JSON.stringify({ email: invite.recipient }),
      redirect: 'error', signal: AbortSignal.timeout(15000) });
  } catch {
    throw new Error('Auth invite outcome is unknown. Check the target Auth logs before retrying.');
  }
  const user = await response.json().catch(() => null);
  if (!response.ok) {
    if (user?.error_code === 'email_exists') {
      throw new Error('The recipient already has a confirmed account on this project. Use their existing sign-in or recovery.');
    }
    throw new Error(`Auth invite did not return acceptance (HTTP ${response.status}). Check the target Auth logs before retrying.`);
  }
  if (!UUID.test(user?.id ?? '') || user.email?.toLowerCase() !== invite.recipient.toLowerCase()) {
    throw new Error('Auth returned an unexpected invite response. Check the target Auth logs before retrying.');
  }

  // Save the presentation choice in administrator-only app metadata. The
  // GoTrue Auth email already chose the brand from its redirect, so never send
  // it again if this independent update fails.
  const brandUrl = `${target.projectUrl}/auth/v1/admin/users/${user.id}`;
  try {
    const updated = await fetcher(brandUrl, { method: 'PUT', headers,
      body: JSON.stringify({ app_metadata: { gp_invite_brand: invite.brand } }),
      redirect: 'error', signal: AbortSignal.timeout(10000) });
    if (updated.ok) return user.id;
  } catch {
    // The invitation was already accepted by Auth. Report the repair below.
  }
  throw new Error(`Auth accepted the invitation for user ${user.id}. Record gp_invite_brand=${invite.brand} on that Auth user; do not resend solely to update branding.`);
}

async function main() {
  const { values } = parseArgs({ options: {
    recipient: { type: 'string' }, brand: { type: 'string' }, next: { type: 'string' }, send: { type: 'boolean' }
  } });
  const target = inviteTarget(process.env.GP_TENANT_AUTH_URL, process.env.GP_TENANT_LOGIN_ORIGIN,
    readConfig('../../config/platform/tenant-account-routes.json'),
    readConfig('../../config/platform/acceptance-targets.json'));
  const invite = prepareTenantInvite(values, target);
  if (!values.send) {
    console.log(`Prepared ${invite.brand} invitation redirect: ${invite.redirect}`);
    return;
  }
  await sendTenantInvite(invite, target, process.env.GP_TENANT_AUTH_ADMIN_KEY);
  console.log('Auth accepted the invitation and recorded its account-ready brand.');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch(error => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
