// Private dependencies are supplied by a supervised process. No listener, ambient
// credentials, public approval route or automatic retries.
import { createHash, randomBytes, verify } from 'node:crypto';
import { isDeepStrictEqual as same } from 'node:util';
import { checkoutPlan, merchant, origin, project, verifyMap } from '../../plan.mjs';

const hash = (value) => createHash('sha256').update(value).digest('hex');
const digest = (s) => typeof s === 'string' && /^[a-f0-9]{64}$/.test(s);
const uniqueId = (s) =>
  typeof s === 'string' &&
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(s) &&
  s !== '142b386e-c88e-4e16-b0b5-cc6da822824a' &&
  s !== '960c7207-aea4-4036-990f-de78fcd47573';
const exact = (v, keys) =>
  v && Object.getPrototypeOf(v) === Object.prototype && same(Object.keys(v).sort(), keys.split(' ').sort());
export function assertPrivateScope(condition) {
  if (!condition) throw Error('Private acceptance held');
}
const check = assertPrivateScope;
export const held = () =>
  Response.json(
    { available: false, retry_automatically: false },
    { status: 403, headers: { 'Cache-Control': 'no-store' } }
  );
const fields =
  'purpose project merchant mode release approval checkout handoff evidence currency lines fromMs untilMs statusUntilMs privatePin publicPin';

// The external supervisor signs the exact compact bytes. The runner and the
// issuer both verify this document, using only the pinned public verifier.
export function boundary({ routing, release, verifier, attest, query }, role) {
  check(
    ['issuer', 'runner'].includes(role) &&
      typeof release === 'string' &&
      /^[0-9a-f]{40}$/.test(release) &&
      verifier?.type === 'public' &&
      verifier.asymmetricKeyType === 'ed25519' &&
      typeof attest === 'function' &&
      typeof query === 'function'
  );
  const map = structuredClone(routing);

  return async (envelope) => {
    check(exact(envelope, 'payload signature'));
    const { payload, signature } = envelope;
    check(
      typeof payload === 'string' &&
        Buffer.byteLength(payload) <= 4096 &&
        typeof signature === 'string' &&
        /^[A-Za-z0-9_-]{86}$/.test(signature)
    );
    const bytes = Buffer.from(signature, 'base64url');
    check(bytes.toString('base64url') === signature && verify(null, Buffer.from(payload), verifier, bytes));
    const d = JSON.parse(payload);
    check(
      JSON.stringify(d) === payload &&
        exact(d, fields) &&
        (d.purpose === 'gp-acceptance-v1' || d.purpose === 'gp-acceptance-once-v1') &&
        d.project === project &&
        d.merchant === merchant &&
        d.mode === 'test_only' &&
        d.release === release &&
        (d.currency === 'USD' || (d.purpose === 'gp-acceptance-once-v1' && d.currency === 'CAD'))
    );
    const ids = [d.approval, d.checkout, d.handoff, d.evidence];
    check(ids.every(uniqueId) && new Set(ids).size === ids.length);
    check(
      [d.fromMs, d.untilMs, d.statusUntilMs].every(Number.isSafeInteger) &&
        d.fromMs < d.untilMs &&
        d.untilMs - d.fromMs <= 60000 &&
        d.statusUntilMs >= d.untilMs &&
        d.statusUntilMs - d.fromMs <= 48 * 3600000 &&
        digest(d.privatePin) &&
        digest(d.publicPin) &&
        d.privatePin !== d.publicPin
    );
    await verifyMap(map);
    const plan = await checkoutPlan(map, d.checkout, d.lines, d.currency);
    // Storage is part of the signed case. Never infer it from a failed Vault
    // call or a donor-supplied switch. This case has just one approved line.
    const once = d.purpose === 'gp-acceptance-once-v1';
    if (once) check(same(d.lines, [{ code: '1211', amount_minor: '500' }]));
    const proof = hash(payload);
    // This callback belongs to the trusted private host. None of these values
    // come from request headers, a browser, the issuer or the checkout role.
    async function guard() {
      const state = await attest();
      const now = Date.now();
      check(
        now >= d.fromMs &&
          now < d.untilMs &&
          Number.isSafeInteger(state?.observedMs) &&
          state.observedMs <= now &&
          state.observedMs > now - 60000 &&
          state.observedMs <= d.fromMs &&
          same(state, {
            observedMs: state.observedMs,
            project,
            merchant,
            release,
            role,
            origin,
            supervised: true,
            handoff: d.handoff,
            evidence: d.evidence,
            testMode: true,
            ...(once ? { storage: 'single-use-only' } : { vault: 'Active' }),
            currency: d.currency,
            controlRevision: 1,
            checkoutOpen: false,
            disabled: Object.values(map.routes)
              .map((r) => r.processor)
              .sort(),
            privatePin: d.privatePin,
            publicPin: d.publicPin,
          })
      );
    }
    await guard();
    return { d, proof, guard, map, plan };
  };
}

export function createIssuer(options) {
  const authorize = boundary(options, 'issuer');
  const { query } = options;
  return Object.freeze({
    async issue(envelope) {
      try {
        const { d, proof, guard, plan } = await authorize(envelope);
        const secret = randomBytes(32).toString('hex');
        const routes = plan.legs.map(({ destination, processor, mid }) => ({
          destination,
          processor,
          mid,
        }));
        const rows = await query('select gp_split_private.issue($1::jsonb,$2,$3,$4::jsonb) as issued', [
          JSON.stringify(d),
          proof,
          hash(secret),
          JSON.stringify(routes),
        ]);
        check(same(rows, [{ issued: true }]));
        // A lost acknowledgement consumes the approval without issuing a cookie.
        await guard();
        const age = Math.floor((d.untilMs - Date.now()) / 1000);
        check(age > 0);
        return new Response(null, {
          status: 204,
          headers: {
            'Set-Cookie':
              '__Host-gp-split=' +
              secret +
              '; Path=/; Max-Age=' +
              age +
              '; Secure; HttpOnly; SameSite=Strict',
            'Cache-Control': 'no-store',
          },
        });
      } catch {
        return held();
      }
    },
  });
}
