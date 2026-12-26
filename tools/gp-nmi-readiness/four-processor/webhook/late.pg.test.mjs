// Synthetic pre-existing split records only. No checkout worker, network
// transport, external signature, payment instruction or receipt service.
import assert from 'node:assert/strict';
import {createHash,createHmac,randomBytes,randomUUID} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {setTimeout as delay} from 'node:timers/promises';
import {withCluster} from '../checkout/recurring.cluster.mjs';
import {interrupt} from '../checkout/paired-fixture.mjs';
import {checkoutPlan,exampleLines,merchant,project,verifyMap} from '../plan.mjs';
import {createWebhook,endpoint,signingBinding} from './receiver.mjs';

const pg=createRequire(new URL('../../../backend-tests/package.json',import.meta.url))('pg');
const routing=JSON.parse(readFileSync(process.argv[2],'utf8'));
const rollback=process.argv[3]==='--rollback';
const lostAck=process.argv[3]==='--lost-ack';
assert.equal(process.argv.length,rollback||lostAck?4:3,'Expected a routing map and optional --rollback or --lost-ack');
await verifyMap(routing);
assert.equal(merchant,'1370202');
const material=randomBytes(32).toString('hex');
const sha=s=>createHash('sha256').update(s).digest('hex');
const counts={recorded:0,duplicates:0,rejected:0,callbacks:0,restarts:0,afterRestart:0,outbound:0,
  waits:0,lateWaits:0,exactWaits:0,freshWaits:0};
if(rollback)Object.assign(counts,{rolledBack:0,afterRollbackClean:0,survivorOnly:0,survivorAfterRestart:0});
if(lostAck)Object.assign(counts,{lostAck:0,firstOnly:0,waiterUnchanged:0,firstAfterRestart:0});
globalThis.fetch=globalThis.WebSocket=()=>{counts.outbound++;throw Error('Offline only')};

// Seed historical links directly in the disposable database. A refund case
// starts with a settled leg. A void case has a captured leg and no posting.
// The split receiver can only append observations, never reverse a posting.
async function seed(db){
  const rows=[];
  for(const currency of ['USD','CAD'])for(const first of ['refund','void']){
    const plan=await checkoutPlan(routing,randomUUID(),exampleLines(true),currency);
    const json=JSON.stringify(plan);
    await db.query('insert into gp_split_test.orders(id,checkout,plan,digest) values($1,$2,$3,$4)',
      [plan.order,randomUUID(),json,sha(json)]);
    let pos=0;
    for(const leg of plan.legs){
      const origin=String(61000000+rows.length),ref=leg.reference;
      await db.query('insert into gp_split_test.lines(ref,oid,pos,code,body) values($1,$2,$3,$4,$5)',
        [ref,plan.order,++pos,leg.code,leg]);
      await db.query('insert into gp_split_test.dispatches(ref) values($1)',[ref]);
      await db.query('insert into gp_split_test.responses(ref,status) values($1,$2)',
        [ref,first==='refund'?'settled':'captured']);
      await db.query('insert into gp_split_test.transactions(ref,tx) values($1,$2)',[ref,origin]);
      await db.query('insert into gp_split_test.captures(ref,recovered) values($1,false)',[ref]);
      if(first==='refund')await db.query('insert into gp_split_test.postings(ref) values($1)',[ref]);
      rows.push({leg,origin,first});
    }
  }
  return rows;
}

async function receiver(socket){
  assert.match(socket,/^\/tmp\/gp-recur-[a-zA-Z0-9]+\/socket$/);
  const db=new pg.Client({host:socket,port:55488,database:'postgres',user:'late_inbox',
    ssl:false,connectionTimeoutMillis:5000,query_timeout:10000});
  await db.connect();
  const {rows:[role]}=await db.query(`
    select current_user as actor, inet_server_addr() is null as local,
      not exists(select from pg_class where relnamespace='gp_split_test'::regnamespace
        and relkind in ('r','v') and has_table_privilege(oid,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE')) as restricted,
      (select array_agg(proname::text) from pg_proc where pronamespace='gp_split_test'::regnamespace
        and has_function_privilege(oid,'EXECUTE')) as callable`);
  assert.deepEqual(role,{actor:'late_inbox',local:true,restricted:true,callable:['receive_webhook']});
  return {db,close:()=>db.end()};
}

