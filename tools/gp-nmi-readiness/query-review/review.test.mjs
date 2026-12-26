// Review only. Assemble disposable trees, never edit the checkout or use Deno.env.
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {mkdtempSync,mkdirSync,readFileSync,writeFileSync,rmSync,copyFileSync} from 'node:fs';
import {join,dirname} from 'node:path';
import {tmpdir} from 'node:os';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {names,bundle,digest} from '../edge-package.mjs';

const baseline={
  'nmi-giving': 'ca2a6e7bea365d29ea675fe8d4320de3a4095532c646c191fd507d22dce9614b',
  'nmi-giving-webhook': 'b18680939e4e5a80b24731a7198a9eab0f729fd5c76591ef278802f43c6da928'
};
const reviewed={
  'nmi-giving':'363ba28684132949bb68b051eff62beaba5b680cb20e3b391f2a8a32ef3abe27',
  'nmi-giving-webhook':'c5132f062d00b9d44b04bf9e1849f879a0de305d4e53c973d911d4f9f8dff3c1'
};
const projectRoot=fileURLToPath(new URL('../../../',import.meta.url));
const tmp=mkdtempSync(join(tmpdir(),'gp-query-review-'));
const source=join(tmp,'copy');
const patch=fileURLToPath(new URL('merchant-query.patch',import.meta.url));
const base='tools/gp-nmi-readiness/';
const entry=pathToFileURL(join(source,base,'edge-package.mjs'));
const files=[base+'edge-package.mjs',
  ...['adjustment.mjs','confirmation.mjs','donor.ts','handle.mjs','orders.mjs','query-auth.mjs',
    'receiver.ts','runtime.mjs','strict.mjs','webhook.mjs'].map(n=>base+'edge/'+n),
  'supabase/functions/nmi-giving/gateway.mjs',
  ...['acceptance-pin','nmi','providers','nmi-executor','nmi-executor-batch','nmi-query']
    .map(n=>'supabase/functions/_shared/payments/'+n+'.mjs')];
const apply=(...args)=>execFileSync('git',['apply','--no-index','--whitespace=error',...args,patch],
  {cwd:source,stdio:'pipe'});
const tally={};
function count(key){tally[key]=(tally[key]??0)+1;}
let unexpected=0;
globalThis.fetch=()=>{unexpected++;throw Error('Network forbidden')};
const warnings=[];
const warn=console.warn;
console.warn=(...args)=>warnings.push(args);
const username='GP_GIVING_1376550_QUERY_USERNAME', password='GP_GIVING_1376550_QUERY_PASSWORD';
const payment='PAYMENTS_7FD20A07183940FBA8523A99DD2CBB1F_SANDBOX_V1';
const signature=payment.replace('_V1','_WEBHOOK_V1');
const user='fixture+'+randomUUID(), pass='  &=%+#'+randomUUID()+'  ';
const marker=randomUUID();
const order=randomUUID(), tx='TEST_'+randomUUID();
const empty='<nm_response/>';
const batch={date:'2026-12-22',batch_reference:'fixture'};
const denied='<nm_response><error_response>User not found '+marker+'</error_response></nm_response>';

