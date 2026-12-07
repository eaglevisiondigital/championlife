import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { reconcile, renderReport } from './reconcile.mjs';

const fixture = JSON.parse(await readFile(new URL('./reconciliation-fixture.json', import.meta.url), 'utf8'));

function groupedOnlineSale() {
  const input = structuredClone(fixture);
  const allocation = input.platform.events[0];
  input.routes[0].additional_designation_ids = ['mock-fund-online-missions'];
  allocation.amount_minor = '231';
  input.platform.events.push({
    ...allocation,
    designation_id: 'mock-fund-online-missions',
    record_reference: 'mock-leg-online-missions-1',
    amount_minor: '500',
  });
  return input;
}

test('renders four exact MID totals and a single settled designation refund', () => {
  const report = reconcile(fixture);
  assert.equal(report.balanced, true);
  assert.deepEqual(report.rows.map((row) => row.gateway.principal), [3936n, 0n, 1303n, 2306n]);
  assert.equal(report.rows[1].gateway.refunds, 1202n);
  assert.deepEqual(report.differences, []);
  const markdown = renderReport(report);
  assert.match(markdown, /SYNTHETIC FIXTURE/);
  assert.match(markdown, /Youth \| mock-mid-youth \| \$12\.02 \| \$12\.02 \| \$12\.02 \| \$12\.02 \| \$0\.00 \| \$0\.00/);
  assert.match(markdown, /Differences\n\n\*\*Zero\./);
});

test('matches one authoritative MID sale against the exact sum of its itemized allocations', () => {
  const input = groupedOnlineSale();
  const report = reconcile(input);
  assert.equal(report.balanced, true);
  assert.equal(report.rows[0].gateway.sales, 3936n);
  assert.equal(report.rows[0].platform.sales, 3936n);

  input.platform.events.at(-1).designation_id = input.routes[0].designation_id;
  assert.equal(reconcile(input).balanced, true, 'distinct records may allocate to the same approved fund');
});

test('shows all allocation records and the exact difference for an unmatched grouped sale amount', () => {
  const input = groupedOnlineSale();
  input.platform.events.at(-1).amount_minor = '499';
  input.platform.events[1].amount_minor = '1102';
  const report = reconcile(input);
  assert.equal(report.balanced, false);
  assert.equal(report.rows[0].differences.sales, 0n);
  assert.equal(report.differences.length, 2);
  assert.match(renderReport(report), /mock-txn-online-1 \| mock-leg-online-1, mock-leg-online-missions-1 \| \$7\.31 \| \$7\.30 \| amount differs/);
});

test('holds for a grouped allocation outside its fund scope and rejects ambiguous route configuration', () => {
  const input = groupedOnlineSale();
  const extraId = input.routes[0].additional_designation_ids.pop();
  const report = reconcile(input);
  assert.equal(report.balanced, false);
  assert.equal(report.differences[0].reason, 'platform designation does not match reviewed route');

  input.routes[0].additional_designation_ids.push(extraId);
  input.routes[1].additional_designation_ids = [extraId];
  assert.throws(() => reconcile(input), /Duplicate route designation_id/);
  input.routes[1].additional_designation_ids = null;
  assert.throws(() => reconcile(input), /Additional designation IDs must be an array/);
});

test('rejects a platform record counted twice within a group or across sales', () => {
  const input = groupedOnlineSale();
  const allocation = input.platform.events.at(-1);
  allocation.record_reference = input.platform.events[0].record_reference;
  assert.throws(() => reconcile(input), /duplicate giving record/);
  allocation.record_reference = input.platform.events[1].record_reference;
  assert.throws(() => reconcile(input), /duplicate giving record/);
});

