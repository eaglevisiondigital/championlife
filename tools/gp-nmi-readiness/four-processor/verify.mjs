import {strict as assert} from 'node:assert';
import {readFile} from 'node:fs/promises';
import {merchant,origin,plan,exampleLines,project,reconcile} from './plan.mjs';
import {stage,privateName,publicName} from './stage.mjs';
import {simulator} from './rehearsal.mjs';
import {bundle} from './assemble.mjs';
const path=process.argv[2];
const map=JSON.parse(await readFile(path,'utf8'));
const compiled=await bundle(path);
assert.equal(compiled.name,'gp-test-four-routes');
assert.equal(compiled.files.length,4);
for(const f of compiled.files)assert.doesNotMatch(f.content,/fetch\(|\.sale\(|\.tokenize\(|GP_GIVING_NMI_1370202_API_KEY|PAYMENTS_7FD/);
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
for (const all of [false,true]) {
  const info=make(all),execute=simulator(map),{gateway:g,stats}=gateway();
  // Check both supported shapes, omitted local joins and matching echoes.
  if(all)for(const operation of ['sale','lookup']){
    const original=g[operation];
    g[operation]=(...args)=>{
      const result=original(...args);
      const code=info.lines[stats.sales.length-1].code;
      return {...result,order:info.order,code,mid:map.routes[routeByCode[code]].mid};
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
  console.log('PASS simulated',out.count,'funds, 1 order, 1 token,',out.count,'separate mock sales and Query records, 4 processors and 4 MIDs. Replay refused.');
}
for(const check of [{merchantId:'1376550'},{testMode:false},{testMode:'true'},{vaultAcrossRoutes:false},{consent:false},
  {processors:processors.slice(1)},{processors:processors.map(x=>({...x,mid:'bad'}))}]){
  const {stats,gateway:g}=gateway({check});
  await assert.rejects(simulator(map)(make(),g));assert.equal(stats.tokens,0);assert.equal(stats.sales.length,0);refused++;
}
for(const change of [{modeLost:true},{sale:{customer_vault_id:null}},{sale:{approved:false}},{sale:{testMode:false}},
  {sale:{processor:'wrong'}},{lookup:{testMode:false}},{lookup:{merchant:'1376550'}},{lookup:{processor:'wrong'}},
  {lookup:{transaction:'wrong'}},{lookup:{currency:'CAD'}},{lookup:{amount_minor:'99'}},{lookup:{status:'review'}}]){
  const {stats,gateway:g}=gateway(change);
  await assert.rejects(simulator(map)(make(),g));assert.equal(stats.sales.length,1);refused++;
}
// Exercise each fault in a fresh rehearsal. A final reconciliation error alone
// would permit additional legs to run before the contradiction is noticed.
const faults=[
  ['sale',{mid:map.routes.Youth.mid}],['sale',{order:crypto.randomUUID()}],['sale',{code:'1212'}],
  ...[null,'',42,'bad tx','a'.repeat(101)].map(transaction=>['sale',{transaction}]),
  ['lookup',{mid:map.routes.Youth.mid}],['lookup',{mid:undefined}],['lookup',{mid:null}],
  ['lookup',{order:crypto.randomUUID()}],['lookup',{code:'1212'}],
  ['lookup',{order:null}],['lookup',{code:undefined}],
  ['sale',{transaction:'fixture-tx-1'},2],['lookup',{mid:map.routes.Online.mid},2]
];
for(const [operation,fault,stopAt=1] of faults){
  const {stats,gateway:g}=gateway(),run=simulator(map),info=make();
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
console.log('PASS',faults.length,'isolated early stops. No later leg or replay after invalid MID, order, fund or transaction evidence.');
const p=await plan(map,initial.order,sample);
const records=p.legs.map((x,i)=>({...x,merchant,testMode:true,status:'settled',transaction:'fixture-'+i}));
for(const bad of [records.slice(1),records.concat(records[0]),...[{transaction:'fixture-1'},{mid:'other'},{status:'captured'},
  {order:crypto.randomUUID()},{reference:crypto.randomUUID()},{amount_minor:'99'},{code:'1212'}].map(x=>[{...records[0],...x},...records.slice(1)])]){
  assert.throws(()=>reconcile(p,bad));refused++;
}
console.log('PASS',refused,'invalid plans, unsafe runtime states and mismatched evidence held. No real token, gateway call or submission.');
