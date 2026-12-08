import { createFakeGpGivingProcessor } from '../_shared/payments/gp-giving-processor.mjs';
import { createGpGivingLedger, createGpGivingLedgerStore } from '../_shared/giving/gp-giving-ledger.mjs';
import { gpUuid } from '../_shared/giving/gp-giving-rehearsal.mjs';
import { gpSandboxRequestAllowed } from '../_shared/giving/gp-giving-sandbox-config.mjs';
import { createFakeGpGivingMessaging } from '../_shared/giving/gp-giving-text.mjs';

const actions = {
  funds: [],
  create: ['requestKey', 'designations', 'source', 'streamTag', 'attributedFundCode'],
  submit: ['checkoutId'],
  status: ['checkoutId'],
  settle: ['checkoutId'],
  refund: ['checkoutId', 'legId'],
  void: ['checkoutId', 'legId'],
};
const adjustments = new Set(['refund', 'void']);
const watchStream = /^(?:watch|youtube-[A-Za-z0-9_-]{11}|facebook-[0-9]{1,25}|scheduled-(?:morning-prayer|sunday-prayer|sunday-worship|wednesday-worship)-[0-9]{13})$/;
const uuid = value => typeof value === 'string' && gpUuid.test(value);

function validAttribution({ source, streamTag, attributedFundCode }) {
  if (source === 'web') return streamTag === undefined && attributedFundCode === undefined;
  if (attributedFundCode !== 'main' || typeof streamTag !== 'string') return false;
  if (source === 'watch') return watchStream.test(streamTag);
  return source === 'app' && ['give', 'tap'].includes(streamTag);
}

async function readBody(request) {
  const reader = request.body?.getReader();
  if (!reader) throw new Error('Missing checkout request');
  const decoder = new TextDecoder('utf-8', { fatal: true });
  let body = '';
  let size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > 12_288) {
      await reader.cancel();
      throw new Error('Checkout request is too large');
    }
    body += decoder.decode(value, { stream: true });
  }
  return JSON.parse(body + decoder.decode());
}

function validRequest(data) {
  if (!data || typeof data !== 'object' || !Object.hasOwn(actions, data.action) ||
      Object.keys(data).some(key => key !== 'action' && !actions[data.action].includes(key))) return false;
  if (data.action === 'funds') return true;
  if (adjustments.has(data.action)) return uuid(data.checkoutId) && uuid(data.legId);
  if (data.action !== 'create') return uuid(data.checkoutId);
  return uuid(data.requestKey) && validAttribution(data) &&
    Array.isArray(data.designations) && data.designations.length > 0 && data.designations.length <= 20 &&
    data.designations.every(line => line && Object.keys(line).length === 2 && uuid(line.fundId) &&
      Number.isSafeInteger(line.amountCents) && line.amountCents > 0 && line.amountCents <= 99_999_999);
}

/**
 * @param {import('../_shared/payments/gp-giving-processor.mjs').GpGivingProcessor &
 *   Partial<Pick<ReturnType<typeof createFakeGpGivingProcessor>, 'settle'>>} [processor]
 */
