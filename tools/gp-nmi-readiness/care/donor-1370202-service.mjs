// Server only. No route to a sale, customer creation, refund or subscription
// enrollment. The host supplies authenticated records and the independent TEST
// change service. Without an eligible schedule there is no provider dispatch.
import {isDeepStrictEqual as same} from 'node:util';
import {merchant, origin, project} from '../four-processor/plan.mjs';

const org='4e248565-53a4-4d16-a63a-bbbb88369100';
const gateway='4e248565-53a4-4d16-a63a-bbbb88369101';
const scope=Object.freeze({merchantId:merchant,project,org,gateway,testMode:true});
const processors=new Map([['1211','8494014'],['1212','8494014'],['1217','8494014'],
  ['21132','8494089'],['21131','8494089'],['4144','8494089'],['1214','8494077'],['1215','8494076']]);
const intervals=['weekly','biweekly','monthly'];
const actions=['replace','amount','frequency'];
const uuid=x=>typeof x==='string'&&/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(x);
const exact=(row,keys)=>row && Object.getPrototypeOf(row)===Object.prototype &&
  same(Object.keys(row).sort(),keys.split(' ').sort());
const requireValue=v=>{if(!v)throw Error('Hold');};
const amount=n=>Number.isSafeInteger(n)&&n>=100&&n<=999999;
const validMask=value=>typeof value==='string'&&/^\d{4}$/.test(value);
const validTarget=(r,ownerId)=>Object.entries(scope).every(([k,v])=>r?.[k]===v)&&
  r.ownerId===ownerId&&r.ownershipVerified===true;
const editable=r=>r.status==='active'&&r.methodBound===true&&validMask(r.last4)&&
  r.routeVerified===true&&r.initialSaleSettled===true&&r.changePending===false&&
  r.schedulerVerified===true&&r.methodExclusive===true;
function publicGift(r){
  return {id:r.id,version:r.version,fund:r.fund,cents:r.cents,currency:r.currency,
    status:r.status,frequency:r.frequency,methodBound:r.methodBound===true&&validMask(r.last4),
    last4:r.methodBound===true&&validMask(r.last4)?r.last4:null,
    editable:editable(r)&&Array.isArray(r.authorizedActions)?actions.filter(a=>r.authorizedActions.includes(a)):[]};
}
function confirmChange(q,g){
  const field={replace:'token',amount:'cents',frequency:'frequency'}[q.action];
  requireValue(actions.includes(q.action)&&exact(q,'id version requestId action consent '+field)&&
    q.consent===true&&uuid(q.requestId)&&q.requestId!==q.id);
  if(q.action==='amount')requireValue(amount(q.cents)&&q.cents!==g.cents);
  if(q.action==='frequency')requireValue(intervals.includes(q.frequency)&&q.frequency!==g.frequency);
  if(q.action==='replace')requireValue(typeof q.token==='string'&&/^[A-Za-z0-9_-]{8,256}$/.test(q.token)&&/[A-Za-z]/.test(q.token));
}

