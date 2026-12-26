// Server only, TEST 1376550. No transport, secrets, activation, scheduler or
// receipt writer. A customer-initiated gift always gets a NEW canonical order.
import {randomUUID} from 'node:crypto';
import target from '../target.json' with {type:'json'};
import {authorize,enrollment,org} from '../care/source.mjs';
import {testProcessor} from '../edge/query-auth.mjs';
import {reference} from '../../../supabase/functions/_shared/payments/nmi.mjs';

// Review only. A committed reservation is never re-dispatched, even after loss
// of the client or database response. No card, donor address or token is saved.
const table='gp_care_1376550.quick_request';
export const SAVED_SQL=`
create table ${table}(
  request_id uuid primary key, person uuid not null, actor uuid not null,
  schedule uuid not null references gp_care_1376550.schedule(id),
  route text not null check(route in ('ccprocessora','ccprocessorb')),
  terms jsonb not null, accepted_at timestamptz not null default now(),
  order_id uuid unique not null, attempt_id uuid unique not null,
  state text not null default 'review' check(state in ('review','paid','declined'))
);
create unique index quick_review on ${table}(schedule) where state='review';
alter table ${table} enable row level security;
revoke all on ${table} from public;`;

const check=x=>{if(!x)throw Error('Saved giving unavailable');};
const uuid=x=>typeof x==='string' && /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(x) &&
  !['142b386e-c88e-4e16-b0b5-cc6da822824a','960c7207-aea4-4036-990f-de78fcd47573'].includes(x);
const held=()=>({status:'held',orderId:null});
const kinds=['monthly','weekly','biweekly'];
const keys=['id','version','fundId','currency','cents','frequency','requestId','consent','recurringConsent'];
function terms(body){
  check(body && Object.keys(body).length===keys.length && keys.every(k=>Object.hasOwn(body,k)));
  const t=Object.freeze(Object.fromEntries(keys.map(k=>[k,body[k]])));
  check(uuid(t.requestId) && uuid(t.id) && uuid(t.fundId) &&
    Number.isSafeInteger(t.version) && t.version>0 &&
    Number.isSafeInteger(t.cents) && t.cents>0 && t.cents<=9999999999999 &&
    ['USD','CAD'].includes(t.currency) && ['once',...kinds].includes(t.frequency) &&
    t.consent===true && t.recurringConsent===(t.frequency!=='once'));
  return t;
}
const method=g=>({id:g.id,version:g.version,last4:g.last4,expiry:g.expiry,currency:g.currency,fundId:g.fundId});

function eligible(g,source,person,day){
  const fund=target.funds.find(f=>f.id===g.fundId);
  const group=['1211','1212','1217'].includes(fund?.code)?'Online':
    ['21132','21131','4144'].includes(fund?.code)?'SowGo':null;
  // Do not infer cross-processor portability or reuse a missing ministry route.
  return group && g.code===fund.code && g.processor===group &&
    g.processorId===(group==='Online'?'8548094':'8548095') &&
    g.merchant==='1376550' && g.status==='active' && !g.busy &&
    g.methodVersion===1 && g.version>0 && (!g.endDate || g.endDate>=day) &&
    typeof g.last4==='string' && /^\d{4}$/.test(g.last4) && /^20\d\d-(0[1-9]|1[0-2])$/.test(g.expiry) &&
    g.expiry>=day.slice(0,7) && kinds.includes(g.frequency) &&
    source.id===g.id && source.person===person && source.currency===g.currency &&
    source.route===testProcessor(g.processorId) && source.fundId===g.fundId &&
    source.frequency===g.frequency && source.cents===g.cents && source.anchor===g.anchor &&
    (source.endDate||null)===(g.endDate||null) && source.initialTransactionId===g.initialTransactionId &&
    source.vaultRef===g.vaultRef && reference(g.initialTransactionId) && reference(g.vaultRef);
}

// policy(tx, plan) is a *server* atomic authorization and canonical checkout
// reservation, never a browser flag. It must lock the current TEST controls,
// confirm donor mandate and fingerprint, persist the agreed cadence, assign
// session/attempt to the existing webhook receiver and claim dispatch once.
// Any mismatch aborts that transaction, including the quick reservation.
function authorized(p,plan){
  return p?.project===target.projectRef && p.merchant==='1376550' && p.testMode===true &&
    p.freshIntent===true && p.windowOpen===true && p.queryReady===true && p.currentMandate===true &&
    p.routeVerified===true && p.canonicalOrder===true && p.claimed===true &&
    p.webhookReceiptOnly===true && p.dispatch===true &&
    Object.keys(plan).every(k=>p[k]===plan[k]);
}

