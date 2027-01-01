// Only the PR build checkout gets a populated adapter. Nothing goes in dist/.
import { readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { build } from 'esbuild';

const { CONTEXT, REVIEW_ID, HEAD, BRANCH, NETLIFY, DEPLOY_PRIME_URL } = process.env;
if (NETLIFY !== 'true' || CONTEXT !== 'deploy-preview' || REVIEW_ID !== '247' || (HEAD || BRANCH) !== 'codex/connection-card-family-20261218' ||
    DEPLOY_PRIME_URL !== 'https://deploy-preview-247--championlifechurch.netlify.app') {
  throw Error('Connection Card database bundle is limited to Deploy Preview 247.');
}

const dir = dirname(fileURLToPath(import.meta.url));
const seed = join(dir, '../../.netlify/connection-card');
const pg = dirname(createRequire(import.meta.url).resolve('@electric-sql/pglite'));
const compressed = async file => gzipSync(await readFile(join(pg, file))).toString('base64');
// Pass PGlite its three binary modules explicitly. A second bundling step by the
// Functions packager must not lose files normally loaded relative to import.meta.
const assets = `
  import { gunzipSync } from 'node:zlib';
  const unpack = text => gunzipSync(Buffer.from(text, 'base64'));
  export const staffId = ${JSON.stringify((await readFile(join(seed, 'staff-id.txt'), 'utf8')).trim())};
  let options;
  export async function databaseOptions() {
    options ??= Promise.all([
      WebAssembly.compile(unpack('${await compressed('pglite.wasm')}')),
      WebAssembly.compile(unpack('${await compressed('initdb.wasm')}'))
    ]).then(([pgliteWasmModule, initdbWasmModule]) => ({
      pgliteWasmModule, initdbWasmModule,
      fsBundle: new Blob([unpack('${await compressed('pglite.data')}')]),
      loadDataDir: new Blob([Buffer.from('${await readFile(join(seed, 'db.tar.gz'), 'base64')}', 'base64')])
    }));
    return { ...await options };
  }
`;
const bundle = await build({
  absWorkingDir: dir, entryPoints: ['preview-db.mjs'], write: false,
  bundle: true, format: 'esm', platform: 'node', target: 'node22',
  plugins: [{
    name: 'private-preview-fixture',
    setup(builder) {
      builder.onResolve({ filter: /^\.\/preview-assets\.mjs$/ }, () => ({ path: 'assets', namespace: 'fixture' }));
      builder.onLoad({ filter: /.*/, namespace: 'fixture' }, () => ({ contents: assets }));
    }
  }]
});
await writeFile(join(dir, 'adapter.mjs'), bundle.outputFiles[0].contents);
