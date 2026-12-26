import test from 'node:test';
import assert from 'node:assert/strict';
import {createRail} from './rail.mjs';
import {createNmiAdapter,NMI_BASE} from '../../../supabase/functions/_shared/payments/nmi.mjs';
import {pin,organization,gateway} from '../edge/runtime.mjs';

const gift = Object.freeze({id:'schedule-1',merchant:'1376550',code:'1211',processor:'Online',
  processorId:'8548094',currency:'USD',cents:1201,frequency:'monthly',vaultRef:'old-method',initialTransactionId:'initial-customer-transaction'});
const token = 'transient-test-token';
const component_key = 'SAMPLE-MOCKUP-SAMPLE-MOCKUP';
const metadata = {merchantId:'1376550',testMode:true,currencies:['USD','CAD'],component_key};
const config = {project:pin.project,organization_id:organization,gateway_id:gateway,
  acceptance_pin:pin,enabled:true};
const tx = 'synthetic-tx';
const review = {status:'review',reference:null,reason:'verification_required'};

// All transports are in-memory. Exercise the existing v5 adapter's exact HTTP
// body and normalization contract, with no network or configuration access.
function fixture(options={}) {
  const seen = new Set(), bodies = [];
  const rail = createRail({
    now:()=>Date.UTC(2026,11,26),
    readFields:async()=>({...metadata,...options.fields}),
    claim:async req=>{
      if (seen.has(req.order_reference)) return {claimed:false};
      seen.add(req.order_reference);
      return {...req,claimed:true,authorized:true,route_verified:true,vault_route_authorized:true,
        initial_transaction_id:'initial-customer-transaction',query_ready:true,dispatch_allowed:true,...options.claim};
    },
    adapter:scope=>createNmiAdapter({config,scope,readSecret:()=> 'inert-fixture-only',
      fetcher:async (url,optionsHTTP)=>{
        assert.equal(optionsHTTP.method,'POST');
        assert.equal(optionsHTTP.redirect,'error');
        const body = JSON.parse(optionsHTTP.body);
        bodies.push({url,body});
        if (options.lost) throw Error('synthetic internal details');
        if (url === NMI_BASE+'/customers') {
          return Response.json({response:'1',id:body.id,...options.added});
        }
        assert.equal(url,NMI_BASE+'/payments/sale');
        return Response.json(options.failed ? {response:'2',response_code:options.failed} :
          {response:'1',id:tx,currency:scope.currency,processor_id:scope.processor_id,
            amount:12.01,...options.sale});
      }}),
    readVault:async req=>({verified:true,merchantId:'1376550',testMode:true,active:true,
      customer_reference:req.order_reference,expiry:'2028-10',last4:'1234',...options.card}),
    query:async req=>({...req,processor_id:req.processor_id==='ccprocessorb'?'8548095':'8548094',
      authoritative:true,provider_reference:tx,refunded_minor:'0',
      status:options.failed?'failed':'settled',category:options.failed?'insufficient_funds':null,...options.query}),
    postings:async req=>options.rows ?? (options.failed ? [] : [{...req,source:'nmi_sandbox',status:'settled',
      provider_reference:tx,valid:true,id:'posted-once',kind:'gift',original_id:null,line_id:'line-1',...options.leg}])
  });
  return {rail,seen,bodies};
}

test('public metadata projected only for the pinned merchant, test mode and currency',async()=>{
  const {rail,bodies} = fixture({fields:{unrelated:'excluded'}});
  assert.deepEqual(await rail.fields(gift),{merchantId:'1376550',testMode:true,component_key,currency:'USD'});
  assert.equal(bodies.length,0);
  for(const fields of [{merchantId:'1370202'},{testMode:false},{currencies:['CAD']},{component_key:'malformed'}])
    await assert.rejects(fixture({fields}).rail.fields(gift),/fields unavailable/);
});

test('hosted field token goes to vault-add only, fresh readback required, same operation rejected',async()=>{
  const {rail,bodies} = fixture();
  assert.deepEqual(await rail.replace(gift,token,'new-card'),
    {vaultRef:'new-card',expiry:'2028-10',last4:'1234'});
  await assert.rejects(rail.replace(gift,token,'new-card'),/unconfirmed/);
  assert.deepEqual(bodies,[{url:NMI_BASE+'/customers',
    body:{id:'new-card',billing:{payment_details:{payment_token:token}}}}]);
  for(const options of [{added:{id:'other'}},{added:{response:'2'}},{lost:true},
    ...[{active:false},{verified:false},{customer_reference:'other'},{merchantId:'1370202'},
      {testMode:false},{expiry:'2026-11'},{expiry:'2028-13'},{last4:'12345'}].map(card=>({card}))])
    await assert.rejects(fixture(options).rail.replace(gift,token,'new-card'),/^Error: TEST replacement unconfirmed$/);
  const untouched = fixture();
  for(const bad of ['1234567890123456','1234-5678-9012-3456','short',{},'old-method','new-card'])
    await assert.rejects(untouched.rail.replace(gift,bad,'new-card'));
  assert.equal(untouched.seen.size,0);
});

