import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  createInviteSetupConfirmationWorker,
  inviteSetupConfirmationV1
} from '../../supabase/functions/invite-setup-confirmations/worker.mjs';

const CLAIM_RPC = 'global_propel_invite_confirmation_claim';
const FINISH_RPC = 'global_propel_invite_confirmation_finish';
const PREVIEW_ORIGIN = 'https://deploy-preview-314--example.netlify.app';
const PROVIDER_ID = '0a1637e6-d322-4707-a3c0-678fe16ca4a8';
const config = {
  supabaseUrl: 'https://abcdefghijklmnopqrst.supabase.co',
  serviceKey: 'synthetic-service-role-key',
  loginOrigin: PREVIEW_ORIGIN,
  invokeSecret: 'synthetic-invocation-secret-not-for-production',
  resendKey: 'synthetic-resend-key'
};
const claim = {
  id: '3c9167f2-f61c-48f0-add4-be86f1c57f35',
  lease: '34539ca4-29f5-4c4d-92ba-de02890c57c1',
  email: 'invited-coordinator@example.test',
  first_name: 'Casey & Co',
  login_origin: PREVIEW_ORIGIN,
  brand: 'sowgo',
  campaigns: [{ name: 'Preview <Outreach>', capabilities: [
    'view', 'registration.view', 'registration.manage', 'registration.export', 'checkin.manage'
  ] }],
  organizations: []
};

function request(body = '{}', headers = {}) {
  return new Request('https://worker.example.test', {
    method: 'POST', headers: { Authorization: `Bearer ${config.invokeSecret}`, 'Content-Type': 'application/json', ...headers }, body
  });
}

function setup({ claims = [claim, null], provider, recorded = true, workerConfig = config } = {}) {
  const calls = [];
  const worker = createInviteSetupConfirmationWorker(workerConfig, async (url, options) => {
    const path = new URL(url).pathname;
    const action = path.split('/').at(-1);
    calls.push({ action, url, options, args: JSON.parse(options.body) });
    if (action === CLAIM_RPC) return Response.json(claims.shift() ?? null);
    if (action === FINISH_RPC) return Response.json(recorded);
    assert.equal(url, 'https://api.resend.com/emails');
    return provider ? provider() : Response.json({ id: PROVIDER_ID });
  });
  return { worker, calls };
}

test('the template names actual campaign access and links preview staff sign-in', () => {
  const message = inviteSetupConfirmationV1(claim);
  const url = `${PREVIEW_ORIGIN}/account/champion-life/sign-in?brand=sowgo&next=%2Fstaff-outreach-registration.html`;
  assert.equal(message.subject, 'Your SowGo Outreach account is ready');
  assert.deepEqual(message.to, [claim.email]);
  assert.match(message.from, /SowGo Outreach/);
  assert.ok(message.html.includes('src="https://championlifefwb.com/assets/images/sowgo-logo.png"'));
  assert.ok(!message.html.includes('logo-gold.png'));
  assert.ok(message.text.includes('Hi Casey & Co,'));
  assert.ok(message.text.includes('Preview <Outreach>'));
  for (const capability of ['view registrations', 'manage registrations', 'export registrations', 'check in attendees']) {
    assert.ok(message.text.includes(capability));
  }
  assert.ok(message.text.includes(url));
  assert.ok(message.html.includes('Hi Casey &amp; Co,'));
  assert.ok(message.html.includes('Preview &lt;Outreach&gt;'));
  assert.ok(message.html.includes(`href="${url.replace('&', '&amp;')}"`));
  assert.equal(message.html.includes('Preview <Outreach>'), false);
  assert.equal(message.text.includes('Minden'), false);
});

test('the template keeps granted actions and department names scoped and uses the configured production login', () => {
  const message = inviteSetupConfirmationV1({
    ...claim, first_name: null, login_origin: 'https://championlifefwb.com', brand: 'champion-life', campaigns: [],
    organizations: [{ name: 'Champion Life', permissions: [{ key: 'people.read', departments: ['Guest Services'] }] }]
  });
  assert.match(message.text, /Hi there,/);
  assert.match(message.text, /Champion Life — read people \(Guest Services\)/);
  assert.match(message.text, /https:\/\/championlifefwb\.com\/account\/champion-life\/sign-in/);
  assert.ok(message.html.includes('src="https://championlifefwb.com/assets/images/logo-gold.png"'));
  assert.ok(!message.html.includes('sowgo-logo.png'));
  assert.equal(message.subject, 'Your Champion Life Church account is ready');
  assert.equal(message.text.includes('manage registrations'), false);
  assert.throws(() => inviteSetupConfirmationV1({ ...claim, login_origin: `${PREVIEW_ORIGIN}/path` }));
  assert.throws(() => inviteSetupConfirmationV1({ ...claim, login_origin: 'https://staff.example.test@untrusted.example.test' }));
  assert.throws(() => inviteSetupConfirmationV1({ ...claim, brand: 'malformed.test' }));
});

