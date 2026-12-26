import {strict as assert} from 'node:assert';
import {randomUUID} from 'node:crypto';
import {renderGivingNotice} from './giving-email.mjs';
import {envelope,dispatchReceipt,reconcileReceipt} from './receipt-delivery.mjs';
const receipt_id=randomUUID();
const item={merchant:'1376550',order_id:randomUUID(),receipt_id,channel:'simulator',
  currency:'USD',amount_minor:500,fund:'General Offering',recipient:'delivered@resend.dev',
  transaction_id:'fixture-'+randomUUID(),idempotency_key:'gp-test-1376550-'+receipt_id};
const scope={...item,project:'rypmibgtfdynbxcrdtvc'};
const payload=envelope(item,scope);
assert.deepEqual(payload.to,['delivered@resend.dev']);
assert.match(payload.text,/Designation  General Offering\n/);
assert.match(payload.html,/>General Offering<\/td>/);
assert.doesNotMatch(payload.html+payload.text,/Where Most Needed/);
assert.equal(payload.idempotencyKey,'gp-test-1376550-'+receipt_id);
assert.match(payload.text,/No payment was made/);
assert.ok(!payload.cc && !payload.bcc);
assert.match(payload.subject,/^\[TEST\] Champion Life Church — Receipt delivery check$/);
assert.match(payload.html,/src="cid:champion-life-gold"/);
assert.equal(payload.attachments.length,1);
assert.equal(payload.attachments[0].contentId,'champion-life-gold');
for(const patch of [{order_id:'142b386e-c88e-4e16-b0b5-cc6da822824a'},
  {transaction_id:'960c7207-aea4-4036-990f-de78fcd47573'}, {recipient:'other@example.invalid'},
  {merchant:'other'}, {idempotency_key:'other'}, {currency:'CAD'}, {amount_minor:501}, {fund:'Other'},
  {receipt_id:'142b386e-c88e-4e16-b0b5-cc6da822824a'},
  {transaction_id:'fixture-960c7207-aea4-4036-990f-de78fcd47573'}, {fund:'Where Most Needed'},
  {transaction_id:'fake'}, {channel:'other'}]) assert.throws(()=>envelope({...item,...patch},{...scope,...patch}));
for (const patch of [{fund:'Where Most Needed'},{recipient:'other@example.invalid'},{project:'other'},
  {merchant:'1370202'},{channel:'supervised',partner_verified:true}])
  assert.throws(()=>envelope(item,{...scope,...patch}));
// A prepared operator scope contains only identifiers and a recipient, not
// the amount, idempotency key or label returned by the SQL claim.
const {merchant,order_id,transaction_id,recipient,channel,project}=scope;
const prepared={merchant,order_id,receipt_id,transaction_id,recipient,channel,project};
assert.deepEqual(envelope(item,prepared),payload);
const normal={...item,channel:'supervised',transaction_id:'4132997051',recipient:'fixture@example.invalid'};
assert.throws(()=>envelope(normal,{...scope,...normal}));
assert.throws(()=>envelope({...normal,fund:'Where Most Needed'},{...scope,...normal,partner_verified:true}));
const receipt=envelope(normal,{...scope,...normal,partner_verified:true});
assert.deepEqual(receipt.to,[normal.recipient]);
assert.match(receipt.html,/General Offering/);
assert.doesNotMatch(receipt.html,/Where Most Needed/);
assert.equal(receipt.subject,'[TEST] Champion Life Church — Giving receipt');
assert.ok(receipt.html.includes(normal.receipt_id) && receipt.html.includes(normal.order_id));
assert.equal(receipt.attachments[0].content,payload.attachments[0].content);
const calls=[], id=randomUUID();
let used=false;
const adapters={
  claim:async(r,c)=>{assert.equal(r,receipt_id);assert.equal(c,'simulator');if(used)throw Error('Duplicate');used=true;return item},
  send:async(p)=>{calls.push('send');assert.deepEqual(p,payload);return {id}},
  record:async(r,msg,state)=>{assert.equal(r,receipt_id);assert.equal(msg,id);calls.push(state);return state},
  lookup:async()=>({...payload,id,last_event:'sent'}),
};
assert.equal(await dispatchReceipt(prepared,adapters),'sent');
await assert.rejects(dispatchReceipt(scope,adapters),/Duplicate/);
for(const patch of [{id:randomUUID()},{to:['other@example.invalid']},{cc:['other@example.invalid']},{text:'other'},{html:undefined},{html:'<p>default template</p>'},{from:'other@example.invalid'}]){
  await assert.rejects(reconcileReceipt(item,scope,id,{...adapters,lookup:async()=>({...payload,id,last_event:'delivered',...patch})}));
}
assert.equal(await reconcileReceipt(item,scope,id,{...adapters,lookup:async()=>({...payload,id,last_event:'delivered'})}),'delivered');
assert.deepEqual(calls,['send','sent','delivered']);
// Existing archived simulator mail can only be checked with its original
// receipt identity, subject and body. No new send or supervised use is valid.
const oldReceipt=randomUUID(),oldProvider=randomUUID();
const archived={...item,fund:'Where Most Needed',order_id:randomUUID(),receipt_id:oldReceipt,
  transaction_id:'fixture-'+randomUUID(),idempotency_key:'gp-test-1376550-'+oldReceipt};
const archiveScope={...scope,...archived};
const archiveMessage={...payload,...renderGivingNotice('delivery_check',{...archived,sandbox:true}),
  idempotencyKey:archived.idempotency_key,id:oldProvider,last_event:'delivered'};
assert.throws(()=>envelope(archived,archiveScope));
const archiveCalls=[];
const history={
  lookup:async key=>{assert.equal(key,oldProvider);archiveCalls.push('lookup');return archiveMessage},
  record:async(r,msg,state)=>{assert.equal(r,oldReceipt);assert.equal(msg,oldProvider);archiveCalls.push(state);return state},
};
assert.equal(await reconcileReceipt(archived,archiveScope,oldProvider,history),'delivered');
assert.deepEqual(archiveCalls,['lookup','delivered']);
await assert.rejects(reconcileReceipt(archived,{...archiveScope,fund:item.fund},oldProvider,history));
await assert.rejects(reconcileReceipt(item,{...scope,fund:archived.fund},id,history));
await assert.rejects(reconcileReceipt(archived,archiveScope,oldProvider,{...history,lookup:async()=>({...archiveMessage,html:payload.html})}));
assert.deepEqual(archiveCalls,['lookup','delivered']);
let claims=0, sends=0;
const blocked={claim:async()=>{claims++;return {...item,fund:archived.fund}},send:async()=>{sends++}};
for (const invalid of [archiveScope,{...scope,recipient:'other@example.invalid'},
  {...scope,transaction_id:'fixture-960c7207-aea4-4036-990f-de78fcd47573'}])
  await assert.rejects(dispatchReceipt(invalid,blocked));
assert.equal(claims,0);
await assert.rejects(dispatchReceipt(prepared,blocked));
assert.equal(claims,1);
assert.equal(sends,0);
console.log('PASS current 1211 simulator claim, protected fixture references, historical delivery reconciliation and no relabel or resend.');
let count=0;
await assert.rejects(dispatchReceipt(scope,{...adapters,claim:async()=>item,send:async()=>{++count;throw Error('Unknown')}}),/Unknown/);
assert.equal(count,1);
console.log('PASS simulator destination, supervised match, provider ID, content, delivery, no CC/BCC, single send and ambiguous timeout. Offline.');
