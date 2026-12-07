import { readFile } from 'node:fs/promises';
import { sandboxDriver } from './sandbox-driver.mjs';

export const designations = ['Online', 'Youth', 'Kids', 'SowGo Outreach'];

export const plan = Object.freeze({
  single: [{ designation: 'Online', amount_minor: '731' }],
  multi: [
    { designation: 'Online', amount_minor: '1101' },
    { designation: 'Youth', amount_minor: '1202' },
    { designation: 'Kids', amount_minor: '1303' },
  ],
  partial: [
    { designation: 'Online', amount_minor: '2104' },
    { designation: 'Kids', amount_minor: '75', decline: true },
    { designation: 'SowGo Outreach', amount_minor: '2306' },
  ],
  grouped: [
    { designation: 'Online', amount_minor: '5000' },
    { designation: 'Online', amount_minor: '5000' },
    { designation: 'Online', amount_minor: '5000' },
  ],
});

const expectations = {
  single: 'One settled $7.31 transaction on Online and one matching platform leg.',
  multi: 'One checkout with exactly three distinct settled transactions: Online $11.01, Youth $12.02, Kids $13.03, each on its own MID.',
  vault: 'One successful $0 vault enrollment and the same NMI-returned vault identity for all three sales.',
  refund: 'One $12.02 reversal of the Youth sale. Online and Kids retain their original settled sale and platform leg.',
  partial: 'Kids $0.75 declines. Online and SowGo Outreach settle independently for $21.04 and $23.06, with the failed Kids leg visible.',
  grouped: 'One $0 vault enrollment and three $50 Online allocations produce one $150 sale and three ledger legs sharing its provider transaction ID.',
  receipt: 'One itemized receipt per checked split checkout shows each fund name, amount, transaction ID and exact provider descriptor.',
  webhook: 'Each gateway transaction and the refund has an authenticated provider event matched to all its platform legs.',
};

const saleStates = new Set(['settled', 'declined', 'refunded']);
const validId = value => typeof value === 'string' && /^[A-Za-z0-9][A-Za-z0-9_.:-]{0,199}$/.test(value) &&
  !/^\d{13,19}$/.test(value);
const validDigest = value => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value);
const cents = value => typeof value === 'string' && /^[1-9][0-9]{0,11}$/.test(value) ? `${value}¢` : 'amount unverified';
const validUtc = value => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(value) &&
  Number.isFinite(Date.parse(value)) && new Date(value).toISOString() === value;
const validText = value => typeof value === 'string' && value.length <= 200 && value.trim().length > 0 &&
  !/[\u0000-\u001f\u007f]/.test(value);
const fixtureReference = value => typeof value === 'string' && /^(?:gp_tx_|gp_refund_|mock-|fixture-|synthetic-)/.test(value);
const descriptorSources = new Set(['processor_settlement', 'authoritative_transaction_lookup']);

function verifiedRoutes(routes) {
  if (!Array.isArray(routes) || routes.length !== designations.length ||
      !designations.every(name => routes.filter(row => row?.designation === name).length === 1) ||
      !routes.every(row => validId(row.mid) && validId(row.processor_id)) ||
      new Set(routes.map(row => row.mid)).size !== designations.length ||
      new Set(routes.map(row => row.processor_id)).size !== designations.length) {
    throw Error('Four distinct, reviewed sandbox MID and processor mappings are required.');
  }
  return new Map(routes.map(row => [row.designation, row]));
}

function result(caseId, actual, status) {
  return { case: caseId, expected: expectations[caseId], actual, status };
}

function countLabel(value, label) {
  return `${value.length} ${label}${value.length === 1 ? '' : 's'}`;
}

function hasSaleEvidence(snapshot) {
  return snapshot?.gateway?.complete === true && Array.isArray(snapshot.gateway.sales) &&
    snapshot?.platform?.complete === true && Array.isArray(snapshot.platform.legs);
}

function matchesVault(sales, enrollments) {
  const [enrollment] = enrollments;
  return enrollments.length === 1 && enrollment?.status === 'enrolled' && enrollment.preauthorization_minor === '0' &&
    validDigest(enrollment.vault_digest) && sales.every(sale => sale?.vault_digest === enrollment.vault_digest);
}

