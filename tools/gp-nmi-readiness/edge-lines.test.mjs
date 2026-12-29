// Acceptance donor bundle with a fully in-memory transport. No gateway,
// Turnstile, database or mail request leaves the process. Use the SQL
// rehearsal for evidence of schedule dates, postings and authorization.
import assert from 'node:assert/strict';
import {randomUUID as uuid} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {mkdir,mkdtemp,rm,writeFile} from 'node:fs/promises';
import {dirname,join} from 'node:path';
import {tmpdir} from 'node:os';
import {pathToFileURL} from 'node:url';
import {bundle} from './edge-package.mjs';
import {form,gateway,merchant,organization,pin,runtime} from './edge/runtime.mjs';

const temp=await mkdtemp(join(tmpdir(),'gp-lines-'));
const {funds}=JSON.parse(readFileSync(new URL('./target.json',import.meta.url)));
const intervals=['once','weekly','biweekly','monthly'];
const lines=funds.map(({id},i)=>({fund_id:id,amount_minor:String(100+i),frequency:intervals[i%4]}));
assert.equal(lines.length,9);
const origin=pin.origins[0], prefix=organization.slice(0,-2);
const env=new Map([['SUPABASE_URL',pin.project]]);
env.set('GP_GIVING_1376550_QUERY_SECURITY_KEY',uuid());
for (const name of ['SUPABASE_ANON_KEY','SUPABASE_SERVICE_ROLE_KEY','NMI_GIVING_NETWORK_PEPPER',
  'NMI_GIVING_TURNSTILE_SECRET','PAYMENTS_7FD20A07183940FBA8523A99DD2CBB1F_SANDBOX_V1',
  'PAYMENTS_7FD20A07183940FBA8523A99DD2CBB1F_SANDBOX_WEBHOOK_V1']) env.set(name,'SYNTHETIC_PLACEHOLDER_FOR_OFFLINE_TEST');
const {config,readSecret}=runtime(env);
const checkout={action:'create',organization_id:organization,form_id:form,request_key:uuid(),
  receipt_email:'offline@example.invalid',capability:'7'.repeat(64),challenge_token:'synthetic-turnstile',
  currency:'CAD',frequency:'mixed',lines};
const token='fixture-token-'+uuid(), vault='fixture-vault-'+uuid();
const routeByIndex=[21,21,24,24,21,21,21,24,24];
const attempts=lines.map(({frequency,amount_minor},i)=>({id:uuid(),leg_id:uuid(),frequency,amount_minor,
  route_id:prefix+routeByIndex[i]}));
const session_id=uuid();
const execute={action:'execute',operation:'sale',session_id,leg_id:attempts[0].leg_id,request_key:uuid(),
  organization_id:organization,capability:checkout.capability,save_method:true,payment_token:token};