function event({leg,origin},kind){
  // The void echoes the original transaction ID. The refund has a distinct
  // transaction ID and identifies its parent. All three link to the same leg.
  return {event_id:'offline_'+kind+'_'+origin,event_type:'transaction.'+kind+'.success',
    event_body:{merchant:{id:merchant},features:{is_test_mode:true},processor_id:leg.processor,
      mid:leg.mid,currency:leg.currency,amount:'1.00',order_id:leg.reference,
      transaction_id:kind==='refund'?'7'+origin:origin,
      ...(kind==='sale'?{}:{original_transaction_id:origin})}};
}

function signed(e,fault){
  const raw=JSON.stringify(e),nonce=randomUUID();
  const sig=createHmac('sha256',fault==='wrong'?randomBytes(32):material)
    .update(nonce+'.'+raw).digest('hex');
  const headers={'Content-Type':'application/json'};
  if(fault!=='unsigned')headers['Webhook-Signature']='t='+nonce+',s='+sig;
  return ()=>new Request(endpoint,{method:'POST',headers,body:raw+(fault==='altered'?' ':'')});
}

async function deliver({db},build,expected,beforeCommit){
  const trace=[];
  const interruption=new Error('Forced interruption after storage, before commit');
  let rolledBack=false,unacknowledged=false;
  let callbacks=0;
  const send=createWebhook({project,enabled:true,routing,
    readSecret:name=>name===signingBinding?material:null,
    async query(sql,args){
      callbacks++;
      counts.callbacks++;
      assert.equal(sql,'select gp_split_test.receive_webhook($1,$2,$3,$4,$5::jsonb) as outcome');
      await db.query('begin');
      try{
        const {rows}=await db.query(sql,args);
        trace.push(rows[0].outcome);
        if(beforeCommit)await beforeCommit();
        if(expected==='rolledBack')throw interruption;
        if(expected==='lostAck'){
          // The hook independently verified COMMIT and closed the socket.
          unacknowledged=true;
          throw Error('Commit reply lost');
        }
        await db.query('commit');
        return rows;
      }catch(error){
        if(expected==='lostAck')throw error;
        const result=await db.query('rollback');
        rolledBack=error===interruption && result.command==='ROLLBACK';
        throw error;
      }
    }
  });
  const res=await send(build());
  const invalid=expected==='rejected';
  assert.equal(callbacks,invalid?0:1);
  assert.deepEqual(trace,invalid?[]:[expected==='duplicates'?'duplicate':'recorded']);
  assert.equal(rolledBack,expected==='rolledBack');
  assert.equal(unacknowledged,expected==='lostAck');
  assert.equal(res.status,invalid?400:rolledBack||unacknowledged?503:200);
  assert.deepEqual(await res.json(),invalid||rolledBack||unacknowledged?{accepted:false}:{accepted:true,duplicate:expected==='duplicates'});
  counts[expected]++;
}

// Only the fresh, disposable cluster is used, so all XIDs fit in one epoch.
async function xid(client){
  const {rows:[row]}=await client.query('select pg_current_xact_id()::text as id');
  assert.match(row.id,/^[1-9]\d*$/);
  return row.id;
}

async function verifySurvivor(observer,{id,aborted,survivor}){
  const {rows}=await observer.query(`
    select pg_xact_status($2::xid8) as first, pg_xact_status($3::xid8) as second,
           a.xmin::text as action, d.xmin::text as delivery
    from gp_split_test.webhook_deliveries d
    join gp_split_test.webhook_actions a using(kind,tx)
    where d.event_id=$1`,[id,aborted,survivor]);
  assert.deepEqual(rows,[{first:'aborted',second:'committed',action:survivor,delivery:survivor}]);
}

