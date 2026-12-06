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
});

const expectations = {
  single: 'One settled $7.31 transaction on Online and one matching platform leg.',
  multi: 'One checkout with exactly three distinct settled transactions: Online $11.01, Youth $12.02, Kids $13.03, each on its own MID.',
  vault: 'One successful $0 vault enrollment and the same NMI-returned vault identity for all three sales.',
  refund: 'One $12.02 reversal of the Youth sale. Online and Kids retain their original settled sale and platform leg.',
  partial: 'Kids $0.75 declines. Online and SowGo Outreach settle independently for $21.04 and $23.06, with the failed Kids leg visible.',
  webhook: 'Each gateway transaction and the refund has an authenticated provider event matched to the correct platform leg.',
};

const saleStates = new Set(['settled', 'declined', 'refunded']);
const validId = value => typeof value === 'string' && /^[A-Za-z0-9][A-Za-z0-9_.:-]{0,199}$/.test(value) &&
  !/^\d{13,19}$/.test(value);
const validDigest = value => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value);
const cents = value => typeof value === 'string' && /^[1-9][0-9]{0,11}$/.test(value) ? `${value}¢` : 'amount unverified';
const validUtc = value => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(value) &&
  Number.isFinite(Date.parse(value)) && new Date(value).toISOString() === value;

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
      if (references.some(reference => typeof reference === 'string' && /^(?:gp_tx_|gp_refund_|mock-|fixture-|synthetic-)/.test(reference))) {
        throw Error('A fixture transaction reference cannot supply genuine NMI sandbox evidence.');
      }
    }
  }
  const rows = [];
  for (const key of ['single', 'multi', 'partial']) {
    if (!hasSaleEvidence(cases[key])) {
      rows.push(result(key, 'Waiting for complete gateway and platform sale observations.', 'PENDING'));
      continue;
    }
    const match = matchSales(cases[key], plan[key], routes);
    rows.push(result(key, match.actual, match.matched ? 'PASS' : 'FAIL'));
  }

  const before = cases.multi;
  const enrollments = before?.gateway?.enrollments;
  if (!hasSaleEvidence(before) || !Array.isArray(enrollments)) {
    rows.push(result('vault', 'Waiting for the gateway enrollment and sale response evidence.', 'PENDING'));
  } else {
    const [enrollment] = enrollments;
    const { sales } = before.gateway;
    const matched = enrollments.length === 1 && enrollment?.status === 'enrolled' &&
      enrollment.preauthorization_minor === '0' && validDigest(enrollment.vault_digest) &&
      sales.length === plan.multi.length && sales.every(sale => sale?.vault_digest === enrollment.vault_digest) &&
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

  if (![cases.single, cases.multi, cases.partial, after].every(hasSaleEvidence) ||
      !Array.isArray(after?.gateway?.refunds) || evidence.webhooks?.complete !== true ||
      !Array.isArray(evidence.webhooks?.gateway) || !Array.isArray(evidence.webhooks?.platform)) {
    rows.push(result('webhook', 'Waiting for complete provider delivery and authenticated platform match evidence.', 'PENDING'));
  } else {
    const transactions = [cases.single, cases.multi, cases.partial].flatMap(snapshot =>
      snapshot.gateway.sales.filter(sale => validId(sale?.transaction_reference)).map(sale => ({
        reference: sale.transaction_reference, kind: sale.status === 'declined' ? 'decline' : 'sale',
        leg: snapshot.platform.legs.find(row => row?.designation === sale.designation)?.leg_reference,
      })));
    const adjustments = after.gateway.refunds.map(refund => ({
      reference: refund?.refund_reference, kind: 'refund',
      leg: after.platform.legs.find(row => row?.transaction_reference === refund?.transaction_reference)?.leg_reference,
    }));
    const required = [...transactions, ...adjustments];
    const matched = required.filter(({ reference, kind, leg }) => validId(reference) && validId(leg) &&
      evidence.webhooks.gateway.some(event => event?.reference === reference && event.kind === kind &&
        validId(event.event_reference) && event.delivered === true &&
        evidence.webhooks.platform.some(posted => posted?.event_reference === event.event_reference &&
          posted.reference === reference && posted.kind === kind && posted.leg_reference === leg &&
          posted.signature_verified === true)));
    const knownCases = rows.filter(row => ['single', 'multi', 'partial', 'refund'].includes(row.case))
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
  if (!driver) {
    throw Error('BLOCKED: provider-confirmed GP NMI sandbox driver, settlement lookup and signed-event matching are not wired.');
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
    if (rows.find(row => row.case === 'vault').status === 'PASS') {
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
