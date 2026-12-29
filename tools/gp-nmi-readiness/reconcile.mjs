// Offline. Reads allowlisted projections only. Never contacts NMI or Supabase.
import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

const prefix = '7fd20a07-1839-40fb-a852-3a99dd2cbb';
const gatewayId = prefix + '1f', org = prefix + '10', form = prefix + '11';
const labels = ['online', 'youth', 'kids', 'sowgo-outreach'];
const merchant = '1376550';
// Pin DT's two TEST processors independently of both the plan and the exports.
const testA = { processor_id: 'ccprocessora', proof_reference: 'DT-20261217-NMI-1376550-8548094' };
const testB = { processor_id: 'ccprocessorb', proof_reference: 'DT-20261217-NMI-1376550-8548095' };
// TEST routing only. Processor A carries three separate logical destinations.
// Never use its total as evidence of separate Champion Youth or Champion Kids MIDs.
const pinned = { online: testA, youth: testA, kids: testA, 'sowgo-outreach': testB };
const destinations = {
  online: [prefix+'31','Online'],
  youth: [prefix+'32','Champion Youth'],
  kids: [prefix+'33','Champion Kids'],
  'sowgo-outreach': [prefix+'34','SowGo Outreach'],
};
const currencies = ['USD', 'CAD'];
const processorIds = [testA.processor_id, testB.processor_id];
const funds = new Map([...labels, 'online-b', 'online-c'].map((code, i) => [
  prefix + (41 + i), { code, name: code, designation: labels[i] ?? 'online' },
]));
// General Fund has its own identity and receipt label on the shared church route.
funds.set(prefix + '47', {
  code: '8a7f8c3e-01b5-455d-87f6-fc6c0d1d8e0a', name: 'Where Most Needed', designation: 'online',
});
// The accounting assignments are independent of checkout and the ledger export.
// Retain the old kids/youth report keys and IDs. General Offering is a separate
// record, never an alias for either Where Most Needed or the Online route.
for (const [id, accounting_code, code, label, designation] of [
  ['7777a1a0-d6b9-4d6c-91c4-7d50c2b2e432','1211','general-offering','General Offering','online'],
  ['e8578693-9190-45b3-bb37-8ab354393313','1212','tithe','Tithe','online'],
  ['a4de7e43-5ec3-4841-ba3d-0954fbb39f0f','21132','outreach-monthly-partner','SowGo Outreach Monthly Partner','sowgo-outreach'],
  ['c93bd4fe-a42c-4d37-bfa5-e98e3c32e9b1','21131','outreach-one-time-offering','SowGo Outreach One Time','sowgo-outreach'],
  ['7b80c46d-59a8-4b7e-a014-cd2152a92257','1217','guest-minister','Guest Minister','online'],
  [prefix+'43','1214','kids','Champion Kids','kids'],
  [prefix+'42','1215','youth','Champion Youth','youth'],
  ['da98dae1-f618-482c-935d-b963410dd935','4144','st-thomas-mission-trip','St Thomas Missions Payments','sowgo-outreach'],
  ['e792febc-942f-4aca-8c03-6b83e5cb34b3',null,'greece-lebanon-trip','Support for Greece/Lebanon Trip','sowgo-outreach'],
]) {
  funds.set(id, {code, accounting_code, label, name: funds.get(id)?.name ?? label, designation});
}
const fundIds = new Map();
for (const [id, fund] of funds) {
  fundIds.set(fund.code, id);
  if (fund.accounting_code) fundIds.set(fund.accounting_code, id);
}
const maxLines = 9;
function requireValue(ok, reason) {
  if (!ok) throw new Error(reason);
}
function fields(row, names, source) {
  const allowed = names.split(' ');
  requireValue(row && typeof row === 'object' && !Array.isArray(row) &&
    Object.keys(row).length === allowed.length && allowed.every(k => Object.hasOwn(row, k)),
    source + ' has missing or unexpected fields');
}
function timestamp(v) {
  requireValue(typeof v === 'string' && Number.isFinite(Date.parse(v)) &&
    new Date(v).toISOString() === v, 'Use UTC timestamps with milliseconds and Z');
  return v;
}
function money(v, signed = false) {
  requireValue(typeof v === 'string' && (signed ? /^-?[1-9]\d{0,12}$/ : /^[1-9]\d{0,12}$/).test(v),
    'Expected nonzero integer-cent strings');
  return BigInt(v);
}
function index(rows, name) {
  const records = new Map();
  for (const row of rows) {
    requireValue(typeof row.id === 'string' && row.id.length > 0 && !records.has(row.id), name + ' has duplicate or missing IDs');
    records.set(row.id, row);
  }
  return records;
}
const sum = rows => rows.reduce((v, x) => v + BigInt(x.amount_minor), 0n);
const signature = lines => lines.map(line => JSON.stringify([
  line.currency ?? 'USD', line.fund_id, line.processor_id, line.proof_reference, line.amount_minor, line.result, line.refund_minor,
])).sort().join('|');

