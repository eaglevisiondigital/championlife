// Classic Query only. This binding is independent of payment and signing keys.
import {pin,organization,gateway,merchant,queryBinding} from './runtime.mjs';

function invalid() {
  throw Object.assign(new Error('TEST Query configuration unavailable'),{category:'configuration_error'});
}

export function queryBody(config,scope,readSecret,params,limit,page) {
  const fields=Object.keys(params).sort().join(',');
  const batch=fields==='condition,end_date,start_date' && params.condition==='complete';
  // The server may omit the merchant only on an independently verified batch route.
  const verifiedBatch=batch && scope.merchant_reference===undefined &&
    scope.route_verified===true && routeProcessor(scope.route_id)===scope.processor_id &&
    !!scope.processor_id;
  if(config.project!==pin.project || config.acceptance_pin?.project!==pin.project ||
     config.acceptance_pin?.name!==pin.name || config.enabled!==true ||
     config.organization_id!==organization || config.gateway_id!==gateway ||
     scope.organization_id!==organization || scope.gateway_id!==gateway ||
     scope.provider!=='nmi' || scope.environment!=='sandbox' || scope.secret_version!==1 ||
     (scope.merchant_reference!==merchant && !verifiedBatch) ||
     (!batch && fields!=='order_id' && fields!=='transaction_id')) invalid();

  let key;
  try { key=readSecret(queryBinding); } catch { invalid(); }
  if(typeof key!=='string' || key.length<12 || key.length>512 ||
     key!==key.trim() || /[\x00-\x1f\x7f]/.test(key)) invalid();
  return new URLSearchParams({...params,security_key:key,result_limit:limit,page_number:page});
}

export function accessDenied(xml) {
  return /user\s+not\s+found|unauthori[sz]ed|invalid (?:security key|username|password|credentials)|(?:access|permission) denied|authentication failed/i.test(xml);
}

export function queryError(xml) {
  return accessDenied(xml) || /<error(?:_response|_message)?[\s/>]/i.test(xml);
}

// The TEST gateway can echo processor numbers instead of route aliases.
export function testProcessor(id) {
  return id==='8548094'?'ccprocessora':id==='8548095'?'ccprocessorb':id;
}

const processors = new Map([
  ['7fd20a07-1839-40fb-a852-3a99dd2cbb21','ccprocessora'],
  ['7fd20a07-1839-40fb-a852-3a99dd2cbb24','ccprocessorb']
]);
export const routeProcessor = route => processors.get(route);

// Only claimed 1376550 sales and adjustments may accept the numeric equivalent of the
// server-selected route. Keep other echoes unchanged for strict rejection.
export function saleProcessor(config,scope,id) {
  if (config.project!==pin.project || scope.organization_id!==organization ||
      scope.gateway_id!==gateway || scope.merchant_reference!==merchant ||
      scope.provider!=='nmi' || scope.environment!=='sandbox' || scope.secret_version!==1 ||
      scope.route_verified!==true || !scope.processor_id ||
      routeProcessor(scope.route_id)!==scope.processor_id) return id;
  return testProcessor(id);
}
