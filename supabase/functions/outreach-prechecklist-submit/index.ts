import { createPrechecklistHandler } from './gateway.mjs';

const env = (name: string) => Deno.env.get(name) || '';
const runtime = (globalThis as typeof globalThis & {
  EdgeRuntime?: { waitUntil(promise: Promise<unknown>): void };
}).EdgeRuntime;

Deno.serve(createPrechecklistHandler({
  url: env('SUPABASE_URL'),
  projectUrl: env('OUTREACH_PRECHECKLIST_PROJECT_URL'),
  serviceKey: env('SUPABASE_SERVICE_ROLE_KEY'),
  pepper: env('OUTREACH_NETWORK_PEPPER'),
  turnstileSecret: env('OUTREACH_TURNSTILE_SECRET'),
  resendKey: env('MINDEN_RESEND_API_KEY'),
  mode: env('OUTREACH_PRECHECKLIST_MODE'),
  origins: env('OUTREACH_PRECHECKLIST_ORIGINS').split(',').map(value => value.trim()).filter(Boolean),
  previewRecipient: env('OUTREACH_PRECHECKLIST_TEST_RECIPIENT'),
  retryToken: env('OUTREACH_PRECHECKLIST_RETRY_TOKEN'),
}, fetch, runtime ? promise => runtime.waitUntil(promise) : undefined));
