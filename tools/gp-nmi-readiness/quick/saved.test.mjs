// Unit checks only. No checkout, network, transport, DB install or credential.
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import target from '../target.json' with {type:'json'};
import {currentMethod,soulFund,authorized,verify} from './saved.mjs';
import {soulTerms,paymentRequest,walletHandoff,createSoul,SOUL_SQL} from './soul.mjs';
import {moderation,overlayText} from './soul-recognition.mjs';

const person=randomUUID(),id=randomUUID(),requestId=randomUUID();
const input={stream:'soul-fuel',requestId,cents:701,currency:'USD',frequency:'once',consent:true,
  recurringConsent:false,anonymous:true,recognitionConsent:false};
const saved={...input,id,version:2};
const wallet={...input,wallet:'apple',paymentToken:'fixture-wallet-only',saveConsent:true};
const plan={...soulTerms(saved),attemptId:randomUUID(),orderId:randomUUID(),person};
const profile={id,version:2,person,currency:'USD',processorId:'8548095',route:'ccprocessorb',
  verified:true,currentMandate:true,priorSettled:true,active:true,allowCustomerInitiated:true,
  last4:'1234',expiry:'2028-10',initialTransactionId:'fixture-source',vaultRef:'fixture-profile',
  project:target.projectRef,testMode:true,merchant:target.merchant,fundId:plan.fundId};

test('all three streams pin exact SowGo accounts and refuse unknown designations',()=>{
  for(const [stream,code] of [['soul-fuel','21131'],['soul-partner','21132'],['soul-thomas','4144']]){
    assert.equal(soulFund(stream).code,code);
    assert.equal(soulFund(stream,target.funds[0].id),null);
    for(const currency of ['USD','CAD'])for(const frequency of ['once','monthly']){
      const value={...saved,stream,currency,frequency,recurringConsent:frequency==='monthly'};
      if(frequency!==(code==='21132'?'monthly':'once')){
        assert.throws(()=>soulTerms(value));
        continue;
      }
      const t=soulTerms(value);
      assert.equal(t.processor,'SowGo');
      assert.equal(t.route,'ccprocessorb');
      assert.equal(t.processorId,'8548095');
      assert.equal(t.code,code);
    }
  }
  for(const bad of [undefined,'','church','soul-thomas ','__proto__','soul-fuel&fund=1211'])
    assert.throws(()=>soulTerms({...saved,stream:bad}));
});

test('only reviewed wallet and customer-initiated saved shapes, no token in persisted terms',()=>{
  for(const w of ['apple','google']){
    const t=soulTerms({...wallet,wallet:w});
    assert(!JSON.stringify(t).includes(wallet.paymentToken));
    const p=paymentRequest({...t,attemptId:plan.attemptId},wallet);
    assert.equal(p.save_method,true);
    assert.deepEqual(p.method,{payment_token:wallet.paymentToken});
  }
  const p=paymentRequest(plan,profile);
  assert.equal(p.save_method,false);
  assert.equal(p.method.initiated_by,'customer');
  assert.equal(p.method.vault_reference,profile.vaultRef);
  for(const c of [{wallet:'card'},{saveConsent:false},{paymentToken:'1234567890123456'},
    {paymentToken:null},{id},{amount:1},{processor:'Online'},{fundId:target.funds[0].id},
    {consent:false},{anonymous:null},{recognitionConsent:null},{frequency:'monthly'},
    {recurringConsent:true},{currency:'EUR'},{cents:0},{cents:1.5}])
    assert.throws(()=>soulTerms({...wallet,...c}));
  assert.throws(()=>paymentRequest({...plan,processorId:'8548094'},profile));
});

test('current method only, masked fields, authority and route required',()=>{
  const read=m=>currentMethod(m,person,input.stream,'2027-01-01');
  assert.deepEqual(Object.keys(read(profile)).sort(),['currency','expiry','fundId','id','last4','version']);
  for(const c of [{person:randomUUID()},{project:'other'},{merchant:'1370202'},{testMode:false},
    {verified:false},{active:false},{currentMandate:false},{priorSettled:false},
    {allowCustomerInitiated:false},{expiry:'2026-12'},{vaultRef:null},{initialTransactionId:null},
    {processorId:'8548094'},{route:'ccprocessora'},{fundId:target.funds[0].id}])
    assert.throws(()=>read({...profile,...c}));
  const policy={...plan,project:target.projectRef,merchant:target.merchant,testMode:true,freshIntent:true,
    windowOpen:true,queryReady:true,currentMandate:true,routeVerified:true,canonicalOrder:true,
    claimed:true,webhookReceiptOnly:true,dispatch:true,streamLive:true,vaultReady:true,receiptOwnerVerified:true};
  assert(authorized(policy,plan));
  for(const key of Object.keys(policy))assert(!authorized({...policy,[key]:null},plan));
  assert.throws(()=>createSoul({project:target.projectRef,merchant:'1370202'}));
});