function matchSales(snapshot, expected, routes) {
  const { gateway: { sales }, platform: { legs } } = snapshot;
  const salesWithId = sales.filter(sale => validId(sale?.transaction_reference));
  const platformRefs = legs.map(leg => leg?.leg_reference);
  const distinctIds = new Set(salesWithId.map(sale => sale.transaction_reference)).size === salesWithId.length &&
    platformRefs.every(validId) && new Set(platformRefs).size === legs.length;
  const actual = [countLabel(sales, 'gateway sale observation'), countLabel(legs, 'platform leg')];
  let matched = distinctIds && sales.length === expected.length && legs.length === expected.length &&
    validId(snapshot.checkout_reference);
  for (const line of expected) {
    const { mid, processor_id } = routes.get(line.designation);
    const sale = sales.find(row => row?.designation === line.designation);
    const leg = legs.find(row => row?.designation === line.designation);
    const expectedSaleStatus = line.decline ? 'declined' : line.refund ? 'refunded' : 'settled';
    const expectedLegStatus = line.decline ? 'failed' : expectedSaleStatus;
    const hasReference = sale?.transaction_reference !== null && sale?.transaction_reference !== undefined;
    const saleMatches = sale?.status === expectedSaleStatus && sale.amount_minor === line.amount_minor && sale.currency === 'USD' &&
      sale.mid === mid && sale.processor_id === processor_id &&
      (line.decline ? sale.decline_class === 'card_declined' && (!hasReference || validId(sale.transaction_reference)) :
        validId(sale.transaction_reference));
    const legMatches = leg?.state === expectedLegStatus && leg.amount_minor === line.amount_minor && leg.currency === 'USD' &&
      leg.mid === mid && leg.checkout_reference === snapshot.checkout_reference &&
      (leg.transaction_reference ?? null) === (sale?.transaction_reference ?? null) &&
      (!line.decline || leg.failure_class === 'card_declined');
    const gatewayState = saleStates.has(sale?.status) ? sale.status : 'missing or unrecognized';
    const platformState = ['settled', 'failed', 'refunded'].includes(leg?.state) ? leg.state : 'missing or unrecognized';
    actual.push(`${line.designation}: gateway ${gatewayState} ${cents(sale?.amount_minor)}, ` +
      `platform ${platformState} ${cents(leg?.amount_minor)}` +
      (saleMatches && legMatches ? ' (route, currency, cents and references match)' : ' (evidence differs)'));
    matched = matched && saleMatches && legMatches;
  }
  return { matched, actual: actual.join('; ') };
}

function matchGroupedSale(snapshot, routes) {
  const { gateway: { sales, enrollments }, platform: { legs }, checkout_reference } = snapshot;
  const { designation, amount_minor } = plan.grouped[0];
  const { mid, processor_id } = routes.get(designation);
  const allocations = plan.grouped.length;
  const total = (BigInt(amount_minor) * BigInt(allocations)).toString();
  const [sale] = sales;
  const matched = validId(checkout_reference) && sales.length === 1 && sale?.designation === designation &&
    sale.mid === mid && sale.processor_id === processor_id && sale.status === 'settled' &&
    sale.currency === 'USD' && sale.amount_minor === total && validId(sale.transaction_reference) &&
    matchesVault(sales, enrollments) &&
    legs.length === allocations && new Set(legs.map(leg => leg?.leg_reference)).size === allocations &&
    legs.every(leg => validId(leg?.leg_reference) && leg.checkout_reference === checkout_reference &&
      leg.designation === designation && leg.mid === mid && leg.state === 'settled' && leg.currency === 'USD' &&
      leg.amount_minor === amount_minor && leg.transaction_reference === sale.transaction_reference);
  const actual = `${countLabel(sales, 'gateway sale observation')}, ${countLabel(legs, 'platform leg')}; ` +
    (matched ? 'One $0 enrollment, 15000¢ sale, three 5000¢ legs and one common transaction ID.' :
      'Grouped amount, route, enrollment or ledger evidence differs.');
  return { matched, actual };
}

function hasReceiptEvidence(snapshot) {
  return hasSaleEvidence(snapshot) && snapshot.platform.receipts_complete === true &&
    Array.isArray(snapshot.platform.receipts) && snapshot.gateway.sales.every(sale =>
      sale?.statement_descriptor !== undefined && sale?.descriptor_evidence_reference !== undefined &&
      sale?.descriptor_evidence_source !== undefined);
}

