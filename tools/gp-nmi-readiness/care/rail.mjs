// Server-only adapter for TEST recurring care. No transport, keys, schedulers or
// checkout activation here. The application owns identity and durable reservations.
import {gateway,merchant,organization,pin} from '../edge/runtime.mjs';
import {routeProcessor,testProcessor} from '../edge/query-auth.mjs';
import {reference} from '../../../supabase/functions/_shared/payments/nmi.mjs';

// These are 1376550 aliases only. A missing processor binding never falls back
// to Online. A designation and a route must BOTH match the stored instruction.
const routes = new Map([
  ['1211','Online'],['1212','Online'],['1217','Online'],
  ['21132','SowGo'],['21131','SowGo'],['4144','SowGo'],
  ['1214','Kids'],['1215','Youth']
]);
const definitive = new Set(['declined','expired_card','invalid_payment_method','insufficient_funds']);
const requireMatch = ok => { if (!ok) throw Error('Recurring care held'); };
const review = () => ({status:'review',reference:null,reason:'verification_required'});

function scope(gift) {
  const designation = routes.get(String(gift.code));
  const outreach = designation === 'SowGo';
  const route = '7fd20a07-1839-40fb-a852-3a99dd2cbb' + (outreach ? '24' : '21');
  requireMatch(gift.merchant === merchant && ['Online','SowGo'].includes(designation) && gift.processor === designation &&
    gift.processorId === (outreach ? '8548095' : '8548094') &&
    ['monthly','weekly','biweekly'].includes(gift.frequency) &&
    ['USD','CAD'].includes(gift.currency) && Number.isSafeInteger(gift.cents) &&
    gift.cents > 0 && gift.cents <= 9999999999999);
  return Object.freeze({
    project:pin.project, organization_id:organization, gateway_id:gateway,
    environment:'sandbox', provider:'nmi', merchant_reference:merchant,
    instruction_id:reference(gift.id), accounting_code:String(gift.code),
    route_id:route, processor_id:routeProcessor(route),
    currency:gift.currency, amount_minor:String(gift.cents), frequency:gift.frequency,
    vault_reference:reference(gift.vaultRef)
  });
}

function publicComponent(data, currency) {
  requireMatch(data?.merchantId === merchant && data.testMode === true &&
    Array.isArray(data.currencies) && data.currencies.includes(currency) &&
    typeof data.component_key === 'string' && /^[A-Za-z0-9]{6}(-[A-Za-z0-9]{6}){3}$/.test(data.component_key));
  return {component_key:data.component_key,currency,merchantId:merchant,testMode:true};
}

// claim must atomically compare the authorized, current method/mandate and
// reserve this operation exactly once. No operation can be retried by this
// module. adapter(scope) supplies a server-side createNmiAdapter instance.
async function reserve(d,gift,operation,operationId) {
  const request = Object.freeze({...scope(gift),operation,order_reference:reference(operationId)});
  requireMatch(request.order_reference !== request.vault_reference &&
    !['142b386e-c88e-4e16-b0b5-cc6da822824a','960c7207-aea4-4036-990f-de78fcd47573']
      .includes(request.order_reference.toLowerCase()) &&
    typeof d.adapter === 'function' &&
    (operation === 'sale' ? typeof d.query === 'function' && typeof d.postings === 'function'
      : typeof d.readVault === 'function'));
  const proof = await d.claim(request);
  requireMatch(proof?.claimed === true && proof.authorized === true && proof.route_verified === true &&
    proof.vault_route_authorized === true &&
    Object.keys(request).every(k => proof[k] === request[k]));
  if (operation === 'sale') {
    requireMatch(proof.query_ready === true && proof.dispatch_allowed === true);
    reference(proof.initial_transaction_id);
    requireMatch(!gift.initialTransactionId || proof.initial_transaction_id === gift.initialTransactionId);
  }
  const adapterScope = Object.freeze({...request,route_verified:true,vault_route_authorized:true,secret_version:1});
  return {request,initial:proof.initial_transaction_id,adapter:d.adapter(adapterScope)};
}

function matchesAttempt(row,req) {
  return row?.merchant_reference === merchant && row.order_reference === req.order_reference &&
    testProcessor(row.processor_id) === req.processor_id &&
    row.currency === req.currency && row.amount_minor === req.amount_minor;
}

