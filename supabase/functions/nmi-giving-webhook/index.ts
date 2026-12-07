import { createGivingWebhook, NMI_GIVING_WEBHOOK_ACCEPTANCE_PIN } from './gateway.mjs';

const env = (name: string) => Deno.env.get(name) || '';

Deno.serve(createGivingWebhook({
  acceptance_pin: NMI_GIVING_WEBHOOK_ACCEPTANCE_PIN,
  project: env('SUPABASE_URL'),
  serviceKey: env('SUPABASE_SERVICE_ROLE_KEY'),
  enabled: env('NMI_GIVING_SANDBOX_WEBHOOK_ENABLED') === 'true',
}, fetch, env));
