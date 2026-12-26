// Only build and inspect files. No browser, account or checkout.
import assert from 'node:assert/strict';
import {mkdtemp,readFile,readdir,copyFile,mkdir,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {quickFiles,quickReview} from './review.mjs';
import {buildSite} from '../../site-build/build.mjs';
const root=await mkdtemp(join(tmpdir(),'quick-review-'));
const output=join(root,'dist');
const env={CONTEXT:'deploy-preview',NETLIFY:'true',REVIEW_ID:'268',
  HEAD:'codex/gp-quick-give-1376550-draft-20261226',COMMIT_REF:'a'.repeat(40),
  DEPLOY_PRIME_URL:'https://deploy-preview-268--championlifechurch.netlify.app'};
try{
  await mkdir(join(root,'assets/images'),{recursive:true});
  await copyFile(new URL('../../../assets/images/logo-gold.png',import.meta.url),join(root,'assets/images/logo-gold.png'));
  await mkdir(join(root,'tools/site-build'),{recursive:true});
  await copyFile(new URL('../../site-build/public-files.json',import.meta.url),join(root,'tools/site-build/public-files.json'));
  const ci={...env,GITHUB_ACTIONS:'true',COMMIT_REF:'',REVIEW_ID:'',
    DEPLOY_PRIME_URL:'https://deploy-preview-218--championlifechurch.netlify.app'};
  for(const patch of [{GITHUB_ACTIONS:''},{COMMIT_REF:env.COMMIT_REF},{REVIEW_ID:'218'},
    {DEPLOY_PRIME_URL:env.DEPLOY_PRIME_URL},{DEPLOY_PRIME_URL:'https://deploy-preview-237--championlifechurch.netlify.app'}])
    await assert.rejects(buildSite({root,env:{...ci,...patch}}),/limited to the held draft/);
  for(const bad of [{CONTEXT:'production'},{REVIEW_ID:'237'},{HEAD:'main'},{DEPLOY_PRIME_URL:'https://example.invalid'}])
    await assert.rejects(quickReview({root,output,env:{...env,...bad}}));
  const built=await buildSite({root,env});
  assert.equal(built.backend,'held-static');
  const actual=(await readdir(output,{recursive:true,withFileTypes:true})).filter(f=>f.isFile())
    .map(f=>join(f.parentPath,f.name).slice(output.length+1)).sort();
  const files=await quickFiles('268');
  assert.deepEqual(actual,['index.html','assets/images/logo-gold.png','robots.txt','_headers','preview-status.json',
    ...Object.keys(files)].sort());
  assert.match(await readFile(join(output,'_headers'),'utf8'),/connect-src 'none'; form-action 'none'/);
  for(const route of ['q/','q/sowgo/']){
    const html=await readFile(join(output,route+'index.html'),'utf8');
    assert.match(html,/<body data-held="true">/);
    assert.doesNotMatch(html,/bridge\.js|supabase|https?:|<iframe/);
    assert.notEqual(files[route+'qr.svg'],(await quickFiles('237'))[route+'qr.svg']);
  }
  console.log('PASS 4 wrong builds and 5 false CI fixtures refused, 11 static files, separate QR targets, no payment bridge or backend');
}finally{await rm(root,{recursive:true,force:true});}
