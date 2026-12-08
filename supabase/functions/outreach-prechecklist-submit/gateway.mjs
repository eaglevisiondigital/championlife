import { timingSafeEqual } from 'node:crypto';
import { fingerprint } from '../outreach-partner-submit/gateway.mjs';
import { coordinatorSender } from '../outreach-volunteer-coordinator-worker/worker.mjs';

const action = 'outreach-prechecklist';
const productionProject = 'https://exdocjbmylgxssanymjk.supabase.co';
const previewDeniedProjects = new Set([
  productionProject,
  'https://bkbmjisprwmkptywtmih.supabase.co',
  'https://niyovbgoalulzkhbvebt.supabase.co',
]);
const invalid = 'We could not submit your pre-checklist. Check your answers and try again.';
const unavailable = 'We could not confirm your submission. Please try again.';
const uuid = value => typeof value === 'string' && /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(value);
const object = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const jsonType = /^application\/json(?:\s*;\s*charset=utf-8)?$/i;
const workerToken = /^[a-f0-9]{64}$/;
const encoder = new TextEncoder();

function canonicalOrigin(origin) {
  try {
    return typeof origin === 'string' && origin.startsWith('https://') && new URL(origin).origin === origin;
  } catch {
    return false;
  }
}

async function readJson(request) {
  const reader = request.body?.getReader();
  if (!reader) throw Error('Missing body');
  const chunks = [];
  let size = 0;
  let expired = false;
  const timer = setTimeout(() => {
    expired = true;
    reader.cancel().catch(() => {});
  }, 5000);
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (expired) throw Error('Body timeout');
      if (done) break;
      size += value.length;
      if (size > 16384) throw Error('Body too large');
      chunks.push(value);
    }
    const bytes = new Uint8Array(size);
    let offset = 0;
    for (const chunk of chunks) {
      bytes.set(chunk, offset);
      offset += chunk.length;
    }
    return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
  } finally {
    clearTimeout(timer);
    await reader.cancel().catch(() => {});
    reader.releaseLock();
  }
}

