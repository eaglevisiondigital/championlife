import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createFixtureEvidence, emptyRun, fixtureSettlementEvidence } from './sandbox-fixture.mjs';
import { reconcile, renderReport } from './reconcile.mjs';
import { createSandboxDriver } from './sandbox-driver.mjs';
import { runSandbox, verifyEvidence } from './sandbox.mjs';

const evidence = await createFixtureEvidence();
const status = (input, caseId) => verifyEvidence(input).find(row => row.case === caseId).status;

test('fixture observations exercise all eight checks and the genuine run table starts pending', () => {
  assert.deepEqual(verifyEvidence(evidence).map(row => row.status), Array(8).fill('PASS'));
  assert.deepEqual(verifyEvidence(emptyRun).map(row => row.status), Array(8).fill('PENDING'));
});

test('reconciliation renders from the fixture’s four MID settlement exports', () => {
  const settlement = fixtureSettlementEvidence(evidence);
  const [sale] = evidence.cases.grouped.gateway.sales;
  assert.equal(settlement.gateway.events.filter(row => row.event_reference === sale.transaction_reference).length, 1);
  assert.deepEqual(settlement.platform.events.filter(row => row.event_reference === sale.transaction_reference)
    .map(row => row.amount_minor), ['5000', '5000', '5000']);
  const report = reconcile(settlement);
  assert.equal(report.balanced, true);
  assert.deepEqual(report.rows.map(row => row.gateway.principal), [18936n, 0n, 1303n, 2306n]);
  assert.match(renderReport(report), /SYNTHETIC FIXTURE[\s\S]*\*\*Zero\./);
});

test('fixture transaction IDs cannot supply genuine evidence', () => {
  assert.throws(() => verifyEvidence({ ...evidence, evidence_mode: 'nmi_sandbox' }), /fixture transaction reference/);
});

for (const [name, caseId, alter] of [
  ['wrong MID on single sale', 'single', value => { value.cases.single.gateway.sales[0].mid = 'wrong-mid'; }],
  ['extra sale on the three-designation checkout', 'multi', value => {
    value.cases.multi.gateway.sales.push(value.cases.multi.gateway.sales[0]);
  }],
  ['changed cents on one sale', 'multi', value => { value.cases.multi.gateway.sales[1].amount_minor = '1201'; }],
  ['independent currencies do not match', 'multi', value => { value.cases.multi.platform.legs[1].currency = 'CAD'; }],
  ['same checkout reference required for all legs', 'multi', value => {
    value.cases.multi.platform.legs[2].checkout_reference = 'foreign-checkout';
  }],
  ['missing returned vault identity', 'vault', value => { delete value.cases.multi.gateway.sales[1].vault_digest; }],
  ['different returned vault identity', 'vault', value => { value.cases.multi.gateway.sales[1].vault_digest = 'e'.repeat(64); }],
  ['more than one preauthorization', 'vault', value => {
    value.cases.multi.gateway.enrollments.push(value.cases.multi.gateway.enrollments[0]);
  }],
  ['refund changes another designation', 'refund', value => { value.cases.after_refund.platform.legs[0].state = 'refunded'; }],
  ['refund does not reference original sale', 'refund', value => {
    value.cases.after_refund.gateway.refunds[0].transaction_reference = 'unmatched-transaction';
  }],
  ['failed leg silently dropped', 'partial', value => { value.cases.partial.platform.legs.splice(1, 1); }],
  ['three allocations must produce only one sale', 'grouped', value => {
    const [sale] = value.cases.grouped.gateway.sales;
    value.cases.grouped.gateway.sales = ['1', '2', '3'].map(number => ({
      ...sale, amount_minor: '5000', transaction_reference: `synthetic-split-${number}`,
    }));
  }],
  ['wrong grouped sale total', 'grouped', value => { value.cases.grouped.gateway.sales[0].amount_minor = '14999'; }],
  ['grouped platform allocations must share the transaction ID', 'grouped', value => {
    value.cases.grouped.platform.legs[2].transaction_reference = 'wrong-reference';
  }],
  ['platform allocation drift cannot hide behind a correct group total', 'grouped', value => {
    value.cases.grouped.platform.legs[1].amount_minor = '4999';
    value.cases.grouped.platform.legs[2].amount_minor = '5001';
  }],
  ['duplicate group allocations fail', 'grouped', value => {
    value.cases.grouped.platform.legs[2].leg_reference = value.cases.grouped.platform.legs[1].leg_reference;
  }],
  ['the grouped sale must use the single $0 vault enrollment', 'grouped', value => {
    value.cases.grouped.gateway.sales[0].vault_digest = 'e'.repeat(64);
  }],
  ['split checkout must have exactly one receipt', 'receipt', value => {
    value.cases.multi.platform.receipts.push(value.cases.multi.platform.receipts[0]);
  }],
  ['receipt fund name must match the ledger', 'receipt', value => {
    value.cases.grouped.platform.receipts[0].lines[1].fund_name = 'Wrong Fund';
  }],
  ['receipt keeps all allocations even when they share a sale', 'receipt', value => {
    value.cases.grouped.platform.receipts[0].lines.pop();
  }],
  ['receipt amount must match its allocation', 'receipt', value => {
    value.cases.grouped.platform.receipts[0].lines[0].amount_minor = '15000';
  }],
  ['receipt exposes the allocation’s provider transaction ID', 'receipt', value => {
    value.cases.multi.platform.receipts[0].lines[0].transaction_reference = value.cases.multi.gateway.sales[1].transaction_reference;
  }],
  ['receipt must preserve the provider descriptor byte-for-byte', 'receipt', value => {
    value.cases.grouped.platform.receipts[0].lines[0].statement_descriptor += ' ';
  }],
  ['signed delivery mapped to wrong leg', 'webhook', value => { value.webhooks.platform[0].leg_reference = 'wrong-leg'; }],
  ['grouped signed delivery must attach to all allocation legs', 'webhook', value => {
    value.webhooks.platform.find(event => event.leg_references)?.leg_references.pop();
  }],
  ['unsigned delivery', 'webhook', value => { value.webhooks.platform[0].signature_verified = false; }],
  ['one provider event identity reused', 'webhook', value => {
    value.webhooks.gateway[0].event_reference = value.webhooks.gateway[1].event_reference;
  }],
]) {
  test(name, () => {
    const changed = structuredClone(evidence);
    alter(changed);
    assert.equal(status(changed, caseId), 'FAIL');
  });
}

