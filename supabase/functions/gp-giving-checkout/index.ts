import { readGpGivingRuntime } from '../_shared/giving/gp-giving-sandbox-runtime.mjs';
import { createGpGivingCheckoutHandler } from './gateway.mjs';

const { config, processor } = readGpGivingRuntime((key: string) => Deno.env.get(key) || '');
Deno.serve(createGpGivingCheckoutHandler(config, fetch, processor));
