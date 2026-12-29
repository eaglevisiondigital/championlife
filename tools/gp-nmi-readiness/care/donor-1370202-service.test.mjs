import assert from 'node:assert/strict';
import {createDonorCare} from './donor-1370202-service.mjs';
import {project,origin} from '../four-processor/plan.mjs';
const id=crypto.randomUUID(),ownerId=crypto.randomUUID();
const base={id,version:4,fund:'General Offering',code:'1211',processor:'8494014',cents:1000,
  currency:'USD',frequency:'monthly',status:'active',methodBound:true,last4:'1111',
  ownershipVerified:true,routeVerified:true,initialSaleSettled:true,changePending:false,
  methodExclusive:true,schedulerVerified:true,authorizedActions:['frequency','amount','replace']};
let edits=0,reads=0;
function fixture({override={},badRemote=false,provider=true,eligible=true}={}){
  let gift={...base,...override};
  const authUser=async()=>({id:ownerId,email_confirmed_at:'2026-01-01',is_anonymous:false});
  const ownedSchedules=async identity=>({...identity,ownershipVerified:true,
    gifts:eligible?[{...identity,...gift,privateData:'never-return'}]:[]});
  const changeOnce=async (t,q)=>{
    edits++;
    gift.version++;
    if(q.action==='replace')gift.last4='2222';
    if(q.action==='amount')gift.cents=q.cents;
    if(q.action==='frequency')gift.frequency=q.frequency;
    return {...t,action:q.action,requestId:q.requestId,confirmed:true};
  };
  const readProvider=async(t,requestId)=>{
    reads++;
    return {...t,requestId,matchedSchedule:true,methodMatches:true,methodChanged:gift.last4==='2222',
      last4:gift.last4,frequency:gift.frequency,cents:gift.cents+(badRemote?1:0)};
  };
  const fields=async t=>({...t,component_key:'ABCDEF-ABCDEF-ABCDEF-ABCDEF'});
  const service=createDonorCare({authUser,ownedSchedules,...(provider?{changeOnce,readProvider,fields}:{})});
  return data=>service(new Request(project+'/functions/v1/gp-1370202-donor-care',{
    method:'POST',headers:{Origin:origin,Authorization:'Bearer fixture','Content-Type':'application/json'},
    body:JSON.stringify(data)
  }));
}
const amount={id,action:'amount',version:4,consent:true,requestId:crypto.randomUUID(),cents:2300};
const list={action:'list'};
assert.deepEqual((await (await fixture({eligible:false})(list)).json()).gifts,[]);
assert.deepEqual((await (await fixture({provider:false})(list)).json()).gifts[0].editable,[]);
assert.equal((await fixture({eligible:false})(amount)).status,403);
for(const override of [{merchantId:'1376550'},{testMode:false},{ownerId:crypto.randomUUID()},
  {ownershipVerified:false},{processor:'8494076'},{methodBound:false},{initialSaleSettled:false},
  {changePending:true},{schedulerVerified:false},{methodExclusive:false},{status:'paused'}]){
  assert.equal((await fixture({override})(amount)).status,403);
}
for(const patch of [{version:3},{consent:false},{cents:0},{cents:1000},{ownerId},{merchantId:'1370202'},
  {action:'frequency',frequency:'daily'},{action:'sale'}]){
  assert.equal((await fixture()({...amount,...patch})).status,403);
}
assert.equal(edits,0);
assert.equal(reads,0);
for(const change of [{action:'amount',cents:1200},{action:'frequency',frequency:'weekly'},
  {action:'replace',token:'TEST-TOKEN-ONLY'}]){
  const request={id,version:4,consent:true,requestId:crypto.randomUUID(),...change};
  const invoke=fixture();
  const result=await invoke(request);
  assert.equal(result.status,200);
  const data=await result.json();
  assert.equal(data.verified,true);
  assert.equal(data.version,5);
  assert.equal((await invoke(request)).status,403);
  const text=await (await invoke(list)).text();
  assert(!text.includes('never-return')&&!text.includes('TEST-TOKEN'));
}
assert.equal(edits,3);assert.equal(reads,3);
assert.equal((await fixture({badRemote:true})(amount)).status,409);
assert.equal(edits,4);assert.equal(reads,4);
console.log('Local donor contract: 20 pre-dispatch refusals, 3 verified fixture edits, 3 stale edits refused, 1 inconsistent read held. No gateway execution.');
