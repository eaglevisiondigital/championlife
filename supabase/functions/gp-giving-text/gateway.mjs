import { createFakeGpGivingMessaging, createGpGivingText } from '../_shared/giving/gp-giving-text.mjs';
import { gpLoopbackOrigin, gpUuid } from '../_shared/giving/gp-giving-rehearsal.mjs';
import { createGpGivingLedger, createGpGivingLedgerStore } from '../_shared/giving/gp-giving-ledger.mjs';
import { createFakeGpGivingProcessor } from '../_shared/payments/gp-giving-processor.mjs';

const messageIdPattern = /^[A-Za-z0-9:_-]{1,96}$/;
const phonePattern = /^\+[1-9][0-9]{7,14}$/;

function json(data, status = 200) {
  return Response.json(data, { status, headers: { 'cache-control': 'no-store', 'referrer-policy': 'no-referrer' } });
}

const encoder = new TextEncoder();

async function verifyKey(supplied, expected) {
  const [a, b] = (await Promise.all([supplied, expected].map((value) => crypto.subtle.digest('SHA-256', encoder.encode(value))))).map((value) => new Uint8Array(value));
  let difference = 0;
  for (let i = 0; i < a.length; i += 1) difference |= a[i] ^ b[i];
  return difference === 0;
}

function createGpGivingTextStore(rpc) {
  return {
    async begin({ organizationId, messageId, from, command, amountCents, fundId, setupHash }) {
      return rpc('gp_giving_text_begin', {
        p_org: organizationId, p_message_id: messageId, p_phone: from, p_command: command,
        p_amount: amountCents, p_fund: fundId, p_setup_hash: setupHash,
      });
    },
  };
}

async function readEvent(request) {
  const reader = request.body?.getReader();
  if (!reader) throw new Error('Missing message');
  const decoder = new TextDecoder('utf-8', { fatal: true });
  let raw = '';
  let size = 0;
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > 8192) {
      await reader.cancel();
      throw Object.assign(new Error('Payload too large'), { status: 413 });
    }
    raw += decoder.decode(value, { stream: true });
  }
  return JSON.parse(raw + decoder.decode());
}

function createGpGivingTextGateway({ enabled, organizationId, fundId, fakeKey, enrollmentOrigin, store, ledger }) {
  const configured = enabled === true && gpUuid.test(organizationId) && gpUuid.test(fundId)
    && typeof fakeKey === 'string' && fakeKey.length >= 32 && fakeKey.length <= 512 && gpLoopbackOrigin(enrollmentOrigin);
  return async (request) => {
    if (!configured) return json({ error: 'Rehearsal is unavailable' }, 404);
    if (request.method !== 'POST') return json({ error: 'Method not allowed' }, 405);
    const supplied = request.headers.get('x-gp-giving-test-key') ?? '';
    if (supplied.length > 512 || !await verifyKey(supplied, fakeKey)) return json({ error: 'Unauthorized' }, 401);

    let event;
    try {
      event = await readEvent(request);
    } catch (error) {
      if (error?.status === 413) return json({ error: 'Payload too large' }, 413);
      return json({ error: 'Invalid message' }, 400);
    }
    if (!event || typeof event.messageId !== 'string' || !messageIdPattern.test(event.messageId)
      || typeof event.from !== 'string' || !phonePattern.test(event.from)
      || typeof event.body !== 'string' || event.body.length > 1600
      || Object.keys(event).some((key) => !['messageId', 'from', 'body'].includes(key))) {
      return json({ error: 'Invalid message' }, 400);
    }

    const messaging = createFakeGpGivingMessaging();
    const service = createGpGivingText({ store, ledger, messaging, organizationId, fundId, setupKey: fakeKey, enrollmentOrigin });
    try {
      const result = await service.receive(event);
      return json({ ...result, captured: messaging.messages() });
    } catch (error) {
      if (error?.code === '23505') return json({ error: 'Message ID already used' }, 409);
      return json({ error: 'Rehearsal is temporarily unavailable' }, 503);
    }
  };
}

export function createGpGivingTextHandler(config, { fetcher = fetch, processor = createFakeGpGivingProcessor() } = {}) {
  async function rpc(name, body) {
    const response = await fetcher(new URL('/rest/v1/rpc/' + name, config.project), {
      method: 'POST',
      headers: { apikey: config.serviceKey, authorization: `Bearer ${config.serviceKey}`, 'content-type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) {
      const detail = await response.json().catch(() => ({}));
      throw Object.assign(new Error('GP giving rehearsal storage unavailable'), { code: detail.code });
    }
    return response.json();
  }

  const store = createGpGivingTextStore(rpc);
  const ledger = createGpGivingLedger({
    store: createGpGivingLedgerStore({
      rpc: (action, org, payload) => rpc('gp_giving_ledger', { p_action: action, p_org: org, p_payload: payload }),
      receiptRpc: (action, org, payload) => rpc('gp_giving_receipt', { p_action: action, p_org: org, p_payload: payload }),
    }),
    processor,
  });
  return createGpGivingTextGateway({ ...config, enrollmentOrigin: config.origins?.[0], store, ledger });
}
