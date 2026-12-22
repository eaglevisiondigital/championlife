// No network. Build the acceptance schema and a synthetic review in PGlite.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { nmiOrder } from '../backend-tests/migration-order.mjs';
import { cap, network } from '../backend-tests/nmi-execution-fixture.mjs';

const backend=new URL('../backend-tests/',import.meta.url);
const { PGlite }=createRequire(new URL('package.json',backend))('@electric-sql/pglite');
const db=new PGlite();
const local=file=>readFile(new URL(file,import.meta.url),'utf8');
const scalar=async (q,args=[])=>Object.values((await db.query(q,args)).rows[0])[0];
const fixtureId=n=>'7fd20a07-1839-40fb-a852-3a99dd2cbb'+n;
const org=fixtureId(10);
const service=async(action,payload)=>{
  await db.exec('set role service_role');
  try{return await scalar('select public.nmi_giving_service($1,$2,$3)',[action,org,payload])}
  finally{await db.exec('reset role')}
};
const install=async sql=>{
  await db.exec('begin');
  try{await db.exec(sql);await db.exec('commit')}
  catch(e){await db.exec('rollback');throw e}
};
const scope='private.gp_test_fresh_intent';
try{
  for(const file of ['fixtures/supabase-test-bootstrap.sql','../../supabase/bootstrap/automatic-rls.sql',
    ...nmiOrder.map(n=>'../../supabase/migrations/'+n)]) await db.exec(await readFile(new URL(file,backend),'utf8'));
  await db.exec(`
    insert into auth.users(id,email,email_confirmed_at) values(gen_random_uuid(),'gp-item2-audit@example.invalid',now());
    insert into public.organizations(id,slug,name,kind)
      values('4e248565-53a4-4d16-a63a-bbbb88369100','gp-giving-item2-acceptance','SYNTHETIC ancestry','church');
    insert into private.nmi_giving_forms(id,organization_id,slug,label)
      values('4e248565-53a4-4d16-a63a-bbbb88369102','4e248565-53a4-4d16-a63a-bbbb88369100','gp-giving-item2','SYNTHETIC ancestry');
  `);
  for(const file of ['stage-test','late-webhook','test-bindings','shared-test','test-currencies','monthly','orders'])
    await db.exec(await local(file+'.sql'));
  await scalar("select private.gp_stage_test_merchant('1376550',$1,$2)",
    [JSON.parse(await local('owner-routes.template.json')),'PGLITE-NONKEY-FORSQL-MOCKUP']);
  for(const open of [true,false,true,false,true]) await scalar("select private.gp_test_window('1376550',$1)",[open]);
  await db.exec(await local('general-fund.sql'));
  await db.exec(await local('reports.sql'));
  const review={form_id:fixtureId(11),currency:'USD',frequency:'once',lines:[{fund_id:fixtureId(47),amount_minor:'500'}],
    request_key:randomUUID(),capability_hash:cap,network_hash:network,receipt_email:'fixture@example.invalid',donor_name:'TEST'};
  const {session_id,legs}=await service('create',review);
  const leg_id=legs[0].id;
  const {attempts:[{id}]}=await service('prepare_order',{session_id,leg_id,operation:'sale',
    request_key:randomUUID(),capability_hash:cap,save_method:false});
  const {lease}=await service('claim',{session_id,id});
  await service('handoff',{session_id,id,lease});
  await service('complete',{session_id,id,lease,status:'review',authoritative:false,category:'unknown'});
  // Only generated test IDs are substituted. The installation itself must
  // refuse the simulated review when run with the original identifiers.
  const fixture=sql=>sql.replaceAll('142b386e-c88e-4e16-b0b5-cc6da822824a',session_id)
    .replaceAll('20f21860-d8a5-4120-bbfa-ef07a2049f96',leg_id).replaceAll('960c7207-aea4-4036-990f-de78fcd47573',id);
  const source=await local('fresh-intent.sql');
  const blocked=/Expected single protected/;
  await assert.rejects(install(fixture(source)),blocked);
  // Set up an old checkout only in the disposable local fixture.
  await db.query("update private.nmi_giving_checkouts set created_at=now()-interval '1 hour',expires_at=now()-interval '30 minutes' where session_id=$1",[session_id]);
  await assert.rejects(install(source),blocked);
  const next={...review,request_key:randomUUID(),capability_hash:'9'.repeat(64)};
  await assert.rejects(service('create',next),/Existing payment/);
  console.log('PASS old review reproduces the block after 1200s. Wrong IDs and unexpired checkouts refused.');
  await install(fixture(source));
  await install(fixture(await local('receipt-delivery.sql')));
  for(const role of ['service_role','anon','authenticated']){
    assert.equal(await scalar(`select has_table_privilege($1,'${scope}','SELECT,INSERT,UPDATE,DELETE')
      or has_function_privilege($1,'private.gp_test_allow_fresh(uuid)','EXECUTE')
      or has_function_privilege($1,'private.gp_test_take_fresh(jsonb,text)','EXECUTE')
      or has_function_privilege($1,'private.gp_test_fresh_ready()','EXECUTE')`,[role]),false);
  }
  console.log('PASS private-only approval, consumption and read access.');
  const rehearsal=fixture(await local('fresh-intent.test.sql'));
  const {rehearsal:result}=(await db.exec(rehearsal)).at(-1).rows[0];
  assert.equal(result.review_7_rows_unchanged,true);
  assert.equal(result.approval_rolled_back,true);
  console.log('PASS public RPC rehearsal, no payment.',result);
  const allow=k=>scalar('select private.gp_test_allow_fresh($1)',[k]);
  for(const key of [null,review.request_key,session_id,id,leg_id])await assert.rejects(allow(key),/approval unavailable/);
  await allow(randomUUID());
  await assert.rejects(allow(randomUUID()),/already issued/);
  await db.exec(`update ${scope} set granted_at=granted_at-interval '1 hour',expires_at=expires_at-interval '1 hour'`);
  const expired=await scalar(`select request_key from ${scope}`);
  await assert.rejects(service('create',{...next,request_key:expired}),/approval unavailable/);
  await assert.rejects(allow(expired),/already issued/);
  await allow(next.request_key);
  console.log('PASS original references, overlapping grants and expired requests rejected.');
  for(const bad of [{capability_hash:cap},{currency:'CAD'},{frequency:'monthly'},{donor_name:'DIFFERENT'},
    {lines:[{fund_id:fixtureId(47),amount_minor:'501'}]},{lines:[{fund_id:fixtureId(41),amount_minor:'500'}]},
    {receipt_email:'different@example.invalid'}]){
    await assert.rejects(service('create',{...next,...bad}),/intent mismatch/);
  }
  assert.equal(await scalar(`select used_at is null from ${scope}`),true);
  await assert.rejects(service('create',{...next,request_key:randomUUID()}),/Existing payment/);
  await db.exec('begin');
  const abandoned=await service('create',next);
  await db.exec('rollback');
  assert.equal(await scalar(`select used_at is null from ${scope}`),true);
  assert.equal(await scalar('select count(*)::int from public.giving_sessions where id=$1',[abandoned.session_id]),0);
  const approved=await service('create',next);
  assert.notEqual(approved.session_id,abandoned.session_id);
  assert.notEqual(approved.session_id,session_id);
  assert.equal(approved.order_ready,true);
  assert.equal(await scalar(`select s.id from public.giving_sessions s join ${scope} g using(request_key) where g.used_at is not null`),approved.session_id);
  await assert.rejects(allow(randomUUID()),/approval unavailable/);
  await assert.rejects(service('create',{...next,capability_hash:'8'.repeat(64)}),/replay conflict/);
  await assert.rejects(service('create',{...next,request_key:randomUUID()}),/Existing payment/);
  assert.equal(await scalar('select count(*)::int from private.nmi_giving_attempts'),1);
  assert.equal(await scalar('select count(*)::int from public.giving_ledger'),0);
  console.log('PASS scope mismatches and rollback restore the reservation, one successful consumption, no repeat approval.');
  // Only this disposable database simulates a settlement. No network, card or token.
  const originalRows=()=>scalar(`select jsonb_build_array(s,l,sl,c,a,op,r)
    from public.giving_sessions s join public.giving_transaction_legs l on l.session_id=s.id
    join public.giving_session_lines sl on sl.leg_id=l.id
    join private.nmi_giving_checkouts c on c.session_id=s.id
    join private.nmi_giving_attempts a on a.session_id=s.id
    join private.payments_operations op on op.id=a.id
    join private.nmi_giving_results r on r.attempt_id=a.id where s.id=$1`,[session_id]);
  const before=await originalRows();
  const prepared={session_id:approved.session_id,leg_id:approved.legs[0].id,operation:'sale',
    request_key:randomUUID(),capability_hash:next.capability_hash,save_method:false};
  const {attempts:[{id:fresh}]}=await service('prepare_order',prepared);
  assert.notEqual(fresh,id);
  const attempt={session_id:approved.session_id,id:fresh};
  const claimed=await service('claim',attempt);
  const dispatch={...attempt,lease:claimed.lease};
  await service('handoff',dispatch);
  const transaction='4132997051'; // Simulated TEST provider ID. Never used outside PGlite.
  await service('complete',{...dispatch,authoritative:true,status:'settled',
    provider_reference:transaction,amount_minor:'500',currency:'USD',processor_id:'ccprocessora'});
  const again=await service('prepare_order',{...prepared,request_key:randomUUID()});
  assert.equal(again.existing.session_id,approved.session_id);
  assert.equal(await scalar('select count(*)::int from private.nmi_giving_attempts where session_id=$1',[session_id]),1);
  assert.equal(await scalar('select count(*)::int from private.nmi_giving_attempts where session_id=$1',[approved.session_id]),1);
  assert.equal(await scalar('select count(*)::int from public.giving_ledger where session_id=$1',[session_id]),0);
  assert.equal(await scalar('select count(*)::int from public.giving_receipts where session_id=$1',[session_id]),0);
  assert.equal(await scalar("select count(*)::int from public.giving_ledger where session_id=$1 and currency='USD' and amount_minor=500",[approved.session_id]),1);
  assert.equal(await scalar('select count(*)::int from public.giving_receipts where session_id=$1',[approved.session_id]),1);
  assert.deepEqual(await originalRows(),before);
  const receipt=await scalar('select id from public.giving_receipts where session_id=$1',[approved.session_id]);
  const take=channel=>scalar('select private.gp_test_take_receipt($1,$2)',[receipt,channel]);
  const provider=randomUUID();
  const note=(phase,reference=provider)=>scalar('select private.gp_test_note_receipt($1,$2,$3)',[receipt,reference,phase]);
  const expectPhase=async expected=>{
    assert.equal(await scalar('select state from private.nmi_giving_receipt_outbox where receipt_id=$1',[receipt]),expected);
    const view=await service('status',{session_id:approved.session_id,capability_hash:next.capability_hash});
    assert.equal(view.receipt.delivery,expected);
    assert.ok(!JSON.stringify(view).includes(provider));
    assert.ok(!JSON.stringify(view).includes(next.receipt_email));
    assert.equal(await scalar(`select b.snapshot=r.snapshot and r.snapshot->>'delivery'='held' from private.nmi_giving_receipt_outbox b
      join public.giving_receipts r on r.id=b.receipt_id where b.receipt_id=$1`,[receipt]),true);
  };
  await expectPhase('held');
  await assert.rejects(take('simulator'),/No eligible/);
  await assert.rejects(note('sent'),/Invalid TEST delivery/);
  const item=await take('supervised');
  assert.deepEqual(item,{merchant:'1376550',channel:'supervised',recipient:'fixture@example.invalid',order_id:approved.session_id,
    receipt_id:receipt,currency:'USD',amount_minor:500,fund:'Where Most Needed',transaction_id:transaction,
    idempotency_key:'gp-test-1376550-'+receipt});
  await expectPhase('claimed');
  await assert.rejects(take('supervised'),/No eligible/);
  await assert.rejects(note('delivered'),/Invalid TEST provider event/);
  assert.equal(await note('sent'),'sent');
  await expectPhase('sent');
  assert.equal(await note('sent'),'sent');
  await assert.rejects(note('delivered',randomUUID()),/Invalid TEST provider event/);
  await db.exec('begin');
  assert.equal(await note('failed'),'failed');
  await expectPhase('failed');
  await db.exec('rollback');
  assert.equal(await note('delivered'),'delivered');
  await expectPhase('delivered');
  assert.equal(await note('delivered'),'delivered');
  await assert.rejects(note('failed'),/Invalid TEST provider event/);
  await assert.rejects(take('supervised'),/No eligible/);
  assert.equal(await scalar("select count(*)::int from private.gp_test_receipt_events where receipt_id=$1 and channel='supervised'",[receipt]),3);
  assert.deepEqual(await originalRows(),before);
  console.log('PASS simulated supervised receipt, provider ID and recipient checks, phases held/claimed/sent/delivered or failed, duplicate and mismatched sends denied. No mail.');
  console.log('PASS PGlite simulated settlement, distinct new attempt, one posting and receipt, re-prepare idempotent, 7 review rows unchanged.');
} catch(error) {
  console.error(error.message,error.where??'',error.stack.split('\n').slice(-4).join('\n'));
  process.exitCode=1;
} finally {await db.close()}
