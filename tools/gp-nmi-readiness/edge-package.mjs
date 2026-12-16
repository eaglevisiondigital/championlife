// Offline assembler. Nothing here deploys or obtains credentials.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
const read = path => readFileSync(new URL(path,import.meta.url),'utf8');
const functions = '../../supabase/functions/';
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
    ...paths.map(p=>({name:'_shared/payments/'+p,content:read(functions+'_shared/payments/'+p)}))
  ];
  return {name,files,entrypoint_path,verify_jwt:false};
}
export const digest=files=>createHash('sha256').update(JSON.stringify(files.map(({name,content})=>[name,content]).sort())).digest('hex');
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  for(const name of names) console.log(name,digest(bundle(name).files));
}
