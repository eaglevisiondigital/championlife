// Synthetic TEST evidence only. All mail, inbox, order and gateway data stay here.
import assert from 'node:assert/strict';
import {randomUUID as id,createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {createRefundOperator} from './refund-delivery.mjs';

const stamp=n=>'2020-12-23T13:'+String(n).padStart(2,'0')+':00.000Z';
const sha=csv=>createHash('sha256').update(csv).digest('hex');
function fixture(channel='supervised') {
  const sim=channel==='simulator';
  const scope={merchant:'1376550',project:'rypmibgtfdynbxcrdtvc',channel,gateway_order:id(),partner_verified:!sim,
    recipient:sim?'delivered@resend.dev':'fixture@example.invalid',
    protected:{session_id:id(),attempt_id:id(),leg_id:id()}};
  const operator=createRefundOperator(scope);
  const tx=()=>sim?'fixture-'+id():id();
  const receipt_id=id();
  const item={merchant:scope.merchant,channel,recipient:scope.recipient,order_id:id(),original_receipt_id:id(),
    receipt_id,adjustment_id:id(),transaction_id:tx(),refund_transaction_id:tx(),gift_provider_id:id(),
    currency:'USD',amount_minor:500,original_minor:500,adjustment_minor:500,remaining_minor:0,
    fund:'General Offering',version:2,idempotency_key:'gp-test-1376550-'+receipt_id};
  const entry={session_id:item.order_id,transaction_id:item.transaction_id,fund_code:'1211',fund:item.fund,
    designation:'Online',settlement_verified:true,currency:'USD'};
  const dashboard={merchant:scope.merchant,sandbox:true,entries:[
    {...entry,kind:'gift',amount_minor:'500'},{...entry,kind:'refund',amount_minor:'-500'}]};
  const csv=Buffer.from(['merchant_id,test_mode,processor_id,transaction_id,original_transaction_id,order_id,action_type,status,currency,amount,posted_at,batch_id',
    ['1376550','TEST','8548094',item.refund_transaction_id,item.transaction_id,'','refund','settled','USD','-5.00',stamp(4),'b2'].join(','),
    ['1376550','TEST','8548094',item.transaction_id,'',scope.gateway_order,'sale','settled','USD','5.00',stamp(2),'b1'].join(',')].join('\n')+'\n');
  const review={mode:sim?'synthetic_fixture':'nmi_test',merchant_id:'1376550',test_mode:true,complete:true,
    start_at:stamp(0),end_at:stamp(5),processor_rows:{8548094:2,8548095:0},sha256:sha(csv)};
  const proof={...item,project:scope.project,gateway_order:scope.gateway_order,csv,review,dashboard,
    opened:stamp(1),observed:stamp(6),gift_delivery:'delivered',gift_message_id:'gift@example.invalid',
    approved:true,recorded:true};
  const {message,dispatch,authorized}=operator.prepare(item,proof);
  assert.equal(dispatch,false);
  assert.equal(authorized,false);
  assert.match(message.subject,/^\[TEST\] Champion Life Church .* Refund receipt$/);
  assert.deepEqual(message.to,[item.recipient]);
  assert.equal(message.attachments[0].contentId,'champion-life-gold');
  for(const part of [message.html,message.text]) {
    for(const value of ['General Offering','USD 5.00','USD 0.00',item.order_id,receipt_id])assert(part.includes(value));
    assert(!part.includes(item.transaction_id) && !part.includes(item.refund_transaction_id));
  }
  const provider={...message,id:id(),last_event:'delivered',delivered_at:stamp(7),cc:[],bcc:[]};
  const inbox={provider_id:provider.id,message_id:'refund@example.invalid',receipt_id,recipient:item.recipient,
    subject:message.subject,received_at:stamp(8),brand_verified:true};
  const expected=[receipt_id,item.order_id,item.original_receipt_id,item.adjustment_id,item.transaction_id,
    item.refund_transaction_id,item.gift_provider_id,channel,scope.gateway_order];
  const state={phase:'held',sent:null,calls:0};
  const adapters={
    claim:async args=>{
      assert.deepEqual(args,expected);
      if(state.phase!=='held')throw Error('Already claimed');
      state.phase='claimed';
      return structuredClone(item);
    },
    accept:async body=>{
      assert.deepEqual(body,message);
      assert.equal(++state.calls,1);
      return {id:provider.id};
    },
    state:async r=>{assert.equal(r,receipt_id);return {...state}},
    record:async(r,p,phase)=>{
      assert.equal(r,receipt_id);
      assert.equal(p,provider.id);
      assert.equal(state.phase,phase==='sent'?'claimed':'sent');
      state.sent=p;
      return state.phase=phase;
    },
  };
  const send=(override={},evidence=proof)=>operator.handoff(item,evidence,{...adapters,...override});
  const observe=(p=provider,m=inbox)=>operator.observe(item,proof,p,m,adapters);
  return {scope,operator,item,proof,provider,inbox,send,observe,state,adapters,expected};
}

for(const channel of ['supervised','simulator']){
  const {scope,item,proof,send,observe,state,provider,inbox,operator}=fixture(channel);
  for(const p of [{merchant:'1370202'},{project:'wrong'},{channel:'production'},{protected:{}},
    {protected:{...scope.protected,session_id:scope.gateway_order}}])
    assert.throws(()=>createRefundOperator({...scope,...p}),/HOLD/);
  if(channel==='supervised')assert.throws(()=>createRefundOperator({...scope,partner_verified:false}),/HOLD/);
  for(const value of Object.values(scope.protected)){
    assert.throws(()=>operator.prepare({...item,order_id:value},{...proof,order_id:value}),/HOLD/);
  }
  const altered=[
    p=>p.recorded=false,p=>p.approved=false,p=>p.gift_delivery='claimed',p=>p.gift_message_id='',
    p=>p.review.complete=false,p=>p.review.processor_rows['8548095']=1,p=>p.csv[40]++,
    p=>p.dashboard.entries[0].settlement_verified=false,p=>p.dashboard.entries[1].amount_minor='-499',
    p=>p.project='wrong',p=>p.gateway_order=item.receipt_id,p=>p.channel='production',
    p=>p.recipient='other@example.invalid',p=>p.review.sha256='0'.repeat(64),
    p=>{const wrong=id();p.csv=Buffer.from(proof.csv.toString().replace(p.gateway_order,wrong));
      p.gateway_order=wrong;p.review.sha256=sha(p.csv)}
  ];
  for(const change of altered){
    const p=structuredClone(proof);change(p);
    await assert.rejects(send({claim:()=>assert.fail('must hold before claim')},p),err=>err.code!=='ERR_ASSERTION');
  }
  assert.equal(state.phase,'held');
  await assert.rejects(observe(),/HOLD/);
  assert.deepEqual(await send(),{id:provider.id,state:'sent'});
  assert.equal(await observe({...provider,last_event:'queued',delivered_at:null},null),'sent');
  const bad=[
    p=>p.id=id(),p=>p.id=item.gift_provider_id,p=>p.to=['another@example.invalid'],p=>p.cc=['other@example.invalid'],
    p=>p.bcc=['other@example.invalid'],p=>p.subject='Refund',p=>p.text='plain',p=>p.html='plain',
    p=>p.attachments=[],p=>p.idempotencyKey='old',p=>p.last_event='unknown',p=>p.delivered_at=stamp(5),
    (_,m)=>m.provider_id=id(),(_,m)=>m.message_id=proof.gift_message_id,(_,m)=>m.received_at=stamp(5),
    (_,m)=>m.brand_verified=false,(_,m)=>m.receipt_id=item.original_receipt_id,(_,m)=>m.subject='Original'
  ];
  for(const change of bad) {
    const p=structuredClone(provider),m=structuredClone(inbox);
    change(p,m);
    await assert.rejects(observe(p,m),/HOLD/);
  }
  await assert.rejects(observe(provider,null),/HOLD/);
  assert.equal(state.phase,'sent');
  assert.equal(operator.compareDelivery(item,proof,provider,inbox),'delivered');
  assert.equal(state.phase,'sent');
  assert.equal(await observe(),'delivered');
  assert.equal(await observe(),'delivered');
  await assert.rejects(observe({...provider,last_event:'bounced',delivered_at:null},null),/HOLD/);
  await assert.rejects(send(),/Already claimed/);
  assert.equal(state.calls,1);
  console.log('PASS',channel,'TEST v2 single delivery,',altered.length,'preclaim refusals,',bad.length+1,'delivery refusals');
}

for(const phase of ['failed','suppressed','bounced']){
  const {send,observe,provider,state}=fixture();
  await send();
  const rejected={...provider,last_event:phase,delivered_at:null};
  assert.equal(await observe(rejected,null),'failed');
  assert.equal(await observe(rejected,null),'failed');
  await assert.rejects(observe(),/HOLD/);
  await assert.rejects(send(),/Already claimed/);
  assert.equal(state.calls,1);
}
for(const fault of ['lost reply','lost sent write']){
  const {send,observe,state,adapters}=fixture();
  const interrupt=()=>{throw Error('interruption')};
  await assert.rejects(send(fault==='lost reply'?{accept:async x=>{await adapters.accept(x);interrupt()}}:
    {record:interrupt}),/interruption/);
  assert.equal(state.phase,'claimed');
  await assert.rejects(send(),/Already claimed/);
  assert.equal(await observe(),'delivered');
  assert.equal(state.calls,1);
}
{
  const {send,adapters,state}=fixture();
  await assert.rejects(send({claim:async a=>({...await adapters.claim(a),remaining_minor:1})}),/HOLD/);
  assert.equal(state.calls,0);
}
console.log('PASS terminal mail failures, lost acknowledgements and changed claim. No resend or external activity.');

// Exercise the bound operator statement on an in-memory schema. A stub returns
// the actual argument list so the test detects any SQL parameter transposition.
// The migration rehearsal separately exercises the real claim helper.
const {PGlite}=createRequire(new URL('../backend-tests/package.json',import.meta.url))('@electric-sql/pglite');
const db=new PGlite();
try {
  const {expected,scope,item}=fixture();
  const sql=readFileSync(new URL('./claim-bound.sql',import.meta.url),'utf8');
  const org='7fd20a07-1839-40fb-a852-3a99dd2cbb10',gw='7fd20a07-1839-40fb-a852-3a99dd2cbb1f',leg=id();
  await db.exec(`
    create schema private;
    create table private.nmi_giving_attempts (id uuid, organization_id uuid, session_id uuid,
       parent_attempt_id uuid, state text, provider_reference text);
    create table private.payments_operations (id uuid, organization_id uuid, leg_id uuid, gateway_id uuid,
       operation text, status text, amount_minor int);
    create table public.giving_transaction_legs (id uuid, organization_id uuid, session_id uuid,
       status text, provider_reference text, amount_minor int, currency text, route_snapshot jsonb);
    create table private.payments_nmi_accounts (gateway_id uuid, organization_id uuid, environment text, merchant_reference text);
    create function private.gp_test_take_refund_receipt(uuid,uuid,uuid,uuid,text,text,uuid,text,uuid)
      returns jsonb language sql as $$select jsonb_build_array($1,$2,$3,$4,$5,$6,$7,$8,$9)$$;
  `);
  await db.query("insert into private.nmi_giving_attempts values ($1,$2,$3,null,'completed',$4)",
    [scope.gateway_order,org,item.order_id,item.transaction_id]);
  await db.query("insert into private.payments_operations values ($1,$2,$3,$4,'sale','completed',500)",
    [scope.gateway_order,org,leg,gw]);
  await db.query("insert into public.giving_transaction_legs values ($1,$2,$3,'refunded',$4,500,'USD',$5)",
    [leg,org,item.order_id,item.transaction_id,
      {fund_id:'7777a1a0-d6b9-4d6c-91c4-7d50c2b2e432',external_processor_id:'ccprocessora'}]);
  await db.query("insert into private.payments_nmi_accounts values ($1,$2,'sandbox','1376550')",[gw,org]);
  const claims=async args=>(await db.query(sql,args)).rows;
  assert.deepEqual(await claims(expected),[]);
  await db.exec("begin; set local gp.review_237='rypmibgtfdynbxcrdtvc/1376550/claim-v2'");
  for(const n of [1,4,8])assert.deepEqual(await claims(expected.with(n,id())),[]);
  assert.deepEqual(await claims(expected),[{claim:expected}]);
  await db.exec("update private.payments_nmi_accounts set merchant_reference='1370202'");
  assert.deepEqual(await claims(expected),[]);
  await db.exec('rollback');
  assert.deepEqual(await claims(expected),[]);
  console.log('PASS bound SQL with nine arguments, original gateway order and scoped TEST transaction.');
}finally{await db.close()}
