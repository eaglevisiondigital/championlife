import { gpUuid } from '../_shared/giving/gp-giving-rehearsal.mjs';
import { createFakeGpGivingProcessor, isGpGivingCardToken } from '../_shared/payments/gp-giving-processor.mjs';
import { gpSandboxRequestAllowed } from '../_shared/giving/gp-giving-sandbox-config.mjs';
import { isNmiSandboxPaymentToken } from '../_shared/payments/gp-giving-nmi-sandbox.mjs';

const SETUP_TOKEN = /^[0-9a-f]{64}$/;
const ALLOWED_FIELDS = new Set(['organizationId', 'cardToken', 'requestKey', 'setupToken']);

async function readPayload(request) {
  const reader = request.body?.getReader();
  if (!reader) throw new Error('Missing body.');
  const decoder = new TextDecoder();
  let size = 0;
  let body = '';
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > 2048) {
      await reader.cancel();
      throw new Error('Body too large.');
    }
    body += decoder.decode(value, { stream: true });
  }
  return JSON.parse(body + decoder.decode());
}

async function setupDigest(token) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token));
  return Array.from(new Uint8Array(bytes), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

/** @param {{fetcher?: typeof fetch, processor?: Pick<import('../_shared/payments/gp-giving-processor.mjs').GpGivingProcessor, 'enrollVault'>}} [dependencies] */
export function createGpGivingEnrollmentHandler(config, dependencies = {}) {
  const { fetcher = fetch, processor = createFakeGpGivingProcessor() } = dependencies;
  return async function handleEnrollment(request) {
    const headers = new Headers({ 'Content-Type': 'application/json', 'Cache-Control': 'no-store', Vary: 'Origin' });
    const reply = (status, body) => new Response(JSON.stringify(body), { status, headers });
    const origin = request.headers.get('Origin');

    if (!config.enabled || !config.origins?.includes(origin)) {
      return reply(503, { status: 'held' });
    }
    headers.set('Access-Control-Allow-Origin', origin);
    headers.set('Access-Control-Allow-Headers', 'authorization, apikey, content-type, x-gp-candidate-sha');
    headers.set('Access-Control-Allow-Methods', 'POST, OPTIONS');
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers });
    if (request.method !== 'POST') return reply(405, { status: 'invalid_method' });
    if (!gpSandboxRequestAllowed(config, request)) return reply(403, { status: 'unavailable' });

    let input;
    try {
      input = await readPayload(request);
      if (!input || Array.isArray(input) || typeof input !== 'object' ||
          Object.keys(input).some((key) => !ALLOWED_FIELDS.has(key)) ||
          typeof input.organizationId !== 'string' || !gpUuid.test(input.organizationId) ||
          typeof input.requestKey !== 'string' || !gpUuid.test(input.requestKey) ||
          !(config.sandbox ? isNmiSandboxPaymentToken : isGpGivingCardToken)(input.cardToken) ||
          (config.sandbox && Object.hasOwn(input, 'setupToken')) ||
          (Object.hasOwn(input, 'setupToken') && (typeof input.setupToken !== 'string' || !SETUP_TOKEN.test(input.setupToken)))) {
        throw new Error('Unsupported input.');
      }
    } catch {
      return reply(400, { status: 'invalid_request' });
    }

    if (input.organizationId !== config.organizationId) return reply(403, { status: 'unavailable' });
    const authorization = request.headers.get('Authorization');
    if (Boolean(authorization) === Boolean(input.setupToken)) return reply(401, { status: 'identity_required' });

    let authority;
    try {
      if (input.setupToken) {
        authority = { setup_hash: await setupDigest(input.setupToken) };
      } else {
        if (!/^Bearer [A-Za-z0-9_.-]{20,4096}$/.test(authorization)) return reply(401, { status: 'identity_required' });
        const authResponse = await fetcher(config.project + '/auth/v1/user', {
          headers: { apikey: config.publicKey, Authorization: authorization },
          redirect: 'error',
          signal: AbortSignal.timeout(5000),
        });
        if (!authResponse.ok) return reply(401, { status: 'identity_required' });
        const user = await authResponse.json();
        if (!gpUuid.test(user.id || '') || !user.email_confirmed_at || user.is_anonymous ||
            (config.sandbox && !config.testActorIds.has(user.id))) {
          return reply(401, { status: 'identity_required' });
        }
        authority = { actor_id: user.id };
      }

      const rpc = (action, payload) => fetcher(config.project + '/rest/v1/rpc/gp_giving_enrollment_service', {
        method: 'POST',
        redirect: 'error',
        headers: {
          apikey: config.serviceKey,
          Authorization: 'Bearer ' + config.serviceKey,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          p_action: action,
          p_org: config.organizationId,
          p_payload: { ...authority, request_key: input.requestKey, ...payload },
        }),
        signal: AbortSignal.timeout(10000),
      });

      const prepared = await rpc('prepare');
      if (!prepared.ok) {
        if (prepared.status === 401 || prepared.status === 403) return reply(403, { status: 'unavailable' });
        throw new Error('Enrollment preparation failed.');
      }
      const plan = await prepared.json();
      if (!gpUuid.test(plan.person_id || '') || typeof plan.needs_preauthorization !== 'boolean') {
        throw new Error('Invalid enrollment plan.');
      }

      const completed = { person_id: plan.person_id };
      if (plan.needs_preauthorization) {
        const operationKey = [config.organizationId, plan.person_id];
        if (!config.sandbox) operationKey.push(input.requestKey.toLowerCase());
        const result = await processor.enrollVault({
          cardToken: input.cardToken,
          idempotencyKey: operationKey.join(':'),
        });
        if (result.preauthorizationAmountCents !== 0) throw new Error('Invalid preauthorization amount.');
        if (result.state === 'failed') return reply(422, { status: 'declined' });
        if (result.state !== 'enrolled' || typeof result.vaultReference !== 'string') {
          throw new Error('Missing vault reference.');
        }
        completed.vault_reference = result.vaultReference;
      }

      const finalized = await rpc('complete', completed);
      if (!finalized.ok || (await finalized.json()).enrolled !== true) {
        if (finalized.status === 401 || finalized.status === 403) return reply(403, { status: 'unavailable' });
        throw new Error('Enrollment completion failed.');
      }
      return reply(200, { status: 'enrolled', preauthorizationAmountCents: 0 });
    } catch {
      return reply(503, { status: 'held' });
    }
  };
}
