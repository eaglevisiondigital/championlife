// In-memory only. Synthetic database outcomes, no external network or delivery.
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {mkdir,mkdtemp,rm,writeFile} from 'node:fs/promises';
import {dirname,join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {bundle} from './edge-package.mjs';
import {pin,runtime} from './edge/runtime.mjs';
import {createRequire} from 'node:module';
import {mock} from 'node:test';
import {nmiOrder} from '../backend-tests/migration-order.mjs';
import {cap, network, f} from '../backend-tests/nmi-execution-fixture.mjs';

const read=path=>readFileSync(new URL(path,import.meta.url),'utf8');
const {organization:org,form:form_id,gateway}=JSON.parse(read('./target.json'));
const {PGlite}=createRequire(new URL('../backend-tests/package.json',import.meta.url))('@electric-sql/pglite');
// Move the disposable database clock, never edit the saved next run or authorization.
mock.timers.enable({apis:['Date'],now:Date.parse('2028-01-31T12:00Z')});
const db=new PGlite();
const scalar=async(sql,args=[])=>Object.values((await db.query(sql,args)).rows[0])[0];
async function service(action,payload) {
  await db.exec('set role service_role');
  try { return await scalar('select public.nmi_giving_service($1,$2,$3)',[action,org,payload]); }
  finally { await db.exec('reset role').catch(err=>{if (err.code!=='25P02') throw err;}); }
}
const setWindow=open=>scalar("select private.gp_test_window('1376550',$1)",[open]);
const due=(instruction_id,actor_id=f.admin)=>service('monthly_due',{instruction_id,actor_id});
const cancel=(gift,capability_hash=cap,actor_id)=>service('prepare',{session_id:gift.session_id,leg_id:gift.legs[0].id,
  operation:'recurring_cancel',request_key:randomUUID(),instruction_id:gift.recurring[0].id,capability_hash,actor_id});
const view=session_id=>service('status',{session_id,capability_hash:cap});
const vault='fixture-vault';

async function setup() {
  for (const file of ['../backend-tests/fixtures/supabase-test-bootstrap.sql','../../supabase/bootstrap/automatic-rls.sql',
    ...nmiOrder.map(name=>'../../supabase/migrations/'+name)]) await db.exec(read(file));
  await db.exec(`
    insert into auth.users(id,email,email_confirmed_at)
    values(gen_random_uuid(),'gp-item2-audit@example.invalid',now()),
          ('${f.admin}','fixture-finance@example.invalid',now()),('${f.reader}','fixture-reviewer@example.invalid',now());
    insert into public.organizations(id,slug,name,kind)
    values('4e248565-53a4-4d16-a63a-bbbb88369100','gp-giving-item2-acceptance','SYNTHETIC ancestry','church');
    insert into private.nmi_giving_forms(id,organization_id,slug,label)
    values('4e248565-53a4-4d16-a63a-bbbb88369102','4e248565-53a4-4d16-a63a-bbbb88369100','gp-giving-item2','SYNTHETIC ancestry');
  `);
  for (const file of ['stage-test.sql','late-webhook.sql','test-bindings.sql','shared-test.sql','test-currencies.sql','monthly.sql','orders.sql'])
    await db.exec(read(file));
  assert.equal((await service('form',{form_id})).available,false);
  assert.equal(await scalar(`select count(*)::int from pg_proc p
    cross join unnest(array['anon','authenticated','service_role']) u
    where proname like 'gp_test_monthly_%' and has_function_privilege(u,p.oid,'execute')`),0);
  assert.equal(await scalar("select private.gp_stage_test_merchant('1376550',$1,$2)",
    [JSON.parse(read('./owner-routes.template.json')),'PGLITE-NONKEY-FORSQL-MOCKUP']),'STAGED_HELD');
  await db.exec(`
    insert into organization_staff_directory(organization_id,user_id,display_name)
      values('${org}','${f.admin}','Synthetic supervisor'),('${org}','${f.reader}','Synthetic viewer');
    insert into organization_staff_permissions(organization_id,user_id,permission)
      values('${org}','${f.admin}','payments.recurring.manage'),('${org}','${f.admin}','payments.view'),
            ('${org}','${f.reader}','payments.view');
  `);
  assert.equal(await setWindow(true),'TEST_OPEN');
  const form=await service('form',{form_id});
  assert.equal(form.monthly_allowed,true);
  assert.equal(form.recurring_allowed,false);
  assert.deepEqual(form.currencies,['USD','CAD']);
  return form.funds;
}

async function sale(request,{outcome='settled',store=true}={}) {
  const {session_id,legs}=await service('create',request);
  assert.equal(legs.length,1);
  const attempt={session_id,leg_id:legs[0].id,operation:'sale',request_key:randomUUID(),capability_hash:cap};
  await assert.rejects(service('prepare',attempt),/explicit storage consent/);
  await assert.rejects(service('prepare',{...attempt,save_method:'true'}),/explicit storage consent/);
  await assert.rejects(service('prepare',{...attempt,instruction_id:randomUUID()}),/Provider subscriptions disabled/);
  const {id}=await service('prepare',{...attempt,save_method:true});
  const {lease}=await service('claim',{session_id,id});
  const handoff=await service('handoff',{session_id,id,lease});
  assert.equal(handoff.save_method,true);
  assert.equal(handoff.scope.currency,request.currency);
  assert.equal(handoff.scope.vault_route_authorized,undefined);
  const completed=await service('complete',{session_id,id,lease,status:outcome,authoritative:true,
    amount_minor:handoff.amount_minor,processor_id:handoff.scope.processor_id,currency:request.currency,
    provider_reference:'fixture-'+id,...(store?{customer_reference:vault}:{})});
  assert(!JSON.stringify(completed).includes(vault));
  assert.equal((await service('claim',{session_id,id})).claimed,false);
  return {completed,handoff};
}

async function settlement(handoff) {
  const received=await service('webhook',{gateway_id:gateway,merchant_reference:'1376550',event_id:randomUUID(),
    digest:'c'.repeat(64),kind:'transaction',status:'captured',processor_id:handoff.scope.processor_id,
    provider_reference:'fixture-'+handoff.id});
  const {lookup_id:id,session_id}=received;
  const {lease}=await service('claim',{session_id,id});
  await service('handoff',{session_id,id,lease});
  return service('complete',{session_id,id,lease,status:'settled',authoritative:true,amount_minor:handoff.amount_minor,
    processor_id:handoff.scope.processor_id,currency:handoff.scope.currency,provider_reference:'fixture-'+handoff.id});
}

// Exercise the assembled donor Edge handler, including Supabase staff identity,
// the real service RPC, adapter POST and independent sandbox Query read-back.
async function edgeDue(mandate,initial,other) {
  const temp=await mkdtemp(join(process.cwd(),'.local-monthly-test-'));
  const staff='Bearer SYNTHETIC-AUTH-SUPERVISOR',viewer='Bearer SYNTHETIC-AUTH-VIEWER';
  const env=new Map([['SUPABASE_URL',pin.project]]);
  env.set('GP_GIVING_1376550_QUERY_SECURITY_KEY',randomUUID());
  for (const key of ['SUPABASE_SERVICE_ROLE_KEY','SUPABASE_ANON_KEY','NMI_GIVING_TURNSTILE_SECRET',
    'NMI_GIVING_NETWORK_PEPPER','PAYMENTS_7FD20A07183940FBA8523A99DD2CBB1F_SANDBOX_V1',
    'PAYMENTS_7FD20A07183940FBA8523A99DD2CBB1F_SANDBOX_WEBHOOK_V1']) {
    env.set(key,'SYNTHETIC_LOCAL_PLACEHOLDER_NO_CREDENTIALS');
  }
  const sales=[],lookups=[],errors=[];
  let changed=false,dbError,denied=false;
  async function transport(url,options) {
    try {
      const {method,body}=options;
      if (url===pin.project+'/auth/v1/user') {
        const bearer=new Headers(options.headers).get('authorization');
        assert.ok([staff,viewer].includes(bearer));
        return Response.json({id:bearer===staff?f.admin:f.reader,email_confirmed_at:'2028-01-01',is_anonymous:false});
      }
      assert.equal(method,'POST');
      if (url===pin.project+'/rest/v1/rpc/nmi_giving_service') {
        const {p_action,p_org,p_payload}=JSON.parse(body);
        assert.equal(p_org,org);
        assert.doesNotMatch(body,/payment_token|vault_reference|customer_reference|fixture-vault/);
        if (p_action==='monthly_due') assert.deepEqual(Object.keys(p_payload).sort(),['actor_id','instruction_id']);
        let result;
        try { result=await service(p_action,p_payload); }
        catch(error) { dbError=error.message; return Response.json({},{status:409}); }
        if (p_action==='handoff' && changed) result.vault_reference='fixture-vault-mismatch';
        return Response.json(result);
      }
      if (url==='https://sandbox.nmi.com/api/v5/payments/sale') {
        const sent=JSON.parse(body);
        sales.push(sent);
        assert.deepEqual(sent.payment_details,{customer_vault_id:vault});
        assert.deepEqual(sent.cit_mit,{stored_credential_indicator:'used',initiated_by:'merchant',
          initial_transaction_id:'fixture-'+initial.id});
        assert.equal(sent.amount,3.89);
        assert.equal(sent.currency,'CAD');
        assert.equal(sent.processor_id,'ccprocessorb');
        assert.equal(sent.customer_vault,undefined);
        assert.equal(sent.customer_receipt,false);
        return Response.json({response:'1',id:'fixture-due',processor_id:'ccprocessorb',currency:'CAD',amount:'3.89'});
      }
      if (url==='https://sandbox.nmi.com/api/query.php') {
        if (body.get('order_id')) return new Response(denied ?
          '<nm_response><error_response>User not found</error_response></nm_response>' : '<nm_response/>');
        lookups.push(body.get('transaction_id'));
        return new Response('<nm_response><transaction><transaction_id>fixture-due</transaction_id>'+
          '<order_id>'+sales[0].order_details.order_id+'</order_id><processor_id>ccprocessorb</processor_id>'+
          '<amount>3.89</amount><currency>CAD</currency><condition>complete</condition></transaction></nm_response>');
      }
      throw Error('Unexpected request');
    } catch(error) { errors.push(error); throw error; }
  }
  try {
    for (const file of bundle('nmi-giving').files) {
      const output=join(temp,file.name);
      await mkdir(dirname(output),{recursive:true});
      await writeFile(output,file.content);
    }
    const {createGivingHandler}=await import(pathToFileURL(join(temp,'nmi-giving/gateway.mjs')));
    const {config,readSecret}=runtime(env);
    const handler=createGivingHandler(config,transport,readSecret);
    async function send(auth,expected,instruction_id=mandate.id,extra={}) {
      dbError=undefined;
      const response=await handler(new Request(pin.project+'/functions/v1/nmi-giving',{
        method:'POST',headers:{Origin:pin.origins[0],'Content-Type':'application/json',...(auth?{Authorization:auth}:{})},
        body:JSON.stringify({organization_id:org,action:'monthly_due',instruction_id,...extra})
      }));
      if (errors.length) throw errors[0];
      assert.equal(response.status,expected,dbError);
      const text=await response.text();
      assert.doesNotMatch(text,/SYNTHETIC_LOCAL_PLACEHOLDER|SYNTHETIC-AUTH-|vault_reference|customer_reference|initial_transaction_id|fixture-vault/);
      return JSON.parse(text);
    }
    denied=true;
    assert.equal((await send(staff,200)).status,'confirmation_unavailable');
    assert.equal(sales.length,0);
    denied=false;
    changed=true;
    const mismatch=await send(staff,200,other.id);
    assert.equal(mismatch.operation_status,'review');
    assert.equal(await scalar('select count(*)::int from public.giving_ledger where recurring_id=$1',[other.id]),1);
    assert.equal(sales.length,0);
    changed=false;
    mock.timers.setTime(Date.parse('2028-03-31T12:00Z'));
    await send(null,409);
    await send(viewer,409);
    assert.match(dbError,/supervisor/);
    await send(staff,409,mandate.id,{payment_token:'fixture-token'});
    assert.equal(dbError,undefined);
    assert.equal(sales.length,0);
    const paid=await send(staff,200);
    assert.equal(paid.operation_status,'settled');
    assert.equal(paid.receipt.currency,'CAD');
    assert.equal(paid.receipt.total_minor,'389');
    assert.equal(await scalar('select count(*)::int from public.giving_ledger where recurring_id=$1',[mandate.id]),3);
    await send(staff,409);
    assert.match(dbError,/not due/);
    assert.equal(sales.length,1);
    assert.deepEqual(lookups,['fixture-due']);
  } finally { await rm(temp,{recursive:true,force:true}); }
}

try {
  const funds=await setup();
  const request=(currency,label,amount_minor)=>({form_id,frequency:'monthly',currency,capability_hash:cap,network_hash:network,
    request_key:randomUUID(),receipt_email:'synthetic@example.invalid',lines:[{fund_id:funds.find(x=>x.label===label).id,amount_minor}]});
  const usd=request('USD','Online','257');
  await assert.rejects(service('create',{...usd,starts_on:'2027-01-01'}),/starts today/);
  await assert.rejects(service('create',{...usd,lines:[...usd.lines,...usd.lines]}),/one designation/);
  await assert.rejects(service('create',{...usd,frequency:'weekly'}),/Recurring not available/);
  assert.equal(await scalar(`select private.gp_test_monthly_date('2028-01-31',1)='2028-02-29T00:00Z'
    and private.gp_test_monthly_date('2028-01-31',2)='2028-03-31T00:00Z'`),true);

  const {completed:gift,handoff}=await sale(usd,{outcome:'captured'});
  const instruction=gift.recurring[0];
  assert.equal(instruction.status,'draft');
  const settled=await settlement(handoff);
  const verified=settled.recurring[0];
  assert.equal(verified.status,'active');
  assert.equal(verified.currency,'USD');
  assert.equal(verified.amount_minor,'257');
  assert.equal(verified.designation,'online');
  assert.equal(verified.fund_id,usd.lines[0].fund_id);
  assert.equal(verified.leg_id,gift.legs[0].id);
  assert.equal(await scalar("select private.gp_test_monthly_date($1,1)=$2::timestamptz",[verified.starts_on,verified.next_run_at]),true);
  await assert.rejects(due(instruction.id),/not due/);
  await assert.rejects(cancel(settled,network),/authority unavailable/);
  await assert.rejects(service('create',{...usd,request_key:randomUUID()}),/Existing payment/);
  await cancel(settled);
  await cancel(settled);
  await settlement(handoff);
  const cancelled=await view(gift.session_id);
  assert.equal(cancelled.recurring[0].status,'cancelled');
  assert.equal(cancelled.recurring[0].next_run_at,null);
  assert.equal(await scalar('select count(*)::int from public.giving_ledger where recurring_id=$1',[instruction.id]),1);

  const {completed:cad,handoff:initial}=await sale(request('CAD','SowGo Outreach','389'));
  const mandate=cad.recurring[0];
  assert.equal(mandate.status,'active');
  assert.equal(mandate.designation,'sowgo-outreach');
  mock.timers.setTime(Date.parse('2028-02-29T12:00Z'));
  await assert.rejects(cancel(cad),/authority unavailable/);
  await assert.rejects(cancel(cad,network,f.reader),/cancellation authority/);
  await assert.rejects(due(mandate.id,f.reader),/supervisor/);
  await setWindow(false);
  await assert.rejects(due(mandate.id),/open TEST/);
  await setWindow(true);
  await db.exec('begin');
  await db.query("update private.nmi_giving_vault_bindings set provider_reference='different' where session_id=$1",[cad.session_id]);
  await assert.rejects(due(mandate.id),/vault unavailable/);
  await db.exec('rollback');
  const prepared=await due(mandate.id);
  assert.deepEqual(Object.keys(prepared).sort(),['id','session_id']);
  await assert.rejects(due(mandate.id),/already reserved/);
  const {lease}=await service('claim',prepared);
  await db.exec('begin');
  await db.query("update public.organization_staff_permissions set revoked_at=now() where user_id=$1 and permission='payments.recurring.manage'",[f.admin]);
  await assert.rejects(service('handoff',{...prepared,lease}),/supervisor/);
  await db.exec('rollback');
  await db.exec('begin');
  await cancel(cad,network,f.admin);
  await assert.rejects(service('handoff',{...prepared,lease}),/not due/);
  await db.exec('rollback');
  const second=await service('handoff',{...prepared,lease});
  assert.equal(second.vault_reference,vault);
  assert.equal(second.initial_transaction_id,'fixture-'+initial.id);
  assert.equal(second.scope.processor_id,'ccprocessorb');
  assert.equal(second.scope.vault_route_authorized,true);
  assert.equal(second.scope.currency,'CAD');
  assert.equal(second.save_method,false);
  assert.equal(second.amount_minor,'389');
  await service('complete',{...prepared,lease,status:'settled',authoritative:true,amount_minor:'389',currency:'CAD',
    processor_id:second.scope.processor_id,provider_reference:'fixture-'+second.id});
  const advanced=(await service('status',{session_id:cad.session_id,actor_id:f.admin})).recurring[0];
  assert.equal(await scalar('select private.gp_test_monthly_date($1,2)=$2::timestamptz',[advanced.starts_on,advanced.next_run_at]),true);
  assert.equal(await scalar('select count(*)::int from public.giving_ledger where recurring_id=$1',[mandate.id]),2);
  await assert.rejects(due(mandate.id),/not due/);
  const missing=await sale(request('USD','Kids','424'),{store:false});
  assert.equal(missing.completed.recurring[0].status,'draft');
  assert.equal((await sale(request('USD','Youth','481'),{outcome:'failed'})).completed.recurring.length,0);
  const changeTest=await sale(request('USD','Youth','471'));
  mock.timers.setTime(Date.parse('2028-03-29T12:00Z'));
  await edgeDue(mandate,initial,changeTest.completed.recurring[0]);
  await setWindow(false);
  await db.query("update private.payments_nmi_routes set verified_at=null where gateway_id=$1",[gateway]);
  await cancel(cad,network,f.admin);
  assert.equal((await service('status',{session_id:cad.session_id,actor_id:f.admin})).recurring[0].status,'cancelled');
  assert.equal(await scalar('select count(*)::int from private.nmi_giving_subscriptions'),0);
  console.log('PASS Local monthly TEST SQL and assembled Edge. USD and CAD, first sale, consent, verified settlement, UTC anniversaries, supervised due, changed handoff, revocation, cancellation, no subscriptions.');
} catch(error) {
  console.error(error.message,error.where,error.detail,error.position);
  throw error;
} finally { await db.close(); mock.timers.reset(); }
