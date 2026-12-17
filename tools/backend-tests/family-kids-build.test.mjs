import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { buildSite } from '../site-build/build.mjs';
import { kidsAssets, kidsBranch } from '../site-build/family-kids.mjs';

const testUrl = 'https://eoaewbocjejdiljemoht.supabase.co';
const valid = {NETLIFY:'true', CONTEXT:'deploy-preview', HEAD:kidsBranch, REVIEW_ID:'321',
  DEPLOY_PRIME_URL:'https://deploy-preview-321--championlifechurch.netlify.app'};
const read = (output, file) => readFile(join(output, file), 'utf8');
for (const env of [{CONTEXT:'production',HEAD:kidsBranch,KIDS_PREVIEW:'true'}, {...valid,HEAD:'unrelated'}]) {
  const {output} = await buildSite({env});
  assert.doesNotMatch(await read(output,'family-hub.html'), /family-kids|app-shell/);
  for (const file of kidsAssets) await assert.rejects(read(output,file),{code:'ENOENT'});
}
for (const wrong of [{REVIEW_ID:'320'}, {DEPLOY_PRIME_URL:'https://championlifefwb.com'}]) {
  const {backend,output} = await buildSite({env:{...valid,...wrong}});
  assert.equal(backend,'blocked');
  assert.match(await read(output, 'assets/js/supabase-config.js'), /SUPABASE = null/);
}
const {output,backend} = await buildSite({env:valid});
assert.equal(backend,'isolated-preview');
const config = await read(output,'assets/js/supabase-config.js');
assert(config.includes(testUrl));
assert(config.includes('"familyKidsPreview":true'));
assert(!config.includes('exdocjbmylgxssanymjk'));
const html = await read(output,'family-hub.html');
assert(html.includes('id="family-kids"'));
assert(html.includes('family-kids.js') && html.indexOf('family-kids.js') < html.indexOf('family-hub.js'));
for (const file of kidsAssets) assert((await read(output,file)).length > 50 && html.includes(file));
console.log('PASS only the dedicated Deploy Preview binds Kids TEST. Unrelated, production and mismatched origins cannot load Kids with a database.');
