// Server-side TEST candidate. No default gateway, mail transport or running timer.
import {randomUUID} from 'node:crypto';
import target from '../target.json' with {type:'json'};
import {authorize,enrollment} from './source.mjs';
import {renderNotice} from './notices.mjs';
import {createRail} from './rail.mjs';
import {observedSettlement} from './settlement.mjs';

const schema='gp_care_1376550';
const check=ok=>{if(!ok) throw Error('Recurring gift held');};
const date=at=>new Date(at).toISOString().slice(0,10);
const add=(day,n)=>date(Date.parse(day)+86400000*n);
const validDay=d=>typeof d==='string' && date(d)===d;
const one=async(tx,sql,args=[])=>{
  const {rows}=await tx.query(sql,args);
  check(rows.length===1);
  return rows[0];
};
export function due(anchor,cycle,frequency) {
  check(validDay(anchor) && Number.isSafeInteger(cycle) && cycle>0);
  if(frequency==='weekly'||frequency==='biweekly')return add(anchor,cycle*(frequency==='weekly'?7:14));
  check(frequency==='monthly');
  const [year,month,day]=anchor.split('-').map(Number);
  const last=new Date(Date.UTC(year,month+cycle,0)).getUTCDate();
  return date(Date.UTC(year,month-1+cycle,Math.min(day,last)));
}

function initial(source,channel,card) {
  const fund=target.funds.find(f=>f.id===source.fundId);
  check(fund && source.id && source.person && source.initialTransactionId && source.vaultRef &&
    ['USD','CAD'].includes(source.currency) && Number.isSafeInteger(source.cents) && source.cents>0 &&
    ['Champion Life','Global Propel','SowGo Outreach'].includes(channel) &&
    due(source.anchor,1,source.frequency)===source.nextDue &&
    (!source.endDate || validDay(source.endDate)) && /^20\d\d-(0[1-9]|1[0-2])$/.test(card.expiry) &&
    /^\d{4}$/.test(card.last4) && card.verified===true && card.vaultRef===source.vaultRef);
  const processor=({'1214':'Kids','1215':'Youth','21132':'SowGo','21131':'SowGo','4144':'SowGo','':'SowGo'})[fund.code]||'Online';
  const processorId=({Online:'8548094',SowGo:'8548095'})[processor]||null;
  // Never silently substitute Online for a ministry without an authorized route.
  if(processorId)check(source.route===(processor==='Online'?'ccprocessora':'ccprocessorb'));
  return {id:source.id,brand:channel,merchant:target.merchant,processor,processorId,code:fund.code,
    fund:fund.label,fundId:fund.id,cents:source.cents,currency:source.currency,frequency:source.frequency,
    anchor:source.anchor,endDate:source.endDate||null,nextDue:source.nextDue,cycle:1,version:1,
    vaultRef:source.vaultRef,initialTransactionId:source.initialTransactionId,methodVersion:1,
    expiry:card.expiry,last4:card.last4,status:'active',retryOn:null,firstFailure:null,
    followUp:false,lastAttempt:null,busy:null,reason:null};
}
function visible(g,staff) {
  const {id,version,brand,fund,processor,currency,cents,frequency,status,nextDue,retryOn,expiry,last4,followUp,reason}=g;
  return {id,version,brand,fund,processor,currency,cents,frequency,status: g.busy?'review':status,
    nextDue,retryOn,expiry,last4,followUp,...(staff?{reason}: {})};
}

