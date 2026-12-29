// Local only. Exercise the SQL lifecycle and mock both NMI transports. No network or deliveries.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { nmiOrder } from '../backend-tests/migration-order.mjs';
import { executeNmiGiving } from '../../supabase/functions/_shared/payments/nmi-executor.mjs';
import { organization as org, gateway, form as form_id, merchant, pin } from './edge/runtime.mjs';

const { PGlite } = createRequire(new URL('../backend-tests/package.json', import.meta.url))('@electric-sql/pglite');
const db = new PGlite();
const read = path => readFileSync(new URL(path,import.meta.url),'utf8');
const scalar = async (sql,args=[]) => Object.values((await db.query(sql,args)).rows[0])[0];
const rpc = async (action,organization,payload) => {
  assert.equal(organization,org);
  await db.exec('set role service_role');
  try { return await scalar('select public.nmi_giving_service($1,$2,$3)',[action,organization,payload]); }
  finally { await db.exec('reset role'); }
};
const call = (action,payload) => rpc(action,org,payload);
const windowState = open => scalar('select private.gp_test_window($1,$2)',[merchant,open]);
const capabilities = {capability_hash:'a'.repeat(64)};
const fixture = JSON.parse(read('./owner-routes.template.json'));
const patch = read('./test-currencies.sql');

// Exercise the real adapter serialization and authoritative Query parser using
// the claim made by the database. The only transport is this in-memory mock.
async function settle(checkout,leg,queryCurrency=checkout.currency) {
  const {session_id,currency} = checkout;
  const {id} = await call('prepare',{session_id,leg_id:leg.id,operation:'sale',...capabilities,request_key:randomUUID()});
  const reference = 'mock-'+id;
  const processor = leg.fund_id.endsWith('44') ? fixture['sowgo-outreach'].processor_id : fixture.online.processor_id;
  let sale, lookup;
  const result = await executeNmiGiving({
    organization_id:org,session_id,id,rpc,
    config:{acceptance_pin:pin,project:pin.project,enabled:true},
    payment_token:'synthetic-token',readSecret:()=>'SYNTHETIC-MOCK-FOR-TESTS',
    fetcher:async (url,{body})=>{
      if(url==='https://sandbox.nmi.com/api/v5/payments/sale') {
        sale=JSON.parse(body);
        return Response.json({response:'1',id:reference,processor_id:processor,amount:sale.amount.toFixed(2),currency});
      }
      if(url!=='https://sandbox.nmi.com/api/query.php') throw Error('Unexpected transport');
      lookup=body.get('transaction_id');
      return new Response('<nm_response><transaction><transaction_id>'+reference+'</transaction_id>'+
        '<processor_id>'+processor+'</processor_id><amount>'+sale.amount.toFixed(2)+'</amount>'+
        '<currency>'+queryCurrency+'</currency><condition>complete</condition></transaction></nm_response>');
    }
  });
  assert.equal(sale.currency,currency);
  assert.equal(sale.amount,Number(leg.amount_minor)/100);
  assert.equal(sale.processor_id,processor);
  assert.equal(sale.customer_receipt,false);
  assert.equal(lookup,reference);
  assert.equal(result.operation_status,queryCurrency===currency?'settled':'review');
  return result;
}