function sandboxEvidenceShape() {
  const shape = JSON.parse(JSON.stringify(evidence).replaceAll('gp_tx_', 'sandbox-sale-')
    .replaceAll('gp_refund_', 'sandbox-refund-').replaceAll('fixture-', 'sandbox-proof-'));
  shape.evidence_mode = 'nmi_sandbox';
  for (const snapshot of [shape.cases.multi, shape.cases.grouped]) {
    for (const sale of snapshot.gateway.sales) sale.descriptor_evidence_source = 'processor_settlement';
  }
  return shape;
}

test('genuine-mode receipt stays pending until both independent sources are supplied', () => {
  const missingReceipt = sandboxEvidenceShape();
  delete missingReceipt.cases.grouped.platform.receipts_complete;
  assert.equal(status(missingReceipt, 'receipt'), 'PENDING');
  const missingDescriptor = sandboxEvidenceShape();
  delete missingDescriptor.cases.multi.gateway.sales[0].statement_descriptor;
  assert.equal(status(missingDescriptor, 'receipt'), 'PENDING');
  assert.equal(status(sandboxEvidenceShape(), 'receipt'), 'PASS');
});

test('genuine-mode grouped checkout stays pending without $0 enrollment evidence', () => {
  const changed = sandboxEvidenceShape();
  delete changed.cases.grouped.gateway.enrollments;
  assert.equal(status(changed, 'grouped'), 'PENDING');
});

test('genuine-mode receipt requires provider evidence independent of the input descriptor', () => {
  for (const [field, value] of [
    ['descriptor_evidence_source', 'synthetic_fixture'],
    ['descriptor_evidence_source', 'platform_configuration'],
    ['descriptor_evidence_reference', 'fixture-descriptor'],
  ]) {
    const changed = sandboxEvidenceShape();
    changed.cases.grouped.gateway.sales[0][field] = value;
    assert.equal(status(changed, 'receipt'), 'FAIL');
  }
});

const candidate = 'a'.repeat(40);
const approval = {
  mode: 'nmi_sandbox', synthetic_cards_only: true, nmi_origin: 'https://sandbox.nmi.com', candidate_sha: candidate,
  run_reference: 'local-gates-test', sandbox_account_reference: 'fixture-sandbox', dedicated_sandbox_reviewed: true,
  routes: evidence.routes, synthetic_decline_scenario_reference: 'fixture-decline',
  nmi_written_confirmation: { reference: 'fixture-confirmation', received_at: '2000-01-01T00:00:00.000Z' },
  dt_go: { reference: 'fixture-go', approved_at: '2000-01-02T00:00:00.000Z', candidate_sha: candidate,
    sandbox_account_reference: 'fixture-sandbox' },
};

