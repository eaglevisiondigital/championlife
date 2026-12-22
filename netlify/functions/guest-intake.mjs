import {
  guestIntakeRequestError, guestIntakeUnavailable, handleGuestIntake
} from '../../supabase/functions/_shared/guest-intake.mjs';
import acceptanceTargets from '../../config/platform/acceptance-targets.json' with { type: 'json' };

const productionBackend = 'https://exdocjbmylgxssanymjk.supabase.co';
const productionOrigins = new Set([
  'https://championlifefwb.com', 'https://www.championlifefwb.com', 'https://championlifechurch.netlify.app'
]);
const pr201Origin = 'https://deploy-preview-201--championlifechurch.netlify.app';
const pr249Origin = 'https://deploy-preview-249--championlifechurch.netlify.app';
const pinnedPreviewOrigins = new Set([
  pr201Origin, 'https://deploy-preview-214--championlifechurch.netlify.app', pr249Origin
]);
const pinnedPreviewBackend = 'https://lyyunfsiiihivmelnvlt.supabase.co';

const env = name => globalThis.Netlify?.env?.get(name) ?? process.env[name];

// Reuse the isolated Functions secret without copying it to a second site-wide
// variable. Never mix partial overrides with the pinned preview project.
function intakeBindings(origin) {
  const bindings = {
    GUEST_INTAKE_PREVIEW_ORIGIN: env('GUEST_INTAKE_PREVIEW_ORIGIN'),
    GUEST_INTAKE_PREVIEW_SUPABASE_URL: env('GUEST_INTAKE_PREVIEW_SUPABASE_URL'),
    GUEST_INTAKE_PREVIEW_SUPABASE_SERVICE_ROLE_KEY: env('GUEST_INTAKE_PREVIEW_SUPABASE_SERVICE_ROLE_KEY')
  };
  if (pinnedPreviewOrigins.has(origin) && !Object.values(bindings).some(Boolean) &&
      env('SUPABASE_URL')?.replace(/\/$/, '') === pinnedPreviewBackend) {
    return {
      GUEST_INTAKE_PREVIEW_ORIGIN: origin,
      GUEST_INTAKE_PREVIEW_SUPABASE_URL: pinnedPreviewBackend,
      GUEST_INTAKE_PREVIEW_SUPABASE_SERVICE_ROLE_KEY: env('SUPABASE_SERVICE_ROLE_KEY')
    };
  }
  return bindings;
}

// A test approval binds a private random capability to exactly one address.
// Neither the address nor the capability belongs in the repository or browser bundle.
async function approvedFirstVisit(request, input) {
  const proof = request.headers.get('X-Guest-Preview-Proof');
  const approval = env('GUEST_INTAKE_249_APPROVAL');
  if (!/^[a-f0-9]{64}$/.test(proof ?? '') || !/^\d{13}:[a-f0-9]{64}$/.test(approval ?? '')) return;
  const [expires, digest] = approval.split(':');
  if (Number(expires) <= Date.now() || request.headers.get('cookie')?.includes('__Secure-champion_guest_return=')) return;
  if (input?.visitNumber !== 1 || input.action !== undefined || typeof input.email !== 'string') return;
  const email = input.email.trim().toLowerCase();
  const bytes = new TextEncoder().encode(JSON.stringify([expires, proof, email]));
  const hash = await crypto.subtle.digest('SHA-256', bytes);
  if (Array.from(new Uint8Array(hash), b => b.toString(16).padStart(2, '0')).join('') === digest) return email;
}

export default async function guestIntake(request, context) {
  const invalidRequest = guestIntakeRequestError(request);
  if (invalidRequest) return invalidRequest;

  const origin = new URL(request.url).origin;
  if (context?.deploy?.context === 'production' && context.deploy.published &&
      productionOrigins.has(origin)) {
    const url = env('SUPABASE_URL');
    const key = env('SUPABASE_SERVICE_ROLE_KEY');
    if (url?.replace(/\/$/, '') === productionBackend && key) return handleGuestIntake(request, { url, key });
  }

  if (context?.deploy?.context === 'deploy-preview' && !context.deploy.published &&
      /^https:\/\/deploy-preview-\d+--championlifechurch\.netlify\.app$/.test(origin)) {
    const bindings = intakeBindings(origin);
    const expectedOrigin = bindings.GUEST_INTAKE_PREVIEW_ORIGIN;
    const url = bindings.GUEST_INTAKE_PREVIEW_SUPABASE_URL?.replace(/\/$/, '');
    const key = bindings.GUEST_INTAKE_PREVIEW_SUPABASE_SERVICE_ROLE_KEY;
    const ref = /^https:\/\/([a-z\d]{20})\.supabase\.co$/.exec(url)?.[1];
    if (origin === expectedOrigin && ref && !acceptanceTargets.denied.includes(ref) && key) {
      if (origin === pr249Origin) {
        if (url !== pinnedPreviewBackend || request.headers.get('origin') !== origin) return guestIntakeUnavailable();
        const input = await request.clone().json().catch(() => null);
        if (input?.action === 'prefill') {
          return handleGuestIntake(request, { url, key, expectedOrigin, syntheticOnly: true });
        }
        const syntheticProofEmail = await approvedFirstVisit(request, input);
        if (!syntheticProofEmail) return guestIntakeUnavailable();
        return handleGuestIntake(request, { url, key, expectedOrigin, syntheticOnly: true, syntheticProofEmail });
      }
      const syntheticProofEmail = origin === pr201Origin && url === pinnedPreviewBackend
        ? 'proof.guest201@example.com' : undefined;
      return handleGuestIntake(request, { url, key, expectedOrigin, syntheticOnly: true, syntheticProofEmail });
    }
  }

  return guestIntakeUnavailable();
}

export const config = {
  rateLimit: { action: 'rate_limit', aggregateBy: ['domain', 'ip'], windowSize: 60, windowLimit: 20 }
};
