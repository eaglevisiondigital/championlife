// Local application workflow with an in-memory mail client and .invalid inbox.
// No network, real donor, credential, hosted function or external database.
import {readFileSync} from 'node:fs';
import {createHash,randomUUID} from 'node:crypto';
import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
import {createCare} from './service.mjs';
import {createCareDelivery as pinned} from './delivery.mjs';
import target from '../target.json' with {type:'json'};

const {PGlite}=createRequire(new URL('../../backend-tests/package.json',import.meta.url))('@electric-sql/pglite');
const db=new PGlite('memory://');
const file=n=>readFileSync(new URL(n,import.meta.url),'utf8');
const moduleUrl=code=>'data:text/javascript;base64,'+Buffer.from(code).toString('base64');
const address='verified@example.invalid';
const hash=createHash('sha256').update(address).digest('hex');
const out=moduleUrl(file('outbox.mjs')
  .replace(/const inboxHash = '[a-f0-9]{64}'/,"const inboxHash = '"+hash+"'")
  .replace("'./notices.mjs'",JSON.stringify(new URL('notices.mjs',import.meta.url).href))+
  '\n//# sourceURL=care-mail-fixture.mjs');
const deliveryUrl=moduleUrl(file('delivery.mjs')
  .replace("'./outbox.mjs'",JSON.stringify(out))
  .replace("'./notices.mjs'",JSON.stringify(new URL('notices.mjs',import.meta.url).href))
  .replace("'../target.json'",JSON.stringify(new URL('../target.json',import.meta.url).href))+
  '\n//# sourceURL=care-delivery-fixture.mjs');
const {createCareDelivery,observeCareInbox}=await import(deliveryUrl);
const {drainNotices}=await import(out);

