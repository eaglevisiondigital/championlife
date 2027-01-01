import { previewGuestIntake } from '../../tools/connection-card-preview/adapter.mjs';
import {
  guestIntakeRequestError, guestIntakeUnavailable, handleGuestIntake
} from '../../supabase/functions/_shared/guest-intake.mjs';
import acceptanceTargets from '../../config/platform/acceptance-targets.json' with { type: 'json' };

const productionBackend = 'https://exdocjbmylgxssanymjk.supabase.co';
const productionOrigins = new Set([
  'https://championlifefwb.com', 'https://www.championlifefwb.com', 'https://championlifechurch.netlify.app'
]);
const pr201Origin = 'https://deploy-preview-201--championlifechurch.netlify.app';
const pinnedPreviewOrigins = new Set([
  pr201Origin, 'https://deploy-preview-214--championlifechurch.netlify.app'
]);
const pinnedPreviewBackend = 'https://lyyunfsiiihivmelnvlt.supabase.co';

const env = name => globalThis.Netlify?.env?.get(name) ?? process.env[name];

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
    // Only this unpublished PR uses its disposable, synthetic-only PostgreSQL fixture.
    if (origin === 'https://deploy-preview-247--championlifechurch.netlify.app') {
      return previewGuestIntake(request, context);
    }
    let expectedOrigin = env('GUEST_INTAKE_PREVIEW_ORIGIN');
    let url = env('GUEST_INTAKE_PREVIEW_SUPABASE_URL')?.replace(/\/$/, '');
    let key = env('GUEST_INTAKE_PREVIEW_SUPABASE_SERVICE_ROLE_KEY');
    // These previews share the isolated project bound under the site-wide Functions names.
    if (!expectedOrigin && !url && !key && pinnedPreviewOrigins.has(origin)) {
      url = env('SUPABASE_URL')?.replace(/\/$/, '');
      if (url !== pinnedPreviewBackend) return guestIntakeUnavailable();
      key = env('SUPABASE_SERVICE_ROLE_KEY');
      expectedOrigin = origin;
    }
    const ref = /^https:\/\/([a-z\d]{20})\.supabase\.co$/.exec(url)?.[1];
    if (origin === expectedOrigin && ref && !acceptanceTargets.denied.includes(ref) && key) {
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