function matches(row,p) {
  return row?.merchant_reference==='1376550' && row.order_reference===p.attemptId &&
    testProcessor(row.processor_id)===p.route && row.amount_minor===String(p.cents) &&
    row.currency===p.currency;
}

async function dispatch({adapter,query,postings},plan) {
  // Same v5 stored-method path as the checkout. This action is by the
  // signed-in donor, never a merchant-initiated retry of the old schedule.
  const scope=Object.freeze({organization_id:org,gateway_id:target.gateway,merchant_reference:'1376550',
    environment:'sandbox',provider:'nmi',currency:plan.currency,route_verified:true,
    processor_id:plan.route,vault_route_authorized:true,secret_version:1,
    route_id:org.slice(0,-2)+(plan.processor==='Online'?'21':'24')});
  const sale=await adapter(scope).sale({
    amount_minor:String(plan.cents),order_reference:plan.attemptId,save_method:false,
    method:{vault_reference:plan.vaultRef,initial_transaction_id:plan.initialTransactionId,initiated_by:'customer'}
  });
  if((sale.currency!==undefined && sale.currency!==plan.currency) ||
    (sale.processor_id!==undefined && testProcessor(sale.processor_id)!==plan.route) ||
    (sale.amount_minor!==undefined && sale.amount_minor!==String(plan.cents)))return 'review';
  const {vaultRef,initialTransactionId,...projection}=plan;
  return verify(query,postings,Object.freeze(projection),sale);
}

async function verify(query,postings,plan,sale){
  // Independent Query and canonical ledger evidence only. Settlement and
  // schedule creation remain owned by the existing authenticated webhook.
  const q=await query(plan);
  if(!matches(q,plan) || q.authoritative!==true || q.refunded_minor!=='0')return 'review';
  const tx=reference(q.provider_reference);
  if(sale?.provider_reference!==undefined && sale.provider_reference!==tx)return 'review';
  const rows=await postings(plan,tx);
  if(!Array.isArray(rows))return 'review';
  if(sale?.status==='failed' && q.status==='failed' && !rows.length &&
    ['declined','expired_card','invalid_payment_method','insufficient_funds'].includes(sale.category) &&
    q.category===sale.category)return 'declined';
  const [r]=rows;
  if((sale && (!['captured','settled'].includes(sale.status) || sale.provider_reference!==tx)) ||
    q.status!=='settled' || rows.length!==1 || !matches(r,plan) ||
    r.session_id!==plan.orderId || r.organization_id!==org || r.gateway_id!==target.gateway ||
    r.person_id!==plan.person || r.fund_id!==plan.fundId || r.provider_reference!==tx ||
    r.source!=='nmi_sandbox' || r.valid!==true || r.status!=='settled' || r.kind!=='gift' ||
    r.original_id!==null || !uuid(r.id) || !uuid(r.line_id) ||
    r.frequency!==plan.frequency || r.signed_event_verified!==true)return 'review';
  if(plan.recurringConsent ? (!uuid(r.instruction_id) || r.instruction_id===plan.id ||
    r.mandate_confirmed!==true) : r.instruction_id!==null)return 'review';
  return 'paid';
}

