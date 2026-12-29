// Compare the public staff scripts with the tested PR source. No staff session,
// sign-in attempt, data request, checkout URL or external script is involved.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';

const sha=process.env.EXPECTED_SHA;
const origin='https://deploy-preview-237--championlifechurch.netlify.app';
assert.match(sha??'',/^[0-9a-f]{40}$/);
const digest=data=>createHash('sha256').update(data).digest('hex');
async function get(path) {
  const response=await fetch(origin+path,{redirect:'error',signal:AbortSignal.timeout(15000)});
  assert.equal(response.status,200);
  assert.equal(response.url,origin+path);
  const id=response.headers.get('x-nf-request-id');
  assert.ok(id);
  console.log('TEST preview GET',path,response.status,id);
  return response;
}
async function verifyHead(){
  const status=await (await get('/preview-status.json')).json();
  assert.equal(status.commit,sha);
  assert.equal(status.origin,origin);
  assert.equal(status.project,'https://rypmibgtfdynbxcrdtvc.supabase.co');
  assert.equal(status.merchant,'1370202');
  assert.equal(status.mode,'test');
  assert.equal(status.payable,false);
  assert.equal(status.checkout,'/giving-test/online/');
  assert.equal(status.publicConfiguration,'ready');
}
await verifyHead();
for(const name of ['reports.js','source.js']){
  const local=await readFile(new URL('reports/'+name,import.meta.url));
  const live=Buffer.from(await (await get('/giving-reports/'+name)).arrayBuffer());
  assert.equal(digest(live),digest(local));
  console.log('PASS published staff asset',name,digest(local));
}
await verifyHead();
console.log('PASS PR 237 staff asset comparison',sha,'No authenticated dashboard access tested.');
