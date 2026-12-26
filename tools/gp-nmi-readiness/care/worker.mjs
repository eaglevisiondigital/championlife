// Server entry points. Only the authenticated handle is an HTTP handler.
// No deployed function, route, timer or default network transport is registered.
import {createCare} from './service.mjs';
import {drainNotices} from './outbox.mjs';
import {createRail} from './rail.mjs';
import {enrollment,org,signedIn} from './source.mjs';
import target from '../target.json' with {type:'json'};

export function worker(service,db,delivery) {
  let active;
  async function run(){
    if(active)return active;
    // Manual requests are picked up on the same outbox pass as scheduled work.
    active=(async()=>{
      const changes=await service.tick();
      const notices=delivery ? await drainNotices(db,delivery) : 'held';
      return {changes,notices};
    })();
    try{return await active;} finally{active=null;}
  }
  return {run, start({every,report}){
    // Register only from an authorized TEST worker host. No browser start action.
    if(typeof every!=='function' || typeof report!=='function')throw Error('Missing worker host');
    return every(60000,async()=>{
      try{await report(await run());}catch{await report({state:'review'});}
    });
  }};
}

export function acceptanceService({db,auth,project,merchant,boundary,delivery}){
  if(project!==target.projectRef || merchant!==target.merchant || !auth || !db)
    throw Error('Expected the isolated acceptance service');
  const permit=async(tx,g,kind,actor)=>{
    if(!boundary?.authority)return false;
    const i=await enrollment(tx,g.id);
    const {rows}=await tx.query(`select person, not exists(select 1 from private.gp_test_monthly_runs
       where instruction_id=$1 and cycle>0) as exclusive from gp_care_1376550.schedule where id=$1`,[g.id]);
    if(rows.length!==1 || !rows[0].exclusive || i.person!==rows[0].person || i.cents!==g.cents ||
      i.fundId!==g.fundId || i.frequency!==g.frequency || i.currency!==g.currency || i.anchor!==g.anchor ||
      i.initialTransactionId!==g.initialTransactionId || (g.methodVersion===1 && g.vaultRef!==i.vaultRef) ||
      i.route!==(g.processor==='Online'?'ccprocessora':'ccprocessorb'))return false;
    // A checkout switch alone cannot delegate the original scheduler. No default approval.
    const a=await boundary.authority(tx,g,kind,actor);
    return a?.merchant===merchant && a.project===project && a.testMode===true && a.instruction===g.id &&
      a.version===g.version && a.currentConsent===true && a.soleScheduler===true &&
      (kind==='replace'?a.vaultUpdate===true:(a.windowOpen===true && a.queryReady===true && a.dispatch===true));
  };
  async function onCancel(tx,g,user){
    const {rows}=await tx.query(`select private.gp_test_monthly_cancel(r.session_id,x.leg_id,r.instruction_id,$2,null) result
      from private.gp_test_monthly_runs r join private.payments_operations x on x.id=r.attempt_id
      where r.instruction_id=$1 and r.cycle=0 and x.organization_id=$3`,[g.id,user,org]);
    return rows.length===1 && rows[0].result.state==='completed';
  }
  const service=createCare({db,merchant,project,authenticate:signedIn(auth),rail:createRail(boundary),
    permit,onCancel});
  return {handle:service.handle,enroll:service.enroll,onSettlement:service.onSettlement,worker:worker(service,db,delivery)};
}