function reference(value, mode) {
  requireValue(typeof value === 'string' && /^[A-Za-z0-9][A-Za-z0-9._:-]{0,119}$/.test(value) &&
    !/^\d{13,19}$/.test(value), 'Invalid opaque identifier');
  if (mode === 'nmi_test') requireValue(!/^(synthetic|mock|fixture|pending|gp_tx_|gp_refund_)/i.test(value),
    'Fixture or placeholder in TEST evidence');
}

// This is the per-designation checkout in main. Shared routes still have distinct order IDs.
export function makePlan(routes, start, end, mode = 'nmi_test', matrix) {
  requireValue(['synthetic_fixture','nmi_test'].includes(mode), 'Invalid plan mode');
  requireValue(timestamp(start) < timestamp(end), 'Invalid UTC window');
  fields(routes, labels.join(' '), 'Route proofs');
  for (const label of labels) {
    const route = routes[label];
    fields(route, 'processor_id proof_reference', 'Route');
    requireValue(route.processor_id === pinned[label].processor_id &&
      route.proof_reference === pinned[label].proof_reference, 'Wrong TEST processor or proof for ' + label);
  }
  function line(no, amount, result = 'sale', refund = 0) {
    const fund_id = prefix + no;
    return { fund_id, ...pinned[funds.get(fund_id).designation],
      amount_minor: String(amount), result, refund_minor: String(refund) };
  }
  const scope = { mode, merchant_id: merchant, start_at: start, end_at: end, organization_id: org, form_id: form };
  // An independent pre-run matrix permits different TEST runs without loosening
  // the original pinned plan. Only fund codes may select the reviewed routes.
  if (matrix !== undefined) {
    requireValue(Array.isArray(matrix) && matrix.length > 0, 'Missing checkout matrix');
    const checkouts = matrix.map(order => {
      fields(order, 'currency lines', 'Expected checkout');
      requireValue(currencies.includes(order.currency) && Array.isArray(order.lines) &&
        order.lines.length > 0 && order.lines.length <= maxLines, 'Invalid checkout currency or lines');
      const seen = new Set();
      return order.lines.map(row => {
        fields(row, 'fund amount_minor result refund_minor', 'Expected line');
        const fund_id = fundIds.get(row.fund);
        requireValue(fund_id && !seen.has(fund_id), 'Unknown or duplicate fund in checkout');
        seen.add(fund_id);
        const {designation} = funds.get(fund_id);
        const amount = money(row.amount_minor);
        const refund = row.refund_minor === '0' ? 0n : money(row.refund_minor);
        requireValue(['sale','decline','void'].includes(row.result) && refund <= amount &&
          (row.result === 'sale' || !refund) && (row.result !== 'void' || order.lines.length === 1),
          'Invalid outcome or adjustment in checkout matrix');
        return { fund_id, ...pinned[designation], currency: order.currency,
          amount_minor: row.amount_minor, result: row.result, refund_minor: row.refund_minor };
      });
    });
    return { ...scope, checkouts };
  }
  // Preserve the original four-checkout USD plan and its exact wire format.
  return { ...scope, checkouts: [
    [line(41,731)],
    [line(41,1101), line(42,1202,'sale',1202), line(43,1303), line(44,1404)],
    [line(41,2104), line(43,75,'decline'), line(44,2306)],
    [line(41,5000), line(45,5000), line(46,5000)],
  ] };
}