export function createPrechecklistHandler(config, fetcher = fetch, waitUntil) {
  const origins = new Set(config.origins || []);
  const preview = config.mode === 'preview' && !previewDeniedProjects.has(config.url) &&
    /^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(config.previewRecipient || '');
  const dummySecret = /^[123]x0+AA$/.test(config.turnstileSecret || '');
  const live = config.mode === 'live' && !dummySecret && !config.previewRecipient;
  const ready = (preview || live) && /^https:\/\/[a-z0-9]{20}\.supabase\.co$/.test(config.url || '') &&
    config.url === config.projectUrl && !!config.serviceKey && !!config.resendKey &&
    config.pepper?.length >= 32 && !!config.turnstileSecret && origins.size > 0 &&
    [...origins].every(canonicalOrigin) && (preview || workerToken.test(config.retryToken || ''));
  const send = coordinatorSender(config, fetcher);

  async function rpc(name, data) {
    const response = await fetcher(`${config.url}/rest/v1/rpc/${name}`, {
      method: 'POST',
      headers: {
        apikey: config.serviceKey,
        Authorization: `Bearer ${config.serviceKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(data),
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) {
      const error = response.status === 400 ? await response.json().catch(() => null) : null;
      if (name === 'outreach_prechecklist_submit' && error?.code === '22023') {
        return { accepted: false, reason: 'invalid' };
      }
      throw Error('Database unavailable');
    }
    return response.json();
  }

  async function deliver(submissionId) {
    const delivery = 'outreach_prechecklist_delivery';
    const claim = await rpc(delivery, { p_action: 'claim', p_id: submissionId });
    if (claim.state !== 'claimed') return claim.state;
    const { submission_id: id, lease, payload, key } = claim;
    if (!uuid(id) || (submissionId && id !== submissionId) || !uuid(lease) ||
        key !== `outreach-prechecklist-v1/${id}` || typeof payload?.title !== 'string' ||
        typeof payload.coordinator_email !== 'string') throw Error('Invalid notification claim');
    const message = {
      from: 'SOWGO Outreach <outreach@auth.championlifefwb.com>',
      to: [preview ? config.previewRecipient : payload.coordinator_email],
      subject: `New Submission: ${payload.title}`,
      text: `${payload.title}\n\nA new submission is available in the Outreach staff area under Pre-Checklist Submissions.\n`,
    };
    let result;
    try {
      const provider = await send(JSON.stringify(message), key);
      result = provider.state === 'accepted'
        ? provider
        : { state: provider.state === 'retry' ? 'pending' : 'failed', error: provider.code, retry_after: provider.retry_after };
    } catch {
      result = { state: 'pending', error: 'provider_response_unconfirmed' };
    }
    const recorded = await rpc(delivery, { p_action: 'result', p_id: id, p_lease: lease, p_data: result });
    return recorded.state;
  }

  return async request => {
    const origin = request.headers.get('origin');
    const headers = { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', Vary: 'Origin' };
    const reply = (status, data) => new Response(JSON.stringify(data), { status, headers });

    // The server scheduler selects due notifications; callers cannot supply an ID or recipient.
    if (origin === null && request.method === 'POST') {
      const token = (request.headers.get('authorization') || '').match(/^Bearer ([a-f0-9]{64})$/)?.[1];
      if (!ready || !token || !workerToken.test(config.retryToken || '') ||
          !timingSafeEqual(encoder.encode(config.retryToken), encoder.encode(token))) {
        return reply(403, { state: 'unavailable' });
      }
      if (!jsonType.test(request.headers.get('content-type') || '')) return reply(415, { state: 'unavailable' });
      let input;
      try { input = await readJson(request); } catch { return reply(400, { state: 'unavailable' }); }
      if (!object(input) || Object.keys(input).length) return reply(400, { state: 'unavailable' });
      try { return reply(200, { state: await deliver(null) }); }
      catch { return reply(503, { state: 'unconfirmed' }); }
    }

    if (!origins.has(origin)) return reply(403, { accepted: false, message: invalid });
    Object.assign(headers, {
      'Access-Control-Allow-Origin': origin,
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
    });
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers });
    if (request.method !== 'POST') return reply(405, { accepted: false, message: invalid });
    if (!ready) return reply(503, { accepted: false, message: unavailable });
    if (!jsonType.test(request.headers.get('content-type') || '')) return reply(415, { accepted: false, message: invalid });
    let input;
    let network;
    try {
      input = await readJson(request);
      if (!object(input) || Object.keys(input).some(key => !['slug', 'request_key', 'payload', 'turnstile_token'].includes(key)) ||
          typeof input.slug !== 'string' || !/^[a-z0-9-]{1,100}$/.test(input.slug) ||
          !uuid(input.request_key) || !object(input.payload) || typeof input.turnstile_token !== 'string' ||
          !input.turnstile_token.trim() || input.turnstile_token.length > 2048) throw Error('Invalid input');
      network = await fingerprint(request.headers, config.pepper);
    } catch {
      return reply(400, { accepted: false, message: invalid });
    }
    try {
      const response = await fetcher('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ secret: config.turnstileSecret, response: input.turnstile_token }),
        signal: AbortSignal.timeout(4000),
      });
      if (!response.ok) throw Error('Verification unavailable');
      const check = await response.json();
      const testProof = preview && dummySecret && input.turnstile_token === 'XXXX.DUMMY.TOKEN.XXXX' &&
        check.metadata?.result_with_testing_key === true && check.hostname === 'example.com' && check.action === undefined;
      if (check.success !== true || (!testProof && (check.action !== action || check.hostname !== new URL(origin).hostname))) {
        return reply(400, { accepted: false, message: 'Please complete the security check and try again.' });
      }

      const result = await rpc('outreach_prechecklist_submit', {
        p_slug: input.slug,
        p_request_key: input.request_key,
        p_payload: input.payload,
        p_network: network,
      });
      if (result.accepted !== true) {
        const status = { rate: 429, conflict: 409, closed: 404, invalid: 400 }[result.reason] || 400;
        const message = status === 409 ? 'Your answers changed after a submission was saved. Reload the form before submitting again.' : invalid;
        return reply(status, { accepted: false, message });
      }
      if (!uuid(result.submission_id)) throw Error('Invalid submission receipt');
      const notification = deliver(result.submission_id).catch(() => {});
      if (waitUntil) waitUntil(notification);
      else await notification;
      return reply(200, { accepted: true });
    } catch {
      return reply(503, { accepted: false, message: unavailable });
    }
  };
}
