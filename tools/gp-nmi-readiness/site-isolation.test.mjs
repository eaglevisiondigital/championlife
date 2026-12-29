import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {verifyScope,verifyIsolation} from './check-site-isolation.mjs';
const path='tools/site-build/build.mjs';
verifyScope([path,'tools/gp-nmi-readiness/preview.mjs']);
for(const other of ['classroom-check-in.html','tools/site-build/public-files.json','tools/backend-tests/classroom-checkin-preview.browser.mjs']) {
  assert.throws(()=>verifyScope([path,other]),/Outside the isolated giving change/);
}
const manifest=JSON.parse(readFileSync(new URL('../site-build/public-files.json',import.meta.url)));
const config={manifest,sha:'a'.repeat(40),immutable:'https://'+'b'.repeat(24)+'--championlifechurch.netlify.app'};
const preview={commit:config.sha,origin:'https://deploy-preview-237--championlifechurch.netlify.app',
  project:'https://rypmibgtfdynbxcrdtvc.supabase.co',merchant:'1370202',mode:'test',checkout:'/giving-test/online/',payable:false,publicConfiguration:'ready'};
const mock=(exposed,build=preview)=>async(url,opts)=>{
  assert.equal(opts.redirect,'error');
  assert(!opts.method && !opts.headers && !opts.body);
  if(url.endsWith('/preview-status.json'))return Response.json(build);
  return new Response(null,{status:url===exposed?200:404});
};
const proof=await verifyIsolation(config,mock());
assert(proof.checks.length>40);
for(const row of proof.checks.filter(row=>row.status===404)) {
  await assert.rejects(verifyIsolation(config,mock(row.origin+'/'+row.path)),/Unexpected response/);
}
for(const patch of [{commit:'b'.repeat(40)},{merchant:'1376550'},{mode:'live'},{publicConfiguration:'held'}]) {
  await assert.rejects(verifyIsolation(config,mock(null,{...preview,...patch})),assert.AssertionError);
}
console.log('PASS isolated preview fixtures. Both hosts reject every exposed classroom route, four wrong builds and three cross-site changes.');
