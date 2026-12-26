// Keep the protected review, leg and attempt out of TEST adjustments.
// Server-only digests. No donor or order identifiers in the preview.
import {createHash} from 'node:crypto';
const excluded = new Set([
  '09dd0c1a1993384ab0cfad01c494a3c3b6d3c58c753e986f87b1700302e34e3d',
  '2c9e486ab27ed9aaf0e70aeee5357aff437dbd3f440d658704219f20019b0d13',
  '0a428fc8ab6d035218e940f750022a5a9db9207a373cd85db65665dd6a4ae4ca',
]);
const fresh = x => typeof x==='string' && !excluded.has(createHash('sha256').update(x.toLowerCase()).digest('hex'));
export const cleanRequest=(session,id)=>fresh(session)&&fresh(id)&&session!==id;
const ref=x=>fresh(x) && /^[A-Za-z0-9_-]{1,64}$/.test(x) && !/^\d{13,19}$/.test(x);
const uuid=x=>fresh(x) && /^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(x);
const same=(a,b)=>a.toLowerCase()===b.toLowerCase();
const status=kind=>kind==='refund'?'refunded':'voided';
export const review=(id)=>({status:'review',authoritative:false,category:'routing_error',...(ref(id)?{provider_reference:id}:{})});
export const kind=c=>c.operation==='transaction'?c.recovery_operation:c.operation;
export const adjustment=c=>['refund','void'].includes(kind(c));
const expected=['organization_id','gateway_id','merchant_reference','provider','environment','secret_version','processor_id','currency','route_id','route_verified'];
export function pinned(c,config,org,session,id,receiver) {
  const s=c.scope;
  return c.claimed===true && c.id===id && c.session_id===session && uuid(session) && uuid(id) && uuid(c.lease)
    && uuid(c.original_order_reference) && ![id,session,c.order_reference,c.transaction_reference,c.parent_provider_reference].includes(c.original_order_reference)
    && uuid(c.order_reference) && (c.operation==='transaction'?c.order_reference!==id && c.order_reference!==session:
        !receiver && c.order_reference===id && c.recovery_operation==null)
    && org==='7fd20a07-1839-40fb-a852-3a99dd2cbb10' && config.project==='https://rypmibgtfdynbxcrdtvc.supabase.co'
    && s.organization_id===org && s.gateway_id==='7fd20a07-1839-40fb-a852-3a99dd2cbb1f' && s.merchant_reference==='1376550'
    && s.provider==='nmi' && s.environment==='sandbox' && s.secret_version===1 && s.currency==='USD'
    && s.route_verified===true && s.processor_id==='ccprocessora' && s.route_id==='7fd20a07-1839-40fb-a852-3a99dd2cbb21'
    && c.amount_minor==='500' && c.refunded_minor_before==='0' && ref(c.transaction_reference)
    && ![id,session,c.order_reference].some(x=>same(x,c.transaction_reference))
    && (c.operation==='transaction' ? properID(c,c.parent_provider_reference) : c.parent_provider_reference==null);
}
export function unchanged(a,b) {
  return ['lease','original_order_reference','operation','recovery_operation','amount_minor','order_reference','transaction_reference',
    'parent_provider_reference','refunded_minor_before'].every(k=>a[k]===b[k]) && expected.every(k=>a.scope[k]===b.scope[k]);
}
const properID=(c,id)=>ref(id) && ![c.order_reference,c.session_id,c.id].some(x=>same(x,id)) &&
  (kind(c)==='void' ? !same(id,c.transaction_reference)||id===c.transaction_reference : !same(id,c.transaction_reference));
