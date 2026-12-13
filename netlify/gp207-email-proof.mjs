import { createHash, timingSafeEqual } from 'node:crypto';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { gunzipSync } from 'node:zlib';
import { manifest, files } from './runtime-files.mjs';

const siteId = '2b2af9ba-7001-4e96-9aef-44f012cc4397';
const previewOrigin = 'https://deploy-preview-207--championlifechurch.netlify.app';
const branch = 'codex/gp-guest-partner-emails-20261205';
const inboxHash = 'e45685bdbb31efc6b2d7e45a9c12794050d52599ff0334fdb2dd1c0eb44e9adb';
const sender = 'Pastor Roddy and Pastor Danielle Shaffer <outreach@auth.championlifefwb.com>';
const subjects = new Map([
  ['first-visit-email', 'Thank you for being our guest today at Champion Life'],
  ['second-visit-email', 'You came back - welcome back to Champion Life'],
  ['partner-welcome', 'Welcome to the family, Partner']
]);
const env = name => globalThis.Netlify?.env?.get(name) ?? process.env[name];
const digest = value => createHash('sha256').update(value).digest();
const read = (root, file) => readFileSync(resolve(root, file), 'utf8');

function credentials() {
  const secret = env('GP207_PROOF_INVOKE_SECRET') || '';
  const match = /^(\d{10})\.([a-f0-9]{40})\.[A-Za-z0-9_-]{32,128}$/.exec(secret);
  const now = Date.now() / 1000;
  if (!match || match[2] !== manifest.sourceCommit ||
      Number(match[1]) <= now || Number(match[1]) > now + 6 * 3600) return null;
  const inbox = env('GP207_PROOF_INBOX') || '';
  const key = env('GP207_PROOF_RESEND_KEY') || '';
  if (digest(inbox).toString('hex') !== inboxHash || !/^re_[A-Za-z0-9_]+$/.test(key)) return null;
  return { secret, inbox, key };
}

async function runProof(deployId, commitRef, authorized) {
  if (manifest.deployId !== deployId || manifest.previewOrigin !== previewOrigin ||
      !/^[a-f0-9]{40}$/.test(manifest.sourceCommit) ||
      (commitRef !== null && manifest.sourceCommit !== commitRef)) throw new Error('Unexpected proof build');

  const runId = manifest.sourceCommit;
  const deliver = async ({ kind, body, idempotencyKey }) => {
    if (!subjects.has(kind) || body.subject !== subjects.get(kind) || body.from !== sender ||
        body.to.length !== 1 || body.to[0] !== authorized.inbox ||
        !/^[a-z0-9/-]{1,150}$/i.test(idempotencyKey)) throw new Error('Unexpected proof email');
    const provider = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      redirect: 'error',
      headers: {
        Authorization: 'Bearer ' + authorized.key,
        'Content-Type': 'application/json',
        'Idempotency-Key': idempotencyKey
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(8000)
    });
    const receipt = await provider.json().catch(() => null);
    if (!provider.ok || !/^[a-f0-9-]{36}$/i.test(receipt?.id || '')) {
      console.error('GP207 proof provider response', kind, provider.status);
      throw new Error('Proof email provider rejected delivery');
    }
    return { id: receipt.id };
  };

  const root = mkdtempSync(join(tmpdir(), 'gp207-proof-'));
  let db;
  try {
    for (const [file, encoded] of files) {
      const destination = resolve(root, file);
      mkdirSync(dirname(destination), { recursive: true });
      writeFileSync(destination, gunzipSync(Buffer.from(encoded, 'base64')));
    }
    const [{ PGlite }, { runGuestPartnerEmailProof }] = await Promise.all([
      import(pathToFileURL(resolve(root, 'node_modules/@electric-sql/pglite/dist/index.js')).href),
      import(pathToFileURL(resolve(root, 'tools/backend-tests/guest-partner-emails.mjs')).href)
    ]);
    db = new PGlite();
    const result = await runGuestPartnerEmailProof({
      db,
      readFile: file => read(root, file),
      migrationOrder: manifest.migrationOrder,
      siteOrigin: previewOrigin,
      deliver,
      runId,
      approvedInbox: authorized.inbox,
      firstVisitVideoPending: true
    });
    const emails = result.emails.map(({ kind, subject, sender, firstName, links, sendsAfterRepeatedTrigger, pendingVideo, renderedHtml, providerId }) => ({
      kind, subject, sender, firstName, links, sendsAfterRepeatedTrigger, pendingVideo, renderedHtml, providerId
    }));
    console.info('GP207 live email proof', JSON.stringify({
      deployId,
      sourceCommit: manifest.sourceCommit,
      emails: emails.map(({ kind, providerId, sendsAfterRepeatedTrigger }) => ({ kind, providerId, sendsAfterRepeatedTrigger }))
    }));
    return { deployId, sourceCommit: manifest.sourceCommit, emails };
  } finally {
    try {
      await db?.close();
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  }
}

const headers = { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow' };
const missing = () => new Response(null, { status: 404, headers });

export default {
  config: { path: '/.netlify/functions/gp207-email-proof', method: 'POST' },

  // Netlify verifies the signature of this platform event before invoking it.
  async deploySucceeded({ deploy, site }) {
    if (site?.id !== siteId || deploy?.siteId !== siteId || deploy.context !== 'deploy-preview' ||
        deploy.state !== 'ready' || deploy.branch !== branch || deploy.publishedAt !== null ||
        !/^[a-f0-9]{40}$/.test(deploy.commitRef || '')) return;
    const authorized = credentials();
    if (!authorized) {
      console.info('GP207 proof credentials are unavailable for this deployment');
      return;
    }
    try {
      await runProof(deploy.id, deploy.commitRef, authorized);
    } catch {
      throw new Error('GP207 deploy event live email proof failed');
    }
  },

  async fetch(request, context) {
    if (request.method !== 'POST' || new URL(request.url).origin !== previewOrigin ||
        context?.site?.id !== siteId || context?.deploy?.context !== 'deploy-preview' ||
        context.deploy.published !== false) return missing();
    const authorized = credentials();
    if (!authorized || !timingSafeEqual(
      digest(request.headers.get('Authorization') || ''), digest('Bearer ' + authorized.secret)
    )) return missing();
    try {
      return Response.json(await runProof(context.deploy.id, null, authorized), { headers });
    } catch {
      return Response.json({ error: 'GP207 live email proof failed' }, { status: 502, headers });
    }
  }
};
