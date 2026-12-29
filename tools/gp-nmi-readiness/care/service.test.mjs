// Real HTTP handler, scheduler, durable SQL, card/retry adapter and notice generation.
// Identity, source enrollments, payment outcomes and provider read-backs are local fixtures.
import {strict as assert} from 'node:assert';
import {createRequire} from 'node:module';
import {randomUUID} from 'node:crypto';
import {readFileSync} from 'node:fs';
import target from '../target.json' with {type:'json'};
import {createCare,due} from './service.mjs';
import {worker} from './worker.mjs';
import {createRail} from './rail.mjs';
import {renderNotice} from './notices.mjs';
const {PGlite}=createRequire(new URL('../../backend-tests/package.json',import.meta.url))('@electric-sql/pglite');
const db=new PGlite();
await db.exec(readFileSync(new URL('./care.sql',import.meta.url),'utf8'));
const query=async(s,args=[]) => (await db.query(s,args)).rows;
const row=async(id)=>(await query('select data from gp_care_1376550.schedule where id=$1',[id]))[0].data;
const person=randomUUID(),donor=randomUUID(),staff=randomUUID(),other=randomUUID();
const auth={donor,staff,other};
const count=async(t)=>(await query('select count(*)::int n from gp_care_1376550.'+t))[0].n;
const posted=[],attempts=[],profiles=[],cases=new Map(),loaded=new Set();
let when='2028-02-01',held=false;
const clock=()=>new Date(when+'T12:00:00Z');
const rail=createRail({
  now:clock,readFields:async()=>({testMode:true,merchantId:'1376550',currencies:['USD','CAD'],component_key:'SAMPLE-MOCKUP-SAMPLE-MOCKUP'}),
  claim:async req=>{
    const record=await row(req.instruction_id);
    assert.equal(record.busy,req.order_reference);
    assert.equal(record.vaultRef,req.vault_reference);
    assert(!loaded.has(req.order_reference));loaded.add(req.order_reference);
    return {...req,claimed:true,authorized:true,route_verified:true,vault_route_authorized:true,
      query_ready:true,dispatch_allowed:true,initial_transaction_id:'initial-transaction'};
  },
  adapter:req=>({
    async create_customer(input){
      profiles.push(req.instruction_id);
      assert.equal(input.payment_token,'single-use-fixture');
      return {status:'tokenized',customer_reference:req.order_reference};
    },
    async sale(input){
      const gift=cases.get(req.instruction_id);
      attempts.push({id:gift.id,day:when,vault:input.method.vault_reference});
      if(gift.outcome==='unknown')throw Error('Lost response');
      return gift.outcome==='paid'?{status:'captured',provider_reference:req.order_reference}:
        {status:'failed',category:'declined'};
    }
  }),
  readVault:async r=>({verified:true,merchantId:'1376550',testMode:true,active:true,expiry:'2032-01',
    last4:'2222',customer_reference:r.order_reference}),
  query:async r=>({...r,authoritative:true,refunded_minor:'0',provider_reference:r.order_reference,
    status:cases.get(r.instruction_id).outcome==='paid'?'settled':'failed',category:'declined'}),
  postings:async r=>{
    const g=cases.get(r.instruction_id);
    if(g.outcome!=='paid')return [];
    posted.push(r.order_reference);
    return [{...r,source:'nmi_sandbox',status:'settled',provider_reference:r.order_reference,valid:true,
      id:'posted-once',kind:'gift',original_id:null,line_id:'line-1',fund_id:g.fundId}];
  }
});
const settings={db,project:target.projectRef,merchant:target.merchant,rail,clock,
  source:async(tx,id)=>cases.get(id),permit:async()=>!held,onCancel:async()=>true,
  access:async(tx,user,admin)=>admin?user===staff?'staff':null:user===donor?person:other,
  authenticate:async id=>auth[id]};
