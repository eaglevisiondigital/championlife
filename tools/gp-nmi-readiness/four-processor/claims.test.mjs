// Native PostgreSQL on a disposable Unix socket. No payment transport.
import assert from 'node:assert/strict';
import {createHash,randomUUID as uuid} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {setTimeout as wait} from 'node:timers/promises';
import {localPostgres} from '../../backend-tests/local-postgres.mjs';
import {exampleLines,merchant,plan} from './plan.mjs';
import {checkTampering,checkPacket} from './claims.packet.mjs';

function synthetic(all=false) {
  const order=uuid();
  const destinations={1211:'Online',1212:'Online',1217:'Online',21132:'SowGo',
    21131:'SowGo',4144:'SowGo',1214:'Kids',1215:'Youth'};
  const legs=exampleLines(all).map(({code,amount_minor})=>{
    const destination=destinations[code];
    return {order,reference:uuid(),code,amount_minor,currency:'USD',destination,
      processor:'mock-'+destination,mid:'mock-site-'+destination};
  });
  return {merchant,mode:'test_only',order,legs};
}

const one=async(client,sql,args=[])=>{
  const {rows}=await client.query(sql,args);
  assert.equal(rows.length,1);
  return Object.values(rows[0])[0];
};
const reserve=(client,p,key=uuid())=>one(client,'select claim_fixture.reserve($1,$2)',[key,JSON.stringify(p)]);
const claim=(client,leg)=>one(client,'select claim_fixture.claim($1,$2)',[leg.order,leg]);
const observe=(client,id,data,recovered=false)=>one(client,'select claim_fixture.observe($1,$2,$3)',[id,data,recovered]);
const approve=(client,l,id=uuid())=>one(client,'select claim_fixture.approve($1,$2)',[l.reference,id]);
const evidence=(leg,initial)=>({leg,initial,transaction:'fixture-'+uuid(),posting:uuid(),merchant,testMode:true,status:'settled'});
const held=(p,code)=>assert.rejects(p,{code});
const duplicate=p=>held(p,'23505');
const early=p=>held(p,'P0001');

