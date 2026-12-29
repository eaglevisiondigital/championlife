// Only a disposable PostgreSQL cluster on a private socket. Each Request is
// passed in memory to the receiver. No listener, checkout or remote transport.
import assert from 'node:assert/strict';
import {createHash,createHmac,randomBytes,randomUUID} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {setTimeout as delay} from 'node:timers/promises';
import {withCluster} from '../checkout/recurring.cluster.mjs';
import {merchant,project,verifyMap} from '../plan.mjs';
import {createWebhook,endpoint,signingBinding} from './receiver.mjs';

const pg=createRequire(new URL('../../../backend-tests/package.json',import.meta.url))('pg');
const routing=JSON.parse(readFileSync(process.argv[2],'utf8'));
await verifyMap(routing);
assert.equal(merchant,'1370202');
const counts={outbound:0,callbacks:0,rejectedBeforeStorage:0,rolledBack:0,
  waits:0,recorded:0,duplicates:0,conflicts:0,restartReplays:0};
globalThis.fetch=globalThis.WebSocket=()=>{counts.outbound++;throw Error('Offline only')};
const material=randomBytes(32).toString('hex');
const sha=data=>createHash('sha256').update(data).digest('hex');
const statement='select gp_split_test.receive_webhook($1,$2,$3,$4,$5::jsonb) as outcome';
const invalid=['unsigned','malformed','wrong material','altered bytes','wrong nonce'];
const cases=[];

function fixture(destination,currency,kind,index){
  const route=routing.routes[destination];
  const payload={event_id:'offline_'+index,event_type:'transaction.'+kind+'.success',event_body:{
    merchant:{id:merchant},features:{is_test_mode:true},processor_id:route.processor,
    transaction_id:String(80000000+index),currency,amount:'5.00',
    ...(kind==='sale'?{}:{original_transaction_id:String(81000000+index)})
  }};
  return payload;
}

function packet(payload,fault=''){
  const body=JSON.stringify(payload),nonce=randomUUID();
  const signature=createHmac('sha256',fault==='wrong material'?randomBytes(32):material)
    .update(nonce+'.'+body).digest('hex');
  const headers={'Content-Type':'application/json'};
  if(fault!=='unsigned')headers['Webhook-Signature']=fault==='malformed'?'t=missing':
    't='+(fault==='wrong nonce'?randomUUID():nonce)+',s='+signature;
  return ()=>new Request(endpoint,{method:'POST',headers,body:body+(fault==='altered bytes'?' ':'')});
}

async function receiverConnection(socket){
  assert.match(socket,/^\/tmp\/gp-recur-[a-zA-Z0-9]+\/socket$/);
  const client=new pg.Client({host:socket,port:55488,database:'postgres',user:'offline_inbox',
    ssl:false,connectionTimeoutMillis:5000,query_timeout:15000});
  await client.connect();
  const {rows:[scope]}=await client.query(`
    select current_user as actor,inet_server_addr() is null as local,
      not exists(select from pg_auth_members where member=current_user::regrole) as isolated,
      not exists(select from pg_roles where rolname=current_user and
        (rolsuper or rolcreatedb or rolcreaterole or rolbypassrls or rolreplication)) as restricted,
      (select array_agg(proname::text) from pg_proc where pronamespace='gp_split_test'::regnamespace
        and has_function_privilege(oid,'EXECUTE')) as callable,
      not exists(select from pg_class where relnamespace='gp_split_test'::regnamespace
        and relkind in ('r','v') and has_table_privilege(oid,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE')) as no_tables`);
  assert.deepEqual(scope,{actor:'offline_inbox',local:true,isolated:true,restricted:true,
    callable:['receive_webhook'],no_tables:true});
  return client;
}

