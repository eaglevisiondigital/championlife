// Local-only PGlite. No network, credentials, hosted records or real processor data.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { nmiOrder } from '../backend-tests/migration-order.mjs';

const { PGlite } = createRequire(new URL('../backend-tests/package.json', import.meta.url))('@electric-sql/pglite');
const db = new PGlite();
const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');
const scalar = async (sql, args=[]) => Object.values((await db.query(sql,args)).rows[0])[0];
const org = '7fd20a07-1839-40fb-a852-3a99dd2cbb10';
const form_id = '7fd20a07-1839-40fb-a852-3a99dd2cbb11';
const gateway = '7fd20a07-1839-40fb-a852-3a99dd2cbb1f';
const merchant = '1376550';
const routes = Object.fromEntries(['online','youth','kids','sowgo-outreach'].map(code => [code, {
  processor_id: 'fixture-'+code, mid_reference: 'mock-mid-'+code, descriptor: 'MOCK '+code,
  settlement_reference: 'mock-settlement-'+code, proof_reference: 'fixture-proof-'+code
}]));
const stage = (data=routes, id=merchant, marker='PGLITE-NONKEY-FORSQL-MOCKUP') =>
  scalar('select private.gp_stage_test_merchant($1,$2,$3)', [id,data,marker]);
const setWindow = (open, id=merchant) => scalar('select private.gp_test_window($1,$2)',[id,open]);
const service = async (action,payload) => {
  await db.exec('set role service_role');
  try { return await scalar('select public.nmi_giving_service($1,$2,$3)',[action,org,payload]); }
  finally { await db.exec('reset role'); }
};
const form = () => service('form',{form_id});
const priorState = () => scalar("select jsonb_agg(f.*) from private.nmi_giving_forms f where slug='gp-giving-item2'");
const sql = read('./stage-test.sql');

