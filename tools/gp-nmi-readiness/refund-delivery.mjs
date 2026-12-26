// TEST 1376550 only. No mail client, automatic retries or external reads.
// Supply private review inputs independently of the gateway export. Keep the
// operator and the claim SQL out of the browser and both Edge bundles.
import {isDeepStrictEqual as equal} from 'node:util';
import {renderGivingNotice,assertBranded} from './giving-email.mjs';
import {importGateway} from './import-gateway.mjs';

const simulator='delivered@resend.dev';
const uuid=x=>typeof x==='string' && /^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(x) &&
  x!=='00000000-0000-0000-0000-000000000000';
const time=x=>typeof x==='string' && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(x) &&
  Number.isFinite(Date.parse(x)) && new Date(x).toISOString()===x;
const identifiers=['order_id','original_receipt_id','receipt_id','adjustment_id','gift_provider_id'];
const transactions=['transaction_id','refund_transaction_id'];
const fields=['channel','merchant',...identifiers,...transactions,'recipient','currency','amount_minor','original_minor',
  'adjustment_minor','remaining_minor','fund','version','idempotency_key'].sort();
const hold=ok=>{if(!ok)throw Error('HOLD. Review the original gift, full credit and receipt evidence.')};

function checkMovements(item,proof,fixture) {
  const {events,start_at,end_at}=importGateway(proof.review,proof.csv);
  hold(events.length===2 && proof.review.processor_rows['8548094']===2 && proof.review.processor_rows['8548095']===0);
  const gift=events.find(e=>e.kind==='settled_sale'),credit=events.find(e=>e.kind==='settled_refund');
  hold(gift && credit && events.every(e=>e.processor_id==='ccprocessora' && e.transaction_id===item.transaction_id &&
    e.currency==='USD' && e.amount_minor==='500') && gift.order_id===proof.gateway_order &&
    gift.event_id===item.transaction_id && credit.event_id===item.refund_transaction_id);
  hold(time(proof.opened) && time(proof.observed) && start_at<=proof.opened && proof.opened<=gift.posted_at &&
    gift.posted_at<=credit.posted_at && credit.posted_at<end_at && end_at<=proof.observed &&
    (fixture || Date.parse(proof.observed)<=Date.now()));
  const ledger=proof.dashboard;
  hold(ledger?.merchant===item.merchant && ledger.sandbox===true && Array.isArray(ledger.entries) && ledger.entries.length===2);
  hold(ledger.entries.every(e=>e.fund_code==='1211' && e.fund===item.fund && e.designation==='Online' &&
    e.settlement_verified===true && e.session_id===item.order_id && e.transaction_id===item.transaction_id && e.currency==='USD'));
  hold(ledger.entries.some(e=>e.kind==='gift' && e.amount_minor==='500') &&
    ledger.entries.some(e=>e.kind==='refund' && e.amount_minor==='-500'));
}

