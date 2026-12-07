import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';

const repo = fileURLToPath(new URL('../../', import.meta.url));
const productionOrigin = 'https://championlifefwb.com';
const legacyOrigin = 'https://champion-life-sermon-booklets.netlify.app';
const productionDatabase = 'https://exdocjbmylgxssanymjk.supabase.co';
const speaker = 'Pastor Roddy Shaffer';
const maxBookletBytes = 2 * 1024 * 1024;

const reviewed = [
  {
    slug: 'light-be-part-one', serviceDate: '2026-11-15', serviceType: 'sunday',
    title: 'Light Be — Part One', legacy: true,
    sha256: 'e1bcb47b800a90cb4aa976c7d143db536b87cfce48c409505b7fbda418e0426a',
  },
  {
    slug: 'wednesday-2026-11-18-service-notes', serviceDate: '2026-11-18', serviceType: 'wednesday',
    title: 'Rich, Refreshed, Blessed — Part Two', legacy: true,
    sha256: '50f33d612bf86ddfc3de2bd14237d1f3d246e23801e2df635dd1dfcaf8bdbd56',
  },
  {
    slug: 'light-be-part-two', serviceDate: '2026-11-22', serviceType: 'sunday',
    title: 'Light Be — Part Two',
    sha256: '9465d539bc7c267a68cc24031d9de5f84a37bfec51037c15571931e89d72e4e1',
  },
  {
    slug: 'rich-refreshed-blessed-part-three', serviceDate: '2026-12-02', serviceType: 'wednesday',
    title: 'Rich, Refreshed, Blessed — Part Three',
    sha256: 'af3c9111f5d50f6afb294e7c73b1e2e889269b2b0f5149df9b56cab4cd2dd875',
  },
  {
    slug: 'light-be-part-three', serviceDate: '2026-12-06', serviceType: 'sunday',
    title: 'Light Be — Part Three',
    sha256: 'dbfbe3953cdc13ba0a22cb020f3dc50df04bf8eb25dab6376524767b7bcb7f44',
  },
];