try {
  await db.exec(read('../backend-tests/fixtures/supabase-test-bootstrap.sql'));
  await db.exec(read('../../supabase/bootstrap/automatic-rls.sql'));
  for (const file of nmiOrder) await db.exec(read('../../supabase/migrations/'+file));
  await db.exec(`
    insert into auth.users(id,email,email_confirmed_at) values(gen_random_uuid(),'gp-item2-audit@example.invalid',now());
    insert into public.organizations(id,slug,name,kind)
      values('4e248565-53a4-4d16-a63a-bbbb88369100','gp-giving-item2-acceptance','SYNTHETIC ancestry','church');
    insert into private.nmi_giving_forms(id,organization_id,slug,label)
      values('4e248565-53a4-4d16-a63a-bbbb88369102','4e248565-53a4-4d16-a63a-bbbb88369100','gp-giving-item2','SYNTHETIC ancestry');
  `);
  for (const file of ['stage-test.sql','late-webhook.sql','test-bindings.sql','shared-test.sql']) await db.exec(read(file));
  const untouched = () => scalar(`select jsonb_agg(f.*) from private.nmi_giving_forms f where organization_id<>$1`,[org]);
  const prior = await untouched();
  await db.exec('begin');
  await db.query('update private.payments_nmi_routes set proof_reference=null where gateway_id=$1',[gateway]);
  await assert.rejects(db.exec(patch),/Expected unused held TEST/);
  await db.exec('rollback');
  await db.exec(patch);
  await assert.rejects(db.exec(patch),/Expected unused held TEST/);
  for(const role of ['anon','authenticated','service_role']) {
    assert.equal(await scalar("select has_function_privilege($1,'private.gp_test_currency_route(uuid,uuid,uuid,text,text)','execute')",[role]),false);
  }
  assert.equal((await call('form',{form_id})).available,false);
  await assert.rejects(windowState(true),/incomplete/);
  assert.equal(await scalar('select private.gp_stage_test_merchant($1,$2,$3)',[merchant,fixture,'PGLITE-NONKEY-FORSQL-MOCKUP']),'STAGED_HELD');
  assert.equal((await call('form',{form_id})).available,false);
  assert.equal(await windowState(true),'TEST_OPEN');
  const form = await call('form',{form_id});
  assert.deepEqual(form.currencies,['USD','CAD']);
  assert.equal(form.currency,'USD');
  assert.equal(form.funds.length,6);
  const lines = form.funds.map(f=>({fund_id:f.id,amount_minor:'123'}));
  const payload = {form_id,request_key:randomUUID(),...capabilities,network_hash:'b'.repeat(64),
    receipt_email:'synthetic@example.invalid',frequency:'once',lines};
  for(const currency of [null,{},['CAD'],'EUR','cad','CAD ']) {
    await assert.rejects(call('create',{...payload,currency}),/Unsupported TEST currency/);
  }
  await assert.rejects(call('create',{...payload,currency:'CAD',lines:[{...lines[0],currency:'USD'}]}));
  await assert.rejects(scalar("select private.payments_route($1,$2,null,'charitable_contribution','CAD')",[org,lines[0].fund_id]),/currency unavailable/);
  for (const currency of form.currencies) {
    const request = {...payload,currency,request_key:randomUUID()};
    const checkout = await call('create',request);
    const {session_id} = checkout;
    assert.equal(checkout.currency,currency);
    assert.equal(checkout.legs.length,6);
    assert.equal((await call('create',request)).session_id,session_id);
    if(currency==='USD') {
      const {currency:unused,...legacy} = request;
      assert.equal((await call('create',legacy)).session_id,session_id);
      await assert.rejects(call('create',{...request,currency:'CAD'}),/replay conflict/);
    }
    await assert.rejects(call('create',{...request,request_key:randomUUID()}),/Existing payment/);
    for(const leg of checkout.legs) await settle(checkout,leg);
    const {receipt} = await call('status',{session_id,...capabilities});
    assert.equal(receipt.currency,currency);
    assert.equal(receipt.total_minor,'738');
    assert.equal(receipt.delivery,'held');
    assert.equal(await scalar(`select count(*)::int from public.giving_ledger g
      join public.giving_session_lines ln on ln.id=g.line_id and g.session_id=ln.session_id
      join public.giving_transaction_legs l on l.id=ln.leg_id and l.session_id=ln.session_id
      join public.giving_sessions s on s.id=l.session_id
      where g.session_id=$1 and g.currency=$2 and l.currency=$2 and s.currency=$2
        and g.route_snapshot=ln.route_snapshot and ln.route_snapshot=l.route_snapshot
        and l.route_snapshot->>'currency'=$2 and l.route_snapshot->>'gateway_id'=$3
        and g.kind='gift' and g.amount_minor=123 and g.fund_id=ln.fund_id and l.status='settled'`,
      [session_id,currency,gateway]),6);
  }
  const bad = await call('create',{...payload,lines:[lines[0]],currency:'CAD'});
  await settle(bad,bad.legs[0],'USD');
  assert.equal(await scalar('select count(*)::int from public.giving_ledger where session_id=$1',[bad.session_id]),0);
  assert.equal(await windowState(false),'HELD');
  assert.equal((await call('form',{form_id})).available,false);
  await assert.rejects(call('create',{...payload,currency:'CAD'}),/Giving unavailable/);
  assert.equal(await scalar('select count(*)::int from private.nmi_giving_route_proofs where gateway_id=$1 and not enabled',[gateway]),2);
  assert.deepEqual(await untouched(),prior);
  console.log('PASS local PGlite and mocked NMI. Hold, two currencies, replay protection, 12 routed legs, ledger, receipts and wrong-currency rejection.');
} finally { await db.close(); }
