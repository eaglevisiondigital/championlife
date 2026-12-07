import assert from 'node:assert/strict';
import test from 'node:test';
import { createFakeGpGivingProcessor } from '../../supabase/functions/_shared/payments/gp-giving-processor.mjs';

const fundMid = 'fixture-mid-general';
const secondMid = 'fixture-mid-outreach';
const fixtureToken = 'gp-test-card:approved';

function enroll(processor, idempotencyKey = 'enrollment-1') {
  return processor.enrollVault({ cardToken: fixtureToken, idempotencyKey });
}

async function chargeInput(processor, overrides = {}) {
  const { vaultReference } = await enroll(processor);
  return { vaultReference, mid: fundMid, amountCents: 2500, idempotencyKey: 'leg-1', ...overrides };
}

test('vault enrollment authorizes zero cents and returns only an opaque reference', async (t) => {
  const network = t.mock.method(globalThis, 'fetch', () => assert.fail('Unexpected processor network call'));
  const processor = createFakeGpGivingProcessor();
  const enrollment = await enroll(processor);
  assert.match(enrollment.vaultReference, /^gp_vault_[a-f0-9]{64}$/);
  assert.deepEqual(enrollment, {
    vaultReference: enrollment.vaultReference,
    state: 'enrolled',
    preauthorizationAmountCents: 0,
  });
  assert.equal(JSON.stringify(enrollment).includes(fixtureToken), false);
  assert.deepEqual(await enroll(processor), enrollment);
  assert.deepEqual(await enroll(createFakeGpGivingProcessor()), enrollment);
  assert.equal(network.mock.callCount(), 0);
});

test('vault enrollment rejects unrecognized tokens and raw card fields', async () => {
  const processor = createFakeGpGivingProcessor();
  await assert.rejects(processor.enrollVault({ cardToken: 'unrecognized', idempotencyKey: 'key-1' }), { code: 'invalid_input' });
  await assert.rejects(processor.enrollVault({ cardToken: fixtureToken, idempotencyKey: 'key-1', cardNumber: 'unexpected' }), { code: 'invalid_input' });
});

test('vault enrollment distinguishes declines from retryable processor errors', async () => {
  const processor = createFakeGpGivingProcessor();
  const declined = { cardToken: 'gp-test-card:declined', idempotencyKey: 'decline-1' };
  assert.deepEqual(await processor.enrollVault(declined), {
    vaultReference: null,
    state: 'failed',
    preauthorizationAmountCents: 0,
    failureCode: 'card_declined',
  });
  assert.deepEqual(await processor.enrollVault(declined), await processor.enrollVault(declined));
  await assert.rejects(processor.enrollVault({ cardToken: 'gp-test-card:retryable', idempotencyKey: 'retry-1' }), { code: 'processor_unavailable' });
  assert.equal((await enroll(processor, 'retry-1')).state, 'enrolled');
});

test('one vault reference submits separate charges to each designated merchant route', async () => {
  const processor = createFakeGpGivingProcessor();
  const input = await chargeInput(processor);
  const first = await processor.charge(input);
  const second = await processor.charge({ ...input, mid: secondMid, amountCents: 1000, idempotencyKey: 'leg-2' });
  assert.equal(first.state, 'submitted');
  assert.equal(second.state, 'submitted');
  assert.notEqual(first.transactionReference, second.transactionReference);
  await assert.rejects(processor.status({ transactionReference: first.transactionReference, mid: secondMid }), { code: 'routing_error' });
  assert.deepEqual(await processor.status({ transactionReference: second.transactionReference, mid: secondMid }), second);
});

test('charge retries return the same reference concurrently and across adapter instances', async () => {
  const processor = createFakeGpGivingProcessor();
  const input = await chargeInput(processor);
  const [first, second] = await Promise.all([processor.charge(input), processor.charge(input)]);
  const nextInstance = createFakeGpGivingProcessor();
  assert.deepEqual(first, second);
  assert.deepEqual(await nextInstance.charge(input), first);
  await assert.rejects(processor.charge({ ...input, amountCents: 100 }), { code: 'idempotency_conflict' });
});

test('charge rejects malformed vault references, merchant routes, and non-integer amounts', async () => {
  const processor = createFakeGpGivingProcessor();
  const input = await chargeInput(processor);
  for (const override of [
    { vaultReference: 'not-a-vault' },
    { mid: '' },
    { amountCents: 0 },
    { amountCents: -100 },
    { amountCents: 13.14 },
    { amountCents: '1000' },
    { amountCents: 1000000000001 },
  ]) {
    await assert.rejects(processor.charge({ ...input, ...override }), { code: 'invalid_input' });
  }
});

