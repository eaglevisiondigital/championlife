import {strict as assert} from 'node:assert';
import {execFileSync} from 'node:child_process';
import {mkdtemp,readFile,readdir,stat} from 'node:fs/promises';
import {rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {merchant,origin,plan,exampleLines,project,reconcile} from './plan.mjs';
import {stage,privateName,publicName} from './stage.mjs';
import {simulator} from './rehearsal.mjs';
import {bundle} from './assemble.mjs';
const path=process.argv[2];
const map=JSON.parse(await readFile(path,'utf8'));
const compiled=await bundle(path);
assert.equal(compiled.name,'gp-test-four-routes');
assert.equal(compiled.files.length,4);
for(const f of compiled.files)assert.doesNotMatch(f.content,/fetch\(|\.sale\(|\.tokenize\(|GP_GIVING_NMI_1370202_API_KEY|PAYMENTS_7FD|node:fs|rehearsal\.mjs|claimOrder/);
const make=(all=false)=>({order:crypto.randomUUID(),lines:exampleLines(all)});
const request=(method='GET',page=origin,query='')=>new Request(project+'/functions/v1/'+compiled.name+query,
  {method,headers:{origin:page}});
const flags=(names=[],url=project)=>({
  get:n=>{assert.equal(n,'SUPABASE_URL');return url},
  has:n=>{assert([privateName,publicName].includes(n));return names.includes(n)}
});
for(const names of [[],[privateName],[publicName],[privateName,publicName]]){
  const response=await stage(request(),flags(names),map);
  assert.equal(response.status,200);
  const x=await response.json();
  assert.equal(x.stage,names.length===2?'recheck_test_mode':'keys_required');
  assert(!x.payable && x.simulated && x.tokenizations===0 && x.submissions===0);
  assert.deepEqual(x.plans.map(p=>p.legs.length),[4,8]);
  for(const v of Object.values(map.routes))for(const field of Object.values(v))assert(!JSON.stringify(x).includes(field));
}
const drift=structuredClone(map);drift.routes.Kids=map.routes.Youth;
for(const [r,env,m] of [[request('POST')],[request('GET','https://other.invalid')],[request('GET',origin,'?action=sale')],
  [request(),flags([],'unknown')],[request(),flags(),drift]]){
  assert.equal((await stage(r,env||flags(),m||map)).status,403);
}
console.log('PASS deployed module has no transport. 4 key cases, 5 denials, no credentials read or IDs exposed.');
let refused=0;
const initial=make(),sample=initial.lines;
for (const lines of [[],sample.slice(0,3),sample.concat(sample[0]),sample.slice(0,3).concat({code:'1212',amount_minor:'100'}),
  ...[{code:''},{amount_minor:'0'},{processor_id:'bad'},{mid:'bad'},{code:'21134'},{code:'7112'},{amount_minor:100}]
    .map(item=>[{...sample[0],...item},...sample.slice(1)])]){
  await assert.rejects(plan(map,initial.order,lines));refused++;
}
const routeByCode={1211:'Online',1212:'Online',1217:'Online',21131:'SowGo',21132:'SowGo',4144:'SowGo',1214:'Kids',1215:'Youth'};
const processors=Object.values(map.routes).map(v=>({...v,currencies:['USD'],active:true}));
function gateway(change={}){
  const stats={tokens:0,sales:[],queries:0};
  const gateway={
    inspect:()=>({merchantId:merchant,testMode:true,vaultAcrossRoutes:true,consent:true,processors,...change.check}),
    stillInTestMode:m=>m===merchant && !(change.modeLost && stats.sales.length===1),
    tokenize:()=>{assert.equal(++stats.tokens,1);return 'fixture-token-1'},
    sale:req=>{
      const n=stats.sales.length;
      assert.deepEqual(req.payment_details,n?{customer_vault_id:'fixture-vault-1'}:{payment_token:'fixture-token-1'});
      if(n)assert.equal(req.cit_mit.initial_transaction_id,'fixture-tx-1');
      stats.sales.push(req);
      return {testMode:true,merchant,approved:true,processor:req.processor_id,reference:req.order_details.order_id,
        transaction:'fixture-tx-'+(n+1),customer_vault_id:'fixture-vault-1',...change.sale};
    },
    lookup:(reference,transaction)=>{
      stats.queries++;
      const req=stats.sales.find(r=>r.order_details.order_id===reference);
      assert(req);
      const route=processors.find(x=>x.processor===req.processor_id);
      return {merchant,testMode:true,reference,transaction,currency:req.currency,
        amount_minor:String(Math.round(Number(req.amount)*100)),processor:route.processor,mid:route.mid,
        status:'settled',...change.lookup};
    }
  };
  return {stats,gateway};
}
// The child is a newly started verifier with the same private claim store.
if(process.argv[3]==='--repeat'){
  const {gateway:g,stats}=gateway();
  await assert.rejects(simulator(map,process.argv[4])({order:process.argv[5],lines:exampleLines(true)},g),
    /Hold for independent review/);
  assert.equal(stats.tokens+stats.sales.length+stats.queries,0);
  process.exit(0);
}
const claims=await mkdtemp(join(tmpdir(),'gp-giving-claims-'));
process.once('exit',()=>rmSync(claims,{recursive:true,force:true}));
const restart=order=>execFileSync(process.execPath,[process.argv[1],path,'--repeat',claims,order]);
for (const all of [false,true]) {
  const info=make(all),execute=simulator(map,claims),{gateway:g,stats}=gateway();
  // Check both supported shapes, omitted local joins and matching echoes.
  if(all)for(const operation of ['sale','lookup']){
    const original=g[operation];
    g[operation]=(...args)=>{
      const result=original(...args);
      const code=info.lines[stats.sales.length-1].code;
      return {...result,order:info.order,code,mid:map.routes[routeByCode[code]].mid,
        destination:routeByCode[code],currency:'USD',amount_minor:'100',amount:'1.00',
        customer_vault_id:'fixture-vault-1',initial_transaction_id:'fixture-tx-1'};
    };
  }
  const out=await execute(info,g);
  assert.equal(out.count,all?8:4);
  assert.equal(stats.tokens,1);assert.equal(stats.sales.length,out.count);assert.equal(stats.queries,out.count);
  assert.equal(new Set(out.records.map(x=>x.reference)).size,out.count);
  assert.equal(new Set(out.records.map(x=>x.mid)).size,4);
  for(const l of out.records){
    assert.equal(l.order,info.order);
    assert.equal(l.processor,map.routes[routeByCode[l.code]].processor);
    assert.equal(l.mid,map.routes[routeByCode[l.code]].mid);
  }
  await assert.rejects(execute(info,g));assert.equal(stats.tokens,1);assert.equal(stats.sales.length,out.count);
  const second=gateway();
  await assert.rejects(simulator(map,claims)(info,second.gateway),/Hold for independent review/);
  assert.equal(second.stats.tokens+second.stats.sales.length+second.stats.queries,0);
  restart(info.order);
  console.log('PASS simulated',out.count,'funds, 1 order, 1 token,',out.count,'separate mock sales and Query records, 4 processors and 4 MIDs. Replay refused.');
}
for(const check of [{merchantId:'1376550'},{testMode:false},{testMode:'true'},{vaultAcrossRoutes:false},{consent:false},
  {processors:processors.slice(1)},{processors:processors.map(x=>({...x,mid:'bad'}))}]){
  const {stats,gateway:g}=gateway({check});
  await assert.rejects(simulator(map,claims)(make(),g));assert.equal(stats.tokens,0);assert.equal(stats.sales.length,0);refused++;
}
for(const change of [{modeLost:true},{sale:{customer_vault_id:null}},{sale:{approved:false}},{sale:{testMode:false}},
  {sale:{processor:'wrong'}},{lookup:{testMode:false}},{lookup:{merchant:'1376550'}},{lookup:{processor:'wrong'}},
  {lookup:{transaction:'wrong'}},{lookup:{currency:'CAD'}},{lookup:{amount_minor:'99'}},{lookup:{status:'review'}}]){
  const {stats,gateway:g}=gateway(change);
  await assert.rejects(simulator(map,claims)(make(),g));assert.equal(stats.sales.length,1);refused++;
}
// Exercise each fault in a fresh rehearsal. A final reconciliation error alone
// would permit additional legs to run before the contradiction is noticed.
const faults=[
  ['sale',{mid:map.routes.Youth.mid}],['sale',{order:crypto.randomUUID()}],['sale',{code:'1212'}],
  ...[null,'',42,'bad tx','a'.repeat(101)].map(transaction=>['sale',{transaction}]),
  ['lookup',{mid:map.routes.Youth.mid}],['lookup',{mid:undefined}],['lookup',{mid:null}],
  ['lookup',{order:crypto.randomUUID()}],['lookup',{code:'1212'}],
  ['lookup',{order:null}],['lookup',{code:undefined}],
  ['sale',{transaction:'fixture-tx-1'},2],['lookup',{mid:map.routes.Online.mid},2],
  ...['sale','lookup'].flatMap(op=>[
    [op,{currency:'CAD'}],[op,{currency:null}],[op,{amount_minor:'999'}],[op,{amount_minor:100}],
    [op,{amount:'1.01'}],[op,{destination:'Youth'}],[op,{destination:null}],
    [op,{reference:crypto.randomUUID()}],[op,{leg_id:'unknown'}],[op,{unexpected_echo:true}],
    [op,{initial_transaction_id:'fixture-tx-other'},2],[op,{customer_vault_id:'fixture-vault-other'},2],
    [op,{customer_vault_id:null},2],[op,{destination:'Online'},2]
  ]),
  ['lookup',{customer_vault_id:'fixture-vault-other'}]
];
for(const [operation,fault,stopAt=1] of faults){
  const {stats,gateway:g}=gateway(),run=simulator(map,claims),info=make();
  const original=g[operation];
  g[operation]=(...args)=>{
    const result=original(...args);
    return stats.sales.length===stopAt?{...result,...fault}:result;
  };
  await assert.rejects(run(info,g),/Hold for independent review/);
  assert.equal(stats.tokens,1);
  assert.equal(stats.sales.length,stopAt);
  assert.equal(stats.queries,operation==='sale'?stopAt-1:stopAt);
  await assert.rejects(run(info,g),/Hold for independent review/);
  assert.equal(stats.tokens,1);
  assert.equal(stats.sales.length,stopAt);
  refused++;
}
console.log('PASS',faults.length,'isolated early stops. No later leg or replay after conflicting route, amount, vault or transaction evidence.');
{
  const info=make(true), contenders=[gateway(),gateway()];
  const race=await Promise.allSettled(contenders.map(g=>simulator(map,claims)(info,g.gateway)));
  assert.deepEqual(race.map(x=>x.status).sort(),['fulfilled','rejected']);
  assert.equal(contenders.reduce((n,g)=>n+g.stats.tokens,0),1);
  assert.equal(contenders.reduce((n,g)=>n+g.stats.sales.length,0),8);
  const loss=make(true),g=gateway();
  g.gateway.lookup=()=>{throw Error('Interrupted after sale')};
  await assert.rejects(simulator(map,claims)(loss,g.gateway),/Interrupted after sale/);
  assert.equal(g.stats.tokens,1);assert.equal(g.stats.sales.length,1);
  restart(loss.order);
  for(const dir of [undefined,join(claims,'missing')]){
    const blocked=gateway();
    await assert.rejects(simulator(map,dir)(make(),blocked.gateway),/Hold for independent review/);
    assert.equal(blocked.stats.tokens+blocked.stats.sales.length,0);
  }
  const files=await readdir(claims);
  assert(files.length>=4);
  for(const name of files){
    assert.match(name,/^[a-f0-9]{64}\.claim$/);
    const file=await stat(join(claims,name));
    assert.equal(file.size,0);assert.equal(file.mode&0o077,0);
  }
  console.log('PASS exclusive scratch claims. Two instances, three restart checks, concurrent checkout, interrupted sale and missing store. No payment material persisted.');
}
const p=await plan(map,initial.order,sample);
const records=p.legs.map((x,i)=>({...x,merchant,testMode:true,status:'settled',transaction:'fixture-'+i}));
for(const bad of [records.slice(1),records.concat(records[0]),...[{transaction:'fixture-1'},{mid:'other'},{status:'captured'},
  {order:crypto.randomUUID()},{reference:crypto.randomUUID()},{amount_minor:'99'},{code:'1212'}].map(x=>[{...records[0],...x},...records.slice(1)])]){
  assert.throws(()=>reconcile(p,bad));refused++;
}
console.log('PASS',refused,'invalid plans, unsafe runtime states and mismatched evidence held. No real token, gateway call or submission.');
