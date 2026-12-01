import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createRegistrationHandler} from '../../supabase/functions/outreach-registration-submit/gateway.mjs';
import {
  confirmationV1,
  createConfirmationDelivery,
  createConfirmationWorker
} from '../../supabase/functions/outreach-registration-submit/confirmation.mjs';

const id = '11111111-2222-4333-8444-555555555555';
const lease = '11111111-2222-4333-8444-666666666666';
const providerId = '11111111-2222-4333-8444-777777777777';
const reference = 'R-ABCDEF0123456789';
const origin = 'https://preview.example.test';
const config = {
  url: 'https://bkbmjisprwmkptywtmih.supabase.co',
  serviceKey: 'SYNTHETIC_KEY',
  pepper: 'synthetic'.repeat(8),
  turnstileSecret: 'synthetic-real-format',
  origins: [origin],
  hostnames: ['preview.example.test'],
  action: 'outreach-registration',
  mode: 'acceptance',
  confirmationMode: 'live',
  resendKey: 'SYNTHETIC_RESEND',
  invokeSecret: 'scheduling-token-synthetic-test-only'
};
const payload = {
  version: 1,
  primary_name: 'Morgan Synthetic',
  email: 'family@example.test',
  phone: '+15555550100',
  event_name: 'Family Fun Day',
  city: 'Minden, LA',
  event_date: '2026-12-19',
  host_church: 'Living Word Church of Minden',
  host_pastor: 'Pastor Synthetic',
  host_pastor_email: 'pastor@example.test',
  local_coordinator: 'Coordinator Synthetic',
  local_coordinator_email: 'coordinator@example.test',
  reference,
  attendees: ['Morgan Synthetic', 'Alex <Synthetic>']
};
const claim = {state: 'claimed', registration_id: id, lease, key: 'outreach-registration-v1/' + id, payload};
const json = (data, status = 200) => new Response(JSON.stringify(data), {status});

function gatewayRequest(slug = 'minden-2026') {
  return new Request(origin, {
    method: 'POST',
    headers: {'content-type': 'application/json', origin, 'cf-connecting-ip': '192.0.2.123'},
    body: JSON.stringify({slug, payload: {email: 'untrusted@example.test'}, turnstile_token: 'test-token'})
  });
}

function fixture({provider = () => json({id: providerId}), reject = false, queue = [claim], failResult = false} = {}) {
  const calls = [];
  return {
    calls,
    async fetcher(url, init) {
      const name = url.split('/').at(-1);
      const body = JSON.parse(init.body);
      calls.push({name, body, headers: new Headers(init.headers)});
      if (name === 'siteverify') return json({success: true, action: config.action, hostname: config.hostnames[0]});
      if (name === 'outreach_registration_gateway') {
        return json(reject ? {accepted: false} : {accepted: true, reference, attendee_count: 2});
      }
      if (name === 'outreach_registration_confirmation_claim') {
        return json(queue.shift() || {state: 'empty'});
      }
      if (name === 'emails') return provider();
      if (name === 'outreach_registration_confirmation_result') {
        return failResult ? json({error: 'uncertain write'}, 503) : json({state: body.p_state});
      }
      throw Error('Unexpected endpoint');
    }
  };
}

test('receipts are phone-readable, printable and list the adult contact, every name and the event', () => {
  const mail = confirmationV1({
    ...payload, address: 'private home address', age: 9, waiver: 'private waiver', emergency_phone: 'private number'
  });
  assert.equal(mail.from, 'Champion Life <outreach@auth.championlifefwb.com>');
  assert.deepEqual(mail.to, [payload.email]);
  for (const value of [reference, payload.primary_name, payload.email, payload.phone, payload.event_name,
    payload.city, 'Saturday, December 19, 2026', payload.host_church, payload.host_pastor, payload.host_pastor_email,
    payload.local_coordinator, payload.local_coordinator_email, 'bring a printed copy']) {
    assert(mail.text.includes(value));
    assert(mail.html.includes(value));
  }
  assert.match(mail.text, /- Morgan Synthetic\n- Alex <Synthetic>/);
  assert.match(mail.html, /<li>Morgan Synthetic<\/li><li>Alex &lt;Synthetic&gt;<\/li>/);
  assert.doesNotMatch(JSON.stringify(mail), /private home address|private waiver|private number/);
});

