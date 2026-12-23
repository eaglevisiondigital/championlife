import assert from 'node:assert/strict';
import test from 'node:test';
import * as parser from 'parse5';
import { campaignEmailV1, createCampaignEmailHandler } from '../../supabase/functions/outreach-campaign-email/worker.mjs';

const campaign = '1294a1c6-afeb-4d5f-b149-70f4467fd615';
const batch = '10508ec8-0932-47a3-bec4-5719b7af7739';
const delivery = '241c2cfd-86de-4d98-bc95-68893f7746dd';
const lease = '915048e2-e1c6-4cbb-a060-3ea6aa1e1629';
const providerId = 'ef38afe0-7d46-41e3-89e1-51e04b37c5c5';
const origin = 'https://deploy-preview-900--championlifechurch.netlify.app';
const production = 'https://championlifefwb.com';
const config = {
  url: 'https://aaaaaaaaaaaaaaaaaaaa.supabase.co', anonKey: 'anon', serviceKey: 'admin.service.fixture',
  resendKey: 'provider-test-fixture', previewOrigin: origin, parser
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
  let saved = { subject, body };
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
      if (name === 'outreach_campaign_email_test_allowed') {
        assert.equal(options.headers.apikey, config.anonKey);
        if (options.headers.Authorization !== 'Bearer authorized.service.caller') {
          return Response.json({ code: '42501' }, { status: 403 });
        }
        return Response.json(params.p_email === 'sender@church.invalid' && !rejectStaff);
      }
      if (name === 'outreach_campaign_email_workspace') {
        assert.equal(options.headers.Authorization, staffToken);
        assert.equal(options.headers.apikey, 'anon');
        assert.equal(params.p_payload.mode, mode);
        if (rejectStaff) return Response.json({ code: '42501' }, { status: 403 });
        if (params.p_action === 'campaigns') return Response.json([{ id: campaign, name: 'Bessemer Outreach' }]);
        assert.equal(params.p_campaign_id, campaign);
        if (params.p_action === 'prepare' || params.p_action === 'prepare_html') {
          const { subject, body, html } = params.p_payload;
          saved = { subject, body, html };
          return Response.json({ batch_id: batch });
        }
        if (params.p_action === 'audience') return Response.json({ eligible: 1, snapshot });
        if (params.p_action === 'batch') {
          assert.equal(params.p_payload.batch_id, batch);
          return Response.json({ pending: pending ? 1 : 0 });
        }
      }
      if (name === 'outreach_campaign_email_claim') {
        assert.equal(options.headers.Authorization, 'Bearer admin.service.fixture');
        assert.deepEqual(params, { p_batch_id: batch, p_mode: mode });
        return Response.json(!pending || forceHeld ? { state: 'empty' } : {
          state: 'claimed', delivery_id: delivery, lease, key, email, first_name: mode === 'live' ? 'Avery' : null, ...saved
        });
      }
      if (name === 'outreach_campaign_email_result') {
        assert.equal(options.headers.Authorization, 'Bearer admin.service.fixture');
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

const banner = '<h1 style="background:#135441;color:white">Christmas</h1>';
const button = '<a href="https://church.invalid/visit" style="display:inline-block;padding:14px;background:#963a20;color:white">Visit us</a>';
const branded = {
  subject: 'A Christmas greeting', body: 'Hi [FIRST NAME]! Visit https://church.invalid/visit',
  html: banner + '<p>Hi [FIRST NAME]!</p>' + button
};

test('a full email document keeps styles and one wrapper, and only personalizes text', () => {
  const html = '<!doctype html><html><head><meta http-equiv="Content-Type" content="text/html; charset=UTF-8">' +
    '<title>Template</title><style>.band { color: red }</style></head><body style="padding:4px">' +
    '<span title="[FIRST NAME]">[FIRST NAME]</span>' + branded.html + '</body></html>';
  const result = campaignEmailV1({ ...branded, html }, '<b>A & B</b>', parser);
  assert.equal(result.text, 'Hi <b>A & B</b>! Visit https://church.invalid/visit');
  assert.equal(result.html.match(/<html/g).length, 1);
  assert.equal(result.html.match(/<body/g).length, 1);
  assert.ok(result.html.includes('<style>.band { color: red }</style>'));
  assert.ok(result.html.includes('<div style="padding:4px">'));
  assert.ok(result.html.includes('<span title="[FIRST NAME]">&lt;b&gt;A &amp; B&lt;/b&gt;</span>'));
  assert.ok(result.html.includes(banner) && result.html.includes(button));
  assert.doesNotMatch(result.html, /<b>A|<title>Template/);
});

test('render, prepare, claim and provider use the same branded copy and separate fallback', async () => {
  const { call, calls } = fixture({ mode: 'live', email: 'sender@church.invalid' });
  const copy = { campaign_id: campaign, ...branded, html: branded.html.padEnd(90000) };
  const preview = await (await call({ action: 'render', ...copy })).json();
  assert.equal(preview.format, 'html');
  assert.ok(preview.html.includes(banner) && preview.html.includes(button));
  assert.match(preview.html, /SowGo Outreach[^]*Hi friend!/);
  assert.equal((await call({ action: 'send', ...copy, expected_count: 1, expected_snapshot: snapshot })).status, 200);
  assert.equal(calls.at(-1).params.p_payload.html, copy.html);
  assert.equal(calls.at(-1).params.p_action, 'prepare_html');
  assert.equal(calls.at(-1).params.p_payload.body, copy.body);
  assert.equal((await call({ action: 'process', campaign_id: campaign, batch_id: batch })).status, 200);
  const [sent] = calls.filter(entry => entry.url === 'https://api.resend.com/emails');
  assert.equal(sent.params.html, preview.html.replace('Hi friend!', 'Hi Avery!'));
  assert.equal(sent.params.text, 'Hi Avery! Visit https://church.invalid/visit');
  assert.equal(sent.headers['Idempotency-Key'], key);
  assert.equal(calls.find(entry => entry.url.endsWith('/outreach_campaign_email_result')).params.p_provider_id, providerId);
});

test('bad HTML never queues a fallback or reaches the provider', async () => {
  const { call, calls } = fixture();
  for (const html of [null, 7, ' ', '<style>p{}</style>', 'x'.repeat(90001), '<script>alert(1)</script>',
    '<img onerror=alert(1)>', '<form>Signup</form>', '<meta http-equiv="refresh" content="0;url=https://church.invalid/">',
    '<a href="jav&#x61;script:alert(1)">Visit</a>', '<iframe srcdoc="hello"></iframe>']) {
    for (const action of ['render', 'send']) {
      const res = await call({ action, campaign_id: campaign, ...branded, html, expected_count: 1, expected_snapshot: snapshot });
      assert.equal(res.status, 400);
    }
  }
  assert.equal(calls.length, 0);
});

test('isolated test uses only a verified staff inbox and never creates or processes a campaign batch', async () => {
  const proof = { ...branded, subject: '[TEST] Christmas', test_id: delivery, test_recipient: 'sender@church.invalid' };
  const { handler, calls, call } = fixture({ mode: 'live' });
  const admin = 'Bearer authorized.service.caller';
  const check = data => handler(request(data, production, admin));
  const send = { ...proof, action: 'send_test' };
  assert.equal((await call(send)).status, 403);
  assert.equal(calls.at(-1).headers.Authorization, staffToken);
  assert.equal(calls.length, 1);
  assert.equal((await fixture().handler(request(send, origin, admin))).status, 403);
  for (const invalid of [{ campaign_id: campaign }, { batch_id: batch }, { cc: 'extra@church.invalid' },
    { subject: 'no test label' }, { test_recipient: ['sender@church.invalid'] }, { test_recipient: 'one@church.invalid,two@church.invalid' }]) {
    assert.equal((await check({ ...send, ...invalid })).status, 400);
  }
  assert.equal((await check({ ...send, test_recipient: 'other@church.invalid' })).status, 403);
  const preview = await (await check({ ...proof, action: 'render_test' })).json();
  assert.equal(preview.test_recipient, proof.test_recipient);
  assert.ok(preview.html.includes(button));
  assert.ok(calls.every(entry => entry.url.endsWith('/outreach_campaign_email_test_allowed')));
  assert.deepEqual(await (await check(send)).json(), {
    test_id: delivery, test_recipient: proof.test_recipient, state: 'sent', providerId
  });
  assert.equal(calls.at(-1).url, 'https://api.resend.com/emails');
  assert.equal(calls.at(-1).headers['Idempotency-Key'], 'sowgo-campaign-test/' + delivery);
  assert.deepEqual(calls.at(-1).params, {
    from: 'SowGo Outreach <outreach@auth.championlifefwb.com>', to: [proof.test_recipient],
    subject: proof.subject, text: preview.text, html: preview.html
  });
  assert.ok(calls.slice(0, -1).every(entry => entry.url.endsWith('/outreach_campaign_email_test_allowed')));
});
