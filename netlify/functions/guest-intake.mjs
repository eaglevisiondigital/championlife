import {
  guestIntakeRequestError, guestIntakeUnavailable, handleGuestIntake
} from '../../supabase/functions/_shared/guest-intake.mjs';
import acceptanceTargets from '../../config/platform/acceptance-targets.json' with { type: 'json' };

const productionBackend = 'https://exdocjbmylgxssanymjk.supabase.co';
const productionOrigins = new Set([
  'https://championlifefwb.com', 'https://www.championlifefwb.com', 'https://championlifechurch.netlify.app'
]);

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
      /^https:\/\/deploy-preview-\d+--championlifechurch\.netlify\.app$/.test(origin) &&
      origin === env('GUEST_INTAKE_PREVIEW_ORIGIN')) {
    const url = env('GUEST_INTAKE_PREVIEW_SUPABASE_URL')?.replace(/\/$/, '');
    const key = env('GUEST_INTAKE_PREVIEW_SUPABASE_SERVICE_ROLE_KEY');
    const ref = /^https:\/\/([a-z\d]{20})\.supabase\.co$/.exec(url)?.[1];
    if (ref && !acceptanceTargets.denied.includes(ref) && key) {
      return handleGuestIntake(request, { url, key, expectedOrigin: origin, syntheticOnly: true });
    }
  }

  return guestIntakeUnavailable();
}

export const config = {
  rateLimit: { action: 'rate_limit', aggregateBy: ['domain', 'ip'], windowSize: 60, windowLimit: 20 }
};
