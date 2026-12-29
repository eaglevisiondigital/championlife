// TEST only. A successful acknowledgement means durable signed evidence,
// never settlement. No checkout, gateway client or ambient credentials here.
import {project,merchant,verifyMap} from '../plan.mjs';
import {readSigned} from './envelope.mjs';

export const endpoint = project + '/functions/v1/gp-test-1370202-webhook';
export const signingBinding = 'GP_GIVING_1370202_TEST_MODE_WEBHOOK_SIGNING_KEY';
const kinds = new Map([
  ['transaction.sale.success','sale'],
  ['transaction.refund.success','refund'],
  ['transaction.void.success','void'],
]);
const protectedIds = new Set(['142b386e-c88e-4e16-b0b5-cc6da822824a','960c7207-aea4-4036-990f-de78fcd47573']);
const check = ok => { if (!ok) throw Error('Invalid TEST event'); };
const object = x => x && typeof x === 'object' && !Array.isArray(x);
function identifier(value) {
  check(typeof value === 'string' || Number.isSafeInteger(value));
  const id = String(value);
  check(/^[1-9]\d{0,31}$/.test(id));
  return id;
}
// Mirror the shared webhook redaction rule for event and transaction IDs.
// Processor and settlement MID fields have their own pinned formats.
function transaction(value) {
  const id=identifier(value);
  check(!/^\d{13,19}$/.test(id));
  return id;
}
function reference(value) {
  check(typeof value === 'string' && /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(value));
  check(!protectedIds.has(value));
  return value;
}
function currency(value) {
  check(value==='USD' || value==='CAD');
  return value;
}
function amount(value) {
  check(typeof value === 'string' || Number.isFinite(value));
  const match = /^([1-9]\d{0,3})(?:\.(\d{1,2}))?$/.exec(String(value));
  check(match);
  return match[1] + (match[2] || '').padEnd(2,'0');
}

// Require agreement when a provider supplies more than one spelling.
function optional(parse,...fields) {
  const values = fields.filter(x=>x!==undefined).map(parse);
  check(values.every(x=>x===values[0]));
  return values[0] ?? null;
}

function projectEvent(payload,routing) {
  const {event_id:id,event_type:type,event_body:b} = payload;
  const kind = kinds.get(type);
  check(kind && object(b) && object(b.features) && object(b.merchant));
  check(typeof id==='string' && /^[a-zA-Z0-9_-]{1,120}$/.test(id) && !/^\d{13,19}$/.test(id));
  check(!protectedIds.has(id.toLowerCase()));
  check(b.features.is_test_mode===true && identifier(b.merchant.id)===merchant);
  const processor = identifier(b.processor_id);
  const route = Object.entries(routing.routes).find(([,r])=>r.processor===processor);
  check(route);
  const [destination,{mid}] = route;
  const tx = transaction(b.transaction_id);
  if ('action' in b) check(object(b.action));
  const sources = [payload,b,b.action].filter(Boolean);
  for (const x of sources) {
    check(!('subscription' in x) && !('subscription_id' in x));
    if ('merchant' in x) check(object(x.merchant) && identifier(x.merchant.id)===merchant);
    if ('merchant_id' in x) check(identifier(x.merchant_id)===merchant);
    if ('features' in x) check(object(x.features));
    for (const k of ['test_mode','is_test_mode']) {
      if (k in x) check(x[k]===true);
      if (x.features && k in x.features) check(x.features[k]===true);
    }
    if ('processor_id' in x) check(identifier(x.processor_id)===processor);
    if ('mid' in x) check(identifier(x.mid)===mid);
    if ('transaction_id' in x) check(transaction(x.transaction_id)===tx);
    if ('transactionid' in x) check(transaction(x.transactionid)===tx);
    if ('action_type' in x) check(x.action_type===kind);
    if ('success' in x) check([true,1,'1'].includes(x.success));
    if ('response_code' in x) check([100,'100'].includes(x.response_code));
    if ('order_details' in x) check(object(x.order_details));
  }
  const original = optional(transaction,...sources.flatMap(x=>[x.original_transaction_id,x.parent_transaction_id]));
  check(kind!=='sale' || original===null);
  return {id,kind,tx,details:{
    merchant,test:true,processor,destination,mid,original,
    currency:optional(currency,...sources.map(x=>x.currency)),
    reference:optional(reference,...sources.flatMap(x=>[x.order_id,x.orderid,x.order_details?.order_id])),
    amount_minor:optional(amount,...sources.map(x=>x.amount)),
  }};
}

function reply(status,duplicate=false) {
  return Response.json(status===200 ? {accepted:true,duplicate} : {accepted:false},
    {status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
}

// query must return rows only after the single statement has committed.
// The dedicated role may execute receive_webhook only. No fallback to 1376550.
export function createWebhook({project:host,enabled,routing,readSecret,query}) {
  const map = structuredClone(routing);
  return async request => {
    if (request.url!==endpoint) return reply(404);
    if (request.method!=='POST') return reply(405);
    if (host!==project || enabled!==true || typeof query!=='function') return reply(503);
    let secret;
    try {
      await verifyMap(map);
      secret = await readSecret(signingBinding);
      check(typeof secret==='string' && secret.trim().length>=16);
    } catch { return reply(503); }
    let delivery;
    try {
      const {payload,digest} = await readSigned(request,secret);
      const {id,kind,tx,details} = projectEvent(payload,map);
      delivery = [id,digest,kind,tx,JSON.stringify(details)];
    } catch { return reply(400); }
    try {
      const rows = await query(
        'select gp_split_test.receive_webhook($1,$2,$3,$4,$5::jsonb) as outcome',delivery);
      if (rows.length===1 && ['recorded','duplicate'].includes(rows[0].outcome)) {
        return reply(200,rows[0].outcome==='duplicate');
      }
      return reply(503);
    } catch (error) {
      return reply(error?.code==='GP409' ? 409 : 503);
    }
  };
}
