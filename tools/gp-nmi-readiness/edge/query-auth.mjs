// Classic Query only, in the dedicated TEST bundles. This is the API-permission
// private security key, never a portal user's password or a partner V4 key.
import {pin,organization,gateway,merchant} from './runtime.mjs';

export function queryBody(config,scope,key,params,limit,page) {
  // batch_scope omits merchant_reference. It still pins the verified route and gateway.
  const batch=params.condition==='complete';
  if(config.project!==pin.project || scope.organization_id!==organization ||
     scope.gateway_id!==gateway || scope.provider!=='nmi' || scope.environment!=='sandbox' ||
     scope.secret_version!==1 || key.trim()!==key ||
     (scope.merchant_reference!==merchant &&
      !(batch && scope.merchant_reference===undefined && scope.route_verified===true &&
        [organization.slice(0,-2)+'21',organization.slice(0,-2)+'24'].includes(scope.route_id))) ||
     !['order_id','transaction_id','condition,end_date,start_date'].includes(Object.keys(params).sort().join(',')))
    throw Object.assign(new Error('Invalid TEST Query scope'),{category:'configuration_error'});
  return new URLSearchParams({username:'api_key',password:key,...params,result_limit:limit,page_number:page});
}

export function queryError(xml) {
  return /<error(?:_response|_message)?[\s/>]/i.test(xml);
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