function settled(gift,req,q,tx,rows) {
  if(!Array.isArray(rows))return review();
  const [leg] = rows;
  if (q.status !== 'settled' || rows.length !== 1 ||
      !matchesAttempt(leg,req) || leg.provider_reference !== tx ||
      leg.instruction_id !== req.instruction_id || leg.accounting_code !== req.accounting_code ||
      leg.organization_id !== organization || leg.gateway_id !== gateway ||
      leg.kind !== 'gift' || leg.original_id !== null || (gift.fundId && leg.fund_id !== gift.fundId) ||
      leg.source !== 'nmi_sandbox' || leg.valid !== true || leg.status !== 'settled') return review();
  reference(leg.id);
  reference(leg.line_id);
  return {status:'paid',reference:tx,reason:null};
}

export function createRail(dependencies = {}) {
  const d = Object.freeze({...dependencies});
  return Object.freeze({
    async fields(gift) {
      try {
        const req = scope(gift);
        return publicComponent(await d.readFields(req),req.currency);
      } catch { throw Error('TEST card fields unavailable'); }
    },

    async replace(gift,token,operationId) {
      try {
        requireMatch(typeof token === 'string' && /^[A-Za-z0-9_-]{8,256}$/.test(token) &&
          !/^[0-9_-]+$/.test(token) && token !== gift.vaultRef && token !== operationId);
        const {request,adapter} = await reserve(d,gift,'create_customer',operationId);
        // Create a new vault customer, never mutate a shared sibling's binding.
        // No payment, authorization, or sale is needed to add a vaulted card.
        const added = await adapter.create_customer({
          customer_id:request.order_reference,payment_token:token
        });
        requireMatch(added?.status === 'tokenized' && added.customer_reference === request.order_reference);
        // Normalized create_customer doesn't supply expiry. Require a trusted
        // independent vault projection before returning a new binding.
        const card = await d.readVault(request);
        const current = new Date(d.now ? d.now() : Date.now()).toISOString().slice(0,7);
        requireMatch(card?.verified === true && card.merchantId === merchant && card.testMode === true &&
          card.customer_reference === added.customer_reference && card.active === true &&
          typeof card.expiry === 'string' && /^20\d\d-(0[1-9]|1[0-2])$/.test(card.expiry) &&
          card.expiry >= current && typeof card.last4 === 'string' && /^\d{4}$/.test(card.last4) &&
          (added.last4 === undefined || added.last4 === card.last4));
        return {vaultRef:card.customer_reference,expiry:card.expiry,last4:card.last4};
      } catch { throw Error('TEST replacement unconfirmed'); }
    },

    // Trusted reconciliation hook for a later independently verified result.
    // It can never create a new sale, issue credentials or change an amount.
    async settlement(gift,operationId){
      try{
        const req=Object.freeze({...scope(gift),operation:'sale',order_reference:reference(operationId)});
        const q=await d.query(req);
        if(!matchesAttempt(q,req) || q.authoritative!==true || q.refunded_minor!=='0')return review();
        const tx=reference(q.provider_reference);
        return settled(gift,req,q,tx,await d.postings(req,tx));
      }catch{return review();}
    },

    async charge(gift,operationId) {
      try {
        const {request:req,adapter,initial} = await reserve(d,gift,'sale',operationId);
        const result = await adapter.sale({
          amount_minor:req.amount_minor,order_reference:req.order_reference,save_method:false,
          method:{vault_reference:req.vault_reference,initial_transaction_id:initial,initiated_by:'merchant'}
        });
        if ((result.processor_id !== undefined && testProcessor(result.processor_id) !== req.processor_id) ||
            (result.currency !== undefined && result.currency !== req.currency) ||
            (result.amount_minor !== undefined && result.amount_minor !== req.amount_minor)) return review();
        const failed = result.status === 'failed' && definitive.has(result.category);
        if (!failed && !['captured','settled'].includes(result.status)) return review();
        // Query projects a single unambiguous order, independently of the sale
        // response. A captured payment alone can never produce a receipt.
        const q = await d.query(req);
        if (!matchesAttempt(q,req) || q.authoritative !== true || q.refunded_minor !== '0') return review();
        const tx = reference(q.provider_reference);
        if (result.provider_reference !== undefined && tx !== result.provider_reference) return review();
        const rows = await d.postings(req,tx);
        if (!Array.isArray(rows)) return review();
        if (failed) {
          if (rows.length || q.status !== 'failed' || q.category !== result.category) return review();
          return {status:'declined',reference:tx,reason:q.category};
        }
        if(result.provider_reference!==tx)return review();
        return settled(gift,req,q,tx,rows);
      } catch { return review(); }
    }
  });
}