async function exercise(pkg,stage){
  const name=pkg.name, receiver=name==='nmi-giving-webhook';
  const working=join(tmp,stage,name);
  for(const f of pkg.files){
    const dest=join(working,f.name);
    mkdirSync(dirname(dest),{recursive:true});
    writeFileSync(dest,f.content);
  }
  const module=path=>import(pathToFileURL(join(working,path)));
  const {runtime,pin,merchant,organization,gateway,form}=await module(name+'/runtime.mjs');
  const {checkConfirmation,confirmSale}=await module(name+'/confirmation.mjs');
  const {createNmiQuery}=await module('_shared/payments/nmi-query.mjs');
  const scope={organization_id:organization,gateway_id:gateway,merchant_reference:merchant,
    environment:'sandbox',provider:'nmi',processor_id:'ccprocessora',currency:'USD',secret_version:1};
  const env=new Map([['SUPABASE_URL',pin.project],['SUPABASE_SERVICE_ROLE_KEY',randomUUID()],
    ['SUPABASE_ANON_KEY',randomUUID()],['NMI_GIVING_NETWORK_PEPPER',randomUUID()],
    ['NMI_GIVING_TURNSTILE_SECRET',randomUUID()],[payment,randomUUID()],[signature,randomUUID()],
    [username,user],[password,pass]]);
  const seen=[];
  let thrown;
  function context(overrides={}){
    const r=runtime({has:n=>env.has(n),get:n=>{
      seen.push(n);
      if(thrown===n)throw Error(marker);
      return env.get(n);
    }},receiver);
    const config={...r.config,organization_id:organization,gateway_id:gateway,...overrides};
    assert.equal(r.readSecret(payment),env.get(payment));
    assert.equal(r.readSecret(signature),receiver?env.get(signature):'');
    assert.equal(r.readSecret('UNRELATED_NAME'),'');
    seen.length=0;
    return {...r,config,scope,fetcher};
  }
  let reply, requests, waits, rpc;
  function reset(body=empty,status=200){
    reply={body,status}; requests=[]; waits=0; rpc=0; seen.length=0;
  }
  async function fetcher(url,init){
    requests.push({url,init});
    return new Response(reply.body,{status:reply.status});
  }
  function checkRequest(key,limit){
    assert.equal(requests.length,1);
    const [{url,init}]=requests;
    assert.equal(url,'https://sandbox.nmi.com/api/query.php');
    assert.equal(init.method,'POST');
    assert.equal(init.redirect,'error');
    assert.deepEqual([...new Headers(init.headers).keys()].sort(),['accept','content-type']);
    const fields=new URLSearchParams(init.body.toString());
    assert.deepEqual([...fields.keys()].sort(),['username','password','page_number','result_limit',...key].sort());
    assert.equal(fields.get('page_number'),'0');
    assert.equal(fields.get('result_limit'),limit);
    if(stage==='candidate'){
      assert.deepEqual(seen,[username,password]);
      assert.ok(fields.get('username')===user && fields.get('password')===pass);
      assert.ok(!fields.toString().includes(env.get(payment)));
    }else{
      assert.deepEqual(seen,[payment]);
      assert.ok(fields.get('username')==='api_key' && fields.get('password')===env.get(payment));
    }
  }
  const dispatch={order_reference:order,amount_minor:'500'};
  const transport=context();
  const actions=[
    ['ready',['order_id'],'2',c=>checkConfirmation(c)],
    ['sale',['transaction_id'],'2',c=>confirmSale(c,dispatch,tx,async()=>{waits++})],
    ['order',['order_id'],'100',c=>createNmiQuery(c).transaction({order_reference:order})],
    ['transaction',['transaction_id'],'100',c=>createNmiQuery(c).transaction({transaction_reference:tx})],
    ['adjustment',['transaction_id'],'100',c=>createNmiQuery(c).transaction({transaction_reference:tx,adjustment:true})],
    ['batch',['condition','start_date','end_date'],'100',c=>createNmiQuery(c).batch(batch)]
  ];
  const xml=currency=>'<nm_response><transaction><order_id>'+order+'</order_id><transaction_id>'+tx+
    '</transaction_id><amount>5.00</amount><currency>'+currency+'</currency><processor_id>8548094</processor_id>'+
    '<condition>complete</condition><action><action_type>sale</action_type><success>1</success>'+
    '<amount>5.00</amount></action></transaction></nm_response>';
  for(const currency of ['USD','CAD']){
    for(const [kind,keys,limit,invoke] of actions){
      reset(['ready','batch'].includes(kind)?empty:xml(currency));
      const result=await invoke({...transport,scope:{...scope,currency}});
      if(kind==='ready')assert.equal(result,true);
      else if(kind==='batch')assert.equal(result.complete,true);
      else{
        assert.equal(result.status,'settled');
        assert.equal(result.currency,currency);
        assert.equal(result.authoritative,true);
        assert.equal(result.provider_reference,tx);
      }
      checkRequest(keys,limit);
      count(stage+'_'+currency);
    }
  }
  if(stage!=='candidate')return;
  async function checkStop(category,kind,invoke,c){
    if(kind==='ready')assert.equal(await invoke(c),false);
    else if(kind==='sale'){
      const result=await invoke(c);
      assert.deepEqual(result,{status:'review',authoritative:false,category});
    }else await assert.rejects(invoke(c),e=>!String(e).includes(marker));
    assert.equal(waits,0);
  }
  // A valid synthetic payment credential remains available throughout, including refusals.
  for(const [label,change] of [
    ['missing',()=>env.delete(username)],['missing',()=>env.delete(password)],
    ['missing',()=>{env.delete(username);env.delete(password)}],
    ['malformed',()=>env.set(username,'api_key')],['malformed',()=>env.set(username,'API_KEY')],
    ['malformed',()=>env.set(username,' ')],['malformed',()=>env.set(password,'')],
    ['malformed',()=>env.set(password,'x\nx')],['malformed',()=>{thrown=password}]
  ]){
    change();
    const c=context();
    assert.ok(c.config.enabled);
    for(const [kind,,,invoke] of actions){
      reset();
      await checkStop('configuration_error',kind,invoke,c);
      assert.equal(requests.length,0);
      assert.deepEqual(seen,[username,password]);
      count(label);
    }
    env.set(username,user);env.set(password,pass);thrown=undefined;
  }
  for(const [status,body] of [[401,empty],[403,empty],[200,denied],[200,'User not found'],
    [200,'<nm_response><error_message>Invalid password</error_message></nm_response>'],
    [200,'<nm_response><error>Permission denied</error></nm_response>']]){
    for(const [kind,keys,limit,invoke] of actions){
      reset(body,status);
      await checkStop('query_access_denied',kind,invoke,transport);
      checkRequest(keys,limit);
      count('authenticationStop');
    }
  }
  // Only a pinned server-side batch route may omit merchant_reference.
  for(const [key,value] of Object.entries({gateway_id:randomUUID(),organization_id:randomUUID(),
    provider:'other',environment:'live',merchant_reference:'1370202',secret_version:2})){
    reset();
    await assert.rejects(createNmiQuery({...transport,scope:{...scope,[key]:value}}).transaction({transaction_reference:tx}));
    assert.deepEqual([requests.length,seen.length],[0,0]);count('scope');
  }
  for(const override of [{enabled:false},{acceptance_pin:null},{project:'https://example.invalid'},
    {organization_id:randomUUID()},{gateway_id:randomUUID()}]){
    reset();
    await assert.rejects(createNmiQuery(context(override)).transaction({transaction_reference:tx}));
    assert.deepEqual([requests.length,seen.length],[0,0]);count('scope');
  }
  const route={...scope,merchant_reference:undefined,route_verified:true,route_id:organization.slice(0,-2)+'21'};
  reset();
  await assert.rejects(createNmiQuery({...transport,scope:route}).transaction({transaction_reference:tx}));
  await assert.rejects(createNmiQuery({...transport,scope:{...route,route_verified:false}}).batch(batch));
  assert.deepEqual([requests.length,seen.length],[0,0]);
  assert.equal((await createNmiQuery({...transport,scope:route}).batch(batch)).complete,true);
  checkRequest(['condition','start_date','end_date'],'100');count('verifiedBatch');
  if(!receiver){
    const {createGivingHandler}=await module(name+'/gateway.mjs');
    const {executeOrder}=await module(name+'/orders.mjs');
    const origin=pin.origins[0];
    for(const missing of [false,true]){
      if(missing)env.delete(password);
      const ctx=context();
      const handler=createGivingHandler(ctx.config,async(url,init)=>{
        if(url==='https://challenges.cloudflare.com/turnstile/v0/siteverify')
          return Response.json({success:true,action:'nmi_giving',hostname:new URL(origin).hostname});
        if(url.startsWith(pin.project)){rpc++;throw Error('Session write forbidden')}
        return fetcher(url,init);
      },ctx.readSecret);
      reset(denied);
      const request=new Request('https://example.invalid/',{method:'POST',headers:{Origin:origin,
        'CF-Connecting-IP':'192.0.2.10','Content-Type':'application/json'},body:JSON.stringify({
          action:'create',organization_id:organization,form_id:form,capability:'a'.repeat(64),
          request_key:randomUUID(),challenge_token:'fixture',frequency:'once',currency:'USD',
          lines:[{fund_id:randomUUID(),amount_minor:'500'}]})});
      const body=await (await handler(request)).json();
      assert.equal(body.status,'confirmation_unavailable');
      assert.equal(body.retry_automatically,false);
      assert.deepEqual([rpc,requests.length],[0,missing?0:1]);count('createHeld');
      reset(denied);
      const result=await executeOrder({...ctx,rpc:()=>{rpc++;throw Error('Preparation forbidden')}},
        {capability_hash:'fixture',save_method:false},'synthetic_only');
      assert.equal(result.status,'confirmation_unavailable');
      assert.equal(result.retry_automatically,false);
      assert.deepEqual([rpc,requests.length],[0,missing?0:1]);count('prepareHeld');
      env.set(password,pass);
    }
  }
}

