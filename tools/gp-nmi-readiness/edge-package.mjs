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
// Observe only the bounded, normalized response before the shared adapter
// validates its echoes. Never pass raw gateway data to the donor or logs.
function acceptanceSale(source) {
  const anchor='const result = normalizeNmi(data, op, res.status);';
  const input='fetcher = fetch,';
  const read='const reader = res.body?.getReader();';
  if([anchor,input,read].some(a=>source.split(a).length!==2))
    throw Error('Review changed sale adapter');
  return "import {saleProcessor} from '../../nmi-giving/query-auth.mjs';\n"+
    source.replace(input,input+' observeSale,')
    .replace(read,'if (op === "sale" && observeSale) observeSale({http:res.status});\n    '+read)
    .replace(anchor,anchor+`
    if (['sale','refund','void'].includes(op) && result.processor_id) result.processor_id = saleProcessor(config, scope, result.processor_id);
    if (op === "sale" && observeSale) observeSale({
      http:res.status,code:/^[0-9]{3}$/.test(String(data?.response_code))?String(data.response_code):null,
      status:result.status,category:result.category,providerId:result.provider_reference,
      processor:result.processor_id,currency:result.currency,amount:result.amount_minor
    });`);
}
export const names=['nmi-giving','nmi-giving-webhook'];
function edit(s,match,value){
  if (!match || s.split(match).length!==2) throw Error('Review changed TEST executor');
  return s.replace(match,()=>value);
}
// Keep the shared runtime unchanged. Replace its two generic adjustment paths
// in the pinned TEST packages only, including webhook-driven recovery.
function withAdjustments(s,receiver){
  s=edit(s,' let claim=await rpc(',[
    " if(!adjust.cleanRequest(session_id,id))return {status:'held',retry_automatically:false};",
    ' let claim=await rpc('].join('\n'));
  s=edit(s,' const recovery=',[
    ' const initial=structuredClone(claim);',
    ' const eligible=c=>adjust.pinned(c,config,organization_id,session_id,id,'+receiver+');',
    " if(adjust.adjustment(claim)&&!eligible(claim)) { await rpc('release',organization_id,{session_id,id,lease:claim.lease});return {status:'held',retry_automatically:false} }",
    ' const recovery='].join('\n'));
  const anchor="  if(['sale','authorize'].includes(op)){";
  const branch=[
    '  if(adjust.adjustment(initial)||adjust.adjustment(claim)){',
    '   if(!eligible(claim)||!adjust.unchanged(initial,claim))throw Error("TEST scope mismatch");',
    '   const action=adjust.kind(claim);',
    "   const byQuery=op==='transaction';",
    '   const observed=byQuery?null:await adapter[action]({transaction_reference:claim.transaction_reference,',
    "      ...(action==='refund'?{amount_minor:claim.amount_minor}:{})});",
    '   const reference=byQuery?claim.parent_provider_reference:adjust.directID(claim,observed);',
    '   if(!reference)result=adjust.review();',
    '   else{',
    '     provisional=reference;',
    '     const original=await query.transaction({transaction_reference:claim.transaction_reference,adjustment:true});',
    '     result=adjust.checked(claim,reference,original);',
    '   }',
    "  }else if(['sale','authorize'].includes(op)){"
  ].join('\n');
  s=edit(s,anchor,branch);
  const oldRecovery=s.match(/    if\(claim\.recovery_operation==='refund'\)[^\n]*\n    if\(claim\.recovery_operation==='void'[^\n]*\n/)?.[0];
  const oldDirect=s.match(/  \}else if\(\['refund','void'\]\.includes\(op\)\)\{[\s\S]+?(?=  \}else if\(op==='recurring_create'\))/)?.[0];
  s=edit(edit(s,oldRecovery,''),oldDirect,'');
  return "import * as adjust from './adjustment.mjs';\n"+s;
}
// Query can select by transaction ID alone. Also verify the original dispatch
// ID on signed webhook and staff recovery of a sale. Adjustment lookups have
// separate checks against the original sale and its action history.
function acceptanceExecutor(source, receiver) {
  if(createHash('sha256').update(source).digest('hex')!=='1936675b44a0983d2a8f450e0b792ef0c3b0ef830ec202b8a26c308b6331291d')
    throw Error('Review changed shared executor before enabling TEST recovery');
  source=withAdjustments(source,receiver);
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
  insert("return reply(200,await rpc('form',data.organization_id,{form_id:data.form_id}));", `
    const view=await rpc('form',data.organization_id,{form_id:data.form_id});
    if(view.available===true && view.sandbox===true)
      view.confirmation_ready=await confirmationReady({config,fetcher,readSecret});
    return reply(200,view);`);
  insert("return reply(200,await rpc('create',data.organization_id,payload));", `
    if(!await checkConfirmation({config,fetcher,readSecret}))
      return reply(200,{sandbox:true,status:'confirmation_unavailable',retry_automatically:false});
    return reply(200,await rpc('create',data.organization_id,payload));`);
  insert("if(data.action==='operations')", `if(data.action==='monthly_due'){
    if(!actor||!uuid(data.instruction_id)||data.payment_token!==undefined)throw Error();
    if(!await checkConfirmation({config,fetcher,readSecret}))
      return reply(200,{sandbox:true,status:'confirmation_unavailable',retry_automatically:false});
    const due=await rpc('monthly_due',data.organization_id,{instruction_id:data.instruction_id,actor_id:actor});
    return reply(200,await executeDue({config,rpc,readSecret,fetcher},due,data.instruction_id));
   }
   if(data.action==='operations')`);
  insert("const prepared=await rpc('prepare'", `if(data.operation==='sale'){
    return reply(200,await executeOrder({config,rpc,readSecret,fetcher},p,data.payment_token));
   }
   const prepared=await rpc('prepare'`);
  return "import {checkConfirmation,confirmationReady} from './confirmation.mjs';\nimport {scoped,executeOrder,executeDue} from './orders.mjs';\n"+source;
}
// Keep the shared adapter unchanged. Wire only the two acceptance bundles.
// Never let an HTTP 200 Classic error become an authenticated empty batch.
export function acceptanceQuery(source,name) {
  const edits=[
    ["import {credential,NmiFailure,reference,decimalMinor}", "import {NmiFailure,reference,decimalMinor}"],
    ['const key=credential(config,scope,readSecret);let response;', 'let response;'],
    ['async function page(params,page){','async function page(params,page,adjustment=false){'],
    ['async transaction({transaction_reference,order_reference})','async transaction({transaction_reference,order_reference,adjustment=false})'],
    ['{order_id:reference(order_reference)},0);','{order_id:reference(order_reference)},0,adjustment);'],
    ["new URLSearchParams({security_key:key,...params,result_limit:'100',page_number:String(page)})",
      "queryBody(config,scope,readSecret,params,'100',String(page))"],
    ["return queryProjection(new TextDecoder().decode(bytes),scope);",
      `const xml=new TextDecoder('utf-8',{fatal:true}).decode(bytes).trim();
  if(queryError(xml))fail();
  if(/^(?:<\\?xml[^?]*\\?>\\s*)?<nm_response\\s*\\/>$/.test(xml))return [];
  const rows=queryProjection(xml,scope);
  if(!rows.length && !/^(?:<\\?xml[^?]*\\?>\\s*)?<nm_response>\\s*<\\/nm_response>$/.test(xml))fail();
  return rows.map(row=>({...row,processor_id:testProcessor(row.processor_id),...(adjustment?{adjustmentHistory:history(xml)}:{})}));`]
  ];
  for(const [needle,change] of edits) {
    if(source.split(needle).length!==2)throw Error('Review changed TEST Query adapter');
    source=source.replace(needle,change);
  }
  return `import {history} from './adjustment.mjs';\nimport {queryBody,queryError,testProcessor} from '../../${name}/query-auth.mjs';\n`+source;
}
// The draft receiver has no payment executor, sandbox donor runtime or
// dependency on the retired merchant's checkout keys. Use the same bounded
// raw-body verifier as the four-processor receiver, with the giving RPC here.
export function bundle(name) {
  if(name!==names[1]) return historicalBundle(name);
  const entrypoint_path=name+'/index.ts';
  const envelope=edit(read('four-processor/webhook/envelope.mjs'),
    '../../../../supabase/functions/_shared/', '../_shared/');
  const files=[
    {name:entrypoint_path,content:read('edge/registered.ts')},
    {name:name+'/gateway.mjs',content:read('edge/registered.mjs')},
    {name:name+'/envelope.mjs',content:envelope},
    ...['nmi.mjs','providers.mjs','acceptance-pin.mjs'].map(file=>{
      const path='_shared/payments/'+file;
      return {name:path,content:read(functions+path)};
    }),
  ];
  return {name,files,entrypoint_path,verify_jwt:false};
}