test('evidence classifier requires a single matching signed and settled ledger gift',async()=>{
  const q={merchant_reference:'1376550',order_reference:plan.attemptId,currency:'USD',amount_minor:'701',
    processor_id:'8548095',authoritative:true,status:'settled',refunded_minor:'0',provider_reference:'fixture-tx'};
  const p={...q,session_id:plan.orderId,organization_id:target.organization,gateway_id:target.gateway,
    person_id:person,fund_id:plan.fundId,source:'nmi_sandbox',valid:true,kind:'gift',original_id:null,
    id:randomUUID(),line_id:randomUUID(),frequency:'once',signed_event_verified:true,instruction_id:null};
  const classify=(query,rows)=>verify(async()=>query,async()=>rows,plan,null);
  assert.equal(await classify(q,[p]),'paid');
  for(const rows of [[],[p,p],[{...p,signed_event_verified:false}],[{...p,person_id:id}],
    [{...p,processor_id:'8548094'}],[{...p,fund_id:target.funds[0].id}],[{...p,status:'captured'}]])
    assert.equal(await classify(q,rows),'review');
  assert.equal(await classify({...q,authoritative:false},[p]),'review');
});

test('private by default, consent and moderation before acknowledgment, amount never public',()=>{
  const row={id:randomUUID(),status:'pending',person,orderId:plan.orderId,cents:701,anonymous:true,
    recognitionConsent:true};
  const consent={person,orderId:plan.orderId,nameConsent:true,firstName:'Jo'};
  assert.throws(()=>moderation({...row,recognitionConsent:false},'anonymous'));
  assert.throws(()=>moderation(row,'name',consent));
  const shown={...row,...moderation(row,'anonymous')};
  assert.deepEqual(overlayText(shown),{id:row.id,text:'Thank you to an anonymous supporter of SowGo Outreach!'});
  assert.throws(()=>overlayText({...shown,firstName:'Jo'}));
  assert.throws(()=>overlayText({...shown,...moderation(shown,'hide')}));
  const named={...row,anonymous:false};
  for(const c of [{person:id},{orderId:id},{nameConsent:false},{firstName:'<Jo>'},
    {firstName:'70.00'},{firstName:'Jo\nSmith'},{firstName:'Jo Smith'},{firstName:'x'.repeat(25)}])
    assert.throws(()=>moderation(named,'name',{...consent,...c}));
  assert.deepEqual(overlayText({...named,...moderation(named,'name',consent)}),
    {id:row.id,text:'Thank you, Jo, for supporting SowGo Outreach!'});
});

test('static boundaries, no direct contact, receipt duplication, or generic quick-saved route',()=>{
  const src=['saved.mjs','soul.mjs','soul-recognition.mjs']
    .map(n=>readFileSync(new URL(n,import.meta.url),'utf8')).join('\n');
  assert.doesNotMatch(src,/\bfetch\s*\(|process\.env|api\/quick-saved|8548094|ccprocessora|1370202|sendMail/);
  assert.match(SOUL_SQL,/request_id uuid primary key/);
  assert.match(SOUL_SQL,/order_id uuid unique not null references/);
  assert.match(SOUL_SQL,/unique index soul_pending/);
  assert.match(src,/on conflict\(order_id\) do nothing/);
  assert.match(src,/interval '90 seconds'/);
});

test('wallet handoff is confined to the claimed order and two references',()=>{
  const approved={status:'captured',customer_reference:'fixture-wallet',provider_reference:'fixture-tx',
    unrelated:'not retained'};
  const p={...plan,wallet:'apple',saveConsent:true};
  assert.deepEqual(walletHandoff(p,approved),{attemptId:plan.attemptId,orderId:plan.orderId,
    initialTransactionId:'fixture-tx',vaultRef:'fixture-wallet'});
  for(const change of [{status:'review'},{status:'failed'},{customer_reference:null},{provider_reference:null}])
    assert.throws(()=>walletHandoff(p,{...approved,...change}));
  assert.throws(()=>walletHandoff({...p,saveConsent:false},approved));
});
