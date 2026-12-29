// Review-only TEST server candidate, excluded from both static previews.
// Dependencies are explicit. No payment, mail, auth or installation defaults.
import {randomUUID} from 'node:crypto';
import target from '../target.json' with {type:'json'};
import {authorize} from '../care/source.mjs';
import {reference} from '../../../supabase/functions/_shared/payments/nmi.mjs';
import {origin,check,uuid,soulFund,currentMethod,authorized,verify} from './saved.mjs';
import {recognition} from './soul-recognition.mjs';

const orders='gp_soul_1376550.orders';
const alerts='gp_soul_1376550.alerts';
// A distinct order key survives lost acknowledgments. No raw token, customer
// reference, wallet payload or receipt address belongs in this registration.
export const SOUL_SQL=`
create schema gp_soul_1376550;
revoke all on schema gp_soul_1376550 from public;
create table ${orders} (
  request_id uuid primary key, person uuid not null, actor uuid not null,
  stream text not null check(stream in ('soul-fuel','soul-partner','soul-thomas')),
  terms jsonb not null check(not (terms ? 'paymentToken')),
  accepted_at timestamptz not null default now(), order_id uuid unique not null,
  attempt_id uuid unique not null, state text not null default 'review'
    check(state in ('review','paid','declined'))
);
create unique index soul_pending on ${orders}(person) where state='review';
create table ${alerts} (
  id uuid primary key default gen_random_uuid(), order_id uuid unique not null references ${orders}(order_id),
  created_at timestamptz not null default now(), status text not null
    check(status in ('private','pending','hidden','published')),
  moderator uuid, moderated_at timestamptz, first_name text,
  check(first_name is null or (status='published' and length(first_name) between 1 and 24))
);
alter table ${orders} enable row level security;
alter table ${alerts} enable row level security;
revoke all on all tables in schema gp_soul_1376550 from public;`;

export function soulTerms(body){
  const wallet=Object.hasOwn(body,'wallet');
  const keys=['stream','requestId','cents','currency','frequency','consent','recurringConsent',
    'anonymous','recognitionConsent',...(wallet?['wallet','saveConsent']:['id','version'])];
  check(keys.every(k=>Object.hasOwn(body,k)) && Object.keys(body).length===keys.length+(wallet?1:0));
  const t=Object.fromEntries(keys.map(k=>[k,body[k]]));
  const fund=soulFund(t.stream);
  check(fund && uuid(t.requestId) && Number.isSafeInteger(t.cents) && t.cents>0 && t.cents<=9999999999999 &&
    ['USD','CAD'].includes(t.currency) && t.frequency===(fund.code==='21132'?'monthly':'once') &&
    t.consent===true && t.recurringConsent===(t.frequency==='monthly') &&
    typeof t.anonymous==='boolean' && typeof t.recognitionConsent==='boolean');
  if(wallet){
    check(['apple','google'].includes(t.wallet) && t.saveConsent===true && Object.hasOwn(body,'paymentToken') &&
      typeof body.paymentToken==='string' && /^[A-Za-z0-9_-]{8,256}$/.test(body.paymentToken) &&
      /[a-z]/i.test(body.paymentToken));
  }else check(uuid(t.id) && Number.isSafeInteger(t.version) && t.version>0);
  return Object.freeze({...t,fundId:fund.id,code:fund.code,processor:'SowGo',processorId:'8548095',route:'ccprocessorb'});
}

export function paymentRequest(plan,method){
  check(uuid(plan.attemptId) && uuid(plan.fundId) && soulFund(plan.stream,plan.fundId) &&
    plan.processorId==='8548095' && plan.route==='ccprocessorb' && plan.consent===true);
  const save=Boolean(plan.wallet);
  const detail=save?{payment_token:method.paymentToken}:
    {vault_reference:reference(method.vaultRef),initial_transaction_id:reference(method.initialTransactionId),
      initiated_by:'customer'};
  if(save)check(plan.saveConsent===true && ['apple','google'].includes(plan.wallet) &&
    typeof detail.payment_token==='string' && /^[A-Za-z0-9_-]{8,256}$/.test(detail.payment_token) &&
    /[a-z]/i.test(detail.payment_token));
  return {amount_minor:String(plan.cents),order_reference:plan.attemptId,save_method:save,method:detail};
}

