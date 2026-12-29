// A classroom page on the dedicated giving site is a release failure. The
// ordinary classroom build, local browser walk and SQL tests still run in CI.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFileSync,writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';

const alias='https://deploy-preview-237--championlifechurch.netlify.app';
const branch='codex/gp-giving-hosted-prep-20261216';
const pin=/^[a-f0-9]{40}$/;
const git=(...args)=>execFileSync('git',args,{encoding:'utf8'}).trim();

export function verifyScope(paths) {
  assert(paths.includes('tools/site-build/build.mjs'));
  for(const path of paths) {
    assert(/^(tools|docs)\/gp-nmi-readiness\//.test(path) ||
      ['tools/site-build/build.mjs','.github/workflows/classroom-checkin.yml',
        '.github/workflows/giving-partner-preview.yml'].includes(path),
      'Outside the isolated giving change. A full classroom deployment is required for '+path);
  }
}

export async function verifyIsolation({immutable,sha,manifest},request=fetch) {
  assert.match(sha,pin);
  assert.match(immutable,/^https:\/\/[a-f0-9]{24}--championlifechurch\.netlify\.app$/);
  const files=manifest.filter(name=>/^(?:assets\/(?:css|js)\/)?(?:staff-)?(?:classroom|family-hub)[-.]/.test(name));
  for(const file of ['classroom-check-in.html','staff-classroom-check-in.html','family-hub.html',
    'assets/js/classroom-checkin-staff.js','assets/js/classroom-checkin-family.js','assets/js/family-hub.js']) {
    assert(files.includes(file),'Missing normal classroom fixture '+file);
  }
  const paths=[...files,...files.filter(s=>s.endsWith('.html')).map(s=>s.slice(0,-5)),
    'staff-finish-signup.html','staff-finish-signup','assets/js/staff-finish-signup.js'];
  const checks=[];
  for (const origin of [immutable,alias]) {
    async function read(path,status) {
      assert.match(path,/^[a-z0-9][a-z0-9./-]+$/);
      assert(!path.includes('..'));
      const response=await request(origin+'/'+path,{redirect:'error',signal:AbortSignal.timeout(12000)});
      assert.equal(response.status,status,'Unexpected response for '+origin+'/'+path);
      checks.push({origin,path,status,request:response.headers.get('x-nf-request-id')});
      return response;
    }
    async function revision() {
      const status=await (await read('preview-status.json',200)).json();
      assert.deepEqual(status,{commit:sha,origin:alias,project:'https://rypmibgtfdynbxcrdtvc.supabase.co',
        merchant:'1370202',mode:'test',checkout:'/giving-test/online/',payable:false,publicConfiguration:'ready'});
    }
    await revision();
    for (const name of paths) await (await read(name,404)).body?.cancel();
    await revision();
  }
  return {sha,verified:'Giving preview excludes classroom and family pages',checks};
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href===import.meta.url) {
  const {PREVIEW_SHA:sha,CLASSROOM_PROOF_BASE_SHA:base,CLASSROOM_PREVIEW_URL:immutable,
    CLASSROOM_PREVIEW_ALIAS,CLASSROOM_PROOF_OUTPUT,GITHUB_HEAD_REF,PREVIEW_PR}=process.env;
  assert.equal(PREVIEW_PR,'237');
  assert.equal(GITHUB_HEAD_REF,branch);
  assert.equal(CLASSROOM_PREVIEW_ALIAS,alias);
  assert.match(base,pin);
  assert.match(sha,pin);
  assert.equal(git('rev-parse','HEAD'),sha);
  // The sole shared change is the reviewed, eight-line preview selector.
  // Changes to either builder require a new cross-site review.
  const common=git('merge-base',base,sha);
  assert.equal(git('rev-parse',common+':tools/site-build/build.mjs'),'6b7371bf7ca028fff628a02bd657be3dcb19d879');
  assert.equal(git('rev-parse',sha+':tools/site-build/build.mjs'),'491653e3abfdbdb7df1949a5c032fa63a8e26633');
  verifyScope(git('diff','--no-renames','--name-only',base+'...'+sha).split('\n'));
  const manifest=JSON.parse(readFileSync(new URL('../site-build/public-files.json',import.meta.url)));
  const proof=await verifyIsolation({immutable,sha,manifest});
  writeFileSync(CLASSROOM_PROOF_OUTPUT,JSON.stringify(proof,null,2)+'\n');
  console.log(proof.verified,proof.sha,proof.checks.length,'hosted checks');
}
