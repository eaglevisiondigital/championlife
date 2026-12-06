import { createHmac } from 'node:crypto';
import { createFakeGpGivingProcessor } from '../../supabase/functions/_shared/payments/gp-giving-processor.mjs';
import { designations } from './sandbox.mjs';

const routes = designations.map((designation, index) => ({
  designation, mid: `fixture-mid-${index + 1}`, processor_id: `fixture-processor-${index + 1}`,
}));
const amounts = {
  single: ['731'],
  multi: ['1101', '1202', '1303'],
  partial: ['2104', '75', '2306'],
};
const gatewayEvidenceFixture = {
  single: [0],
  multi: [0, 1, 2],
  partial: [0, 2, 3],
};

export const emptyRun = {
  evidence_mode: 'synthetic_fixture', run_reference: 'readiness-plan', routes, cases: {},
};

export async function createFixtureEvidence() {
  const approval = createFakeGpGivingProcessor();
  const decline = createFakeGpGivingProcessor({ chargeScenario: 'declined' });
  const cases = {};
  for (const [testCase, routeIndexes] of Object.entries(gatewayEvidenceFixture)) {
    const checkoutReference = `fixture-${testCase}`;
    const vault = await approval.enrollVault({ cardToken: 'gp-test-card:approved', idempotencyKey: `enroll-${checkoutReference}` });
    // The production-shaped fixture simulates an NMI response echo. The GP fake does not supply one.
    const vaultDigest = createHmac('sha256', 'disposable-fixture-digest-key').update(vault.vaultReference).digest('hex');
    const sales = [];
    const legs = [];
    for (const [index, routeIndex] of routeIndexes.entries()) {
      const { designation, mid, processor_id } = routes[routeIndex];
      const amount_minor = amounts[testCase][index];
      const declined = testCase === 'partial' && routeIndex === 2;
      const processor = declined ? decline : approval;
      const charge = await processor.charge({
        vaultReference: vault.vaultReference, mid, amountCents: Number(amount_minor),
        idempotencyKey: `${checkoutReference}-${index + 1}`,
      });
      const transaction_reference = charge.transactionReference;
      if (transaction_reference) await processor.settle(transaction_reference, mid);
      const status = transaction_reference ? (await processor.status({ transactionReference: transaction_reference, mid })).state : 'declined';
      sales.push({ designation, mid, processor_id, amount_minor, transaction_reference, status, currency: 'USD',
        ...(declined ? { decline_class: charge.failureCode } : { vault_digest: vaultDigest }) });
      legs.push({ designation, mid, amount_minor, transaction_reference, checkout_reference: checkoutReference, currency: 'USD',
        leg_reference: `${checkoutReference}-leg-${index + 1}`, state: declined ? 'failed' : 'settled',
        ...(declined ? { failure_class: 'card_declined' } : {}) });
    }
    cases[testCase] = {
      checkout_reference: checkoutReference,
      gateway: { complete: true, sales,
        enrollments: [{ status: vault.state, preauthorization_minor: String(vault.preauthorizationAmountCents), vault_digest: vaultDigest }] },
      platform: { complete: true, legs },
    };
  }
  const after = cases.after_refund = structuredClone(cases.multi);
  const youthSale = after.gateway.sales.find(entry => entry.designation === 'Youth');
  const youthLeg = after.platform.legs.find(entry => entry.designation === 'Youth');
  const reversal = await approval.refund({
    transactionReference: youthSale.transaction_reference, mid: youthSale.mid, amountCents: 1202, idempotencyKey: 'fixture-refund-youth',
  });
  youthSale.status = (await approval.status({ transactionReference: youthSale.transaction_reference, mid: youthSale.mid })).state;
  youthLeg.state = 'refunded';
  after.gateway.refunds = [{ refund_reference: reversal.refundReference, transaction_reference: reversal.transactionReference,
    mid: youthSale.mid, processor_id: youthSale.processor_id, amount_minor: '1202', status: reversal.state, currency: 'USD' }];
  after.platform.refunds = [{ refund_reference: reversal.refundReference, transaction_reference: reversal.transactionReference,
    leg_reference: youthLeg.leg_reference, amount_minor: '1202', state: 'refunded', currency: 'USD' }];

  const webhookFixtures = [cases.single, cases.multi, cases.partial].flatMap(snapshot => snapshot.platform.legs
    .filter(leg => leg.transaction_reference).map(leg => ({
      leg_reference: leg.leg_reference, reference: leg.transaction_reference, kind: 'sale',
    })));
  webhookFixtures.push({ leg_reference: youthLeg.leg_reference, reference: reversal.refundReference, kind: 'refund' });
  const webhooks = { complete: true, gateway: [], platform: [] };
  for (const [index, { leg_reference, reference, kind }] of webhookFixtures.entries()) {
    const event_reference = `fixture-event-${index + 1}`;
    webhooks.gateway.push({ event_reference, reference, kind, delivered: true });
    webhooks.platform.push({ event_reference, reference, kind, leg_reference, signature_verified: true });
  }

  return { evidence_mode: 'synthetic_fixture', run_reference: 'gp-readiness-fixture-v1', routes, cases, webhooks };
}

