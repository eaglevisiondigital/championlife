import {readFile} from 'node:fs/promises';
import {verifyMap} from '../plan.mjs';
import {slug} from './read.mjs';

// Compile a short-lived, operator-only maintenance build. The local random
// request authorization never enters the bundle. Only its bound digest does.
export async function bundle(routeFile,permit){
  const map=JSON.parse(await readFile(routeFile,'utf8'));
  await verifyMap(map);
  const {authority,from,to,digest}=permit;
  if(authority!=='DT_TEST_READ_ONLY'||!Number.isSafeInteger(from)||!Number.isSafeInteger(to)||
    to<=from||to-from>600000||!(/^[a-f0-9]{64}$/.test(digest)))throw Error('Invalid permit');
  const files=await Promise.all(['index.ts','read.mjs','../plan.mjs'].map(async path=>({
    name:slug+'/'+path.split('/').at(-1),content:await readFile(new URL(path,import.meta.url),'utf8').then(text=>text.replace("from '../plan.mjs'","from './plan.mjs'"))})));
  files.push({name:slug+'/bound.mjs',content:'export const routing='+JSON.stringify(map)+
    ';\nexport const permit='+JSON.stringify({authority,from,to,digest})+';\n'});
  // The handler authenticates the fixed, empty POST itself. Public bearer
  // credentials and a spoofed Origin cannot authorize a Query.
  return {name:slug,entrypoint_path:slug+'/index.ts',verify_jwt:false,files};
}