// authUser must resolve the bearer through acceptance Auth, never a decoded
// client claim. ownedSchedules is restricted to a reviewed financial link.
// changeOnce must durably reserve this revision and request, recheck ownership
// and Test Mode immediately before dispatch, and leave uncertain results held.
export function createDonorCare({authUser,ownedSchedules,fields,changeOnce,readProvider}){
  return async request=>{
    const headers={'Cache-Control':'no-store',Vary:'Origin','X-Content-Type-Options':'nosniff'};
    const refused=(status=403)=>Response.json({available:false,retry_automatically:false},{status,headers});
    let dispatched=false;
    try{
      const url=new URL(request.url);
      requireValue(url.origin===project&&url.pathname==='/functions/v1/gp-1370202-donor-care'&&
        !url.search&&request.headers.get('origin')===origin);
      Object.assign(headers,{'Access-Control-Allow-Origin':origin,
        'Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Allow-Headers':'authorization, apikey, content-type'});
      if(request.method==='OPTIONS')return new Response(null,{status:204,headers});
      const bearer=request.headers.get('authorization');
      requireValue(request.method==='POST'&&request.headers.get('content-type')==='application/json'&&
        /^Bearer [^\s]+$/.test(bearer)&&Number(request.headers.get('content-length')||0)<=2048);
      const owner=await authUser(bearer);
      requireValue(uuid(owner?.id)&&owner.email_confirmed_at&&owner.is_anonymous===false);
      const ownerId=owner.id;
      const identity=Object.freeze({...scope,ownerId});
      const result=data=>Response.json({merchantId:merchant,ownerId,testMode:true,...data},{headers});
      const stream=request.body.getReader();
      let size=0,raw='';
      const text=new TextDecoder('utf-8',{fatal:true});
      try {
        while(true){
          const {value,done}=await stream.read();
          if(done)break;
          size+=value.byteLength;
          requireValue(size<=2048);
          raw+=text.decode(value,{stream:true});
        }
        raw+=text.decode();
      } finally { await stream.cancel(); }
      const q=JSON.parse(raw);
      requireValue(JSON.stringify(q)===raw&&['list','fields',...actions].includes(q?.action));
      const list=async()=>{
        const set=structuredClone(await ownedSchedules(identity));
        requireValue(validTarget(set,ownerId)&&Array.isArray(set.gifts)&&
          new Set(set.gifts.map(g=>g.id)).size===set.gifts.length);
        for(const row of set.gifts){
          requireValue(validTarget(row,ownerId)&&uuid(row.id)&&Number.isSafeInteger(row.version)&&row.version>=0&&
            typeof row.fund==='string'&&row.fund.trim()&&row.fund.length<=120&&processors.has(row.code)&&
            processors.get(row.code)===row.processor&&['USD','CAD'].includes(row.currency)&&
            intervals.includes(row.frequency)&&amount(row.cents)&&
            ['active','paused','cancelled','review','at_risk','lapsed'].includes(row.status));
        }
        return set.gifts;
      };
      const before=await list();
      const projectGift=row=>{
        const response=publicGift(row);
        if(typeof changeOnce!=='function'||typeof readProvider!=='function')response.editable=[];
        if(typeof fields!=='function')response.editable=response.editable.filter(a=>a!=='replace');
        return response;
      };
      if(q.action==='list'){
        requireValue(exact(q,'action'));
        return result({gifts:before.map(projectGift)});
      }
      const g=before.find(r=>r.id===q.id);
      requireValue(g&&g.version===q.version&&projectGift(g).editable.includes(q.action==='fields'?'replace':q.action));
      const target=Object.freeze({...identity,id:g.id,version:g.version,code:g.code,
        currency:g.currency,processor:g.processor});
      if(q.action==='fields'){
        requireValue(exact(q,'action id version'));
        const f=await fields(target);
        requireValue(f.merchantId===merchant&&f.testMode===true&&f.currency===g.currency&&
          f.id===g.id&&f.version===g.version&&/^[A-Za-z0-9]{6}(-[A-Za-z0-9]{6}){3}$/.test(f.component_key));
        return result({id:g.id,version:g.version,currency:g.currency,component_key:f.component_key});
      }
      confirmChange(q,g);
      requireValue(typeof changeOnce==='function'&&typeof readProvider==='function');
      dispatched=true;
      const receipt=await changeOnce(target,Object.freeze(q));
      requireValue(receipt?.id===g.id&&receipt.requestId===q.requestId&&receipt.confirmed===true&&
        receipt.testMode===true&&receipt.merchantId===merchant&&receipt.action===q.action);
      // Read independently. Same last four digits are possible on two cards.
      const remote=await readProvider(target,q.requestId);
      const after=await list();
      const next=after.find(r=>r.id===g.id);
      const siblings=rows=>rows.filter(r=>r.id!==g.id).map(publicGift).sort((a,b)=>a.id.localeCompare(b.id));
      requireValue(same(siblings(before),siblings(after))&&next&&next.version===g.version+1&&
        next.status==='active'&&next.methodBound===true&&validMask(next.last4)&&
        next.fund===g.fund&&next.code===g.code&&next.currency===g.currency&&next.cents===(q.cents??g.cents)&&
        next.frequency===(q.frequency??g.frequency)&&remote?.merchantId===merchant&&remote.testMode===true&&
        remote.matchedSchedule===true&&remote.ownerId===ownerId&&remote.id===g.id&&remote.processor===g.processor&&
        remote.requestId===q.requestId&&remote.currency===g.currency&&remote.cents===next.cents&&
        remote.frequency===next.frequency&&remote.last4===next.last4&&remote.methodMatches===true&&
        remote.methodChanged===(q.action==='replace')&&(q.action==='replace'||g.last4===next.last4));
      return result({ok:true,verified:true,id:g.id,requestId:q.requestId,version:next.version,last4:next.last4});
    }catch{return refused(dispatched?409:403);}
  };
}
