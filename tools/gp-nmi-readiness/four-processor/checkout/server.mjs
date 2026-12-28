// Server-only module. No public invocation on import, ambient network or
// fallback to 1376550. Authorization and sale claims use committed SQL calls.
import {checkoutPlan, merchant, origin, verifyMap} from '../plan.mjs';
import {privateName,publicName} from '../stage.mjs';
import {createTransport} from './transport.mjs';
import {createStore} from './store.mjs';

const assert = ok => { if (!ok) throw Error('Checkout held'); };
const exact = (x, keys) => x && Object.getPrototypeOf(x) === Object.prototype &&
  Object.keys(x).length === keys.length && keys.every(k => Object.hasOwn(x,k));
const id = value => typeof value === 'string' &&
  /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(value) &&
  !['142b386e-c88e-4e16-b0b5-cc6da822824a','960c7207-aea4-4036-990f-de78fcd47573'].includes(value);

async function hash(value) {
  const digest = await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('');
}

function allowed(permit,plan,purpose) {
  assert(permit?.merchant===merchant && id(permit.checkout) && permit.current===true &&
    permit[purpose]===true && Array.isArray(permit.lines) && permit.lines.length===plan.legs.length);
  const first=plan.legs[0].processor;
  const once=permit.saveCard===false;
  if (Object.hasOwn(permit,'saveCard')) {
    assert(once && plan.legs.length===1 && ['USD','CAD'].includes(permit.currency) &&
      plan.legs[0].code==='1211' && plan.legs[0].amount_minor==='500');
  }
  for (const [i,leg] of plan.legs.entries()) {
    const line=permit.lines[i], p=permit.processors?.[leg.destination];
    assert(leg.currency===permit.currency && leg.code===line.code && leg.amount_minor===line.amount_minor);
    assert(p?.active===true && p.processor===leg.processor && p.mid===leg.mid &&
      p.queryVerified===true && Array.isArray(p.currencies) && p.currencies.includes(leg.currency));
    if (once) continue;
    if (i===0) assert(p.vaultCreate===true);
    else assert(Array.isArray(p.reuseFrom) && p.reuseFrom.includes(first));
  }
}

// Re-derive every route and amount from the frozen grant. A browser never
// supplies processor IDs, merchant IDs, vault IDs or individual references.
async function authorizedPlan(map,permit,order) {
  assert(id(order) && Array.isArray(permit?.lines));
  return checkoutPlan(map,order,permit.lines,permit.currency);
}
async function match(map,permit,snapshot) {
  assert(snapshot && snapshot.checkout===permit?.checkout && id(snapshot.checkout));
  const {plan,lines}=snapshot, expected=await authorizedPlan(map,permit,plan.order);
  assert(plan.merchant===merchant && plan.mode==='test_only' &&
    plan.legs.length===expected.legs.length && lines.length===plan.legs.length);
  for (const [i,leg] of plan.legs.entries()) {
    assert(id(leg.reference) && leg.reference===lines[i].reference &&
      Object.keys(expected.legs[i]).every(k=>k==='reference' || leg[k]===expected.legs[i][k]));
  }
}

function project(snapshot) {
  const {plan,lines}=snapshot;
  const result=plan.legs.map(({code,amount_minor,currency},i)=>{
    const status=lines[i].status;
    return {code,amount_minor,currency,status:status==='dispatching'?'review':status};
  });
  const confirmed=result.filter(l=>['settled','captured'].includes(l.status)).length;
  const status=confirmed===result.length
    ? (result.every(l=>l.status==='settled')?'settled':'captured')
    : confirmed ? 'partial' : result.some(l=>l.status==='declined')?'declined':'review';
  return {order:plan.order,status,lines:result};
}

// The one-time token and Vault handle live only in this stack. Stop at the
// first unconfirmed leg, regardless of whether the earlier ones succeeded.
async function dispatch(store,transport,plan,token,once) {
  const {order}=plan;
  assert(!once || plan.legs.length===1);
  await store.begin(order,await hash(token));
  let method={payment_token:token};
  for (const [i,leg] of plan.legs.entries()) {
    const nonce=await store.claim(order,leg.reference);
    let sale, result;
    try {
      sale=once ? await transport.saleOnce(leg,token) : await transport.sale(leg,method);
      if (sale.status==='declined') result={status:'declined'};
      else {
        assert(sale.status==='approved');
        if (!once && i===0) method={customer_vault_id:sale.vault,initial_transaction_id:sale.transaction};
        result=await transport.lookup(leg,sale.transaction);
      }
    } catch {
      result={status:'review',transaction:sale?.transaction};
    }
    // Never retry after an ambiguous database acknowledgement. An outstanding
    // dispatch is visible to recovery, even if its response could not be stored.
    await store.observe(order,leg.reference,nonce,result);
    if (!['captured','settled'].includes(result.status)) break;
  }
}

