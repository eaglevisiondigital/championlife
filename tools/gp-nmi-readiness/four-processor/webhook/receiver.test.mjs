// In-memory PostgreSQL only. No listener, gateway, secrets or persistent DB.
import {test,before,after} from 'node:test';
import assert from 'node:assert/strict';
import {createHash,createHmac,randomBytes,randomUUID} from 'node:crypto';
import {createRequire} from 'node:module';
import {readFile} from 'node:fs/promises';
import {checkoutPlan,exampleLines,merchant,project,verifyMap} from '../plan.mjs';
import {createStore} from '../checkout/store.mjs';
import {createRecovery} from '../checkout/server.mjs';
import {privateName} from '../stage.mjs';
import {createWebhook,endpoint,signingBinding} from './receiver.mjs';

const {PGlite}=createRequire(new URL('../../../backend-tests/package.json',import.meta.url))('@electric-sql/pglite');
const routing=JSON.parse(await readFile(process.argv[2],'utf8'));
await verifyMap(routing);
const {Online,SowGo,Kids,Youth}=routing.routes;
const db=new PGlite('memory://');
const key=randomBytes(32).toString('hex');
const rows=async (sql,args=[]) => (await db.query(sql,args)).rows;
const store=createStore(rows);
const ingress=(fn)=>db.transaction(async c=>{
  await c.exec('set local role test_inbox');
  return fn(c);
});
let writes=0;
const config={project,enabled:true,routing,readSecret(name) {
  assert.equal(name,signingBinding);
  return key;
},query(sql,args) {
  writes++;
  return ingress(async c=>(await c.query(sql,args)).rows);
}};
const receive=createWebhook(config);
const counts=async()=> (await rows(
  'select (select count(*)::int from gp_split_test.webhook_actions) as actions,'+
  '(select count(*)::int from gp_split_test.webhook_deliveries) as deliveries'))[0];
const view=async (tx,kind='sale')=>(await rows(
  'select * from gp_split_test.webhook_evidence where tx=$1 and kind=$2',[tx,kind]))[0];
const status=async (tx,kind)=>(await view(tx,kind))?.disposition;
let next=800000000;
const unique=()=>String(++next);
const fresh=()=>randomUUID();
function event(tx=unique(),processor=Online.processor,kind='sale',extra={}) {
  return {event_id:fresh(),event_type:'transaction.'+kind+'.success',event_body:{
    merchant:{id:merchant},features:{is_test_mode:true},transaction_id:tx,processor_id:processor,...extra}};
}
function request(e,{url=endpoint,secret=key,alter='',nonce=fresh()}={}) {
  const body=JSON.stringify(e);
  const signature=createHmac('sha256',secret).update(nonce+'.'+body).digest('hex');
  return new Request(url,{method:'POST',body:body+alter,headers:{
    'Content-Type':'application/json','Webhook-Signature':'t='+nonce+',s='+signature}});
}
async function check(req,expected=200,duplicate=false,handler=receive) {
  const res=await handler(req);
  assert.equal(res.status,expected);
  assert.equal(res.headers.get('cache-control'),'no-store');
  assert.deepEqual(await res.json(),expected===200?{accepted:true,duplicate}:{accepted:false});
}
const send=(e,status,duplicate)=>check(request(e),status,duplicate);
async function reserve(lines=exampleLines(true).slice(0,1),currency='USD') {
  const plan=await checkoutPlan(routing,fresh(),lines,currency);
  await store.reserve(fresh(),plan);
  await store.begin(plan.order,randomBytes(32).toString('hex'));
  return plan;
}
async function one(state='captured') {
  const plan=await reserve();
  const leg=plan.legs[0],tx=unique();
  const claim=await store.claim(plan.order,leg.reference);
  const observe=()=>store.observe(plan.order,leg.reference,claim,{status:state,transaction:tx});
  return {plan,leg,tx,observe};
}
before(async()=>{
  for (const file of ['../checkout/store.sql','../checkout/authority.sql','inbox.sql']) {
    await db.exec(await readFile(new URL(file,import.meta.url),'utf8'));
  }
  await db.exec('create role test_inbox nologin; grant usage on schema gp_split_test to test_inbox; '+
    'grant execute on function gp_split_test.receive_webhook(text,text,text,text,jsonb) to test_inbox;');
});
after(async()=>{await db.close()});

