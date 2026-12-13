import {fingerprint} from '../outreach-partner-submit/gateway.mjs';

const action = 'guest_flow_submit';
const kinds = new Set(['visit', 'decision', 'prayer']);
const keys = new Set(['kind', 'request_id', 'payload', 'turnstile_token', 'bot_field']);
const maxBytes = 32768;
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const verificationMessage = 'Verification could not be completed. Please try again.';
const unavailableMessage = 'We could not save your information. Please try again later.';

function isObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function isHttpsOrigin(value) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && url.origin === value;
  } catch {
    return false;
  }
}

async function readInput(request) {
  const declared = request.headers.get('content-length');
  if (declared && (!/^\d+$/.test(declared) || Number(declared) > maxBytes)) throw new Error('Body size');
  if (!request.body) throw new Error('Missing body');
  const reader = request.body.getReader();
  const decoder = new TextDecoder('utf-8', {fatal: true});
  let timer;
  try {
    const read = async () => {
      let total = 0;
      let text = '';
      for (;;) {
        const {done, value} = await reader.read();
        if (done) break;
        total += value.length;
        if (total > maxBytes) throw new Error('Body size');
        text += decoder.decode(value, {stream: true});
      }
      return JSON.parse(text + decoder.decode());
    };
    const timeout = new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error('Body timeout')), 5000);
    });
    return await Promise.race([read(), timeout]);
  } finally {
    clearTimeout(timer);
    await reader.cancel().catch(() => {});
    reader.releaseLock();
  }
}

// Log only setting names on startup. Never echo a secret, a submitted token,
// a contact or prayer text in an error or provider diagnostic.
export function invalidGuestSettings(config) {
  const invalid = [];
  if (!/^https:\/\/[a-z0-9]{20}\.supabase\.co$/.test(config.url)) invalid.push('SUPABASE_URL');
  if (!config.serviceKey) invalid.push('SUPABASE_SERVICE_ROLE_KEY');
  if ((config.pepper || '').trim().length < 32) invalid.push('GUEST_FLOW_NETWORK_PEPPER');
  if (!config.turnstileSecret?.trim() || /^[123]x0+[a-z]{2}$/i.test(config.turnstileSecret.trim())) {
    invalid.push('GUEST_FLOW_TURNSTILE_SECRET');
  }
  if (!config.origins?.length || !config.origins.every(isHttpsOrigin)) invalid.push('GUEST_FLOW_ALLOWED_ORIGINS');
  if (!config.hostnames?.length || config.origins?.some(origin =>
    isHttpsOrigin(origin) && !config.hostnames.includes(new URL(origin).hostname))) {
    invalid.push('GUEST_FLOW_TURNSTILE_HOSTNAMES');
  }
  return invalid;
}

export function createGuestFlowHandler(config, fetcher = fetch) {
  const origins = new Set(config.origins);
  const hostnames = new Set(config.hostnames);
  const ready = invalidGuestSettings(config).length === 0;

  return async request => {
    const origin = request.headers.get('origin');
    const headers = {'Content-Type': 'application/json', 'Cache-Control': 'no-store', Vary: 'Origin'};
    const reply = (status, body) => new Response(JSON.stringify(body), {status, headers});
    const reject = (status, message = verificationMessage) => reply(status, {accepted: false, message});

    if (!origins.has(origin)) return reject(403);
    Object.assign(headers, {
      'Access-Control-Allow-Origin': origin,
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, apikey',
      'Access-Control-Max-Age': '600'
    });
    if (request.method === 'OPTIONS') return new Response(null, {status: 204, headers});
    if (request.method !== 'POST') return reject(405);
    if (!ready) return reject(503, unavailableMessage);
    if (!/^application\/json(?:\s*;\s*charset=utf-8)?$/i.test(request.headers.get('content-type') || '')) {
      return reject(415);
    }

    let input;
    try {
      input = await readInput(request);
    } catch {
      return reject(400);
    }
    if (!isObject(input) || Object.keys(input).some(key => !keys.has(key)) || !kinds.has(input.kind)
        || typeof input.request_id !== 'string' || !uuidPattern.test(input.request_id) || !isObject(input.payload)
        || (input.bot_field !== undefined && typeof input.bot_field !== 'string')) return reject(400);
    if (input.bot_field) return reply(200, {accepted: true});
    const token = input.turnstile_token;
    if (typeof token !== 'string' || !token.trim() || token.length > 2048) return reject(400);

    try {
      const network = await fingerprint(request.headers, config.pepper);
      const verify = await fetcher('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        redirect: 'error',
        body: JSON.stringify({secret: config.turnstileSecret.trim(), response: token}),
        signal: AbortSignal.timeout(4000)
      });
      if (!verify.ok) return reject(400);
      const check = await verify.json();
      if (check.success !== true || check.action !== action || !hostnames.has(check.hostname)
          || check.hostname !== new URL(origin).hostname) return reject(400);

      const result = await fetcher(config.url + '/rest/v1/rpc/guest_flow_submit', {
        method: 'POST',
        redirect: 'error',
        headers: {'Content-Type': 'application/json', apikey: config.serviceKey, Authorization: 'Bearer ' + config.serviceKey},
        body: JSON.stringify({p_kind: input.kind, p_request_id: input.request_id, p_payload: input.payload, p_network: network}),
        signal: AbortSignal.timeout(15000)
      });
      if (!result.ok) return reject(503, unavailableMessage);
      const receipt = await result.json();
      if (receipt?.accepted === true) return reply(200, {accepted: true});
      if (receipt?.reason === 'conflict') return reject(409, 'A response has already been saved for this attempt.');
      if (receipt?.reason === 'rate') return reject(429, 'Please wait before submitting again.');
      return reject(400, 'Check your information and try again.');
    } catch {
      return reject(503, unavailableMessage);
    }
  };
}