const svc=createCare(settings);
assert.throws(()=>createCare({...settings,merchant:'1370202'}));
assert.throws(()=>createCare({...settings,project:'different'}));
assert.equal(due('2028-02-29',1,'weekly'),'2028-03-07');
assert.equal(due('2028-02-29',1,'biweekly'),'2028-03-14');
const worker1=worker(svc,db),worker2=worker(createCare(settings),db);
let timer,result;
worker1.start({every:(ms,fn)=>{assert.equal(ms,60000);timer=fn;},report:v=>{result=v;}});
async function run(){
  await Promise.all([timer(),worker2.run()]);
  assert(result && result.notices==='held');
}
async function call(user,action,id,extra={},want=200){
  const body={action,...(id?{id,version:(await row(id)).version}:{}),...extra};
  const r=await svc.handle(new Request(target.origin+'/api/giving-care',{method:'POST',headers:{
    authorization:'Bearer '+user,origin:target.origin,'content-type':'application/json'},body:JSON.stringify(body)}));
  assert.equal(r.status,want,action+' '+user);
  return r.json();
}
async function enroll(currency,brand,code,outcome){
  const id=randomUUID(),f=target.funds.find(x=>x.code===code);
  cases.set(id,{person,id,currency,cents:1234,frequency:'monthly',anchor:'2028-01-31',nextDue:'2028-02-29',
    vaultRef:'shared-card',fundId:f.id,route:code==='21132'?'ccprocessorb':'ccprocessora',
    initialTransactionId:'initial-transaction',outcome});
  const card={verified:true,vaultRef:'shared-card',last4:'1111',expiry:'2028-03'};
  assert.equal(await svc.enroll(id,brand,card),true);
  assert.equal(await svc.enroll(id,brand,card),false);
  return id;
}
const runs=[];
for(const currency of ['USD','CAD']){
  const ids=[];
  for(const [brand,code] of [['Champion Life','1211'],['Global Propel','1212'],['SowGo Outreach','21132']]){
    ids.push(await enroll(currency,brand,code,'decline'));
  }
  const unknown=await enroll(currency,'Champion Life','1217','unknown');
  const cancelled=await enroll(currency,'Champion Life','1211','paid');
  const kids=await enroll(currency,'Champion Life','1214','paid');
  const youth=await enroll(currency,'Champion Life','1215','paid');
  await call('other','replace',ids[0],{consent:true,token:'single-use-fixture'},409);
  await call('donor','staff',null,{},409);
  await call('staff','fields',ids[0],{},409);
  await call('donor','replace',ids[0],{consent:true,token:'single-use-fixture',person},409);
  await call('donor','cancel',cancelled);
  await call('donor','fields',cancelled,{},409);
  runs.push({currency,ids,unknown,cancelled,kids,youth});
}
assert.deepEqual((await call('other','list')).gifts,[]);
const staffRows=(await call('staff','staff')).gifts;
assert.deepEqual([...new Set(staffRows.map(g=>g.processor))].sort(),['Kids','Online','SowGo','Youth']);
assert(!JSON.stringify(staffRows).includes('shared-card'));
await run();await run();
assert.equal(await count('operation'),0);
assert.equal((await query("select * from gp_care_1376550.notice where payload->>'kind'='expiry'")).length,12);
when='2028-02-29';
held=true;
await run();
assert.equal(attempts.length,0);
held=false;
await run();
for(const {ids,unknown,kids,youth,cancelled} of runs){
  for(const id of ids)assert.equal((await row(id)).retryOn,'2028-03-03');
  assert.equal((await row(unknown)).status,'review');
  await call('staff','retry',unknown,{},409);
  for(const id of [kids,youth,cancelled])assert(!attempts.find(a=>a.id===id));
  await call('staff','resend',ids[2]);
  await call('donor','retry',ids[0],{},409);
  await call('staff','retry',ids[0],{},409);
  const sibling=await row(ids[1]);
  const original=await row(ids[0]);
  const fields=await call('donor','fields',ids[0]);
  assert.equal(fields.currency,original.currency);
  await call('donor','replace',ids[0],{consent:true,token:'single-use-fixture'});
  await call('donor','replace',ids[0],{version:original.version,consent:true,token:'single-use-fixture'},409);
  await call('donor','replace',ids[0],{consent:false,token:'single-use-fixture'},409);
  const changed=await row(ids[0]);
  assert.notEqual(changed.vaultRef,original.vaultRef);
  assert.equal(changed.status,'at_risk');
  assert.equal(changed.last4,'2222');
  assert.deepEqual(await row(ids[1]),sibling);
  cases.get(ids[0]).outcome='paid';
}
when='2028-03-02';await run();assert.equal(attempts.length,8);
when='2028-03-03';await run();await run();
for(const {ids} of runs){
  assert.equal((await row(ids[0])).nextDue,'2028-03-31');
  assert.equal((await row(ids[1])).retryOn,'2028-03-07');
  assert.equal(attempts.find(x=>x.id===ids[0]&&x.day===when).vault,(await row(ids[0])).vaultRef);
  cases.get(ids[1]).outcome='paid';
}
when='2028-03-07';await run();
for(const {ids} of runs){
  assert.equal((await row(ids[1])).status,'active');
  assert.equal((await row(ids[2])).status,'lapsed');
  assert.equal((await row(ids[2])).followUp,true);
  for(const [n,id] of ids.entries()){
    assert.deepEqual(attempts.filter(x=>x.id===id).map(x=>x.day),
      ['2028-02-29','2028-03-03','2028-03-07'].slice(0,n===0?2:3));
  }
  const notices=await query("select payload from gp_care_1376550.notice where gift=$1 and payload->>'kind' in ('failed','lapsed') order by created",[ids[2]]);
  assert.deepEqual(notices.map(n=>[n.payload.kind,n.payload.occurredOn]),[
    ['failed','2028-02-29'],['failed','2028-03-03'],['lapsed','2028-03-07']]);
  cases.get(ids[2]).outcome='paid';
}
assert.equal(await count('task'),2);
when='2028-03-08';await run();
for(const {currency,ids,unknown} of runs){
  const id=ids[2],version=(await row(id)).version;
  await call('staff','retry',id,{version});
  await call('staff','retry',id,{version},409);
  for(const gift of ids){
    const g=await row(gift);
    assert.equal(g.status,'active');assert.equal(g.followUp,false);assert.equal(g.retryOn,null);
    assert.equal(g.nextDue,'2028-03-31');
  }
  assert.equal(attempts.filter(a=>a.id===unknown).length,1);
  console.log(currency,'D0/D3/D7, final task, D3 + D7 + staff recovery, single-card change, sibling, stale and review holds PASS');
}
assert.equal((await query('select * from gp_care_1376550.task where closed is null')).length,0);
assert.equal(new Set(posted).size,6);
const notices=await query('select payload from gp_care_1376550.notice');
for(const {payload} of notices)renderNotice(payload);
assert.equal(notices.filter(x=>x.payload.kind==='receipt').length,6);
assert.equal(await count('operation'),22);
assert.equal(attempts.length,20);
assert.equal(profiles.length,2);
when='2028-03-31';await run();await run();
assert.equal(new Set(posted).size,12);
assert.equal(posted.length,12);
assert.equal(attempts.length,26);
assert.equal((await query("select * from gp_care_1376550.notice where payload->>'kind'='receipt'")).length,12);
for(const {ids} of runs)for(const id of ids)assert.equal((await row(id)).nextDue,'2028-04-30');
assert.equal((await query("select * from gp_care_1376550.schedule where data::text like '%single-use-fixture%'")).length,0);
for(const {unknown} of runs){
  const op=(await row(unknown)).busy;
  assert.equal(await svc.onSettlement(op),'review');
  cases.get(unknown).outcome='paid';
  assert.equal(await svc.onSettlement(op),'paid');
  assert.equal(await svc.onSettlement(op),'ignored');
  assert.equal((await row(unknown)).nextDue,'2028-04-30');
  assert.equal(attempts.filter(x=>x.id===unknown).length,1);
}
assert.equal(posted.length,14);
assert.equal((await query("select * from gp_care_1376550.notice where payload->>'kind'='receipt'")).length,14);
console.log('PASS 2 later confirmed settlements, duplicate events ignored, 0 additional attempts');
console.log('PASS 14 seeded schedules, 12 expiry notices, 2 replacements, 2 lapses, 6 recoveries and 6 next-month confirmations. Two overlapping workers. Synthetic only.');
await db.close();
