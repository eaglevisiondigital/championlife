import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

const designations = ['Online', 'Youth', 'Kids', 'SowGo Outreach'];
const evidenceLabels = {
  synthetic_fixture: 'SYNTHETIC FIXTURE — format verification only',
  nmi_sandbox: 'NMI SANDBOX — supplied settlement evidence',
};

function requireEvidence(condition, message) {
  if (!condition) throw new Error(message);
}

function fields(value, keys, label) {
  requireEvidence(
    value && typeof value === 'object' && !Array.isArray(value) &&
      Object.keys(value).length === keys.length && keys.every((key) => Object.hasOwn(value, key)),
    `${label} has missing or unexpected fields.`,
  );
}

function reference(value, label) {
  requireEvidence(
    typeof value === 'string' && /^[A-Za-z0-9][A-Za-z0-9._:-]{0,199}$/.test(value) &&
      !/^\d{13,19}$/.test(value),
    `${label} must be an opaque reference.`,
  );
  return value;
}

function utc(value, label) {
  const pattern = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/;
  requireEvidence(typeof value === 'string' && pattern.test(value), `${label} must be a UTC timestamp.`);
  const time = Date.parse(value);
  const normalized = value.includes('.') ? value : value.replace('Z', '.000Z');
  requireEvidence(
    Number.isFinite(time) && new Date(time).toISOString() === normalized,
    `${label} is not a valid UTC timestamp.`,
  );
  return time;
}

function readRoutes(input) {
  requireEvidence(Array.isArray(input) && input.length === designations.length, 'Exactly four reviewed routes are required.');
  const designationIds = new Set();
  for (const route of input) {
    const keys = ['processor_id', 'mid', 'designation_id', 'designation'];
    if (route && Object.hasOwn(route, 'additional_designation_ids')) keys.push('additional_designation_ids');
    fields(route, keys, 'Route');
    reference(route.processor_id, 'Processor ID');
    reference(route.mid, 'MID');
    const additional = Object.hasOwn(route, 'additional_designation_ids') ? route.additional_designation_ids : [];
    requireEvidence(Array.isArray(additional), 'Additional designation IDs must be an array.');
    for (const designationId of [route.designation_id, ...additional]) {
      reference(designationId, 'Designation ID');
      requireEvidence(!designationIds.has(designationId), 'Duplicate route designation_id.');
      designationIds.add(designationId);
    }
  }
  for (const field of ['processor_id', 'mid']) {
    requireEvidence(new Set(input.map((route) => route[field])).size === input.length, `Duplicate route ${field}.`);
  }
  return designations.map((designation) => {
    const route = input.find((entry) => entry.designation === designation);
    requireEvidence(route, `Missing reviewed ${designation} route.`);
    return route;
  });
}

