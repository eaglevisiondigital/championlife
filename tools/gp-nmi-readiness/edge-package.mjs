// Offline assembler. Nothing here deploys or obtains credentials.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
const read = path => readFileSync(new URL(path,import.meta.url),'utf8');
const functions = '../../supabase/functions/';
// Apply the TEST duplicate window only to the order-bound sale/authorization branch.
// Both acceptance bundles carry the same adapter. Leave the shared source untouched.
export function acceptanceAdapter(source) {
  const anchor='...(p.order_reference ? {order_details:{order_id:reference(p.order_reference)},dup_seconds:900}:{}),';
  if(!source.includes(anchor) || source.split('dup_seconds').length!==2) {
    throw Error('Review changed NMI duplicate window');
  }
  return source.replace(anchor,anchor.replace('dup_seconds:900','dup_seconds:1200'));
}
export const names=['nmi-giving','nmi-giving-webhook'];
// Query can select by transaction ID alone. Also verify the original dispatch
// ID on signed webhook and staff recovery of a sale. Adjustment lookups have
// separate matching rules and retain their existing behavior.
function acceptanceExecutor(source) {
  const anchor='result=await query.transaction({transaction_reference:claim.transaction_reference,order_reference:claim.order_reference});';
  if(source.split(anchor).length!==2) throw Error('Review changed NMI recovery');
  return source.replace(anchor,anchor+`
    if(['sale','authorize'].includes(claim.recovery_operation) &&
       (!claim.order_reference || result.order_reference!==claim.order_reference))
      result={status:'review',authoritative:false,category:'routing_error'};`);
}
// Fail closed if the upstream handler changes. Keep all unrelated recovery,
// signature, staff authorization, body and Turnstile checks byte-for-byte.
function acceptanceGateway(source) {
  const insert = (marker, replacement) => {
    if (source.split(marker).length!==2) throw Error('Review changed NMI gateway: '+marker);
    source=source.replace(marker,replacement);
  };
  insert('if(!uuid(data.organization_id)||','if(!scoped(data)||!uuid(data.organization_id)||');
  insert("'frequency','starts_on'", "'frequency','currency','starts_on'");
  insert("'execute','shutdown','batch'", "'execute','monthly_due','shutdown','batch'");
  insert("frequency:data.frequency||'once'", "frequency:data.frequency,currency:data.currency");
  insert("if(data.action==='operations')", `if(data.action==='monthly_due'){
    if(!actor||!uuid(data.instruction_id)||data.payment_token!==undefined)throw Error();
    const due=await rpc('monthly_due',data.organization_id,{instruction_id:data.instruction_id,actor_id:actor});
    return reply(200,await executeDue({config,rpc,readSecret,fetcher},due));
   }
   if(data.action==='operations')`);
  insert("const prepared=await rpc('prepare'", `if(data.operation==='sale'){
    return reply(200,await executeOrder({config,rpc,readSecret,fetcher},p,data.payment_token));
   }
   const prepared=await rpc('prepare'`);
  return "import {scoped} from './runtime.mjs';\nimport {executeOrder,executeDue} from './orders.mjs';\n"+source;
}
export function bundle(name) {
  if(!names.includes(name)) throw Error('Unexpected acceptance function');
  const receiver=name===names[1];
  const gateway=receiver?read('edge/webhook.mjs'):acceptanceGateway(read(functions+name+'/gateway.mjs'));
  const paths=['acceptance-pin.mjs','nmi.mjs','providers.mjs','nmi-executor.mjs','nmi-query.mjs'];
  if(!receiver) paths.push('nmi-executor-batch.mjs');
  const entrypoint_path=name+'/index.ts';
  const files=[
    {name:entrypoint_path,content:read(receiver?'edge/receiver.ts':'edge/donor.ts')},
    {name:name+'/runtime.mjs',content:read('edge/runtime.mjs')},
    {name:name+'/gateway.mjs',content:gateway},
    ...receiver ? [] : [{name:name+'/orders.mjs',content:read('edge/orders.mjs')}],
    ...paths.map(p=>{
      const name='_shared/payments/'+p;
      const source=read(functions+name);
      const content=p==='nmi.mjs'?acceptanceAdapter(source):p==='nmi-executor.mjs'?acceptanceExecutor(source):source;
      return {name,content};
    })
  ];
  return {name,files,entrypoint_path,verify_jwt:false};
}
export const digest=files=>createHash('sha256').update(JSON.stringify(files.map(({name,content})=>[name,content]).sort())).digest('hex');
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  for(const name of names) console.log(name,digest(bundle(name).files));
}