const person=randomUUID(),actor=randomUUID(),project=target.projectRef,merchant='1376550';
const scope={project,merchant,testMode:true};
const messages=[],claims=new Set(),inputs=new Map();
let day='2026-02-01',successful=false,missingOwner=false,priorReceipt=false;
const clock=()=>new Date(day+'T16:00:00Z');
const rows=async sql=>(await db.query(sql)).rows;
const methods={
  ...scope,now:clock,
  resolveOwner:async id=>({...scope,person:id,address,confirmed:!missingOwner}),
  claimNotice:async(tx,c)=>{
    assert.equal(c.person,person);
    assert(!claims.has(c.id));
    claims.add(c.id);
    return {...scope,...c,exclusive:true,allowed:true,owner:'recurring',personVerified:true,
      canonicalReceiptClear:!priorReceipt};
  },
  emails:{async send(payload,opts){
    assert.deepEqual(payload.to,[address]);
    assert.deepEqual(Object.keys(payload).sort(),['attachments','from','html','subject','text','to']);
    assert.match(payload.subject,/^\[TEST\] /);
    assert.match(payload.html,/cid:champion-life-gold/);
    assert.match(payload.text,/https:\/\/deploy-preview-237--championlifechurch\.netlify\.app\/giving-care\//);
    assert(!messages.some(m=>m.key===opts.idempotencyKey));
    const id=randomUUID();
    messages.push({id,key:opts.idempotencyKey,date:day,payload});
    return {data:{id}};
  }}
};
await assert.rejects(pinned(methods).recipientFor(person));
for(const patch of [{project:'wrong'},{merchant:'1370202'},{testMode:false},{emails:null},{claimNotice:null}]){
  assert.throws(()=>createCareDelivery({...methods,...patch}));
}
const delivery=createCareDelivery(methods);
const service=createCare({
  db,merchant,project,clock,source:async(_,id)=>inputs.get(id),permit:async()=>true,
  authenticate:async()=>actor,access:async(_,id,admin)=>id===actor&&admin?'staff':null,
  rail:{charge:async(_,id)=>successful?{status:'paid',reference:'paid-'+id}:
    {status:'declined',reason:'declined',reference:'decline-'+id}}
});
async function enroll(brand,code,currency){
  const id=randomUUID(),fund=target.funds.find(f=>f.code===code);
  inputs.set(id,{id,person,fundId:fund.id,frequency:'monthly',cents:515,currency,
    route:code==='21132'?'ccprocessorb':'ccprocessora',vaultRef:'fixture',initialTransactionId:'fixture',
    anchor:'2026-01-15',nextDue:'2026-02-15'});
  await service.enroll(id,brand,{vaultRef:'fixture',verified:true,last4:'1010',expiry:'2026-03'});
  return id;
}
async function sendBatch(label,count){
  const start=messages.length;
  await service.tick();
  const batches=await Promise.all([drainNotices(db,delivery),drainNotices(db,delivery)]);
  assert.equal(batches.reduce((a,x)=>a+x.accepted,0),count);
  assert.equal(messages.length,start+count);
  assert.equal((await drainNotices(db,delivery)).accepted,0);
  for(const m of messages.slice(start)){
    assert.match(m.payload.subject,label);
    assert.equal(m.date,day);
    if(m.payload.subject.includes('receipt')){
      assert.match(m.payload.text,/tax-deductible/);
      assert.match(m.payload.text,/Living Faith Christian Center INC DBA Champion Life/);
    }
  }
}
try{
  await db.exec(file('care.sql'));
  const ids=[];
  for(const currency of ['USD','CAD'])for(const [brand,code] of [
    ['Champion Life','1211'],['Global Propel','1212'],['SowGo Outreach','21132']])
    ids.push(await enroll(brand,code,currency));
  await sendBatch(/expires soon/,6);
  day='2026-02-15';await sendBatch(/did not go through/,6);
  day='2026-02-18';await sendBatch(/did not go through/,6);
  day='2026-02-22';await sendBatch(/has stopped/,6);
  assert.equal((await rows('select * from gp_care_1376550.task where closed is null')).length,6);
  day='2026-02-23';successful=true;
  const gifts=await rows('select id,data from gp_care_1376550.schedule');
  // Two independent payment proofs are withheld at delivery time. A real
  // canonical sender must have granted this exact receipt to this worker.
  for(const [i,{id,data}] of gifts.entries()){
    const r=await service.handle(new Request(target.origin+'/api/giving-care',{method:'POST',
      headers:{'content-type':'application/json',origin:target.origin,authorization:'Bearer fixture'},
      body:JSON.stringify({action:'retry',id,version:data.version})}));
    assert.equal(r.status,200);
    priorReceipt=i===4;
    missingOwner=i===5;
    const result=await drainNotices(db,delivery);
    assert.equal(result.accepted,i<4?1:0);
    assert.equal(result.review,i<4?0:1);
  }
  assert.equal(messages.length,28);
  for(const m of messages.slice(24)){
    assert.match(m.payload.subject,/Recurring gift receipt/);
    assert.match(m.payload.text,/Eligible gifts are tax-deductible/);
    assert.match(m.payload.text,/Living Faith Christian Center INC DBA Champion Life/);
    assert.match(m.payload.text,/2026-03-15/);
  }
  assert.equal((await rows('select * from gp_care_1376550.task where closed is null')).length,0);
  assert.equal((await rows("select * from gp_care_1376550.notice where state='review'")).length,2);
  assert.equal((await rows("select * from gp_care_1376550.notice where state='inbox'")).length,0);
  const msg=messages[0], item={id:msg.key.slice('gp-care-1376550-'.length),transportId:msg.id};
  const mail={...scope,...msg.payload,folder:'inbox',transportId:msg.id,receivedAt:'2026-02-01T16:04:00Z'};
  for(const patch of [{folder:'sent'},{folder:'delivered'},{subject:'wrong'},{html:'wrong'},
    {attachments:[]},{to:['other@example.invalid']},{testMode:false},{transportId:randomUUID()}])
    await assert.rejects(observeCareInbox(db,item,async()=>({...mail,...patch})));
  assert.equal(await observeCareInbox(db,item,async()=>mail),'inbox');
  assert.equal(await observeCareInbox(db,item,async()=>mail),'inbox');
  assert.equal((await rows("select * from gp_care_1376550.notice where state='inbox'")).length,1);
  console.log('PASS local USD+CAD across Champion Life, Global Propel and SowGo. 6 expiry, 6 same-day failed, 6 day-3, 6 final day-7 notices and tasks. 6 recovered after staff retry, 4 branded receipts, 2 holds for sender conflict or missing owner. 28 distinct simulated handoffs, 8 bad inbox proofs refused, one synthetic witness recorded once. No network or real mail.');
}finally{await db.close();}