const db=await localPostgres();
try {
  const sql=await readFile(new URL('claims.fixture.sql',import.meta.url),'utf8');
  await early(db.exec(sql));
  await db.exec("set giving.claim_fixture='local';"+sql);
  async function worker(){
    const c=await db.connect();
    await c.query('set role mock_worker');
    return c;
  }
  const reviewer=await db.connect();
  await reviewer.query('set role mock_reviewer');
  const a=await worker(),b=await worker();
  const get=p=>one(db,'select (select packet from claim_fixture.completed where id=$1)',[p.order]);
  const senderCount=l=>one(db,'select count(*) from claim_fixture.dispatches where ref=$1',[l.reference]);

  // Observe an actual wait before committing. A sequential duplicate is insufficient.
  async function contend(first,second){
    await a.query('begin');
    const won=await first(a);
    const lost=duplicate(second(b));
    const started=Date.now();
    let blocked=false;
    try {
      while(!blocked && Date.now()-started<5000) {
        blocked=await one(db,'select $1=any(pg_blocking_pids($2))',[a.processID,b.processID]);
        if(!blocked)await wait(10);
      }
    } finally {await a.query('commit')}
    await lost;
    assert(blocked,'expected two PostgreSQL backends in contention');
    return won;
  }

  const p=synthetic(),checkout=uuid(),[first,next]=p.legs;
  const invalid=['142b386e-c88e-4e16-b0b5-cc6da822824a','960c7207-aea4-4036-990f-de78fcd47573',
    'ffffffff-ffff-4fff-8fff-ffffffffffff'.toUpperCase(),'ffffffff-ffff-1fff-8fff-ffffffffffff'];
  for(const id of invalid) {
    await early(reserve(a,p,id));
    await early(reserve(a,{...p,order:id}));
    await early(reserve(a,{...p,legs:[{...first,reference:id},...p.legs.slice(1)]}));
  }
  for(const patch of [{amount_minor:100},{code:1211},{mid:123},{processor:123},{extra:true}])
    await early(reserve(a,{...p,legs:[{...first,...patch},...p.legs.slice(1)]}));
  await early(reserve(a,{...p,extra:true}));
  await duplicate(reserve(a,p,first.reference));
  await a.query('begin');
  await reserve(a,p,checkout);
  await early(claim(a,first));
  await a.query('rollback');
  await contend(c=>reserve(c,p,checkout),c=>reserve(c,synthetic(),checkout));
  await duplicate(reserve(b,p));
  await early(claim(b,next));
  for(const patch of [{code:'1212'},{processor:next.processor},{mid:next.mid},{amount_minor:'101'},
    {currency:'CAD'},{destination:'SowGo'},{reference:uuid()}])
    await held(claim(b,{...first,...patch}),'P0002');
  await held(b.query('update claim_fixture.lines set code=$1 where ref=$2',['1212',first.reference]),'42501');
  const relabeled=synthetic();
  relabeled.legs[0].reference=first.reference;
  await duplicate(reserve(b,relabeled));
  assert.equal(await one(db,'select count(*) from claim_fixture.orders'),1);
  console.log('PASS reservation contention, token claim once, rollback, immutable plan and unique references.');

  await a.query('begin');
  const rolledBack=await claim(a,first);
  await held(observe(a,rolledBack,evidence(first,null)),'P0002');
  await a.query('rollback');
  assert.equal(await senderCount(first),0);
  const id=await contend(c=>claim(c,first),c=>claim(c,first));
  assert.equal(await senderCount(first),1);
  await a.end(); // Lost response after a durable claim. No retry on restart.
  const restarted=await worker();
  await duplicate(claim(restarted,first));
  await early(claim(restarted,next));
  const saved=evidence(first,null);
  await early(observe(restarted,id,saved));
  await early(approve(reviewer,first));
  for(const patch of [{leg:next},{leg:{...first,amount_minor:'101'}},{merchant:'1376550'},
    {testMode:false},{status:'captured'},{initial:'other'}])
    await early(observe(restarted,id,{...saved,...patch},true));
  await duplicate(observe(restarted,id,{...saved,posting:next.reference},true));
  await observe(restarted,id,saved,true);
  await duplicate(observe(restarted,id,saved,true));
  await held(approve(restarted,first),'42501');
  await early(claim(restarted,next));
  await approve(reviewer,first);
  await duplicate(approve(reviewer,first));
  await duplicate(claim(restarted,first));
  assert.equal(await senderCount(first),1);
  assert.equal(await get(p),null);
  console.log('PASS dispatch contention and disconnect, no repeat, exact observation and separate review required.');

  async function complete(target,known,collision){
    if(!known)await reserve(b,target);
    const results=known?[known]:[];
    for(const leg of target.legs.slice(results.length)){
      const ticket=await claim(b,leg);
      // Another connection sees exactly one committed claim before any mock result.
      assert.equal(await senderCount(leg),1);
      const row=evidence(leg,results[0]?.transaction??null);
      if(collision && !results.length){
        await duplicate(observe(b,ticket,{...row,transaction:collision.transaction}));
        await duplicate(observe(b,ticket,{...row,posting:collision.posting}));
      }
      await early(observe(b,ticket,{...row,initial:'different-initial'}));
      await observe(b,ticket,row);
      await duplicate(claim(b,leg));
      results.push(row);
    }
    const packet=await get(target);
    assert.equal(new Date(packet.claimedAt).toISOString(),packet.claimedAt);
    assert.deepEqual(packet,{merchant,mode:'synthetic_fixture',order:target.order,
      orderSha256:createHash('sha256').update(JSON.stringify(target)).digest('hex'),claimedAt:packet.claimedAt,
      legs:results.map(({leg,transaction,posting})=>({reference:leg.reference,transaction,posting}))});
    assert.equal(await one(db,`select count(*) from claim_fixture.lines join claim_fixture.dispatches using(ref)
      where oid=$1 and initial is null`,[target.order]),1);
    return packet;
  }
  await checkTampering(p,await complete(p,saved));
  await complete(synthetic(true),null,saved);
  console.log('PASS 4 and 8 legs, one initial method per order, unique transactions and postings across orders.');
  if(process.argv[2]){
    // Private operator exercise only. CI never receives the approved map.
    const map=JSON.parse(await readFile(process.argv[2],'utf8'));
    const test=await plan(map,uuid(),exampleLines(true));
    const packet=await complete(test);
    await checkPacket(map,test,packet);
    console.log('PASS local 8-fund fixture matched the independent claim structure.');
  }
} finally {await db.close()}