test('invalid gate never reaches the driver and a valid gate cannot substitute the rehearsal fake', async () => {
  const driver = { verifyTarget() { assert.fail('driver reached with unapproved gate'); } };
  await assert.rejects(runSandbox({ ...approval, dt_go: undefined }, driver), /HOLD/);
  await assert.rejects(runSandbox({ ...approval, nmi_origin: 'https://secure.nmi.com' }, driver), /dedicated NMI sandbox/);
  await assert.rejects(runSandbox({ ...approval, dedicated_sandbox_reviewed: false }, driver), /dedicated NMI sandbox/);
  await assert.rejects(runSandbox(approval), /BLOCKED/);
});

test('reviewed operator driver verifies the account, hosted test merchant, deploy SHA and all routes first', async () => {
  const target = {
    project: 'https://rypmibgtfdynbxcrdtvc.supabase.co', mode: approval.mode,
    nmi_origin: approval.nmi_origin, candidate_sha: approval.candidate_sha,
    sandbox_account_reference: approval.sandbox_account_reference, routes: approval.routes,
    merchant_reference: 'approved-test-merchant',
    hosted_component: { test_mode: true, merchant_reference: 'approved-test-merchant' },
    synthetic_decline_scenario_reference: approval.synthetic_decline_scenario_reference,
  };
  const input = { caseId: 'single', designations: [], intentReference: `${approval.run_reference}:single` };
  let called = 0;
  const driver = createSandboxDriver({ readTarget: async () => target,
    checkout: async () => { called++; }, refund: async () => {}, collectWebhooks: async () => {} });
  await assert.rejects(driver.checkout(input), /outside the verified run/);
  await driver.verifyTarget(approval);
  await driver.checkout(input);
  await assert.rejects(driver.checkout({ ...input, intentReference: `${approval.run_reference}:multi` }), /outside the verified run/);
  assert.equal(called, 1);
  for (const overrides of [
    { project: 'https://exdocjbmylgxssanymjk.supabase.co' },
    { candidate_sha: 'b'.repeat(40) },
    { hosted_component: { test_mode: false, merchant_reference: 'approved-test-merchant' } },
    { hosted_component: { test_mode: true, merchant_reference: 'different-merchant' } },
    { routes: approval.routes.map(route => ({ ...route, processor_id: 'unreviewed-processor' })) },
  ]) {
    const other = createSandboxDriver({ readTarget: async () => ({ ...target, ...overrides }),
      checkout: async () => { assert.fail('unverified target reached checkout'); },
      refund: async () => {}, collectWebhooks: async () => {} });
    await assert.rejects(other.verifyTarget(approval), /differ from approval/);
    await assert.rejects(other.checkout(input), /outside the verified run/);
  }
});

test('post-gate driver uses a stable run intent and halts after the first mismatched sale', async () => {
  const callOrder = [];
  const driver = {
    async verifyTarget(gate) { callOrder.push(gate.candidate_sha); },
    async checkout({ caseId, designations, intentReference }) {
      callOrder.push(intentReference);
      assert.equal(caseId, 'single');
      assert.deepEqual(designations, [{ designation: 'Online', amount_minor: '731' }]);
      const changed = structuredClone(evidence.cases.single);
      changed.gateway.sales[0].transaction_reference = 'sandbox-sale-reference';
      changed.platform.legs[0].transaction_reference = 'sandbox-sale-reference';
      changed.gateway.sales[0].mid = 'wrong-mid';
      return changed;
    },
  };
  const result = await runSandbox(approval, driver);
  assert.equal(status(result, 'single'), 'FAIL');
  assert.equal(status(result, 'multi'), 'PENDING');
  assert.deepEqual(callOrder, [candidate, 'local-gates-test:single']);
});

test('post-gate driver runs the grouped checkout and holds the Youth refund until receipt evidence is complete', async () => {
  const shape = sandboxEvidenceShape();
  delete shape.cases.grouped.platform.receipts;
  const calls = [];
  const driver = {
    async verifyTarget() {},
    async checkout({ caseId, designations, intentReference }) {
      calls.push(caseId);
      if (caseId === 'grouped') {
        assert.equal(intentReference, 'local-gates-test:grouped');
        assert.deepEqual(designations, Array(3).fill({ designation: 'Online', amount_minor: '5000' }));
      }
      return shape.cases[caseId];
    },
    async refund() { assert.fail('refund reached before receipt verification'); },
    async collectWebhooks() { return shape.webhooks; },
  };
  const result = await runSandbox({ ...approval, routes: shape.routes }, driver);
  assert.deepEqual(calls, ['single', 'multi', 'partial', 'grouped']);
  assert.equal(status(result, 'grouped'), 'PASS');
  assert.equal(status(result, 'receipt'), 'PENDING');
  assert.equal(status(result, 'refund'), 'PENDING');
});
