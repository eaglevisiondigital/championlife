import {createConfirmationWorker} from '../outreach-registration-submit/confirmation.mjs';
const env = (name: string) => Deno.env.get(name) || '';

Deno.serve(createConfirmationWorker({
  url: env('SUPABASE_URL'),
  serviceKey: env('SUPABASE_SERVICE_ROLE_KEY'),
  resendKey: env('MINDEN_REGISTRATION_RESEND_API_KEY'),
  confirmationMode: env('MINDEN_REGISTRATION_CONFIRMATION_MODE'),
  invokeSecret: env('MINDEN_REGISTRATION_CONFIRMATION_WORKER_SECRET')
}));