try {
  assert.equal(nmiOrder.length,39);
  await db.exec(read('../backend-tests/fixtures/supabase-test-bootstrap.sql'));
  await db.exec(read('../../supabase/bootstrap/automatic-rls.sql'));
  for (const name of nmiOrder) await db.exec(read('../../supabase/migrations/'+name));
  await assert.rejects(db.exec(sql),/Expected held acceptance fixture/);
  await db.exec(`
    insert into auth.users(id,email,email_confirmed_at)
    values(gen_random_uuid(),'gp-item2-audit@example.invalid',now());
    insert into public.organizations(id,slug,name,kind)
    values('4e248565-53a4-4d16-a63a-bbbb88369100','gp-giving-item2-acceptance','SYNTHETIC ancestry','church');
    insert into private.nmi_giving_forms(id,organization_id,slug,label)
    values('4e248565-53a4-4d16-a63a-bbbb88369102','4e248565-53a4-4d16-a63a-bbbb88369100','gp-giving-item2','SYNTHETIC ancestry');
  `);
  const prior = await priorState();
  await db.exec(sql);
  const flags = () => scalar(`select jsonb_build_array(
    (select count(*) from public.giving_processor_routes where organization_id=$1 and active),
    (select count(*) from public.giving_destinations where organization_id=$1 and active),
    (select count(*) from public.giving_funds where organization_id=$1 and is_public),
    (select count(*) from private.payments_nmi_accounts where organization_id=$1 and enabled),
    (select count(*) from private.payments_nmi_routes where organization_id=$1 and enabled),
    (select count(*) from private.nmi_giving_route_proofs where organization_id=$1 and enabled),
    (select count(*) from private.nmi_giving_control where organization_id=$1 and enabled),
    (select count(*) from private.nmi_giving_forms where organization_id=$1 and enabled)
  )`,[org]);
  const off = Array(8).fill(0);
  assert.deepEqual(await flags(),off);
  assert.equal((await form()).available,false);
  assert.equal(await scalar('select count(*)::int from private.nmi_giving_route_proofs where gateway_id=$1',[gateway]),0);
  for (const role of ['anon','authenticated','service_role']) {
    for (const fn of ['private.gp_test_window(text,boolean)','private.gp_stage_test_merchant(text,jsonb,text)']) {
      assert.equal(await scalar("select has_function_privilege($1,$2,'execute')",[role,fn]),false);
    }
  }
  await assert.rejects(setWindow(true),/incomplete/);
  await assert.rejects(setWindow(true,'wrong'),/Explicit TEST/);
  await assert.rejects(stage(routes,'wrong'),/held TEST/);
  await assert.rejects(stage(routes,merchant,null),/tokenization/);
  await assert.rejects(stage(routes,merchant,'invalid'),/tokenization/);
  await assert.rejects(stage({...routes,kids:undefined}),/four TEST/);
  await assert.rejects(stage({...routes,extra:routes.kids}),/four TEST/);
  await assert.rejects(stage({...routes,youth:routes.online}),/distinct TEST/);
  for(const invalid of [{processor_id:null},{proof_reference:''},{settlement_reference:'PENDING'},
    {descriptor:' '},{mid_reference:13},{extra:'field'}]) {
    await assert.rejects(stage({...routes,online:{...routes.online,...invalid}}),/Invalid proof/);
  }
  assert.equal(await stage(),'STAGED_HELD');
  assert.deepEqual(await flags(),off);
  assert.equal((await form()).available,false);
  await db.query("update public.giving_processor_routes set mid_reference='changed' where gateway_id=$1 and provider_route_key='kids'",[gateway]);
  await assert.rejects(setWindow(true),/incomplete/);
  assert.deepEqual(await flags(),off);
  assert.equal(await stage(),'STAGED_HELD');
  assert.equal(await setWindow(true),'TEST_OPEN');
  await assert.rejects(stage(),/held TEST/);
  assert.deepEqual(await flags(),[4,4,6,1,4,4,1,1]);
  const view = await form();
  assert.equal(view.available,true);
  assert.equal(view.recurring_allowed,false);
  assert.equal(view.funds.length,6);
  const capability_hash = 'a'.repeat(64);
  const lines = view.funds.map(fund => ({fund_id:fund.id,amount_minor:'100'}));
  const request = {form_id,request_key:randomUUID(),capability_hash,network_hash:'b'.repeat(64),
    receipt_email:'synthetic@example.invalid',frequency:'once',lines};
  await assert.rejects(service('create',{...request,frequency:'weekly'}),/Recurring not available/);
  const checkout = await service('create',request);
  const {session_id} = checkout;
  assert.equal((await service('create',request)).session_id,session_id);
  assert.equal(checkout.legs.length,6);
  let online = 0;
  for (const leg of checkout.legs) {
    assert.equal(leg.merchant_reference,merchant);
    const {id} = await service('prepare',{session_id,leg_id:leg.id,capability_hash,operation:'sale',request_key:randomUUID()});
    const {lease,scope} = await service('claim',{session_id,id});
    assert.equal(scope.secret_version,1);
    assert.equal(scope.gateway_id,gateway);
    assert.equal(scope.environment,'sandbox');
    assert.equal(scope.merchant_reference,merchant);
    const code = view.funds.find(f=>f.id===leg.fund_id).label.toLowerCase().replace(/^online [bc]$/,'online').replace(' ','-');
    assert.equal(scope.processor_id,routes[code].processor_id);
    if (code==='online') online++;
    await service('handoff',{session_id,id,lease});
    await service('complete',{session_id,id,lease,status:code==='kids'?'failed':'captured',authoritative:true,
      provider_reference:'mock-'+id,amount_minor:leg.amount_minor,processor_id:scope.processor_id,currency:'USD'});
  }
  assert.equal(online,3);
  const status = await service('status',{session_id,capability_hash});
  assert.equal(status.status,'partial');
  assert.equal(status.receipt.total_minor,'500');
  assert.equal(await scalar('select count(*)::int from public.giving_ledger where session_id=$1',[session_id]),5);
  assert.equal(await setWindow(false),'HELD');
  assert.deepEqual(await flags(),off);
  assert.equal((await form()).available,false);
  await assert.rejects(service('create',{...request,request_key:randomUUID()}),/Giving unavailable/);
  await assert.rejects(stage(),/held TEST/);
  assert.deepEqual(await priorState(),prior);
  assert.equal(await scalar('select count(*)::int from auth.users'),1);
  assert.equal(await scalar('select count(*)::int from public.giving_configuration_events where organization_id=$1',[org]),18);
  assert.equal(await scalar('select auth.uid()'),null);
  console.log('PASS 39 migrations, initial hold, permissions, invalid inputs, drift, staging, supervised form, 6 legs on 4 routes, isolated decline, 5 ledger gifts, shutdown, original form untouched. Local PGlite only.');
} finally { await db.close(); }
