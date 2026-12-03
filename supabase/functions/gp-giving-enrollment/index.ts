import { readGpGivingRehearsal } from '../_shared/giving/gp-giving-rehearsal.mjs';
import { createGpGivingEnrollmentHandler } from './gateway.mjs';

Deno.serve(createGpGivingEnrollmentHandler(readGpGivingRehearsal((key: string) => Deno.env.get(key) || '')));
