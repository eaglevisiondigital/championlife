import {createCoordinatorWorkerHandler} from './worker.mjs';
const env=(name:string)=>Deno.env.get(name)||'';
Deno.serve(createCoordinatorWorkerHandler({
 url:env('SUPABASE_URL'),serviceKey:env('SUPABASE_SERVICE_ROLE_KEY'),
 resendKey:env('MINDEN_RESEND_API_KEY')
}));
