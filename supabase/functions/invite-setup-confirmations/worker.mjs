const UUID = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const EMAIL = /^[^\s\p{Cc},<>@]+@[^\s\p{Cc},<>@]+\.[^\s\p{Cc},<>@]+$/u;
const SECRET = /^[^\s]{32,512}$/;
const SUPABASE_URL = /^https:\/\/[a-z0-9]{20}\.supabase\.co$/;
const SENDER = 'Champion Life / Global Propel <outreach@auth.championlifefwb.com>';
const DEDUPE_PREFIX = 'global-propel-invite-setup-v1/';
const REGISTRATION_ACCESS = [
  ['registration.view', 'view registrations'],
  ['registration.manage', 'manage registrations'],
  ['registration.export', 'export registrations'],
  ['checkin.manage', 'check in attendees']
];
const CAMPAIGN_ACCESS = new Map([
  ['view', 'view campaign details'], ...REGISTRATION_ACCESS,
  ['team.view', 'view the outreach team'], ['team.manage', 'manage the outreach team'],
  ['team.export', 'export the outreach team roster'], ['travel.view', 'view team travel'],
  ['travel.manage', 'manage team travel'], ['travel.export', 'export team travel details']
]);
const PERMISSION_KEY = /^[a-z][a-z0-9_]*(?:[.][a-z0-9_]+)*$/;
const encoder = new TextEncoder();

export function inviteSetupConfirmationConfig(env) {
  return {
    supabaseUrl: env('SUPABASE_URL'),
    serviceKey: env('SUPABASE_SERVICE_ROLE_KEY'),
    loginOrigin: env('GP_INVITE_SETUP_LOGIN_ORIGIN'),
    invokeSecret: env('GP_INVITE_SETUP_WORKER_SECRET'),
    resendKey: env('MINDEN_RESEND_API_KEY')
  };
}

function secureOrigin(value) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && url.origin === value;
  } catch {
    return false;
  }
}

function oneLine(value) {
  if (typeof value !== 'string') throw new Error('Invalid confirmation detail');
  const label = value.replace(/[\s\p{Cc}]+/gu, ' ').trim();
  if (!label) throw new Error('Invalid confirmation detail');
  return label;
}