function readSource(source, routes, sourceName, evidenceMode) {
  const isGateway = sourceName === 'Gateway';
  const idField = isGateway ? 'processor_id' : 'mid';
  const coverageField = isGateway ? 'covered_processor_ids' : 'covered_mids';
  fields(source, ['window', 'complete', coverageField, 'events'], sourceName);
  fields(source.window, ['start_at', 'end_at'], `${sourceName} window`);
  const start = utc(source.window.start_at, `${sourceName} window start`);
  const end = utc(source.window.end_at, `${sourceName} window end`);
  requireEvidence(start < end, `${sourceName} window must have a positive duration.`);
  requireEvidence(source.complete === true, `${sourceName} coverage is incomplete.`);

  const scope = source[coverageField];
  const routesById = new Map(routes.map((route) => [route[idField], route]));
  requireEvidence(
    Array.isArray(scope) && scope.length === routesById.size &&
      new Set(scope).size === routesById.size && scope.every((id) => routesById.has(id)),
    `${sourceName} must cover all four reviewed routes.`,
  );
  requireEvidence(Array.isArray(source.events), `${sourceName} settlement events must be an array.`);

  const entries = new Map();
  const platformRecords = new Set();
  const eventFields = ['event_reference', 'transaction_reference', idField, 'kind', 'settled_at', 'currency', 'amount_minor'];
  if (!isGateway) eventFields.push('designation_id', 'record_reference');

  for (const event of source.events) {
    fields(event, eventFields, `${sourceName} settlement event`);
    const route = routesById.get(event[idField]);
    requireEvidence(route, `${sourceName} has an event on an unreviewed route.`);
    const eventRef = reference(event.event_reference, `${sourceName} event ID`);
    const transactionRef = reference(event.transaction_reference, `${sourceName} original transaction ID`);
    if (evidenceMode === 'nmi_sandbox') {
      requireEvidence(
        ![eventRef, transactionRef].some((ref) => /^(?:gp_tx_|gp_refund_|mock-|fixture-|synthetic-)/.test(ref)),
        `${sourceName} has fixture transaction IDs in sandbox evidence.`,
      );
    }
    requireEvidence(['sale', 'refund'].includes(event.kind), `${sourceName} has an unsupported settlement movement.`);
    requireEvidence(
      event.kind !== 'sale' || eventRef === transactionRef,
      `${sourceName} sale must use its transaction ID as the event ID.`,
    );
    requireEvidence(event.currency === 'USD', `${sourceName} has a non-USD settlement event.`);
    const settledAt = utc(event.settled_at, `${sourceName} settlement timestamp`);
    requireEvidence(settledAt >= start && settledAt < end, `${sourceName} has an event outside the settlement window.`);
    requireEvidence(
      typeof event.amount_minor === 'string' && /^[1-9]\d{0,17}$/.test(event.amount_minor),
      `${sourceName} amounts must be positive whole-cent strings.`,
    );
    const key = JSON.stringify([route.mid, event.kind, eventRef]);
    const prior = entries.get(key);
    requireEvidence(!prior || (!isGateway && event.kind === 'sale'), `${sourceName} has a duplicate settlement event.`);
    const amount = BigInt(event.amount_minor);
    if (isGateway) {
      entries.set(key, { ...event, mid: route.mid, route, amount });
      continue;
    }

    const designationId = reference(event.designation_id, 'Platform designation ID');
    const recordRef = reference(event.record_reference, 'Platform record ID');
    const recordKey = JSON.stringify([event.kind, recordRef]);
    requireEvidence(!platformRecords.has(recordKey), 'Platform has a duplicate giving record for the same movement.');
    platformRecords.add(recordKey);

    const allocation = { designationId, recordRef };
    if (prior) {
      prior.amount += amount;
      prior.allocations.push(allocation);
    } else {
      entries.set(key, { ...event, route, amount, allocations: [allocation] });
    }
  }
  return { start, end, entries };
}

function totals(entries, mid) {
  let sales = 0n;
  let refunds = 0n;
  for (const event of entries.values()) {
    if (event.mid !== mid) continue;
    if (event.kind === 'sale') sales += event.amount;
    else refunds += event.amount;
  }
  return { sales, refunds, principal: sales - refunds };
}

function eventDifferences(gateway, platform) {
  const differences = [];
  const allKeys = new Set([...gateway.keys(), ...platform.keys()]);
  for (const key of [...allKeys].sort()) {
    const gatewayEvent = gateway.get(key);
    const platformEvent = platform.get(key);
    const event = gatewayEvent ?? platformEvent;
    const problems = [];
    if (!gatewayEvent) problems.push('missing from gateway settlement');
    if (!platformEvent) problems.push('missing from platform giving records');
    const approvedIds = [event.route.designation_id, ...(event.route.additional_designation_ids ?? [])];
    if (platformEvent?.allocations.some((allocation) => !approvedIds.includes(allocation.designationId))) {
      problems.push('platform designation does not match reviewed route');
    }
    if (gatewayEvent && platformEvent) {
      if (gatewayEvent.transaction_reference !== platformEvent.transaction_reference) problems.push('original transaction differs');
      if (gatewayEvent.amount !== platformEvent.amount) problems.push('amount differs');
    }
    if (problems.length) {
      differences.push({
        mid: event.mid,
        designation: event.route.designation,
        kind: event.kind,
        eventRef: event.event_reference,
        recordRef: platformEvent?.allocations.map((allocation) => allocation.recordRef).sort().join(', '),
        gatewayMinor: gatewayEvent?.amount,
        platformMinor: platformEvent?.amount,
        reason: problems.join(', '),
      });
    }
  }
  return differences;
}

