// Supply the approved routing file only from the private package. Never
// publish the MID inventory in the preview. There is no key input.
import {readFile} from 'node:fs/promises';
import {verifyMap} from './plan.mjs';
export async function bundle(input) {
  const routing=JSON.parse(await readFile(input,'utf8'));
  await verifyMap(routing);
  const name='gp-test-four-routes';
  const files=await Promise.all(['index.ts','stage.mjs','plan.mjs'].map(async f=>({
    name:name+'/'+f,content:await readFile(new URL(f,import.meta.url),'utf8')})));
  files.push({name:name+'/approved-routes.mjs',content:'export const routing='+JSON.stringify(routing)+';\n'});
  // Public read-only, fixed response shape. No secret or route ID projection.
  return {name,entrypoint_path:name+'/index.ts',verify_jwt:false,files};
}