async function verifyFirst(observer,{id,writer,waiter},pending=false){
  const {rows}=await observer.query(`
    select pg_xact_status($2::xid8) as first, pg_xact_status($3::xid8) as second,
           a.xmin::text as action, d.xmin::text as delivery
    from gp_split_test.webhook_deliveries d
    join gp_split_test.webhook_actions a using(kind,tx)
    where d.event_id=$1`,[id,writer,waiter]);
  assert.deepEqual(rows,[{first:'committed',second:pending?'in progress':'committed',action:writer,delivery:writer}]);
}

// Both transactions run the real receiver statement. Pause the first after
// both inserts and require an independent observer to see the other writer
// waiting on its backend. In rollback mode pause the survivor too, so the
// observer can inspect the gap after the first transaction aborts.
async function race(observer,left,right,request,e,prior,original){
  const staged=Promise.withResolvers(),release=Promise.withResolvers();
  const resumed=Promise.withResolvers(),finish=Promise.withResolvers();
  const evidence={id:e.event_id};
  const first=deliver(left,request,rollback?'rolledBack':lostAck?'lostAck':'recorded',async()=>{
    if(rollback)evidence.aborted=await xid(left.db);
    if(lostAck)evidence.writer=await xid(left.db);
    staged.resolve();
    await release.promise;
    if(lostAck)assert.equal(await interrupt(left.db,observer,evidence.writer,true),0);
  });
  let second,firstOnly;
  try{
    await Promise.race([staged.promise,first.then(()=>assert.fail('Expected open transaction'))]);
    const exact=counts.waits%2===0;
    second=deliver(right,exact?request:signed(e),rollback?'recorded':'duplicates',rollback||lostAck?async()=>{
      if(rollback)evidence.survivor=await xid(right.db);
      else evidence.waiter=await xid(right.db);
      resumed.resolve();
      await finish.promise;
    }:undefined);
    const deadline=Date.now()+5000;
    let finished=false;
    second.then(()=>{finished=true},()=>{finished=true});
    for(;;){
      const {rows:[{blocked}]}=await observer.query(
        'select $1::int=any(pg_blocking_pids($2::int)) as blocked',
        [left.db.processID,right.db.processID]);
      if(blocked)break;
      assert(!finished && Date.now()<deadline,'No concurrent wait on the first transaction');
      await delay(5);
    }
    assert.deepEqual(await observations(observer),prior);
    assert.deepEqual(await baseline(observer),original);
    assert(!finished,'Duplicate acknowledged before commit');
    counts.waits++;
    counts[exact?'exactWaits':'freshWaits']++;
    if(lostAck){
      release.resolve();
      await first;
      await Promise.race([resumed.promise,second.then(()=>assert.fail('Expected paused duplicate'))]);
      assert.notEqual(evidence.writer,evidence.waiter);
      await verifyFirst(observer,evidence,true);
      firstOnly=await observations(observer);
      assert.equal(firstOnly.actions.length,prior.actions.length+1);
      assert.equal(firstOnly.deliveries.length,prior.deliveries.length+1);
      assert.deepEqual(await baseline(observer),original);
      assert(!finished,'Duplicate committed before inspection');
      counts.firstOnly++;
    }else if(rollback){
      release.resolve();
      await first;
      await Promise.race([resumed.promise,second.then(()=>assert.fail('Expected paused survivor'))]);
      assert.notEqual(evidence.aborted,evidence.survivor);
      const {rows}=await observer.query(
        'select pg_xact_status($1::xid8) as first,pg_xact_status($2::xid8) as second',
        [evidence.aborted,evidence.survivor]);
      assert.deepEqual(rows,[{first:'aborted',second:'in progress'}]);
      assert.deepEqual(await observations(observer),prior);
      assert.deepEqual(await baseline(observer),original);
      assert(!finished,'Survivor acknowledged before commit');
      counts.afterRollbackClean++;
    }
  }finally{
    release.resolve();
    finish.resolve();
    await Promise.all([first,second]);
  }
  if(lostAck){
    await verifyFirst(observer,evidence);
    assert.deepEqual(await observations(observer),firstOnly);
    assert.deepEqual(await baseline(observer),original);
    counts.waiterUnchanged++;
    return evidence;
  }
  if(rollback){
    await verifySurvivor(observer,evidence);
    counts.survivorOnly++;
    return evidence;
  }
}

