import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createFixtureEvidence, emptyRun, fixtureSettlementEvidence } from './sandbox-fixture.mjs';
import { reconcile, renderReport } from './reconcile.mjs';
import { runSandbox, verifyEvidence } from './sandbox.mjs';

const evidence = await createFixtureEvidence();
const status = (input, caseId) => verifyEvidence(input).find(row => row.case === caseId).status;

test('fixture observations exercise all six checks and the genuine run table starts pending', () => {
  assert.deepEqual(verifyEvidence(evidence).map(row => row.status), Array(6).fill('PASS'));
  assert.deepEqual(verifyEvidence(emptyRun).map(row => row.status), Array(6).fill('PENDING'));
});

test('reconciliation renders from the fixture’s four MID settlement exports', () => {
  const report = reconcile(fixtureSettlementEvidence(evidence));
  assert.equal(report.balanced, true);
  assert.deepEqual(report.rows.map(row => row.gateway.principal), [3936n, 0n, 1303n, 2306n]);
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
  ['signed delivery mapped to wrong leg', 'webhook', value => { value.webhooks.platform[0].leg_reference = 'wrong-leg'; }],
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
