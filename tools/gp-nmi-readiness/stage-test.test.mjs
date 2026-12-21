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
const routes = JSON.parse(read('./owner-routes.template.json'));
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
const windowStatus = read('./window-status.sql');
async function expectWindow(expected) {
  const {rows} = await db.query(windowStatus);
  assert.deepEqual(rows, [{
    ready_before_entry: expected === 'unused',
    staged_held: expected === 'staged',
    closed_after_open: expected === 'closed'
  }]);
}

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
  await db.exec(read('./late-webhook.sql'));
  await db.exec(read('./test-bindings.sql'));
  await db.exec(read('./shared-test.sql'));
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
  await expectWindow('unused');
  assert.equal((await form()).available,false);
  assert.equal(await scalar('select count(*)::int from private.nmi_giving_route_proofs where gateway_id=$1',[gateway]),0);
  for (const role of ['anon','authenticated','service_role']) {
    for (const fn of ['private.gp_test_window(text,boolean)','private.gp_stage_test_merchant(text,jsonb,text)',
      'private.gp_test_layout_ok(boolean,boolean)','private.gp_test_bindings_ok(text,jsonb,boolean)','private.gp_test_manifest()']) {
      assert.equal(await scalar("select has_function_privilege($1,$2,'execute')",[role,fn]),false);
    }
  }
  await assert.rejects(setWindow(true),/incomplete/);
  await assert.rejects(setWindow(true,'wrong'),/Explicit TEST/);
  await assert.rejects(stage(routes,'wrong'),/held TEST/);
  await assert.rejects(stage(routes,merchant,null),/tokenization/);
  await assert.rejects(stage(routes,merchant,'invalid'),/tokenization/);
  for (const invalid of [{...routes,kids:undefined},{...routes,extra:routes.online},
    {...routes,youth:routes['sowgo-outreach']}, {...routes,online:{...routes.online,mid_reference:null}},
    {...routes,kids:{...routes.kids,proof_reference:routes['sowgo-outreach'].proof_reference}}]) {
    await assert.rejects(stage(invalid),/held TEST/);
  }
  assert.equal(await stage(),'STAGED_HELD');
  await expectWindow('staged');
  assert.deepEqual(await flags(),off);
  assert.equal((await form()).available,false);
  await assert.rejects(stage(),/held TEST/);
  assert.equal(await scalar(`select count(*)::int from private.nmi_giving_route_proofs
    where gateway_id=$1 and mid_reference is null and settlement_reference is null and not enabled`,[gateway]),2);
  for (const drift of [
    "update public.giving_destinations set processor_route_id='7fd20a07-1839-40fb-a852-3a99dd2cbb24' where gateway_id=$1 and purpose='kids'",
    "update private.payments_nmi_routes set proof_reference=null where gateway_id=$1",
    "update private.nmi_giving_route_proofs set public_tokenization_key=upper(substr(public_tokenization_key,1,22))||'OTHER' where gateway_id=$1 and route_id::text like '%21'",
    "update public.giving_processor_routes set active=true where gateway_id=$1 and provider_route_key='youth'"
  ]) {
    await db.exec('begin');
    await db.query(drift,[gateway]);
    await assert.rejects(setWindow(true),/incomplete/);
    await db.exec('rollback');
    assert.deepEqual(await flags(),off);
  }
  // Even an unused window retains verification timestamps after closing.
  await db.exec('begin');
  assert.equal(await setWindow(true),'TEST_OPEN');
  await expectWindow('unconfirmed');
  assert.equal(await setWindow(false),'HELD');
  await expectWindow('closed');
  await db.exec('rollback');
  await expectWindow('staged');

  assert.equal(await setWindow(true),'TEST_OPEN');
  await expectWindow('unconfirmed');
  // A missing audit actor leaves the funds public despite a HELD response.
  await db.exec('begin');
  await db.exec("update auth.users set email_confirmed_at=null where email='gp-item2-audit@example.invalid'");
  assert.equal(await setWindow(false),'HELD');
  assert.equal((await flags())[2],6);
  await expectWindow('unconfirmed');
  await db.exec('rollback');
  await assert.rejects(stage(),/held TEST/);
  assert.deepEqual(await flags(),[2,4,6,1,2,2,1,1]);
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
  // A repeated successful cart still holds beyond the previous 900-second boundary.
  await db.query("update private.nmi_giving_checkouts set created_at=now()-interval '1100 seconds' where session_id=$1",[session_id]);
  await assert.rejects(service('create',{...request,request_key:randomUUID()}),/Existing payment/);
  await db.exec('begin');
  await db.query("update private.nmi_giving_checkouts set created_at=now()-interval '1201 seconds' where session_id=$1",[session_id]);
  assert.notEqual((await service('create',{...request,request_key:randomUUID()})).session_id,session_id);
  await db.exec('rollback');
  assert.equal(await setWindow(false),'HELD');
  await expectWindow('closed');
  // A disabled form alone is insufficient. Reject drift and loss of recovery
  // even when the keyed layout still matches the disabled configuration.
  for (const change of [
    'update private.payments_nmi_routes set enabled=true where gateway_id=$1',
    'update private.payments_nmi_accounts set last_verified_at=null where gateway_id=$1'
  ]) {
    await db.exec('begin');
    await db.query(change,[gateway]);
    await expectWindow('unconfirmed');
    await db.exec('rollback');
  }
  await expectWindow('closed');
  assert.equal(await scalar('select count(*)::int from public.giving_ledger where session_id=$1',[session_id]),5);
  assert.equal(await scalar('select count(*)::int from public.giving_processor_routes where gateway_id=$1 and private.nmi_giving_recovery_route_ok(organization_id,id)',[gateway]),2);
  assert.deepEqual(await flags(),off);
  assert.equal((await form()).available,false);
  await assert.rejects(service('create',{...request,request_key:randomUUID()}),/Giving unavailable/);
  await assert.rejects(stage(),/held TEST/);
  assert.deepEqual(await priorState(),prior);
  assert.equal(await scalar('select count(*)::int from auth.users'),1);
  assert.equal(await scalar('select count(*)::int from public.giving_configuration_events where organization_id=$1',[org]),18);
  assert.equal(await scalar('select auth.uid()'),null);
  console.log('PASS 39 migrations, initial hold, permissions, invalid inputs, drift, staging, supervised form, 6 legs on 4 destinations and 2 processors, 1200s duplicate hold, isolated decline, 5 ledger gifts, verified closure with and without sessions, recovery loss rejected, original form untouched. Local PGlite only.');
} finally { await db.close(); }