test('keeps distinct designation refunds tied to the same original sale and rejects duplicate refund events', () => {
  const input = groupedOnlineSale();
  const refunds = [
    { reference: 'mock-refund-online-general', amount: '131', allocation: input.platform.events[0] },
    { reference: 'mock-refund-online-missions', amount: '500', allocation: input.platform.events.at(-1) },
  ];
  for (const { reference, amount, allocation } of refunds) {
    const settlement = { kind: 'refund', event_reference: reference, amount_minor: amount, settled_at: '2026-12-08T21:03:00Z' };
    input.gateway.events.push({ ...input.gateway.events[0], ...settlement });
    input.platform.events.push({ ...allocation, ...settlement });
  }
  const report = reconcile(input);
  assert.equal(report.balanced, true);
  assert.equal(report.rows[0].gateway.refunds, 631n);
  assert.equal(report.rows[0].platform.refunds, 631n);

  input.platform.events.at(-1).event_reference = refunds[0].reference;
  assert.throws(() => reconcile(input), /Platform has a duplicate settlement event/);
});

test('holds for transaction differences that cancel out in the same MID', () => {
  const input = structuredClone(fixture);
  input.platform.events[0].amount_minor = '730';
  input.platform.events[1].amount_minor = '1102';
  const report = reconcile(input);
  assert.equal(report.balanced, false);
  assert.equal(report.rows[0].differences.principal, 0n);
  assert.equal(report.differences.length, 2);
  assert.match(renderReport(report), /HOLD[\s\S]*mock-txn-online-1 \| mock-leg-online-1 \| \$7\.31 \| \$7\.30 \| amount differs/);
});

test('holds for unmatched events, mismapped designations and wrong original transactions', () => {
  const input = structuredClone(fixture);
  input.platform.events[1].mid = 'mock-mid-kids';
  input.platform.events[3].designation_id = 'mock-fund-kids';
  input.platform.events[4].transaction_reference = 'mock-wrong-youth-sale';
  const report = reconcile(input);
  assert.equal(report.balanced, false);
  assert.deepEqual(report.differences.map((row) => row.reason).sort(), [
    'missing from gateway settlement, platform designation does not match reviewed route',
    'missing from platform giving records',
    'original transaction differs',
    'platform designation does not match reviewed route',
  ]);
});

test('holds when both sides omit the requested refund evidence', () => {
  const input = structuredClone(fixture);
  input.platform.events = input.platform.events.filter((row) => row.kind !== 'refund');
  input.gateway.events = input.gateway.events.filter((row) => row.kind !== 'refund');
  const report = reconcile(input);
  assert.equal(report.balanced, false);
  assert.deepEqual(report.missingMovements, ['refund']);
  assert.match(renderReport(report), /Missing settled gateway movements for this run — refund/);
});

test('rejects incomplete coverage, mismatched windows and events on the excluded end boundary', () => {
  const input = structuredClone(fixture);
  input.gateway.complete = false;
  assert.throws(() => reconcile(input), /Gateway coverage is incomplete/);
  input.gateway.complete = true;
  input.platform.covered_mids.pop();
  assert.throws(() => reconcile(input), /Platform must cover all four reviewed routes/);
  input.platform.covered_mids = fixture.platform.covered_mids;
  input.platform.window.end_at = '2026-12-09T00:00:00.001Z';
  assert.throws(() => reconcile(input), /windows differ/);
  input.platform.window.end_at = fixture.platform.window.end_at;
  input.platform.events[0].settled_at = input.platform.window.end_at;
  assert.throws(() => reconcile(input), /outside the settlement window/);
});

test('rejects duplicate events, invalid currency and nonexact amounts', () => {
  const input = structuredClone(fixture);
  input.gateway.events.push(input.gateway.events[0]);
  assert.throws(() => reconcile(input), /duplicate settlement event/);
  input.gateway.events.pop();
  input.gateway.events[0].currency = 'EUR';
  assert.throws(() => reconcile(input), /non-USD settlement event/);
  input.gateway.events[0].currency = 'USD';
  input.gateway.events[0].amount_minor = 731;
  assert.throws(() => reconcile(input), /positive whole-cent strings/);
  input.gateway.events[0].amount_minor = '7.31';
  assert.throws(() => reconcile(input), /positive whole-cent strings/);
});

test('refuses fixture transaction references presented as genuine sandbox evidence', () => {
  assert.throws(
    () => reconcile({ ...fixture, evidence_mode: 'nmi_sandbox' }),
    /fixture transaction IDs in sandbox evidence/,
  );
});