for (const currency of ['USD','CAD']) {
  test(currency+' recurring sale uses schedule method, merchant initiation and a matched settled posting',async()=>{
    for (const [code,processor,processorId] of [
      ['1211','Online','8548094'],['1212','Online','8548094'],['1217','Online','8548094'],
      ['21131','SowGo','8548095'],['21132','SowGo','8548095'],['4144','SowGo','8548095']]) {
      const {rail,bodies} = fixture();
      const schedule = {...gift,currency,code,processor,processorId};
      assert.deepEqual(await rail.charge(schedule,'op-1'),{status:'paid',reference:tx,reason:null});
      assert.deepEqual(await rail.charge(schedule,'op-1'),review);
      assert.deepEqual(bodies,[{url:NMI_BASE+'/payments/sale',body:{
        amount:12.01,currency,processor_id:processorId==='8548095'?'ccprocessorb':'ccprocessora',
        payment_details:{customer_vault_id:'old-method'},customer_receipt:false,
        order_details:{order_id:'op-1'},dup_seconds:900,
        cit_mit:{stored_credential_indicator:'used',initiated_by:'merchant',
          initial_transaction_id:'initial-customer-transaction'}}}]);
    }
  });
  test(currency+' decline requires a matching failed Query and no postings',async()=>{
    const schedule = {...gift,currency};
    assert.deepEqual(await fixture({failed:'202'}).rail.charge(schedule,'op'),
      {status:'declined',reason:'insufficient_funds',reference:tx});
    for (const options of [{failed:'430'},{failed:'251'},{failed:'202',rows:[{}]},
      {failed:'202',query:{category:'expired_card'}},{failed:'202',query:{status:'settled'}}])
      assert.deepEqual(await fixture(options).rail.charge(schedule,'op'),review);
  });
}

test('missing authority, stale binding and unroutable gifts cannot dispatch',async()=>{
  for (const [code,processor] of [['1214','Kids'],['1215','Youth']]){
    for(const processorId of [null,'8548094','8548095']){
      const {rail,bodies}=fixture();
      assert.deepEqual(await rail.charge({...gift,code,processor,processorId},'op'),review);
      assert.equal(bodies.length,0);
    }
  }
  const empty = createRail();
  assert.deepEqual(await empty.charge(gift,'op'),review);
  await assert.rejects(empty.replace(gift,token,'new-card'));
  for(const claim of [{claimed:false},{authorized:false},{route_verified:false},{vault_route_authorized:false},
    {instruction_id:'other'},{vault_reference:'other'},{query_ready:false},{dispatch_allowed:false},
    {initial_transaction_id:'unrelated'},{initial_transaction_id:null},{project:'other'},{merchant_reference:'1370202'}]){
    const {rail,bodies} = fixture({claim});
    assert.deepEqual(await rail.charge(gift,'op'),review);
    assert.equal(bodies.length,0);
  }
  for(const id of ['142b386e-c88e-4e16-b0b5-cc6da822824a','960c7207-aea4-4036-990f-de78fcd47573']){
    const {rail,seen} = fixture();
    assert.deepEqual(await rail.charge(gift,id),review);
    assert.equal(seen.size,0);
  }
  for(const changes of [{processorId:null},{code:'1214',processor:'Kids',processorId:null},
    {merchant:'1370202'},{processor:'Kids'},{processorId:'8494014'},{frequency:'once'},
    {currency:'GBP'},{code:'unknown'},{cents:0},{vaultRef:null}]){
    const {rail,seen} = fixture();
    assert.deepEqual(await rail.charge({...gift,...changes},'op'),review);
    assert.equal(seen.size,0);
  }
});

test('ambiguous responses, pending settlement or unmatched canonical evidence cannot produce receipts',async()=>{
  const conflicts = [{merchant_reference:'1370202'},{provider_reference:'other'},
    {amount_minor:'1202'},{order_reference:'other'},{currency:'CAD'},{processor_id:'8548095'},{status:'captured'}];
  for(const options of [{lost:true},{rows:[]},{rows:[{},{}]},{sale:{currency:'CAD'}},{sale:{amount:12.02}},
    ...[...conflicts,{authoritative:false},{refunded_minor:'1'}].map(query=>({query})),
    ...[...conflicts,{kind:'refund'},{line_id:null},{original_id:'other'},{valid:false},{instruction_id:'other'},{accounting_code:'1212'},{id:''},
      {organization_id:'other'},{gateway_id:'other'},{source:'other'}].map(leg=>({leg}))]){
    const {rail,bodies} = fixture(options);
    assert.deepEqual(await rail.charge(gift,'op'),review);
    assert.deepEqual(await rail.charge(gift,'op'),review);
    assert.equal(bodies.length,1);
  }
});
