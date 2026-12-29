import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {bundle} from './assemble.mjs';
import {preflight,binding,slug,digest,classify} from './read.mjs';
import {project} from '../plan.mjs';
const file=process.argv[2], map=JSON.parse(await readFile(file,'utf8'));
const nonce='ab'.repeat(32), key='fixture-NOT-a-key-0000000', now=Date.now(),from=now-500,to=now+60000;
const permit={authority:'DT_TEST_READ_ONLY',from,to,digest:await digest(nonce,from,to)};
const compiled=await bundle(file,permit);
assert.equal(compiled.files.length,4);
assert.equal(compiled.verify_jwt,false);
const code=JSON.stringify(compiled);
for(const forbidden of [nonce,key,'GP_GIVING_NMI_1370202_API_KEY','api/transact','/payments/','sandbox.nmi.com','SERVICE_ROLE_KEY','console.'])
 assert(!code.includes(forbidden));
const api=project+'/functions/v1/'+slug;
const request=(changes={},url=api)=>new Request(url,{method:'POST',headers:{'x-gp-read-once':nonce},...changes});
let reads=0;
const env={get:k=>{if(k==='SUPABASE_URL')return project;assert.equal(k,binding);reads++;return key;},
 has:n=>n==='GP_GIVING_1370202_TEST_MODE_PUBLIC_TOKENIZATION_KEY'};
let active=0;
const deny=async e=>{active++;throw Error('network')};
const good=()=>preflight(env,map,permit,deny);
for (const req of [request({method:'GET'}),request({headers:{}}),request({headers:{'x-gp-read-once':'00'.repeat(32)}}),
 request({headers:{'x-gp-read-once':nonce,Origin:'https://invalid.example'}}),request({},api+'?query=1'),request({},api+'/sale'),
 request({headers:{'x-gp-read-once':nonce,'content-length':'2'},body:'{}'})])assert.equal((await good()(req)).status,403);
for(const instant of [from-1,to,to+1])assert.equal((await preflight(env,map,permit,deny,()=>instant)(request())).status,403);
for(const change of [{to:from+600001},{authority:'live'},{digest:'foo'},{to:now+1000}])
 assert.equal((await preflight(env,map,{...permit,...change},deny)(request())).status,403);
assert.equal((await preflight({...env,get:()=>''},map,permit,deny)(request())).status,403);
for(const drift of [{merchant:'1376550'},{mode:'live'},{routes:{}}]){
 const bad=await preflight(env,{...map,...drift},permit,deny)(request());
 assert.equal(bad.status,500);
}
assert.equal(reads,0);assert.equal(active,0);
for(const e of [{...env,has:()=>false},{...env,get:k=>k==='SUPABASE_URL'?project:undefined}]){
 assert.equal((await preflight(e,map,permit,deny)(request())).status,409);
}
assert.equal(active,0);
console.log('PASS caller, scope, expiry, route, deployment and missing-binding guards');
let calls=[];
const processors=new Set(Object.values(map.routes).map(x=>x.processor));
const send=async (url,req)=>{
 assert.equal(url,'https://secure.nmi.com/api/query.php');
 assert.equal(req.method,'POST');assert.equal(req.redirect,'error');
 const p=Object.fromEntries(req.body);assert.equal(p.security_key,key);
 assert(processors.has(p.processor_id)&&req.signal instanceof AbortSignal);
 assert.equal(p.result_limit,'1');assert.equal(p.page_number,'0');
 const vault=p.report_type==='customer_vault';
 if(vault)assert.match(p.customer_vault_id,/^[a-f0-9]{32}$/);else assert.match(p.order_id,/^[a-f0-9-]{36}$/);
 assert.equal(Object.keys(p).length,vault?6:5);
 calls.push({vault,processor:p.processor_id,id:p.order_id||p.customer_vault_id});
 return new Response(vault?'<nm_response><customer_vault/></nm_response>':'<?xml version="1.0" encoding="UTF-8"?><nm_response/>');
};
const run=preflight(env,map,permit,send);
const responses=await Promise.all([run(request()),run(request())]);
assert.deepEqual(responses.map(r=>r.status).sort(),[200,403]);
const result=await responses.find(r=>r.ok).json();
assert.equal(calls.length,8);assert.equal(new Set(calls.map(c=>c.id)).size,8);
for(const vault of [true,false])assert.deepEqual(new Set(calls.filter(c=>c.vault===vault).map(c=>c.processor)),processors);
assert(result.routes.every(r=>r.query.result==='empty_report' && r.vaultRead.result==='empty_vault_report'&&
 r.processorGrant==='unverified' && r.vaultCreateReuse==='unverified'));
assert.equal(result.paymentEnabled,false);assert.equal(result.independentMode,null);
assert.equal(result.submissions+result.tokenizations+result.vaultWrites,0);
for(const hidden of [key,nonce,...processors])assert(!JSON.stringify(result).includes(hidden));
console.log('PASS 4 processor-scoped Query and 4 Vault report reads, unique negative IDs, replay guard and no false entitlement');
for (const [reply,expected] of [
 [()=>new Response('<nm_response><error_response>User not found</error_response></nm_response>'),'access_denied'],
 [()=>new Response('bad',{status:401}),'access_denied'],[()=>new Response('bad',{status:503}),'http_error'],
 [()=>new Response('<error>invalid parameter</error>'),'application_error'],
 [()=>new Response('<nm_response><transaction>private</transaction></nm_response>'),'unexpected_data'],
 [()=>new Response(''), 'unrecognized'], [()=>new Response('x'.repeat(33000)),'unrecognized'],
 [()=>new Response('<!DOCTYPE x><nm_response/>'),'unrecognized'],
 [()=>new Response('<nm_response/><nm_response/>'),'unrecognized'],
 [()=>{throw Error(key)},'transport_error']
]){
 let count=0;const check=await preflight(env,map,permit,async()=>{count++;return reply()})(request());
 const r=await check.json();assert.equal(count,4);
 assert(r.routes.every(x=>x.query.result===expected&&x.vaultRead.result==='not_attempted'));
 assert(!JSON.stringify(r).includes(key)&&!JSON.stringify(r).includes('private'));
}
assert.equal(classify('<error_response>Customer Vault is not enabled</error_response>','vault'),'feature_unavailable');
assert.equal(classify('<nm_response><customer_vault/></nm_response>','orders'),'unrecognized');
console.log('PASS bounded redacted replies, XML errors under 200, denials, unexpected data, and no retries');
