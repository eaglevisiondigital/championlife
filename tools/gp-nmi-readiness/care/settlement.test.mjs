// Disposable PostgreSQL only. A database containing the actual migration order
// validates column names and fail-closed behavior. A second DB supplies read-only
// synthetic projections. No payment RPC, provider, mail, or timers are used.
import assert from 'node:assert/strict';
import test from 'node:test';
import {randomUUID} from 'node:crypto';
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import {nmiOrder} from '../../backend-tests/migration-order.mjs';
import target from '../target.json' with {type:'json'};
import {worker,acceptanceService} from './worker.mjs';
import {createCare} from './service.mjs';
import {observedSettlement,pending} from './settlement.mjs';

const {PGlite}=createRequire(new URL('../../backend-tests/package.json',import.meta.url))('@electric-sql/pglite');
const read=file=>readFileSync(new URL(file,import.meta.url),'utf8');
const scope={project:target.projectRef,merchant:target.merchant};
const clock=()=>new Date('2028-04-04T20:00:00Z');
const project=target.projectRef;
let transportCalls=0;
const forbidden=()=>{transportCalls++;throw Error('No transport');};
const service=db=>createCare({db,clock,...scope,authenticate:forbidden,permit:forbidden,
  rail:{settlement:forbidden,charge:forbidden,replace:forbidden}});
const fresh=db=>worker(service(db),db,null,scope);
const select=async(db,sql,args=[])=> (await db.query(sql,args)).rows;
const count=async(db,table)=> (await select(db,'select count(*)::int as n from gp_care_1376550.'+table))[0].n;

async function schedule(db,currency,state,route){
  const op=randomUUID(),id=randomUUID(),person=randomUUID();
  const online=route==='Online',fund=target.funds.find(f=>f.code===(online?'1211':'21132'));
  const g={id,merchant:'1376550',currency,cents:750,brand:online?'Champion Life':'SowGo Outreach',
    fundId:fund.id,code:fund.code,fund:fund.label,processor:route,processorId:online?'8548094':'8548095',
    version:8,methodVersion:1,frequency:'monthly',anchor:'2028-01-31',cycle:1,nextDue:'2028-02-29',
    expiry:'2031-06',last4:'1234',status:state==='claimed'?'lapsed':'review',reason:'verification_required',
    lastAttempt:'2028-03-15',busy:op,followUp:true,firstFailure:'2028-02-29'};
  await db.query('insert into gp_care_1376550.schedule(id,person,data) values($1,$2,$3)',[id,person,JSON.stringify(g)]);
  await db.query(`insert into gp_care_1376550.operation(id,gift,cycle,slot,state,at_time)
    values($1,$2,1,'manual-2028-03-15',$3,'2028-03-15')`,[op,id,state]);
  await db.query("insert into gp_care_1376550.task(gift,cycle,opened) values($1,1,'2028-03-07')",[id]);
  return {op,id,person,g};
}

test('real repository schema resolves the passive query, with no linked evidence held',async t=>{
  const db=new PGlite();
  t.after(()=>db.close());
  for(const file of ['../../backend-tests/fixtures/supabase-test-bootstrap.sql',
    '../../../supabase/bootstrap/automatic-rls.sql',...nmiOrder.map(name=>'../../../supabase/migrations/'+name),'care.sql'])
    await db.exec(read(file));
  const {op}=await schedule(db,'USD','review','Online');
  assert.deepEqual(await db.transaction(tx=>observedSettlement(tx,op)),{state:'review'});
  assert.throws(()=>acceptanceService({db,auth:{},...scope,delivery:{send:forbidden}}));
  const app=acceptanceService({db,auth:{},...scope,boundary:{query:forbidden,postings:forbidden}});
  assert.equal(await app.onSettlement(op),'review');
  assert.deepEqual(await app.worker.recover(),{paid:0,review:1,ignored:0,held:0});
  assert.equal(await count(db,'notice'),0);
  assert.equal(transportCalls,0);
});

