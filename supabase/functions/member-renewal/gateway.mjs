import { networkIdentity } from '../outreach-partner-submit/gateway.mjs';

const formActions = new Set(['catalog', 'find', 'prefill', 'submit', 'confirm']);
const uuid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const token = /^[a-f0-9]{64}$/;
const email = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const encoder = new TextEncoder();
const maxBytes = 768 * 1024;
const invitePaths = {
  'adult-invite': '/family-hub.html?invite=adult',
  'minor-invite': '/family-hub.html?invite=minor'
};

export function memberRenewalConfig(env) {
  return {
    url: env('SUPABASE_URL'),
    serviceKey: env('SUPABASE_SERVICE_ROLE_KEY'),
    publicKey: env('SUPABASE_ANON_KEY'),
    secret: env('MEMBER_RENEWAL_SECRET'),
    siteOrigin: env('MEMBER_RENEWAL_SITE_ORIGIN'),
    workerSecret: env('MEMBER_RENEWAL_WORKER_SECRET'),
    resendKey: env('MEMBER_RENEWAL_RESEND_API_KEY'),
    emailFrom: env('MEMBER_RENEWAL_EMAIL_FROM')
  };
}

function httpsOrigin(value) {
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'https:' && parsed.origin === value;
  } catch {
    return false;
  }
}

function object(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function isUuid(value) {
  return typeof value === 'string' && uuid.test(value);
}

async function readInput(request) {
  const declared = request.headers.get('content-length');
  if (declared && (!/^\d+$/.test(declared) || Number(declared) > maxBytes)) throw new Error('Invalid size');
  if (!request.body) throw new Error('Missing body');
  const reader = request.body.getReader();
  const decoder = new TextDecoder('utf-8', { fatal: true });
  let timer;
  async function read() {
    let total = 0;
    let text = '';
    for (;;) {
      const { done, value } = await reader.read();
      if (done) return JSON.parse(text + decoder.decode());
      total += value.length;
      if (total > maxBytes) throw new Error('Invalid size');
      text += decoder.decode(value, { stream: true });
    }
  }
  try {
    const deadline = new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error('Body timeout')), 5000);
    });
    return await Promise.race([read(), deadline]);
  } finally {
    clearTimeout(timer);
    await reader.cancel().catch(() => {});
    reader.releaseLock();
  }
}

