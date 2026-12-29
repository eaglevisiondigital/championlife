// No hosted keys, card data, external requests or provider connections.
import assert from 'node:assert/strict';
import {createHmac} from 'node:crypto';
import {mkdtemp,mkdir,readFile,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,dirname} from 'node:path';
import {pathToFileURL} from 'node:url';
import {names,historicalBundle as bundle,acceptanceAdapter} from './edge-package.mjs';
import {runtime,pin,form,gateway,organization,merchant,scoped} from './edge/runtime.mjs';
const tmp=await mkdtemp(join(tmpdir(),'gp-edges-'));
const url=pin.project+'/functions/v1/nmi-giving';
const origin=pin.origins[0];
const ids={organization_id:organization,form_id:form};
const fixture=new Map([['SUPABASE_URL',pin.project]]);
const payment='PAYMENTS_7FD20A07183940FBA8523A99DD2CBB1F_SANDBOX_V1';
const signature='PAYMENTS_7FD20A07183940FBA8523A99DD2CBB1F_SANDBOX_WEBHOOK_V1';
let calls=[], delivery, supportsDeferred=false;
async function mockFetch(path,{body}) {
  assert.equal(path,pin.project+'/rest/v1/rpc/nmi_giving_service');
  const {p_org,p_action}=JSON.parse(body);
  assert.equal(p_org,organization);
  calls.push(p_action);
  if(p_action==='form')return Response.json({available:false});
  if(p_action==='webhook_scope')return Response.json({merchant_reference:merchant,...(supportsDeferred?{deferred_sale:true}:{})});
  if(p_action==='webhook'){delivery=JSON.parse(body).p_payload;return Response.json({duplicate:true});}
  throw Error('Unexpected RPC');
}
try{
  const line={fund_id:organization.slice(0,-2)+'41',amount_minor:'125'};
  const checkout={...ids,action:'create',lines:[line],currency:'CAD',frequency:'monthly'};
  assert.equal(scoped(checkout),true);
  assert.equal(scoped({...checkout,currency:'USD',frequency:'once'}),true);
  for(const change of [{currency:'EUR'},{currency:undefined},{frequency:'weekly'},{starts_on:'2027-01-01'},
    {operation:'recurring_create'},{lines:[]},{lines:[line,{...line,fund_id:form}]},
    {frequency:'once',lines:[line,line]}, {lines:[{...line,currency:'USD'}]},
    {lines:[{...line,amount_minor:'-1'}]},{lines:[{...line,processor_id:'ccprocessora'}]}]) {
    assert.equal(scoped({...checkout,...change}),false);
  }
  const adapterPath='_shared/payments/nmi.mjs';
  const shared=await readFile(new URL('../../supabase/functions/'+adapterPath,import.meta.url),'utf8');
  for(const changed of [shared.replace('dup_seconds:900','dup_seconds:901'),shared+shared]){
    assert.throws(()=>acceptanceAdapter(changed),/Review changed NMI duplicate window/);
  }
  for(const name of names) {
    const {files}=bundle(name);
    const adapter=files.find(f=>f.name===adapterPath).content;
    const base=shared.replace('dup_seconds:900','dup_seconds:1200');
    if(name==='nmi-giving') {
      assert.match(adapter,/if \(op === "sale" && observeSale\)/);
      assert.equal(adapter.replace("import {saleProcessor} from '../../nmi-giving/query-auth.mjs';\n",'')
        .replace('fetcher = fetch, observeSale,','fetcher = fetch,')
        .replace("\n    if (['sale','refund','void'].includes(op) && result.processor_id) result.processor_id = saleProcessor(config, scope, result.processor_id);",'')
        .replace('\n    if (op === "sale" && observeSale) observeSale({http:res.status});','')
        .replace(/\n    if \(op === "sale" && observeSale\)[\s\S]*?\}\);/,''),base);
    } else assert.equal(adapter,base);
    for(const f of files){
      const out=join(tmp,name,f.name);
      await mkdir(dirname(out),{recursive:true});await writeFile(out,f.content);
    }
  }
  const load=slug=>import(pathToFileURL(join(tmp,slug,slug,'gateway.mjs')));
  const {createGivingHandler}=await load(names[0]);
  const {createGivingWebhook}=await load(names[1]);
  const request=(payload,from=origin,method='POST')=>{
    const {config,readSecret}=runtime(fixture);
    return createGivingHandler(config,mockFetch,readSecret)(new Request(url,{method,
      headers:{Origin:from},body:payload && JSON.stringify(payload)}));
  };
  const hook=(body='{}',gw=gateway,sig='')=>{
    const {config,readSecret}=runtime(fixture,true);
    return createGivingWebhook(config,mockFetch,readSecret)(new Request(url+'-webhook?organization='+organization+'&gateway='+gw,
      {method:'POST',body,headers:{'Webhook-Signature':sig}}));
  };
  const payload={...ids,action:'form'};
  assert.equal((await request(payload)).status,503);
  assert.equal((await request(undefined,origin,'OPTIONS')).status,204);
  assert.equal((await request(undefined,'https://example.invalid','OPTIONS')).status,503);
  assert.equal((await hook()).status,503);
  for(const k of ['SUPABASE_SERVICE_ROLE_KEY','SUPABASE_ANON_KEY',payment,signature,'NMI_GIVING_TURNSTILE_SECRET','NMI_GIVING_NETWORK_PEPPER']){
    fixture.set(k,'SYNTHETIC LOCAL FIXTURE ONLY - NO CREDENTIALS');
  }
  // Exercise the actual assembled adapter shared by both functions, with transport mocked.
  const {createNmiAdapter}=await import(pathToFileURL(join(tmp,'nmi-giving',adapterPath)));
  const {config,readSecret}=runtime(fixture);
  const scope={organization_id:organization,gateway_id:gateway,environment:'sandbox',provider:'nmi',
    secret_version:1,route_verified:true,processor_id:'fixture-processor',currency:'USD'};
  const sent=[];
  const adapter=createNmiAdapter({config:{...config,organization_id:organization,gateway_id:gateway},
    scope,readSecret,fetcher:async (path,init)=>{
      sent.push([path,JSON.parse(init.body)]);
      return Response.json({response:'1',id:'fixture-id',processor_id:scope.processor_id,amount:'1.00'});
    }});
  const charge={amount_minor:'100',method:{payment_token:'fixture-token'}};
  for(const [operation,endpoint] of [['sale','sale'],['authorize','auth']]){
    await adapter[operation]({...charge,order_reference:'fixture-order'});
    await adapter[operation](charge);
    const path='https://sandbox.nmi.com/api/v5/payments/'+endpoint;
    const body={amount:1,currency:'USD',processor_id:scope.processor_id,payment_details:charge.method,customer_receipt:false};
    assert.deepEqual(sent.splice(0),[
      [path,{...body,order_details:{order_id:'fixture-order'},dup_seconds:1200}],
      [path,body]
    ]);
  }
  console.log('PASS both TEST adapters use 1200 seconds for order-bound sales and authorizations only. Mock transport.');
  for(const [suffix,alias,number,wrong] of [['21','ccprocessora',8548094,8548095],['24','ccprocessorb',8548095,8548094]]) {
    const route={...scope,route_id:organization.slice(0,-2)+suffix,merchant_reference:merchant,processor_id:alias};
    const run=(echo,patch={},operation='sale')=>createNmiAdapter({
      config:{...config,organization_id:organization,gateway_id:gateway},scope:{...route,...patch},readSecret,
      fetcher:async()=>Response.json({response:'1',id:'fixture-id',processor_id:echo,
        amount:'1.00',customer_vault_id:'fixture-vault'})
    })[operation]({...charge,order_reference:'fixture-order',save_method:true});
    for(const echo of [alias,number,String(number)]) {
      const result=await run(echo);
      assert.equal(result.processor_id,alias);
      assert.equal(result.customer_reference,'fixture-vault');
    }
    for(const echo of [wrong,String(wrong),9999999,'unrecognized',undefined]) {
      await assert.rejects(run(echo),{category:'routing_error'});
    }
    for(const patch of [{merchant_reference:'other'},{merchant_reference:undefined},
        {route_id:organization},{route_id:organization.slice(0,-2)+(suffix==='21'?'24':'21')}]) {
      await assert.rejects(run(number,patch),{category:'routing_error'});
    }
    await assert.rejects(run(number,{},'authorize'),{category:'routing_error'});
  }
  console.log('PASS only pinned TEST sales retain customer references on matching numeric processor echoes. Wrong, unknown and unbound echoes rejected.');
  assert.equal(runtime(fixture).readSecret(signature),'');
  assert.equal(runtime(fixture).readSecret(payment.replace('V1','V2')),'');
  for(const k of [payment,signature,'NMI_GIVING_TURNSTILE_SECRET','NMI_GIVING_NETWORK_PEPPER']){
    const copy=new Map(fixture);copy.delete(k);assert.equal(runtime(copy).config.enabled,false);
  }
  assert.equal((await request(payload,'https://example.invalid')).status,503);
  for(const change of [{organization_id:gateway},{form_id:organization},{gateway_id:form},{frequency:'monthly'}]){
    assert.equal((await request({...payload,...change})).status,409);
  }
  assert.equal((await hook('{}',form)).status,409);
  assert.equal((await hook()).status,409);
  assert.deepEqual(calls,[]);
  const result=await request(payload);
  assert.equal(result.status,200);assert.equal((await result.json()).available,false);
  const signed=async (id,test,processor='ccprocessora',type='transaction.sale.success',extra={})=>{
    const raw=JSON.stringify({event_id:'fixture',event_type:type,
      event_body:{merchant:{id},transaction_id:'fixture-id',processor_id:processor,features:{is_test_mode:test},...extra}});
    const mac=createHmac('sha256',fixture.get(signature)).update('fixture.'+raw).digest('hex');
    return hook(raw,gateway,'t=fixture,s='+mac);
  };
  assert.equal((await signed('other',true)).status,409);
  assert.equal((await signed(merchant,false)).status,409);
  assert.equal((await signed(merchant,true,'fixture-processor')).status,409);
  assert.equal((await signed(merchant,true,9999999)).status,409);
  assert.deepEqual(calls,['form']);
  assert.equal((await signed(merchant,true)).status,200);
  assert.deepEqual(calls,['form','webhook_scope','webhook']);
  assert(!Object.hasOwn(delivery,'signed_sale')); // Prior SQL rejects unknown fields.
  supportsDeferred=true;
  assert.equal((await signed(merchant,true)).status,200);
  assert.equal(delivery.signed_sale,true);
  for(const [processor,type,extra] of [
    ['8548095','transaction.sale.success',{}],
    ['8548094','transaction.capture.success',{}],
    ['8548094','transaction.sale.failure',{}],
    ['8548094','transaction.sale.success',{subscription:{id:'recurring-fixture'}}]
  ]){
    assert.equal((await signed(merchant,true,processor,type,extra)).status,200);
    assert(!Object.hasOwn(delivery,'signed_sale'));
  }
  console.log('PASS only a signed Online TEST sale success can request deferred confirmation.');
  fixture.set('SUPABASE_URL','https://example.invalid');
  assert.equal((await request(payload)).status,503);assert.equal((await hook()).status,503);
  assert.equal(runtime(fixture).readSecret(payment),'');
  console.log('PASS closed by default, restricted origins, organization, form, gateway, secret names, signed TEST delivery, wrong project and merchant. Mock transport only.');
} finally {await rm(tmp,{recursive:true,force:true});}
