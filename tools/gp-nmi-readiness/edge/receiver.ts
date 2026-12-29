import {createGivingWebhook} from './gateway.mjs';
import {runtime} from './runtime.mjs';
const {config,readSecret}=runtime(Deno.env,true);
Deno.serve(createGivingWebhook(config,fetch,readSecret));
