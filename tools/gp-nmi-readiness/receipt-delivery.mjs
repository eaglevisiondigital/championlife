// Acceptance only. An authorized operator supplies the database and Resend
// adapters. No secrets, HTTP routes, automatic retries or scheduled sends.
import {renderGivingNotice, assertBranded} from './giving-email.mjs';
const protectedIds = new Set(['142b386e-c88e-4e16-b0b5-cc6da822824a','960c7207-aea4-4036-990f-de78fcd47573']);
const fresh = value => typeof value==='string' &&
  /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(value) && !protectedIds.has(value);
const simulator = 'delivered@resend.dev';
// The ruled-funds.sql claim pins General Offering (1211) for both channels.
// Historical bb47 is a separate identity, never a substitute on new sends.
const currentFund = 'General Offering';
const historicalFund = 'Where Most Needed';
const fixtureScope = scope => (scope.recipient===undefined || scope.recipient===simulator) &&
  typeof scope.transaction_id==='string' && scope.transaction_id.startsWith('fixture-') &&
  fresh(scope.transaction_id.slice(8));
const check = ok => { if (!ok) throw Error('TEST receipt evidence mismatch. Stop and review.'); };

export function envelope(item, scope) {
  return checkedEnvelope(item,scope,currentFund);
}

function checkedEnvelope(item, scope, fund) {
  const fixture = scope.channel==='simulator';
  check(scope.project==='rypmibgtfdynbxcrdtvc' && scope.merchant==='1376550' &&
    item?.merchant===scope.merchant && item.channel===scope.channel && (fixture || item.channel==='supervised'));
  check(fresh(item.order_id) && fresh(item.receipt_id) && item.order_id!==item.receipt_id &&
    scope.order_id===item.order_id && scope.receipt_id===item.receipt_id &&
    item.idempotency_key==='gp-test-1376550-'+item.receipt_id && item.amount_minor===500 &&
    item.currency==='USD' && item.fund===fund && (scope.fund===undefined || scope.fund===fund));
  check(typeof item.transaction_id==='string' && item.transaction_id===scope.transaction_id &&
    !protectedIds.has(item.transaction_id.toLowerCase()));
  if (fixture) {
    check(item.recipient===simulator && fixtureScope(scope));
  } else {
    // Compare to the separately reviewed export and TEST inbox. The SQL
    // claim also binds this destination to the designated original checkout.
    check(scope.partner_verified===true && scope.recipient===item.recipient && item.recipient!==simulator &&
      /^[a-zA-Z0-9._+-]+@[a-zA-Z0-9.-]+$/.test(item.recipient) &&
      /^[A-Za-z0-9_-]{1,64}$/.test(item.transaction_id) && !/^(fixture|mock|synthetic|pending)/i.test(item.transaction_id));
  }
  return {
    from:'Champion Life Giving TEST <receipts-test@auth.championlifefwb.com>',
    to:[item.recipient],idempotencyKey:item.idempotency_key,
    ...renderGivingNotice(fixture?'delivery_check':'receipt',{...item,sandbox:true}),
  };
}

// No retries. Once claimed, ambiguous transport results require a provider
// lookup. Store the accepted ID before checking for delivery.
export async function dispatchReceipt(scope, {claim,send,record,lookup}) {
  check(fresh(scope.receipt_id) && fresh(scope.order_id) && scope.project==='rypmibgtfdynbxcrdtvc' &&
    scope.merchant==='1376550' && (scope.fund===undefined || scope.fund===currentFund) &&
    (scope.channel==='simulator' ? fixtureScope(scope) :
      scope.channel==='supervised' && scope.partner_verified===true));
  const item=await claim(scope.receipt_id,scope.channel);
  const payload=envelope(item,scope);
  assertBranded(payload);
  const sent=await send(payload);
  check(fresh(sent?.id));
  await record(item.receipt_id,sent.id,'sent');
  return reconcileReceipt(item,scope,sent.id,{record,lookup});
}
export async function reconcileReceipt(item,scope,id,{record,lookup}) {
  // For pre-1211 simulator mail only, a provider lookup can confirm the
  // original caption and record delivery. Never relabel or resend it.
  const historical=scope.channel==='simulator' && scope.fund===historicalFund;
  const payload=checkedEnvelope(item,scope,historical ? historicalFund : currentFund);
  check(fresh(id));
  const e=await lookup(id);
  check(e?.id===id && e.to?.length===1 && e.to[0]===item.recipient &&
    e.from===payload.from && e.subject===payload.subject && e.text===payload.text && e.html===payload.html &&
    !e.cc?.length && !e.bcc?.length);
  if(e.last_event==='delivered') return record(item.receipt_id,id,'delivered');
  if(['bounced','failed','suppressed'].includes(e.last_event)) return record(item.receipt_id,id,'failed');
  return 'sent';
}