// Include the complete row contents, IDs and timestamps, not just totals.
async function baseline(db){
  const {rows}=await db.query(`select tablename from pg_tables where schemaname='gp_split_test'
    and tablename not in ('webhook_actions','webhook_deliveries') order by tablename`);
  assert.equal(rows.length,13);
  const history={};
  for(const table of [...rows.map(r=>r.tablename),'ledger','completed']){
    assert.match(table,/^[a-z_]+$/);
    const {rows:all}=await db.query('select to_jsonb(t)::text as entry from gp_split_test.'+table+' t order by 1');
    history[table]={n:all.length,digest:sha(JSON.stringify(all))};
  }
  return history;
}

async function observations(db){
  const {rows:[state]}=await db.query(`
    select coalesce((select jsonb_agg(a order by kind,tx) from gp_split_test.webhook_actions a),'[]') as actions,
      coalesce((select jsonb_agg(d order by event_id) from gp_split_test.webhook_deliveries d),'[]') as deliveries,
      coalesce((select jsonb_agg(v order by kind,tx) from gp_split_test.webhook_evidence v),'[]') as evidence`);
  return state;
}

function held(state,row,kinds){
  const {leg,origin}=row,records=state.evidence.filter(v=>v.original===origin);
  assert.deepEqual(records.map(v=>v.kind).sort(),[...kinds].sort());
  for(const v of records){
    assert.equal(v.order_id,leg.order);
    assert.equal(v.reference,leg.reference);
    assert.equal(v.code,leg.code);
    assert.equal(v.link,'linked');
    assert.equal(v.disposition,'adjustment_review');
  }
}

