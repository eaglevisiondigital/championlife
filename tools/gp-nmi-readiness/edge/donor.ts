import {createGivingHandler} from './gateway.mjs';
import {runtime} from './runtime.mjs';
const {config,readSecret}=runtime(Deno.env);
Deno.serve(createGivingHandler(config,fetch,readSecret));
