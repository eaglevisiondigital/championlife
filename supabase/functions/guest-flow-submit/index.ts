import {createGuestFlowHandler} from './gateway.mjs';

const env = (key: string) => Deno.env.get(key) || '';
const list = (key: string) => env(key).split(',').map(value => value.trim()).filter(Boolean);

Deno.serve(createGuestFlowHandler({
  url: env('SUPABASE_URL'),
  serviceKey: env('SUPABASE_SERVICE_ROLE_KEY'),
  pepper: env('GUEST_FLOW_NETWORK_PEPPER'),
  turnstileSecret: env('GUEST_FLOW_TURNSTILE_SECRET'),
  origins: list('GUEST_FLOW_ALLOWED_ORIGINS'),
  hostnames: list('GUEST_FLOW_TURNSTILE_HOSTNAMES')
}));