// The handler catches storage errors, so record SQL results independently of
// the HTTP response. A permission error cannot count as an intended refusal.
async function deliver(client,build,expected,options={}){
  const log=[];
  const handle=createWebhook({project,enabled:true,routing,
    readSecret:name=>name===signingBinding?material:null,
    query:async(sql,values)=>{
      counts.callbacks++;
      assert.equal(sql,statement);
      await client.query('begin');
      try{
        const {rows}=await client.query(sql,values);
        log.push(rows[0].outcome);
        if(options.beforeCommit)await options.beforeCommit();
        if(options.rollback)throw Error('Synthetic interruption before commit');
        await client.query('commit');
        return rows;
      }catch(e){
        await client.query('rollback');
        if(e.code)log.push(e.code);
        throw e;
      }
    }
  });
  const response=await handle(build());
  const [status,trace]={
    reject:[400,[]],interrupted:[503,['recorded']],conflict:[409,['GP409']],
    first:[200,['recorded']],repeat:[200,['duplicate']]
  }[expected];
  assert.deepEqual(log,trace);
  assert.equal(response.status,status);
  assert.deepEqual(await response.json(),status===200?
    {accepted:true,duplicate:expected==='repeat'}:{accepted:false});
  const metric={reject:'rejectedBeforeStorage',interrupted:'rolledBack',first:'recorded',
    repeat:'duplicates',conflict:'conflicts'}[expected];
  counts[metric]++;
}

async function inspect(db){
  const {rows:[row]}=await db.query(`
    select coalesce((select jsonb_agg(a order by kind,tx) from gp_split_test.webhook_actions a),'[]') as actions,
      coalesce((select jsonb_agg(d order by event_id) from gp_split_test.webhook_deliveries d),'[]') as deliveries,
      coalesce((select jsonb_agg(e order by kind,tx) from gp_split_test.webhook_evidence e),'[]') as evidence`);
  assert.equal(row.evidence.length,row.actions.length);
  assert(row.evidence.every(e=>e.link==='unmatched' && e.disposition==='unmatched' && !e.order_id));
  return row;
}

async function checkEmpty(db){
  const {rows}=await db.query("select tablename from pg_tables where schemaname='gp_split_test' order by 1");
  assert.equal(rows.length,15);
  for(const {tablename} of rows){
    assert.match(tablename,/^[a-z_]+$/);
    if(['webhook_actions','webhook_deliveries'].includes(tablename))continue;
    assert.equal((await db.query('select count(*) as n from gp_split_test.'+tablename)).rows[0].n,0);
  }
}

async function race(observer,left,right,request,prior){
  const staged=Promise.withResolvers(),release=Promise.withResolvers();
  const first=deliver(left,request,'first',{beforeCommit:()=>{
    staged.resolve();
    return release.promise;
  }});
  let second;
  try{
    await Promise.race([staged.promise,first.then(()=>assert.fail('No open transaction'))]);
    second=deliver(right,request,'repeat');
    const start=Date.now();
    for(;;){
      const {rows:[{blocking}]}=await observer.query(
        'select $1::int=any(pg_blocking_pids($2::int)) as blocking',[left.processID,right.processID]);
      if(blocking)break;
      assert(Date.now()-start<5000,'No receiver contention observed');
      await delay(5);
    }
    counts.waits++;
    assert.deepEqual(await inspect(observer),prior);
  }finally{
    release.resolve();
    await Promise.all([first,second]);
  }
}


