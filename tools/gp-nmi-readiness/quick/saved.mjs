// Server-only helpers. The old generic quick-saved endpoint is retired.
// Soul Fuel accepts only the three explicitly registered SowGo streams.
import target from '../target.json' with {type:'json'};
import {org} from '../care/source.mjs';
import {testProcessor} from '../edge/query-auth.mjs';
import {reference} from '../../../supabase/functions/_shared/payments/nmi.mjs';

export const origin='https://deploy-preview-268--championlifechurch.netlify.app';
export const check=x=>{if(!x)throw Error('Soul Fuel held');};
export const uuid=x=>typeof x==='string' && /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(x) &&
  !['142b386e-c88e-4e16-b0b5-cc6da822824a','960c7207-aea4-4036-990f-de78fcd47573'].includes(x);

const streams=new Map([['soul-fuel','21131'],['soul-partner','21132'],['soul-thomas','4144']]);
export function soulFund(stream,fundId){
  const code=streams.get(stream);
  const matches=target.funds.filter(f=>code && f.code===code);
  if(matches.length!==1 || !uuid(matches[0].id) ||
    (fundId!==undefined && fundId!==matches[0].id))return null;
  return Object.freeze({...matches[0]});
}

// Method may come from an active recurring enrollment or the verified wallet
// registration of a prior one-time gift. No assumption of vault portability.
export function currentMethod(m,person,stream,day){
  check(uuid(person) && m?.person===person && uuid(m.id) && Number.isSafeInteger(m.version) && m.version>0 &&
    m.project===target.projectRef && m.merchant==='1376550' && m.testMode===true &&
    m.processorId==='8548095' && m.route==='ccprocessorb' && uuid(m.fundId) && soulFund(stream,m.fundId) &&
    m.verified===true && m.active===true && m.currentMandate===true && m.priorSettled===true &&
    m.allowCustomerInitiated===true && ['USD','CAD'].includes(m.currency) &&
    typeof m.last4==='string' && /^\d{4}$/.test(m.last4) && /^20\d\d-(0[1-9]|1[0-2])$/.test(m.expiry) &&
    m.expiry>=day.slice(0,7) && reference(m.initialTransactionId) && reference(m.vaultRef));
  const {id,version,last4,expiry,currency,fundId}=m;
  return {id,version,last4,expiry,currency,fundId};
}

export function authorized(p,plan){
  return p?.project===target.projectRef && p.merchant==='1376550' && p.testMode===true &&
    p.freshIntent===true && p.windowOpen===true && p.queryReady===true && p.currentMandate===true &&
    p.routeVerified===true && p.canonicalOrder===true && p.claimed===true &&
    p.webhookReceiptOnly===true && p.dispatch===true && p.streamLive===true &&
    p.vaultReady===true && p.receiptOwnerVerified===true && p.processorId==='8548095' &&
    p.route==='ccprocessorb' && uuid(p.fundId) && !!soulFund(p.stream,p.fundId) &&
    Object.keys(plan).every(k=>p[k]===plan[k]);
}

function matches(row,p) {
  return row?.merchant_reference==='1376550' && row.order_reference===p.attemptId &&
    testProcessor(row.processor_id)==='ccprocessorb' && row.amount_minor===String(p.cents) &&
    row.currency===p.currency;
}

export async function verify(query,postings,plan,sale){
  // Independent Query and canonical ledger evidence only. Settlement and
  // schedule creation remain owned by the existing authenticated webhook.
  if(plan.route!=='ccprocessorb' || !soulFund(plan.stream,plan.fundId))return 'review';
  const q=await query(plan);
  if(!matches(q,plan) || q.authoritative!==true || q.refunded_minor!=='0')return 'review';
  const tx=reference(q.provider_reference);
  if(sale?.provider_reference!==undefined && sale.provider_reference!==tx)return 'review';
  const rows=await postings(plan,tx);
  if(!Array.isArray(rows))return 'review';
  if(sale?.status==='failed' && q.status==='failed' && !rows.length &&
    ['declined','expired_card','invalid_payment_method','insufficient_funds'].includes(sale.category) &&
    q.category===sale.category)return 'declined';
  const [r]=rows;
  if((sale && (!['captured','settled'].includes(sale.status) || sale.provider_reference!==tx)) ||
    q.status!=='settled' || rows.length!==1 || !matches(r,plan) ||
    r.session_id!==plan.orderId || r.organization_id!==org || r.gateway_id!==target.gateway ||
    r.person_id!==plan.person || r.fund_id!==plan.fundId || r.provider_reference!==tx ||
    r.source!=='nmi_sandbox' || r.valid!==true || r.status!=='settled' || r.kind!=='gift' ||
    r.original_id!==null || !uuid(r.id) || !uuid(r.line_id) ||
    r.frequency!==plan.frequency || r.signed_event_verified!==true)return 'review';
  if(plan.recurringConsent ? (!uuid(r.instruction_id) || r.instruction_id===plan.id ||
    r.mandate_confirmed!==true) : r.instruction_id!==null)return 'review';
  return 'paid';
}