test('POST only, exact isolated route and acceptance project, default off, dedicated key only',async()=>{
  const bad=structuredClone(routing);
  bad.routes.Kids=bad.routes.Online;
  const e=event(),prior=writes;
  for (const url of [endpoint+'?merchant=1370202',endpoint+'/',project+'/functions/v1/nmi-giving-webhook',
    'https://offline.invalid/functions/v1/gp-test-1370202-webhook'])
    await check(request(e,{url}),404);
  await check(new Request(endpoint),405);
  for(const change of [{project:'other'},{enabled:false},{enabled:undefined},{routing:bad},
    {readSecret:()=>null},{readSecret:()=>{throw Error('private')}}])
    await check(request(e),503,false,createWebhook({...config,...change}));
  await check(request(e,{secret:randomBytes(32).toString('hex')}),400);
  await check(request(e,{alter:' '}),400);
  assert.equal(writes,prior);
});

test('wrong merchant, environment, route, protected IDs and unsupported events never reach storage',async()=>{
  const prior=writes;
  for(const extra of [
    {merchant:{id:'1376550'}},{merchant_id:'1376550'},{features:{is_test_mode:false}},
    {features:{is_test_mode:'true'}},{features:{}},{features:null},{test_mode:false},
    {processor_id:'8548094'},{processor_id:'invalid'},{mid:Kids.mid},{subscription:{}},
    {subscription_id:'x'},{transaction_id:''},{transaction_id:2**54},{original_transaction_id:unique()},
    {currency:'EUR'},{amount:'0'},{amount:'1.001'},{amount:'1e2'},{order_id:fresh(),orderid:fresh()},
    {order_id:'142b386e-c88e-4e16-b0b5-cc6da822824a'},
    {order_details:{order_id:'960c7207-aea4-4036-990f-de78fcd47573'}},
  ]) await send(event(undefined,undefined,'sale',extra),400);
  for(const type of ['transaction.sale.failure','transaction.auth.success','transaction.capture.success',
    'settlement.complete','recurring.subscription.add','__proto__'])
    await send({...event(),event_type:type},400);
  await send({...event(),event_id:'bad key'},400);
  await send({...event(),merchant_id:'other'},400);
  assert.equal(writes,prior);
});

test('ingress cannot read or change checkout, assign authority or insert raw provider details',async()=>{
  for(const sql of ['select * from gp_split_test.webhook_actions','select * from gp_split_test.lines',
    'delete from gp_split_test.webhook_deliveries','select gp_split_test.permission(null)',
    'select gp_split_test.claim(null,null)','select gp_split_test.settle(null,null,null)'])
    await assert.rejects(ingress(c=>c.query(sql)),{code:'42501'});
  await assert.rejects(ingress(c=>c.query(
    'select gp_split_test.receive_webhook($1,$2,$3,$4,$5)',[fresh(),'a'.repeat(64),'sale',unique(),
      JSON.stringify({merchant,test:true,processor:Online.processor,mid:Online.mid,destination:'Online',
        original:null,reference:null,currency:null,amount_minor:null,unwanted:'must not persist'})])),{code:'GP409'});
  assert.deepEqual(await counts(),{actions:0,deliveries:0});
});

