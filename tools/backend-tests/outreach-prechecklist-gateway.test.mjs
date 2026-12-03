import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createPrechecklistHandler } from '../../supabase/functions/outreach-prechecklist-submit/gateway.mjs';

const config = {
  url: 'https://abcdefghijklmnopqrst.supabase.co',
  projectUrl: 'https://abcdefghijklmnopqrst.supabase.co',
  serviceKey: 'synthetic-db',
  resendKey: 'synthetic-mail',
  turnstileSecret: 'synthetic-challenge',
  pepper: 'x'.repeat(40),
  retryToken: 'a'.repeat(64),
  origins: ['https://preview.example.test'],
  mode: 'preview',
  previewRecipient: 'test-coordinator@example.test',
};
const input = { slug: 'minden-2026', request_key: randomUUID(), payload: {}, turnstile_token: 'fixture-proof' };
const id = randomUUID();
const lease = randomUUID();
const providerId = randomUUID();
const title = 'OUTREACH Pre-Checklist and Agreement - Host Church: Living Word Church of Minden, Minden, LA';
const providerURL = 'https://api.resend.com/emails';
const proof = { success: true, action: 'outreach-prechecklist', hostname: 'preview.example.test' };
const saved = { accepted: true, submission_id: id };
const claimed = {
  state: 'claimed', lease, submission_id: id, key: `outreach-prechecklist-v1/${id}`,
  payload: { title, coordinator_email: 'outreach@championlifefwb.com' },
};

function setup({ configuration = config, verification = proof, submit = saved, submitStatus = 200, claim = claimed, sendStatus = 200 } = {}) {
  const calls = [];
  const scheduled = [];
  const handler = createPrechecklistHandler(configuration, async (url, options) => {
    const body = JSON.parse(options.body);
    calls.push({ url, body, headers: options.headers });
    if (url.endsWith('/siteverify')) return Response.json(verification);
    if (url.endsWith('/outreach_prechecklist_submit')) return Response.json(submit, { status: submitStatus });
    if (url.endsWith('/outreach_prechecklist_delivery')) {
      return Response.json(body.p_action === 'claim' ? claim : { state: body.p_data.state });
    }
    if (url === providerURL) return Response.json({ id: providerId }, { status: sendStatus });
    assert.fail(`Unexpected fetch ${url}`);
  }, promise => scheduled.push(promise));

  async function request({ body = input, origin = config.origins[0], method = 'POST', headers = {} } = {}) {
    const response = await handler(new Request('https://example.test/submit', {
      method,
      headers: {
        ...(origin === null ? {} : { Origin: origin }),
        'Content-Type': 'application/json',
        'cf-connecting-ip': '192.0.2.3',
        ...headers,
      },
      ...(method === 'POST' && { body: JSON.stringify(body) }),
    }));
    await Promise.all(scheduled);
    return response;
  }
  return { calls, request };
}

let test = setup();
assert.equal((await test.request({ origin: 'https://other.example.test' })).status, 403);
assert.equal((await test.request({ method: 'OPTIONS' })).status, 204);
assert.equal((await test.request({ body: { ...input, email: 'wrong@example.test' } })).status, 400);
assert.equal((await test.request({ body: { ...input, turnstile_token: '' } })).status, 400);
assert.equal((await test.request({ body: 'x'.repeat(17000) })).status, 400);
assert.deepEqual(test.calls, []);

for (const patch of [
  { mode: '' },
  { mode: 'live', previewRecipient: '', turnstileSecret: '1x00000AA' },
  { projectUrl: 'https://zzzzzzzzzzzzzzzzzzzz.supabase.co' },
  { url: 'https://exdocjbmylgxssanymjk.supabase.co', projectUrl: 'https://exdocjbmylgxssanymjk.supabase.co' },
  { previewRecipient: '' },
]) {
  test = setup({ configuration: { ...config, ...patch } });
  assert.equal((await test.request()).status, 503);
  assert.deepEqual(test.calls, []);
}

test = setup({ verification: { ...proof, action: 'outreach-registration' } });
assert.equal((await test.request()).status, 400);
assert.equal(test.calls.length, 1);

test = setup({ submit: { accepted: false, reason: 'conflict' } });
assert.equal((await test.request()).status, 409);
assert.equal(test.calls.length, 2);

test = setup({ submit: { code: '22023' }, submitStatus: 400 });
assert.equal((await test.request()).status, 400);
assert.equal(test.calls.length, 2);

test = setup();
const response = await test.request();
assert.deepEqual(await response.json(), { accepted: true });
const [, write, , send, receipt] = test.calls;
assert.match(write.url, /\/outreach_prechecklist_submit$/);
assert.deepEqual(write.body, {
  p_slug: input.slug, p_request_key: input.request_key, p_payload: input.payload,
  p_network: write.body.p_network,
});
assert.match(write.body.p_network, /^[a-f0-9]{64}$/);
assert.equal(send.url, providerURL);
assert.equal(send.headers['Idempotency-Key'], claimed.key);
assert.deepEqual(send.body.to, [config.previewRecipient]);
assert.equal(send.body.from, 'SOWGO Outreach <outreach@auth.championlifefwb.com>');
assert.equal(send.body.subject, `New Submission: ${title}`);
assert.deepEqual(receipt.body.p_data, { state: 'accepted', provider_id: providerId });

test = setup({ configuration: { ...config, mode: 'live', previewRecipient: '' } });
assert.equal((await test.request()).status, 200);
assert.deepEqual(test.calls.find(call => call.url === providerURL).body.to, [claimed.payload.coordinator_email]);

test = setup({ claim: { state: 'accepted' } });
assert.equal((await test.request()).status, 200);
assert.equal(test.calls.some(call => call.url === providerURL), false);

test = setup({ sendStatus: 429 });
assert.deepEqual(await (await test.request()).json(), { accepted: true });
assert.equal(test.calls.at(-1).body.p_data.state, 'pending');

test = setup();
const worker = { origin: null, headers: { Authorization: `Bearer ${config.retryToken}` } };
assert.equal((await test.request({ origin: null, body: {} })).status, 403);
assert.equal((await test.request({ ...worker, body: { id } })).status, 400);
assert.deepEqual(test.calls, []);
assert.deepEqual(await (await test.request({ ...worker, body: {} })).json(), { state: 'accepted' });
assert.deepEqual(test.calls[0].body, { p_action: 'claim', p_id: null });

console.log('Outreach pre-checklist gateway, privacy and notification checks passed.');