// Keep the old fixture assembler available for the historical offline suites.
export function historicalBundle(name) {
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
    {name:name+'/query-auth.mjs',content:read('edge/query-auth.mjs')},
    ...receiver ? [] : [{name:name+'/orders.mjs',content:read('edge/orders.mjs')}],
    ...['confirmation','handle','strict'].map(module=>({
      name:name+'/'+module+'.mjs',content:read('edge/'+module+'.mjs')
    })),
    {name:'_shared/payments/adjustment.mjs',content:read('edge/adjustment.mjs')},
    ...paths.map(p=>{
      const path='_shared/payments/'+p;
      const source=read(functions+path);
      if(p==='nmi-query.mjs')return {name:path,content:acceptanceQuery(source,name)};
      const content=p==='nmi.mjs'?(receiver?acceptanceAdapter(source):acceptanceSale(acceptanceAdapter(source))):p==='nmi-executor.mjs'?acceptanceExecutor(source,receiver):source;
      return {name:path,content};
    })
  ];
  return {name,files,entrypoint_path,verify_jwt:false};
}
export const digest=files=>createHash('sha256').update(JSON.stringify(files.map(({name,content})=>[name,content]).sort())).digest('hex');
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  for(const name of names) console.log(name,digest(bundle(name).files));
}