test('only a secret-authenticated empty JSON request can reach the delivery queue', async () => {
  const { worker, calls } = setup();
  assert.equal((await worker(new Request('https://worker.example.test'))).status, 405);
  assert.equal((await worker(request('{}', { Authorization: `Bearer ${'x'.repeat(config.invokeSecret.length)}` }))).status, 403);
  assert.equal((await worker(request('{}', { 'Content-Type': 'text/plain' }))).status, 415);
  for (const body of ['', '[]', 'null', '{"user_id":"synthetic"}', ' '.repeat(1025) + '{}']) {
    assert.equal((await worker(request(body))).status, 400);
  }
  assert.equal((await setup({ workerConfig: { ...config, loginOrigin: 'http://preview.example.test' } }).worker(request())).status, 503);
  assert.equal(calls.length, 0);
  assert.equal((await worker(request('{\n  }'))).status, 200);
});

test('the worker sends with a stable key, records the provider ID, and exposes counts only', async () => {
  const { worker, calls } = setup();
  const response = await worker(request());
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('cache-control'), 'no-store');
  assert.deepEqual(await response.json(), { state: 'processed', counts: { sent: 1, retry: 0, held: 0, failed: 0 } });
  assert.deepEqual(calls.map(call => call.action), [CLAIM_RPC, 'emails', FINISH_RPC, CLAIM_RPC]);
  const [read, email, finish] = calls;
  assert.deepEqual(read.args, { p_login_origin: config.loginOrigin });
  assert.equal(read.options.headers.Authorization, `Bearer ${config.serviceKey}`);
  assert.equal(email.options.headers.Authorization, `Bearer ${config.resendKey}`);
  assert.equal(email.options.headers['Idempotency-Key'], `global-propel-invite-setup-v1/${claim.id}`);
  assert.deepEqual(email.args, inviteSetupConfirmationV1(claim));
  assert.deepEqual(finish.args, { p_id: claim.id, p_lease: claim.lease, p_state: 'sent', p_provider_id: PROVIDER_ID });
});

test('a retry preserves the frozen message and its provider key after a lost response', async () => {
  const lost = setup({ provider: () => { throw new Error('Connection lost'); } });
  assert.equal((await lost.worker(request())).status, 200);
  assert.equal(lost.calls.find(call => call.action === FINISH_RPC).args.p_state, 'retry');

  const replay = setup({ claims: [{ ...claim, lease: '0b28cf08-26e4-416c-a32e-f6265ed775a3' }, null],
    workerConfig: { ...config, loginOrigin: 'https://new-preview.example.test' } });
  assert.equal((await replay.worker(request())).status, 200);
  const first = lost.calls.find(call => call.action === 'emails');
  const repeated = replay.calls.find(call => call.action === 'emails');
  assert.equal(repeated.options.headers['Idempotency-Key'], first.options.headers['Idempotency-Key']);
  assert.equal(repeated.options.body, first.options.body);
});

test('provider conflicts are held and a lost database receipt stays unconfirmed', async () => {
  const conflict = setup({ provider: () => Response.json({ name: 'invalid_idempotent_request' }, { status: 409 }) });
  await conflict.worker(request());
  assert.equal(conflict.calls.find(call => call.action === FINISH_RPC).args.p_state, 'held');
  const inProgress = setup({ provider: () => Response.json({ name: 'concurrent_idempotent_requests' }, { status: 409 }) });
  await inProgress.worker(request());
  assert.equal(inProgress.calls.find(call => call.action === FINISH_RPC).args.p_state, 'retry');
  const receipt = setup({ recorded: false });
  const response = await receipt.worker(request());
  assert.equal(response.status, 503);
  assert.equal((await response.json()).state, 'unconfirmed');
  assert.equal(receipt.calls.filter(call => call.action === 'emails').length, 1);
});

test('an invalid claim snapshot goes on hold without a provider request', async () => {
  const { worker, calls } = setup({ claims: [{ ...claim, email: 'bad@example.test, someone@example.test' }, null] });
  const response = await worker(request());
  assert.equal(response.status, 200);
  assert.equal(calls.some(call => call.action === 'emails'), false);
  assert.equal(calls.find(call => call.action === FINISH_RPC).args.p_state, 'held');
});
