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
export function bundle(name) {
  if(!names.includes(name)) throw Error('Unexpected acceptance function');
  const receiver=name===names[1];
  let gateway=read(receiver?'edge/webhook.mjs':functions+name+'/gateway.mjs');
  if(!receiver) {
    // Preserve main's bounded body parser. Apply TEST scope before any RPC or user lookup.
    const marker='if(!uuid(data.organization_id)||';
    if(gateway.split(marker).length!==2) throw Error('Review changed request guard');
    gateway="import {scoped} from './runtime.mjs';\n"+gateway.replace(marker,'if(!scoped(data)||!uuid(data.organization_id)||');
  }
  const paths=['acceptance-pin.mjs','nmi.mjs','providers.mjs','nmi-executor.mjs','nmi-query.mjs'];
  if(!receiver) paths.push('nmi-executor-batch.mjs');
  const entrypoint_path=name+'/index.ts';
  const files=[
    {name:entrypoint_path,content:read(receiver?'edge/receiver.ts':'edge/donor.ts')},
    {name:name+'/runtime.mjs',content:read('edge/runtime.mjs')},
    {name:name+'/gateway.mjs',content:gateway},
    ...paths.map(p=>{
      const name='_shared/payments/'+p;
      const source=read(functions+name);
      return {name,content:p==='nmi.mjs'?acceptanceAdapter(source):source};
    })
  ];
  return {name,files,entrypoint_path,verify_jwt:false};
}
export const digest=files=>createHash('sha256').update(JSON.stringify(files.map(({name,content})=>[name,content]).sort())).digest('hex');
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  for(const name of names) console.log(name,digest(bundle(name).files));
}
