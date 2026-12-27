import assert from 'node:assert/strict';

// The caller supplies a fresh, unused positive control and an in-memory test signer.
export async function testRefusals({ issuer, valid, sign, ticketCount }) {
  const before = await ticketCount();
  let count = 0;
  async function refuse(label, envelope) {
    const reply = await issuer.issue(envelope);
    assert.equal(reply.status, 403, label);
    assert.equal(reply.headers.has('set-cookie'), false, label);
    assert.deepEqual(await reply.json(), { available: false, retry_automatically: false }, label);
    assert.equal(await ticketCount(), before, label);
    count++;
  }

  const changeFirst = (s) => (s[0] === 'a' ? 'b' : 'a') + s.slice(1);
  const [first, ...rest] = valid.lines;
  const replaceFirst = (fields) => [{ ...first, ...fields }, ...rest];
  const signed = sign(valid);
  // A valid new amount or line order still needs its own approval.
  for (const [label, lines] of [
    ['altered amount', replaceFirst({ amount_minor: first.amount_minor === '101' ? '102' : '101' })],
    ['altered order', valid.lines.toReversed()],
  ]) {
    await refuse(label, { ...signed, payload: JSON.stringify({ ...valid, lines }) });
  }
  await refuse('changed signature', { ...signed, signature: changeFirst(signed.signature) });
  await refuse('missing signature', { payload: signed.payload });

  // Even correctly signed documents must satisfy the private TEST scope.
  for (const [label, change] of [
    ['purpose', { purpose: 'public-checkout' }],
    ['project', { project: 'https://wrong.invalid' }],
    ['merchant', { merchant: '1376550' }],
    ['mode', { mode: 'live' }],
    ['different release', { release: changeFirst(valid.release) }],
    ['unsupported currency', { currency: 'CAD' }],
    ['expired', { fromMs: valid.fromMs - 120000, untilMs: valid.fromMs - 60000 }],
    ['invalid duration', { untilMs: valid.fromMs }],
    ['dispatch too long', { untilMs: valid.fromMs + 60001 }],
    ['missing status window', { statusUntilMs: undefined }],
    ['short status window', { statusUntilMs: valid.untilMs - 1 }],
    ['long status window', { statusUntilMs: valid.fromMs + 48 * 3600000 + 1 }],
    ['reused identity', { approval: valid.checkout }],
    ['identical fingerprints', { publicPin: valid.privatePin }],
    ['extra approval field', { override: true }],
    ['no designation', { lines: [] }],
    ['duplicate designation', { lines: [first, first] }],
    ['unmapped designation', { lines: replaceFirst({ code: '7112' }) }],
    ['route override', { lines: replaceFirst({ processor: '8494089' }) }],
    ['recurring terms on one-time request', { lines: replaceFirst({ frequency: 'monthly' }) }],
  ])
    await refuse(label, sign({ ...valid, ...change }));

  for (const amount_minor of ['0', '99', '-100', '0100', '1.00', '1000000', 100, null]) {
    await refuse('invalid cents', sign({ ...valid, lines: replaceFirst({ amount_minor }) }));
  }
  for (const id of ['142b386e-c88e-4e16-b0b5-cc6da822824a', '960c7207-aea4-4036-990f-de78fcd47573']) {
    for (const field of ['approval', 'checkout', 'evidence', 'handoff']) {
      await refuse('protected ID in ' + field, sign({ ...valid, [field]: id }));
    }
  }
  return count;
}
