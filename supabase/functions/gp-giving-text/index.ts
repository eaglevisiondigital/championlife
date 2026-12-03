import { readGpGivingRehearsal } from '../_shared/giving/gp-giving-rehearsal.mjs';
import { createGpGivingTextHandler } from './gateway.mjs';

const env = (key: string) => Deno.env.get(key) || '';
Deno.serve(createGpGivingTextHandler({
  ...readGpGivingRehearsal(env),
  fakeKey: env('GP_GIVING_TEXT_FAKE_KEY'),
  fundId: env('GP_GIVING_TEXT_FUND_ID'),
}));
