// Champion Life acceptance only. The public URL is a route selector, never
// authority to name the account, processor, environment or signing key.
import {readSigned} from './envelope.mjs';
import {webhookProjection} from '../_shared/payments/nmi.mjs';

export const project = 'https://rypmibgtfdynbxcrdtvc.supabase.co';
const path = '/nmi-giving-webhook';
const profile = Object.freeze({
  organization: '4e248565-53a4-4d16-a63a-bbbb88369100',
  gateway: '4e248565-53a4-4d16-a63a-bbbb88369101',
  signingBinding: 'GP_GIVING_1370202_TEST_MODE_WEBHOOK_SIGNING_KEY',
  processors: Object.freeze(['8494014', '8494089', '8494077', '8494076']),
});

// The exact pair registered in the partner portal is a historical public
// address. Resolve it *before* looking up the canonical account. It never
// grants access to the old organization's records, keys or checkout.
const routes = new Map([
  [profile.gateway, {organization:profile.organization, target:profile}],
  ['7fd20a07-1839-40fb-a852-3a99dd2cbb1f', {
    organization:'7fd20a07-1839-40fb-a852-3a99dd2cbb10', target:profile,
  }],
]);
const types = new Map([
  ['transaction.sale.success','sale'],
  ['transaction.refund.success','refund'],
  ['transaction.void.success','void'],
]);
const check = value => { if (!value) throw Error('Invalid giving delivery'); };

function selectRoute(request) {
  const {pathname,searchParams:q} = new URL(request.url);
  check(pathname === path || pathname === '/functions/v1' + path);
  const route = routes.get(q.get('gateway'));
  check(route && q.get('organization') === route.organization &&
    q.getAll('organization').length === 1 && q.getAll('gateway').length === 1 &&
    [...q].length === 2);
  return route.target;
}

function identifier(value) {
  check(typeof value === 'string' || Number.isSafeInteger(value));
  return String(value);
}

function projectSignedEvent(payload, target) {
  const action = types.get(payload.event_type);
  const body = payload.event_body;
  check(action && body?.features?.is_test_mode === true);
  check(typeof payload.event_type === 'string' && typeof payload.event_id === 'string');
  check(!Array.isArray(body) && !Array.isArray(body.features));
  const event = webhookProjection(JSON.stringify(payload));
  check(event.kind === 'transaction' && target.processors.includes(event.processor_id));
  // Multiple representations in a delivery must agree, even in nested action fields.
  for (const part of [payload, body, body.action]) {
    if (part === undefined) continue;
    check(part && typeof part === 'object' && !Array.isArray(part));
    if ('features' in part) check(part.features && typeof part.features === 'object' && !Array.isArray(part.features));
    if ('merchant' in part) check(identifier(part.merchant?.id) === event.merchant_reference);
    if ('merchant_id' in part) check(identifier(part.merchant_id) === event.merchant_reference);
    if ('processor_id' in part) check(identifier(part.processor_id) === event.processor_id);
    if ('action_type' in part) check(part.action_type === action);
    if ('success' in part) check([true,1,'1'].includes(part.success));
    if ('response_code' in part) check(identifier(part.response_code) === '100');
    for (const key of ['transaction_id','transactionid']) {
      if (key in part) check(identifier(part[key]) === event.provider_reference);
    }
    for (const key of ['test_mode','is_test_mode']) {
      if (key in part) check(part[key] === true);
      if (part.features && key in part.features) check(part.features[key] === true);
    }
    // Recurring event handling requires a separately bound subscription.
    check(!('subscription' in part) && !('subscription_id' in part));
  }
  return event;
}

function reply(status, fields={}) {
  return Response.json({accepted:status===200,...fields}, {
    status,headers:{'cache-control':'no-store','x-content-type-options':'nosniff'},
  });
}

export function createGivingWebhook(env, fetcher=fetch) {
  return async request => {
    if (request.method !== 'POST') return reply(405);
    if (env.get('SUPABASE_URL') !== project) return reply(503);
    let target;
    try { target = selectRoute(request); } catch { return reply(404); }

    const key = env.get(target.signingBinding);
    if (!key || key.trim().length < 16) return reply(503);
    let event, digest;
    try {
      const verified = await readSigned(request,key);
      event = projectSignedEvent(verified.payload,target);
      digest = verified.digest;
    } catch { return reply(400); }

    const backend = env.get('SUPABASE_SERVICE_ROLE_KEY');
    if (!backend) return reply(503);
    const rpc = async (action,fields={}) => {
      const res = await fetcher(project+'/rest/v1/rpc/nmi_giving_service',{
        method:'POST',redirect:'error',cache:'no-store',signal:AbortSignal.timeout(10000),
        headers:{'Content-Type':'application/json',apikey:backend,Authorization:'Bearer '+backend},
        body:JSON.stringify({p_action:action,p_org:target.organization,
          p_payload:{...fields,gateway_id:target.gateway}}),
      });
      if (res.status === 409) throw new RangeError('Conflicting delivery');
      if (!res.ok) throw Error('Giving record unavailable');
      return res.json();
    };
    try {
      // webhook_scope selects the verified sandbox account by both canonical
      // IDs. The webhook RPC rechecks its merchant in the write transaction.
      const account = await rpc('webhook_scope');
      if (!account?.merchant_reference || account.merchant_reference !== event.merchant_reference ||
        target.signingBinding !== 'GP_GIVING_'+account.merchant_reference+'_TEST_MODE_WEBHOOK_SIGNING_KEY') {
        return reply(409);
      }
      const receipt = await rpc('webhook',{
        event_id:event.event_id,digest,kind:event.kind,status:event.status,
        merchant_reference:account.merchant_reference,processor_id:event.processor_id,
        provider_reference:event.provider_reference,
      });
      // The giving service owns replay protection and any verification job.
      // A signature never authorizes a sale, a direct posting or a Query retry.
      if (receipt?.duplicate === true) return reply(200,{duplicate:true});
      if (receipt?.accepted !== true || receipt.financial_posting !== false) return reply(503);
      const disposition = receipt.unmatched === true ? 'unmatched' :
        receipt.lookup_id ? 'verification_pending' : 'recorded';
      return reply(200,{duplicate:false,disposition});
    } catch (error) { return reply(error instanceof RangeError ? 409 : 503); }
  };
}
