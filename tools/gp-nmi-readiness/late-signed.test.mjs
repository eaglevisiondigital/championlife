// TEST 1376550 only. PGlite or a disposable Unix-socket PostgreSQL cluster. Exercise
// the real signed handler and SQL with no checkout, gateway or mail transport.
import assert from 'node:assert/strict';
import {createHash,createHmac,randomBytes,randomUUID} from 'node:crypto';
import {mkdirSync,mkdtempSync,readFileSync,rmSync,writeFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {dirname,join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {interrupt} from './four-processor/checkout/paired-fixture.mjs';
import {withCluster} from './four-processor/checkout/recurring.cluster.mjs';
import {historicalBundle as bundle} from './edge-package.mjs';
import {organization as org,form,gateway,merchant,pin} from './edge/runtime.mjs';

const read=file=>readFileSync(new URL(file,import.meta.url),'utf8');
const sha=data=>createHash('sha256').update(data).digest('hex');
const {PGlite}=createRequire(new URL('../backend-tests/package.json',import.meta.url))('@electric-sql/pglite');
// The extracted offline evidence kit can supply the exact validated order
// without a repository or Git history. Never accept a different inventory.
const order=process.argv.includes('--frozen-order')?JSON.parse(read('./nmi-order.json')):
  (await import('../backend-tests/migration-order.mjs')).nmiOrder;
assert.equal(sha(JSON.stringify(order)),'4a8e006f7551234f2b04900676999c30424457302b5fc711df3e2b1a03a184de');
assert.equal(merchant,'1376550');
const tmp=mkdtempSync('/tmp/gp-late-');
const rollback=process.argv.includes('--rollback');
const lostAck=process.argv.includes('--lost-ack');
const upgrade=process.argv.includes('--upgrade');
assert(!upgrade || lostAck,'Upgrade uses the pre-fix lost-ack fixture');
const recoverySQL=()=>read('recover-late-lookups.sql');
assert(!(lostAck && rollback),'Select one interruption mode');
const concurrent=rollback||lostAck||process.argv.includes('--concurrent');
let db;
async function attach(cluster){
  const client=await cluster.connect();
  client.exec=sql=>client.query(sql);
  db=client;
}
const rows=async(sql,args=[])=>(await db.query(sql,args)).rows;
const value=async(sql,args=[])=>Object.values((await rows(sql,args))[0])[0];
const id=n=>'7fd20a07-1839-40fb-a852-3a99dd2cbb'+n;
const counts={outbound:0,events:0,duplicates:0,rejected:0,lookups:0,completions:0,guards:0,comparisons:0};
globalThis.fetch=globalThis.WebSocket=()=>{counts.outbound++;throw Error('Offline only')};
const material=randomBytes(32).toString('hex');
const cases=[];
const controls=()=>value(`select jsonb_build_array(c.enabled,f.enabled,a.enabled,
    exists(select from public.giving_processor_routes where organization_id=$1 and payments_enabled))
  from private.nmi_giving_control c join private.nmi_giving_forms f using(organization_id)
  join private.payments_nmi_accounts a using(organization_id)
  where c.organization_id=$1 and f.id=$2 and a.gateway_id=$3`,[org,form,gateway]);

async function setup(){
  await db.exec(read('../backend-tests/fixtures/supabase-test-bootstrap.sql'));
  await db.exec(read('../../supabase/bootstrap/automatic-rls.sql'));
  for(const name of order)await db.exec(read('../../supabase/migrations/'+name));
  await db.exec(`
    insert into auth.users(id,email,email_confirmed_at) values(gen_random_uuid(),'gp-item2-audit@example.invalid',now());
    insert into public.organizations(id,slug,name,kind)
      values('4e248565-53a4-4d16-a63a-bbbb88369100','gp-giving-item2-acceptance','SYNTHETIC ancestry','church');
    insert into private.nmi_giving_forms(id,organization_id,slug,label)
      values('4e248565-53a4-4d16-a63a-bbbb88369102','4e248565-53a4-4d16-a63a-bbbb88369100','gp-giving-item2','SYNTHETIC ancestry');
  `);
  for(const file of ['stage-test','late-webhook','test-bindings','shared-test','test-currencies',
    'monthly','orders','refund-receipt'])await db.exec(read(file+'.sql'));
  if(lostAck && !upgrade)await db.exec(recoverySQL());
  // Seed a historical TEST account in the local database only. Ingress needs
  // a previously verified account. It does not need a payable route or keys.
  await rows('update private.payments_nmi_accounts set last_verified_at=now() where organization_id=$1 and gateway_id=$2',[org,gateway]);
  assert.deepEqual(await controls(),[false,false,false,false]);
}

async function seed(currency,processor,terminal){
  // All IDs are new. These are already adjusted records, never operations.
  const sid=randomUUID(),leg=randomUUID(),original=randomUUID(),adjustment=randomUUID();
  const ref='offline-'+original,refund=terminal==='refunded';
  const route=processor===8548094?id(21):id(24),fund=processor===8548094?id(41):id(44);
  const alias=processor===8548094?'ccprocessora':'ccprocessorb';
  const frozen={gateway_id:gateway,processor_route_id:route,fund_id:fund,
    processor_revision:2,environment:'sandbox',provider:'nmi',currency};
  await rows(`insert into public.giving_sessions(id,organization_id,currency,intended_minor,source,request_key)
    values($1,$2,$3,500,'nmi_sandbox',gen_random_uuid())`,[sid,org,currency]);
  await rows(`insert into private.nmi_giving_checkouts(organization_id,session_id,form_id,capability_hash,
    payload_digest,duplicate_digest,network_hash,receipt_email,donor_name)
    values($1,$2,$3,repeat('0',64),'synthetic',$2::uuid::text,repeat('1',64),'late@example.invalid','SYNTHETIC')`,[org,sid,form]);
  await rows(`insert into public.giving_transaction_legs(id,organization_id,session_id,amount_minor,
    route_snapshot,route_key,currency,status,provider_reference) values($1,$2,$3,500,$4,'offline',$5,$6,$7)`,
    [leg,org,sid,frozen,currency,terminal,ref]);
  await rows(`insert into public.giving_session_lines(organization_id,session_id,leg_id,fund_id,amount_minor,
    route_snapshot,tax_eligible,payment_purpose) values($1,$2,$3,$4,500,$5,false,'charitable_contribution')`,
    [org,sid,leg,fund,frozen]);
  await rows(`insert into private.payments_operations(id,organization_id,leg_id,gateway_id,operation,request_key,
    payload_digest,amount_minor,status) values($1,$2,$3,$4,$5,gen_random_uuid(),'offline',500,'completed')`,
    [original,org,leg,gateway,refund?'sale':'authorize']);
  await rows(`insert into private.nmi_giving_attempts(id,organization_id,session_id,provider_reference,state)
    values($1,$2,$3,$4,'completed')`,[original,org,sid,ref]);
  await rows(`insert into public.giving_refunds(id,organization_id,leg_id,amount_minor,kind,status,reason,request_key)
    values($1,$2,$3,500,$4,'recorded','Synthetic prior adjustment',gen_random_uuid())`,
    [adjustment,org,leg,refund?'refund':'void']);
  await rows(`insert into public.giving_refund_outcomes(refund_id,organization_id,gateway_id,provider_reference,payload_digest)
    values($1,$2,$3,$4,repeat('a',64))`,[adjustment,org,gateway,'prior-'+adjustment]);
  await rows('select private.giving_post_session($1,$2)',[org,sid]);
  await rows('select private.nmi_giving_receipt($1,$2)',[org,sid]);
  if(refund){
    await rows(`insert into public.giving_ledger(organization_id,fund_id,session_id,leg_id,original_id,
      kind,amount_minor,currency,gift_at,source,payment_method,route_snapshot,tax_eligible)
      select organization_id,fund_id,session_id,leg_id,id,'refund',-amount_minor,currency,now(),
      source,payment_method,route_snapshot,tax_eligible from public.giving_ledger where leg_id=$1 and kind='gift'`,[leg]);
    await rows('select private.gp_test_refund_receipt($1,$2)',[sid,adjustment]);
  }
  return {sid,leg,original,adjustment,ref,currency,processor,alias,terminal};
}

async function snapshot(){
  const result={};
  for(const table of ['public.giving_sessions','public.giving_session_lines','public.giving_transaction_legs',
    ...(lostAck?['private.payment_ops_observations']:[]),'public.giving_refunds','public.giving_refund_outcomes','public.giving_ledger','public.giving_receipts',
    'private.nmi_giving_receipt_outbox','private.nmi_giving_checkouts']){
    result[table]=await value('select coalesce(jsonb_agg(t order by to_jsonb(t)::text),\'[]\') from '+table+' t where organization_id=$1',[org]);
  }
  result.originals=await value(`select jsonb_agg(jsonb_build_array(to_jsonb(a),to_jsonb(p)) order by a.id)
    from private.nmi_giving_attempts a join private.payments_operations p using(id)
    where a.organization_id=$1 and p.operation in ('sale','authorize')`,[org]);
  return result;
}

// Use the assembled acceptance handler. Its injected transport understands
// only local RPC projections. An attempted claim stops before any provider
// work. A separate synthetic result exercises the SQL completion boundary.
async function service(action,payload){
  await db.exec('set role service_role');
  try{return await value('select public.nmi_giving_service($1,$2,$3)',[action,org,payload])}
  finally{await db.exec('reset role')}
}
const calls=[];
async function transport(url,{body,method},rpc=service,trace=calls){
  if(url!==pin.project+'/rest/v1/rpc/nmi_giving_service' || method!=='POST'){
    counts.outbound++;
    throw Error('Unexpected transport');
  }
  const {p_action:action,p_org:owner,p_payload:payload}=JSON.parse(body);
  assert.equal(owner,org);
  assert(['webhook_scope','webhook','claim'].includes(action));
  const entry={action,payload};
  trace.push(entry);
  // Lost replies never enter the synthetic completion path. A claim here
  // would mean the resolver exposed work to the executor. Trace assertions
  // below also check for calls the HTTP handler may have caught.
  if(action==='claim'){
    assert(!lostAck,'No executor work for locally resolved terminal events');
    return Response.json({claimed:false});
  }
  const result=await rpc(action,payload);
  entry.result=result;
  return Response.json(result);
}

async function build(){
  const pack=bundle('nmi-giving-webhook');
  for(const file of pack.files){
    const dest=join(tmp,file.name);
    mkdirSync(dirname(dest),{recursive:true});
    writeFileSync(dest,file.content,{flag:'wx'});
  }
  const {createGivingWebhook}=await import(pathToFileURL(join(tmp,'nmi-giving-webhook/gateway.mjs')));
  const config={project:pin.project,acceptance_pin:pin,serviceKey:'in-memory-rpc-stub',enabled:true};
  return (send=transport)=>createGivingWebhook(config,send,name=>
    name==='PAYMENTS_7FD20A07183940FBA8523A99DD2CBB1F_SANDBOX_WEBHOOK_V1'?material:'');
}

function packet(event,fault=''){
  const raw=JSON.stringify(event),nonce=randomUUID();
  const mac=createHmac('sha256',fault==='wrong material'?randomBytes(32):material)
    .update(nonce+'.'+raw).digest('hex');
  const headers={'content-type':'application/json'};
  if(fault!=='unsigned')headers['Webhook-Signature']=fault==='malformed'?'t=incomplete':
    't='+(fault==='nonce'?randomUUID():nonce)+',s='+mac;
  return ()=>new Request(pin.project+'/functions/v1/nmi-giving-webhook?organization='+org+'&gateway='+gateway,
    {method:'POST',headers,body:raw+(fault==='bytes'?' ':'')});
}

async function observe(f,lookup,status){
  // No external lookup, financial submission, enrollment or payment claim.
  // Supply the committed local lookup with the same fixture shape as the SQL
  // regression. The signed notification itself cannot establish settlement.
  const lease=randomUUID();
  const ids=await rows(`update private.nmi_giving_attempts a set state='dispatched',lease=$1
    from private.payments_operations p where a.id=$2 and a.organization_id=$3 and a.session_id=$4
    and a.state='prepared' and p.id=a.id and p.operation='transaction' and p.leg_id=$5
    and a.parent_attempt_id=$6 returning a.id`,[lease,lookup,org,f.sid,f.leg,f.original]);
  assert.deepEqual(ids,[{id:lookup}]);
  const result=await service('complete',{session_id:f.sid,id:lookup,lease,status,authoritative:true,
    provider_reference:f.ref,amount_minor:500,currency:f.currency,processor_id:f.alias});
  assert.equal(result.operation_status,status);
  const check=await value(`select count(*)::int from private.nmi_giving_results
    where attempt_id=$1 and authoritative and status=$2 and provider_reference=$3
    and amount_minor=500 and currency=$4 and processor_id=$5`,[lookup,status,f.ref,f.currency,f.alias]);
  assert.equal(check,1);
  if(['settled','captured'].includes(status)){
    assert.equal(await value(`select count(*)::int from public.giving_audit
      where subject_id=$1 and action='nmi.operation.late_ignored'`,[lookup]),1);
    counts.guards++;
  }
  counts.completions++;
}

function baseline(items,data){
  for(const f of items){
    const leg=data['public.giving_transaction_legs'].find(l=>l.id===f.leg);
    assert.equal(leg.status,f.terminal);
    const postings=data['public.giving_ledger'].filter(g=>g.leg_id===f.leg);
    const receipts=data['public.giving_receipts'].filter(r=>r.session_id===f.sid).sort((a,b)=>a.version-b.version);
    const prior=data['public.giving_refunds'].find(r=>r.id===f.adjustment);
    assert.equal(prior.status,'recorded');
    assert.equal(prior.kind,f.terminal==='refunded'?'refund':'void');
    if(f.terminal==='refunded'){
      assert.equal(postings.length,2);
      const gift=postings.find(g=>g.kind==='gift'),refund=postings.find(g=>g.kind==='refund');
      assert.equal(gift.amount_minor,500);
      assert.equal(refund.amount_minor,-500);
      assert.equal(refund.original_id,gift.id);
      assert(postings.every(g=>g.currency===f.currency));
      assert.deepEqual(receipts.map(r=>[r.version,r.snapshot.currency,r.snapshot.session_status,r.snapshot.total_minor]),
        [[1,f.currency,'completed','500'],[2,f.currency,'refunded','0']]);
      for(const r of receipts){
        const matches=data['private.nmi_giving_receipt_outbox'].filter(o=>o.receipt_id===r.id);
        assert.equal(matches.length,1);
        assert.equal(matches[0].state,'held');
        assert.deepEqual(matches[0].snapshot,r.snapshot);
      }
    }else{
      assert.equal(postings.length,0);
      assert.equal(receipts.length,0);
    }
  }
}

const state=()=>value(`select jsonb_build_array(
  (select count(*) from private.nmi_giving_events where organization_id=$1),
  (select count(*) from private.payments_operations where organization_id=$1 and operation='transaction'),
  (select count(*) from private.nmi_giving_results where organization_id=$1),
  (select count(*) from public.giving_audit where organization_id=$1),
  (select count(*) from private.nmi_giving_attempts where organization_id=$1))`,[org]);

// Both handlers verify their own signature and complete webhook_scope first.
// Pause the first writer inside the storage transaction until PostgreSQL confirms
// that the second connection is waiting on that transaction. An observer
// reads the committed history through a third connection while they overlap.
async function racePair(cluster,factory,initial){
  const writers=await Promise.all([cluster.connect(),cluster.connect()]);
  assert.equal(new Set([db,...writers].map(c=>c.processID)).size,3);
  const stats={waits:0,exact:0,fresh:0,uncommittedHidden:0,oneLookup:0,duplicates:0,postRestart:0};
  const replay=[];
  const survivors=[],committed=[];
  if(lostAck)Object.assign(stats,{lostAck:0,firstOnly:0,firstAfterRestart:0,
    recoveredByWaiter:0,recoveredOnUpgrade:0,secondRestart:0,drainedAgain:0,
    conflictsRefused:0,unsafeRefused:0,currencies:{USD:0,CAD:0}});
  if(rollback)Object.assign(stats,{rolledBack:0,afterRollbackClean:0,survivorOnly:0,survivorAfterRestart:0});
  async function history(){
    const result={};
    for(const table of ['private.nmi_giving_events','private.nmi_giving_attempts','private.payments_operations',
      'private.nmi_giving_results','public.giving_audit']){
      result[table]=await value("select jsonb_agg(t order by to_jsonb(t)::text) from "+table+" t where organization_id=$1",[org]);
    }
    return result;
  }

  // PostgreSQL's xmin identifies the transaction that actually wrote the row.
  // Completion later updates the operation and attempt, but the event is immutable.
  async function assertSurvivor(proof,afterCompletion){
    const {id,digest,first,second}=proof;
    assert.deepEqual(await rows(`select pg_xact_status($1::xid8) as lost,pg_xact_status($2::xid8) as won,
      (select count(*)::int from private.nmi_giving_attempts where id=$3) as attempts,
      (select count(*)::int from private.payments_operations where id=$3) as operations,
      (select count(*)::int from private.nmi_giving_results where attempt_id=$3) as results`,
      [first.xid,second.xid,first.lookup]),[{lost:'aborted',won:'committed',attempts:0,operations:0,results:0}]);
    const matches=await rows(`select e.xmin::text as creator,p.xmin::text as operation_creator,
        a.xmin::text as attempt_creator,a.id as lookup
      from private.nmi_giving_events e join private.payments_operations p
        on p.organization_id=e.organization_id and p.gateway_id=e.gateway_id and p.payload_digest=e.digest
      join private.nmi_giving_attempts a on a.id=p.id and a.organization_id=e.organization_id
      where e.gateway_id=$1 and e.event_id=$2 and e.digest=$3 and p.operation='transaction'`,
      [gateway,id,digest]);
    assert.equal(matches.length,1);
    const winner=matches[0],xid=String(BigInt.asUintN(32,BigInt(second.xid)));
    assert.equal(winner.creator,xid);
    assert.equal(winner.lookup,second.lookup);
    if(!afterCompletion){
      assert.equal(winner.operation_creator,xid);
      assert.equal(winner.attempt_creator,xid);
    }
  }
  // While the second transaction is paused the original writer owns all
  // three records. After resolution only the operation and attempt may change.
  async function onlyFirst(proof,waiting,resolved=false){
    const {id,digest,writer,waiter}=proof;
    const xid=String(BigInt.asUintN(32,BigInt(writer.xid)));
    const matches=await rows(`select pg_xact_status($4::xid8) as first,pg_xact_status($5::xid8) as second,
        e.xmin::text as event_writer,p.xmin::text as operation_writer,a.xmin::text as attempt_writer,
        a.id as lookup,a.state,a.session_id,a.lease is null as unleased,p.status,
        (select count(*)::int from private.nmi_giving_results where attempt_id=a.id) as results,
        (select count(*)::int from public.giving_audit where subject_id=a.id) as audits
      from private.nmi_giving_events e join private.payments_operations p
        on p.organization_id=e.organization_id and p.gateway_id=e.gateway_id and p.payload_digest=e.digest
      join private.nmi_giving_attempts a on a.id=p.id and a.organization_id=e.organization_id
      where e.gateway_id=$1 and e.event_id=$2 and e.digest=$3 and p.operation='transaction'
        and e.provider_reference=a.provider_reference`,[gateway,id,digest,writer.xid,waiter.xid]);
    assert.equal(matches.length,1);
    const owner=resolved ? proof.resolver : xid;
    assert(owner);
    assert.deepEqual(matches,[{first:'committed',second:waiting?'in progress':'committed',
      event_writer:xid,operation_writer:owner,attempt_writer:owner,lookup:writer.lookup,
      state:resolved?'completed':'prepared',session_id:writer.session,unleased:true,
      status:resolved?'completed':'held',audits:resolved?1:0,results:0}]);
    if(resolved){
      assert.notEqual(xid,owner);
      const resolution=await rows(`select u.xmin::text as resolver,u.action,u.safe_detail,l.status,l.currency
        from public.giving_audit u join private.payments_operations p on p.id=u.subject_id
        join public.giving_transaction_legs l on l.id=p.leg_id and l.organization_id=u.organization_id
        where u.organization_id=$1 and u.subject_id=$2`,[org,writer.lookup]);
      assert.deepEqual(resolution,[{resolver:owner,action:'nmi.operation.late_resolved',
        safe_detail:{operation:'transaction',authoritative:false,retained:proof.terminal,
          reason:'terminal_adjustment',sandbox:true},status:proof.terminal,currency:proof.currency}]);
    }
  }
  async function configure(client){
    await client.query("set role service_role;set lock_timeout='8s';set statement_timeout='12s'");
    assert.equal((await client.query("select current_user='service_role' and inet_server_addr() is null as ok")).rows[0].ok,true);
  }
  for(const client of writers)await configure(client);
  async function pair(make,event,fresh,terminal){
    const before=await state();
    const [a,b]=stats.waits%4<2?writers:[writers[1],writers[0]];
    const staged=Promise.withResolvers(),unblock=Promise.withResolvers(),finish=Promise.withResolvers();
    const traces=[[],[]],pending=[];
    const ready=Promise.withResolvers(),commit=Promise.withResolvers();
    const previous=rollback?await history():null;
    let proof,afterFirst,ackLost=false;
    function runner(client,i,request){
      const rpc=async(action,payload)=>{
        const invoke=async()=>(await client.query('select public.nmi_giving_service($1,$2,$3) as r',
          [action,org,payload])).rows[0].r;
        if(action==='webhook_scope')return invoke();
        assert.equal(action,'webhook');
        assert.equal(payload.event_id,event.event_id);
        if(i===1){
          // Park the duplicate after scope lookup but before storage.
          staged.resolve();
          await unblock.promise;
          if(!rollback&&!lostAck)return invoke();
        }
        await client.query('begin');
        try{
          const result=await invoke();
          if(lostAck&&i===1)assert.deepEqual(result,{duplicate:true});
          else assert(result.lookup_id && !result.financial_posting);
          if(rollback||lostAck){
            const {rows:[{xid}]}=await client.query('select pg_current_xact_id()::text as xid');
            pending[i]={xid,lookup:result.lookup_id,session:result.session_id};
          }
          if(i===0){
            unblock.resolve();
            await finish.promise;
            // Exercise the actual error path, including ROLLBACK, before any claim.
            if(rollback)throw Error('Synthetic first-writer interruption');
            if(lostAck){
              assert.equal(await interrupt(client,db,pending[0].xid,true),0);
              ackLost=true;
              throw Error('Lost local COMMIT acknowledgment');
            }
          }else{
            ready.resolve();
            await commit.promise;
          }
          await client.query('commit');
          return result;
        }catch(e){
          if(!client.connection.stream.destroyed)await client.query('rollback');
          throw e;
        }
      };
      return factory((url,options)=>transport(url,options,rpc,traces[i]))(request());
    }
    const early=async task=>{await task;throw Error('Handler finished before the expected database wait')};
    const duplicate=runner(b,1,fresh?packet(event):make);
    let original;
    try{
      await Promise.race([staged.promise,early(duplicate)]);
      original=runner(a,0,make);
      await Promise.race([unblock.promise,early(original)]);
      const deadline=Date.now()+5000;
      while(!await value('select $1::integer=any(pg_blocking_pids($2::integer))',[a.processID,b.processID])){
        assert(Date.now()<deadline,'No database wait observed');
        await new Promise(res=>setTimeout(res,5));
      }
      stats.waits++;
      stats[fresh?'fresh':'exact']++;
      assert.deepEqual(await state(),before);
      assert.deepEqual(await snapshot(),initial);
      stats.uncommittedHidden++;
      if(rollback||lostAck){
        finish.resolve();
        await Promise.race([ready.promise,early(duplicate)]);
        const lost=await original;
        assert.equal(lost.status,409);
        assert.deepEqual(await lost.json(),{accepted:false,retry_automatically:false});
        assert.deepEqual(traces[0].map(c=>c.action),['webhook_scope','webhook']);
        assert.notEqual(pending[0].xid,pending[1].xid);
        if(lostAck){
          assert(ackLost && a.connection.stream.destroyed);
          assert.equal(pending[1].lookup,undefined);
          proof={id:event.event_id,currency:event.event_body.currency,terminal,digest:sha(JSON.stringify(event)),writer:pending[0],waiter:pending[1]};
          await onlyFirst(proof,true);
          afterFirst=await history();
          stats.lostAck++;
        }else{
          assert.notEqual(pending[0].lookup,pending[1].lookup);
          assert.deepEqual(await rows(`select pg_xact_status($1::xid8) as first,
            pg_xact_status($2::xid8) as second`,pending.map(r=>r.xid)),
            [{first:'aborted',second:'in progress'}]);
          stats.rolledBack++;
          assert.deepEqual(await history(),previous);
          stats.afterRollbackClean++;
        }
        assert.deepEqual(await snapshot(),initial);
      }
    }finally{
      unblock.resolve();
      finish.resolve();
      commit.resolve();
      await Promise.allSettled([original,duplicate]);
    }
    const [first,second]=await Promise.all([original,duplicate]);
    const res=rollback?second:first,trace=traces[rollback?1:0];
    assert.equal(res.status,lostAck?409:200);
    assert.deepEqual(traces[0][1].payload,traces[1][1].payload);
    if(rollback){
      const proof={id:event.event_id,digest:sha(JSON.stringify(event)),first:pending[0],second:pending[1]};
      await assertSurvivor(proof,false);
      survivors.push(proof);
      stats.survivorOnly++;
    }else{
      assert.equal(second.status,200);
      assert.deepEqual(await second.json(),{accepted:true,duplicate:true});
      assert.deepEqual(traces[1].map(c=>c.action),['webhook_scope','webhook']);
      assert.deepEqual(traces[1][1].result,{duplicate:true});
      if(lostAck){
        if(upgrade){
          await onlyFirst(proof,false);
          assert.deepEqual(await history(),afterFirst);
        }else{
          proof.resolver=String(BigInt.asUintN(32,BigInt(proof.waiter.xid)));
          await onlyFirst(proof,false,true);
          stats.recoveredByWaiter++;
        }
        stats.firstOnly++;
        stats.currencies[proof.currency]++;
        assert.deepEqual(await snapshot(),initial);
        committed.push(proof);
        const replacement=await cluster.connect();
        await configure(replacement);
        writers[writers.indexOf(a)]=replacement;
      }
      stats.duplicates++;
    }
    const after=await state();
    for(const idx of [0,1,4])assert.equal(after[idx],before[idx]+1);
    assert.equal(after[2],before[2]);
    if(lostAck)assert.equal(after[3],before[3]+(upgrade?0:1));
    const row=await rows(`select e.digest, a.id as lookup from private.nmi_giving_events e
      join private.nmi_giving_attempts a on a.organization_id=e.organization_id
      join private.payments_operations p on p.id=a.id and p.gateway_id=e.gateway_id
      where e.gateway_id=$1 and e.event_id=$2 and p.payload_digest=e.digest and p.operation='transaction'
        and e.provider_reference=a.provider_reference`,[gateway,event.event_id]);
    assert.deepEqual(row,[{digest:sha(JSON.stringify(event)),lookup:lostAck?proof.writer.lookup:trace[1].result.lookup_id}]);
    stats.oneLookup++;
    replay.push(make);
    return {res,trace,ownerSession:proof?.writer.session};
  }
  const drain=()=>value('select private.gp_test_drain_late_lookups()');
  async function assertResolved(){
    const pending=await rows(`select l.currency, count(*)::int as total,
      count(distinct a.id)::int as unique_ids,
      count(*) filter(where a.state='completed' and p.status='completed' and a.lease is null)::int as resolved,
      count(*) filter(where a.state='prepared')::int as pending
      from private.nmi_giving_attempts a join private.payments_operations p using(id,organization_id)
      join public.giving_transaction_legs l on l.id=p.leg_id and l.organization_id=p.organization_id
      where p.operation='transaction' and p.organization_id=$1 group by l.currency order by l.currency`,[org]);
    assert.deepEqual(pending,['CAD','USD'].map(currency=>({currency,total:24,unique_ids:24,resolved:24,pending:0})));
    for(const proof of committed)await onlyFirst(proof,false,true);
    assert.equal(await value('select count(*)::int from private.payment_ops_observations where organization_id=$1',[org]),0);
    assert.deepEqual(await snapshot(),initial);
  }
  async function guardBacklog(){
    // Change one field per lookup in an isolated transaction. The automatic
    // install drain must resolve ONLY the other rows, even on the same leg.
    const refused=[];
    await db.exec('begin');
    try{
      for(const currency of ['USD','CAD']){
        const group=committed.filter(x=>x.currency===currency);
        const faults=[
          "update private.nmi_giving_attempts set state='claimed',lease=gen_random_uuid() where id=$1",
          "update private.nmi_giving_attempts set state='dispatched',lease=gen_random_uuid() where id=$1",
          "update private.nmi_giving_attempts set parent_attempt_id=null where id=$1",
          "update private.nmi_giving_attempts set provider_reference='different' where id=$1",
          "update private.payments_operations set amount_minor=amount_minor+1 where id=$1",
          "update private.payments_operations set status='review' where id=$1",
          `insert into private.nmi_giving_results(organization_id,attempt_id,status,authoritative)
            select organization_id,id,'review',false from private.nmi_giving_attempts where id=$1`,
          `insert into private.payments_operations(organization_id,leg_id,gateway_id,operation,request_key,payload_digest,amount_minor)
            select organization_id,leg_id,gateway_id,operation,gen_random_uuid(),payload_digest,amount_minor
            from private.payments_operations where id=$1`
        ];
        for(const [i,sql] of faults.entries()){
          const lookup=group[i].writer.lookup;
          assert.equal((await db.query(sql,[lookup])).rowCount,1);
          refused.push(lookup);
        }
      }
      const heldRows=()=>rows(`select to_jsonb(a) as attempt,to_jsonb(p) as operation,
          (select count(*)::int from public.giving_audit where subject_id=a.id) as audits
        from private.nmi_giving_attempts a join private.payments_operations p using(id)
        where a.id=any($1::uuid[]) order by a.id`,[refused]);
      const protectedRows=await heldRows();
      assert.equal(protectedRows.length,16);
      await db.exec(recoverySQL());
      assert.equal(await value("select count(*)::int from public.giving_audit where action='nmi.operation.late_resolved'"),32);
      assert.equal(await drain(),0);
      assert.deepEqual(await heldRows(),protectedRows);
      assert.deepEqual(await snapshot(),initial);
    }finally{await db.exec('rollback')}
    return refused.length;
  }
  async function upgradeBacklog(){
    assert.equal(committed.length,48);
    for(const proof of committed)await onlyFirst(proof,false);
    const unchanged=await history();
    stats.unsafeRefused=await guardBacklog();
    assert.deepEqual(await history(),unchanged);
    // A rollback before the installation commits must retain every old row.
    await db.exec('begin');
    await db.exec(recoverySQL());
    assert.equal(await drain(),0);
    assert.equal(await value("select count(*)::int from public.giving_audit where action='nmi.operation.late_resolved'"),48);
    await db.exec('rollback');
    assert.deepEqual(await history(),unchanged);
    assert.deepEqual(await snapshot(),initial);
    assert.equal(await value("select to_regprocedure('private.gp_test_drain_late_lookups()')"),null);
    await db.exec('begin');
    const resolver=await value('select pg_current_xact_id()::xid::text');
    await db.exec(recoverySQL());
    await db.exec('commit');
    for(const proof of committed)proof.resolver=resolver;
    await assertResolved();
    stats.recoveredOnUpgrade=48;
  }
  async function restart(handle){
    let saved=await history();
    await cluster.restart();
    await attach(cluster);
    assert.deepEqual(await history(),saved);
    assert.deepEqual(await snapshot(),initial);
    if(lostAck){
      if(upgrade)await upgradeBacklog();
      await assertResolved();
      saved=await history();
      stats.drainedAgain=await drain();
      assert.equal(stats.drainedAgain,0);
      assert.deepEqual(await history(),saved);
    }
    for(let pass=0;pass<(lostAck?2:1);pass++){
      if(pass){
        await cluster.restart();
        await attach(cluster);
        assert.deepEqual(await history(),saved);
        assert.equal(await drain(),0);
      }
      for(const make of replay){
        const n=calls.length;
        const duplicate=await handle(make());
        assert.equal(duplicate.status,200);
        assert.deepEqual(await duplicate.json(),{accepted:true,duplicate:true});
        assert.deepEqual(calls.slice(n).map(c=>c.action),['webhook_scope','webhook']);
        if(pass)stats.secondRestart++;
        else stats.postRestart++;
      }
      assert.deepEqual(await history(),saved);
      assert.deepEqual(await snapshot(),initial);
      if(lostAck)await assertResolved();
    }
    for(const proof of survivors){
      await assertSurvivor(proof,true);
      stats.survivorAfterRestart++;
    }
    for(const proof of committed){
      await onlyFirst(proof,false,true);
      stats.firstAfterRestart++;
    }
    assert.deepEqual(stats,{waits:48,exact:24,fresh:24,uncommittedHidden:48,oneLookup:48,
      duplicates:rollback?0:48,postRestart:48,...(rollback?{
        rolledBack:48,afterRollbackClean:48,survivorOnly:48,survivorAfterRestart:48
      }:lostAck?{lostAck:48,firstOnly:48,firstAfterRestart:48,recoveredByWaiter:upgrade?0:48,
        recoveredOnUpgrade:upgrade?48:0,secondRestart:48,drainedAgain:0,conflictsRefused:48,unsafeRefused:upgrade?16:0,currencies:{USD:24,CAD:24}}:{})});
  }
  return {pair,restart,stats};
}

async function run(cluster){
  await setup();
  const factory=await build(),handle=factory();
  const items=[];
  for(const currency of ['USD','CAD'])for(const processor of [8548094,8548095])
    for(const status of ['refunded','voided'])items.push(await seed(currency,processor,status));
  const initial=await snapshot();
  baseline(items,initial);
  const races=cluster?await racePair(cluster,factory,initial):null;
  const same=async()=>{
    assert.deepEqual(await snapshot(),initial);
    counts.comparisons++;
  };
  for(const f of items)for(const kind of ['sale','refund','void']){
    const event={event_id:randomUUID(),event_type:'transaction.'+kind+'.success',event_body:{
      merchant:{id:merchant},features:{is_test_mode:true},processor_id:f.processor,transaction_id:f.ref,
      currency:f.currency,amount:'5.00'
    }};
    const before=await state(),n=calls.length;
    for(const bad of ['unsigned','wrong material','bytes','nonce','malformed']){
      const response=await handle(packet(event,bad)());
      assert.equal(response.status,409);
      assert.deepEqual(await response.json(),{accepted:false,retry_automatically:false});
      counts.rejected++;
    }
    assert.equal(calls.length,n);
    assert.deepEqual(await state(),before);
    await same();
    for(const alias of [false,true]){
      const notice=alias?{...event,event_id:randomUUID()}:event;
      const make=packet(notice),prior=calls.length;
      const {res,trace,ownerSession}=races?await races.pair(make,notice,alias,f.terminal):
        {res:await handle(make()),trace:calls.slice(prior)};
      assert.equal(trace[1].payload.digest,sha(JSON.stringify(notice)));
      counts.events++;
      counts.lookups++;
      await same();
      if(lostAck){
        // The first handler never saw an ID and neither handler called out.
        // Recovery must use only the original durable database records.
        assert.equal(ownerSession,f.sid);
        assert.equal(trace[1].result,undefined);
        // A correctly signed but changed body cannot be the recovery signal.
        const conflict={...notice,event_body:{...notice.event_body,amount:'5.01'}};
        const stateBefore=await state(), n=calls.length;
        const response=await handle(packet(conflict)());
        assert.equal(response.status,409);
        assert.deepEqual(await response.json(),{accepted:false,retry_automatically:false});
        assert.deepEqual(calls.slice(n).map(c=>c.action),['webhook_scope','webhook']);
        assert.deepEqual(await state(),stateBefore);
        races.stats.conflictsRefused++;
      }else{
        assert.equal(res.status,200);
        assert.deepEqual(await res.json(),{accepted:true,duplicate:false});
        assert.deepEqual(trace.map(c=>c.action),['webhook_scope','webhook','claim']);
        const {lookup_id:lookup,session_id,financial_posting}=trace[1].result;
        assert.equal(session_id,f.sid);
        assert.equal(financial_posting,false);
        assert.equal(trace[2].payload.id,lookup);
        const result=kind==='sale'?(alias?'settled':'captured'):(kind==='refund'?'refunded':'voided');
        await observe(f,lookup,result);
        await same();
      }
      const stored=await state();
      for(const duplicate of [make,packet(notice)]){
        const start=calls.length;
        const response=await handle(duplicate());
        assert.equal(response.status,200);
        assert.deepEqual(await response.json(),{accepted:true,duplicate:true});
        assert.deepEqual(calls.slice(start).map(c=>c.action),['webhook_scope','webhook']);
        assert.deepEqual(await state(),stored);
        await same();
        counts.duplicates++;
      }
    }
    cases.push({currency:f.currency,processor:f.processor,initial:f.terminal,kind,retained:f.terminal,
      postings:f.terminal==='refunded'?2:0,receipts:f.terminal==='refunded'?2:0});
  }
  if(races)await races.restart(handle);
  assert.equal(counts.outbound,0);
  assert.deepEqual(await controls(),[false,false,false,false]);
  // The legacy control deliberately supplies 32 synthetic adjustment
  // observations. Neither recovery path may create even one.
  const observations=await value("select count(*)::int from private.payment_ops_observations where organization_id=$1",[org]);
  assert.equal(observations,lostAck?0:32);
  const [events,lookups,results]=await state();
  assert.deepEqual([events,lookups,results],[48,48,lostAck?0:48]);
  assert.deepEqual(counts,{outbound:0,events:48,duplicates:96,rejected:120,lookups:48,
    completions:lostAck?0:48,guards:lostAck?0:16,comparisons:lostAck?168:216});
  console.log(JSON.stringify({mode:'offline',merchant,cases,counts,races:races?.stats,held:true,historyUnchanged:true,
    ...(lostAck?{localResolution:{mode:upgrade?'upgrade':'duplicate',audits:await value(
      "select count(*)::int from public.giving_audit where action='nmi.operation.late_resolved'"),
      pending:await value("select count(*)::int from private.nmi_giving_attempts where state='prepared'"),
      providerResults:results,observations,extraFinancialEffects:0}}:{}),
    originalReceipts:4,corrections:4,voidReceipts:0,voidPostings:0},null,2));
}

try{
  if(concurrent)await withCluster(async cluster=>{await attach(cluster);await run(cluster)});
  else{db=new PGlite();await run()}
}
catch(e){
  console.error(e.message,e.where?.slice(0,240),e.stack?.split('\n').filter(s=>s.includes('late-signed.test.mjs')).slice(0,3));
  process.exitCode=1;
}finally{
  if(!concurrent)await db?.close();
  rmSync(tmp,{recursive:true,force:true});
}