export function readCurrentBooklet(page) {
  const frames = (page.match(/<iframe\b[^>]*>/gi) || []).filter((frame) => {
    const className = /\sclass\s*=\s*(["'])(.*?)\1/i.exec(frame)?.[2];
    return className?.split(/\s+/).includes('sermon-frame');
  });
  const source = frames.length === 1 && /\ssrc\s*=\s*(["'])(.*?)\1/i.exec(frames[0])?.[2];
  if (!source) throw new Error('Could not resolve one live current booklet from the Sermon Notes page.');
  const url = new URL(source, `${productionOrigin}/sermon-notes`);
  const slug = /^\/booklets\/([a-z0-9]+(?:-[a-z0-9]+)*)\/(?:index\.html)?$/.exec(url.pathname)?.[1];
  if (url.origin !== productionOrigin || url.username || url.password || url.search || url.hash || !slug) {
    throw new Error('The live current booklet URL is outside the reviewed same-site route.');
  }
  return { slug, url };
}

async function fetchHtml(url) {
  const response = await fetch(url, {
    redirect: 'error', signal: AbortSignal.timeout(30_000),
    headers: { 'Cache-Control': 'no-cache' },
  }).catch((error) => {
    throw new Error(`Unable to retrieve ${url}.`, { cause: error });
  });
  if (response.status !== 200 || !/^text\/html\b/i.test(response.headers.get('content-type') || '')) {
    throw new Error(`Expected an HTML response at ${url}. HTTP status ${response.status}.`);
  }
  return Buffer.from(await response.arrayBuffer());
}

function verifyBytes(bytes, entry) {
  if (bytes.length < 1 || bytes.length > maxBookletBytes) {
    throw new Error(`${entry.slug} has ${bytes.length} bytes. The storage limit is ${maxBookletBytes} bytes.`);
  }
  const sha256 = createHash('sha256').update(bytes).digest('hex');
  if (sha256 !== entry.sha256) {
    throw new Error(`The SHA-256 for ${entry.slug} differs from the reviewed original. Received ${sha256}.`);
  }
}

function fileFor(directory, slug) {
  return join(directory, slug, 'index.html');
}

export async function collectSeedEntries({ expectedCurrent, legacyDirectory }) {
  const live = readCurrentBooklet((await fetchHtml(`${productionOrigin}/sermon-notes`)).toString('utf8'));
  const current = reviewed.find((entry) => entry.slug === live.slug && !entry.legacy);
  if (!current || reviewed.some((entry) => entry.serviceDate > current.serviceDate)) {
    throw new Error(`Live current ${live.slug} differs from the reviewed latest entry. Reconcile the live release first.`);
  }
  if (expectedCurrent && expectedCurrent !== live.slug) {
    throw new Error(`Expected ${expectedCurrent} to be current. The live site currently serves ${live.slug}.`);
  }
  verifyBytes(await fetchHtml(live.url), current);

  const entries = await Promise.all(reviewed.map(async (entry) => {
    const directory = entry.legacy ? legacyDirectory : join(repo, 'booklets');
    const bytes = directory
      ? await readFile(fileFor(directory, entry.slug))
      : await fetchHtml(`${legacyOrigin}/booklets/${entry.slug}/`);
    verifyBytes(bytes, entry);
    return { ...entry, bytes };
  }));
  return { currentSlug: live.slug, entries };
}

async function copyLegacyFiles(entries) {
  for (const entry of entries.filter((record) => record.legacy)) {
    const directory = join(repo, 'booklets');
    await mkdir(join(directory, entry.slug), { recursive: true });
    const destination = fileFor(directory, entry.slug);
    try {
      await writeFile(destination, entry.bytes, { flag: 'wx' });
    } catch (error) {
      if (error.code !== 'EEXIST') throw error;
      verifyBytes(await readFile(destination), entry);
    }
  }
}

async function applySeed({ currentSlug, entries }, serviceKey) {
  const headers = { apikey: serviceKey, 'Content-Type': 'application/json' };
  if (!serviceKey.startsWith('sb_secret_')) headers.Authorization = `Bearer ${serviceKey}`;
  const response = await fetch(`${productionDatabase}/rest/v1/rpc/sermon_notes_seed`, {
    method: 'POST', signal: AbortSignal.timeout(60_000), redirect: 'error', headers,
    body: JSON.stringify({
      p_current_slug: currentSlug,
      p_entries: entries.map(({ slug, serviceDate, serviceType, title, bytes }) => ({
        slug, serviceDate, serviceType, title, speaker, bookletBase64: bytes.toString('base64'),
      })),
    }),
  });
  if (!response.ok) throw new Error(`The seed RPC rejected the request. HTTP status ${response.status}.`);
  const catalog = await response.json();
  if (!catalog.current?.slug) throw new Error('The seed RPC returned no current booklet. Verify the catalog before retrying.');
  return catalog.current.slug;
}

async function main() {
  const { values } = parseArgs({ options: {
    help: { type: 'boolean' }, apply: { type: 'boolean' },
    'expect-current': { type: 'string' }, 'legacy-dir': { type: 'string' },
    'copy-legacy-files': { type: 'boolean' },
  } });
  if (values.help) {
    console.log('node tools/sermon-notes/seed.mjs [--expect-current slug] [--legacy-dir path] [--copy-legacy-files | --apply]');
    return;
  }
  if (values.apply && values['copy-legacy-files']) throw new Error('Choose one release action per run.');
  if ((values.apply || values['copy-legacy-files']) && !values['expect-current']) {
    throw new Error('Pass --expect-current with the current slug confirmed in the release review.');
  }
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (values.apply && (process.env.SUPABASE_URL !== productionDatabase || !serviceKey)) {
    throw new Error('Apply requires the exact production SUPABASE_URL and an operator SUPABASE_SERVICE_ROLE_KEY.');
  }

  const seed = await collectSeedEntries({
    expectedCurrent: values['expect-current'],
    legacyDirectory: values['legacy-dir'] && resolve(values['legacy-dir']),
  });
  if (values['copy-legacy-files']) await copyLegacyFiles(seed.entries);
  const storedCurrentSlug = values.apply ? await applySeed(seed, serviceKey) : undefined;
  console.log(JSON.stringify({
    action: values.apply ? 'seeded' : values['copy-legacy-files'] ? 'copied-legacy-files' : 'verified-sources',
    reviewedCurrentSlug: seed.currentSlug,
    storedCurrentSlug,
    entries: seed.entries.map(({ slug, bytes, sha256 }) => ({ slug, bytes: bytes.length, sha256 })),
  }, null, 2));
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  main().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