test('early delivery links only after the exact observed transaction, no auto-post or replay',async()=>{
  const {plan,leg,tx,observe}=await one();
  const e=event(tx,leg.processor,'sale',{order_id:leg.reference,amount:'1.00',currency:'USD'});
  await send(e);
  assert.equal(await status(tx),'unmatched');
  assert.equal((await view(tx)).reference,null);
  await observe();
  assert.equal(await status(tx),'query_required');
  assert.equal((await view(tx)).reference,leg.reference);
  assert.equal((await view(tx)).order_id,plan.order);
  await send(e,200,true);
  assert.equal((await store.read(plan.order)).lines[0].status,'captured');
  assert.equal((await rows('select * from gp_split_test.ledger')).length,0);
  // Simulate an independent observer. The receiver has no settle permission.
  await store.settle(plan.order,leg.reference,tx);
  assert.equal(await status(tx),'posting_matched');
  assert.equal((await rows('select * from gp_split_test.ledger')).length,1);
});

for(const currency of ['USD','CAD']) test(currency+' links all eight fund legs on four routes in reverse delivery order',async()=>{
  const plan=await reserve(exampleLines(true),currency),events=[];
  for(const leg of plan.legs){
    const tx=unique(),nonce=await store.claim(plan.order,leg.reference);
    await store.observe(plan.order,leg.reference,nonce,{status:'settled',transaction:tx});
    events.unshift([event(tx,Number(leg.processor),'sale',{order_details:{order_id:leg.reference},amount:1,currency}),leg]);
  }
  const before=await store.read(plan.order);
  for (const [e,leg] of events) {
    await send(e);
    const record=await view(e.event_body.transaction_id);
    assert.equal(record.reference,leg.reference);
    assert.equal(record.order_id,plan.order);
    assert.equal(record.code,leg.code);
    assert.equal(record.disposition,'posting_matched');
  }
  assert.deepEqual(await store.read(plan.order),before);
  assert.equal(new Set(events.map(([e])=>e.event_body.processor_id)).size,4);
  assert.equal(events.length,8);
});

test('replayed ID, new nonce, new event ID and competing requests produce one action',async()=>{
  const {tx,observe}=await one();
  await observe();
  const e=event(tx),before=await counts();
  const group=await Promise.all(Array.from({length:10},async()=>receive(request(e))));
  assert(group.every(res=>res.status===200));
  const replies=await Promise.all(group.map(res=>res.json()));
  assert.equal(replies.filter(x=>x.duplicate===false).length,1);
  await send({...e,event_id:fresh()},200,true);
  assert.deepEqual(await counts(),{actions:before.actions+1,deliveries:before.deliveries+2});
  // A new instance must see the same persisted claim.
  await check(request(e),200,true,createWebhook(config));
});

test('digest conflict, reused ID on another action, or different projection rolls back atomically',async()=>{
  const e=event();
  await send(e);
  const prior=await counts();
  await send({...e,other:'changed'},409);
  await send({...event(),event_id:e.event_id},409);
  await send(event(e.event_body.transaction_id,SowGo.processor),409);
  assert.deepEqual(await counts(),prior);
});

test('unknown events expose no donor details and are never assigned by amount',async()=>{
  const e=event(undefined,Kids.processor,'sale',{amount:'1.00',note:'sensitive-marker',card:{ccnumber:'4***********1111'}});
  await send(e);
  assert.equal(await status(e.event_body.transaction_id),'unmatched');
  const records=await rows('select * from gp_split_test.webhook_actions join gp_split_test.webhook_deliveries using(kind,tx) where event_id=$1',[e.event_id]);
  assert.equal(records.length,1);
  assert.doesNotMatch(JSON.stringify(records),/sensitive-marker|ccnumber|Webhook-Signature/);
  assert(!JSON.stringify(records).includes(key));
});

test('known transaction rejects wrong processor, fund reference, currency, amount or incorrect reversal parent',async()=>{
  const a=await one(),b=await one();
  await a.observe();
  await b.observe();
  const prior=await counts();
  for (const p of [Youth,SowGo,Kids]) await send(event(a.tx,p.processor),409);
  for (const extra of [{order_id:b.leg.reference},{amount:'2.00'},{currency:'CAD'}])
    await send(event(a.tx,Online.processor,'sale',extra),409);
  await send(event(b.tx,Online.processor,'refund',{original_transaction_id:a.tx}),409);
  assert.deepEqual(await counts(),prior);
});