export function fixtureSettlementEvidence(evidence) {
  const currency = 'USD';
  const window = { start_at: '2026-12-06T15:00:00Z', end_at: '2026-12-06T18:00:00Z' };
  const routesWithDesignationIds = evidence.routes.map((route, index) => ({
    ...route, designation_id: `fixture-designation-${index + 1}`,
  }));
  const gateway = { window, complete: true, covered_processor_ids: evidence.routes.map(route => route.processor_id), events: [] };
  const platform = { window, complete: true, covered_mids: evidence.routes.map(route => route.mid), events: [] };
  const { single, multi, partial, after_refund } = evidence.cases;
  for (const snapshot of [single, multi, partial]) {
    for (const sale of snapshot.gateway.sales.filter(item => item.status === 'settled')) {
      gateway.events.push({ event_reference: sale.transaction_reference, transaction_reference: sale.transaction_reference,
        processor_id: sale.processor_id, kind: 'sale', settled_at: '2026-12-06T16:00:00Z', currency, amount_minor: sale.amount_minor });
    }
    for (const leg of snapshot.platform.legs.filter(item => item.state === 'settled')) {
      const route = routesWithDesignationIds.find(item => item.designation === leg.designation);
      platform.events.push({ event_reference: leg.transaction_reference, transaction_reference: leg.transaction_reference,
        mid: leg.mid, designation_id: route.designation_id, record_reference: leg.leg_reference, kind: 'sale',
        settled_at: '2026-12-06T16:01:00Z', currency, amount_minor: leg.amount_minor });
    }
  }
  for (const refund of after_refund.gateway.refunds) {
    gateway.events.push({ event_reference: refund.refund_reference, transaction_reference: refund.transaction_reference,
      processor_id: refund.processor_id, kind: 'refund', settled_at: '2026-12-06T17:00:00Z', currency, amount_minor: refund.amount_minor });
  }
  for (const refund of after_refund.platform.refunds) {
    const leg = after_refund.platform.legs.find(item => item.leg_reference === refund.leg_reference);
    const route = routesWithDesignationIds.find(item => item.designation === leg.designation);
    platform.events.push({ event_reference: refund.refund_reference, transaction_reference: refund.transaction_reference,
      mid: leg.mid, designation_id: route.designation_id, record_reference: refund.leg_reference, kind: 'refund',
      settled_at: '2026-12-06T17:01:00Z', currency, amount_minor: refund.amount_minor });
  }
  return { evidence_mode: 'synthetic_fixture', run_reference: evidence.run_reference, currency,
    routes: routesWithDesignationIds, gateway, platform };
}
