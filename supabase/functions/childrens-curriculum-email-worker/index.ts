import { createCurriculumEmailWorker } from './worker.mjs';

Deno.serve(createCurriculumEmailWorker({
  databaseUrl: Deno.env.get('SUPABASE_URL'),
  serviceKey: Deno.env.get('SUPABASE_SERVICE_ROLE_KEY'),
  siteUrl: Deno.env.get('CHILDRENS_CURRICULUM_SITE_URL'),
  invokeSecret: Deno.env.get('CHILDRENS_CURRICULUM_EMAIL_SECRET'),
  resendKey: Deno.env.get('CHILDRENS_CURRICULUM_RESEND_API_KEY'),
  sender: Deno.env.get('CHILDRENS_CURRICULUM_RESEND_FROM'),
}));
