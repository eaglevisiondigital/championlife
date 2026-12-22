// Acceptance only. An authorized operator supplies the database and Resend
// adapters. No secrets, HTTP routes, automatic retries or scheduled sends.
const protectedIds = new Set(['142b386e-c88e-4e16-b0b5-cc6da822824a','960c7207-aea4-4036-990f-de78fcd47573']);
const fresh = value => typeof value==='string' &&
  /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(value) && !protectedIds.has(value);
const simulator = 'delivered@resend.dev';
const check = ok => { if (!ok) throw Error('TEST receipt evidence mismatch. Stop and review.'); };

export function envelope(item, scope) {
  const fixture = scope.channel==='simulator';
  check(scope.project==='rypmibgtfdynbxcrdtvc' && scope.merchant==='1376550' &&
    item?.merchant===scope.merchant && item.channel===scope.channel && (fixture || item.channel==='supervised'));
  check(fresh(item.order_id) && fresh(item.receipt_id) && item.order_id!==item.receipt_id &&
    scope.order_id===item.order_id && scope.receipt_id===item.receipt_id &&
    item.idempotency_key==='gp-test-1376550-'+item.receipt_id && item.amount_minor===500 &&
    item.currency==='USD' && item.fund==='Where Most Needed');
  check(typeof item.transaction_id==='string' && item.transaction_id===scope.transaction_id &&
    !protectedIds.has(item.transaction_id.toLowerCase()));
  if (fixture) {
    check(item.recipient===simulator && item.transaction_id.startsWith('fixture-') && fresh(item.transaction_id.slice(8)));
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
    subject:fixture?'[TEST] Synthetic receipt delivery check':'[TEST] Champion Life giving receipt',
    text:[fixture?'Synthetic delivery check. No payment was made.':'Thank you for testing Champion Life giving.',
      'Sandbox receipt only. No live gift or tax deduction.',
      '', 'Where Most Needed — USD 5.00, one time','TEST merchant 1376550',
      'Order '+item.order_id,'Receipt '+item.receipt_id].join('\n'),
  };
}

// No retries. Once claimed, ambiguous transport results require a provider
// lookup. Store the accepted ID before checking for delivery.
export async function dispatchReceipt(scope, {claim,send,record,lookup}) {
  check(fresh(scope.receipt_id) && fresh(scope.order_id) && scope.project==='rypmibgtfdynbxcrdtvc' &&
    scope.merchant==='1376550' && (scope.channel==='simulator' ||
      (scope.channel==='supervised' && scope.partner_verified===true)));
  const item=await claim(scope.receipt_id,scope.channel);
  const payload=envelope(item,scope);
  const sent=await send(payload);
  check(fresh(sent?.id));
  await record(item.receipt_id,sent.id,'sent');
  return reconcileReceipt(item,scope,sent.id,{record,lookup});
}
export async function reconcileReceipt(item,scope,id,{record,lookup}) {
  const payload=envelope(item,scope);
  check(fresh(id));
  const e=await lookup(id);
  check(e?.id===id && e.to?.length===1 && e.to[0]===item.recipient &&
    e.subject===payload.subject && e.text===payload.text &&
    !e.cc?.length && !e.bcc?.length);
  if(e.last_event==='delivered') return record(item.receipt_id,id,'delivered');
  if(['bounced','failed','suppressed'].includes(e.last_event)) return record(item.receipt_id,id,'failed');
  return 'sent';
}
