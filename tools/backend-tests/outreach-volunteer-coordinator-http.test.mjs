import assert from 'node:assert/strict';
import {randomUUID as uuid,webcrypto} from 'node:crypto';
import {createCoordinatorWorkerHandler,coordinatorSender,coordinatorRpc,runCoordinatorNotification,sha256} from '../../supabase/functions/outreach-volunteer-coordinator-worker/worker.mjs';
if(!globalThis.crypto)globalThis.crypto=webcrypto;
let checks=0;const ok=(value,message)=>{assert.ok(value,message);checks++;console.log('PASS '+message)};
const config={url:'https://abcdefghijklmnopqrst.supabase.co',serviceKey:'synthetic-server-key',resendKey:'synthetic-provider-key'},token='a'.repeat(64),digest=await sha256(token);
const id=uuid(),lease=uuid(),attempt=uuid(),provider=uuid(),payload=JSON.stringify({from:'SOWGO Outreach <outreach@auth.championlifefwb.com>',to:['coordinator@example.test'],subject:'Synthetic application',text:'Synthetic private answers'}),payloadDigest=await sha256(payload);
let calls=[],sends=[],authorized=true,state='pending';
const rpc=async(action,noticeId,leaseId,data)=>{
 calls.push({action,id:noticeId,lease:leaseId,data});
 if(action==='authorize')return {authorized:authorized&&data.digest===digest&&data.project_url===config.url};
 if(action==='claim')return state==='pending'?{state:'leased',id,lease,key:'outreach-volunteer-coordinator-v1/'+id,digest:payloadDigest}:{state:'empty'};
 if(action==='start'){state='sending';return {state:'sending',attempt_id:attempt,payload_json:payload,digest:payloadDigest,key:'outreach-volunteer-coordinator-v1/'+id}}
 if(action==='result'){state=data.state;return {state}}
 throw Error('Unexpected operation');
};
const send=async(body,key)=>{sends.push({body,key});return {state:'accepted',provider_id:provider}};
const request=({body='{}',method='POST',authorization='Bearer '+token,headers={}}={})=>new Request('https://worker.example.test/function',{method,headers:{authorization,'Content-Type':'application/json',...headers},...(method==='GET'?{}:{body})});
const run=async(input={},cfg=config)=>{calls=[];sends=[];const response=await createCoordinatorWorkerHandler(cfg,{rpc,send})(request(input));return {status:response.status,body:await response.json(),headers:response.headers}};
for(const authorization of ['', 'Bearer public-key','Bearer '+token.toUpperCase(),'Bearer '+token+'extra']){
 const result=await run({authorization});ok(result.status===403&&calls.length===0&&sends.length===0,'malformed or public bearer cannot reach database claim');
}
let result=await run({authorization:'Bearer '+'b'.repeat(64)});
ok(result.status===403&&calls.length===1&&calls[0].action==='authorize'&&sends.length===0,'wrong formatted token performs only digest authorization, never claim/send');
ok(!JSON.stringify(calls).includes(token)&&calls[0].data.digest===await sha256('b'.repeat(64)),'only token SHA256 and server project URL cross database API');
authorized=false;result=await run();ok(result.status===403&&calls.length===1,'disabled or rotated DB token stops worker before claim');authorized=true;
for(const body of ['null','[]','{"application_id":"'+uuid()+'"}','{"recipient":"attacker@example.test"}','{"project_url":"https://attacker.example"}','{"__proto__":{}}','x'.repeat(1025),'{bad']){
 result=await run({body});ok(result.status===400&&calls.length===0&&sends.length===0,'worker rejects malformed/oversized/caller-target body before database or provider');
}
result=await run({method:'GET'});ok(result.status===405&&calls.length===0,'non-POST requests rejected');
result=await run({headers:{'Content-Type':'text/plain'}});ok(result.status===415&&calls.length===0,'wrong media type rejected');
for(const patch of [{url:'http://invalid.example'},{serviceKey:''},{resendKey:''}]){
 result=await run({}, {...config,...patch});ok(result.status===503&&calls.length===0,'missing/invalid server configuration fails closed');
}
state='pending';result=await run();
ok(result.status===200&&result.body.counts.accepted===1&&sends.length===1,'valid dedicated token processes one due notification');
ok(calls[0].action==='authorize'&&calls[1].action==='claim'&&calls[2].action==='start'&&calls[3].action==='result','authorization and committed start precede provider-result acknowledgement');
ok(sends[0].body===payload&&sends[0].key==='outreach-volunteer-coordinator-v1/'+id,'HTTP worker sends exact frozen bytes and stable key');
const responseText=JSON.stringify(result.body);
ok(![id,lease,attempt,provider,'coordinator@example.test','Synthetic private answers',token].some(value=>responseText.includes(value)),'worker response exposes counts only, no applicant, recipient, secret or provider internals');
ok(result.headers.get('cache-control')==='no-store'&&!result.headers.has('access-control-allow-origin'),'worker response is not cached or exposed as a browser API');
result=await run();ok(sends.length===0,'already accepted work is not sent again');

let providerRequest;
const sender=coordinatorSender(config,async(url,options)=>{providerRequest={url,options};return Response.json({id:provider})});
assert.deepEqual(await sender(payload,'stable-test-key'),{state:'accepted',provider_id:provider});
ok(providerRequest.url==='https://api.resend.com/emails'&&providerRequest.options.body===payload&&providerRequest.options.headers['Idempotency-Key']==='stable-test-key','sender uses fixed provider URL, raw frozen body and original key');
for(const [status,value,expected] of [[429,{name:'rate_limit_exceeded'},'retry'],[503,{},'retry'],[408,{},'retry'],[409,{name:'concurrent_idempotent_requests'},'retry'],[409,{name:'invalid_idempotent_request'},'held'],[403,{},'failed'],[422,{},'failed'],[200,{id:'invalid'},'retry']]){
 const sendResult=await coordinatorSender(config,async()=>Response.json(value,{status,headers:{'Retry-After':'300'}}))(payload,'same-key');
 ok(sendResult.state===expected,'provider '+status+' '+(value.name||'response')+' has safe retry/terminal classification');
 if(expected==='retry')assert.equal(sendResult.retry_after,300);
}
let sentIntegrity=false,integrityResult;
await runCoordinatorNotification({rpc:async(action)=>{
 if(action==='claim')return {state:'leased',id,lease,key:'outreach-volunteer-coordinator-v1/'+id,digest:payloadDigest};
 if(action==='start')return {state:'sending',attempt_id:attempt,payload_json:payload+'tamper',digest:payloadDigest,key:'outreach-volunteer-coordinator-v1/'+id};
 return {state:'held'};
},send:async()=>{sentIntegrity=true}}).then(value=>{integrityResult=value});
ok(!sentIntegrity&&integrityResult.state==='held','payload digest mismatch is held before any provider POST');
let dbRequest;await coordinatorRpc(config,async(url,options)=>{dbRequest={url,options};return Response.json({state:'empty'})})('claim');
ok(dbRequest.url===config.url+'/rest/v1/rpc/outreach_volunteer_coordinator_delivery'&&dbRequest.options.headers.Authorization==='Bearer '+config.serviceKey,'service credential stays exclusively on server-to-database request');
console.log(checks+' coordinator HTTP/auth/provider checks passed');
