import assert from 'node:assert/strict';
import test from 'node:test';
import { campaignEmailV1, createCampaignEmailHandler } from '../../supabase/functions/outreach-campaign-email/worker.mjs';

const campaign = '1294a1c6-afeb-4d5f-b149-70f4467fd615';
const batch = '10508ec8-0932-47a3-bec4-5719b7af7739';
const delivery = '241c2cfd-86de-4d98-bc95-68893f7746dd';
const lease = '915048e2-e1c6-4cbb-a060-3ea6aa1e1629';
const providerId = 'ef38afe0-7d46-41e3-89e1-51e04b37c5c5';
const origin = 'https://deploy-preview-900--championlifechurch.netlify.app';
const production = 'https://championlifefwb.com';
const config = {
  url: 'https://aaaaaaaaaaaaaaaaaaaa.supabase.co', anonKey: 'anon', serviceKey: 'service',
  resendKey: 'provider-test-fixture', previewOrigin: origin
};
const subject = 'Your free book and discipleship videos are waiting';
const body = `Hi [FIRST NAME],

When you filled out a decision card at our Bessemer outreach, we set aside some free resources for you: Pastor Roddy's book in digital form, our discipleship videos, and an open invitation to join us for morning prayer.

They are still yours, completely free, whenever you are ready:
https://championlifefwb.com/bessemer/

And we would love for you to join us for 6 AM prayer on our Watch page. Come pray with us:
https://championlifefwb.com/watch

We are praying for you, and we hope to see you soon.

We would also love for you to join us at Rediscover Church in Bessemer this Sunday at 10:00 AM.

The SowGo Team
Champion Life`;
const key = `sowgo-campaign-email-v1/${delivery}`;
const snapshot = 'a'.repeat(64);
const staffToken = 'Bearer synthetic.staff.token';

function request(data, site = origin, authorization = staffToken) {
  return new Request(`${config.url}/functions/v1/outreach-campaign-email`, {
    method: 'POST',
    headers: { Origin: site, Authorization: authorization, 'Content-Type': 'application/json' },
    body: JSON.stringify(data)
  });
}

function fixture({ mode = 'preview', email = 'dt-58@muse.ai', rejectStaff = false,
  providerResponse = { id: providerId }, providerStatus = 200, available = true, forceHeld = false } = {}) {
  const calls = [];
  const site = mode === 'live' ? production : origin;
  const activeConfig = mode === 'live' ? { ...config, url: 'https://exdocjbmylgxssanymjk.supabase.co' } : config;
  let pending = true;
  const handler = createCampaignEmailHandler({ ...activeConfig, resendKey: available ? config.resendKey : '' }, {
    wait: async () => {},
    fetcher: async (url, options) => {
      const params = JSON.parse(options.body);
      calls.push({ url, headers: options.headers, params });
      if (url === 'https://api.resend.com/emails') {
        return Response.json(providerResponse, { status: providerStatus });
      }
      assert.equal(new URL(url).origin, activeConfig.url);
      const name = new URL(url).pathname.split('/').at(-1);
      if (name === 'outreach_campaign_email_workspace') {
        assert.equal(options.headers.Authorization, staffToken);
        assert.equal(options.headers.apikey, 'anon');
        assert.equal(params.p_payload.mode, mode);
        if (rejectStaff) return Response.json({ code: '42501' }, { status: 403 });
        if (params.p_action === 'campaigns') return Response.json([{ id: campaign, name: 'Bessemer Outreach' }]);
        assert.equal(params.p_campaign_id, campaign);
        if (params.p_action === 'prepare') return Response.json({ batch_id: batch });
        if (params.p_action === 'audience') return Response.json({ eligible: 1, snapshot });
        if (params.p_action === 'batch') {
          assert.equal(params.p_payload.batch_id, batch);
          return Response.json({ pending: pending ? 1 : 0 });
        }
      }
      if (name === 'outreach_campaign_email_claim') {
        assert.equal(options.headers.Authorization, 'Bearer service');
        assert.deepEqual(params, { p_batch_id: batch, p_mode: mode });
        return Response.json(!pending || forceHeld ? { state: 'empty' } : {
          state: 'claimed', delivery_id: delivery, lease, key, email, first_name: mode === 'live' ? 'Avery' : null, subject, body
        });
      }
      if (name === 'outreach_campaign_email_result') {
        assert.equal(options.headers.Authorization, 'Bearer service');
        assert.equal(params.p_delivery_id, delivery);
        assert.equal(params.p_lease, lease);
        pending = params.p_state === 'pending';
        return Response.json({ state: params.p_state });
      }
      throw new Error(`Unexpected request for ${name}`);
    }
  });
  return { call: data => handler(request(data, site)), handler, calls };
}

test('renders the exact follow-up with personal greeting, logo and linked buttons', () => {
  const personalized = campaignEmailV1({ subject, body }, 'Ada');
  assert.equal(personalized.subject, subject);
  assert.equal(personalized.text, body.replace('[FIRST NAME]', 'Ada'));
  assert.match(personalized.html, /alt="SowGo Outreach"/);
  assert.match(personalized.html, /Rediscover Church in Bessemer this Sunday at 10:00 AM/);
  assert.match(personalized.html, /https:\/\/championlifefwb\.com\/assets\/images\/sowgo-logo\.png/);
  assert.deepEqual([...personalized.html.matchAll(/href="([^\"]+)"/g)].map(match => match[1]), [
    'https://championlifefwb.com/bessemer/', 'https://championlifefwb.com/watch'
  ]);
  const fallback = campaignEmailV1({ subject, body }, ' ');
  assert.equal(fallback.text, body.replace('[FIRST NAME]', 'friend'));
});