// Each event is synthetic and has no corresponding checkout. The only effect
// permitted is one immutable observation in webhook_actions.
await withCluster(async cluster=>{
  let observer=await cluster.connect();
  for(const file of ['../checkout/store.sql','../checkout/authority.sql','inbox.sql']){
    await observer.query(readFileSync(new URL(file,import.meta.url),'utf8'));
  }
  await observer.query(`create role offline_inbox login nosuperuser nocreatedb nocreaterole noinherit;
    grant usage on schema gp_split_test to offline_inbox;
    grant execute on function gp_split_test.receive_webhook(text,text,text,text,jsonb) to offline_inbox;`);
  await observer.query('set default_transaction_read_only=on');
  await checkEmpty(observer);
  assert.deepEqual(await inspect(observer),{actions:[],deliveries:[],evidence:[]});
  const left=await receiverConnection(observer.host),right=await receiverConnection(observer.host);
  assert.equal(new Set([observer.processID,left.processID,right.processID]).size,3);
  const originals=[];
  try{
    for(const destination of ['Online','SowGo','Kids','Youth'])for(const currency of ['USD','CAD']){
      for(const kind of ['sale','refund','void']){
        const index=cases.length+1;
        const payload=fixture(destination,currency,kind,index);
        const {processor,mid}=routing.routes[destination];
        const tx=payload.event_body.transaction_id;
        const prior=await inspect(observer);
        const before=counts.callbacks;
        for(const fault of invalid)await deliver(left,packet(payload,fault),'reject');
        assert.equal(counts.callbacks,before);
        assert.deepEqual(await inspect(observer),prior);

        // A failed commit must leave no orphan action or delivery marker.
        const request=packet(payload);
        await deliver(left,request,'interrupted',{rollback:true});
        assert.deepEqual(await inspect(observer),prior);
        await race(observer,left,right,request,prior);
        const saved=await inspect(observer);
        assert.equal(saved.actions.length,index);
        assert.deepEqual(saved.actions.filter(a=>a.tx!==tx),prior.actions);
        assert.deepEqual(saved.deliveries.filter(d=>d.event_id!==payload.event_id),prior.deliveries);
        assert.equal(saved.deliveries.length,prior.deliveries.length+1);
        const action=saved.actions.find(r=>r.tx===tx);
        assert.deepEqual(action,{kind,tx,details:{
          merchant,test:true,processor,destination,mid,currency,amount_minor:'500',reference:null,
          original:payload.event_body.original_transaction_id??null
        }});
        const stored=saved.deliveries.find(r=>r.event_id===payload.event_id);
        assert(stored.received_at && stored.digest===sha(JSON.stringify(payload)));
        assert.equal(stored.tx,tx);
        assert.equal(stored.kind,kind);

        // Resend the identical packet, then the same body under a fresh nonce.
        await deliver(right,request,'repeat');
        await deliver(left,packet(payload),'repeat');
        assert.deepEqual(await inspect(observer),saved);

        // Same ID with altered bytes, conflicting action under another ID,
        // and fresh action colliding on delivery must each roll back fully.
        await deliver(left,packet({...payload,comment:'changed'}),'conflict');
        await deliver(right,packet({...payload,event_id:'conflict_'+index,
          event_body:{...payload.event_body,amount:'5.01'}}),'conflict');
        await deliver(left,packet({...payload,event_body:{...payload.event_body,
          transaction_id:String(90000000+index)}}),'conflict');
        assert.deepEqual(await inspect(observer),saved);

        // Alternate event ID = one more audit row for the same action.
        const alias={...payload,event_id:'redelivery_'+index};
        await deliver(right,packet(alias),'repeat');
        const after=await inspect(observer);
        assert.deepEqual(after.actions,saved.actions);
        assert.deepEqual(after.evidence,saved.evidence);
        assert.deepEqual(after.deliveries.filter(d=>d.event_id!==alias.event_id),saved.deliveries);
        assert.equal(after.deliveries.length,2*index);
        assert.equal(after.deliveries.find(d=>d.event_id===alias.event_id).digest,sha(JSON.stringify(alias)));
        await checkEmpty(observer);
        originals.push([request,packet(alias)]);
        cases.push({destination,processor,currency,kind,event:payload.event_id,syntheticTx:tx,
          firstEffects:saved.actions.length-prior.actions.length,
          firstDeliveries:saved.deliveries.length-prior.deliveries.length,
          duplicateEffects:after.actions.length-saved.actions.length,
          distinctIdAuditRows:after.deliveries.length-saved.deliveries.length});
      }
    }
  }finally{await Promise.allSettled([left.end(),right.end()])}
  const beforeRestart=await inspect(observer);
  await cluster.restart();
  observer=await cluster.connect();
  await observer.query('set default_transaction_read_only=on');
  assert.deepEqual(await inspect(observer),beforeRestart);
  const final=await receiverConnection(observer.host);
  try{
    for(const requests of originals)for(const request of requests){
      await deliver(final,request,'repeat');
      counts.restartReplays++;
    }
  }finally{await final.end()}
  assert.deepEqual(await inspect(observer),beforeRestart);
  await checkEmpty(observer);
  // One interrupted write, two contending calls, two immediate replays,
  // three conflicts, one new delivery ID and two replays after restart.
  assert.equal(counts.callbacks,cases.length*(1+2+2+3+1+2));
  assert.deepEqual(counts,{outbound:0,callbacks:264,rejectedBeforeStorage:120,rolledBack:24,
    waits:24,recorded:24,duplicates:144,conflicts:72,restartReplays:48});
  console.log(JSON.stringify({mode:'offline',merchant,invalid,counts,cases,
    actions:beforeRestart.actions.length,auditRows:beforeRestart.deliveries.length,
    unchangedAfterRestart:true,unmatched:beforeRestart.evidence.length,
    otherTablesEmpty:13,restrictedReceiver:true},null,2));
});
