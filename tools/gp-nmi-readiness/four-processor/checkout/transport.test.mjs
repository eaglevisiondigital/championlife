// Wire fixtures only. Never mount the SDK, contact NMI, load a key or send a receipt.
import assert from 'node:assert/strict';
import {createTransport} from './transport.mjs';

const key = 'synthetic-api-key-placeholder';
const token = {payment_token:'synthetic-single-token'};
const initial = '98000000001';
const stored = {customer_vault_id:'fixture-vault',initial_transaction_id:initial};
const leg = {
  order:crypto.randomUUID(), reference:crypto.randomUUID(), processor:'9000001',
  amount_minor:'375', currency:'USD', code:'1211', destination:'Online', mid:'private-test-only',
};
const next = {...leg,reference:crypto.randomUUID(),processor:'9000002',code:'1214',destination:'Kids'};
const approval = (line,id,vault='') => new URLSearchParams({
  response:'1',test_mode:'1',response_code:'100',transactionid:id,orderid:line.reference,
  processor_id:line.processor,customer_vault_id:vault,
}).toString();
const confirmed = approval(leg,initial,stored.customer_vault_id);
const action = kind => '<action><action_type>'+kind+'</action_type><amount>3.75</amount><success>1</success></action>';
const xml = '<nm_response><transaction><transaction_id>'+initial+'</transaction_id>'+
  '<order_id>'+leg.reference+'</order_id><merchant_id>1370202</merchant_id><test_mode>1</test_mode>'+
  '<processor_id>'+leg.processor+'</processor_id><currency>USD</currency><condition>complete</condition>'+
  '<description>ABC &amp; DEF</description><company />'+action('sale')+'</transaction></nm_response>';
const saleURL='https://secure.nmi.com/api/transact.php';
const queryURL='https://secure.nmi.com/api/query.php';
const body = (calls,i) => Object.fromEntries(calls[i].init.body);
const held = {message:'TEST gateway result requires review'};

function fixture(...replies) {
  const calls=[];
  const adapter=createTransport({
    readSecret(name) {
      assert.equal(name,'GP_GIVING_1370202_TEST_MODE_PRIVATE_API_KEY');
      return key;
    },
    fetcher:async(url,init) => {
      calls.push({url,init});
      assert.equal(init.method,'POST');
      assert.equal(init.redirect,'error');
      assert.equal(init.credentials,'omit');
      assert.equal(init.cache,'no-store');
      assert.equal(init.headers['Content-Type'],'application/x-www-form-urlencoded');
      assert(init.signal instanceof AbortSignal);
      assert.equal(init.body.get('security_key'),key);
      assert(!init.body.toString().includes(leg.mid));
      assert(!init.body.toString().includes(leg.order));
      assert(!url.includes(key));
      const reply=replies.shift();
      if(reply instanceof Error)throw reply;
      return reply instanceof Response? reply:new Response(reply);
    }
  });
  return {adapter,calls};
}

const {adapter,calls}=fixture(confirmed,approval(next,'98000000002'),xml,xml);
assert.deepEqual(await adapter.sale(leg,token),{status:'approved',transaction:initial,vault:stored.customer_vault_id});
assert.deepEqual(await adapter.sale(next,stored),{status:'approved',transaction:'98000000002'});
assert.deepEqual(await adapter.lookup(leg,initial),{status:'settled',transaction:initial});
assert.deepEqual(await adapter.lookup(leg,null),{status:'settled',transaction:initial});
assert.deepEqual(calls.map(x=>x.url),[saleURL,saleURL,queryURL,queryURL]);
const common={type:'sale',currency:'USD',amount:'3.75',customer_receipt:'false',dup_seconds:'1200',
  initiated_by:'customer',security_key:key};
assert.deepEqual(body(calls,0),{...common,...token,orderid:leg.reference,processor_id:leg.processor,
  customer_vault:'add_customer',stored_credential_indicator:'stored'});
assert.deepEqual(body(calls,1),{...common,...stored,orderid:next.reference,processor_id:next.processor,
  stored_credential_indicator:'used'});
const read={security_key:key,processor_id:leg.processor,result_limit:'2',page_number:'0'};
assert.deepEqual(body(calls,2),{...read,transaction_id:initial});
assert.deepEqual(body(calls,3),{...read,order_id:leg.reference});
assert.deepEqual(await fixture('response=2&is_test_mode=true&response_code=200&orderid='+leg.reference).adapter.sale(leg,token),
  {status:'declined'});
const canadian={...leg,currency:'CAD',amount_minor:'101'};
const ca=fixture(confirmed,xml.replace('USD','CAD').replace('3.75','1.01').replace('complete','pendingsettlement'));
await ca.adapter.sale(canadian,token);
assert.equal(body(ca.calls,0).amount,'1.01');
assert.equal(body(ca.calls,0).currency,'CAD');
assert.deepEqual(await ca.adapter.lookup(canadian,initial),{status:'captured',transaction:initial});
const proc='<processor_id>'+leg.processor+'</processor_id>';
const nested=xml.replace(proc,'').replace('<action>', '<action>'+proc);
assert.equal((await fixture(nested).adapter.lookup(leg,initial)).status,'settled');
const settled='<?xml version="1.0" encoding="UTF-8"?>\n'+xml.replace('</transaction>',action('settle')+'</transaction>');
assert.equal((await fixture(settled).adapter.lookup(leg,initial)).status,'settled');
console.log('PASS Classic sale and Query, one token then Vault, USD/CAD wire amounts, decline, order-only read and action processor.');