test('escapes HTML and only makes standalone HTTPS URLs into buttons', () => {
  const rendered = campaignEmailV1({ subject: '<b>Subject</b>', body: 'Hi [FIRST NAME],\n<svg onload=alert(1)>\n' +
    'javascript:alert(1)\nhttps://championlifefwb.com/watch?k=1&q=2\nhttps://name:password@championlifefwb.com' }, '<img>');
  assert.match(rendered.html, /Hi &lt;img&gt;/);
  assert.doesNotMatch(rendered.html, /<svg|<b>Subject|href="javascript:/);
  assert.deepEqual([...rendered.html.matchAll(/href="([^\"]+)"/g)].map(match => match[1]), [
    'https://championlifefwb.com/watch?k=1&amp;q=2'
  ]);
});

test('requires current staff permission before creating or processing mail', async () => {
  const { call, calls } = fixture({ rejectStaff: true });
  const attempted = await call({ action: 'process', campaign_id: campaign, batch_id: batch });
  assert.equal(attempted.status, 403);
  assert.equal(calls.length, 1);
  assert.equal((await call({ action: 'send', campaign_id: campaign, subject, body, expected_snapshot: snapshot, expected_count: 1 })).status, 403);
  assert.equal(calls.length, 2);
});

test('binds a preview send to the audience snapshot and logs real provider IDs in the approved mode', async () => {
  const { call, calls } = fixture();
  assert.deepEqual(await (await call({ action: 'campaigns' })).json(), {
    campaigns: [{ id: campaign, name: 'Bessemer Outreach' }], mode: 'test', test_recipient: 'dt-58@muse.ai'
  });
  const create = await call({ action: 'send', campaign_id: campaign, subject, body, expected_snapshot: snapshot, expected_count: 1 });
  assert.deepEqual(await create.json(), { batch_id: batch });
  assert.equal(calls.at(-1).params.p_payload.expected_snapshot, snapshot);
  assert.equal(calls.at(-1).params.p_payload.expected_recipient_count, 1);
  assert.equal(calls.some(call => call.url === 'https://api.resend.com/emails'), false);
  const process = await call({ action: 'process', campaign_id: campaign, batch_id: batch });
  assert.deepEqual(await process.json(), { processed: 1, more: false });
  const provider = calls.find(call => call.url === 'https://api.resend.com/emails');
  assert.equal(provider.headers['Idempotency-Key'], key);
  assert.equal(provider.params.from, 'SowGo Outreach <outreach@auth.championlifefwb.com>');
  assert.deepEqual(provider.params.to, ['dt-58@muse.ai']);
  assert.equal(provider.params.text, body.replace('[FIRST NAME]', 'friend'));
  const recorded = calls.find(call => call.url.endsWith('/outreach_campaign_email_result'));
  assert.equal(recorded.params.p_state, 'sent');
  assert.equal(recorded.params.p_provider_id, providerId);
});

test('gates origin, mode, credential availability and payload before sending', async () => {
  const { handler, call, calls } = fixture();
  assert.equal((await handler(request({ action: 'campaigns' }, production))).status, 403);
  assert.equal((await handler(request({ action: 'campaigns' }, origin, 'Bearer invalid'))).status, 401);
  assert.equal((await call({ action: 'send', campaign_id: campaign, subject, body, expected_count: 1 })).status, 400);
  assert.equal((await call({ action: 'render', campaign_id: campaign, subject: 'header\nvalue', body })).status, 400);
  assert.equal(calls.length, 0);
  const disabled = fixture({ available: false });
  assert.equal((await disabled.call({ action: 'send', campaign_id: campaign, subject, body, expected_snapshot: snapshot, expected_count: 1 })).status, 503);
  assert.equal(disabled.calls.length, 0);
  for (const inputs of [{ email: 'fixture@example.test' }, { mode: 'live' }]) {
    const isolated = fixture(inputs);
    assert.equal((await isolated.call({ action: 'process', campaign_id: campaign, batch_id: batch })).status, 200);
    assert.equal(isolated.calls.some(call => call.url === 'https://api.resend.com/emails'), false);
    assert.equal(isolated.calls.find(call => call.url.endsWith('/outreach_campaign_email_result')).params.p_error, 'recipient_outside_send_mode');
  }
});

test('records provider failures and unresolved outcomes without inventing message IDs', async () => {
  for (const [providerStatus, state, reason] of [[422, 'failed', 'provider_http_422'], [502, 'held', 'provider_response_unconfirmed'], [429, 'pending', 'provider_http_429']]) {
    const { call, calls } = fixture({ providerStatus, providerResponse: { message: 'internal provider detail' } });
    const result = await call({ action: 'process', campaign_id: campaign, batch_id: batch });
    assert.deepEqual(await result.json(), { processed: state === 'pending' ? 0 : 1, more: state === 'pending' });
    const recorded = calls.find(call => call.url.endsWith('/outreach_campaign_email_result'));
    assert.equal(recorded.params.p_state, state);
    assert.equal(recorded.params.p_error, reason);
    assert.equal(recorded.params.p_provider_id, null);
  }
});
