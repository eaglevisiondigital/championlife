import { campaignEmailConfig, createCampaignEmailHandler } from './worker.mjs';

Deno.serve(createCampaignEmailHandler(campaignEmailConfig(name => Deno.env.get(name) || '')));
