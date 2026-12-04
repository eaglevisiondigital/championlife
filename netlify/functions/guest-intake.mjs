import {
  guestIntakeRequestError, guestIntakeUnavailable, handleGuestIntake
} from '../../supabase/functions/_shared/guest-intake.mjs';

const productionBackend = 'https://exdocjbmylgxssanymjk.supabase.co';
const productionOrigins = new Set([
  'https://championlifefwb.com', 'https://www.championlifefwb.com', 'https://championlifechurch.netlify.app'
]);

const env = name => globalThis.Netlify?.env?.get(name) ?? process.env[name];

export default async function guestIntake(request, context) {
  const invalidRequest = guestIntakeRequestError(request);
  if (invalidRequest) return invalidRequest;

  if (context?.deploy?.context === 'production' && context.deploy.published &&
      productionOrigins.has(new URL(request.url).origin)) {
    const url = env('SUPABASE_URL');
    const key = env('SUPABASE_SERVICE_ROLE_KEY');
    if (url?.replace(/\/$/, '') === productionBackend && key) return handleGuestIntake(request, { url, key });
  }

  return guestIntakeUnavailable();
}

export const config = {
  rateLimit: { action: 'rate_limit', aggregateBy: ['domain', 'ip'], windowSize: 60, windowLimit: 20 }
};