export async function exportSql(plan) {
  requireValue(plan.merchant_id === merchant && plan.organization_id === org && plan.form_id === form &&
    timestamp(plan.start_at) < timestamp(plan.end_at), 'Wrong target or invalid window');
  const sql = await readFile(new URL('reconcile-ledger.sql', import.meta.url), 'utf8');
  // timestamp() accepts only Date.toISOString output, never arbitrary SQL strings.
  return sql.replace('null::timestamptz', "'" + plan.start_at + "'::timestamptz")
    .replace('null::timestamptz', "'" + plan.end_at + "'::timestamptz");
}

export function reconcile(plan, gateway, ledger, matrix) {
  const header = 'mode merchant_id start_at end_at';
  fields(plan, header + ' organization_id form_id checkouts', 'Plan');
  fields(gateway, header + ' test_mode complete events', 'Gateway');
  fields(ledger, 'merchant_id start_at end_at organization_id gateway_id complete sessions legs attempts movements', 'Ledger');
  requireValue(['synthetic_fixture', 'nmi_test'].includes(plan.mode) && gateway.mode === plan.mode &&
    gateway.test_mode === true && ledger.gateway_id === gatewayId &&
    [plan, gateway, ledger].every(x => x.merchant_id === merchant), 'Expected only TEST 1376550 and the designated sandbox gateway');
  requireValue(plan.organization_id === org && plan.form_id === form && plan.organization_id === ledger.organization_id && gateway.complete === true && ledger.complete === true,
    'Wrong organization or incomplete exports');
  requireValue(timestamp(plan.start_at) < timestamp(plan.end_at) &&
    [gateway, ledger].every(x => x.start_at === plan.start_at && x.end_at === plan.end_at),
    'The UTC windows differ or are empty');
  if (plan.mode === 'nmi_test') requireValue(Date.parse(plan.end_at) <= Date.now(), 'The TEST evidence window is still open');
  const ref = value => reference(value, plan.mode);
  ref(plan.organization_id);
  ref(plan.form_id);
  const { sessions, legs, attempts, movements } = ledger;
  for (const rows of [plan.checkouts, gateway.events, sessions, legs, attempts, movements])
    requireValue(Array.isArray(rows), 'Expected arrays for plan and both exports');
  requireValue(plan.checkouts.length > 0 && gateway.events.length > 0 && legs.length > 0, 'Empty run');
  for (const lines of plan.checkouts) {
    requireValue(Array.isArray(lines) && lines.length > 0 && lines.length <= maxLines, 'Invalid planned checkout size');
    for (const row of lines) {
      fields(row, 'fund_id processor_id proof_reference amount_minor result refund_minor' +
        (matrix === undefined ? '' : ' currency'), 'Planned designation');
      if (matrix !== undefined) requireValue(currencies.includes(row.currency) &&
        row.currency === lines[0].currency, 'Invalid or mixed planned checkout currency');
      [row.fund_id, row.processor_id, row.proof_reference].forEach(ref);
      const amount = money(row.amount_minor);
      const refund = row.refund_minor === '0' ? 0n : money(row.refund_minor);
      requireValue(['sale','decline','void'].includes(row.result) && refund <= amount &&
        (row.result === 'sale' || !refund), 'Invalid planned result');
    }
  }
  const issues = [];
  const check = (ok, message) => { if (!ok) issues.push(message); };
  // An edited plan must not make a missing checkout or refund disappear from both sources.
  const expected = makePlan(pinned, plan.start_at, plan.end_at, plan.mode, matrix);
  check(JSON.stringify(plan.checkouts.map(signature).sort()) === JSON.stringify(expected.checkouts.map(signature).sort()),
    'Plan differs from the independent checkout matrix');
  const byOrder = new Map(), byRefund = new Map(), byVoid = new Map(), eventIds = new Set();
  const inWindow = at => timestamp(at) >= plan.start_at && at < plan.end_at;
  for (const [i, row] of gateway.events.entries()) {
    fields(row, 'kind event_id transaction_id order_id processor_id currency amount_minor posted_at', 'Gateway event');
    requireValue(['settled_sale','settled_refund','decline','authorized','voided'].includes(row.kind), 'Pending or unsupported gateway result');
    requireValue(currencies.includes(row.currency) && inWindow(row.posted_at), 'Out-of-window or unsupported currency at gateway');
    money(row.amount_minor);
    ref(row.processor_id);
    check(processorIds.includes(row.processor_id), 'Unexpected TEST processor at gateway row ' + (i + 1));
    const refund = row.kind === 'settled_refund';
    if (row.kind !== 'decline' || row.event_id !== null) {
      [row.event_id, row.transaction_id].forEach(ref);
      // NMI can use the original authorization ID for its void result. Reserve
      // that ID on the authorization, and enforce one void per original below.
      if (row.kind !== 'voided' || row.event_id !== row.transaction_id) {
        requireValue(!eventIds.has(row.event_id), 'Duplicate gateway event');
        eventIds.add(row.event_id);
      }
    }
    if (row.kind === 'voided') {
      requireValue(row.order_id === null && !byVoid.has(row.transaction_id),
        'Void requires one outcome per original authorization');
      byVoid.set(row.transaction_id, { ...row, row: i + 1 });
    } else if (refund) {
      requireValue(row.order_id === null && row.transaction_id !== row.event_id, 'Separate posted refund and original IDs required');
      byRefund.set(row.event_id, { ...row, row: i + 1 });
    } else {
      ref(row.order_id);
      requireValue(row.event_id === row.transaction_id && !byOrder.has(row.order_id),
        'Repeated order ID or inconsistent sale ID');
      byOrder.set(row.order_id, { ...row, row: i + 1 });
    }
  }
  const sessionsById = index(sessions, 'Sessions'), legsById = index(legs, 'Legs');
  index(movements, 'Ledger entries');
  index(attempts, 'Attempts');
  for (const x of movements) {
    fields(x, 'id session_id leg_id line_id original_id kind fund_id currency amount_minor valid', 'Movement');
    const l = legsById.get(x.leg_id);
    check(l && x.valid === true && x.currency === l.currency && l.session_id === x.session_id && l.fund_id === x.fund_id,
      'Orphan, wrong route, currency, fund or posting window in ledger');
    const amount = money(x.amount_minor, true);
    check((x.kind === 'gift' && amount > 0n) || (x.kind === 'refund' && amount < 0n), 'Unexpected ledger kind or sign');
  }
  for (const a of attempts) {
    fields(a, 'id leg_id operation state amount_minor provider_reference refund_reference confirmed', 'Attempt');
    money(a.amount_minor);
    check(legsById.has(a.leg_id) && a.confirmed === true && ['sale','refund','authorize','void'].includes(a.operation),
      'Orphan, unresolved or unsupported operation');
  }
  const observed = new Map(sessions.map(s => [s.id, []]));
  const lineIds = new Set();
  // NMI has transaction and order IDs, not GP fund IDs. Allocate only after
  // matching each order and refund; never group equal amounts on a processor.
  const assigned = [];
  for (const [i, l] of legs.entries()) {
    fields(l, 'id session_id currency status amount_minor provider_reference line_id fund_id processor_id proof_reference route_ok', 'Leg');
    const label = 'Leg ' + (i + 1) + ' ';
    const binding = pinned[funds.get(l.fund_id)?.designation];
    check(binding && l.processor_id === binding.processor_id && l.proof_reference === binding.proof_reference,
      label + 'does not match its TEST designation binding');
    const amount = money(l.amount_minor);
    const entries = movements.filter(x => x.leg_id === l.id);
    const gifts = entries.filter(x => x.kind === 'gift');
    const refunds = entries.filter(x => x.kind === 'refund');
    const refunded = -sum(refunds);
    const ops = attempts.filter(x => x.leg_id === l.id);
    const declined = l.status === 'failed', voided = l.status === 'voided';
    const initial = ops.filter(x => x.operation === 'sale' || x.operation === 'authorize');
    const adjustments = ops.filter(x => x.operation === 'refund');
    const voids = ops.filter(x => x.operation === 'void');
    const session = sessionsById.get(l.session_id);
    check(session && l.route_ok === true && currencies.includes(l.currency) && l.currency === session.currency &&
      l.line_id && !lineIds.has(l.line_id), label + 'has an invalid line, session, route or currency');
    lineIds.add(l.line_id);
    const first = initial[0];
    check(initial.length === 1 && first.operation === (voided ? 'authorize' : 'sale') &&
      first.state === (declined ? 'failed' : 'completed') && first.refund_reference === null &&
      first.amount_minor === l.amount_minor && first.provider_reference === l.provider_reference,
      label + 'requires one matching final sale or authorization attempt');
    const sale = byOrder.get(first?.id);
    const kind = voided ? 'authorized' : declined ? 'decline' : 'settled_sale';
    const saleMatches = sale && sale.kind === kind && sale.currency === l.currency &&
      sale.amount_minor === l.amount_minor && sale.processor_id === l.processor_id &&
      (declined && l.provider_reference === null || sale.transaction_id === l.provider_reference);
    check(saleMatches, label + 'differs from the gateway order, transaction, currency, amount, route or outcome');
    if (saleMatches) assigned.push({ ...sale, fund_id: l.fund_id });
    if (sale) byOrder.delete(sale.order_id);
    if (voided) {
      // The platform records an approved void as an adjustment, never as a
      // negative gift. Verify its outcome and the original authorization.
      const event = byVoid.get(l.provider_reference);
      const adjustment = voids[0];
      const matches = saleMatches && event && event.posted_at >= sale.posted_at &&
        event.currency === l.currency && event.processor_id === l.processor_id &&
        event.amount_minor === l.amount_minor && voids.length === 1 && ops.length === 2 &&
        adjustment.state === 'completed' && adjustment.amount_minor === l.amount_minor &&
        adjustment.provider_reference === event.event_id && adjustment.refund_reference === event.event_id;
      check(matches, label + 'requires a matching full void after authorization');
      check(entries.length === 0, label + 'posted despite void');
      if (matches) assigned.push({ ...event, fund_id: l.fund_id });
      byVoid.delete(l.provider_reference);
      observed.get(l.session_id)?.push({ ...l, result: 'void', refund_minor: '0' });
      continue;
    }
    check(voids.length === 0, label + 'has an unexpected void attempt');
    if (declined) {
      check(entries.length === 0, label + 'posted despite decline');
    } else {
      check(gifts.length === 1 && gifts[0].line_id === l.line_id && gifts[0].amount_minor === l.amount_minor &&
        gifts[0].original_id === null, label + 'requires one exact gift');
      check(refunded <= amount && (refunded === 0n ? l.status === 'settled' :
        l.status === (refunded === amount ? 'refunded' : 'partially_refunded')), label + 'has inconsistent status or refund total');
    }
    const credits = refunds.map(x => (-BigInt(x.amount_minor)).toString()).sort();
    check(refunds.every(x => gifts[0] && x.original_id === gifts[0].id && x.line_id === null) &&
      JSON.stringify(credits) === JSON.stringify(adjustments.map(x => x.amount_minor).sort()),
      label + 'refund entries do not reverse the original gift exactly');
    for (const adj of adjustments) {
      const event = byRefund.get(adj.refund_reference);
      const refundMatches = event && saleMatches && !declined && event.posted_at >= sale.posted_at &&
        adj.state === 'completed' && adj.refund_reference === adj.provider_reference &&
        event.transaction_id === l.provider_reference && event.currency === l.currency && event.processor_id === l.processor_id &&
        event.amount_minor === adj.amount_minor;
      check(refundMatches, label + 'has a missing or mismatched posted refund');
      if (refundMatches) assigned.push({ ...event, fund_id: l.fund_id });
      if (event) byRefund.delete(adj.refund_reference);
    }
    observed.get(l.session_id)?.push({ ...l, result: declined ? 'decline' : 'sale', refund_minor: String(refunded) });
  }
  for (const row of [...byOrder.values(), ...byRefund.values(), ...byVoid.values()]) issues.push('Unmatched gateway row ' + row.row);
  for (const s of sessions) {
    fields(s, 'id form_id currency status intended_minor closed', 'Session');
    const lines = observed.get(s.id);
    const successes = lines.filter(line => line.result === 'sale').length;
    // Authorize and void never call giving_post_session. Only their single,
    // fully verified leg can leave a financially closed session pending.
    const voidOnly = lines.length === 1 && lines[0].result === 'void';
    const expectedStatus = voidOnly ? 'pending' :
      !successes ? 'failed' : successes === lines.length ? 'completed' : 'partially_completed';
    check(s.closed === true && s.form_id === plan.form_id && currencies.includes(s.currency) &&
      s.intended_minor === String(sum(lines)) && s.status === expectedStatus,
      'Checkout form, total, coverage or final state differs');
  }
  check(JSON.stringify(plan.checkouts.map(signature).sort()) === JSON.stringify([...observed.values()].map(signature).sort()),
    'Observed allocations, checkout grouping, outcomes or refunds differ from the pre-run plan');

  // Count voids against approved operations. Neither authorizations nor
  // voids are ledger movements, and neither affects settled principal.
  const voidOps = attempts.filter(a => a.operation === 'void').map(a => ({
    amount_minor: a.amount_minor, fund_id: legsById.get(a.leg_id)?.fund_id,
    currency: legsById.get(a.leg_id)?.currency, processor_id: legsById.get(a.leg_id)?.processor_id,
  }));
  check(assigned.length === gateway.events.length, 'Gateway events could not all be assigned to unique designation legs');

  function summarize(currency, name, events, rows, operations) {
    const sales = events.filter(e => e.kind === 'settled_sale');
    const refunds = events.filter(e => e.kind === 'settled_refund');
    const voids = events.filter(e => e.kind === 'voided');
    const gifts = rows.filter(x => x.kind === 'gift');
    const reversals = rows.filter(x => x.kind === 'refund');
    const gross = sum(sales), credit = sum(refunds), canceled = sum(voids);
    const posted = sum(gifts), reversed = -sum(reversals), platformVoids = sum(operations);
    check(gross === posted && credit === reversed && canceled === platformVoids &&
      sales.length === gifts.length && refunds.length === reversals.length && voids.length === operations.length,
      currency + ' ' + name + ' sale, refund or void counts or totals differ');
    return { name, currency, sales: sales.length, refunds: refunds.length, voids: voids.length,
      ledger_gift_count: gifts.length, ledger_refund_count: reversals.length, platform_void_count: operations.length,
      declines: events.filter(e => e.kind === 'decline').length,
      gateway_sales: String(gross), ledger_gifts: String(posted), gateway_refunds: String(credit),
      ledger_refunds: String(reversed), gateway_voids: String(canceled), platform_voids: String(platformVoids),
      gateway_principal: String(gross - credit), ledger_principal: String(posted - reversed),
      sale_difference: String(posted - gross), refund_difference: String(reversed - credit),
      void_difference: String(platformVoids - canceled),
      difference: String(posted - reversed - gross + credit) };
  }
  function breakdown(currency) {
    const inCurrency = x => x.currency === currency;
    const events = gateway.events.filter(inCurrency);
    const matched = assigned.filter(inCurrency);
    const rows = movements.filter(inCurrency);
    const operations = voidOps.filter(inCurrency);
    const group = (name, member) => summarize(currency, name, matched.filter(member),
      rows.filter(member), operations.filter(member));
    const processors = processorIds.map(id => summarize(currency, id,
      events.filter(e => e.processor_id === id), rows.filter(x => legsById.get(x.leg_id)?.processor_id === id),
      operations.filter(x => x.processor_id === id)));
    const designations = labels.map(name => ({
      ...group(name, x => funds.get(x.fund_id)?.designation === name), processor_id: pinned[name].processor_id,
      destination_id: destinations[name][0], designation: destinations[name][1],
    }));
    const byFund = [...funds].map(([id, {name, label, accounting_code, designation}]) => ({
      ...group(name, x => x.fund_id === id), fund_id:id, label:label ?? name, accounting_code:accounting_code ?? null,
      destination_id: destinations[designation][0], designation: destinations[designation][1],
      processor_id: pinned[designation].processor_id,
    }));
    return { totals: summarize(currency, 'all', events, rows, operations), processors, designations, funds: byFund };
  }
  const used = currencies.filter(c => gateway.events.some(e => e.currency === c) || legs.some(l => l.currency === c));
  const by_currency = Object.fromEntries(used.map(c => [c, breakdown(c)]));
  // Preserve the single-currency view, but never emit an aggregate money
  // figure across currencies. Void counts are not a monetary amount.
  const single = used.length === 1 ? { currency: used[0], ...by_currency[used[0]] } : {};
  return { evidence: plan.mode, merchant_id: merchant, start_at: plan.start_at, end_at: plan.end_at,
    status: issues.length ? 'HOLD' : 'MATCH', unit: 'cents', checkouts: sessions.length,
    legs: legs.length, declines: legs.filter(x => x.status === 'failed').length, ledger_entries: movements.length,
    voids: issues.length ? null : voidOps.length, ...single, by_currency, issues };
}

async function readJson(path) {
  try { return JSON.parse(await readFile(path, 'utf8')); }
  catch { throw new Error('Unreadable or invalid JSON input'); }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const args = process.argv.slice(2);
    if (args[0] === '--plan' && [4,5].includes(args.length)) {
      const routes = await readJson(args[1]);
      console.log(JSON.stringify(makePlan(routes, args[2], args[3], 'nmi_test', args[4] && await readJson(args[4])), null, 2));
    } else if (args[0] === '--sql' && args.length === 2) {
      console.log(await exportSql(await readJson(args[1])));
    } else {
      requireValue([3,4].includes(args.length), 'Usage: node reconcile.mjs plan.json gateway.json ledger.json [matrix.json]');
      const [plan, gateway, data, matrix] = await Promise.all(args.map(readJson));
      const ledger = Array.isArray(data) && data.length === 1 ? data[0]?.ledger : data;
      const report = reconcile(plan, gateway, ledger, matrix);
      console.log(JSON.stringify(report, null, 2));
      process.exitCode = report.status === 'MATCH' ? 0 : 1;
    }
  } catch (error) {
    console.error('HOLD. ' + (error instanceof TypeError ? 'Malformed evidence' : error.message));
    process.exitCode = 2;
  }
}