export function createRefundOperator(scope) {
  const {project,merchant,channel,recipient,gateway_order}=scope;
  const fixture=channel==='simulator';
  const excluded=new Set([scope.protected?.session_id,scope.protected?.attempt_id,scope.protected?.leg_id]);
  hold(project==='rypmibgtfdynbxcrdtvc' && merchant==='1376550' && excluded.size===3 && [...excluded].every(uuid));
  hold(fixture ? recipient===simulator : channel==='supervised' && scope.partner_verified===true &&
    typeof recipient==='string' && recipient.toLowerCase()!==simulator && /^[a-zA-Z0-9._+-]+@[a-zA-Z0-9.-]+$/.test(recipient));
  const fresh=x=>typeof x==='string' && !excluded.has(x.toLowerCase().replace(/^fixture-/,''));
  const messageId=x=>fresh(x) && /^[A-Za-z0-9._@-]{1,180}$/.test(x);
  hold(uuid(gateway_order) && fresh(gateway_order));
  const refs=item=>[...identifiers,...transactions].map(k=>item[k].toLowerCase()).concat(gateway_order);
  const checkProviderId=(item,id)=>hold(uuid(id) && fresh(id) && !refs(item).includes(id));

  function prepare(item,proof) {
    hold(item && equal(Object.keys(item).sort(),fields) && item.merchant===merchant && item.channel===channel &&
      item.recipient===recipient && proof?.project===project && proof.merchant===merchant && proof.channel===channel &&
      proof.recipient===recipient && proof.gateway_order===gateway_order &&
      proof.review?.mode===(fixture?'synthetic_fixture':'nmi_test'));
    hold(item.fund==='General Offering' && item.currency==='USD' && item.amount_minor===500 &&
      item.adjustment_minor===500 && item.original_minor===500 && item.remaining_minor===0 &&
      item.version===2 && item.idempotency_key==='gp-test-1376550-'+item.receipt_id);
    hold(identifiers.every(k=>uuid(item[k]) && fresh(item[k])) &&
      transactions.every(k=>fresh(item[k]) && /^[A-Za-z0-9_-]{1,64}$/.test(item[k]) &&
        (fixture ? item[k].startsWith('fixture-') && uuid(item[k].slice(8)) :
          !/^(fixture|synthetic|mock|pending|gp_tx_|gp_refund_)/i.test(item[k]))));
    hold(new Set(refs(item)).size===8 && [...identifiers,...transactions].every(k=>proof[k]===item[k]));
    hold(proof.gift_delivery==='delivered' && messageId(proof.gift_message_id) &&
      proof.approved===true && proof.recorded===true);
    checkMovements(item,proof,fixture);
    const message={from:'Champion Life Giving TEST <receipts-test@auth.championlifefwb.com>',
      to:[recipient],idempotencyKey:item.idempotency_key,...renderGivingNotice('refund',{...item,sandbox:true})};
    assertBranded(message);
    return {message,fixture,authorized:false,dispatch:false};
  }

  // claim(args) must execute claim-bound.sql and commit with one returned row
  // before accept can run. An ambiguous answer requires read-back, never replay.
  async function handoff(item,proof,{claim,accept,record}) {
    const expected=prepare(item,proof).message;
    const result=await claim([item.receipt_id,item.order_id,item.original_receipt_id,item.adjustment_id,
      item.transaction_id,item.refund_transaction_id,item.gift_provider_id,channel,gateway_order]);
    hold(equal(item,result) && equal(prepare(result,proof).message,expected));
    const receiptId=result.receipt_id;
    const ack=await accept(structuredClone(expected));
    checkProviderId(result,ack?.id);
    hold(await record(receiptId,ack.id,'sent')==='sent');
    return {id:ack.id,state:'sent'};
  }

  // Pure comparison of normalized provider content, attachments, and a separate
  // inbox observation. No database state or transport is involved in this read.
  function compareDelivery(item,proof,provider,inbox) {
    const {message}=prepare(item,proof);
    const {id,last_event,delivered_at,cc,bcc,...observed}=provider??{};
    checkProviderId(item,id);
    hold(equal(observed,message) && equal(cc,[]) && equal(bcc,[]));
    hold(['queued','sent','delivered','failed','suppressed','bounced'].includes(last_event));
    if(last_event==='delivered') {
      hold(inbox?.provider_id===id && inbox.receipt_id===item.receipt_id && inbox.recipient===recipient &&
        inbox.subject===message.subject && inbox.brand_verified===true && messageId(inbox.message_id) &&
        inbox.message_id.toLowerCase()!==proof.gift_message_id.toLowerCase() &&
        time(delivered_at) && time(inbox.received_at) && delivered_at>=proof.observed && inbox.received_at>=proof.observed &&
        (fixture || Math.max(Date.parse(inbox.received_at),Date.parse(delivered_at))<=Date.now()));
      return 'delivered';
    }
    hold(!inbox && !delivered_at);
    return ['queued','sent'].includes(last_event) ? 'sent' : 'failed';
  }

  // After an explicit observation, record only the same provider's progression.
  // Recovery of a lost local acknowledgement never contacts the sender.
  async function observe(item,proof,provider,inbox,{state,record}) {
    const next=compareDelivery(item,proof,provider,inbox);
    const {id}=provider,receipt=item.receipt_id;
    const before=await state(receipt);
    hold(['claimed','sent','delivered','failed'].includes(before.phase));
    if(before.phase==='claimed') {
      hold(before.sent===null && await record(receipt,id,'sent')==='sent');
    } else {
      hold(before.sent===id);
      if(before.phase!=='sent') { hold(before.phase===next); return next; }
    }
    if(next!=='sent')hold(await record(receipt,id,next)===next);
    return next;
  }
  return {prepare,handoff,compareDelivery,observe};
}