test('the gateway queues background delivery on a successful Minden receipt and keeps its public response minimized', async () => {
  const {fetcher, calls} = fixture();
  const jobs = [];
  const response = await createRegistrationHandler(config, fetcher, job => jobs.push(job))(gatewayRequest());
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), {accepted: true, reference, attendee_count: 2});
  assert.equal(jobs.length, 1);
  await Promise.all(jobs);
  assert.deepEqual(calls.map(call => call.name), ['siteverify', 'outreach_registration_gateway',
    'outreach_registration_confirmation_claim', 'emails', 'outreach_registration_confirmation_result']);
  assert.deepEqual(calls[2].body, {p_slug: 'minden-2026', p_reference: reference});
  assert.deepEqual(calls[3].body.to, [payload.email]);
  assert.equal(calls[3].headers.get('idempotency-key'), claim.key);
  assert.deepEqual(calls[4].body,
    {p_registration_id: id, p_lease: lease, p_state: 'accepted', p_provider_id: providerId});
});

test('other slugs, declined transactions and disabled delivery do not initiate confirmation', async () => {
  for (const [slug, reject, mode, status] of [
    ['other-2026', false, 'live', 200],
    ['minden-2026', true, 'live', 400],
    ['minden-2026', false, 'disabled', 200]
  ]) {
    const {fetcher, calls} = fixture({reject});
    const response = await createRegistrationHandler({...config, confirmationMode: mode}, fetcher,
      () => assert.fail('Unexpected background job'))(gatewayRequest(slug));
    assert.equal(response.status, status);
    assert.equal(calls.length, 2);
  }
});

test('a missing provider response retries under the same key, and failure to record mail never changes signup success', async () => {
  const {fetcher, calls} = fixture({queue: [claim, {...claim, lease: providerId}],
    provider: () => {throw Error('Synthetic connection loss');}});
  const deliver = createConfirmationDelivery(config, fetcher);
  assert.equal(await deliver(), 'pending');
  assert.equal(await deliver(), 'pending');
  const sends = calls.filter(call => call.name === 'emails');
  assert.equal(sends.length, 2);
  assert.deepEqual(sends[0].body, sends[1].body);
  assert(sends.every(call => call.headers.get('idempotency-key') === claim.key));
  const uncertain = fixture({failResult: true});
  const jobs = [];
  const accepted = await createRegistrationHandler(config, uncertain.fetcher,
    job => jobs.push(job))(gatewayRequest());
  assert.equal(accepted.status, 200);
  await Promise.all(jobs);
  assert.equal(uncertain.calls.at(-1).body.p_state, 'accepted');
});

test('provider permanent rejection and invalid immutable payload are isolated from valid signup', async () => {
  const refused = fixture({provider: () => json({error: 'provider contract'}, 422)});
  assert.equal(await createConfirmationDelivery(config, refused.fetcher)(), 'failed');
  const collision = fixture({provider: () => json({name: 'invalid_idempotent_request'}, 409)});
  assert.equal(await createConfirmationDelivery(config, collision.fetcher)(), 'failed');
  const concurrent = fixture({provider: () => json({name: 'concurrent_idempotent_requests'}, 409)});
  assert.equal(await createConfirmationDelivery(config, concurrent.fetcher)(), 'pending');
  const malformedSuccess = fixture({provider: () => json({id: [providerId]})});
  assert.equal(await createConfirmationDelivery(config, malformedSuccess.fetcher)(), 'pending');
  const invalid = fixture({queue: [{...claim, payload: {...payload, attendees: []}}]});
  assert.equal(await createConfirmationDelivery(config, invalid.fetcher)(), 'failed');
  assert(!invalid.calls.some(call => call.name === 'emails'));
});

test('the retry endpoint requires its scheduler credential and returns counts without household data', async () => {
  const {fetcher, calls} = fixture();
  const endpoint = createConfirmationWorker(config, fetcher);
  const req = (method, key) => new Request(origin, {method, headers: {authorization: 'Bearer ' + key}});
  assert.equal((await endpoint(req('GET', config.invokeSecret))).status, 405);
  assert.equal((await endpoint(req('POST', 'incorrect.'.repeat(4)))).status, 403);
  assert.equal(calls.length, 0);
  const response = await endpoint(req('POST', config.invokeSecret));
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), {counts: {accepted: 1, pending: 0, failed: 0, held: 0, uncertain: 0}});
  assert.deepEqual(calls[0].body, {p_slug: null, p_reference: null});
  assert.equal(calls.at(-1).name, 'outreach_registration_confirmation_claim');
});
