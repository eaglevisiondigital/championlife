// Built only for the Connection Card proof. There is no network database adapter.
import { createHash, randomBytes } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';
import { PGlite } from '@electric-sql/pglite';
import { getDeployStore } from '@netlify/blobs';
import { databaseOptions, staffId } from './preview-assets.mjs';
import { readback } from './readback.mjs';
import {
  guestIntakeError, guestIntakeRequestError, guestIntakeResponse, guestIntakeUnavailable, handleGuestIntake
} from '../../supabase/functions/_shared/guest-intake.mjs';

const origin = 'https://deploy-preview-247--championlifechurch.netlify.app';
const uuid = /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/;
const deny = () => guestIntakeError(403, 'synthetic_preview', 'Use the named test guests in this preview.');
const sql = {
  '/rest/v1/rpc/guest_intake_prefill': 'select public.guest_intake_prefill($1::text) as receipt',
  '/rest/v1/rpc/record_guest_intake': 'select public.record_guest_intake($1::jsonb) as receipt',
  '/rest/v1/rpc/record_guest_card_family': 'select public.record_guest_card_family($1::jsonb) as receipt'
};

// Only the two named synthetic submitters are allowed. Family answers pass
// through the shared production validator, never into a real person's record.
function fixture(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return;
  if (isDeepStrictEqual(input, { action: 'prefill' })) return 'prefill';
  const { requestId, ...answers } = input;
  if (typeof requestId !== 'string' || !uuid.test(requestId)) return;
  if (isDeepStrictEqual(answers, { action: 'proof' })) return 'proof';
  const fields = Object.fromEntries(Object.entries(answers).filter(([,v]) => v !== ''));
  const first = { visitNumber: 1, interests: [], kids: [], attendedClassToday: false };
  if (isDeepStrictEqual(fields, { ...first, firstName: 'Casey', lastName: 'TEST Original' })) return 'minimum';
  if (typeof fields.email === 'string' && /^guest-preview\+rowan-test-[a-f0-9]{12}@example\.invalid$/.test(fields.email) &&
      isDeepStrictEqual(fields, { ...first, firstName: 'Rowan', lastName: 'TEST Preview', email: fields.email })) return 'first';
  if (fields.visitNumber === 2 && isDeepStrictEqual(fields.interests, []) &&
      Object.keys(fields).every(key => ['visitNumber', 'interests', 'spouseName', 'kids', 'attendedClassToday'].includes(key))) {
    return 'family';
  }
}

function digestCookie(value) {
  const parts = (value || '').split(';').map(v => v.trim()).filter(v => v.startsWith('__Secure-champion_guest_return='));
  const token = parts.length === 1 && parts[0].split('=')[1];
  return token && /^[a-f0-9]{64}$/.test(token) ? createHash('sha256').update(token).digest('hex') : null;
}

// Store only immutable, compressed PostgreSQL snapshots for this one deploy.
// Each proof opens a new database from a saved file. Never serve a snapshot.
export async function previewGuestIntake(request, context) {
  if (context?.deploy?.context !== 'deploy-preview' || context.deploy.published !== false ||
      new URL(request.url).origin !== origin || request.headers.get('origin') !== origin) return guestIntakeUnavailable();
  const invalid = guestIntakeRequestError(request, origin);
  if (invalid) return invalid;
  const input = await request.clone().json().catch(() => null);
  const mode = fixture(input);
  if (!mode) return deny();
  const first = mode === 'first' || mode === 'minimum';
  const session = digestCookie(request.headers.get('cookie'));
  if (!first && !session) return mode === 'prefill' ? guestIntakeResponse({ ok: true, details: null }) : deny();

  let db;
  try {
    const store = getDeployStore({ name: 'card-test-247', consistency: 'strong' });
    const load = key => store.get(key, { type: 'arrayBuffer', consistency: 'strong' });
    const family = !first && mode !== 'prefill' && await load(session + '/family');
    const saved = !first && (family || await load(session + '/first'));
    if (!first && !saved) return deny();
    const options = await databaseOptions();
    if (saved) options.loadDataDir = new Blob([saved]);
    db = await PGlite.create(options);
    if (mode === 'proof') {
      const record = await readback(db, input.requestId, staffId, session);
      return record ? guestIntakeResponse({ ok: true, record }) : deny();
    }

    let receipt;
    const fetcher = async (url, init) => {
      if (!Object.hasOwn(sql, url.pathname)) throw Error('Unsupported preview RPC');
      const { p_token_hash, p_payload } = JSON.parse(init.body);
      try {
        receipt = await db.transaction(async tx => {
          await tx.exec('set local role service_role');
          return (await tx.query(sql[url.pathname], [p_payload ?? p_token_hash])).rows[0].receipt;
        });
        return Response.json(receipt);
      } catch (error) {
        return Response.json({ code: error.code, message: error.message }, { status: 400 });
      }
    };
    const response = await handleGuestIntake(request, {
      expectedOrigin: origin, syntheticOnly: mode !== 'minimum', fetcher,
      url: 'https://isolated.example.invalid', key: randomBytes(32).toString('hex')
    });
    if (!response.ok || mode === 'prefill' || receipt?.replayed) return response;
    const owner = first ? digestCookie(response.headers.get('set-cookie')) : session;
    if (!owner || !receipt?.registrationId || family) return deny();
    const snapshot = await db.dumpDataDir('gzip');
    const path = owner + (first ? '/first' : '/family');
    const result = await store.set(path, await snapshot.arrayBuffer(), { onlyIfNew: true });
    return result.modified ? response : guestIntakeUnavailable();
  } catch (error) {
    console.error('Connection Card test snapshot unavailable', mode, error.name, error.code);
    return guestIntakeUnavailable();
  } finally {
    await db?.close();
  }
}