function matchReceipt(snapshot, mode) {
  const { gateway: { sales }, platform: { legs, receipts }, checkout_reference } = snapshot;
  const [receipt] = receipts;
  if (receipts.length !== 1 || !validId(receipt?.receipt_reference) || receipt.checkout_reference !== checkout_reference ||
      receipt.currency !== 'USD' || !Array.isArray(receipt.lines) || receipt.lines.length !== legs.length ||
      new Set(receipt.lines.map(line => line?.leg_reference)).size !== legs.length) return false;

  return legs.every(leg => {
    const line = receipt.lines.find(item => item?.leg_reference === leg?.leg_reference);
    const sale = sales.find(item => item?.transaction_reference === leg?.transaction_reference && item?.mid === leg?.mid);
    return validId(leg?.leg_reference) && validId(leg.fund_id) && validText(leg.fund_name) &&
      line?.fund_name === leg.fund_name && line.amount_minor === leg.amount_minor &&
      validId(line.transaction_reference) && line.transaction_reference === leg.transaction_reference &&
      validText(sale?.statement_descriptor) && line.statement_descriptor === sale.statement_descriptor &&
      validId(sale.descriptor_evidence_reference) && (mode === 'synthetic_fixture'
        ? sale.descriptor_evidence_source === 'synthetic_fixture' || descriptorSources.has(sale.descriptor_evidence_source)
        : descriptorSources.has(sale.descriptor_evidence_source) && !fixtureReference(sale.descriptor_evidence_reference));
  });
}

function matchedEventLegs(posted, legs) {
  if (legs.length === 1) return posted.leg_reference === legs[0];
  return Array.isArray(posted.leg_references) && posted.leg_references.length === legs.length &&
    legs.every(leg => posted.leg_references.includes(leg));
}

