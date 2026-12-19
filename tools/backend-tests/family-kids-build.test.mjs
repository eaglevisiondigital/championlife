import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { JSDOM } from 'jsdom';
import { buildSite } from '../site-build/build.mjs';
import { kidsAssets, kidsBranch } from '../site-build/family-kids.mjs';

const testUrl = 'https://eoaewbocjejdiljemoht.supabase.co';
const valid = { NETLIFY: 'true', CONTEXT: 'deploy-preview', HEAD: kidsBranch, REVIEW_ID: '246',
  DEPLOY_PRIME_URL: 'https://deploy-preview-246--championlifechurch.netlify.app' };
const read = (output, file) => readFile(join(output, file), 'utf8');
const configFile = 'assets/js/supabase-config.js';
const hub = 'family-hub.html';

// Evaluate only the built config and Kids modules. No SDK, network access or live session.
async function checkRuntime(output, enabled) {
  const html = await read(output, hub);
  const { window } = new JSDOM(html, { runScripts: 'outside-only' });
  try {
    assert.equal(window.document.querySelectorAll('#family-kids').length, 1);
    const scripts = [...window.document.querySelectorAll('script[defer]')].map(node => node.getAttribute('src'));
    const order = [configFile, '/assets/js/family-kids-games.js', '/assets/js/family-kids-staff.js',
      '/assets/js/family-kids.js', 'assets/js/family-hub.js'];
    assert.deepEqual(scripts.filter(file => order.includes(file)), order);
    for (const file of order.slice(0, -1)) window.eval(await read(output, file));
    assert.equal(typeof window.FamilyKids?.load, enabled ? 'function' : 'undefined');
  } finally {
    window.close();
  }
}

const production = await buildSite({ env: { CONTEXT: 'production', NETLIFY: 'true', BRANCH: 'main' } });
assert.equal(production.backend, 'unchanged-production-default');
const config = await read(production.output, configFile);
assert.equal(config, await readFile(new URL('../../' + configFile, import.meta.url), 'utf8'));
assert(!config.includes(testUrl) && !config.includes('familyKidsPreview'));
const artifacts = new Map();
for (const file of [hub, ...kidsAssets]) {
  const bytes = await read(production.output, file);
  assert(bytes.length > 50, file);
  if (file !== hub) assert.equal(artifacts.get(hub).split('"/' + file + '"').length, 2, file);
  artifacts.set(file, bytes);
  console.log('production', file, Buffer.byteLength(bytes), 'bytes');
}
await checkRuntime(production.output, true);

for (const env of [{ ...valid, HEAD: 'unrelated' }, { ...valid, CONTEXT: 'branch-deploy' },
  { CONTEXT: 'dev', HEAD: kidsBranch, KIDS_PREVIEW: 'true' }, {}]) {
  const { output } = await buildSite({ env });
  assert.doesNotMatch(await read(output, hub), /family-kids|app-shell/);
  for (const file of kidsAssets) await assert.rejects(read(output, file), { code: 'ENOENT' });
}
for (const wrong of [{ REVIEW_ID: '245' }, { DEPLOY_PRIME_URL: 'https://championlifefwb.com' }]) {
  const { backend, output } = await buildSite({ env: { ...valid, ...wrong } });
  assert.equal(backend, 'blocked');
  assert.match(await read(output, configFile), /SUPABASE = null/);
  await checkRuntime(output, false);
}
const { output, backend } = await buildSite({ env: valid });
assert.equal(backend, 'isolated-preview');
const previewConfig = await read(output, configFile);
assert(previewConfig.includes(testUrl));
assert(previewConfig.includes('"familyKidsPreview":true'));
assert(!previewConfig.includes('exdocjbmylgxssanymjk'));
for (const [file, bytes] of artifacts) assert.equal(await read(output, file), bytes, file);
await checkRuntime(output, true);
console.log('PASS production and Kids TEST have identical Hub HTML and assets, distinct backends and working activation. Other contexts stay gated.');