export function reconcile(input) {
  fields(input, ['evidence_mode', 'run_reference', 'currency', 'routes', 'gateway', 'platform'], 'Report input');
  requireEvidence(
    typeof input.evidence_mode === 'string' && Object.hasOwn(evidenceLabels, input.evidence_mode),
    'Evidence mode must be synthetic fixture or NMI sandbox.',
  );
  requireEvidence(input.currency === 'USD', 'The report requires the same USD currency on both sources.');
  const run = reference(input.run_reference, 'Run ID');
  const routes = readRoutes(input.routes);
  const gateway = readSource(input.gateway, routes, 'Gateway', input.evidence_mode);
  const platform = readSource(input.platform, routes, 'Platform', input.evidence_mode);
  requireEvidence(gateway.start === platform.start && gateway.end === platform.end, 'Gateway and platform settlement windows differ.');

  const rows = routes.map((route) => {
    const gatewayTotals = totals(gateway.entries, route.mid);
    const platformTotals = totals(platform.entries, route.mid);
    return {
      ...route,
      gateway: gatewayTotals,
      platform: platformTotals,
      differences: {
        sales: gatewayTotals.sales - platformTotals.sales,
        refunds: gatewayTotals.refunds - platformTotals.refunds,
        principal: gatewayTotals.principal - platformTotals.principal,
      },
    };
  });
  const differences = eventDifferences(gateway.entries, platform.entries);
  const missingMovements = ['sale', 'refund'].filter(
    (kind) => ![...gateway.entries.values()].some((event) => event.kind === kind),
  );
  const balanced = differences.length === 0 && missingMovements.length === 0 &&
    rows.every((row) => Object.values(row.differences).every((value) => value === 0n));
  return { mode: input.evidence_mode, run, start: gateway.start, end: gateway.end, rows, differences, missingMovements, balanced };
}

function currency(minor) {
  if (minor === undefined) return '—';
  const absolute = (minor < 0n ? -minor : minor).toString().padStart(3, '0');
  return `${minor < 0n ? '-' : ''}$${absolute.slice(0, -2)}.${absolute.slice(-2)}`;
}

export function renderReport(report) {
  const lines = [
    '# GP Giving settlement reconciliation',
    '',
    evidenceLabels[report.mode],
    '',
    `Run reference \`${report.run}\``,
    `Settlement window \`${new Date(report.start).toISOString()}\` to \`${new Date(report.end).toISOString()}\` (end exclusive)`,
    '',
    'Amounts in USD. Settled principal is sales less refunds. Processor fees and bank deposits require separate statement evidence.',
    '',
    '| Designation | MID | Gateway sales | Platform sales | Gateway refunds | Platform refunds | Gateway principal | Platform principal |',
    '| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |',
  ];
  for (const row of report.rows) {
    const amounts = ['sales', 'refunds', 'principal'].flatMap((kind) => [currency(row.gateway[kind]), currency(row.platform[kind])]);
    lines.push(`| ${row.designation} | ${row.mid} | ${amounts.join(' | ')} |`);
  }
  lines.push(
    '', '## Differences', '',
    report.balanced ? '**Zero. All four MIDs and all settlement events match.**' : '**HOLD. Settlement differences or missing evidence.**',
    '', '| Designation | MID | Sales difference | Refund difference | Principal difference |',
    '| --- | --- | ---: | ---: | ---: |',
  );
  for (const row of report.rows) {
    const amounts = ['sales', 'refunds', 'principal'].map((kind) => currency(row.differences[kind]));
    lines.push(`| ${row.designation} | ${row.mid} | ${amounts.join(' | ')} |`);
  }
  if (report.missingMovements.length) {
    lines.push('', `Missing settled gateway movements for this run — ${report.missingMovements.join(', ')}.`);
  }
  if (report.differences.length) {
    lines.push(
      '', '| Designation | MID | Movement | Event | Giving record | Gateway | Platform | Difference |',
      '| --- | --- | --- | --- | --- | ---: | ---: | --- |',
    );
    for (const row of report.differences) {
      lines.push(`| ${row.designation} | ${row.mid} | ${row.kind} | ${row.eventRef} | ${row.recordRef ?? '—'} | ${currency(row.gatewayMinor)} | ${currency(row.platformMinor)} | ${row.reason} |`);
    }
  }
  return lines.join('\n') + '\n';
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    requireEvidence(process.argv.length === 3, 'Usage: node reconcile.mjs <settlement-evidence.json>');
    const contents = await readFile(process.argv[2], 'utf8').catch(() => {
      throw new Error('Settlement evidence file is unavailable.');
    });
    let input;
    try {
      input = JSON.parse(contents);
    } catch {
      throw new Error('Settlement evidence file does not contain valid JSON.');
    }
    const report = reconcile(input);
    process.stdout.write(renderReport(report));
    process.exitCode = report.balanced ? 0 : 1;
  } catch (error) {
    console.error(`Reconciliation blocked. ${error.message}`);
    process.exitCode = 2;
  }
}
