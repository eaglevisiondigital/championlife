import {observe} from './handle.mjs';
// PR 237 only. One checkout capability, one session, no browser-supplied vault
// reference. The single-use payment token never reaches an RPC or a second sale.
import {organization, form, gateway, merchant, pin, scoped as commonScope} from './runtime.mjs';
import {createNmiAdapter, credential, reference} from '../_shared/payments/nmi.mjs';
import {checkConfirmation, confirmSale} from './confirmation.mjs';
import {routeProcessor} from './query-auth.mjs';

const frequencies = new Set(['once','weekly','biweekly','monthly']);
const uuid = x => typeof x==='string' && /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(x);
const amount = x => typeof x==='string' && /^[1-9][0-9]{0,12}$/.test(x);
const createFields = new Set(['action','organization_id','form_id','request_key','capability','receipt_email',
  'donor_name','frequency','currency','lines','challenge_token']);

// The original order contract had one frequency for the whole gift. Do not
// interpret a missing value on a new line as once, monthly or the first line.
function frequenciesMatch(rows, frequency) {
  if (!Array.isArray(rows) || !rows.length || rows.length>9 ||
      rows.some(row=>!row || typeof row!=='object' || Array.isArray(row))) return false;
  if (rows.every(row=>!Object.hasOwn(row,'frequency'))) {
    return frequency==='once' ? rows.length<=6 : frequency==='monthly' && rows.length===1;
  }
  const selected=new Set(rows.map(row=>row.frequency));
  return rows.every(row=>frequencies.has(row.frequency)) &&
    frequency===(selected.size===1 ? rows[0].frequency : 'mixed');
}

// Donor-only extension. The signed receiver and original runtime stay unchanged.
// Fund membership is checked by the locked TEST form and route lookup in SQL.
export function scoped(data) {
  if (data.action!=='create') return commonScope(data);
  const {lines,frequency,currency}=data;
  return data.organization_id===organization && data.form_id===form &&
    Object.keys(data).every(key=>createFields.has(key)) && ['USD','CAD'].includes(currency) &&
    frequenciesMatch(lines,frequency) &&
    lines.every(row=>uuid(row.fund_id) && amount(row.amount_minor) &&
      Object.keys(row).every(key=>['fund_id','amount_minor','frequency'].includes(key))) &&
    new Set(lines.map(row=>row.fund_id.toLowerCase())).size===lines.length;
}

const paid = state => state==='captured' || state==='settled';
const pending = () => ({status:'pending', retry_automatically:false});
const review = () => ({status:'review',category:'unknown',authoritative:false});

function validate(claim, work, expected, instruction) {
  const s = claim.scope;
  if (claim.claimed!==true || claim.operation!=='sale' || claim.session_id!==work.session_id ||
      claim.id!==work.id || claim.order_reference!==work.id || !claim.lease ||
      s.organization_id!==organization || s.gateway_id!==gateway || s.merchant_reference!==merchant ||
      s.secret_version!==1 || s.environment!=='sandbox' || s.provider!=='nmi' || s.route_verified!==true ||
      !routeProcessor(s.route_id) || routeProcessor(s.route_id)!==s.processor_id ||
      !['USD','CAD'].includes(s.currency) || !/^[1-9][0-9]*$/.test(claim.amount_minor)) {
    throw Error('Invalid TEST sale scope');
  }
  if (expected) {
    if (s.route_id!==expected.route_id || s.currency!==expected.currency ||
        claim.amount_minor!==expected.amount_minor || claim.save_method!==expected.save ||
        claim.vault_reference || claim.initial_transaction_id) throw Error('Order scope changed');
  } else if (s.vault_route_authorized!==true || claim.save_method!==false ||
             claim.initiated_by!=='merchant' || !instruction || claim.instruction_id!==instruction) {
    throw Error('Recurring authorization missing');
  }
}

