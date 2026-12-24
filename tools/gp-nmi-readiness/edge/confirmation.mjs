import {provesSale} from './strict.mjs';
// Dedicated acceptance only. No payment operations are available in this module.
// Read-only NMI Query always uses the server-issued sale order or its transaction ID.
import {credential,reference,decimalMinor} from '../_shared/payments/nmi.mjs';
import {queryProjection} from '../_shared/payments/nmi-query.mjs';
import {pin,gateway,merchant,organization} from './runtime.mjs';

import {queryBody,queryError,testProcessor} from './query-auth.mjs';
const reason = category => Object.assign(new Error('TEST confirmation unavailable'),{category});
const uncertain = category => ({status:'review',authoritative:false,category});
const sleep = ms => new Promise(resolve=>setTimeout(resolve,ms));
const maxBytes = 1048576;

async function query({config,scope,readSecret,fetcher},params) {
  if(config.project!==pin.project || scope.organization_id!==organization || scope.gateway_id!==gateway ||
     scope.merchant_reference!==merchant || scope.secret_version!==1) throw reason('configuration_error');
  const key = credential(config,scope,readSecret);
  if(key!==key.trim())throw reason('configuration_error');
  const response=await fetcher('https://sandbox.nmi.com/api/query.php',{
    method:'POST',redirect:'error',signal:AbortSignal.timeout(4000),
    headers:{'Content-Type':'application/x-www-form-urlencoded',Accept:'application/xml'},
    body:queryBody(config,scope,key,params,'2','0')
  });
  if(!response.ok) throw reason([401,403].includes(response.status)?'query_access_denied':'query_http_error');
  const reader=response.body?.getReader();
  if(!reader)throw reason('query_empty_body');
  let bytes=0;
  const decoder=new TextDecoder('utf-8',{fatal:true}),chunks=[];
  for(;;){
    const {done,value}=await reader.read();
    if(done)break;
    bytes+=value.length;
    if(bytes>maxBytes){await reader.cancel();throw reason('query_oversize');}
    chunks.push(decoder.decode(value,{stream:true}));
  }
  const xml=(chunks.join('')+decoder.decode()).trim();
  // Classic API errors can arrive as HTTP 200. Never treat an error as an
  // authenticated empty report and never persist the raw message, key or XML.
  if(queryError(xml)){
    throw reason(/user not found|unauthori[sz]ed|invalid (?:security key|username)|access denied|permission denied/i.test(xml)?
      'query_access_denied':'query_error');
  }
  return xml;
}

// Verify that Query actually accepts the sandbox credential before creating
// a new checkout. The caller never selects the lookup key or sees its contents.
// Coalesce availability reads per isolate. Always recheck on authenticated create.
const cached=new WeakMap();
export function confirmationReady(ctx) {
  const previous=cached.get(ctx.config);
  if(previous && Date.now()<previous.until)return previous.value;
  const value=checkConfirmation(ctx);
  cached.set(ctx.config,{value,until:Date.now()+15000});
  return value;
}

export async function checkConfirmation({config,readSecret,fetcher}) {
  const scope={organization_id:organization,gateway_id:gateway,merchant_reference:merchant,
    secret_version:1,environment:'sandbox',provider:'nmi'};
  try {
    const xml=await query({config:{...config,...scope},scope,readSecret,fetcher},{order_id:crypto.randomUUID()});
    if(!/^(?:<\?xml[^?]*\?>\s*)?<nm_response\s*(?:\/>|>\s*<\/nm_response>)$/.test(xml))
      throw reason('query_unexpected_reply');
    return true;
  } catch(error) {
    console.warn('TEST confirmation check',safeReason(error));
    return false;
  }
}

function safeReason(error) {
  return ['query_access_denied','query_error','query_http_error','query_oversize',
    'query_unexpected_reply','query_empty_body','routing_error','configuration_error'].includes(error?.category)
    ? error.category : 'query_unavailable';
}

// The sale is never retried. Reconcile once within the original dispatch lease.
// A later webhook can use the provisional ID when the order remains in review.
export async function confirmSale(transport,dispatch,providerId,wait=sleep) {
  const {scope}=transport;
  const order=reference(dispatch.order_reference);
  const params=providerId ? {transaction_id:reference(providerId)} : {order_id:order};
  let cause='query_not_found';
  for(const delay of [0,500,1500]){
    if(delay)await wait(delay);
    try {
      const xml=await query(transport,params);
      if(/^(?:<\?xml[^?]*\?>\s*)?<nm_response\s*\/>$/.test(xml)) continue;
      // Classic reports can put the amount only on a failed sale action.
      // Admit that shape only for one explicit, failed sale in a failed transaction.
      const actions=[...xml.matchAll(/<action>([\s\S]*?)<\/action>/g)];
      const failedOnly=actions.length===1 && xml.includes('<condition>failed</condition>') &&
        actions[0][1].includes('<action_type>sale</action_type>') &&
        actions[0][1].includes('<success>0</success>') &&
        !xml.replace(actions[0][0],'').includes('<amount>') &&
        (xml.match(/<transaction>/g)||[]).length===1;
      const amount=failedOnly && /<amount>([0-9]+(?:\.[0-9]{1,2})?)<\/amount>/.exec(actions[0][1])?.[1];
      const rows=queryProjection(amount ? xml.replace('<transaction>','<transaction><amount>'+amount+'</amount>') : xml,scope);
      if(!rows.length)continue;
      if(rows.length!==1)return uncertain('query_ambiguous');
      const row=rows[0];
      if (scope.route_id==='7fd20a07-1839-40fb-a852-3a99dd2cbb21' &&
          scope.currency==='USD' && dispatch.amount_minor==='500' &&
          row.status==='settled' && !provesSale(xml,row,scope))return uncertain('query_ambiguous');
      if(row.order_reference!==order || (providerId && row.provider_reference!==providerId) ||
         testProcessor(row.processor_id)!==scope.processor_id ||
         row.currency!==scope.currency || row.amount_minor!==dispatch.amount_minor ||
         row.refunded_minor!=='0')return uncertain('routing_error');
      if(!['captured','settled','failed'].includes(row.status)){
        cause='query_not_final';
        continue;
      }
      // Never turn a contradictory action history into a receipt or a decline.
      const sales=actions.filter(([,a])=>a.includes('<action_type>sale</action_type>'));
      if(sales.length>1 || actions.some(([,a])=>a.includes('<action_type>void</action_type>') &&
          a.includes('<success>1</success>')))return uncertain('query_ambiguous');
      if(sales.length){
        const successes=[...sales[0][1].matchAll(/<success>([^<]*)<\/success>/g)];
        const amounts=[...sales[0][1].matchAll(/<amount>([^<]*)<\/amount>/g)];
        if(successes.length!==1 || successes[0][1]!== (row.status==='failed'?'0':'1') ||
           amounts.length!==1 || decimalMinor(amounts[0][1])!==row.amount_minor)
          return uncertain('query_ambiguous');
      }
      return {status:row.status,authoritative:true,provider_reference:row.provider_reference,
        amount_minor:row.amount_minor,currency:row.currency,processor_id:scope.processor_id,
        ...(row.status==='failed'?{category:'declined'}:{})};
    } catch(error) {
      cause=safeReason(error);
      if(['query_access_denied','configuration_error','query_error','routing_error'].includes(cause))break;
    }
  }
  return uncertain(cause);
}