test('unmatched early event becomes a visible conflict if the actual transaction belongs elsewhere',async()=>{
  const a=await one();
  await send(event(a.tx,Youth.processor));
  assert.equal(await status(a.tx),'unmatched');
  await a.observe();
  assert.equal(await status(a.tx),'conflict');
  assert.equal((await view(a.tx)).reference,null);
});

for (const kind of ['refund','void']) test(kind+' evidence holds later sales without changing financial state',async()=>{
  const a=await one(kind==='refund'?'settled':'captured');
  await a.observe();
  const before=await store.read(a.plan.order);
  const adjustment=event(unique(),Online.processor,kind,{original_transaction_id:a.tx});
  await send(adjustment);
  await send(adjustment,200,true);
  assert.equal(await status(adjustment.event_body.transaction_id,kind),'adjustment_review');
  const sale=event(a.tx);
  await send(sale);
  await send({...sale,event_id:fresh()},200,true);
  assert.equal(await status(a.tx),'adjustment_review');
  assert.deepEqual(await store.read(a.plan.order),before);
});

test('unlinked adjustment stays unmatched even if its amount is known',async()=>{
  const e=event(unique(),Online.processor,'refund',{amount:'1.00'});
  await send(e);
  assert.equal(await status(e.event_body.transaction_id,'refund'),'unmatched');
});

test('a storage failure gets no acknowledgement, ambiguous commit is safe to redeliver',async()=>{
  const e=event();
  for (const query of [async()=>[],async()=>[{outcome:'unknown'}],async()=>{throw Error('private failure')}])
    await check(request(e),503,false,createWebhook({...config,query}));
  const before=await counts();
  const lost=createWebhook({...config,query:async(...args)=>{await config.query(...args);throw Error('lost acknowledgement')}});
  await check(request(e),503,false,lost);
  await send(e,200,true);
  assert.deepEqual(await counts(),{actions:before.actions+1,deliveries:before.deliveries+1});
});

test('conflicting aliases, inconsistent success and PAN-shaped references fail before storage',async()=>{
  const before=writes;
  const e=event(undefined,Online.processor,'sale',{currency:'USD',amount:'1.00'});
  for(const extra of [{transaction_id:unique()},{merchant:{id:'1376550'}},{currency:'CAD'},
    {amount:2},{mid:Kids.mid},{features:{test_mode:false}},{subscription_id:'other'}])
    await send({...e,...extra},400);
  for(const extra of [{action:{success:false}},{features:{is_test_mode:true,test_mode:false}},
    {transactionid:unique()},{action:{response_code:'200'}},{action:{amount:'2.00'}},
    {action_type:'void'},{transaction_id:'9'.repeat(13)}])
    await send({...e,event_body:{...e.event_body,...extra}},400);
  await send(event(undefined,Online.processor,'void',{parent_transaction_id:'9'.repeat(16)}),400);
  assert.equal(writes,before);
});

for (const first of ['sale','void']) test('sale and void sharing one provider ID, '+first+' first',async()=>{
  const a=await one();
  await a.observe();
  const prior=await counts();
  const events=[event(a.tx),event(a.tx,Online.processor,'void')];
  if(first==='void') events.reverse();
  for (const e of events) { await send(e); await send(e,200,true); }
  for (const k of ['sale','void']) assert.equal(await status(a.tx,k),'adjustment_review');
  assert.equal((await store.read(a.plan.order)).lines[0].status,'captured');
  assert.deepEqual(await counts(),{actions:prior.actions+2,deliveries:prior.deliveries+2});
});