export function directID(c,r) {
  if(!properID(c,r?.provider_reference) || r.status!==status(kind(c)) || r.processor_id!==c.scope.processor_id ||
     r.currency!==c.scope.currency || r.amount_minor!==c.amount_minor) return null;
  return r.provider_reference;
}
// Accept only the reviewed Classic action shape. If a provider cannot
// identify the refund action, retain review. Never infer it from net principal.
export function history(xml) {
  const need=ok=>{if(!ok)throw Error('Ambiguous TEST result')};
  const body=xml.replace(/^<\?xml[^?]*\?>\s*/,'');
  need(/^<nm_response>\s*<transaction>[\s\S]*<\/transaction>\s*<\/nm_response>$/.test(body));
  need(!/<!|<\?|&|<\w+\s+[^>]*>/.test(body));
  const tags=[...body.matchAll(/<(\/?)([a-z][a-z_0-9]*)>/g)];
  need(body.replace(/<\/?[a-z][a-z_0-9]*>/g,'').indexOf('<')===-1);
  const stack=[], actions=[];
  const payment=Object.create(null);
  let row=payment,pos=0,count=0;
  for(const token of tags){
    const text=body.slice(pos,token.index);
    pos=token.index+token[0].length;
    const close=token[1], name=token[2];
    if(!close){
      need(text.trim()==='');
      if(stack.length===0)need(name==='nm_response' && count++===0);
      else if(stack.length===1)need(name==='transaction' && !Object.keys(payment).length && !actions.length);
      else if(name==='action'){need(stack.length===2 && actions.length<3);row=Object.create(null);actions.push(row)}
      else need((stack.length===2 || stack.length===3&&stack[2]==='action') &&
        !['nm_response','transaction'].includes(name) && !Object.hasOwn(row,name));
      stack.push(name);
    }else{
      need(stack.pop()===name);
      if(['nm_response','transaction','action'].includes(name)) {
        need(text.trim()==='');
        if(name==='action')row=payment;
      }else{
        if(['transaction_id','action_type','amount','currency','processor_id','order_id','condition','success','batch_id'].includes(name))row[name]=text;
        else row[name]=null;
      }
    }
  }
  need(!stack.length && pos===body.length);
  return {payment,actions};
}
const exact500=x=>typeof x==='string' && /^5(?:\.0{1,2})?$/.test(x);
const processor=x=>x==='8548094'||x==='ccprocessora';
export function checked(c,id,row) {
  const op=kind(c), refund=op==='refund', original=c.transaction_reference;
  const hold=()=>review(properID(c,id)?id:null);
  if(!properID(c,id) || row?.authoritative!==true || row.provider_reference!==original ||
    row.processor_id!==c.scope.processor_id || row.currency!==c.scope.currency || row.amount_minor!==c.amount_minor ||
    row.status!==(refund?'settled':'voided') || row.refunded_minor!==(refund?'500':'0') || !uuid(row.order_reference) || row.order_reference!==c.original_order_reference ||
    [c.session_id,c.id,c.order_reference,id,original].some(v=>same(v,row.order_reference)))return hold();
  const {payment,actions}=row.adjustmentHistory||{};
  if(!payment || payment.transaction_id!==original || !exact500(payment.amount) || payment.currency!=='USD'
      || !processor(payment.processor_id) || payment.order_id!==row.order_reference ||
      payment.condition!==(refund?'complete':'canceled'))return hold();
  // Only this full, single-leg rehearsal. No competing, partial or ambiguous actions.
  const sequence=actions.map(a=>a.action_type).join(',');
  if(refund?!['sale,refund','sale,settle,refund'].includes(sequence):sequence!=='auth,void')return hold();
  for(const a of actions){
    const adjustment=a.action_type===op;
    if(a.success!=='1' || !exact500(a.amount) || a.currency!==undefined && a.currency!=='USD' ||
       a.processor_id!==undefined && !processor(a.processor_id) ||
       a.order_id!==undefined && a.order_id!==payment.order_id ||
       (adjustment ? a.transaction_id!==id : a.transaction_id!==undefined && a.transaction_id!==original))return hold();
  }
  return {status:status(op),authoritative:true,provider_reference:id,processor_id:c.scope.processor_id,
    currency:c.scope.currency,amount_minor:c.amount_minor};
}