const noCall = fixture();
assert.throws(()=>createTransport({readSecret:()=>key}),held);
for (const line of [
  {...leg,reference:leg.order},{...leg,order:'142b386e-c88e-4e16-b0b5-cc6da822824a'},
  {...leg,reference:'960c7207-aea4-4036-990f-de78fcd47573'},{...leg,processor:'../wrong'},
  {...leg,currency:'EUR'},...['100.00','0','-1','1000000',100].map(amount_minor=>({...leg,amount_minor})),
]) {
  await assert.rejects(noCall.adapter.sale(line,token),held);
  await assert.rejects(noCall.adapter.lookup(line,initial),held);
}
for (const method of [
  null,{}, {...stored,...token}, {...stored,initial_transaction_id:''}, {...stored,customer_vault_id:'v'.repeat(65)},
  {...token,ccnumber:'raw-card'}, {...token,payment_token:'1'.repeat(16)}, {customer_vault_id:'no-initial'},
]) await assert.rejects(noCall.adapter.sale(leg,method),held);
for (const id of [undefined,'0','',{},'1'.repeat(33)]) await assert.rejects(noCall.adapter.lookup(leg,id),held);
assert.equal(noCall.calls.length,0);
let sends=0;
for (const value of [null,'','too-short',' invalid credential ']) {
  const bad=createTransport({fetcher:async()=>{sends++},readSecret:()=>value});
  await assert.rejects(bad.sale(leg,token),held);
}
assert.equal(sends,0);
console.log('PASS invalid scope, protected IDs, methods and credentials fail before provider I/O.');

let guarded=0;
async function rejectOnce(reply,call) {
  const {adapter,calls}=fixture(reply);
  await assert.rejects(call(adapter),held);
  assert.equal(calls.length,1);
  guarded++;
}
for (const bad of [
  confirmed.replace('&test_mode=1',''),confirmed.replace('test_mode=1','test_mode=false'),
  confirmed+'&is_test_mode=0',
  'response=2&response_code=200&orderid='+leg.reference,
  'response=2&test_mode=0&response_code=200&orderid='+leg.reference,
  'response=2&test_mode=1&response_code=100&orderid='+leg.reference,
  confirmed.replace('response=1','response=3'),confirmed.replace('code=100','code=300'),
  confirmed.replace(leg.processor,'9000003'),confirmed.replace(leg.reference,leg.order),
  confirmed.replace(initial,'0'+initial),confirmed.replace(initial,'a'), confirmed.replace('fixture-vault',''),
  confirmed+'&customer_vault_id=other',confirmed+'&response=2',confirmed+'&response_code=200',
  confirmed+'&success=0',confirmed+'&error=denied',confirmed+'&currency=CAD',confirmed+'&test_mode=0',confirmed+'&amount=3.76',
  confirmed+'&merchant_id=1376550',confirmed+'&invalid=%FF',confirmed+'&malformed=%0',
]) await rejectOnce(bad,a=>a.sale(leg,token));
for(const bad of [approval(next,initial),approval(next,'99000000000','changed'),
  approval(next,'99000000000')+'&initial_transaction_id=1111'])
  await rejectOnce(bad,a=>a.sale(next,stored));

for (const bad of [
  '<nm_response/>','<nm_response><error_response>User not found</error_response></nm_response>',
  xml.replace('1370202','1376550'),xml.replace('<merchant_id>1370202</merchant_id>',''),
  xml.replace('<test_mode>1</test_mode>',''),xml.replace('<test_mode>1','<test_mode>0'),
  xml.replace('</transaction>','<transactionid>999999</transactionid></transaction>'),
  xml.replace('</transaction>','<action_type>void</action_type></transaction>'),
  xml.replace('USD','CAD'),xml.replace(leg.processor,'9000004'),xml.replace(leg.reference,leg.order),
  xml.replace(initial,'99000000001'),xml.replace('complete','canceled'),xml.replace('3.75','3.76'),
  xml.replace('3.75','3.7501'),xml.replace('sale','refund'),xml.replace('<success>1','<success>0'),
  xml.replace('sale','void'),xml.replace('</action>','<is_test_mode>false</is_test_mode></action>'),
  xml.replace('</action>','<processor_id>9000002</processor_id></action>'),
  xml.replace('</action>','<currency>CAD</currency></action>'),
  xml.replace('</transaction>',action('sale')+'</transaction>'),
  xml.replace('</transaction>',action('refund')+'</transaction>'),
  xml.replace('</transaction>','<error_response>denied</error_response></transaction>'),
  xml.replace('</transaction>','<amount>4.75</amount></transaction>'),
  xml.replace('</transaction>','<test_mode>1</test_mode></transaction>'),
  xml.replace('</transaction>','<nested><currency>USD</currency></nested></transaction>'),
  xml.replace('</transaction>','</transaction><transaction/>'),
  xml.replace('<transaction>','<transaction bad="yes">'),xml.replace('3.75','&#51;.75'),
  settled.replace('complete','pendingsettlement'),xml+'<nm_response/>',
  '<!DOCTYPE nm_response>'+xml,xml.replace('</action>',''),
]) await rejectOnce(bad,a=>a.lookup(leg,initial));
await rejectOnce(xml.replace('</nm_response>','')+xml.replace('<nm_response>',''),a=>a.lookup(leg,null));
for (const call of [a=>a.lookup(leg,initial),a=>a.sale(leg,token)]) {
  for (const bad of [new Response(xml,{status:503}),new Response('',{status:302}),
    new Response(new Uint8Array([255,255])), new Response('a'.repeat(65537)), new Error(key)]) {
    await rejectOnce(bad,call);
  }
}
console.log('PASS '+guarded+' contradictory, ambiguous or unavailable results held, no retries or raw error propagation.');