function escapeHtml(value) {
  const entities = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  return value.replace(/[&<>"']/g, char => entities[char]);
}

function permissionLabel(key) {
  if (typeof key !== 'string' || !PERMISSION_KEY.test(key)) throw new Error('Invalid permission');
  const parts = key.split('.');
  if (parts.length === 1) return key.replaceAll('_', ' ');
  const action = parts.pop();
  const area = parts.join(' ').replaceAll('_', ' ');
  return `${action.replaceAll('_', ' ')} ${area}`;
}

// Retries render this version from the same persisted fields and the same origin.
export function inviteSetupConfirmationV1(claim) {
  if (!secureOrigin(claim.login_origin) || typeof claim.email !== 'string' ||
      claim.email.length > 320 || !EMAIL.test(claim.email) ||
      !Array.isArray(claim.campaigns) || !Array.isArray(claim.organizations)) {
    throw new Error('Invalid confirmation snapshot');
  }
  const hasRegistrationAccess = claim.campaigns.some(campaign =>
    Array.isArray(campaign.capabilities) && REGISTRATION_ACCESS.some(([key]) => campaign.capabilities.includes(key)));
  const destination = hasRegistrationAccess ? '/staff-outreach-registration.html' : '/staff-people.html';
  const login = `${claim.login_origin}/discipleship-login.html?next=${encodeURIComponent(destination)}`;
  const access = [
    ...claim.campaigns.map(campaign => {
      if (!Array.isArray(campaign.capabilities)) throw new Error('Invalid campaign access');
      return {
        name: oneLine(campaign.name),
        details: [...new Set(campaign.capabilities)].map(key => CAMPAIGN_ACCESS.get(key) ?? permissionLabel(key))
      };
    }),
    ...claim.organizations.map(organization => {
      if (!Array.isArray(organization.permissions)) throw new Error('Invalid organization access');
      return {
        name: oneLine(organization.name),
        details: organization.permissions.map(permission => {
          if (!Array.isArray(permission.departments)) throw new Error('Invalid department scope');
          const label = permissionLabel(permission.key);
          const departments = permission.departments.map(oneLine);
          return departments.length ? `${label} (${departments.join(', ')})` : label;
        })
      };
    })
  ].map(({ name, details }) => details.length ? `${name} — ${details.join(', ')}` : name);

  const subject = 'Your Global Propel account is ready';
  const greeting = claim.first_name ? `Hi ${oneLine(claim.first_name)},` : 'Hi there,';
  const ready = 'You’ve finished setting up your Global Propel account.';
  const accessHeading = 'Your access includes';
  const signIn = 'Sign in to Global Propel';
  const signOff = 'Champion Life / Global Propel';
  return {
    from: SENDER,
    to: [claim.email],
    subject,
    text: [greeting, ready, ...(access.length ? [accessHeading + '\n' + access.map(item => `- ${item}`).join('\n')] : []),
      'Use this link to sign in any time.', `${signIn}: ${login}`, signOff].join('\n\n'),
    html: '<!doctype html><html lang="en"><head><meta charset="utf-8">' +
      `<title>${escapeHtml(subject)}</title></head><body>` +
      '<main style="max-width:600px;margin:auto;padding:20px;font:16px/1.5 Arial,sans-serif;color:#162638">' +
      `<h1>${escapeHtml(subject)}</h1><p>${escapeHtml(greeting)}</p><p>${escapeHtml(ready)}</p>` +
      (access.length ? `<h2>${accessHeading}</h2><ul>${access.map(item => `<li>${escapeHtml(item)}</li>`).join('')}</ul>` : '') +
      '<p>Use this link to sign in any time.</p>' +
      `<p><a href="${escapeHtml(login)}" style="display:inline-block;padding:12px 18px;border-radius:6px;` +
      `color:#fff;background:#173548">${signIn}</a></p><p>${escapeHtml(signOff)}</p></main></body></html>`
  };
}

async function rpc(config, fetcher, name, args) {
  const response = await fetcher(`${config.supabaseUrl}/rest/v1/rpc/${name}`, {
    method: 'POST', redirect: 'error',
    headers: { apikey: config.serviceKey, Authorization: `Bearer ${config.serviceKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(args), signal: AbortSignal.timeout(4000)
  });
  if (!response.ok) throw new Error('Confirmation persistence unavailable');
  return response.json();
}

async function send(config, fetcher, id, message) {
  try {
    const response = await fetcher('https://api.resend.com/emails', {
      method: 'POST', redirect: 'error',
      headers: { Authorization: `Bearer ${config.resendKey}`, 'Content-Type': 'application/json',
        'Idempotency-Key': DEDUPE_PREFIX + id },
      body: JSON.stringify(message), signal: AbortSignal.timeout(8000)
    });
    const body = await response.json().catch(() => null);
    if (response.ok && typeof body?.id === 'string' && UUID.test(body.id)) {
      return { state: 'sent', providerId: body.id };
    }
    if (response.ok || response.status === 408 || response.status === 429 || response.status >= 500 ||
        (response.status === 409 && body?.name === 'concurrent_idempotent_requests')) return { state: 'retry' };
    return { state: response.status === 409 ? 'held' : 'failed' };
  } catch {
    return { state: 'retry' };
  }
}

function secretDigest(value) {
  return crypto.subtle.digest('SHA-256', encoder.encode(value)).then(bytes => new Uint8Array(bytes));
}

function equalDigest(left, right) {
  let difference = 0;
  for (let index = 0; index < left.length; index++) difference |= left[index] ^ right[index];
  return difference === 0;
}

async function isEmptyJson(request) {
  const reader = request.body?.getReader();
  if (!reader) return false;
  const decoder = new TextDecoder('utf-8', { fatal: true });
  let size = 0;
  let text = '';
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    void reader.cancel().catch(() => {});
  }, 5000);
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (timedOut) return false;
      if (done) break;
      size += value.length;
      if (size > 1024) return false;
      text += decoder.decode(value, { stream: true });
    }
    return /^[\t\n\r ]*\{[\t\n\r ]*\}[\t\n\r ]*$/.test(text + decoder.decode());
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
    void reader.cancel().catch(() => {});
    reader.releaseLock();
  }
}

export function createInviteSetupConfirmationWorker(config, fetcher = fetch) {
  const ready = secureOrigin(config.loginOrigin) && SUPABASE_URL.test(config.supabaseUrl ?? '') &&
    Boolean(config.serviceKey && config.resendKey) && SECRET.test(config.invokeSecret ?? '');
  const expectedSecret = ready ? secretDigest(config.invokeSecret) : null;
  const respond = (status, body) => new Response(JSON.stringify(body), {
    status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }
  });

  return async request => {
    const unavailable = { state: 'unavailable' };
    if (request.method !== 'POST') return respond(405, unavailable);
    if (!ready) return respond(503, unavailable);
    const bearer = /^Bearer ([^\s]{32,512})$/.exec(request.headers.get('authorization') ?? '');
    if (!bearer || !equalDigest(await expectedSecret, await secretDigest(bearer[1]))) return respond(403, unavailable);
    if (!/^application\/json(?:\s*;\s*charset=utf-8)?$/i.test(request.headers.get('content-type') ?? '')) {
      return respond(415, unavailable);
    }
    if (!await isEmptyJson(request)) return respond(400, unavailable);

    const counts = { sent: 0, retry: 0, held: 0, failed: 0 };
    try {
      for (let index = 0; index < 3; index++) {
        const claim = await rpc(config, fetcher, 'global_propel_invite_confirmation_claim', { p_login_origin: config.loginOrigin });
        if (claim === null) break;
        if (!UUID.test(claim?.id ?? '') || !UUID.test(claim?.lease ?? '')) throw new Error('Invalid confirmation claim');
        let message;
        try { message = inviteSetupConfirmationV1(claim); } catch { /* Hold an invalid snapshot before sending. */ }
        const { state, providerId = null } = message ? await send(config, fetcher, claim.id, message) : { state: 'held' };
        const recorded = await rpc(config, fetcher, 'global_propel_invite_confirmation_finish', {
          p_id: claim.id, p_lease: claim.lease, p_state: state, p_provider_id: providerId
        });
        if (recorded !== true) throw new Error('Confirmation receipt unconfirmed');
        counts[state]++;
        if (state === 'retry') break;
      }
      return respond(200, { state: 'processed', counts });
    } catch {
      // The lease and immutable snapshot survive a lost result. A retry keeps the original provider key.
      return respond(503, { state: 'unconfirmed', counts });
    }
  };
}
