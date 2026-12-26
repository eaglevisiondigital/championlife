// Offline only. PostgreSQL persistence is real, external dependencies are
// synthetic functions. No SDK initialization, HTTP transport or mail delivery.
import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import target from '../target.json' with {type:'json'};
import {SAVED_SQL,createSaved} from './saved.mjs';
const {PGlite}=createRequire(new URL('../../backend-tests/package.json',import.meta.url))('@electric-sql/pglite');

test('saved giving TEST boundary',async t=>{
  const db=new PGlite();
  t.after(()=>db.close());
  await db.exec(readFileSync(new URL('../care/care.sql',import.meta.url),'utf8'));
  await db.exec(SAVED_SQL);
  const count=async name=>(await db.query('select count(*)::int n from gp_care_1376550.'+name)).rows[0].n;
  const actor=randomUUID(),person=randomUUID(),other=randomUUID(),owner2=randomUUID();
  const channels=['Online','SowGo'];
  const sales=[],canonical=[],records=new Map();
  async function seed(currency='USD',processor='Online',override={}){
    const id=randomUUID(),fund=target.funds[processor==='Online'?0:2];
    const g={id,merchant:target.merchant,processor,processorId:processor==='Online'?'8548094':'8548095',
      currency,frequency:'monthly',fundId:fund.id,code:fund.code,version:3,methodVersion:1,
      cents:2200,expiry:'2029-12',last4:'1234',anchor:'2026-12-20',vaultRef:'synthetic-method-'+id,
      initialTransactionId:'original-'+id,status:'active',...override};
    records.set(id,{...g,person,route:processor==='Online'?'ccprocessora':'ccprocessorb'});
    await db.query('insert into gp_care_1376550.schedule(id,person,data) values($1,$2,$3)',[id,person,JSON.stringify(g)]);
    return {id,currency,version:3,fundId:fund.id,cents:701,frequency:'once',consent:true,
      recurringConsent:false,requestId:randomUUID()};
  }
  const result=p=>({merchant_reference:target.merchant,order_reference:p.attemptId,provider_reference:'tx-'+p.attemptId,
    processor_id:p.route,currency:p.currency,amount_minor:String(p.cents)});
  const create=(fixture={})=>createSaved({
    db,project:target.projectRef,merchant:target.merchant,clock:()=>new Date('2027-01-01T12:00Z'),
    authenticate:async token=>token==='owner'?actor:token==='other'?other:null,
    access:async(_tx,user)=>user===actor?person:owner2,
    source:async(_tx,id)=>({...records.get(id),...fixture.source}),
    policy:async(_tx,p)=>{
      canonical.push(p);
      return {...p,project:target.projectRef,merchant:target.merchant,testMode:true,windowOpen:true,
        queryReady:true,freshIntent:true,currentMandate:true,routeVerified:true,canonicalOrder:true,
        claimed:true,webhookReceiptOnly:true,dispatch:true,...fixture.policy};
    },
    adapter:scope=>({sale:async request=>{
      sales.push({scope,request});
      if(fixture.lost)throw Error('Do not expose this');
      if(fixture.declined)return {status:'failed',category:'declined'};
      return {status:'captured',provider_reference:'tx-'+request.order_reference};
    }}),
    query:async p=>({...result(p),authoritative:true,refunded_minor:'0',
      status:fixture.declined?'failed':'settled',category:fixture.declined?'declined':null,...fixture.query}),
    postings:async p=>fixture.rows??(fixture.declined?[]:[{...result(p),id:randomUUID(),line_id:randomUUID(),
      session_id:p.orderId,organization_id:target.organization,gateway_id:target.gateway,
      person_id:p.person,fund_id:p.fundId,source:'nmi_sandbox',valid:true,status:'settled',kind:'gift',
      original_id:null,frequency:p.frequency,signed_event_verified:true,
      instruction_id:p.recurringConsent?randomUUID():null,mandate_confirmed:p.recurringConsent,...fixture.leg}])
  });
  const app=create();
  const request=(data,token='owner',origin=target.origin)=>new Request(target.origin+'/api/quick-saved',{
    method:'POST',headers:{origin,'content-type':'application/json',authorization:'Bearer '+token},
    body:JSON.stringify(data)});
  await t.test('preview origin, ownership and masked fields only',async()=>{
    const body=await seed();
    const list=await app.handle(request({action:'methods'}));
    assert.equal(list.headers.get('cache-control'),'no-store');
    assert.deepEqual(await list.json(),{methods:[{id:body.id,currency:'USD',fundId:body.fundId,
      version:3,expiry:'2029-12',last4:'1234'}]});
    assert.deepEqual(await app.methods('other'),[]);
    assert.equal((await app.handle(request({action:'methods'},'invalid'))).status,409);
    assert.equal((await app.handle(request({action:'methods'},'owner','https://example.invalid'))).status,409);
    assert.equal((await app.submit('other',body)).status,'held');
  });
  await t.test('consent, source, routing, stale version, controls and authorization fail closed',async()=>{
    const body=await seed();
    for(const change of [{consent:false},{recurringConsent:true},{frequency:'monthly'},
      {cents:1.5},{cents:-1},{cents:0},{currency:'CAD'},{fundId:target.funds[2].id},
      {version:2},{processor:'SowGo'},{vaultRef:'input'},{requestId:'142b386e-c88e-4e16-b0b5-cc6da822824a'}])
      assert.equal((await app.submit('owner',{...body,...change})).status,'held');
    for(const source of [{person:owner2},{route:'ccprocessorb'},{currency:'CAD'},
      {frequency:'weekly'},{vaultRef:'old'},{initialTransactionId:null}])
      assert.equal((await create({source}).submit('owner',body)).status,'held');
    for(const changes of [{processor:'Kids',processorId:null},{methodVersion:2},{status:'cancelled'},
      {expiry:'2026-12'},{busy:'other-operation'},{endDate:'2026-12-01'}])
      assert.equal((await app.submit('owner',await seed('USD','Online',changes))).status,'held');
    for(const policy of [{project:'other'},{merchant:'1370202'},{testMode:false},{queryReady:false},
      {routeVerified:false},{windowOpen:false},{currentMandate:false},{claimed:false},{freshIntent:false},
      {orderId:randomUUID()},{webhookReceiptOnly:false},{currency:'CAD'},{dispatch:false}])
      assert.equal((await create({policy}).submit('owner',body)).status,'held');
    assert.equal(await count('quick_request'),0);
    assert.equal(sales.length,0);
  });
  await t.test('16 routed currency and cadence combinations, simultaneous duplicate and replay',async()=>{
    for(const processor of channels)for(const currency of ['USD','CAD'])
      for(const frequency of ['once','monthly','weekly','biweekly']){
        const body={...await seed(currency,processor),frequency,recurringConsent:frequency!=='once'};
        const before=sales.length;
        const pair=await Promise.all([app.submit('owner',body),app.submit('owner',body)]);
        assert.equal(pair[0].orderId,pair[1].orderId);
        assert(pair.some(p=>p.status==='paid'));
        const replay=await create().handle(request({action:'submit',...body}));
        assert.deepEqual(await replay.json(),{status:'paid',orderId:pair[0].orderId});
        assert.equal((await app.submit('owner',{...body,cents:2})).status,'held');
        assert.equal(sales.length,before+1);
        const {scope,request:submitted}=sales.at(-1),p=canonical.at(-1);
        assert.equal(scope.merchant_reference,'1376550');
        assert.equal(scope.environment,'sandbox');
        assert.equal(scope.processor_id,processor==='Online'?'ccprocessora':'ccprocessorb');
        assert.equal(scope.currency,currency);
        assert.deepEqual(submitted,{amount_minor:'701',save_method:false,order_reference:p.attemptId,
          method:{initiated_by:'customer',vault_reference:records.get(body.id).vaultRef,
            initial_transaction_id:records.get(body.id).initialTransactionId}});
      }
    assert.equal(await count('quick_request'),16);
  });
  await t.test('late signed settlement only updates the held order, with no dispatch or receipt',async()=>{
    const body=await seed('CAD','SowGo');
    const {orderId,status}=await create({lost:true}).submit('owner',body);
    assert.equal(status,'review');
    const countBefore=sales.length;
    const requestOutside=request({action:'onSettlement',orderId});
    assert.equal((await app.handle(requestOutside)).status,409);
    assert.equal(await create({leg:{signed_event_verified:false}}).onSettlement(orderId),false);
    const pair=await Promise.all([app.onSettlement(orderId),app.onSettlement(orderId)]);
    assert.equal(pair.filter(Boolean).length,1);
    assert.deepEqual(await create().submit('owner',body),{status:'paid',orderId});
    assert.equal(await app.onSettlement(orderId),false);
    assert.equal(sales.length,countBefore);
    assert.equal(await count('notice'),0);
  });
  await t.test('ambiguous results remain held after reload and never replay a payment',async()=>{
    for(const f of [{lost:true},{query:{authoritative:false}},{query:{status:'captured'}},
      {query:{refunded_minor:'10'}},{query:{currency:'CAD'}},{query:{order_reference:'other'}},
      {rows:[]},{rows:[{},{}]},{leg:{signed_event_verified:false}},{leg:{fund_id:randomUUID()}},
      {leg:{person_id:owner2}},{leg:{kind:'refund'}},{leg:{mandate_confirmed:false}},
      {leg:{instruction_id:null}}]){
      const body={...await seed(),frequency:'monthly',recurringConsent:true};
      const before=sales.length;
      const first=await create(f).submit('owner',body);
      assert.equal(first.status,'review');
      assert.deepEqual(await create().submit('owner',body),first);
      assert.equal((await app.submit('owner',{...body,requestId:randomUUID()})).status,'held');
      assert.equal(sales.length,before+1);
    }
    assert.equal((await create({declined:true}).submit('owner',await seed())).status,'declined');
    assert.equal(await count('notice'),0);
    assert.equal(await count('operation'),0);
  });
});
