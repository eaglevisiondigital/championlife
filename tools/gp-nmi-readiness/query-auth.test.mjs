// In-memory only. Use assembled TEST code with a synthetic key. Never print field values.
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {mkdtemp,mkdir,writeFile,rm} from 'node:fs/promises';
import {join,dirname} from 'node:path';
import {tmpdir} from 'node:os';
import {pathToFileURL} from 'node:url';
import {historicalBundle as bundle,acceptanceQuery} from './edge-package.mjs';
import {merchant,organization,gateway,pin} from './edge/runtime.mjs';
const root=await mkdtemp(join(tmpdir(),'gp-237-wire-'));
const audit=[];
const scope={organization_id:organization,gateway_id:gateway,merchant_reference:merchant,
  environment:'sandbox',provider:'nmi',processor_id:'ccprocessora',currency:'USD',secret_version:1};
const config={project:pin.project,acceptance_pin:pin,organization_id:organization,gateway_id:gateway,enabled:true};
const fixture=randomUUID()+'+% &=$#';
globalThis.fetch=()=>{throw Error('No network allowed')};
try{
  for (const name of ['nmi-giving','nmi-giving-webhook']) {
    for (const f of bundle(name).files) {
      const path=join(root,name,f.name);
      await mkdir(dirname(path),{recursive:true});
      await writeFile(path,f.content);
    }
    let task,fields,called=0;
    const test=async (label,params,fn)=>{
      task=label;
      fields=['security_key','page_number','result_limit',...params].sort();
      called=0;
      await fn();
      assert.equal(called,1,task);
    };
    const transport={config,scope,readSecret:n=>{
      assert.equal(n,'GP_GIVING_1376550_QUERY_SECURITY_KEY');
      return fixture;
    },fetcher:async(url,init)=>{
      assert.equal(url,'https://sandbox.nmi.com/api/query.php');
      assert.equal(init.method,'POST');
      assert.equal(init.redirect,'error');
      assert.deepEqual([...new Headers(init.headers).keys()].sort(),['accept','content-type']);
      assert.ok(init.body instanceof URLSearchParams);
      assert.deepEqual([...init.body.keys()].sort(),fields);
      const decoded=new URLSearchParams(init.body.toString());
      assert.equal(decoded.get('security_key'),fixture);
      assert.equal(decoded.has('username') || decoded.has('password') || decoded.has('api_key'),false);
      assert.equal(decoded.get('page_number'),'0');
      assert.equal(decoded.get('result_limit'),task==='readiness'?'2':'100');
      assert.equal(url.includes(fixture),false);
      called++;
      audit.push({name,task,fields});
      return new Response('<nm_response></nm_response>');
    }};
    const source=async file=>import(pathToFileURL(join(root,name,file)));
    const {runtime,queryBinding}=await source(name+'/runtime.mjs');
    const {queryBody}=await source(name+'/query-auth.mjs');
    const {confirmSale}=await source(name+'/confirmation.mjs');
    const env=new Map([['SUPABASE_URL',pin.project],[queryBinding,fixture]]);
    assert.equal(runtime(env,name==='nmi-giving-webhook').readSecret(queryBinding),fixture);
    env.set('SUPABASE_URL','https://other.invalid');
    assert.equal(runtime(env,true).readSecret(queryBinding),'');
    let reads=0;
    const make=(patch,params)=>queryBody({...config,...patch},scope,()=>{reads++;return fixture},params,'2','0');
    for(const patch of [{enabled:false},{project:'https://other.invalid'},{acceptance_pin:null},
      {organization_id:gateway},{gateway_id:organization}])assert.throws(()=>make(patch,{order_id:'x'}));
    for(const field of ['security_key','username','password','api_key','transaction_id,unexpected']){
      assert.throws(()=>make({},{order_id:'x',[field]:'x'}));
    }
    assert.equal(reads,0);
    let tried=0;
    const dispatch={order_reference:randomUUID(),amount_minor:'100'};
    for(const key of [undefined,'','short',' '+fixture,fixture+'\n',fixture+'\x00', 'x'.repeat(513)]){
      const out=await confirmSale({...transport,readSecret:n=>n===queryBinding?key:fixture,
        fetcher:async()=>{tried++;throw Error()}},dispatch);
      assert.equal(out.category,'configuration_error');
    }
    assert.equal(tried,0);
    for (const [status,body] of [[200,'User not found REFID:synthetic'],
      [200,'<nm_response><error_response>Invalid security key</error_response></nm_response>'],
      [401,''],[403,'']]) {
      let attempts=0;
      const out=await confirmSale({...transport,fetcher:async()=>{attempts++;return new Response(body,{status})}},
        dispatch,undefined,async()=>assert.fail('denied request repeated'));
      assert.equal(attempts,1);
      assert.equal(out.category,'query_access_denied');
      assert.equal(out.authoritative,false);
    }
    if(name==='nmi-giving'){
      const {checkConfirmation}=await source('nmi-giving/confirmation.mjs');
      await test('readiness',['order_id'],async()=>assert.equal(await checkConfirmation(transport),true));
    }
    const {createNmiQuery}=await source('_shared/payments/nmi-query.mjs');
    const q=createNmiQuery(transport);
    await test('order',['order_id'],()=>q.transaction({order_reference:randomUUID()}));
    await test('transaction',['transaction_id'],()=>q.transaction({transaction_reference:'offline_fixture'}));
    await test('batch',['condition','start_date','end_date'],()=>q.batch({batch_reference:'offline',date:'2026-12-22'}));
    let requests=0;
    const handler=(overrides={},xml='<nm_response/>')=>createNmiQuery({...transport,scope:{...scope,...overrides},
      fetcher:async()=>{requests++;return new Response(xml)}});
    const batch={batch_reference:'offline',date:'2026-12-22'};
    for(const change of [{merchant_reference:'other'},{merchant_reference:undefined},{provider:'other'},
                         {secret_version:2},{gateway_id:randomUUID()},{environment:'live'}]) {
      await assert.rejects(handler(change).transaction({order_reference:randomUUID()}));
    }
    await assert.rejects(handler({merchant_reference:undefined,route_verified:true,route_id:randomUUID()}).batch(batch));
    assert.equal(requests,0);
    for (const bad of ['<error_response>User not found</error_response>','<error_message/>','<unknown/>']) {
      await assert.rejects(handler({},'<nm_response>'+bad+'</nm_response>').batch(batch));
    }
    const verified={merchant_reference:undefined,route_verified:true,route_id:organization.slice(0,-2)+'21'};
    assert.equal((await handler(verified).batch(batch)).items.length,0);
    const before=requests;
    await assert.rejects(handler({...verified,processor_id:'ccprocessorb'}).batch(batch));
    assert.equal(requests,before);
    assert.equal((await handler({...verified,processor_id:'ccprocessorb',
      route_id:organization.slice(0,-2)+'24'}).batch(batch)).items.length,0);
    const r=randomUUID();
    const numeric='<nm_response><transaction><transaction_id>TEST_001</transaction_id><order_id>'+r+'</order_id>'+
      '<amount>5.00</amount><processor_id>8548094</processor_id><currency>USD</currency><condition>complete</condition>'+
      '</transaction></nm_response>';
    const row=await handler({},numeric).transaction({order_reference:r});
    assert.equal(row.processor_id,'ccprocessora');
    assert.equal(row.status,'settled');
    await assert.rejects(handler({},numeric.replace('8548094','8548095')).transaction({order_reference:r}));
    // Exercise the assembled environment reader as well as the adapter. A valid
    // payment binding must never make a missing Query binding usable.
    const payment='PAYMENTS_7FD20A07183940FBA8523A99DD2CBB1F_SANDBOX_V1';
    env.set('SUPABASE_URL',pin.project);
    for(const key of [payment,payment.replace('_V1','_WEBHOOK_V1'),'NMI_GIVING_TURNSTILE_SECRET',
      'NMI_GIVING_NETWORK_PEPPER','GP_GIVING_1376550_QUERY_USERNAME','GP_GIVING_1376550_QUERY_PASSWORD']){
      env.set(key,randomUUID());
    }
    let sends=0;
    const lookup=async()=>{
      const rt=runtime(env,name==='nmi-giving-webhook');
      const query=createNmiQuery({...rt,scope,
        config:{...rt.config,organization_id:organization,gateway_id:gateway},
        fetcher:async(url,init)=>{
          sends++;
          assert.equal(url,'https://sandbox.nmi.com/api/query.php');
          assert.deepEqual([...init.body.keys()].sort(),['page_number','result_limit','security_key','transaction_id']);
          assert.equal(init.body.get('transaction_id'),'TEST_001');
          assert.equal(init.body.get('security_key'),fixture);
          return new Response(numeric);
        }});
      return query.transaction({transaction_reference:'TEST_001'});
    };
    assert.equal((await lookup()).authoritative,true);
    env.delete(queryBinding);
    await assert.rejects(lookup());
    assert.equal(sends,1);
    assert.throws(()=>acceptanceQuery('',name),/Review changed/);
  }
  assert.equal(audit.length,7);
  console.log('PASS 7 TEST Query request shapes, dedicated security_key only, 20 scope/field and 14 key refusals, 8 authentication denials with no retry. No network.');
}finally{await rm(root,{recursive:true,force:true})}