// Both the DB lease and the claim's target must survive handoff. The first
// order sale can add a customer. Later legs receive that reference in memory
// only. Scheduled transactions instead require a fresh server-side mandate.
async function sale(ctx, work, expected, method, instruction) {
  const {config, rpc, readSecret, fetcher} = ctx;
  const scoped = {...config, organization_id:organization, gateway_id:gateway};
  const call = (action,payload) => rpc(action,organization,payload);
  const claim = await call('claim',work);
  if (!claim.claimed) return {result:pending()};
  const lease = {...work,lease:claim.lease};
  try {
    if (config.project!==pin.project || !config.enabled) throw Error('TEST checkout closed');
    validate(claim,work,expected,instruction);
    credential(scoped,claim.scope,readSecret);
  } catch {
    await call('release',lease);
    return {result:{status:'held',retry_automatically:false}};
  }
  const dispatch = await call('handoff',lease);
  let result = review(), saved, provisional;
  try {
    validate(dispatch,work,expected,instruction);
    const scope = {...dispatch.scope};
    if (dispatch.lease!==claim.lease || scope.route_id!==claim.scope.route_id ||
        scope.currency!==claim.scope.currency || dispatch.amount_minor!==claim.amount_minor) {
      throw Error('Handoff changed');
    }
    if (!expected) {
      if (dispatch.vault_reference!==claim.vault_reference ||
          dispatch.initial_transaction_id!==claim.initial_transaction_id ||
          dispatch.instruction_id!==claim.instruction_id) throw Error('Recurring method changed');
      method = {vault_reference:reference(dispatch.vault_reference),
        initial_transaction_id:reference(dispatch.initial_transaction_id),initiated_by:'merchant'};
    } else if (method.vault_reference) {
      if (!expected.authorized || method.initiated_by!=='customer') throw Error('Route unavailable');
      scope.vault_route_authorized = true;
    }
    const transport = {config:scoped,scope,readSecret,fetcher};
    let observed, response;
    // Exactly one sale. Lost responses, incomplete echoes and unknown gateway
    // errors get an independent order lookup, never a second payment request.
    try {
      response = await createNmiAdapter({...transport,observeSale:x=>{observed=x;}}).sale({
        amount_minor:dispatch.amount_minor, method, save_method:dispatch.save_method,
        order_reference:dispatch.order_reference
      });
    } catch {
      // No raw provider errors, payment details or credentials are retained.
    }
    if (response?.status==='failed' && ['declined','expired_card','invalid_payment_method','insufficient_funds'].includes(response.category)) {
      result = {status:'failed',authoritative:true,category:response.category};
    } else {
      provisional = paid(observed?.status) ? observed.providerId : undefined;
      // A known contradiction requires review even if a different record happens to match.
      const processor=observed?.processor;
      const conflict=(processor && processor!==scope.processor_id) ||
        (observed?.currency && observed.currency!==scope.currency) ||
        (observed?.amount && observed.amount!==dispatch.amount_minor);
      result=conflict ? {...review(),category:'routing_error'} :
        await confirmSale(transport,dispatch,provisional);
      if (paid(result.status) && dispatch.save_method && response?.customer_reference) {
        saved = {vault_reference:reference(response.customer_reference),
          initial_transaction_id:result.provider_reference,initiated_by:'customer'};
        if (expected?.recurring) result.customer_reference = saved.vault_reference;
      }
    }
    // Only non-sensitive status codes and the generated attempt ID.
    console.info('TEST sale confirmation',JSON.stringify({attempt:work.id,
      http:observed?.http??null,code:observed?.code??null,
      sale:observed?.status??'unavailable',outcome:result.status,category:result.category??null}));
  } catch {
    result = review();
  }
  if (provisional) result.provider_reference = provisional;
  const view = await call('complete',{...lease,...result});
  if(expected && !instruction && !expected.recurring && !expected.save && expected.currency==='USD' &&
      expected.route_id==='7fd20a07-1839-40fb-a852-3a99dd2cbb21' && expected.amount_minor==='500' &&
      result.authoritative===true && result.status==='captured' && result.provider_reference &&
      view.operation_status==='captured'){
    try{
      const later=await observe({...ctx,confirmSale},organization,work.session_id,work.id,result.provider_reference);
      if(later.verified)return {result:later.view,saved};
    }catch{ /* unresolved lookup stays in the database for review */ }
  }
  return {result:view,saved};
}

export async function executeOrder(ctx, request, paymentToken) {
  if (!request.capability_hash || typeof paymentToken!=='string' ||
      !/^[A-Za-z0-9_-]{8,256}$/.test(paymentToken) || /^\d{13,19}$/.test(paymentToken) ||
      typeof request.save_method!=='boolean') throw Error('Order authorization missing');
  // Do not start a payment plan on a stale readiness check. An existing
  // checkout can always be read through the separate status action.
  if (!await checkConfirmation(ctx))
    return {sandbox:true,status:'confirmation_unavailable',retry_automatically:false};
  const order = await ctx.rpc('prepare_order',organization,request);
  if (order.existing) return order.existing;
  const {session_id,currency,attempts,frequency} = order;
  const recurring = frequency!=='once';
  if (session_id!==request.session_id || !['USD','CAD'].includes(currency) ||
      !frequenciesMatch(attempts,frequency) || attempts[0].leg_id!==request.leg_id ||
      attempts.some(a=>!uuid(a.id) || !uuid(a.leg_id) || !amount(a.amount_minor) || !routeProcessor(a.route_id)) ||
      new Set(attempts.map(a=>a.id)).size!==attempts.length ||
      new Set(attempts.map(a=>a.leg_id)).size!==attempts.length ||
      request.save_method!==(recurring || attempts.length>1) ||
      attempts.length>1 && order.vault_route_authorized!==true) throw Error('Invalid checkout plan');
  let method = {payment_token:paymentToken};
  let result;
  for (const [i,leg] of attempts.entries()) {
    const expected = {...leg,currency,recurring,save:i===0 && request.save_method,
      authorized:order.vault_route_authorized===true};
    const step = await sale(ctx,{session_id,id:leg.id},expected,method);
    result = step.result;
    if (i===0) method = step.saved;
    if (i===attempts.length-1) break;
    // Never resend a token, charge the next leg after an uncertain outcome,
    // or synthesize a successful posting for an unattempted designation.
    if (!paid(result.operation_status) || !method) {
      return ctx.rpc('stop_order',organization,{session_id,capability_hash:request.capability_hash});
    }
  }
  return result;
}

export async function executeDue(ctx, due, instruction) {
  if (!uuid(instruction) || !uuid(due?.session_id) || !uuid(due.id)) throw Error('No authorized recurring charge');
  const {result} = await sale(ctx,{session_id:due.session_id,id:due.id},null,null,instruction);
  return result;
}