const projections=`
create schema private;
create table signal (
  op uuid primary key, gift uuid, person uuid, fund uuid, currency text, route jsonb,
  tx text, leg uuid default gen_random_uuid(), line uuid default gen_random_uuid(), session uuid default gen_random_uuid(),
  merchant text default '1376550', signed boolean default false, recorded boolean default false,
  posted int default 0, processor text, posting uuid default gen_random_uuid()
);
create view evidence as select *, '${target.organization}'::uuid organization_id,
  '${target.gateway}'::uuid gateway_id from signal;
create view private.nmi_giving_attempts as select op id,organization_id,session session_id,tx provider_reference,
 gift instruction_id,'service'::text authority_kind,null::uuid parent_attempt_id,'completed'::text state from evidence;
create view private.payments_operations as select op id,organization_id,gateway_id,'sale'::text operation,
  'completed'::text status,null::uuid refund_id,750::bigint amount_minor,leg leg_id from evidence;
create view private.payments_nmi_accounts as select distinct organization_id,gateway_id,'sandbox'::text environment,
  merchant merchant_reference,now() last_verified_at from evidence;
create view public.giving_sessions as select session id,organization_id,person person_id,'nmi_sandbox'::text source,currency from evidence;
create view public.giving_transaction_legs as select leg id,session session_id,organization_id,
 'settled'::text status,currency,750::bigint amount_minor,tx provider_reference,route route_snapshot from evidence;
create view private.nmi_giving_checkouts as select session session_id,organization_id,
 '${target.form}'::uuid form_id,'monthly'::text frequency from evidence;
create view public.giving_ledger as select posting id,organization_id,session session_id,
 leg leg_id,person person_id,'nmi_sandbox'::text source,'gift'::text kind,null::uuid original_id,fund fund_id,
 currency,750::bigint amount_minor,route route_snapshot,line line_id from evidence,generate_series(1,posted);
create view public.giving_session_lines as select line id,leg leg_id,organization_id,session session_id,
 fund fund_id,750::bigint amount_minor,route route_snapshot from evidence;
create view private.nmi_giving_events as select gateway_id,organization_id,'transaction'::text kind,
 tx provider_reference,repeat('a',64) digest from evidence,generate_series(1,2) where signed;
create view private.nmi_giving_results as select op attempt_id,organization_id,'settled'::text status,
 recorded authoritative,tx provider_reference,processor processor_id,currency,750::bigint amount_minor from evidence;
`;

test('passive recovery from stored event, authoritative observation and ledger',async t=>{
  const db=new PGlite();
  t.after(()=>db.close());
  await db.exec(read('care.sql')+projections);
  const attempts=[];
  for(const currency of ['USD','CAD'])for(const state of ['claimed','review'])for(const name of ['Online','SowGo']){
    const item=await schedule(db,currency,state,name);
    attempts.push(item);
    const online=name==='Online';
    const route={provider:'nmi',environment:'sandbox',currency,gateway_id:target.gateway,fund_id:item.g.fundId,
      processor_route_id:target.organization.slice(0,-2)+(online?'21':'24'),external_processor_id:online?'ccprocessora':'ccprocessorb'};
    await db.query(`insert into signal(op,gift,person,fund,currency,route,tx,processor)
      values($1,$2,$3,$4,$5,$6,$7,$8)`,[item.op,item.id,item.person,item.g.fundId,currency,JSON.stringify(route),
      'synthetic-'+item.op,route.external_processor_id]);
  }
  const held={paid:0,review:8,ignored:0,held:0};
  assert.equal(await worker(service(db),db,null,{project,merchant:'1370202'}).recover(),'held');
  for(const step of ['signed=true','recorded=true','posted=2','posted=1, signed=false',
    'signed=true, recorded=false','recorded=true, merchant=\'1370202\'',
    "merchant='1376550',processor='other'"]){
    await db.exec('update signal set '+step);
    assert.deepEqual(await fresh(db).recover(),held);
    assert.equal(await count(db,'notice'),0);
  }
  await db.exec("update signal set processor=route->>'external_processor_id'");
  const pair=await Promise.all([fresh(db).recover(),fresh(db).recover()]);
  assert.equal(pair[0].paid+pair[1].paid,8);
  assert.equal(pair[0].held+pair[1].held,0);
  assert.equal((await pending(db)).length,0);
  assert.deepEqual(await fresh(db).recover(),{paid:0,review:0,ignored:0,held:0});
  for(const {op,id,g} of attempts){
    assert.equal(await fresh(db).observe(op),'ignored');
    const [row]=await select(db,`select s.data,t.closed,o.state,o.reference,n.payload from gp_care_1376550.schedule s
      join gp_care_1376550.operation o on o.gift=s.id join gp_care_1376550.task t on t.gift=s.id
      join gp_care_1376550.notice n on n.gift=s.id where s.id=$1`,[id]);
    assert.equal(row.state,'paid');
    assert.equal(row.reference,'synthetic-'+op);
    assert.equal(row.payload.reference,op);
    assert.equal(row.payload.kind,'receipt');
    assert.equal(row.payload.currency,g.currency);
    assert.equal(row.data.status,'active');
    assert.equal(row.data.nextDue,'2028-04-30');
    assert.equal(row.data.busy,null);
    assert.equal(row.data.followUp,false);
    assert(row.closed);
  }
  for(const table of ['notice','task','operation','history'])assert.equal(await count(db,table),8);
  assert.equal(transportCalls,0);
});