// Pass only the claimed attempt and validated vault references to the original
// service. It must quarantine them until the signed confirmation matches.
export function walletHandoff(plan,sale){
  check(plan.saveConsent===true && ['apple','google'].includes(plan.wallet) &&
    uuid(plan.orderId) && uuid(plan.attemptId) && ['captured','settled'].includes(sale?.status));
  return Object.freeze({orderId:plan.orderId,attemptId:plan.attemptId,
    initialTransactionId:reference(sale.provider_reference),vaultRef:reference(sale.customer_reference)});
}

export function createSoul(d){
  check(d.project===target.projectRef && d.project==='rypmibgtfdynbxcrdtvc' &&
    d.merchant==='1376550' && target.merchant===d.merchant && target.mode==='sandbox');
  const trans=fn=>d.db.transaction(fn);
  const day=()=>new Date(d.clock?.()??Date.now()).toISOString().slice(0,10);
  // Authenticate a donor or a scoped first-time wallet session. A guest
  // capability can never list a saved card, approve a name or act as staff.
  async function owner(tx,token,t){
    if(t.wallet){
      const w=await d.walletOwner(tx,token,t);
      check(uuid(w.actor) && uuid(w.person) && w.verified===true && w.testMode===true &&
        w.merchant===d.merchant && w.stream===t.stream && w.wallet===t.wallet &&
        w.requestId===t.requestId && w.receiptOwnerVerified===true);
      return {actor:w.actor,person:w.person};
    }
    const actor=await d.authenticate(token);
    check(uuid(actor));
    const person=await (d.access??authorize)(tx,actor,false);
    check(uuid(person));
    return {actor,person};
  }

  // The saved source must be read under the transaction's lock, including
  // current ownership, cancellation, version and method-specific mandate.
  async function method(token,stream){
    check(soulFund(stream));
    return trans(async tx=>{
      const {person}=await owner(tx,token,{stream});
      const m=await d.readMethod(tx,person,stream);
      return m?currentMethod(m,person,stream,day()):null;
    });
  }

  // Only a canonical verified settlement can generate an alert. Wallet
  // registration must already be independently confirmed and linked to this
  // transaction in the existing vault store. Never add a second receipt.
  async function finish(plan,sale=null){
    let settledReference;
    const state=await verify(d.query,async (p,tx)=>{
      settledReference=tx;
      return d.postings(p,tx);
    },plan,sale);
    if(state==='review')return state;
    return trans(async tx=>{
      const {rows:[row]}=await tx.query(`select state from ${orders}
        where order_id=$1 and attempt_id=$2 for update`,[plan.orderId,plan.attemptId]);
      if(row.state!=='review')return row.state;
      if(state==='paid' && plan.wallet){
        const m=await d.readWalletRegistration(tx,plan);
        currentMethod(m,plan.person,plan.stream,day());
        check(m.currency===plan.currency && m.orderId===plan.orderId && m.attemptId===plan.attemptId &&
          m.wallet===plan.wallet && m.saveConsent===true && m.initialTransactionId===settledReference &&
          (!sale || (sale.customer_reference===m.vaultRef && sale.provider_reference===m.initialTransactionId)));
      }
      await tx.query(`update ${orders} set state=$1 where order_id=$2`,[state,plan.orderId]);
      if(state==='paid')await tx.query(`insert into ${alerts}(order_id,status) values($1,$2)
        on conflict(order_id) do nothing`,[plan.orderId,plan.recognitionConsent?'pending':'private']);
      return state;
    });
  }

  async function give(token,body){
    const t=soulTerms(body);
    const paymentToken=body.paymentToken;
    const reserved=await trans(async tx=>{
      const {actor,person}=await owner(tx,token,t);
      const prior=await tx.query(`select order_id,state,
        (person=$2 and actor=$3 and terms=$4::jsonb) as matches from ${orders}
        where request_id=$1`,[t.requestId,person,actor,JSON.stringify(t)]);
      if(prior.rows.length){
        const r=prior.rows[0];
        check(r.matches);
        return {status:r.state,orderId:r.order_id};
      }
      const plan=Object.freeze({...t,actor,person,orderId:randomUUID(),attemptId:randomUUID()});
      check([d.adapter,d.policy,d.query,d.postings].every(f=>typeof f==='function'));
      let m;
      if(t.wallet){
        check(typeof d.readWalletRegistration==='function' && typeof d.stageWallet==='function' &&
          await d.verifyWallet(tx,plan,paymentToken)===true);
        m={paymentToken};
      }else{
        m=await d.readMethod(tx,person,t.stream);
        const current=currentMethod(m,person,t.stream,day());
        check(current.id===t.id && current.version===t.version && current.currency===t.currency);
      }
      await tx.query(`insert into ${orders}(request_id,person,actor,stream,terms,order_id,attempt_id)
        values($1,$2,$3,$4,$5,$6,$7)`,[t.requestId,person,actor,t.stream,JSON.stringify(t),plan.orderId,plan.attemptId]);
      // The server policy must atomically reserve the canonical attempt,
      // current stream and consent, duplicate guard, TEST controls and handoff.
      // Neither a client flag nor this draft alone can authorize a dispatch.
      check(authorized(await d.policy(tx,plan),plan));
      return {plan,request:paymentRequest(plan,m)};
    });
    if(reserved.status)return reserved;
    const {plan,request}=reserved;
    try{
      const sale=await d.adapter(Object.freeze({organization_id:target.organization,gateway_id:target.gateway,
        provider:'nmi',environment:'sandbox',merchant_reference:'1376550',processor_id:'ccprocessorb',
        currency:plan.currency,route_verified:true,route_id:target.organization.slice(0,-2)+'24',
        vault_route_authorized:true,secret_version:1})).sale(request);
      check((sale.processor_id===undefined || ['ccprocessorb','8548095'].includes(sale.processor_id)) &&
        (sale.currency===undefined || sale.currency===plan.currency) &&
        (sale.amount_minor===undefined || sale.amount_minor===String(plan.cents)));
      if(plan.wallet && ['captured','settled'].includes(sale.status))
        check(await d.stageWallet(walletHandoff(plan,sale))===true);
      return {orderId:plan.orderId,status:await finish(plan,sale)};
    }catch{return {orderId:plan.orderId,status:'review'};}
  }

  // Internal only. No payment capability and no second receipt on late delivery.
  async function onSettlement(orderId){
    check(uuid(orderId));
    const {rows:[r]}=await trans(tx=>tx.query(`select * from ${orders} where order_id=$1`,[orderId]));
    if(!r || r.state!=='review')return false;
    check(r.terms.requestId===r.request_id && r.terms.stream===r.stream &&
      soulFund(r.stream,r.terms.fundId)?.code===r.terms.code && r.terms.route==='ccprocessorb');
    return await finish(Object.freeze({...r.terms,orderId,attemptId:r.attempt_id,person:r.person,actor:r.actor}))==='paid';
  }

  async function handle(req){
    const reply=(body,status=200)=>Response.json(body,{status,headers:{'cache-control':'no-store'}});
    try{
      check(req.method==='POST' && req.url===origin+'/api/soul-fuel' && req.headers.get('origin')===origin &&
        req.headers.get('content-type')?.split(';')[0]==='application/json');
      const bearer=/^Bearer ([^\s]+)$/.exec(req.headers.get('authorization')||'');
      check(bearer);
      const {action,...body}=await req.json();
      if(action==='method' && Object.keys(body).length===1)return reply({method:await method(bearer[1],body.stream)});
      if(action==='give')return reply(await give(bearer[1],body));
    }catch{ /* no provider details sent to the browser */ }
    return reply({status:'held',orderId:null},409);
  }
  return Object.freeze({handle,onSettlement,...recognition(d)});
}