try{
  for(const path of files){
    const target=join(source,path);
    mkdirSync(dirname(target),{recursive:true});
    copyFileSync(join(projectRoot,path),target);
  }
  const initial=names.map(bundle);
  for(const pkg of initial)assert.equal(digest(pkg.files),baseline[pkg.name],'Baseline changed. Hold for review.');
  apply('--check');
  apply();
  assert.throws(()=>apply('--check'));
  const candidate=await import(entry.href+'?review');
  const candidateHashes={};
  for(const old of initial){
    const pkg=candidate.bundle(old.name);
    candidateHashes[pkg.name]=digest(pkg.files);
    assert.deepEqual(pkg.files.filter((f,i)=>f.content!==old.files[i].content).map(f=>f.name).sort(),
      [pkg.name+'/query-auth.mjs',pkg.name+'/runtime.mjs',pkg.name+'/confirmation.mjs','_shared/payments/nmi-query.mjs'].sort());
    await exercise(pkg,'candidate');
  }
  assert.deepEqual(candidateHashes,reviewed);
  apply('--reverse','--check');
  apply('--reverse');
  assert.throws(()=>apply('--reverse','--check'));
  for(const path of files)assert.deepEqual(readFileSync(join(source,path)),readFileSync(join(projectRoot,path)));
  const restored=await import(entry.href+'?restored');
  for(const old of initial){
    const pkg=restored.bundle(old.name);
    assert.deepEqual(pkg,old);
    await exercise(pkg,'rollback');
    tally['restored_'+old.name]=pkg.files.length;
  }
  assert.ok(warnings.every(([msg,reason,...other])=>msg==='TEST confirmation check' &&
    ['query_access_denied','configuration_error'].includes(reason) && !other.length));
  assert.equal(unexpected,0);
  console.log(JSON.stringify({tally,unexpected,baseline,candidateHashes},null,2));
}finally{
  console.warn=warn;
  rmSync(tmp,{recursive:true,force:true});
}