test('charge distinguishes a declined leg from a processor transport error', async () => {
  const declined = createFakeGpGivingProcessor({ chargeScenario: 'declined' });
  const input = await chargeInput(declined);
  assert.deepEqual(await declined.charge(input), { transactionReference: null, state: 'failed', failureCode: 'card_declined' });
  const retryable = createFakeGpGivingProcessor({ chargeScenario: 'retryable' });
  await assert.rejects(retryable.charge(input), { code: 'processor_unavailable' });
});

test('settlement and refund are scoped to the original sale and its remaining amount', async () => {
  const processor = createFakeGpGivingProcessor();
  const input = await chargeInput(processor);
  const { transactionReference, statementDescriptor } = await processor.charge(input);
  const other = await processor.charge({ ...input, mid: secondMid, idempotencyKey: 'leg-2' });
  const lookup = { transactionReference, mid: fundMid };
  const refund = { ...lookup, amountCents: input.amountCents, idempotencyKey: 'refund-1' };
  await assert.rejects(processor.refund(refund), { code: 'invalid_state' });
  await processor.settle(transactionReference, fundMid);
  assert.deepEqual(await processor.status(lookup), { transactionReference, state: 'settled', statementDescriptor });
  await assert.rejects(processor.refund({ ...refund, mid: secondMid }), { code: 'routing_error' });
  await assert.rejects(processor.refund({ ...refund, amountCents: input.amountCents + 1 }), { code: 'invalid_state' });
  const result = await processor.refund(refund);
  assert.match(result.refundReference, /^gp_refund_[a-f0-9]{64}$/);
  assert.deepEqual(result, { transactionReference, refundReference: result.refundReference, state: 'refunded' });
  assert.deepEqual(await processor.refund(refund), result);
  assert.deepEqual(await processor.status(lookup), { transactionReference, state: 'refunded', statementDescriptor });
  assert.deepEqual(await processor.status({ transactionReference: other.transactionReference, mid: secondMid }), other);
});

test('settlement can replay a charge recorded by the rehearsal ledger in another isolate', async () => {
  const initial = createFakeGpGivingProcessor();
  const input = await chargeInput(initial);
  const { transactionReference, statementDescriptor } = await initial.charge(input);
  const processor = createFakeGpGivingProcessor();
  await assert.rejects(processor.settle(transactionReference, fundMid), { code: 'invalid_state' });
  await assert.rejects(processor.settle(transactionReference, secondMid, { amountCents: input.amountCents }), { code: 'routing_error' });
  await processor.settle(transactionReference, fundMid, { amountCents: input.amountCents });
  await processor.settle(transactionReference, fundMid, { amountCents: input.amountCents });
  await assert.rejects(processor.settle(transactionReference, fundMid, { amountCents: 100 }), { code: 'invalid_state' });
  assert.deepEqual(await processor.status({ transactionReference, mid: fundMid }), { transactionReference, state: 'settled', statementDescriptor });
});

test('void is idempotent, route-scoped, and requires pending settlement', async () => {
  const processor = createFakeGpGivingProcessor();
  const input = await chargeInput(processor);
  const { transactionReference, statementDescriptor } = await processor.charge(input);
  const lookup = { transactionReference, mid: fundMid };
  const voidInput = { ...lookup, idempotencyKey: 'void-1' };
  await assert.rejects(processor.void({ ...voidInput, mid: secondMid }), { code: 'routing_error' });
  const result = await processor.void(voidInput);
  assert.match(result.voidReference, /^gp_void_[a-f0-9]{64}$/);
  assert.deepEqual(result, { transactionReference, voidReference: result.voidReference, state: 'voided' });
  assert.deepEqual(await processor.void(voidInput), result);
  assert.deepEqual(await processor.status(lookup), { transactionReference, state: 'voided', statementDescriptor });
  await assert.rejects(processor.settle(transactionReference, fundMid), { code: 'invalid_state' });
  const settled = await processor.charge({ ...input, idempotencyKey: 'leg-2' });
  await processor.settle(settled.transactionReference, fundMid);
  await assert.rejects(processor.void({ ...voidInput, idempotencyKey: 'void-2', transactionReference: settled.transactionReference }), { code: 'invalid_state' });
});