function gateway({readSecret,fetcher},check) {
  return createTransport({readSecret:async name=>{
    assert(name===privateName);
    const value=await readSecret(name);
    const permit=await check();
    assert(typeof value==='string' && await hash(value)===permit.privatePin);
    return value;
  },fetcher:async (url,init)=>{
    // Read fresh independent authority immediately before each outbound call.
    // A revoked control between a sale and Query stops all further dispatch.
    await check();
    return fetcher(url,init);
  }});
}
function reply(body,status=200) {
  return Response.json(body,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
}

async function requestData(request) {
  const url=new URL(request.url);
  assert(request.method==='POST' && url.origin===origin && url.pathname==='/gp-split/checkout' &&
    !url.search && request.headers.get('origin')===origin &&
    request.headers.get('content-type')==='application/json');
  const cookies=(request.headers.get('cookie')||'').split(';').map(s=>s.trim())
    .filter(s=>s.startsWith('__Host-gp-split='));
  assert(cookies.length===1 && /^__Host-gp-split=[a-f0-9]{64}$/.test(cookies[0]));
  const reader=request.body.getReader();
  const decoder=new TextDecoder('utf-8',{fatal:true});
  let raw='',size=0;
  try {
    while (true) {
      const {value,done}=await reader.read();
      if (done) break;
      size+=value.byteLength;
      assert(size<=4096);
      raw+=decoder.decode(value,{stream:true});
    }
    raw+=decoder.decode();
  } finally { await reader.cancel(); }
  const data=JSON.parse(raw);
  assert(raw===JSON.stringify(data)); // Refuse duplicate keys.
  return {data,ticket:await hash(cookies[0].split('=')[1])};
}

export function createCheckout({routing,query,readSecret,fetcher}) {
  const store=createStore(query), map=structuredClone(routing);
  // Session issuance is external. An empty grants table cannot initiate a gift.
  return async function handle(request) {
    try {
      const {data,ticket}=await requestData(request);
      await verifyMap(map);
      const permission=async()=> {
        const [row]=await query('select gp_split_test.permission($1) as permit',[ticket]);
        assert(id(row?.permit?.checkout));
        return row.permit;
      };
      const permit=await permission();
      if (data.action==='availability') {
        assert(exact(data,['action']));
        const old=await store.readByCheckout(permit.checkout);
        if (old) return reply({available:false,existing:project(old)});
        const plan=await authorizedPlan(map,permit,crypto.randomUUID());
        allowed(permit,plan,'dispatch');
        return reply({available:true,merchant,testMode:true,
          ...(permit.saveCard===false?{saveCard:false,currency:permit.currency}:{})});
      }
      if (data.action==='reserve') {
        assert(exact(data,['action','currency','consent','lines']) &&
          data.consent===(permit.saveCard===false?'checkout-once-v1':true));
        const order=crypto.randomUUID();
        const plan=await checkoutPlan(map,order,data.lines,data.currency);
        allowed(permit,plan,'dispatch');
        const publicKey=await readSecret(publicName);
        assert(typeof publicKey==='string' && /^[A-Za-z0-9]{6}(-[A-Za-z0-9]{6}){3}$/.test(publicKey));
        assert(await hash(publicKey)===permit.publicPin);
        const [r]=await query('select gp_split_test.prepare($1,$2,$3) as ok',
          [ticket,permit.checkout,JSON.stringify(plan)]);
        assert(r?.ok===true);
        const current=await permission();
        assert(current.checkout===permit.checkout && current.publicPin===permit.publicPin &&
          current.saveCard===permit.saveCard);
        allowed(current,plan,'dispatch');
        return reply({order,publicKey});
      }
      const submit=data.action==='submit';
      assert((submit||data.action==='status') && id(data.order) &&
        exact(data,submit?['action','order','payment_token']:['action','order']));
      const row=await store.readByCheckout(permit.checkout);
      assert(row?.plan.order===data.order);
      await match(map,permit,row);
      if (!submit || row.started) return reply(project(row));
      const token=data.payment_token;
      assert(typeof token==='string' && /^[a-zA-Z0-9_-]{8,256}$/.test(token) && !/^\d{13,19}$/.test(token));
      allowed(permit,row.plan,'dispatch');
      const io=gateway({readSecret,fetcher},async()=>{
        const current=await permission();
        assert(current.checkout===row.checkout && current.saveCard===permit.saveCard);
        allowed(current,row.plan,'dispatch');
        return current;
      });
      try {
        await dispatch(store,io,row.plan,token,permit.saveCard===false);
      } catch {
        // A concurrent submit may already own the claim. Only read its outcome.
      }
      return reply(project(await store.read(data.order)));
    } catch {
      return reply({available:false,retry_automatically:false},403);
    }
  };
}

// Separate privileged worker, never a browser action. It can observe an
// outstanding transaction, but cannot create a method, sale or new dispatch.
export function createRecovery({routing,query,readSecret,fetcher}) {
  const store=createStore(query), map=structuredClone(routing);
  return async function recover(order,reference) {
    try {
      assert(id(order) && id(reference));
      const row=await store.read(order);
      const i=row.plan.legs.findIndex(leg=>leg.reference===reference);
      assert(i>=0);
      const prior=row.lines[i];
      assert(['review','dispatching','captured'].includes(prior.status));
      const io=gateway({readSecret,fetcher},async()=>{
        const [{permit}]=await query('select gp_split_test.review_permission($1) as permit',[order]);
        await match(map,permit,row);
        allowed(permit,row.plan,'recovery');
        return permit;
      });
      const result=await io.lookup(row.plan.legs[i],prior.transaction);
      if (prior.status==='captured') {
        if (result.status==='settled') await store.settle(order,reference,result.transaction);
      } else await store.recover(order,reference,result.transaction,result.status);
      return project(await store.read(order));
    } catch { throw Error('Hold for independent review'); }
  };
}
