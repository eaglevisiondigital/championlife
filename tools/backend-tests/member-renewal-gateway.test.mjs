import assert from 'node:assert/strict';
import { createMemberRenewalHandler } from '../../supabase/functions/member-renewal/gateway.mjs';

const config = {
  url: 'https://abcdefghijklmnopqrst.supabase.co', siteOrigin: 'https://member-preview.example',
  secret: 'synthetic test confirmation key only', workerSecret: 'synthetic test worker invocation key only',
  serviceKey: 'test-server-key', publicKey: 'test-browser-key', resendKey: 'test-provider-key',
  emailFrom: 'Champion Life <sender@example.test>'
};
const requestId = '40000000-0000-4000-8000-000000000001';
const claimId = '40000000-0000-4000-8000-000000000002';
const leaseId = '40000000-0000-4000-8000-000000000003';
const recipient = 'household@example.test';
const browserJwt = 'Bearer test-user-xxxxxxxxxxxxxxxxxxxxxxxx';
const claim = { id: claimId, lease: leaseId, email: recipient, kind: 'minor-invite', path: '/family-hub.html?invite=minor' };
const calls = [];
const deferred = [];
let lookupMatch = true;
let approvalAccess = true;
let providerStatus = 200;
let invitation = claim;
const json = (payload, status = 200) => Response.json(payload, { status });
const handler = createMemberRenewalHandler(config, {
  defer(work) { deferred.push(work); },
  async fetcher(url, { body, headers }) {
    const path = new URL(url).pathname.split('/').at(-1);
    const input = JSON.parse(body);
    calls.push({ path, input, headers });
    if (path === 'member_renewal') {
      if (input.p_action === 'confirm') return json({ accepted: true });
      const lookup = input.p_action === 'find';
      if (lookup && !lookupMatch) return json({ accepted: true });
      return json({ accepted: true, delivery: { email: recipient, token: input.p_payload.delivery_token, kind: lookup ? 'lookup' : 'confirm' } });
    }
    if (path === 'emails') return json({ id: claimId }, providerStatus);
    if (path === 'member_renewal_can_deliver') return json(approvalAccess);
    if (path === 'member_renewal_claim_mail') {
      const result = invitation;
      invitation = null;
      return new Response(JSON.stringify(result));
    }
    if (path === 'member_renewal_finish_mail') return json(true);
    if (path === 'member_renewal_mail_pending') return json(providerStatus !== 200);
    throw new Error('Unexpected gateway fetch');
  }
});

function invoke(action, payload = {}, overrides = {}) {
  const headers = { origin: config.siteOrigin, 'content-type': 'application/json', 'cf-connecting-ip': '192.0.2.17', ...overrides };
  for (const name of Object.keys(headers)) if (headers[name] === null) delete headers[name];
  return handler(new Request(config.url, { method: 'POST', headers, body: JSON.stringify({ action, payload }) }));
}

const payload = { request_id: requestId, identifier: recipient, delivery_token: 'client-controlled token' };
let response = await invoke('find', payload, { origin: 'https://untrusted.example' });
assert.equal(response.status, 403);
assert.equal(calls.length, 0);
response = await invoke('find', payload, { 'cf-connecting-ip': null, 'x-forwarded-for': '192.0.2.18' });
assert.equal(response.status, 503);
assert.equal(calls.length, 0);

response = await invoke('find', payload);
assert.deepEqual(await response.json(), { accepted: true });
assert.equal(response.headers.get('cache-control'), 'no-store');
await Promise.all(deferred);
const lookupToken = calls[0].input.p_payload.delivery_token;
assert.match(lookupToken, /^[a-f0-9]{64}$/);
assert.match(calls[0].input.p_network, /^[a-f0-9]{64}$/);
assert.match(calls[1].input.text, new RegExp(`/member-intake.html#lookup=${lookupToken}$`, 'm'));
assert.deepEqual(calls[1].input.to, [recipient]);
lookupMatch = false;
response = await invoke('find', payload);
assert.deepEqual(await response.json(), { accepted: true });
assert.equal(calls.filter(call => call.path === 'emails').length, 1);
response = await invoke('find', { ...payload, identifier: 'someone-else@example.test' });
assert.deepEqual(await response.json(), { accepted: true });
assert.notEqual(calls.at(-1).input.p_payload.delivery_token, lookupToken, 'Reusing the request ID for a different lookup yields a different secret');

providerStatus = 503;
response = await invoke('submit', payload);
assert.equal(response.status, 503);
providerStatus = 200;
response = await invoke('submit', payload);
assert.deepEqual(await response.json(), { accepted: true });
const confirmationCalls = calls.filter(call => call.path === 'emails' && call.input.subject.includes('Confirm'));
assert.equal(confirmationCalls.length, 2);
assert.deepEqual(confirmationCalls[0], confirmationCalls[1], 'Submission retries use the same link and email idempotency key');
assert(!confirmationCalls[0].input.text.includes(lookupToken));
response = await invoke('confirm', { token: lookupToken });
assert.deepEqual(await response.json(), { accepted: true });

const authorization = { authorization: browserJwt };
response = await invoke('deliver_invites', {}, authorization);
assert.equal(response.status, 403);
approvalAccess = false;
response = await invoke('deliver_invites', { submission_id: requestId }, authorization);
assert.equal(response.status, 403);
assert(!calls.some(call => call.path === 'member_renewal_claim_mail'));
approvalAccess = true;
response = await invoke('deliver_invites', { submission_id: requestId }, authorization);
assert.deepEqual(await response.json(), { sent: 1, pending: false });
assert.equal(calls.find(call => call.path === 'member_renewal_can_deliver').headers.Authorization, browserJwt);
assert.deepEqual(calls.find(call => call.path === 'member_renewal_claim_mail').input, { p_id: null, p_submission: requestId });
assert.deepEqual(calls.find(call => call.path === 'member_renewal_finish_mail').input, { p_id: claimId, p_lease: leaseId, p_sent: true });
const invite = calls.find(call => call.path === 'emails' && call.input.subject.includes('invitation'));
assert.match(invite.input.text, /Your parents can see every message/);
assert(invite.input.text.endsWith(config.siteOrigin + claim.path));

response = await invoke('deliver_invites', {}, { origin: null, 'x-member-renewal-worker': 'wrong' });
assert.equal(response.status, 403);
providerStatus = 503;
invitation = claim;
response = await invoke('deliver_invites', {}, { origin: null, 'x-member-renewal-worker': config.workerSecret });
assert.deepEqual(await response.json(), { sent: 0, pending: true });
assert.deepEqual(calls.findLast(call => call.path === 'member_renewal_finish_mail').input, { p_id: claimId, p_lease: leaseId, p_sent: false });
console.log('Member renewal gateway checks passed');
