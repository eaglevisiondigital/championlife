import { readGpGivingRuntime } from '../_shared/giving/gp-giving-sandbox-runtime.mjs';
import { createGpGivingEnrollmentHandler } from './gateway.mjs';

const { config, processor } = readGpGivingRuntime((key: string) => Deno.env.get(key) || '');
Deno.serve(createGpGivingEnrollmentHandler(config, { processor }));