export function verifyEvidence(evidence) {
  if (!['nmi_sandbox', 'synthetic_fixture'].includes(evidence?.evidence_mode) || !validId(evidence.run_reference)) {
    throw Error('Use a recognized evidence mode and safe run reference.');
  }
  const routes = verifiedRoutes(evidence.routes);
  const cases = evidence.cases ?? {};
  if (evidence.evidence_mode === 'nmi_sandbox') {
    for (const snapshot of Object.values(cases)) {
      const sales = snapshot?.gateway?.sales;
      const refunds = snapshot?.gateway?.refunds;
      const references = [
        ...(Array.isArray(sales) ? sales.map(sale => sale?.transaction_reference) : []),
        ...(Array.isArray(refunds) ? refunds.map(refund => refund?.refund_reference) : []),
      ];
      if (references.some(fixtureReference)) {
        throw Error('A fixture transaction reference cannot supply genuine NMI sandbox evidence.');
      }
    }
  }
  const rows = [];
  for (const key of Object.keys(plan)) {
    if (!hasSaleEvidence(cases[key])) {
      rows.push(result(key, 'Waiting for complete gateway and platform sale observations.', 'PENDING'));
      continue;
    }
    if (key === 'grouped' && !Array.isArray(cases[key].gateway.enrollments)) {
      rows.push(result(key, 'Waiting for grouped checkout vault enrollment evidence.', 'PENDING'));
      continue;
    }
    const match = key === 'grouped' ? matchGroupedSale(cases[key], routes) : matchSales(cases[key], plan[key], routes);
    rows.push(result(key, match.actual, match.matched ? 'PASS' : 'FAIL'));
  }

  const receiptCases = [cases.multi, cases.grouped];
  if (!receiptCases.every(hasReceiptEvidence)) {
    rows.push(result('receipt', 'Waiting for complete checkout receipt records and independently reported descriptors.', 'PENDING'));
  } else {
    const matched = receiptCases.every(snapshot => matchReceipt(snapshot, evidence.evidence_mode)) &&
      rows.filter(row => ['multi', 'grouped'].includes(row.case)).every(row => row.status === 'PASS') &&
      receiptCases[0].platform.receipts[0].receipt_reference !== receiptCases[1].platform.receipts[0].receipt_reference;
    rows.push(result('receipt', matched ? 'Both checkouts have one itemized receipt with all provider descriptors matched.' :
      'Receipt count, fund, amount, transaction ID or authoritative descriptor differs.', matched ? 'PASS' : 'FAIL'));
  }

  const before = cases.multi;
  const enrollments = before?.gateway?.enrollments;
  if (!hasSaleEvidence(before) || !Array.isArray(enrollments)) {
    rows.push(result('vault', 'Waiting for the gateway enrollment and sale response evidence.', 'PENDING'));
  } else {
    const { sales } = before.gateway;
    const matched = sales.length === plan.multi.length && matchesVault(sales, enrollments) &&
      rows.find(row => row.case === 'multi').status === 'PASS';
    rows.push(result('vault', `${enrollments.length} enrollment responses, ` +
      `${sales.filter(sale => validDigest(sale?.vault_digest)).length} of ${sales.length} sales with returned vault identity; ` +
      (matched ? 'one $0 enrollment and all identities match.' : 'required $0 enrollment or shared identity not established.'),
    matched ? 'PASS' : 'FAIL'));
  }

  const after = cases.after_refund;
  if (!hasSaleEvidence(before) || !hasSaleEvidence(after) || !Array.isArray(after.gateway.refunds) ||
      !Array.isArray(after.platform.refunds)) {
    rows.push(result('refund', 'Waiting for the original and post-refund snapshots plus both refund observations.', 'PENDING'));
  } else {
    const expected = plan.multi.map(line => ({ ...line, refund: line.designation === 'Youth' }));
    const match = matchSales(after, expected, routes);
    const previous = before.gateway.sales.find(row => row?.designation === 'Youth');
    const originalLeg = before.platform.legs.find(row => row?.designation === 'Youth');
    const [refund] = after.gateway.refunds;
    const [posted] = after.platform.refunds;
    const { mid, processor_id } = routes.get('Youth');
    const originalsPreserved = before.checkout_reference === after.checkout_reference &&
      before.gateway.sales.length === after.gateway.sales.length &&
      before.gateway.sales.every(sale => Boolean(sale) && after.gateway.sales.some(row =>
        row?.designation === sale.designation && row.transaction_reference === sale.transaction_reference)) &&
      before.platform.legs.length === after.platform.legs.length &&
      before.platform.legs.every(leg => Boolean(leg) && after.platform.legs.some(row =>
        row?.designation === leg.designation && row.leg_reference === leg.leg_reference));
    const matched = rows.find(row => row.case === 'multi').status === 'PASS' && match.matched && originalsPreserved &&
      after.gateway.refunds.length === 1 && after.platform.refunds.length === 1 &&
      validId(refund?.refund_reference) && refund.transaction_reference === previous?.transaction_reference &&
      refund.mid === mid && refund.processor_id === processor_id && refund.amount_minor === '1202' &&
      refund.status === 'refunded' && refund.currency === 'USD' && posted?.refund_reference === refund.refund_reference &&
      posted.leg_reference === originalLeg?.leg_reference && posted.transaction_reference === refund.transaction_reference &&
      posted.amount_minor === '1202' && posted.currency === 'USD' && posted.state === 'refunded';
    rows.push(result('refund', `${match.actual}; ${after.gateway.refunds.length} gateway reversals and ` +
      `${after.platform.refunds.length} platform reversals; ` +
      (matched ? 'one matched Youth reversal and original legs preserved.' : 'refund isolation not established.'),
    matched ? 'PASS' : 'FAIL'));
  }

  const checkoutCases = Object.keys(plan).map(key => cases[key]);
  if (![...checkoutCases, after].every(hasSaleEvidence) ||
      !Array.isArray(after?.gateway?.refunds) || evidence.webhooks?.complete !== true ||
      !Array.isArray(evidence.webhooks?.gateway) || !Array.isArray(evidence.webhooks?.platform)) {
    rows.push(result('webhook', 'Waiting for complete provider delivery and authenticated platform match evidence.', 'PENDING'));
  } else {
    const transactions = checkoutCases.flatMap(snapshot =>
      snapshot.gateway.sales.filter(sale => validId(sale?.transaction_reference)).map(sale => ({
        reference: sale.transaction_reference, kind: sale.status === 'declined' ? 'decline' : 'sale',
        legs: snapshot.platform.legs.filter(row => row?.transaction_reference === sale.transaction_reference)
          .map(row => row.leg_reference),
      })));
    const adjustments = after.gateway.refunds.map(refund => ({
      reference: refund?.refund_reference, kind: 'refund',
      legs: after.platform.legs.filter(row => row?.transaction_reference === refund?.transaction_reference)
        .map(row => row.leg_reference),
    }));
    const required = [...transactions, ...adjustments];
    const matched = required.filter(({ reference, kind, legs }) => validId(reference) && legs.length > 0 &&
      legs.every(validId) && new Set(legs).size === legs.length &&
      evidence.webhooks.gateway.some(event => event?.reference === reference && event.kind === kind &&
        validId(event.event_reference) && event.delivered === true &&
        evidence.webhooks.platform.some(posted => posted?.event_reference === event.event_reference &&
          posted.reference === reference && posted.kind === kind && matchedEventLegs(posted, legs) &&
          posted.signature_verified === true)));
    const knownCases = rows.filter(row => [...Object.keys(plan), 'refund'].includes(row.case))
      .every(row => row.status === 'PASS');
    const distinctTransactions = new Set(required.map(row => `${row.kind}:${row.reference}`)).size === required.length;
    const distinctEvents = [evidence.webhooks.gateway, evidence.webhooks.platform].every(events =>
      events.every(event => validId(event?.event_reference)) &&
      new Set(events.map(event => event.event_reference)).size === events.length);
    rows.push(result('webhook', `${matched.length} of ${required.length} transaction events authenticated and matched.`,
      knownCases && distinctTransactions && distinctEvents && matched.length === required.length ? 'PASS' : 'FAIL'));
  }

  return Object.keys(expectations).map(caseId => rows.find(row => row.case === caseId));
}