export function createGpGivingCheckoutHandler(config, fetcher = fetch, processor = createFakeGpGivingProcessor(), createMessaging = createFakeGpGivingMessaging) {
  const { project, publicKey, serviceKey, organizationId, origins } = config;
  async function rpc(name, action, org, payload) {
    const response = await fetcher(project + '/rest/v1/rpc/' + name, {
      method: 'POST',
      redirect: 'error',
      headers: { apikey: serviceKey, Authorization: 'Bearer ' + serviceKey, 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_action: action, p_org: org, p_payload: payload }),
      signal: AbortSignal.timeout(10_000)
    });
    if (response.ok) return response.json();
    const details = await response.json().catch(() => ({}));
    throw Object.assign(new Error('Rehearsal checkout data unavailable'), { code: details.code });
  }

  const ledger = createGpGivingLedger({
    store: createGpGivingLedgerStore({
      rpc: (action, org, payload) => rpc('gp_giving_ledger', action, org, payload),
      receiptRpc: (action, org, payload) => rpc('gp_giving_receipt', action, org, payload),
    }),
    processor
  });

  return async function handle(request) {
    const headers = { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', Vary: 'Origin' };
    const reply = (status, body) => new Response(JSON.stringify(body), { status, headers });
    const origin = request.headers.get('Origin');
    if (!config.enabled || !origins.includes(origin)) return reply(503, { error: 'rehearsal_unavailable' });
    headers['Access-Control-Allow-Origin'] = origin;
    headers['Access-Control-Allow-Headers'] = 'authorization, apikey, content-type, x-gp-candidate-sha';
    headers['Access-Control-Allow-Methods'] = 'POST, OPTIONS';
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers });
    if (request.method !== 'POST') return reply(405, { error: 'method_not_allowed' });
    if (!gpSandboxRequestAllowed(config, request)) return reply(403, { error: 'checkout_unavailable' });

    let data;
    try {
      data = await readBody(request);
      if (!validRequest(data)) return reply(400, { error: 'invalid_checkout_request' });
      if (adjustments.has(data.action) && !config.sandbox) return reply(400, { error: 'invalid_checkout_request' });
    } catch {
      return reply(400, { error: 'invalid_checkout_request' });
    }

    const authorization = request.headers.get('Authorization') || '';
    if (!/^Bearer [A-Za-z0-9_.-]{20,4096}$/.test(authorization)) return reply(401, { error: 'sign_in_required' });
    try {
      const auth = await fetcher(project + '/auth/v1/user', {
        headers: { apikey: publicKey, Authorization: authorization },
        redirect: 'error',
        signal: AbortSignal.timeout(5_000)
      });
      if (!auth.ok) return reply(401, { error: 'sign_in_required' });
      const actor = await auth.json();
      if (!uuid(actor.id) || !actor.email_confirmed_at || actor.is_anonymous ||
          (config.sandbox && !config.testActorIds.has(actor.id))) {
        return reply(401, { error: 'sign_in_required' });
      }
      if (adjustments.has(data.action) && !config.testOperatorIds?.has(actor.id)) {
        return reply(403, { error: 'checkout_unavailable' });
      }
      const funds = async () => ledger.listFunds({ organizationId });
      const binding = await rpc('gp_giving_enrollment_service', 'lookup', organizationId, { actor_id: actor.id });
      if (data.action === 'funds') return reply(200, { funds: await funds(), enrolled: Boolean(binding?.vault_reference) });
      if (!uuid(binding?.person_id) || !binding?.vault_reference) {
        return reply(403, { error: 'enrollment_required' });
      }
      const giver = { organizationId, personId: binding.person_id };
      if (data.action !== 'create') {
        const identity = { ...giver, checkoutId: data.checkoutId };
        if (adjustments.has(data.action)) {
          const adjustment = { ...identity, legId: data.legId };
          const result = data.action === 'refund' ? await ledger.refundLeg(adjustment) : await ledger.voidLeg(adjustment);
          return reply(200, result);
        }
        let checkout;
        if (data.action === 'submit') {
          checkout = await ledger.submitCheckout({ ...identity, vaultReference: binding.vault_reference });
        } else if (data.action === 'settle' && !config.sandbox) {
          checkout = await ledger.settleCheckout(identity);
        } else {
          checkout = await ledger.getCheckout(identity);
        }
        if (config.sandbox) {
          if (data.action === 'settle') {
            const observed = new Set();
            for (const leg of checkout.legs) {
              if (!['submitted', 'settled'].includes(leg.state) || !leg.transactionReference ||
                  observed.has(leg.transactionReference)) continue;
              observed.add(leg.transactionReference);
              checkout = await ledger.reconcileLeg({ ...identity, legId: leg.id });
            }
          }
          const receipt = config.previewReceipt;
          if (checkout.legs.length && checkout.legs.every(leg => ['settled', 'failed'].includes(leg.state))) {
            if (receipt) {
              const dispatch = await ledger.deliverReceipt(identity, receipt.recipient, receipt.messaging);
              if (dispatch) return reply(200, { ...checkout, receiptDispatch: dispatch });
            } else {
              await rpc('gp_giving_receipt', 'claim', organizationId, { ...identity, recipient: actor.email });
            }
          }
        } else {
          await ledger.deliverReceipt(identity, actor.email, createMessaging());
        }
        return reply(200, checkout);
      }
      let attributedFundId;
      if (data.attributedFundCode) {
        const attributedFund = (await funds()).find(fund => fund.code === data.attributedFundCode);
        if (!attributedFund || !data.designations.some(line => line.fundId === attributedFund.id)) {
          return reply(400, { error: 'attributed_fund_required' });
        }
        attributedFundId = attributedFund.id;
      }
      return reply(200, await ledger.createCheckout({
        ...giver, householdId: binding.household_id, requestKey: data.requestKey,
        designations: data.designations, source: data.source, streamTag: data.streamTag,
        attributedFundId
      }));
    } catch (error) {
      if (error.code === '23505') return reply(409, { error: 'checkout_conflict' });
      if (error.code === '42501') return reply(403, { error: 'checkout_unavailable' });
      if (error.code === '22023' || error.code === '22P02') {
        return reply(400, { error: 'invalid_checkout_request' });
      }
      if (error.code === 'P0002') return reply(404, { error: 'checkout_unavailable' });
      return reply(503, { error: 'checkout_unavailable' });
    }
  };
}
