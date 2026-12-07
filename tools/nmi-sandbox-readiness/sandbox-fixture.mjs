import { createHmac } from 'node:crypto';
import { createFakeGpGivingProcessor } from '../../supabase/functions/_shared/payments/gp-giving-processor.mjs';
import { designations, plan } from './sandbox.mjs';

const routes = designations.map((designation, index) => ({
  designation, mid: `fixture-mid-${index + 1}`, processor_id: `fixture-processor-${index + 1}`,
}));
const onlineFunds = [
  { fund_id: 'fixture-designation-1', fund_name: 'Main Church' },
  { fund_id: 'fixture-designation-online-2', fund_name: 'Main Benevolence' },
  { fund_id: 'fixture-designation-online-3', fund_name: 'Main Ministry' },
];

function normalFund(route) {
  return { fund_id: `fixture-designation-${routes.indexOf(route) + 1}`, fund_name: route.designation === 'Online'
    ? onlineFunds[0].fund_name : route.designation };
}

export const emptyRun = {
  evidence_mode: 'synthetic_fixture', run_reference: 'readiness-plan', routes, cases: {},
};

export async function createFixtureEvidence() {
  const approval = createFakeGpGivingProcessor();
  const decline = createFakeGpGivingProcessor({ chargeScenario: 'declined' });
  const cases = {};
  for (const [testCase, allocations] of Object.entries(plan)) {
    const checkoutReference = `fixture-${testCase}`;
    const vault = await approval.enrollVault({ cardToken: 'gp-test-card:approved', idempotencyKey: `enroll-${checkoutReference}` });
    // The production-shaped fixture simulates an NMI response echo. The GP fake does not supply one.
    const vaultDigest = createHmac('sha256', 'disposable-fixture-digest-key').update(vault.vaultReference).digest('hex');
    const sales = new Map();
    const legs = [];
    for (const [index, allocation] of allocations.entries()) {
      const { designation, amount_minor, decline: declined } = allocation;
      const route = routes.find(item => item.designation === designation);
      const { mid, processor_id } = route;
      if (!sales.has(mid)) {
        const total = allocations.filter(item => item.designation === designation)
          .reduce((sum, item) => sum + Number(item.amount_minor), 0);
        const processor = declined ? decline : approval;
        const charge = await processor.charge({
          vaultReference: vault.vaultReference, mid, amountCents: total,
          idempotencyKey: `${checkoutReference}-${index + 1}`,
        });
        const transaction_reference = charge.transactionReference;
        if (transaction_reference) await processor.settle(transaction_reference, mid);
        const status = transaction_reference ? (await processor.status({ transactionReference: transaction_reference, mid })).state : 'declined';
        sales.set(mid, { designation, mid, processor_id, amount_minor: String(total), transaction_reference, status, currency: 'USD',
          statement_descriptor: `FIXTURE ${designation.toUpperCase()}`,
          descriptor_evidence_source: 'synthetic_fixture', descriptor_evidence_reference: `${checkoutReference}-descriptor-${index + 1}`,
          ...(declined ? { decline_class: charge.failureCode } : { vault_digest: vaultDigest }) });
      }
      const { transaction_reference } = sales.get(mid);
      const fund = testCase === 'grouped' ? onlineFunds[index] : normalFund(route);
      legs.push({ ...fund, designation, mid, amount_minor, transaction_reference, checkout_reference: checkoutReference, currency: 'USD',
        leg_reference: `${checkoutReference}-leg-${index + 1}`, state: declined ? 'failed' : 'settled',
        ...(declined ? { failure_class: 'card_declined' } : {}) });
    }
    const receipts = [];
    if (testCase === 'multi' || testCase === 'grouped') {
      receipts.push({ receipt_reference: `${checkoutReference}-receipt`, checkout_reference: checkoutReference, currency: 'USD',
        lines: legs.map(({ fund_name, leg_reference, amount_minor, transaction_reference, mid }) => ({
          fund_name, leg_reference, amount_minor, transaction_reference, statement_descriptor: sales.get(mid).statement_descriptor,
        })),
      });
    }
    cases[testCase] = {
      checkout_reference: checkoutReference,
      gateway: { complete: true, sales: [...sales.values()],
        enrollments: [{ status: vault.state, preauthorization_minor: String(vault.preauthorizationAmountCents), vault_digest: vaultDigest }] },
      platform: { complete: true, legs, receipts_complete: true, receipts },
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

  const webhookFixtures = Object.keys(plan).flatMap(key => cases[key].gateway.sales
    .filter(sale => sale.transaction_reference).map(sale => ({ reference: sale.transaction_reference, kind: 'sale',
      legs: cases[key].platform.legs.filter(leg => leg.transaction_reference === sale.transaction_reference)
        .map(leg => leg.leg_reference),
    })));
  webhookFixtures.push({ legs: [youthLeg.leg_reference], reference: reversal.refundReference, kind: 'refund' });
  const webhooks = { complete: true, gateway: [], platform: [] };
  for (const [index, { legs, reference, kind }] of webhookFixtures.entries()) {
    const event_reference = `fixture-event-${index + 1}`;
    webhooks.gateway.push({ event_reference, reference, kind, delivered: true });
    webhooks.platform.push({ event_reference, reference, kind, signature_verified: true,
      ...(legs.length === 1 ? { leg_reference: legs[0] } : { leg_references: legs }) });
  }

  return { evidence_mode: 'synthetic_fixture', run_reference: 'gp-readiness-fixture-v1', routes, cases, webhooks };
}

export function fixtureSettlementEvidence(evidence) {
  const currency = 'USD';
  const window = { start_at: '2026-12-06T15:00:00Z', end_at: '2026-12-06T18:00:00Z' };
  const routesWithDesignationIds = evidence.routes.map((route, index) => ({
    ...route, designation_id: `fixture-designation-${index + 1}`,
    ...(route.designation === 'Online' ? { additional_designation_ids: onlineFunds.slice(1).map(fund => fund.fund_id) } : {}),
  }));
  const gateway = { window, complete: true, covered_processor_ids: evidence.routes.map(route => route.processor_id), events: [] };
  const platform = { window, complete: true, covered_mids: evidence.routes.map(route => route.mid), events: [] };
  const { after_refund } = evidence.cases;
  for (const snapshot of Object.keys(plan).map(key => evidence.cases[key])) {
    for (const sale of snapshot.gateway.sales.filter(item => item.status === 'settled')) {
      gateway.events.push({ event_reference: sale.transaction_reference, transaction_reference: sale.transaction_reference,
        processor_id: sale.processor_id, kind: 'sale', settled_at: '2026-12-06T16:00:00Z', currency, amount_minor: sale.amount_minor });
    }
    for (const leg of snapshot.platform.legs.filter(item => item.state === 'settled')) {
      platform.events.push({ event_reference: leg.transaction_reference, transaction_reference: leg.transaction_reference,
        mid: leg.mid, designation_id: leg.fund_id, record_reference: leg.leg_reference, kind: 'sale',
        settled_at: '2026-12-06T16:01:00Z', currency, amount_minor: leg.amount_minor });
    }
  }
  for (const refund of after_refund.gateway.refunds) {
    gateway.events.push({ event_reference: refund.refund_reference, transaction_reference: refund.transaction_reference,
      processor_id: refund.processor_id, kind: 'refund', settled_at: '2026-12-06T17:00:00Z', currency, amount_minor: refund.amount_minor });
  }
  for (const refund of after_refund.platform.refunds) {
    const leg = after_refund.platform.legs.find(item => item.leg_reference === refund.leg_reference);
    platform.events.push({ event_reference: refund.refund_reference, transaction_reference: refund.transaction_reference,
      mid: leg.mid, designation_id: leg.fund_id, record_reference: refund.leg_reference, kind: 'refund',
      settled_at: '2026-12-06T17:01:00Z', currency, amount_minor: refund.amount_minor });
  }
  return { evidence_mode: 'synthetic_fixture', run_reference: evidence.run_reference, currency,
    routes: routesWithDesignationIds, gateway, platform };
}