const response=Response.json.bind(Response);
try {
  for(const file of bundle('nmi-giving').files) {
    const out=join(temp,file.name);
    await mkdir(dirname(out),{recursive:true});await writeFile(out,file.content);
  }
  const load=file=>import(pathToFileURL(join(temp,'nmi-giving',file)));
  const {createGivingHandler}=await load('gateway.mjs');
  const {scoped}=await load('orders.mjs');
  for(const frequency of intervals) for(const current of lines) {
    assert(scoped({...checkout,frequency,lines:[{...current,frequency}]}));
    assert(scoped({...checkout,frequency,lines:lines.map(l=>({...l,frequency}))}));
  }
  const invalid=[{lines:[...lines,{...lines[0],fund_id:uuid()}]}, {frequency:'once'}, {frequency:'monthly'},
    {lines:lines.map(l=>({...l,frequency:'weekly'}))}, {frequency:undefined}, {currency:'EUR'},
    {form_id:uuid()},{organization_id:uuid()},{route_id:prefix+'21'}, {payment_token:token}, {lines:[]},
    ...[{fund_id:undefined},{fund_id:''},{fund_id:'invalid'},{frequency:undefined},{frequency:'mixed'},
      {frequency:'daily'}, {frequency:null},{amount_minor:'0'},{amount_minor:111},{processor_id:'ccprocessorb'},
      {vault_reference:vault},{fund_id:lines[1].fund_id.toUpperCase()}]
      .map(p=>({lines:[{...lines[0],...p},...lines.slice(1)]}))];
  for(const patch of invalid) assert.equal(scoped({...checkout,...patch}),false);
  console.log('PASS per-line choices on 9 funds across 4 frequencies. Rejected '+invalid.length+' invalid submissions.');

  let sales=[],lookups=[],actions=[],completions=[],errors=[],denied=false,override={},savedView;
  const transport=async (url,{method,body})=>{
    try {
      assert.equal(method,'POST');
      if(url==='https://challenges.cloudflare.com/turnstile/v0/siteverify')
        return response({action:'nmi_giving',hostname:new URL(origin).hostname,success:true});
      if(url===pin.project+'/rest/v1/rpc/nmi_giving_service'){
        const {p_action:action,p_payload:p,p_org}=JSON.parse(body);
        assert.equal(p_org,organization);
        assert(!body.includes(token) && !body.includes(checkout.challenge_token));
        actions.push(action);
        if(action==='create'){
          assert.deepEqual(p.lines,lines);
          assert.equal(p.frequency,'mixed');
          return response({session_id,legs:attempts.map((a,i)=>({...lines[i],id:a.leg_id}))});
        }
        if(action==='prepare_order'){
          if(savedView) return response({existing:savedView});
          return response({session_id,currency:'CAD',attempts,frequency:'mixed',vault_route_authorized:true,...override});
        }
        const i=attempts.findIndex(a=>a.id===p.id);
        assert(i>=0);
        const {id,route_id,amount_minor}=attempts[i];
        if(action==='claim'||action==='handoff')return response({
          session_id,id,claimed:true,amount_minor,lease:id,save_method:i===0,operation:'sale',order_reference:id,
          scope:{organization_id:organization,gateway_id:gateway,merchant_reference:merchant,currency:'CAD',
            secret_version:1,route_verified:true,environment:'sandbox',provider:'nmi',route_id,
            processor_id:route_id.endsWith('24')?'ccprocessorb':'ccprocessora'}
        });
        assert.equal(action,'complete');
        assert.equal(p.status,'settled');
        assert.equal(p.authoritative,true);
        assert.equal(p.customer_reference,i===0?vault:undefined);
        completions.push(p);
        const view={session_id,operation_status:'settled',status:i===8?'success':'pending'};
        if(i===8)savedView=view;
        return response(view);
      }
      if(url==='https://sandbox.nmi.com/api/v5/payments/sale'){
        const sent=JSON.parse(body), i=sales.length, id='synthetic-txn-'+i;
        assert.equal(sent.order_details.order_id,attempts[i].id);
        assert.equal(sent.currency,'CAD');
        assert.equal(sent.amount,Number(lines[i].amount_minor)/100);
        assert.equal(sent.processor_id,routeByIndex[i]===24?'ccprocessorb':'ccprocessora');
        assert.equal(Boolean(sent.customer_vault?.add_customer),i===0);
        assert.deepEqual(sent.payment_details,i===0?{payment_token:token}:{customer_vault_id:vault});
        if(i>0)assert.equal(sent.cit_mit.initial_transaction_id,sales[0].id);
        sales.push({id,sent});
        return response({response:'1',id,processor_id:sent.processor_id,currency:sent.currency,
          amount:sent.amount.toFixed(2),customer_vault_id:i===0?vault:undefined});
      }
      assert.equal(url,'https://sandbox.nmi.com/api/query.php');
      if(denied)return new Response('<nm_response><error_response>User not found</error_response></nm_response>');
      if(body.has('order_id'))return new Response('<nm_response/>');
      const {id,sent}=sales.find(s=>s.id===body.get('transaction_id'));
      lookups.push(id);
      return new Response('<nm_response><transaction><transaction_id>'+id+'</transaction_id><order_id>'+
        sent.order_details.order_id+'</order_id><processor_id>'+sent.processor_id+'</processor_id><amount>'+
        sent.amount.toFixed(2)+'</amount><currency>CAD</currency><condition>complete</condition></transaction></nm_response>');
    } catch(error) {errors.push(error);throw error;}
  };
  const handler=createGivingHandler(config,transport,readSecret);
  async function send(payload,status=200){
    const r=await handler(new Request(pin.project+'/functions/v1/nmi-giving',{method:'POST',headers:{
      Origin:origin,'Content-Type':'application/json','CF-Connecting-IP':'192.0.2.11'},body:JSON.stringify(payload)}));
    if(errors.length)throw errors[0];
    const text=await r.text();
    assert(!text.includes(vault)&&!text.includes(token)&&!text.includes(checkout.capability));
    assert.equal(r.status,status);
    return JSON.parse(text);
  }
  await send({...checkout,lines:[{amount_minor:'100',frequency:'once'}],frequency:'once'},409);
  assert.deepEqual(actions,[]);
  const created=await send(checkout);
  assert.deepEqual(created.legs.map(l=>l.frequency),lines.map(l=>l.frequency));
  denied=true;
  assert.equal((await send(execute)).status,'confirmation_unavailable');
  assert.deepEqual(actions,['create']);
  denied=false;
  for(const patch of [{vault_route_authorized:false}, {frequency:'once'},
      {attempts:attempts.map((a,i)=>i===1?{...a,frequency:'yearly'}:a)},
      {attempts:attempts.map((a,i)=>i===4?{...a,frequency:undefined}:a)}]){
    override=patch;await send(execute,409);
  }
  override={};
  await send({...execute,save_method:false},409);
  assert.equal(sales.length,0);
  assert.equal(actions.includes('claim'),false);
  assert.equal((await send(execute)).status,'success');
  assert.equal((await send(execute)).status,'success');
  assert.equal(sales.length,9);
  assert.equal(completions.length,9);
  assert.deepEqual(lookups,sales.map(s=>s.id));
  assert.equal(new Set(completions.map(s=>s.provider_reference)).size,9);
  console.log('PASS simulated 9-line CAD checkout, one-time first, 1 token, 9 independent sales and lookups, no replay. Missing permission, bad plan, lost Query and absent consent stopped before claim.');
} finally {
  await rm(temp,{recursive:true,force:true});
}