export function createSaved({project,merchant,db,authenticate,policy,adapter,query,postings,
  access=authorize,source=enrollment,clock=()=>new Date()}){
  check(project==='rypmibgtfdynbxcrdtvc' && project===target.projectRef &&
    merchant==='1376550' && merchant===target.merchant && target.mode==='sandbox');
  const day=()=>new Date(clock()).toISOString().slice(0,10);
  async function methods(token){
    const actor=await authenticate(token);
    check(uuid(actor));
    return db.transaction(async tx=>{
      const person=await access(tx,actor,false);
      check(uuid(person));
      const {rows}=await tx.query(`select id,data from gp_care_1376550.schedule
        where person=$1 and data->>'status'='active' order by id`,[person]);
      const view=[];
      for(const {id,data:g} of rows){
        if(g.id!==id || !uuid(id))continue;
        try{
          if(eligible(g,await source(tx,id),person,day()))view.push(method(g));
        }catch{ /* an unverified enrollment cannot become a saved method */ }
      }
      return view;
    });
  }

  async function submit(token,body){
    let plan;
    try{
      const t=terms(body),actor=await authenticate(token);
      check(uuid(actor));
      const result=await db.transaction(async tx=>{
        const person=await access(tx,actor,false);
        check(uuid(person));
        const {rows:[row]}=await tx.query(`select data from gp_care_1376550.schedule
          where id=$1 and person=$2 for update`,[t.id,person]);
        check(row?.data.id===t.id);
        const {rows:[prior]}=await tx.query(`select order_id,state,
          (terms=$2::jsonb and person=$3 and actor=$4) as matches from ${table} where request_id=$1`,
          [t.requestId,JSON.stringify(t),person,actor]);
        if(prior){
          check(prior.matches);
          return {status:prior.state,orderId:prior.order_id};
        }
        const g=row.data;
        check(g.version===t.version && g.fundId===t.fundId && g.currency===t.currency &&
          eligible(g,await source(tx,t.id),person,day()));
        check([policy,adapter,query,postings].every(fn=>typeof fn==='function'));
        const p=Object.freeze({...t,actor,person,orderId:randomUUID(),attemptId:randomUUID(),
          vaultRef:g.vaultRef,initialTransactionId:g.initialTransactionId,
          processor:g.processor,route:testProcessor(g.processorId)});
        await tx.query(`insert into ${table}(request_id,person,actor,schedule,terms,order_id,attempt_id,route)
          values($1,$2,$3,$4,$5,$6,$7,$8)`,[t.requestId,person,actor,t.id,JSON.stringify(t),p.orderId,p.attemptId,p.route]);
        check(authorized(await policy(tx,p),p));
        return p;
      });
      if(result.status)return result;
      plan=result;
    }catch{return held();}
    try{
      const status=await dispatch({adapter,query,postings},plan);
      if(status!=='review')await db.transaction(async tx=>{
        const {rows}=await tx.query(`update ${table} set state=$1
          where request_id=$2 and order_id=$3 and state='review' returning state`,
          [status,plan.requestId,plan.orderId]);
        check(rows.length===1);
      });
      return {status,orderId:plan.orderId};
    }catch{return {status:'review',orderId:plan.orderId};}
  }

  // Internal callback after the canonical signed webhook has committed. This
  // projects a late settlement without issuing a charge or a second receipt.
  // The browser can only repeat its original request to read the final state.
  async function onSettlement(orderId){
    check(uuid(orderId));
    const {rows:[r]}=await db.transaction(tx=>tx.query(
      `select * from ${table} where order_id=$1`,[orderId]));
    if(!r || r.state!=='review')return false;
    const t=terms(r.terms);
    check(t.requestId===r.request_id && t.id===r.schedule);
    const plan=Object.freeze({...t,orderId,actor:r.actor,person:r.person,
      attemptId:r.attempt_id,route:r.route,processor:r.route==='ccprocessora'?'Online':'SowGo'});
    if(await verify(query,postings,plan,null)!=='paid')return false;
    const {rows}=await db.transaction(tx=>tx.query(`update ${table} set state='paid'
      where order_id=$1 and attempt_id=$2 and state='review' returning state`,[orderId,r.attempt_id]));
    return rows.length===1;
  }

  async function handle(req){
    const reply=(body,status=200)=>Response.json(body,{status,headers:{'cache-control':'no-store'}});
    try{
      check(req.method==='POST' && req.url===target.origin+'/api/quick-saved' &&
        req.headers.get('origin')===target.origin &&
        req.headers.get('content-type')?.split(';')[0]==='application/json');
      const bearer=/^Bearer ([^\s]+)$/.exec(req.headers.get('authorization')||'');
      check(bearer);
      const {action,...body}=await req.json();
      if(action==='methods' && !Object.keys(body).length)return reply({methods:await methods(bearer[1])});
      if(action==='submit')return reply(await submit(bearer[1],body));
      return reply(held(),409);
    }catch{return reply(held(),409);}
  }
  return Object.freeze({methods,submit,handle,onSettlement});
}
