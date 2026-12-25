// TEST 1376550 only. PGlite owns the entire disposable fixture. Exercise
// the real signed handler and SQL with no checkout, gateway or mail transport.
import assert from 'node:assert/strict';
import {createHash,createHmac,randomBytes,randomUUID} from 'node:crypto';
import {mkdirSync,mkdtempSync,readFileSync,rmSync,writeFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {dirname,join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {bundle} from './edge-package.mjs';
import {organization as org,form,gateway,merchant,pin} from './edge/runtime.mjs';

const read=file=>readFileSync(new URL(file,import.meta.url),'utf8');
const sha=data=>createHash('sha256').update(data).digest('hex');
const {PGlite}=createRequire(new URL('../backend-tests/package.json',import.meta.url))('@electric-sql/pglite');
// The extracted offline evidence kit can supply the exact validated order
// without a repository or Git history. Never accept a different inventory.
const order=process.argv[2]==='--frozen-order'?JSON.parse(read('./nmi-order.json')):
  (await import('../backend-tests/migration-order.mjs')).nmiOrder;
assert.equal(sha(JSON.stringify(order)),'4a8e006f7551234f2b04900676999c30424457302b5fc711df3e2b1a03a184de');
assert.equal(merchant,'1376550');
const tmp=mkdtempSync('/tmp/gp-late-');
const db=new PGlite();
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
    'public.giving_refunds','public.giving_refund_outcomes','public.giving_ledger','public.giving_receipts',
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
async function transport(url,{body,method}){
  if(url!==pin.project+'/rest/v1/rpc/nmi_giving_service' || method!=='POST'){
    counts.outbound++;
    throw Error('Unexpected transport');
  }
  const {p_action:action,p_org:owner,p_payload:payload}=JSON.parse(body);
  assert.equal(owner,org);
  assert(['webhook_scope','webhook','claim'].includes(action));
  const entry={action,payload};
  calls.push(entry);
  if(action==='claim')return Response.json({claimed:false});
  const result=await service(action,payload);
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
  return createGivingWebhook(config,transport,name=>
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

async function run(){
  await setup();
  const handle=await build();
  const items=[];
  for(const currency of ['USD','CAD'])for(const processor of [8548094,8548095])
    for(const status of ['refunded','voided'])items.push(await seed(currency,processor,status));
  const initial=await snapshot();
  baseline(items,initial);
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
      const res=await handle(make());
      assert.equal(res.status,200);
      assert.deepEqual(await res.json(),{accepted:true,duplicate:false});
      const trace=calls.slice(prior);
      assert.deepEqual(trace.map(c=>c.action),['webhook_scope','webhook','claim']);
      const {lookup_id:lookup,session_id,financial_posting}=trace[1].result;
      assert.equal(session_id,f.sid);
      assert.equal(financial_posting,false);
      assert.equal(trace[1].payload.digest,sha(JSON.stringify(notice)));
      assert.equal(trace[2].payload.id,lookup);
      counts.events++;
      counts.lookups++;
      await same();
      const result=kind==='sale'?(alias?'settled':'captured'):(kind==='refund'?'refunded':'voided');
      await observe(f,lookup,result);
      await same();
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
  assert.equal(counts.outbound,0);
  assert.deepEqual(await controls(),[false,false,false,false]);
  const [events,lookups,results]=await state();
  assert.deepEqual([events,lookups,results],[48,48,48]);
  assert.deepEqual(counts,{outbound:0,events:48,duplicates:96,rejected:120,lookups:48,completions:48,guards:16,comparisons:216});
  console.log(JSON.stringify({mode:'offline',merchant,cases,counts,held:true,historyUnchanged:true,
    originalReceipts:4,corrections:4,voidReceipts:0,voidPostings:0},null,2));
}

try{await run()}
catch(e){
  console.error(e.message,e.where?.slice(0,240),e.stack?.split('\n').filter(s=>s.includes('late-signed.test.mjs')).slice(0,3));
  process.exitCode=1;
}finally{
  await db.close();
  rmSync(tmp,{recursive:true,force:true});
}