await withCluster(async cluster=>{
  let observer=await cluster.connect();
  for(const file of ['../checkout/store.sql','../checkout/authority.sql','inbox.sql']){
    await observer.query(readFileSync(new URL(file,import.meta.url),'utf8'));
  }
  await observer.query(`create role late_inbox login nosuperuser noinherit nocreatedb nocreaterole;
    grant usage on schema gp_split_test to late_inbox;
    grant execute on function gp_split_test.receive_webhook(text,text,text,text,jsonb) to late_inbox;`);
  const fixtures=await seed(observer);
  assert.equal(fixtures.length,32);
  await observer.query('set default_transaction_read_only=on');
  const original=await baseline(observer);
  for(const t of ['controls','authorizations','revocations','consents','starts'])assert.equal(original[t].n,0);
  assert.equal(original.ledger.n,16);
  assert.equal(original.postings.n,16);
  assert.equal(original.transactions.n,32);
  const ledger=(await observer.query('select * from gp_split_test.ledger')).rows;
  for(const {leg,origin,first} of fixtures){
    const postings=ledger.filter(p=>p.reference===leg.reference);
    assert.equal(postings.length,first==='refund'?1:0);
    if(postings.length){
      const [p]=postings;
      assert.equal(p.transaction_id,origin);
      for(const k of ['code','currency','processor','mid','amount_minor'])assert.equal(p[k],leg[k]);
    }
  }
  const cases=[],replays=[],writers=[];
  let inbox=await receiver(observer.host);
  const rival=await receiver(observer.host);
  assert.equal(new Set([observer.processID,inbox.db.processID,rival.db.processID]).size,3);
  try{
    for(const row of fixtures){
      const {leg,first}=row,other=first==='refund'?'void':'refund';
      const kinds=[];
      for(const kind of [first,'sale',other]){
        const e=event(row,kind),request=signed(e);
        const prior=await observations(observer);
        for(const fault of ['unsigned','wrong','altered']){
          await deliver(inbox,signed(e,fault),'rejected');
        }
        assert.deepEqual(await observations(observer),prior);
        if(kinds.length)held(prior,row,kinds);
        // A lost reply consumes one disposable connection. Later deliveries
        // use the ordinary isolated receiver and never reuse this writer.
        const firstWriter=lostAck?await receiver(observer.host):inbox;
        try{
          const proof=await race(observer,firstWriter,rival,request,e,prior,original);
          if(rollback||lostAck)writers.push(proof);
        }finally{
          if(lostAck&&!firstWriter.db.connection.stream.destroyed)await firstWriter.close();
        }
        if(kinds.length)counts.lateWaits++;
        kinds.push(kind);
        const saved=await observations(observer);
        held(saved,row,kinds);
        assert.deepEqual(await baseline(observer),original);
        assert.equal(saved.actions.length,prior.actions.length+1);
        assert.equal(saved.deliveries.length,prior.deliveries.length+1);
        const stored=saved.deliveries.find(d=>d.event_id===e.event_id);
        assert.equal(stored.digest,sha(JSON.stringify(e)));
        assert.equal(stored.kind,kind);
        assert.equal(stored.tx,e.event_body.transaction_id);
        assert.deepEqual(saved.actions.filter(a=>!(a.kind===kind && a.tx===e.event_body.transaction_id)),prior.actions);
        assert.deepEqual(saved.deliveries.filter(d=>d.event_id!==e.event_id),prior.deliveries);
        await deliver(inbox,request,'duplicates');
        await deliver(inbox,signed(e),'duplicates');
        assert.deepEqual(await observations(observer),saved);
        const alias={...e,event_id:'alternate_'+e.event_id};
        await deliver(inbox,signed(alias),'duplicates');
        const next=await observations(observer);
        assert.deepEqual(next.actions,saved.actions);
        assert.deepEqual(next.evidence,saved.evidence);
        assert.equal(next.deliveries.length,saved.deliveries.length+1);
        assert.deepEqual(next.deliveries.filter(d=>d.event_id!==alias.event_id),saved.deliveries);
        assert.deepEqual(await baseline(observer),original);
        replays.push(request);
      }
      cases.push({first,code:leg.code,processor:leg.processor,currency:leg.currency,
        disposition:'adjustment_review',postings:first==='refund'?1:0});
    }
  }finally{await Promise.all([inbox.close(),rival.close()])}
  const before=await observations(observer);
  assert.equal(before.actions.length,96);
  assert.equal(before.deliveries.length,192);
  await cluster.restart();
  counts.restarts++;
  observer=await cluster.connect();
  await observer.query('set default_transaction_read_only=on');
  assert.deepEqual(await baseline(observer),original);
  assert.deepEqual(await observations(observer),before);
  inbox=await receiver(observer.host);
  try{
    for(const request of replays){
      await deliver(inbox,request,'duplicates');
      counts.afterRestart++;
    }
  }finally{await inbox.close()}
  const final=await observations(observer);
  assert.deepEqual(final,before);
  assert.deepEqual(await baseline(observer),original);
  for(const row of fixtures)held(final,row,['sale','refund','void']);
  if(rollback){
    assert.equal(new Set(writers.flatMap(w=>[w.aborted,w.survivor])).size,192);
    for(const proof of writers){
      await verifySurvivor(observer,proof);
      counts.survivorAfterRestart++;
    }
  }
  if(lostAck){
    assert.equal(new Set(writers.flatMap(w=>[w.writer,w.waiter])).size,192);
    for(const proof of writers){
      await verifyFirst(observer,proof);
      counts.firstAfterRestart++;
    }
  }
  assert.deepEqual(counts,{recorded:lostAck?0:96,duplicates:rollback?384:480,rejected:288,callbacks:576,restarts:1,afterRestart:96,outbound:0,
    waits:96,lateWaits:64,exactWaits:48,freshWaits:48,
    ...(lostAck?{lostAck:96,firstOnly:96,waiterUnchanged:96,firstAfterRestart:96}:{}),
    ...(rollback?{rolledBack:96,afterRollbackClean:96,survivorOnly:96,survivorAfterRestart:96}:{})});
  console.log(JSON.stringify({mode:'offline',merchant,cases,counts,actions:final.actions.length,
    deliveries:final.deliveries.length,originalPostings:original.postings.n,
    protectedTables:13,historyUnchanged:true,receiptsInScope:false},null,2));
});
