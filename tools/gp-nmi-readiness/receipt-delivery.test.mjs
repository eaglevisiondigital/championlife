import {strict as assert} from 'node:assert';
import {randomUUID} from 'node:crypto';
import {envelope,dispatchReceipt,reconcileReceipt} from './receipt-delivery.mjs';
const receipt_id=randomUUID();
const item={merchant:'1376550',order_id:randomUUID(),receipt_id,channel:'simulator',
  currency:'USD',amount_minor:500,fund:'Where Most Needed',recipient:'delivered@resend.dev',
  transaction_id:'fixture-'+randomUUID(),idempotency_key:'gp-test-1376550-'+receipt_id};
const scope={...item,project:'rypmibgtfdynbxcrdtvc'};
const payload=envelope(item,scope);
assert.deepEqual(payload.to,['delivered@resend.dev']);
assert.ok(!payload.cc && !payload.bcc);
for(const patch of [{order_id:'142b386e-c88e-4e16-b0b5-cc6da822824a'},
  {transaction_id:'960c7207-aea4-4036-990f-de78fcd47573'}, {recipient:'other@example.invalid'},
  {merchant:'other'}, {idempotency_key:'other'}, {currency:'CAD'}, {amount_minor:501}, {fund:'Other'},
  {transaction_id:'fake'}, {channel:'other'}]) assert.throws(()=>envelope({...item,...patch},{...scope,...patch}));
const normal={...item,channel:'supervised',transaction_id:'4132997051',recipient:'fixture@example.invalid'};
assert.throws(()=>envelope(normal,{...scope,...normal}));
assert.deepEqual(envelope(normal,{...scope,...normal,partner_verified:true}).to,[normal.recipient]);
const calls=[], id=randomUUID();
let used=false;
const adapters={
  claim:async(r,c)=>{assert.equal(r,receipt_id);assert.equal(c,'simulator');if(used)throw Error('Duplicate');used=true;return item},
  send:async(p)=>{calls.push('send');assert.deepEqual(p,payload);return {id}},
  record:async(r,msg,state)=>{assert.equal(r,receipt_id);assert.equal(msg,id);calls.push(state);return state},
  lookup:async()=>({...payload,id,last_event:'sent'}),
};
assert.equal(await dispatchReceipt(scope,adapters),'sent');
await assert.rejects(dispatchReceipt(scope,adapters),/Duplicate/);
for(const patch of [{id:randomUUID()},{to:['other@example.invalid']},{cc:['other@example.invalid']},{text:'other'}]){
  await assert.rejects(reconcileReceipt(item,scope,id,{...adapters,lookup:async()=>({...payload,id,last_event:'delivered',...patch})}));
}
assert.equal(await reconcileReceipt(item,scope,id,{...adapters,lookup:async()=>({...payload,id,last_event:'delivered'})}),'delivered');
assert.deepEqual(calls,['send','sent','delivered']);
let count=0;
await assert.rejects(dispatchReceipt(scope,{...adapters,claim:async()=>item,send:async()=>{++count;throw Error('Unknown')}}),/Unknown/);
assert.equal(count,1);
console.log('PASS simulator destination, supervised match, provider ID, content, delivery, no CC/BCC, single send and ambiguous timeout. Offline.');
