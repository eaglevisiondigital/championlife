import { readGpGivingRehearsal } from '../_shared/giving/gp-giving-rehearsal.mjs';
import { createGpGivingCheckoutHandler } from './gateway.mjs';

Deno.serve(createGpGivingCheckoutHandler(readGpGivingRehearsal((key: string) => Deno.env.get(key) || '')));
