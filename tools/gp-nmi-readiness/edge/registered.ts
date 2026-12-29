import {createGivingWebhook} from './gateway.mjs';
Deno.serve(createGivingWebhook(Deno.env));
