import {observe} from './handle.mjs';
import {confirmSale} from './confirmation.mjs';
// Preserves the bounded, strict UTF-8 signature reader deployed as acceptance v9.
// Source e1abdef, with an additional TEST-only scope check before secret selection.
import {organization, gateway as testGateway, merchant} from './runtime.mjs';
import {testProcessor} from './query-auth.mjs';
import { dedicatedAcceptance } from '../_shared/payments/acceptance-pin.mjs';
import { verifyNmiWebhook, webhookProjection } from '../_shared/payments/nmi.mjs';
import { executeNmiGiving } from '../_shared/payments/nmi-executor.mjs';

// The webhook uses server authentication on the dedicated acceptance project.
// The separate public giving application and its browser origins remain independently pinned.
export const NMI_GIVING_WEBHOOK_ACCEPTANCE_PIN = Object.freeze({
  name: 'champion-life-nmi-giving-acceptance',
  project: 'https://rypmibgtfdynbxcrdtvc.supabase.co',
});

const uuidPattern = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const deliveryByteLimit = 262144;
const deliveryDecoder = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true });

async function readDelivery(req) {
  const reader = req.body?.getReader();
  if (!reader) throw Error('Missing webhook delivery');
  const chunks = [];
  let length = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    length += value.length;
    if (length > deliveryByteLimit) {
      await reader.cancel();
      throw Error('Webhook delivery too large');
    }
    chunks.push(value);
  }
  const bytes = new Uint8Array(length);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.length;
  }
  return bytes;
}

/** @param {(name: string) => string} [readSecret] */
export function createGivingWebhook(config, fetcher = fetch, readSecret = () => '') {
  return async req => {
    const reply = (status, payload) => new Response(JSON.stringify(payload), {
      status,
      headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
    });
    if (req.method !== 'POST') return reply(405, { accepted: false });
    if (config.project !== NMI_GIVING_WEBHOOK_ACCEPTANCE_PIN.project ||
        !dedicatedAcceptance(config) || config.enabled !== true || !config.serviceKey) {
      return reply(503, { accepted: false });
    }
    try {
      const url = new URL(req.url);
      const org = url.searchParams.get('organization');
      const gateway = url.searchParams.get('gateway');
      if (org!==organization || gateway!==testGateway ||
          url.searchParams.getAll('organization').length!==1 || url.searchParams.getAll('gateway').length!==1 ||
          !uuidPattern.test(org || '') || !uuidPattern.test(gateway || '')) {
        throw Error('Missing webhook scope');
      }
      const rpc = async (action, orgId, payload) => {
        const result = await fetcher(config.project + '/rest/v1/rpc/nmi_giving_service', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            apikey: config.serviceKey,
            Authorization: 'Bearer ' + config.serviceKey,
          },
          body: JSON.stringify({ p_action: action, p_org: orgId, p_payload: payload }),
          redirect: 'error',
          signal: AbortSignal.timeout(10000),
        });
        if (!result.ok) throw Error('Webhook persistence unavailable');
        return result.json();
      };

      const bytes = await readDelivery(req);
      const raw = deliveryDecoder.decode(bytes);
      const secret = readSecret('PAYMENTS_' + gateway.replaceAll('-', '').toUpperCase() + '_SANDBOX_WEBHOOK_V1');
      if (!await verifyNmiWebhook(raw, req.headers.get('Webhook-Signature'), secret)) {
        throw Error('Invalid webhook signature');
      }
      const event = webhookProjection(raw);
      if (event.merchant_reference!==merchant || JSON.parse(raw).event_body?.features?.is_test_mode!==true) {
        throw Error('Expected TEST delivery');
      }
      // The signature and digest cover the original bytes. Only the scoped
      // RPC projection uses aliases. SQL still matches the frozen leg route.
      const processor = testProcessor(event.processor_id);
      if (event.kind!=='subscription' && !['ccprocessora','ccprocessorb'].includes(processor)) {
        throw Error('Unexpected TEST processor');
      }
      const scope = await rpc('webhook_scope', org, { gateway_id: gateway });
      if (event.merchant_reference !== scope.merchant_reference) {
        throw Error('Webhook merchant mismatch');
      }
      const digest = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)),
        byte => byte.toString(16).padStart(2, '0')).join('');
      // Persist safe identifiers and the digest. The original event body is never stored.
      const subscription = JSON.parse(raw).event_body?.subscription?.id;
      const payload = {
        gateway_id: gateway,
        event_id: event.event_id,
        digest,
        merchant_reference: event.merchant_reference,
        processor_id: processor,
        provider_reference: event.provider_reference,
        kind: event.kind,
        status: event.status,
      };
      if (typeof subscription === 'string' && /^[A-Za-z0-9_-]{1,120}$/.test(subscription)) {
        payload.subscription_reference = subscription;
      }
      if (scope.deferred_sale===true && JSON.parse(raw).event_type==='transaction.sale.success' &&
          processor==='ccprocessora' && event.kind==='transaction' && event.status==='captured' &&
          !Object.hasOwn(JSON.parse(raw).event_body,'subscription')) payload.signed_sale=true;
      const accepted = await rpc('webhook', org, payload);
      if (accepted.lookup_id && accepted.linked_sale) {
        await observe({config,readSecret,fetcher,rpc,confirmSale},org,accepted.session_id,
          accepted.linked_sale,event.provider_reference,accepted);
      } else if (accepted.lookup_id) {
        await executeNmiGiving({
          config, organization_id: org, session_id: accepted.session_id,
          id: accepted.lookup_id, rpc, fetcher, readSecret,
        });
      }
      return reply(200, { accepted: true, duplicate: accepted.duplicate === true });
    } catch {
      return reply(409, { accepted: false, retry_automatically: false });
    }
  };
}