test('failed link when a claimed leg later receives a different transaction',async()=>{
  const a=await one(),other=unique();
  await send(event(other,Online.processor,'sale',{order_id:a.leg.reference}));
  await a.observe();
  assert.equal(await status(other),'conflict');
  assert.equal((await view(other)).order_id,null);
  assert.equal((await store.read(a.plan.order)).lines[0].transaction,a.tx);
});

test('signed sale cannot override an inconsistent independent Query result',async()=>{
  const a=await one();
  await a.observe();
  const {plan,leg,tx}=a;
  const api=randomBytes(32).toString('hex');
  const hash=createHash('sha256').update(api).digest('hex');
  const processors={Online:{...Online,active:true,queryVerified:true,vaultCreate:true,currencies:['USD']}};
  // Synthetic recovery authority only. The dispatch switch stays false.
  await rows(`insert into gp_split_test.controls values
    ('1370202',clock_timestamp(),true,true,true,true,true,false,true,$1,gen_random_uuid())`,
    [JSON.stringify(processors)]);
  await rows(`insert into gp_split_test.authorizations
    select checkout,$2,gen_random_uuid(),$3,$4,'USD',$5,now(),now()+interval '1 minute',now()+interval '1 hour'
    from gp_split_test.orders where id=$1`,[plan.order,randomBytes(32).toString('hex'),hash,
      randomBytes(32).toString('hex'),JSON.stringify([{code:leg.code,amount_minor:leg.amount_minor}])]);
  await rows(`insert into gp_split_test.consents(oid,checkout,consent_version)
    select id,checkout,'checkout-reuse-v1' from gp_split_test.orders where id=$1`,[plan.order]);
  let lookups=0,processor=Youth.processor;
  const recovery=createRecovery({routing,query:rows,readSecret:name=>{
    assert.equal(name,privateName);
    return api;
  },fetcher:async(url,req)=>{
    assert.equal(new URL(url).pathname,'/api/query.php');
    assert.equal(req.body.get('transaction_id'),tx);
    assert.equal(req.body.get('processor_id'),Online.processor);
    lookups++;
    return new Response('<nm_response><transaction><transaction_id>'+tx+'</transaction_id>'+
      '<order_id>'+leg.reference+'</order_id><merchant_id>1370202</merchant_id><test_mode>1</test_mode>'+
      '<processor_id>'+processor+'</processor_id><currency>USD</currency><condition>complete</condition>'+
      '<action><action_type>sale</action_type><amount>1.00</amount><success>1</success></action>'+
      '</transaction></nm_response>');
  }});
  const e=event(tx);
  await send(e);
  assert.equal(lookups,0);
  await assert.rejects(recovery(plan.order,leg.reference),/Hold for independent review/);
  assert.equal(lookups,1);
  assert.equal(await status(tx),'query_required');
  assert.equal((await store.read(plan.order)).lines[0].status,'captured');
  processor=Online.processor;
  await recovery(plan.order,leg.reference);
  await send(e,200,true);
  assert.equal(lookups,2);
  assert.equal(await status(tx),'posting_matched');
  assert.equal((await rows('select * from gp_split_test.ledger where order_id=$1',[plan.order])).length,1);
});

test('early refund and later sale isolate one leg, even on the same processor',async()=>{
  const plan=await reserve(exampleLines(true).slice(0,2));
  const ids=[unique(),unique()];
  for (const [i,leg] of plan.legs.entries()) {
    const nonce=await store.claim(plan.order,leg.reference);
    if (i===0) {
      const refund=event(unique(),leg.processor,'refund',{parent_transaction_id:ids[i]});
      await send(refund);
      assert.equal(await status(refund.event_body.transaction_id,'refund'),'unmatched');
    }
    await store.observe(plan.order,leg.reference,nonce,{status:'settled',transaction:ids[i]});
    await send(event(ids[i],leg.processor));
  }
  assert.equal(await status(ids[0]),'adjustment_review');
  assert.equal(await status(ids[1]),'posting_matched');
});
