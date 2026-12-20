import * as parser from 'npm:parse5@7.3.0';
import { campaignEmailConfig, createCampaignEmailHandler } from './worker.mjs';

const config = campaignEmailConfig((name: string) => Deno.env.get(name) || '');
Deno.serve(createCampaignEmailHandler({ ...config, parser }));