export function validateApproval(gate) {
  if (gate?.mode !== 'nmi_sandbox' || gate?.synthetic_cards_only !== true || gate?.dedicated_sandbox_reviewed !== true ||
      gate?.nmi_origin !== 'https://sandbox.nmi.com' || !validId(gate?.sandbox_account_reference) ||
      !validId(gate?.run_reference) ||
      !/^[0-9a-f]{40}$/.test(gate?.candidate_sha ?? '')) {
    throw Error('A reviewed candidate, dedicated NMI sandbox account and synthetic-only configuration are required.');
  }
  const written = gate.nmi_written_confirmation;
  const go = gate.dt_go;
  if (!validId(written?.reference) || !validUtc(written.received_at) || !validId(go?.reference) ||
      !validUtc(go.approved_at) || go.approved_at < written.received_at || go.approved_at > new Date().toISOString() ||
      go.candidate_sha !== gate.candidate_sha || go.sandbox_account_reference !== gate.sandbox_account_reference) {
    throw Error('HOLD for Paul’s written confirmation and subsequent DT GO for this candidate and sandbox account.');
  }
  verifiedRoutes(gate.routes);
  if (!validId(gate.synthetic_decline_scenario_reference)) {
    throw Error('A gateway-supported, leg-specific synthetic decline scenario is required.');
  }
}

export async function runSandbox(gate, driver = sandboxDriver) {
  validateApproval(gate);
  if (!driver || driver.available === false) {
    throw Error('BLOCKED: reviewed hosted sandbox checkout, authoritative settlement and signed delivery evidence sources are required.');
  }
  try {
    // The driver validates the sandbox account and the deployed candidate before mutation.
    await driver.verifyTarget(gate);
    const cases = {};
    const evidence = { evidence_mode: 'nmi_sandbox', run_reference: gate.run_reference, routes: gate.routes, cases };
    for (const [caseId, designations] of Object.entries(plan)) {
      cases[caseId] = await driver.checkout({ caseId, designations, intentReference: `${gate.run_reference}:${caseId}` });
      const step = verifyEvidence(evidence).find(row => row.case === caseId);
      if (step.status !== 'PASS') return evidence;
    }
    const rows = verifyEvidence(evidence);
    if (rows.filter(row => ['vault', 'receipt'].includes(row.case)).every(row => row.status === 'PASS')) {
      cases.after_refund = await driver.refund({
        checkout: cases.multi, designation: 'Youth', intentReference: `${gate.run_reference}:refund-youth`,
      });
    }
    evidence.webhooks = await driver.collectWebhooks(cases);
    return evidence;
  } catch {
    // Gateway exceptions can contain raw transport fields. Keep the CLI error independent of the exception text.
    throw Error('Sandbox run stopped. Resolve the last recorded intent by authoritative lookup before resuming.');
  }
}

export async function readJson(file) {
  if (!file || file.startsWith('--')) throw Error('Specify a local JSON file.');
  return JSON.parse(await readFile(file, 'utf8'));
}