async function digest(secret, value) {
  const key = await crypto.subtle.importKey('raw', encoder.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const signed = await crypto.subtle.sign('HMAC', key, encoder.encode(value));
  return Array.from(new Uint8Array(signed), byte => byte.toString(16).padStart(2, '0')).join('');
}

function sameSecret(received, expected) {
  if (!received || !expected || received.length !== expected.length) return false;
  let difference = 0;
  for (let index = 0; index < received.length; index += 1) {
    difference |= received.charCodeAt(index) ^ expected.charCodeAt(index);
  }
  return difference === 0;
}

class RpcError extends Error {
  constructor(status, code) {
    super('Member renewal persistence unavailable');
    this.status = status;
    this.code = code;
  }
}

function messageFor(delivery, siteOrigin) {
  switch (delivery.kind) {
    case 'lookup':
      if (!token.test(delivery.token)) break;
      return {
        subject: 'Open your Champion Life member form',
        text: `Use this secure link to open the member form with the information Champion Life has on file.\n\n${siteOrigin}/member-intake.html#lookup=${delivery.token}\n\nIf you did not request this, you can ignore this email.`
      };
    case 'confirm':
      if (!token.test(delivery.token)) break;
      return {
        subject: 'Confirm your Champion Life member form',
        text: `Open this link and select Confirm submission to send your household information for staff review.\n\n${siteOrigin}/member-intake.html#confirm=${delivery.token}\n\nIf you did not submit this form, you can ignore this email.`
      };
    case 'adult-invite':
      if (delivery.path !== invitePaths[delivery.kind]) break;
      return {
        subject: 'Your Champion Life Family Hub invitation',
        text: `Use your own Champion Life sign-in with the email address that received this invitation, then accept the invitation to your household.\n\n${siteOrigin}${delivery.path}`
      };
    case 'minor-invite':
      if (delivery.path !== invitePaths[delivery.kind]) break;
      return {
        subject: 'Your Champion Life account invitation',
        text: `Your family requested a Champion Life account for you. Your parents can see every message you send or receive on Champion Life in their Family Hub. This is a condition of having a minor account.\n\nRead the condition and accept your invitation here with the email address that received this invitation.\n\n${siteOrigin}${delivery.path}`
      };
  }
  throw new Error('Invalid member renewal email');
}

export function createMemberRenewalHandler(config, { fetcher = fetch, defer } = {}) {
  const ready = /^https:\/\/[a-z0-9]{20}\.supabase\.co$/.test(config.url) && config.serviceKey &&
    httpsOrigin(config.siteOrigin) && (config.secret?.length ?? 0) >= 32;
  const emailReady = Boolean(config.resendKey && config.emailFrom);

  async function rpc(name, args, authorization) {
    const key = authorization ? config.publicKey : config.serviceKey;
    const response = await fetcher(`${config.url}/rest/v1/rpc/${name}`, {
      method: 'POST', redirect: 'error', signal: AbortSignal.timeout(12000),
      headers: { 'Content-Type': 'application/json', apikey: key, Authorization: authorization || `Bearer ${key}` },
      body: JSON.stringify(args)
    });
    if (!response.ok) throw new RpcError(response.status, (await response.json().catch(() => null))?.code);
    return response.json();
  }

  async function send(delivery, idempotency) {
    if (!emailReady || typeof delivery.email !== 'string' || !email.test(delivery.email)) return false;
    try {
      const message = messageFor(delivery, config.siteOrigin);
      const response = await fetcher('https://api.resend.com/emails', {
        method: 'POST', redirect: 'error', signal: AbortSignal.timeout(8000),
        headers: {
          'Content-Type': 'application/json', Authorization: `Bearer ${config.resendKey}`,
          'Idempotency-Key': `member-renewal/${delivery.kind}/${idempotency}`
        },
        body: JSON.stringify({ from: config.emailFrom, to: [delivery.email], ...message })
      });
      return response.ok && isUuid((await response.json())?.id);
    } catch {
      return false;
    }
  }

  async function deliverInvites(submission) {
    let sent = 0;
    if (emailReady) {
      for (let index = 0; index < 4; index += 1) {
        const claim = await rpc('member_renewal_claim_mail', { p_id: null, p_submission: submission });
        if (!claim) break;
        if (!isUuid(claim.id) || !isUuid(claim.lease)) throw new Error('Missing invitation lease');
        const delivered = await send(claim, claim.id);
        const finalized = await rpc('member_renewal_finish_mail', { p_id: claim.id, p_lease: claim.lease, p_sent: delivered });
        if (delivered && finalized) sent += 1;
      }
    }
    const pending = await rpc('member_renewal_mail_pending', { p_submission: submission });
    return { sent, pending: pending === true };
  }

  return async request => {
    const origin = request.headers.get('origin');
    const browser = ready && origin === config.siteOrigin;
    const worker = origin === null && (config.workerSecret?.length ?? 0) >= 32 &&
      sameSecret(request.headers.get('x-member-renewal-worker'), config.workerSecret);
    const headers = { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', Vary: 'Origin' };
    if (browser) Object.assign(headers, {
      'Access-Control-Allow-Origin': origin,
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, apikey, Authorization, x-client-info',
      'Access-Control-Max-Age': '600'
    });
    const reply = (status, result) => new Response(JSON.stringify(result), { status, headers });
    const fail = (status, message) => reply(status, { accepted: false, message });
    const unavailable = 'Member renewal is temporarily unavailable. Please try again.';
    if (!ready) return fail(503, unavailable);
    if (!browser && !worker) return fail(403, 'This request could not be verified.');
    if (request.method === 'OPTIONS' && browser) return new Response(null, { status: 204, headers });
    if (request.method !== 'POST') return fail(405, 'Use POST.');
    if (!/^application\/json(?:\s*;\s*charset=utf-8)?$/i.test(request.headers.get('content-type') || '')) {
      return fail(415, 'Submit JSON.');
    }

    let input;
    try {
      input = await readInput(request);
    } catch {
      return fail(400, 'Check your information and try again.');
    }
    if (!object(input) || !object(input.payload) || typeof input.action !== 'string') {
      return fail(400, 'Check your information and try again.');
    }
    const { action, payload } = input;
    try {
      if (action === 'deliver_invites') {
        const submission = payload.submission_id ?? null;
        if (submission !== null && !isUuid(submission)) return fail(400, 'Invalid submission.');
        if (!worker) {
          const authorization = request.headers.get('authorization');
          if (!submission || !config.publicKey || !/^Bearer [A-Za-z0-9._-]{20,4096}$/.test(authorization ?? '')) {
            return fail(403, 'Access is unavailable.');
          }
          if (await rpc('member_renewal_can_deliver', { p_id: submission }, authorization) !== true) {
            return fail(403, 'Access is unavailable.');
          }
        }
        return reply(200, await deliverInvites(submission));
      }
      if (!browser || !formActions.has(action)) return fail(400, 'Check your information and try again.');

      const data = { ...payload };
      delete data.delivery_token;
      const mailAction = action === 'find' || action === 'submit';
      if (mailAction) {
        if (!emailReady) return fail(503, unavailable);
        if (!isUuid(data.request_id)) return fail(400, 'Start a new request and try again.');
        data.request_id = data.request_id.toLowerCase();
        let identity = '';
        if (action === 'find') {
          if (typeof data.identifier !== 'string' || data.identifier.length > 320) return fail(400, 'Enter an email or mobile number.');
          const value = data.identifier.trim().toLowerCase();
          identity = value.includes('@') ? value : value.replace(/[^0-9+]/g, '');
          if (!identity) return fail(400, 'Enter an email or mobile number.');
          data.identifier = identity;
        }
        data.delivery_token = await digest(config.secret, `member-renewal:v1:${action}:${data.request_id}:${identity}`);
      }
      const network = action === 'catalog' ? null : await digest(config.secret, 'member-renewal:network:' + networkIdentity(request.headers));
      const receipt = await rpc('member_renewal', { p_action: action, p_payload: data, p_network: network });
      if (!object(receipt)) return fail(503, unavailable);
      const { delivery, ...result } = receipt;
      const reason = result.reason || result.error;
      if (reason === 'rate') return fail(429, 'Please wait before trying again.');
      if (reason === 'conflict') return fail(409, 'This request has changed. Start a new request and try again.');

      if (action === 'find') {
        if (result.accepted !== true) return reply(400, result);
        if (delivery?.kind === 'lookup') {
          const deliveryKey = await digest(config.secret, `member-renewal:lookup-mail:${data.delivery_token}`);
          const pending = send(delivery, deliveryKey);
          if (defer) defer(pending);
          else if (globalThis.EdgeRuntime?.waitUntil) globalThis.EdgeRuntime.waitUntil(pending);
          else await pending;
        }
        return reply(200, { accepted: true });
      }
      if (action === 'submit' && result.accepted === true) {
        if (delivery && (delivery.kind !== 'confirm' || !await send(delivery, data.request_id))) return fail(503, unavailable);
        return reply(200, { accepted: true });
      }
      return reply(result.accepted === false ? 400 : 200, result);
    } catch (error) {
      if (error instanceof RpcError) {
        if ([401, 403].includes(error.status)) return fail(403, 'Access is unavailable.');
        if (['22023', '22P02', '22007', '22008'].includes(error.code)) return fail(400, 'Check your information and try again.');
      }
      return fail(503, unavailable);
    }
  };
}
