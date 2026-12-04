import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { isTenantPreviewLoopbackUrl } from '../site-build/build.mjs';

const profiles = {
  'david-fowler': { organizations: ['champion-life', 'sowgo'] },
  'katie-fowler': { organizations: ['champion-life', 'sowgo'], create: true },
  'roddy-shaffer': { organizations: ['champion-life', 'sowgo'] },
  'danielle-shaffer': { organizations: ['champion-life', 'sowgo'], create: true },
  'tania-deer': { organizations: ['champion-life', 'sowgo'] },
  'rhonda-dees': { organizations: ['champion-life', 'sowgo'], create: true },
  'lynn-breyfogle': { organizations: ['champion-life'], create: true },
  'lauren-mulgrew': { organizations: ['champion-life'], create: true, pendingInput: true }
};
const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const emailPattern = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

const guestFlowBranch = 'codex/global-propel-guest-flow';

function serviceHeaders(key, hostedRef) {
  if (hostedRef && typeof key === 'string' && key.length <= 4096 && /^sb_secret_[A-Za-z0-9_-]+$/.test(key)) {
    return { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' };
  }
  const parts = typeof key === 'string' ? key.split('.') : [];
  if (parts.length === 3 && key.length <= 4096) {
    try {
      const header = JSON.parse(Buffer.from(parts[0], 'base64url'));
      const claims = JSON.parse(Buffer.from(parts[1], 'base64url'));
      const local = !hostedRef && ['supabase', 'supabase-demo'].includes(claims.iss) && !Object.hasOwn(claims, 'ref');
      const hosted = hostedRef && claims.iss === 'supabase' && claims.ref === hostedRef;
      if (header.alg === 'HS256' && claims.role === 'service_role' && (local || hosted)) {
        return { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' };
      }
    } catch (_) {}
  }
  throw Error('Supply service credentials for the isolated Supabase target.');
}

export async function provisionPreviewGuestStaff(
  { url, serviceKey, roster, apply = false }, request = fetch
) {
  let hostedRef;
  if (!isTenantPreviewLoopbackUrl(url)) {
    const targetFile = new URL('../../config/platform/acceptance-targets.json', import.meta.url);
    const targets = JSON.parse(await readFile(targetFile, 'utf8'));
    hostedRef = targets.branches[guestFlowBranch];
    if (!/^[a-z0-9]{20}$/.test(hostedRef ?? '') || targets.denied.includes(hostedRef) ||
        url !== `https://${hostedRef}.supabase.co`) {
      throw Error('Use a loopback Supabase proof stack or the reviewed guest-flow acceptance project.');
    }
  }
  const origin = new URL(url).origin;
  const headers = serviceHeaders(serviceKey, hostedRef);
  if (!roster || typeof roster !== 'object' || Array.isArray(roster)) {
    throw Error('Supply the private guest staff roster.');
  }
  const { operators, people } = roster;
  if (!operators || !people || Array.isArray(people) ||
      Object.keys(people).some(key => !Object.hasOwn(profiles, key))) {
    throw Error('The private roster must contain operators and named profiles.');
  }

  const plans = [];
  const summary = [];
  const emails = new Set();
  for (const [key, profile] of Object.entries(profiles)) {
    const entry = people[key];
    const email = typeof entry?.email === 'string' ? entry.email.trim().toLowerCase() : '';
    if (!email && profile.pendingInput) {
      summary.push({ profile: key, status: 'email_pending' });
      continue;
    }
    if (email.length > 320 || !emailPattern.test(email) || emails.has(email)) {
      throw Error(`Supply a distinct reviewed login email for ${key}.`);
    }
    emails.add(email);
    const scopes = profile.organizations.map(slug => {
      const reviewedPerson = entry.people?.[slug] ?? null;
      if (!uuid.test(operators[slug] ?? '') || (reviewedPerson !== null && !uuid.test(reviewedPerson))) {
        throw Error(`Supply a reviewed administrator and valid optional Person ID for ${slug}.`);
      }
      return { p_key: key, p_slug: slug, p_email: email, p_operator: operators[slug], p_reviewed_person: reviewedPerson };
    });
    plans.push({ key, email, scopes, create: profile.create });
  }

  async function post(path, body, context) {
    const response = await request(origin + path, {
      method: 'POST', redirect: 'error', cache: 'no-store', headers, body: JSON.stringify(body)
    });
    if (!response.ok) throw Error(`${context} failed (HTTP ${response.status}).`);
    return response.json();
  }

  // Audit all inputs and both tenant administrators before creating any account.
  for (const plan of plans) {
    plan.audit = [];
    for (const scope of plan.scopes) {
      plan.audit.push(await post('/rest/v1/rpc/guest_staff_access', { ...scope, p_apply: false },
        `Access audit for ${plan.key} in ${scope.p_slug}`));
    }
  }
  if (!apply) return summary.concat(plans.flatMap(plan => plan.audit));

  for (const plan of plans) {
    if (plan.audit[0].status === 'account_missing') {
      if (!plan.create) {
        summary.push(...plan.audit);
        continue;
      }
      // Admin creation leaves the account unverified. David handles securing
      // and accepting access through the existing Auth flow.
      await post('/auth/v1/admin/users', { email: plan.email, email_confirm: false }, `Account creation for ${plan.key}`);
    }
    for (const scope of plan.scopes) {
      summary.push(await post('/rest/v1/rpc/guest_staff_access', { ...scope, p_apply: true },
        `Access setup for ${plan.key} in ${scope.p_slug}`));
    }
  }
  return summary;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const flag = process.argv[2];
    if (flag === '--help') {
      console.log('node tools/platform/provision-preview-guest-staff.mjs [--apply]');
      console.log('Set CHAMPION_GUEST_PREVIEW_SUPABASE_URL and CHAMPION_GUEST_PREVIEW_SERVICE_KEY.');
      console.log('Use the local proof stack or the exact guest-flow branch pin in config/platform/acceptance-targets.json.');
      console.log('Set private CHAMPION_GUEST_PREVIEW_ROSTER JSON with operators keyed by organization slug,');
      console.log('and people keyed by profile (example `david-fowler`). Each person has email and optional');
      console.log('people keyed by organization slug to link reviewed existing Person IDs.');
      console.log('Omit Lauren Mulgrew until her approved email is available. The default mode audits.');
    } else {
      if (process.argv.length > 3 || (flag && flag !== '--apply')) throw Error('Use --help for usage.');
      const result = await provisionPreviewGuestStaff({
        url: process.env.CHAMPION_GUEST_PREVIEW_SUPABASE_URL,
        serviceKey: process.env.CHAMPION_GUEST_PREVIEW_SERVICE_KEY ?? process.env.CHAMPION_TENANT_LOCAL_SERVICE_ROLE_KEY,
        roster: JSON.parse(process.env.CHAMPION_GUEST_PREVIEW_ROSTER ?? 'null'),
        apply: flag === '--apply'
      });
      console.log(JSON.stringify(result, null, 2));
    }
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
