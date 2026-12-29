// Acceptance assembly + real migrations and service RPC in disposable PGlite.
// All HTTP traffic is in-memory, including simulated Turnstile, sale and Query.
import assert from 'node:assert/strict';
import { createHmac, randomBytes, randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { nmiOrder } from '../backend-tests/migration-order.mjs';
import { historicalBundle as bundle } from './edge-package.mjs';
import { pin, organization, form, merchant, gateway, runtime } from './edge/runtime.mjs';

const {PGlite} = createRequire(new URL('../backend-tests/package.json',import.meta.url))('@electric-sql/pglite');
const db = new PGlite();
const temp = await mkdtemp(join(process.cwd(),'.local-giving-test-'));
const read = path => readFileSync(new URL(path,import.meta.url),'utf8');
const scalar = async (sql,args=[]) => Object.values((await db.query(sql,args)).rows[0])[0];
const origin = pin.origins[0];
const routes = JSON.parse(read('owner-routes.template.json'));
const env = new Map([['SUPABASE_URL',pin.project]]);
env.set('GP_GIVING_1376550_QUERY_SECURITY_KEY',randomUUID());
for (const key of ['SUPABASE_SERVICE_ROLE_KEY','SUPABASE_ANON_KEY','NMI_GIVING_TURNSTILE_SECRET',
  'NMI_GIVING_NETWORK_PEPPER','PAYMENTS_7FD20A07183940FBA8523A99DD2CBB1F_SANDBOX_V1',
  'PAYMENTS_7FD20A07183940FBA8523A99DD2CBB1F_SANDBOX_WEBHOOK_V1']) {
  env.set(key,'SYNTHETIC_LOCAL_PLACEHOLDER_NO_CREDENTIALS');
}
const sales = [];
const lookups = [];
const numericProcessor = alias => ({ccprocessora:8548094,ccprocessorb:8548095})[alias];
const transportErrors = [];
const withheld = /fixture-token-|fixture-vault-|SYNTHETIC_LOCAL_PLACEHOLDER|fixture-turnstile|customer_reference|vault_reference/;
let handler, lastSqlError, failure, client=0;

async function service(body) {
  const {p_action,p_org,p_payload} = JSON.parse(body);
  assert.equal(p_org,organization);
  assert.doesNotMatch(body,/fixture-token-|fixture-turnstile|payment_token|challenge_token/);
  await db.exec('set role service_role');
  try {
    return Response.json(await scalar('select public.nmi_giving_service($1,$2,$3)',[p_action,p_org,p_payload]));
  } catch (error) {
    lastSqlError = p_action+': '+error.message;
    return Response.json({}, {status:409});
  } finally { await db.exec('reset role'); }
}

async function transport(url,{body,method}) {
  try {
    assert.equal(method,'POST');
    if(url===pin.project+'/rest/v1/rpc/nmi_giving_service') return await service(body);
    if(url==='https://challenges.cloudflare.com/turnstile/v0/siteverify') {
      assert.equal(body.get('response'),'fixture-turnstile');
      return Response.json({success:true,hostname:new URL(origin).hostname,action:'nmi_giving'});
    }
    if(url==='https://sandbox.nmi.com/api/v5/payments/sale') {
      const sent=JSON.parse(body);
      const id='fixture-sale-'+(sales.length+1);
      const customer=sent.customer_vault?.add_customer ? 'fixture-vault-'+id : undefined;
      sales.push({sent,id,customer});
      if(failure==='lost-body')return new Response('unreadable',{status:502});
      if(failure==='no-echo')return Response.json({response:'1',id});
      if(failure==='numeric')return Response.json({response:'1',id,processor_id:8548094,amount:sent.amount});
      if(failure==='decline' || (failure==='second-decline' && sent.payment_details.customer_vault_id))
        return Response.json({response:'2',response_code:'200'});
      const echo=failure==='numeric-vault'?numericProcessor(sent.processor_id):
        failure==='wrong-processor'?8548095:failure==='unknown-processor'?9999999:sent.processor_id;
      return Response.json({response:'1',id,processor_id:echo,currency:sent.currency,
        amount:sent.amount.toFixed(2),customer_vault_id:failure==='missing-vault'?undefined:customer});
    }
    if(url==='https://sandbox.nmi.com/api/query.php') {
      if(failure==='bad-key')return new Response('<nm_response><error_response>User not found</error_response></nm_response>');
      const byOrder=body.get('order_id');
      const match=sales.find(s=>byOrder ? s.sent.order_details.order_id===byOrder : s.id===body.get('transaction_id'));
      if(!match && byOrder)return new Response('<?xml version="1.0"?><nm_response/>');
      const {id,sent}=match;
      if(failure==='lost-body')assert.equal(byOrder,sent.order_details.order_id);
      if(failure==='no-echo')assert.equal(body.get('transaction_id'),id);
      if(failure==='late-index' && lookups.at(-1)!=='not-indexed'){
        lookups.push('not-indexed');
        return new Response('<nm_response></nm_response>');
      }
      if(failure==='key-lost')return new Response('<nm_response><error_response>User not found</error_response></nm_response>');
      const order=failure==='wrong-order' ? 'different-order' : sent.order_details.order_id;
      lookups.push(id);
      // Withdraw the simulated permission immediately after the first sale.
      // The next claim must consult the current approval before dispatch.
      if(failure==='revoked') await db.exec('delete from private.gp_test_vault_permissions');
      return new Response('<nm_response><transaction><transaction_id>'+id+'</transaction_id>'+
        '<order_id>'+order+'</order_id><processor_id>'+(['numeric','numeric-vault'].includes(failure)?numericProcessor(sent.processor_id):sent.processor_id)+'</processor_id>'+
        '<amount>'+sent.amount.toFixed(2)+'</amount><currency>'+sent.currency+'</currency>'+
        '<condition>'+(failure==='unsettled'?'pendingsettlement':'complete')+'</condition>'+
        '<action><action_type>sale</action_type><success>1</success><amount>'+sent.amount.toFixed(2)+'</amount></action>'+
        '</transaction></nm_response>');
    }
    throw Error('Unexpected external request');
  } catch(error) {
    // The real handler masks failures. Surface transport assertions to the test.
    transportErrors.push(error);
    throw error;
  }
}

async function request(payload,expected=200) {
  lastSqlError=undefined;
  const res=await handler(new Request(pin.project+'/functions/v1/nmi-giving',{
    method:'POST',headers:{Origin:origin,'Content-Type':'application/json','CF-Connecting-IP':'192.0.2.'+client},
    body:JSON.stringify({organization_id:organization,...payload})
  }));
  if(transportErrors.length) throw transportErrors[0];
  const text=await res.text();
  assert.doesNotMatch(text,withheld);
  if(payload.capability) assert.ok(!text.includes(payload.capability));
  assert.equal(res.headers.get('Access-Control-Allow-Origin'),origin);
  assert.ok([expected].flat().includes(res.status),payload.action+' gave HTTP '+res.status+' '+(lastSqlError||''));
  return JSON.parse(text);
}

async function checkout(currency,lines,frequency='once') {
  client++;
  const capability=randomBytes(32).toString('hex');
  const view=await request({action:'create',form_id:form,currency,frequency,lines,capability,
    request_key:randomUUID(),challenge_token:'fixture-turnstile',receipt_email:'synthetic@example.invalid'});
  assert.equal(view.currency,currency);
  assert.equal(view.legs.length,lines.length);
  assert.ok(view.legs.every(l=>l.merchant_reference===merchant));
  const first=view.legs.find(l=>l.fund_id===lines[0].fund_id);
  const auth={session_id:view.session_id,capability};
  const payload={...auth,action:'execute',operation:'sale',leg_id:first.id,request_key:randomUUID(),
    payment_token:'fixture-token-'+randomUUID(),save_method:lines.length>1 || frequency==='monthly'};
  return {view,auth,payload,lines,currency,frequency};
}

const ledgerCount = id => scalar('select count(*)::int from public.giving_ledger where session_id=$1',[id]);
async function success({view,auth,payload,lines,currency,frequency}) {
  assert.equal(view.order_ready,true);
  const before=sales.length, queried=lookups.length;
  const result=await request(payload);
  assert.equal(result.session_id,view.session_id);
  assert.equal(result.status,'success',lastSqlError);
  assert.equal(result.receipt.currency,currency);
  if(lines[0].fund_id.endsWith('bb47')) assert.equal(result.receipt.funds[0].fund,'Where Most Needed');
  assert.equal(result.receipt.delivery,'held');
  assert.equal(result.receipt.total_minor,String(lines.reduce((sum,l)=>sum+Number(l.amount_minor),0)));
  assert.equal(result.legs.length,lines.length);
  assert.equal(await ledgerCount(view.session_id),lines.length);
  const legs=sales.slice(before);
  assert.equal(legs.length,lines.length);
  assert.deepEqual(lookups.slice(queried),legs.map(l=>l.id));
  assert.equal(new Set(legs.map(l=>l.sent.order_details.order_id)).size,lines.length);
  assert.equal(legs.filter(l=>l.sent.payment_details.payment_token).length,1);
  assert.deepEqual(legs[0].sent.payment_details,{payment_token:payload.payment_token});
  assert.equal(Boolean(legs[0].customer),payload.save_method);
  const persisted=(await db.query(`select l.id, l.provider_reference, l.currency, l.amount_minor::text,
      l.route_snapshot->>'external_processor_id' as processor, ln.fund_id, a.id as attempt
    from public.giving_transaction_legs l join public.giving_session_lines ln on l.id=ln.leg_id
    join private.payments_operations x on x.leg_id=l.id and x.operation='sale'
    join private.nmi_giving_attempts a on a.id=x.id and a.session_id=l.session_id
    where l.session_id=$1 and l.status='settled' and a.state='completed' and l.organization_id=$2`,
    [view.session_id,organization])).rows;
  assert.equal(persisted.length,lines.length);
  for(const [idx,{id,sent}] of legs.entries()) {
    const leg=persisted.find(l=>l.provider_reference===id);
    const line=lines.find(l=>l.fund_id===leg.fund_id);
    assert.equal(sent.order_details.order_id,leg.attempt);
    assert.equal(sent.dup_seconds,1200);
    assert.equal(sent.customer_receipt,false);
    assert.equal(sent.processor_id,leg.fund_id.endsWith('44')?routes['sowgo-outreach'].processor_id:routes.online.processor_id);
    assert.equal(leg.processor,sent.processor_id);
    assert.equal(leg.currency,currency);
    assert.equal(sent.currency,currency);
    assert.equal(leg.amount_minor,line.amount_minor);
    assert.equal(sent.amount,Number(line.amount_minor)/100);
    assert.equal(result.legs.find(l=>l.id===leg.id).fund_id,leg.fund_id);
    if(idx>0) {
      assert.deepEqual(sent.payment_details,{customer_vault_id:legs[0].customer});
      assert.equal(sent.customer_vault,undefined);
      assert.equal(sent.cit_mit.initial_transaction_id,legs[0].id);
      assert.equal(sent.cit_mit.initiated_by,'customer');
    }
  }
  const replay=await request(payload);
  assert.equal(replay.session_id,view.session_id);
  assert.equal(replay.status,'success');
  assert.equal(sales.length,before+lines.length);
  assert.equal(await ledgerCount(view.session_id),lines.length);
  const activeBindings=()=>scalar('select count(*)::int from private.nmi_giving_vault_bindings where session_id=$1 and active',[view.session_id]);
  assert.equal(await activeBindings(),frequency==='monthly'?1:0);
  if(frequency==='monthly') {
    const [schedule]=result.recurring;
    assert.equal(schedule.status,'active');
    assert.equal(schedule.fund_id,lines[0].fund_id);
    assert.equal(schedule.currency,currency);
    assert.equal(schedule.amount_minor,lines[0].amount_minor);
    assert.ok(Date.parse(schedule.next_run_at)>Date.now());
    await request({...auth,action:'execute',operation:'recurring_cancel',request_key:randomUUID(),
      capability:randomBytes(32).toString('hex'),leg_id:payload.leg_id,instruction_id:schedule.id},409);
    assert.equal(await activeBindings(),1);
    const cancel=await request({...auth,action:'execute',operation:'recurring_cancel',request_key:randomUUID(),
      leg_id:payload.leg_id,instruction_id:schedule.id});
    assert.equal(cancel.recurring[0].status,'cancelled');
    assert.equal(cancel.recurring[0].next_run_at,null);
    assert.equal(await activeBindings(),0);
    assert.equal(sales.length,before+lines.length);
  }
}

try {
  // The deployment isolates packages. Avoid overwriting the donor-only
  // response observer with the webhook's unmodified adapter.
  for(const name of ['nmi-giving','nmi-giving-webhook']) for(const file of bundle(name).files) {
    const out=join(temp,name,file.name);
    await mkdir(dirname(out),{recursive:true});
    await writeFile(out,file.content);
  }
  const {createGivingHandler}=await import(pathToFileURL(join(temp,'nmi-giving','nmi-giving/gateway.mjs')));
  const {createGivingWebhook}=await import(pathToFileURL(join(temp,'nmi-giving-webhook','nmi-giving-webhook/gateway.mjs')));
  const hook=runtime(env,true);
  const receiver=createGivingWebhook(hook.config,transport,hook.readSecret);
  const {config,readSecret}=runtime(env);
  handler=createGivingHandler(config,transport,readSecret);
  await db.exec(read('../backend-tests/fixtures/supabase-test-bootstrap.sql'));
  await db.exec(read('../../supabase/bootstrap/automatic-rls.sql'));
  for(const name of nmiOrder) await db.exec(read('../../supabase/migrations/'+name));
  await db.exec(`
    insert into auth.users(id,email,email_confirmed_at) values(gen_random_uuid(),'gp-item2-audit@example.invalid',now());
    insert into public.organizations(id,slug,name,kind)
      values('4e248565-53a4-4d16-a63a-bbbb88369100','gp-giving-item2-acceptance','SYNTHETIC ancestry','church');
    insert into private.nmi_giving_forms(id,organization_id,slug,label)
      values('4e248565-53a4-4d16-a63a-bbbb88369102','4e248565-53a4-4d16-a63a-bbbb88369100','gp-giving-item2','SYNTHETIC ancestry');
  `);
  for(const name of ['stage-test','late-webhook','test-bindings','shared-test','test-currencies','monthly','orders']) {
    await db.exec(read(name+'.sql'));
  }
  assert.equal(await scalar('select private.gp_stage_test_merchant($1,$2,$3)',[merchant,routes,'PGLITE-NONKEY-FORSQL-MOCKUP']),'STAGED_HELD');
  const showForm=()=>request({action:'form',form_id:form});
  assert.equal((await showForm()).available,false);
  assert.equal(await scalar("select private.gp_test_window('1376550',true)"),'TEST_OPEN');
  const original=await showForm();
  const revisions=()=>scalar(`select jsonb_build_array(c.revision, f.revision, c.enabled, f.enabled)
    from private.nmi_giving_control c join private.nmi_giving_forms f using(organization_id)
    where c.organization_id=$1 and f.id=$2`,[organization,form]);
  const before=await revisions();
  await db.exec(read('general-fund.sql'));
  assert.deepEqual(await revisions(),before);
  await assert.rejects(db.exec(read('general-fund.sql')),/Expected original unused TEST/);
  const page=await showForm();
  assert.equal(page.funds.length,7);
  assert.deepEqual(page.funds[0],{id:organization.slice(0,-2)+'47',label:'Where Most Needed',purpose:'charitable_contribution'});
  assert.deepEqual(page.funds.slice(1),original.funds.sort((a,b)=>a.id.localeCompare(b.id)));
  assert.equal(await scalar('select code from public.giving_funds where id=$1',[page.funds[0].id]),
    '8a7f8c3e-01b5-455d-87f6-fc6c0d1d8e0a');
  assert.equal(await scalar("select private.gp_test_window('1376550',false)"),'HELD');
  assert.equal((await showForm()).available,false);
  assert.equal(await scalar("select private.gp_test_window('1376550',true)"),'TEST_OPEN');
  assert.deepEqual((await showForm()).funds,page.funds);
  assert.deepEqual(page.currencies,['USD','CAD']);
  assert.equal(page.monthly_allowed,true);
  assert.equal(page.confirmation_ready,true);
  const line=(label,minor)=>({fund_id:page.funds.find(f=>f.label===label).id,amount_minor:String(minor)});
  const multi=minor=>[line('Online',minor),line('Youth',minor+1),line('SowGo Outreach',minor+2)];
  const blocked=await checkout('USD',multi(130));
  assert.equal(blocked.view.order_ready,false);
  await request(blocked.payload,409);
  assert.match(lastSqlError,/cross-processor vault permission held/);
  assert.equal(sales.length,0);
  assert.equal(await ledgerCount(blocked.view.session_id),0);
  // A single General Fund gift routes without any cross-processor vault grant.
  await success(await checkout('USD',[line('Where Most Needed',500)]));
  // This evidence marker only exists during this disposable, offline PGlite run.
  await db.exec("insert into private.gp_test_vault_permissions(proof_reference) values ('SIMULATED-PARTNER-CONFIRMATION')");
  await request({...blocked.payload,save_method:false},409);
  await request({...blocked.payload,capability:randomBytes(32).toString('hex')},409);
  await request({...blocked.payload,leg_id:randomUUID()},409);
  assert.equal(sales.length,1);
  assert.equal(await scalar('select count(*)::int from private.nmi_giving_attempts where session_id=$1',[blocked.view.session_id]),0);
  for(const currency of page.currencies) {
    await success(await checkout(currency,[line('Youth',141)]));
    await success(await checkout(currency,multi(150)));
    await success(await checkout(currency,[line('SowGo Outreach',162)],'monthly'));
  }
  failure='numeric-vault';
  await success(await checkout('USD',multi(231)));
  await success(await checkout('CAD',[line('SowGo Outreach',235)],'monthly'));
  failure=undefined;
  for(const [i,scenario] of ['wrong-processor','unknown-processor'].entries()) {
    const order=await checkout('USD',[line('Online',236+i)],'monthly');
    const before=sales.length, beforeQueries=lookups.length;
    failure=scenario;
    const response=await request(order.payload);
    assert.equal(response.status,'pending');
    assert.equal(response.receipt,null);
    assert.equal(await ledgerCount(order.view.session_id),0);
    assert.equal(await scalar('select count(*)::int from private.nmi_giving_vault_bindings where session_id=$1',[order.view.session_id]),0);
    assert.equal(lookups.length,beforeQueries);
    assert.equal(sales.length,before+1);
    failure=undefined;
  }
  console.log('PASS numeric TEST echoes across multi-fund and monthly vault paths. Mismatched or unknown echoes leave zero ledger entries and zero vault bindings.');
  // A denial inside HTTP 200 must stop before creating any database order.
  const sessionCount=()=>scalar('select count(*)::int from public.giving_sessions');
  const countBefore=await sessionCount(), beforeBlocked=sales.length;
  failure='bad-key';
  assert.deepEqual(await request({action:'create',form_id:form,currency:'USD',frequency:'once',
    lines:[line('Where Most Needed',501)],capability:randomBytes(32).toString('hex'),
    request_key:randomUUID(),challenge_token:'fixture-turnstile',receipt_email:'synthetic@example.invalid'}),
    {sandbox:true,status:'confirmation_unavailable',retry_automatically:false});
  assert.equal(await sessionCount(),countBefore);
  assert.equal(sales.length,beforeBlocked);
  failure=undefined;
  for (const [i,scenario] of ['lost-body','no-echo','numeric','late-index','key-lost'].entries()) {
    const order=await checkout('USD',[line('Where Most Needed',511+i)]);
    const before=sales.length, beforeQueries=lookups.length;
    failure=scenario;
    const response=await request(order.payload);
    const unknown=scenario==='key-lost';
    assert.equal(response.status,unknown?'pending':'success',scenario);
    assert.equal(sales.length,before+1);
    assert.equal(await ledgerCount(order.view.session_id),unknown?0:1);
    const row=await scalar(`select to_jsonb(r) from private.nmi_giving_results r
      join private.nmi_giving_attempts a on a.id=r.attempt_id where a.session_id=$1`,[order.view.session_id]);
    assert.equal(row.status,unknown?'review':'settled');
    assert.equal(row.authoritative,!unknown);
    assert.equal(row.provider_reference,sales.at(-1).id);
    if(unknown){
      assert.equal(row.category,'query_access_denied');
      assert.equal(response.receipt,null);
    }else{
      assert.equal(response.receipt.funds[0].fund,'Where Most Needed');
      assert.equal(lookups.length-beforeQueries,scenario==='late-index'?2:1);
    }
    assert.equal((await request(order.payload)).status,response.status);
    assert.equal(sales.length,before+1);
    failure=undefined;
  }
  console.log('PASS Query denied before create, lost sale reply by order, incomplete echoes, numeric processor, delayed indexing, access loss after sale, one dispatch per order.');
  // Signed events trigger independent Query read-back. An order mismatch
  // must stay under review even when every other field is correct.
  for(const [fund,minor,correct] of [['Kids',222,false],['Kids',221,true],['SowGo Outreach',223,true]]) {
    const {payload,view}=await checkout('CAD',[line(fund,minor)]);
    failure='wrong-order';
    assert.equal((await request(payload)).status,'pending');
    assert.equal(await ledgerCount(view.session_id),0);
    const {id,sent}=sales.at(-1);
    const event_id=randomUUID();
    const deliver=async processor_id=>{
      const raw=JSON.stringify({event_id,event_type:'transaction.sale.success',
        event_body:{merchant:{id:merchant},transaction_id:id,processor_id,features:{is_test_mode:true}}});
      const signature=createHmac('sha256',env.get('PAYMENTS_7FD20A07183940FBA8523A99DD2CBB1F_SANDBOX_WEBHOOK_V1'))
        .update('fixture.'+raw).digest('hex');
      const res=await receiver(new Request(pin.project+'/functions/v1/nmi-giving-webhook?organization='+organization+'&gateway='+gateway,
        {method:'POST',body:raw,headers:{'Webhook-Signature':'t=fixture,s='+signature}}));
      if(transportErrors.length) throw transportErrors[0];
      return res;
    };
    if(correct) failure='numeric-vault';
    const before=lookups.length;
    const numeric=numericProcessor(sent.processor_id);
    for(const wrong of [9999999,numeric===8548094?8548095:8548094]) {
      assert.equal((await deliver(wrong)).status,409);
      assert.equal(lookups.length,before);
      assert.equal(await ledgerCount(view.session_id),0);
    }
    for(const duplicate of [false,true]) {
      const res=await deliver(correct?numeric:sent.processor_id);
      assert.equal(res.status,200,lastSqlError);
      assert.deepEqual(await res.json(),{accepted:true,duplicate});
      assert.deepEqual(lookups.slice(before),[id]);
      assert.equal(await ledgerCount(view.session_id),correct?1:0);
      assert.equal(await scalar('select status from public.giving_transaction_legs where session_id=$1',[view.session_id]),
        correct?'settled':'created');
    }
    failure=undefined;
  }
  console.log('PASS signed webhooks matched both TEST processor numbers, rejected unknown and opposite processors, held a mismatched order, suppressed duplicate lookup.');
  for(const [i,scenario] of ['decline','wrong-order','missing-vault','second-decline','revoked'].entries()) {
    const order=await checkout('USD',multi(170+10*i));
    failure=scenario;
    const before=sales.length;
    await request(order.payload,scenario==='revoked'?409:200);
    const sent=scenario==='second-decline'?2:1;
    assert.equal(sales.length,before+sent,scenario);
    assert.equal(await ledgerCount(order.view.session_id),['decline','wrong-order'].includes(scenario)?0:1);
    const replay=await request(order.payload);
    assert.equal(replay.status,({decline:'declined','wrong-order':'pending','missing-vault':'partial',
      'second-decline':'partial',revoked:'pending'})[scenario]);
    assert.equal(sales.length,before+sent,scenario+' replay');
    failure=undefined;
  }
  const lines=[line('Kids',210)];
  const decline=await checkout('CAD',lines);
  failure='decline';
  assert.equal((await request(decline.payload)).status,'declined');
  assert.equal(await ledgerCount(decline.view.session_id),0);
  failure=undefined;
  await success(await checkout('CAD',lines));
  const captured=await checkout('USD',[line('Where Most Needed',517)]);
  failure='unsettled';
  assert.equal((await request(captured.payload)).status,'success');
  failure=undefined;
  assert.equal(await ledgerCount(captured.view.session_id),1);
  await db.exec(read('reports.sql'));
  const dashboard=()=>scalar('select public.gp_test_giving_report()');
  const report=await scalar('select private.gp_test_report_data()');
  assert.equal(report.merchant,'1376550');
  assert.equal(report.funds.length,8);
  assert.ok(report.funds.every(f=>!f.mapped));
  assert.equal(report.entries.length,await scalar("select count(*)::int from public.giving_ledger where source='nmi_sandbox'"));
  const proof=report.entries.filter(r=>r.fund==='Where Most Needed' && r.amount_minor==='500');
  assert.equal(proof.length,1);
  assert.equal(proof[0].currency,'USD');
  assert.equal(proof[0].designation,'Online');
  assert.equal(proof[0].fund_code,null);
  assert.equal(proof[0].settlement_verified,true);
  assert.equal(report.entries.find(e=>e.session_id===captured.view.session_id).settlement_verified,false);
  assert.ok(report.entries.some(e=>e.currency==='CAD' && e.settlement_verified===true));
  console.log('PASS posted capture excluded from verified totals, settled USD/CAD included.');
  assert.ok(proof[0].transaction_id);
  assert.ok(report.entries.some(r=>r.currency==='CAD' && r.designation==='SowGo Outreach'));
  assert.ok(report.queue.some(r=>r.status==='failed') && report.queue.some(r=>r.status==='review'));
  assert.ok(report.recurring.some(r=>r.status==='cancelled' && r.currency==='CAD'));
  assert.doesNotMatch(JSON.stringify(report),/@|receipt_email|vault_reference|capability|payment_token/);
  const analyst=randomUUID();
  await db.exec(`
    insert into auth.users(id,email,email_confirmed_at) values('${analyst}','synthetic-report@example.invalid',now());
    insert into public.organization_staff_directory(organization_id,user_id,display_name)
      values('${organization}','${analyst}','Synthetic analyst');
    set role anon;
  `);
  await assert.rejects(dashboard,/permission denied/);
  await db.exec(`reset role; set role authenticated; set request.jwt.claim.sub='${analyst}'`);
  await assert.rejects(dashboard,/access denied/);
  await assert.rejects(()=>scalar('select private.gp_test_report_data()'),/permission denied/);
  const grant=async permission=>db.exec(`reset role;
    insert into public.organization_staff_permissions(organization_id,user_id,permission)
      values('${organization}','${analyst}','${permission}');set role authenticated`);
  await grant('finance.reports.read');
  await grant('finance.gifts.read');
  await assert.rejects(dashboard,/access denied/);
  await grant('finance.recurring.read');
  const finance=await dashboard();
  assert.equal(finance.can_export,false);
  assert.deepEqual(finance.entries,report.entries);
  await grant('finance.export');
  assert.equal((await dashboard()).can_export,true);
  await db.exec('reset role; reset request.jwt.claim.sub');
  await db.exec(read('reports.rollback.sql'));
  assert.equal(await scalar("select to_regprocedure('public.gp_test_giving_report()')"),null);
  assert.equal(await scalar("select count(*)::int from public.giving_ledger where source='nmi_sandbox'"),report.entries.length);
  console.log('PASS TEST ledger RPC, one $5 posting, reviewed attempts separate, recurring, CAD/USD, eight codes, permission and export checks.');
  assert.equal(await scalar("select private.gp_test_window('1376550',false)"),'HELD');
  assert.deepEqual((await db.query(read('window-status.sql'))).rows,
    [{ready_before_entry:false,staged_held:false,closed_after_open:true}]);
  assert.equal((await showForm()).available,false);
  console.log('PASS local assembly and PGlite. USD/CAD, monthly cancellation, one token, per-leg Query, vault permission, declines, mismatches and replay protection.');
} finally {
  await db.close();
  await rm(temp,{recursive:true,force:true});
}
