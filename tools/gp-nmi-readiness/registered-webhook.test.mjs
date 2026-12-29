// Runs the exact acceptance artifact offline. Never reads the process environment.
import assert from 'node:assert/strict';
import {createHash,createHmac,randomBytes,randomUUID} from 'node:crypto';
import {mkdtemp,mkdir,writeFile,rm} from 'node:fs/promises';
import {dirname,join} from 'node:path';
import {tmpdir} from 'node:os';
import {pathToFileURL} from 'node:url';
import {bundle,digest} from './edge-package.mjs';

const slug='nmi-giving-webhook', pack=bundle(slug);
assert.equal(pack.verify_jwt,false);
assert.equal(pack.entrypoint_path,slug+'/index.ts');
assert.ok(pack.files.every(f=>!f.content.includes('1376550')));
const base=await mkdtemp(join(tmpdir(),'gp-registered-'));
try {
  for(const f of pack.files) {
    const file=join(base,f.name);
    await mkdir(dirname(file),{recursive:true});
    await writeFile(file,f.content);
  }
  const {project,createGivingWebhook}=await import(pathToFileURL(join(base,slug,'gateway.mjs')));
  const org='4e248565-53a4-4d16-a63a-bbbb88369100', gateway='4e248565-53a4-4d16-a63a-bbbb88369101';
  const registered=project+'/functions/v1/'+slug+'?organization=7fd20a07-1839-40fb-a852-3a99dd2cbb10&gateway=7fd20a07-1839-40fb-a852-3a99dd2cbb1f';
  const direct=project+'/functions/v1/'+slug+'?gateway='+gateway+'&organization='+org;
  const key=randomBytes(32).toString('hex'),sig='GP_GIVING_1370202_TEST_MODE_WEBHOOK_SIGNING_KEY';
  const env=new Map([['SUPABASE_URL',project],['SUPABASE_SERVICE_ROLE_KEY','local-only'],[sig,key]]);
  const canonical=new Map(), expected=new Map();
  let owner='1370202', mutations=0, mode='ok', calls=0, invalid=0, replay=0, successful=0;
  const receive=createGivingWebhook(env, async (url,init)=>{
    calls++;
    assert.equal(url,project+'/rest/v1/rpc/nmi_giving_service');
    assert.equal(init.redirect,'error');
    const {p_action:action,p_org,p_payload:p}=JSON.parse(init.body);
    assert.equal(p_org,org);
    assert.equal(p.gateway_id,gateway);
    if(action==='webhook_scope') {
      assert.deepEqual(Object.keys(p),['gateway_id']);
      if(mode==='unavailable')return new Response(null,{status:503});
      return Response.json({merchant_reference:owner});
    }
    assert.equal(action,'webhook');
    assert.equal(p.merchant_reference,'1370202');
    assert.deepEqual(Object.keys(p).sort(),['digest','event_id','gateway_id','kind','merchant_reference','processor_id','provider_reference','status']);
    assert.equal(p.digest,expected.get(p.event_id));
    if(mode==='conflict')return new Response(null,{status:409});
    if(mode==='bad')return Response.json({accepted:false});
    if(canonical.has(p.event_id))return Response.json({duplicate:true});
    canonical.set(p.event_id,p);
    mutations++;
    return Response.json({accepted:true,financial_posting:false,unmatched:true});
  });
  function body(processor='8494014',action='sale'){
    return {event_id:randomUUID(),event_type:'transaction.'+action+'.success',event_body:{
      transaction_id:'GP_TEST_'+randomUUID(),merchant:{id:'1370202'},features:{is_test_mode:true},
      processor_id:processor,action:{response_code:'100',success:true}}};
  }
  function request(event,{url=registered,secret=key,sign=true,tail=''}={}){
    const nonce=randomUUID(),raw=typeof event==='string'?event:JSON.stringify(event);
    const mac=createHmac('sha256',secret).update(nonce+'.'+raw).digest('hex');
    const headers={'content-type':'application/json'};
    if(sign)headers['Webhook-Signature']='t='+nonce+',s='+mac;
    return new Request(url,{method:'POST',headers,body:raw+tail});
  }
  const hash=x=>createHash('sha256').update(x).digest('hex');
  for(const proc of ['8494014',8494089,'8494077',8494076]){
    for(const [action,status] of [['sale','captured'],['refund','refunded'],['void','voided']]){
      const e=body(proc,action);
      const raw=' '+JSON.stringify(e)+'\n';
      expected.set(e.event_id,hash(raw));
      const response=await receive(request(raw));
      assert.equal(response.status,200);
      assert.deepEqual(await response.json(),{accepted:true,duplicate:false,disposition:'unmatched'});
      assert.equal(canonical.get(e.event_id).status,status);
      assert.equal(canonical.get(e.event_id).processor_id,String(proc));
      successful++;
      for(const url of [registered,direct]){
        const duplicate=await receive(request(raw,{url}));
        assert.deepEqual(await duplicate.json(),{accepted:true,duplicate:true});
        replay++;
      }
    }
  }
  assert.equal(mutations,12);
  async function refuse(event,status,opts={},scopeReads=0){
    const before=calls;
    const result=await receive(request(event,opts));
    assert.equal(result.status,status);
    assert.equal((await result.json()).accepted,false);
    assert.equal(calls-before,scopeReads);
    assert.equal(mutations,12);
    invalid++;
  }
  for(const url of [registered+'&gateway='+gateway,registered+'&organization='+org,registered+'&x=1',
    registered.replace('bb1f','bb19'),direct.replace(org,randomUUID()),direct.replace(gateway,randomUUID()),
    direct.replace(slug,'nmi-giving'),direct.split('?')[0]])await refuse(body(),404,{url});
  for(const opts of [{sign:false},{secret:'wrong-signature-test'},{tail:' '}])await refuse(body(),400,opts);
  for(const patch of [{features:{is_test_mode:false}},{features:{}},{is_test_mode:false},
    {merchant_id:'1376550'},{processor_id:'8548094'},{processor_id:['8494014']},{action:{processor_id:8494089}},
    {subscription:{id:'unexpected'}},{action:{success:false}},{action:{action_type:'void'}},{card_number:'0000000000000000'}]){
    const e=body();Object.assign(e.event_body,patch);await refuse(e,400);
  }
  const wrong=body();wrong.event_body.merchant.id='1376550';await refuse(wrong,409,{},1);
  await refuse(body('8494014','capture'),400);
  await refuse('{"event_id":"duplicate",'+JSON.stringify(body()).slice(1),400);
  const valid=body();expected.set(valid.event_id,hash(JSON.stringify(valid)));
  owner='1376550';await refuse(valid,409,{},1);owner='1370202';
  mode='unavailable';await refuse(valid,503,{},1);
  mode='bad';await refuse(valid,503,{},2);
  mode='conflict';await refuse(valid,409,{},2);mode='ok';
  env.delete(sig);await refuse(valid,503);env.set(sig,key);
  env.set('SUPABASE_URL','https://example.invalid');await refuse(valid,503);
  console.log(JSON.stringify({artifact:digest(pack.files),processors:4,successful,replay,invalid,mutations,
     networkCalls:0,mode:'offline signed fixtures with in-memory giving RPC'}));
} finally {await rm(base,{recursive:true,force:true});}
