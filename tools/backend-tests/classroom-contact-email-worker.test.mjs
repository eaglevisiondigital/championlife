import assert from 'node:assert/strict';
import { createClassroomContactEmailWorker } from '../../supabase/functions/classroom-contact-email-worker/worker.mjs';

const testSecret = char => 'gpk_' + Array(4).fill(char.repeat(32)).join('.');
const config = {
  enabled: true,
  databaseOrigin: 'https://abcdefghijklmnopqrst.supabase.co',
  serviceKey: 'synthetic-service-key',
  invokeSecret: testSecret('a'),
  resendKey: 'synthetic-provider-key',
  sender: 'Synthetic Kids Contact <no-reply@fixture.sandbox>',
};
const id = '00000000-0000-4000-8000-000000000001';
const organization = '00000000-0000-4000-8000-000000000002';
const providerId = '00000000-0000-4000-8000-000000000003';
const leaseId = '00000000-0000-4000-8000-000000000004';
const retryLeaseId = '00000000-0000-4000-8000-000000000005';
const email = 'parent@fixture.sandbox';
const request = (secret = config.invokeSecret) => new Request('https://worker.example.test', {
  method: 'POST', headers: { Authorization: `Bearer ${secret}` },
  body: JSON.stringify({ email: 'injected@example.test', text: 'untrusted' }),
});
const blocked = () => assert.fail('A held or unauthorized call reached an external adapter');
assert.equal((await createClassroomContactEmailWorker({ ...config, enabled: false }, blocked)(request())).status, 503);
assert.equal((await createClassroomContactEmailWorker(config, blocked)(request(testSecret('b')))).status, 403);
assert.equal((await createClassroomContactEmailWorker(config, blocked)(request(config.invokeSecret.slice(0, -1)))).status, 403);
assert.equal((await createClassroomContactEmailWorker({ ...config, invokeSecret: 'a'.repeat(64) }, blocked)(request())).status, 503);

const claims = [
  { state: 'unavailable' },
  { state: 'leased', id, lease: leaseId, organization_id: organization, email },
  { state: 'leased', id, lease: retryLeaseId, organization_id: organization, email },
  { state: 'leased', id, lease: leaseId, organization_id: organization, email: 'parent@example.test' },
  { state: 'empty' },
];
const providerKeys = [];
const records = [];
const worker = createClassroomContactEmailWorker(config, async (url, options) => {
  const data = JSON.parse(options.body);
  if (url === 'https://api.resend.com/emails') {
    assert.deepEqual(data.to, [email]);
    assert.doesNotMatch(data.text, /injected|untrusted|00000000/);
    assert.equal(options.headers.Authorization, `Bearer ${config.resendKey}`);
    providerKeys.push(options.headers['Idempotency-Key']);
    if (providerKeys.length === 1) throw new Error('Synthetic lost response');
    return Response.json({ id: providerId });
  }
  assert.equal(options.headers.apikey, config.serviceKey);
  assert.equal(options.headers.Authorization, `Bearer ${config.serviceKey}`);
  if (url === `${config.databaseOrigin}/rest/v1/rpc/classroom_claim_contact_email`) return Response.json(claims.shift());
  assert.equal(url, `${config.databaseOrigin}/rest/v1/rpc/classroom_record_contact_email`);
  records.push(data);
  return Response.json(true);
});

assert.deepEqual(await (await worker(request())).json(), { state: 'processed', counts: { unavailable: 1, retry: 1 } });
assert.deepEqual(await (await worker(request())).json(), { state: 'processed', counts: { accepted: 1, failed: 1 } });
assert.deepEqual(records, [
  { p_id: id, p_lease: leaseId, p_status: 'retry', p_provider_id: null },
  { p_id: id, p_lease: retryLeaseId, p_status: 'accepted', p_provider_id: providerId },
  { p_id: id, p_lease: leaseId, p_status: 'failed', p_provider_id: null },
]);
assert.deepEqual(providerKeys, [`classroom-contact/${id}`, `classroom-contact/${id}`]);
console.log('PASS contact email default-off and authorization, database-selected address, reserved address refusal, and stable retry idempotency');
