// The narrow 1376550 USD proof must not accept an ambiguous Classic response.
// A captured result remains provisional. This module never issues a request.
import {history} from '../_shared/payments/adjustment.mjs';
import {decimalMinor} from '../_shared/payments/nmi.mjs';
import {testProcessor} from './query-auth.mjs';

export function provesSale(xml,row,scope) {
  try {
    const {payment,actions}=history(xml);
    const identifies=x=> (!Object.hasOwn(x,'transaction_id') || x.transaction_id===row.provider_reference) &&
      (!Object.hasOwn(x,'order_id') || x.order_id===row.order_reference) &&
      (!Object.hasOwn(x,'currency') || x.currency===scope.currency) &&
      (!Object.hasOwn(x,'processor_id') || testProcessor(x.processor_id)===scope.processor_id) &&
      !Object.keys(x).some(k=>/subscription|recurring/.test(k));
    if(!identifies(payment)||payment.condition!=='complete'||!payment.order_id||!payment.transaction_id||
       !payment.processor_id||payment.currency!=='USD'||decimalMinor(payment.amount)!==row.amount_minor)
      return false;
    if(actions.length<1||actions.length>2||actions[0].action_type!=='sale'||
       (actions.length===2&&actions[1].action_type!=='settle'))return false;
    return actions.every(a=>identifies(a)&&a.success==='1'&&decimalMinor(a.amount)===row.amount_minor);
  } catch {return false}
}