export function createCare({db,project,merchant,authenticate,clock=()=>new Date(),access=authorize,
  source=enrollment,rail=createRail(),permit=async()=>false,onCancel}){
  check(project===target.projectRef && merchant==='1376550' && merchant===target.merchant);
  const at=()=>new Date(clock()).toISOString();
  const trans=fn=>db.transaction(fn);
  const table=name=>schema+'.'+name;
  const activity=async(tx,g,event,actor=null)=>{
    await tx.query(`insert into ${table('history')} (gift,version,event,actor,at_time) values($1,$2,$3,$4,$5)`,
      [g.id,g.version,event,actor,at()]);
  };
  const save=async(tx,g,event,actor=null)=>{
    g.version++;
    await one(tx,`update ${table('schedule')} set data=$1 where id=$2 returning id`,[JSON.stringify(g),g.id]);
    await activity(tx,g,event,actor);
  };
  const lock=(tx,id)=>one(tx,`select person,data from ${table('schedule')} where id=$1 for update`,[id]);
  const queue=async(tx,g,kind,key,reference=null,actor=null)=>{
    const {brand,fund,currency,cents,frequency,expiry,last4,nextDue,retryOn,cycle,methodVersion}=g;
    const payload={kind,brand,fund,currency,cents,frequency,expiry,last4,nextDue,retryOn,cycle,methodVersion,
      occurredOn:date(at()),reference};
    renderNotice(payload); // refuse an unrenderable notice before recording the transition
    await tx.query(`insert into ${table('notice')}(gift,dedupe,payload,created,requested_by)
      values($1,$2,$3,$4,$5) on conflict (gift,dedupe) do nothing`,
      [g.id,key,JSON.stringify(payload),at(),actor]);
  };
  const finishTask=async(tx,g,actor=null)=>{
    await tx.query(`update ${table('task')} set closed=$1,closed_by=$2 where gift=$3 and cycle=$4 and closed is null`,
      [date(at()),actor,g.id,g.cycle]);
    g.followUp=false;
  };
  // Internal enrollment hook only. Import one original settled instruction, never
  // arbitrary line details from a browser. Repeated imports cannot reset recovery.
  async function enroll(id,channel,card){
    return trans(async tx=>{
      const original=await source(tx,id);
      check(original.id===id);
      const g=initial(original,channel,card);
      const {rows}=await tx.query(`insert into ${table('schedule')}(id,person,data)
        values($1,$2,$3) on conflict do nothing returning id`,[id,original.person,JSON.stringify(g)]);
      if(rows.length)await activity(tx,g,'enrolled');
      return rows.length===1;
    });
  }
  async function owned(tx,user,staff,id,version) {
    const owner=await access(tx,user,staff);
    const {person,data:g}=await lock(tx,id);
    check(owner && owner===(staff?'staff':person) && g.version===version && !g.busy && g.status!=='cancelled');
    return g;
  }
  // Commit a single reservation before external I/O. A crash, uncertain outcome
  // or lost reply leaves a durable hold. No lease expiry ever reissues a sale.
  async function reserve(tx,g,kind,actor){
    const day=date(at());
    check(!g.busy && g.processorId && g.code && (!g.endDate || g.endDate>=day));
    let slot;
    if(kind==='replace') {
      check(['active','at_risk','lapsed'].includes(g.status));
      slot='method-'+g.methodVersion;
    } else if(kind==='manual') {
      check(['at_risk','lapsed'].includes(g.status) && g.lastAttempt!==day);
      slot='manual-'+day;
    } else {
      if(g.status==='active' && g.nextDue===day)slot='scheduled';
      else if(g.status==='at_risk' && g.retryOn===day)slot=day===add(g.firstFailure,3)?'day3':'day7';
      else return null;
      if(g.lastAttempt===day)return null;
    }
    // Caller must verify sole scheduler ownership, current consent and route,
    // TEST window, absence of a competing monthly run, and Query readiness.
    check(await permit(tx,g,kind,actor)===true);
    const op=randomUUID();
    await tx.query(`insert into ${table('operation')}(id,gift,cycle,slot,actor,state,at_time)
      values($1,$2,$3,$4,$5,'claimed',$6)`,[op,g.id,g.cycle,slot,actor,at()]);
    g.busy=op;
    if(kind!=='replace')g.lastAttempt=day;
    await save(tx,g,'claim_'+kind,actor);
    return {g,op,slot,actor,day};
  }
  // The first definitive result wins. A delayed dispatch reply can arrive
  // after the passive observer already committed the payment and its receipt.
  async function completeLocked(tx,job,result){
      const {op,slot,actor,day}=job;
      const {data:g}=await lock(tx,job.g.id);
      if(g.busy!==op){
        const prior=await one(tx,`select state from ${table('operation')} where id=$1 and gift=$2`,[op,g.id]);
        check(prior.state==='paid');
        return 'paid';
      }
      check(g.cycle===job.g.cycle);
      const method=slot.startsWith('method-');
      let state='review';
      if(method && result?.vaultRef && result.vaultRef!==g.vaultRef && /^\d{4}$/.test(result.last4) &&
        /^20\d\d-(0[1-9]|1[0-2])$/.test(result.expiry) && result.expiry>=day.slice(0,7)){
        state='replaced';
        g.vaultRef=result.vaultRef;
        g.expiry=result.expiry;
        g.last4=result.last4;
        g.methodVersion++;
        // Replacing the card does not erase failed payments or charge the donor.
        await queue(tx,g,'card_changed','method-'+g.methodVersion);
      } else if(!method && result?.status==='paid' && result.reference) {
        state='paid';
        await finishTask(tx,g);
        g.status='active';
        g.retryOn=g.firstFailure=g.reason=null;
        // Advance to the next future anniversary. Never collect skipped cycles.
        do {g.nextDue=due(g.anchor,++g.cycle,g.frequency);} while(g.nextDue<=date(at()));
        await queue(tx,g,'receipt','receipt-'+op,op);
      } else if(!method && result?.status==='declined' && result.reference &&
        ['declined','expired_card','invalid_payment_method','insufficient_funds'].includes(result.reason)) {
        state='declined';
        g.reason=result.reason;
        g.firstFailure??=day;
        g.retryOn=[3,7].map(n=>add(g.firstFailure,n)).find(d=>d>day)||null;
        const final=!g.retryOn;
        g.status=final?'lapsed':'at_risk';
        if(final) {
          await tx.query(`insert into ${table('task')}(gift,cycle,opened) values($1,$2,$3)
            on conflict(gift,cycle) do update set closed=null,closed_by=null`,[g.id,g.cycle,day]);
          g.followUp=true;
        }
        await queue(tx,g,final?'lapsed':'failed','failure-'+op);
      }
      if(state==='review'){g.status='review';g.reason='verification_required';g.retryOn=null;}
      else g.busy=null;
      await one(tx,`update ${table('operation')} set state=$1,reference=$2
        where id=$3 and gift=$4 and state in ('claimed','review') returning id`,
        [state,method||state==='review'?null:result.reference,op,g.id]);
      await save(tx,g,state,actor);
      return state;
  }
  const complete=(job,result)=>trans(tx=>completeLocked(tx,job,result));

  // Internal only. Never execute dispatch, Query or transport on this path.
  async function recoverStored(op){
    return trans(async tx=>{
      const evidence=await observedSettlement(tx,op);
      if(!evidence)return 'ignored';
      if(!evidence.result)return 'review';
      return completeLocked(tx,evidence.job,evidence.result);
    });
  }
  async function perform(job,token){
    let result;
    try{
      result=job.slot.startsWith('method-')?await rail.replace(job.g,token,job.op):await rail.charge(job.g,job.op);
    }catch{result=null;}
    return complete(job,result);
  }
  async function api(user,input) {
    const {action,id,version,token}=input;
    const staff=['staff','resend','retry','complete'].includes(action);
    if(action==='staff'||action==='list')return trans(async tx=>{
      const owner=await access(tx,user,staff);
      check(owner && (staff?owner==='staff':owner!=='staff'));
      const {rows}=await tx.query(`select data from ${table('schedule')}
        where ($1::boolean or person=$2) order by data->>'fund',id`,[staff,staff?null:owner]);
      return {gifts:rows.map(r=>visible(r.data,staff))};
    });
    const result=await trans(async tx=>{
      const g=await owned(tx,user,staff,id,version);
      if(action==='fields')return rail.fields(g);
      if(action==='replace'){
        check(input.consent===true && typeof token==='string' && /^[A-Za-z0-9_-]{8,256}$/.test(token) && /[A-Za-z]/.test(token));
        return reserve(tx,g,'replace',user);
      }
      if(action==='retry')return reserve(tx,g,'manual',user);
      if(action==='cancel'){
        check(g.status!=='review' && await onCancel?.(tx,g,user)===true);
        await finishTask(tx,g,user);
        g.status='cancelled';g.retryOn=null;
        await queue(tx,g,'cancelled','cancelled');
      } else {
        check(['at_risk','lapsed'].includes(g.status));
        if(action==='resend')await queue(tx,g,'update_link','staff-'+g.version,null,user);
        else {check(action==='complete' && g.followUp);await finishTask(tx,g,user);}
      }
      await save(tx,g,action,user);
      return {ok:true};
    });
    if(result.op){
      const state=await perform(result,token);
      check(state!=='review');
      return {ok:true,state};
    }
    return result;
  }
  async function handle(req){
    const reply=(o,status)=>Response.json(o,{status,headers:{'cache-control':'no-store'}});
    try{
      const url=new URL(req.url);
      check(req.method==='POST' && url.origin===target.origin && url.pathname==='/api/giving-care' &&
        !url.search && req.headers.get('origin')===target.origin &&
        req.headers.get('content-type')?.split(';')[0]==='application/json');
      const bearer=/^Bearer ([^\s]+)$/.exec(req.headers.get('authorization')||'');
      check(bearer);
      const user=await authenticate(bearer[1]);
      check(user);
      const input=await req.json();
      const allowed=['list','staff'].includes(input.action)?['action']:['action','id','version'];
      if(input.action==='replace')allowed.push('token','consent');
      check(Object.keys(input).every(k=>allowed.includes(k)) && allowed.every(k=>Object.hasOwn(input,k)));
      return reply(await api(user,input),200);
    }catch{return reply({ok:false},409);}
  }
  async function tick() {
    const day=date(at());
    const ids=await trans(async tx=>(await tx.query(`select id from ${table('schedule')}
      where data->>'status' in ('active','at_risk','lapsed') order by id`)).rows);
    const outcomes=[];
    for(const {id} of ids){
      try{
        await trans(async tx=>{
          const {data:g}=await lock(tx,id);
          if(g.busy || !['active','at_risk','lapsed'].includes(g.status))return;
          const month=day.slice(0,7);
          const nextMonth=date(Date.UTC(+day.slice(0,4),+day.slice(5,7),1)).slice(0,7);
          if(g.expiry===nextMonth || g.expiry===month)await queue(tx,g,'expiry','expiry-'+g.methodVersion);
        });
        const job=await trans(async tx=>{
          const {data:g}=await lock(tx,id);
          if(g.busy || !g.processorId || !g.code || (g.endDate && g.endDate<day))return null;
          return reserve(tx,g,'auto',null);
        });
        if(job)outcomes.push({id,state:await perform(job)});
      }catch{outcomes.push({id,state:'held'});}
    }
    return outcomes;
  }
  async function onSettlement(op){
    // This hook accepts only an internal operation ID. An inbound webhook
    // cannot assert the status, the transaction ID, or a financial effect.
    const job=await trans(async tx=>{
      const {rows}=await tx.query(`select o.actor,o.gift,o.slot,s.data from ${table('operation')} o
        join ${table('schedule')} s on s.id=o.gift where o.id=$1 and o.state='review'
        and s.data->>'busy'=o.id::text and o.slot not like 'method-%'`,[op]);
      if(rows.length!==1)return null;
      const {data:g,slot,actor}=rows[0];
      return {g,slot,op,actor,day:g.lastAttempt};
    });
    if(!job)return 'ignored';
    const result=await rail.settlement(job.g,op);
    if(result.status!=='paid')return 'review';
    return complete(job,result);
  }
  return Object.freeze({enroll,handle,tick,onSettlement,recoverStored});
}
