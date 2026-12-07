import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { after, before, test } from 'node:test';
import { PGlite } from '@electric-sql/pglite';
import { createFakeGpGivingProcessor, GpGivingProcessorError } from '../../supabase/functions/_shared/payments/gp-giving-processor.mjs';
import {
  createGpGivingLedger, createGpGivingLedgerStore,
} from '../../supabase/functions/_shared/giving/gp-giving-ledger.mjs';
import { f, fixtureSQL } from './giving-fixture.mjs';
import { localPostgres } from './local-postgres.mjs';
import { gpGivingOrder, nmiMigrationOrder } from './migration-order.mjs';

const db = process.env.TEST_NATIVE_PG === '1' ? await localPostgres() : new PGlite();
const load = async (path) => db.exec(await readFile(new URL(path, import.meta.url), 'utf8'));
function makeStore(connection) {
  const rpc = async (action, organizationId, payload) => {
    const result = await connection.query(
      'select public.gp_giving_ledger($1, $2, $3) as value', [action, organizationId, payload],
    );
    return result.rows[0].value;
  };
  const receiptRpc = async (action, organizationId, payload) => {
    const result = await connection.query(
      'select public.gp_giving_receipt($1, $2, $3) as value', [action, organizationId, payload],
    );
    return result.rows[0].value;
  };
  return createGpGivingLedgerStore({ rpc, receiptRpc });
}
const store = makeStore(db);
const makeLedger = (processor = createFakeGpGivingProcessor()) => createGpGivingLedger({ store, processor });
const identity = { organizationId: f.org, personId: f.person };
const checkoutIntent = (requestKey, changes = {}) => ({
  ...identity,
  householdId: f.household,
  requestKey,
  source: 'web',
  designations: [
    { fundId: f.mainFund, amountCents: 1000 },
    { fundId: f.youthFund, amountCents: 250 },
  ],
  ...changes,
});
const enroll = async (processor, key = 'fixture-vault') => {
  const result = await processor.enrollVault({ cardToken: 'gp-test-card:approved', idempotencyKey: key });
  return result.vaultReference;
};
const prepare = async (ledger, key, changes) => {
  const pending = await ledger.createCheckout(checkoutIntent(key, changes));
  return { pending, session: { ...identity, checkoutId: pending.id } };
};
const roles = ['anon', 'authenticated', 'service_role'];
const makeOrderReference = (digit) => `GP${digit.repeat(60)}`;
const claimNmiIntent = async (connection, org, gateway, key, reference, operation = 'enroll', processor = null) => (
  (await connection.query(`select public.gp_giving_claim_nmi_sandbox_intent(
    $1, $2, $3, $4, $5, $6) as claimed`, [org, gateway, operation, key, reference, processor])).rows[0].claimed
);

before(async () => {
  await load('fixtures/supabase-test-bootstrap.sql');
  await load('../../supabase/bootstrap/automatic-rls.sql');
  for (const migration of [...nmiMigrationOrder, ...gpGivingOrder]) {
    await load('../../supabase/migrations/' + migration);
  }
  await db.exec(fixtureSQL);
  await db.query('update public.giving_funds set is_public = true where organization_id = $1', [f.org]);
});
after(() => db.close());

test('only sandbox NMI funds with configured MIDs are selectable', async () => {
  const ledger = makeLedger();
  const funds = await ledger.listFunds({ organizationId: f.org });
  assert.deepEqual(funds.map(({ id }) => id).sort(), [f.parent, f.mainFund, f.youthFund].sort());
  assert.ok(funds.every((fund) => fund.currency === 'USD' && !('mid' in fund)));
  assert.deepEqual(await ledger.listFunds({ organizationId: f.other }), []);
  await db.query('update public.giving_funds set is_public = false where id = $1', [f.youthFund]);
  try {
    const publicFunds = await ledger.listFunds({ organizationId: f.org });
    assert.ok(publicFunds.every(({ id }) => id !== f.youthFund));
    await assert.rejects(ledger.createCheckout(checkoutIntent('private-fund')), { code: '22023' });
  } finally {
    await db.query('update public.giving_funds set is_public = true where id = $1', [f.youthFund]);
  }
  await db.query('update public.giving_gateway_accounts set environment = $1 where id = $2', ['live', f.nmi]);
  try {
    assert.deepEqual(await ledger.listFunds({ organizationId: f.org }), []);
  } finally {
    await db.query('update public.giving_gateway_accounts set environment = $1 where id = $2', ['sandbox', f.nmi]);
  }
});

test('checkout takes one pending leg per designation, including duplicate MID designations', async () => {
  const ledger = makeLedger();
  const pending = await ledger.createCheckout(checkoutIntent('three-lines', {
    designations: [
      { fundId: f.mainFund, amountCents: 1000 },
      { fundId: f.mainFund, amountCents: 250 },
      { fundId: f.youthFund, amountCents: 500 },
    ],
  }));
  assert.equal(pending.totalMinor, 1750);
  assert.deepEqual(pending.legs.map(({ state }) => state), ['pending', 'pending', 'pending']);
  const { rows } = await db.query(
    'select mid from private.gp_giving_legs where checkout_id = $1 order by designation_number', [pending.id],
  );
  assert.deepEqual(rows.map(({ mid }) => mid), ['synthetic-mid-main', 'synthetic-mid-main', 'synthetic-mid-youth']);
  assert.ok(pending.legs.every((line) => !('mid' in line) && !('transactionReference' in line)));
});

test('stream attribution must match a leg and is frozen with checkout intent', async () => {
  const ledger = makeLedger();
  const tagged = checkoutIntent('tagged', {
    source: 'watch', streamTag: 'youtube-G2g3MhR7z2w', attributedFundId: f.youthFund,
  });
  const checkout = await ledger.createCheckout(tagged);
  assert.equal(checkout.streamTag, 'youtube-G2g3MhR7z2w');
  assert.equal(checkout.attributedFundId, f.youthFund);
  await assert.rejects(ledger.createCheckout({ ...tagged, attributedFundId: f.mainFund }), { code: '23505' });
  await assert.rejects(ledger.createCheckout({ ...tagged, requestKey: 'mismatched-fund', attributedFundId: f.parent }), {
    code: '22023',
  });
  await assert.rejects(ledger.createCheckout({ ...tagged, requestKey: 'missing-tag', streamTag: null }), { code: '22023' });
});

test('same checkout key replays the frozen leg routing and rejects changed designations', async () => {
  const ledger = makeLedger();
  const intent = checkoutIntent('freeze');
  const checkout = await ledger.createCheckout(intent);
  await db.query('update public.giving_processor_routes set mid_reference = $1 where id = $2', ['changed-mid', f.mainRoute]);
  try {
    assert.deepEqual(await ledger.createCheckout(intent), checkout);
    const result = await db.query('select mid from private.gp_giving_legs where id = $1', [checkout.legs[0].id]);
    assert.equal(result.rows[0].mid, 'synthetic-mid-main');
  } finally {
    await db.query('update public.giving_processor_routes set mid_reference = $1 where id = $2', ['synthetic-mid-main', f.mainRoute]);
  }
  await assert.rejects(ledger.createCheckout({
    ...intent,
    designations: [{ fundId: f.mainFund, amountCents: 1001 }],
  }), { code: '23505' });
});

test('invalid amounts, routes and caller-supplied routing fields are rejected atomically', async () => {
  const ledger = makeLedger();
  for (const line of [
    { fundId: f.anFund, amountCents: 1 },
    { fundId: f.mainFund, amountCents: '100' },
    { fundId: f.mainFund, amountCents: 1.5 },
    { fundId: f.mainFund, amountCents: 0 },
    { fundId: f.mainFund, amountCents: 1_000_000_000_001 },
    { fundId: f.mainFund, amountCents: 10, mid: 'untrusted' },
  ]) {
    const intent = checkoutIntent('invalid', { designations: [{ fundId: f.mainFund, amountCents: 500 }, line] });
    await assert.rejects(ledger.createCheckout(intent), { code: '22023' });
  }
  const result = await db.query("select count(*)::int as count from private.gp_giving_checkouts where request_key = 'invalid'");
  assert.equal(result.rows[0].count, 0);
});

test('another tenant, another giver and wrong household cannot use a checkout', async () => {
  const ledger = makeLedger();
  const { session } = await prepare(ledger, 'tenant');
  await assert.rejects(ledger.getCheckout({ ...session, organizationId: f.other }), { code: '42501' });
  await assert.rejects(ledger.getCheckout({ ...session, personId: f.secondPerson }), { code: '42501' });
  await assert.rejects(ledger.createCheckout(checkoutIntent('foreign', { personId: f.foreignPerson })), { code: '42501' });
  await assert.rejects(ledger.createCheckout(checkoutIntent('foreign-household', { personId: f.secondPerson })), {
    code: '22023',
  });
});

test('direct client calls, superseded claims and raw table access are denied', async () => {
  try {
    for (const role of roles) {
      await db.exec('reset role');
      await db.exec('set role ' + role);
      for (const table of ['gp_giving_checkouts', 'gp_giving_legs', 'gp_giving_submissions', 'gp_giving_nmi_sandbox_intents']) {
        await assert.rejects(db.query('select * from private.' + table), { code: '42501' });
      }
      await assert.rejects(db.query(`select public.gp_giving_claim_nmi_sandbox_intent(
        $1, $2, 'enroll', 'no-account', $3)`, [f.org, f.nmi, makeOrderReference('0')]), { code: '42501' });
      const claim = () => claimNmiIntent(db, f.org, f.nmi, 'no-account', makeOrderReference('0'));
      if (role === 'service_role') {
        assert.ok((await store.listFunds(f.org)).length);
        assert.equal(await claim(), false);
        await assert.rejects(db.query(`select private.gp_giving_claim_nmi_sandbox_intent(
          $1, $2, 'enroll', 'no-account', $3)`, [f.org, f.nmi, makeOrderReference('0')]), { code: '42501' });
      } else {
        await assert.rejects(store.listFunds(f.org), { code: '42501' });
        await assert.rejects(claim(), { code: '42501' });
      }
    }
  } finally {
    await db.exec('reset role');
  }
});

test('NMI sandbox handoff requires a verified account and accepts each intent only once', async () => {
  const gateway = crypto.randomUUID();
  await db.query(`insert into public.giving_gateway_accounts (id, organization_id, provider, label)
    values ($1, $2, 'nmi', 'Synthetic Intent Test')`, [gateway, f.org]);
  await db.query(`insert into private.payments_nmi_accounts (organization_id, gateway_id)
    values ($1, $2)`, [f.org, gateway]);
  const reference = makeOrderReference('1');
  const claim = (connection = db, key = 'handoff', order = reference) => (
    claimNmiIntent(connection, f.org, gateway, key, order)
  );
  assert.equal(await claim(), false);
  await db.query('update private.payments_nmi_accounts set enabled = true where gateway_id = $1', [gateway]);
  assert.equal(await claim(), false);
  await db.query('update private.payments_nmi_accounts set last_verified_at = now() where gateway_id = $1', [gateway]);
  await db.query("update public.giving_gateway_accounts set environment = 'live' where id = $1", [gateway]);
  assert.equal(await claim(), false);
  await db.query("update public.giving_gateway_accounts set environment = 'sandbox' where id = $1", [gateway]);
  assert.equal(await claimNmiIntent(db, f.other, gateway, 'handoff', reference), false);
  assert.equal(await claimNmiIntent(db, f.org, gateway, 'handoff', reference, 'enroll', 'wrong-processor'), false);
  for (const operation of ['charge', 'refund', 'void']) {
    assert.equal(await claimNmiIntent(db, f.org, gateway, 'handoff', reference, operation, 'unfrozen-processor'), false);
  }
  assert.equal(await claim(db, '4111111111111111'), false);
  assert.equal(await claim(db, 'handoff', 'invalid-order'), false);

  const connections = db.connect ? await Promise.all([db.connect(), db.connect()]) : [db, db];
  try {
    await Promise.all([...new Set(connections)].map(connection => connection.query('set role service_role')));
    const claims = await Promise.all(connections.map(connection => claim(connection)));
    assert.equal(claims.filter(claimed => claimed).length, 1);
    assert.equal(await claim(connections[0], 'handoff', makeOrderReference('2')), false);
    assert.equal(await claim(connections[1], 'another-intent'), false);
  } finally {
    await Promise.all([...new Set(connections)].map(connection => connection.query('reset role')));
  }
  const { rows } = await db.query(`select order_reference, octet_length(operation_digest) as digest_bytes
    from private.gp_giving_nmi_sandbox_intents where gateway_id = $1`, [gateway]);
  assert.deepEqual(rows, [{ order_reference: reference, digest_bytes: 32 }]);
});

test('concurrent submissions charge each distinct MID once with one vault', async () => {
  const processor = createFakeGpGivingProcessor();
  const eventFund = crypto.randomUUID();
  await db.query(`insert into public.giving_funds
    (id,organization_id,destination_id,name,code,is_public) values ($1,$2,$3,'Event Fund','event-main',true)`,
  [eventFund, f.org, f.mainDest]);
  const charges = [];
  const recorder = {
    ...processor,
    charge: async (input) => {
      charges.push(input);
      return processor.charge(input);
    },
  };
  const ledger = makeLedger(recorder);
  const { session } = await prepare(ledger, 'concurrent', {
    designations: [
      { fundId: eventFund, amountCents: 5000 },
      { fundId: f.parent, amountCents: 5000 },
      { fundId: f.mainFund, amountCents: 5000 },
      { fundId: f.youthFund, amountCents: 500 },
    ],
  });
  const vaultReference = await enroll(processor);
  const concurrent = db.connect
    ? createGpGivingLedger({ store: makeStore(await db.connect()), processor: recorder })
    : ledger;
  await Promise.all([
    ledger.submitCheckout({ ...session, vaultReference }),
    concurrent.submitCheckout({ ...session, vaultReference }),
  ]);
  const final = await ledger.submitCheckout({ ...session, vaultReference });
  assert.deepEqual(final.legs.map(({ state }) => state), ['submitted', 'submitted', 'submitted', 'submitted']);
  assert.equal(charges.length, 2);
  assert.ok(charges.every((charge) => charge.vaultReference === vaultReference));
  assert.equal(new Set(charges.map(({ idempotencyKey }) => idempotencyKey)).size, 2);
  assert.deepEqual(Object.fromEntries(charges.map(({ mid, amountCents }) => [mid, amountCents])), {
    'synthetic-mid-main': 15000, 'synthetic-mid-youth': 500,
  });
  const [main, second, third, youth] = final.legs;
  for (const allocation of [main, second, third]) {
    assert.equal(allocation.amountMinor, 5000);
    assert.equal(allocation.transactionReference, main.transactionReference);
    assert.equal(allocation.statementDescriptor, main.statementDescriptor);
  }
  assert.notEqual(youth.transactionReference, main.transactionReference);
  const { rows } = await db.query('select count(distinct transaction_reference)::int as count from private.gp_giving_legs where checkout_id = $1', [session.checkoutId]);
  assert.equal(rows[0].count, 2);
  const receipts = [];
  const messaging = { sendEmail: async (message) => { receipts.push(message); } };
  await Promise.all([
    ledger.deliverReceipt(session, 'donor@example.test', messaging),
    concurrent.deliverReceipt(session, 'donor@example.test', messaging),
  ]);
  assert.equal(receipts.length, 1);
  const lines = receipts[0].text.split('\n').filter(line => line.includes('Transaction ID'));
  assert.equal(lines.length, 4);
  final.legs.forEach((allocation, index) => {
    assert.ok(lines[index].startsWith(`${allocation.fundName} · ${allocation.amountMinor === 5000 ? '$50.00' : '$5.00'} · `));
    assert.ok(lines[index].endsWith(`Statement descriptor ${allocation.statementDescriptor} · Transaction ID ${allocation.transactionReference}`));
  });
  const settled = await ledger.settleCheckout(session);
  assert.deepEqual(settled.legs.map(({ state }) => state), ['settled', 'settled', 'settled', 'settled']);
  const refunded = await ledger.refundLeg({ ...session, legId: second.id });
  assert.deepEqual(refunded.legs.map(({ state }) => state), ['settled', 'refunded', 'settled', 'settled']);
  assert.equal(refunded.legs[1].transactionReference, main.transactionReference);
  assert.equal((await processor.status({ transactionReference: main.transactionReference, mid: 'synthetic-mid-main' })).state, 'settled');
});

test('upgrade groups untouched allocations and resumes only the original attempt for an ambiguous MID', async () => {
  const processor = createFakeGpGivingProcessor();
  const ledger = makeLedger(processor);
  const designations = [{ fundId: f.mainFund, amountCents: 5000 }, { fundId: f.parent, amountCents: 5000 }];
  const vaultReference = await enroll(processor);
  const untouched = await prepare(ledger, 'legacy-untouched', { designations });
  await db.query('update private.gp_giving_legs set charge_leg_id = null where checkout_id = $1', [untouched.session.checkoutId]);
  const recovered = await ledger.submitCheckout({ ...untouched.session, vaultReference });
  assert.equal(new Set(recovered.legs.map(({ transactionReference }) => transactionReference)).size, 1);
  assert.ok(recovered.legs.every(({ state }) => state === 'submitted'));

  const attempted = await prepare(ledger, 'legacy-attempted', {
    designations: [...designations, { fundId: f.youthFund, amountCents: 500 }],
  });
  await db.query('update private.gp_giving_legs set charge_leg_id = null where checkout_id = $1', [attempted.session.checkoutId]);
  await db.query(`select private.gp_giving_allocation_ledger('claim', $1, $2)`, [f.org, {
    personId: f.person, checkoutId: attempted.session.checkoutId, legId: attempted.pending.legs[0].id,
    operation: 'charge', vaultReference,
  }]);
  await db.query("update private.gp_giving_submissions set started_at = now() - interval '31 seconds' where leg_id = $1",
    [attempted.pending.legs[0].id]);
  const next = await ledger.submitCheckout({ ...attempted.session, vaultReference });
  assert.deepEqual(next.legs.map(({ state }) => state), ['submitted', 'pending', 'submitted']);
  const claims = await db.query('select leg_id, idempotency_key from private.gp_giving_submissions where leg_id = any($1::uuid[])',
    [attempted.pending.legs.map(({ id }) => id)]);
  assert.deepEqual(Object.fromEntries(claims.rows.map(({ leg_id, idempotency_key }) => [leg_id, idempotency_key])), {
    [attempted.pending.legs[0].id]: `${attempted.pending.legs[0].id}_charge`,
    [attempted.pending.legs[2].id]: `${attempted.pending.legs[2].id}_charge`,
  });
});

test('retry after interrupted final write reuses the original charge and rejects a different vault', async () => {
  const processor = createFakeGpGivingProcessor();
  const vaultReference = await enroll(processor);
  const attempts = [];
  const processorRecorder = {
    ...processor,
    charge: async (input) => {
      const result = await processor.charge(input);
      attempts.push({ key: input.idempotencyKey, reference: result.transactionReference });
      return result;
    },
  };
  const interrupted = createGpGivingLedger({
    store: { ...store, finish: async () => { throw new Error('interrupted database write'); } },
    processor: processorRecorder,
  });
  const { pending, session } = await prepare(interrupted, 'interrupted');
  await assert.rejects(interrupted.submitCheckout({ ...session, vaultReference }), /interrupted database write/);
  const ledger = makeLedger(processorRecorder);
  const otherVault = await enroll(processor, 'replacement-vault');
  await assert.rejects(ledger.submitCheckout({ ...session, vaultReference: otherVault }), { code: '23505' });
  await db.query("update private.gp_giving_submissions set started_at = now() - interval '31 seconds' where leg_id = $1", [pending.legs[0].id]);
  const recovered = await ledger.submitCheckout({ ...session, vaultReference });
  assert.deepEqual(recovered.legs.map(({ state }) => state), ['submitted', 'submitted']);
  assert.deepEqual(attempts[0], attempts[1]);
  const { rows } = await db.query('select status from private.gp_giving_submissions where leg_id = $1', [pending.legs[0].id]);
  assert.deepEqual(rows, [{ status: 'completed' }]);
});

test('one declined designation remains failed while another settles through a new fake instance', async () => {
  const approved = createFakeGpGivingProcessor();
  const declined = createFakeGpGivingProcessor({ chargeScenario: 'declined' });
  const ledger = makeLedger({
    ...approved,
    charge: (operation) => (operation.mid === 'synthetic-mid-main' ? declined : approved).charge(operation),
  });
  const { session } = await prepare(ledger, 'partial');
  assert.deepEqual(
    (await ledger.submitCheckout({ ...session, vaultReference: await enroll(approved) })).legs.map(({ state }) => state),
    ['failed', 'submitted'],
  );
  const fresh = makeLedger();
  const finalized = await fresh.settleCheckout(session);
  assert.deepEqual(finalized.legs.map(({ state }) => state), ['failed', 'settled']);
  assert.deepEqual(await fresh.settleCheckout(session), finalized);
  const { rows } = await db.query('select state, failure_code, settled_at from private.gp_giving_legs where checkout_id = $1 order by designation_number', [session.checkoutId]);
  assert.equal(rows[0].failure_code, 'card_declined');
  assert.equal(rows[0].settled_at, null);
  assert.ok(rows[1].settled_at);
});

test('one unavailable designation stays pending while the next submits and a retry reuses its key', async () => {
  const processor = createFakeGpGivingProcessor();
  const attempts = [];
  const ledger = makeLedger({
    ...processor,
    charge: async (input) => {
      attempts.push(input.idempotencyKey);
      const result = await processor.charge(input);
      if (attempts.length === 1) {
        throw new GpGivingProcessorError('processor_unavailable', 'Fixture response was interrupted.');
      }
      return result;
    },
  });
  const { pending, session } = await prepare(ledger, 'unavailable-leg');
  const vaultReference = await enroll(processor);
  const submit = () => ledger.submitCheckout({ ...session, vaultReference });
  assert.deepEqual((await submit()).legs.map(({ state }) => state), ['pending', 'submitted']);
  assert.equal(attempts.length, 2);
  assert.deepEqual((await submit()).legs.map(({ state }) => state), ['pending', 'submitted']);
  assert.equal(attempts.length, 2);
  await db.query("update private.gp_giving_submissions set started_at = now() - interval '31 seconds' where leg_id = $1", [pending.legs[0].id]);
  assert.deepEqual((await submit()).legs.map(({ state }) => state), ['submitted', 'submitted']);
  assert.deepEqual(attempts, [attempts[0], attempts[1], attempts[0]]);
});

test('status, full-leg refund and void transitions preserve independent designations and processor references', async () => {
  const processor = createFakeGpGivingProcessor();
  const ledger = makeLedger(processor);
  const { pending, session } = await prepare(ledger, 'transitions');
  await ledger.submitCheckout({ ...session, vaultReference: await enroll(processor) });
  const first = { ...session, legId: pending.legs[0].id };
  const second = { ...session, legId: pending.legs[1].id };
  const firstRoute = await store.getLeg(first);
  await processor.settle(firstRoute.transactionReference, firstRoute.mid);
  assert.equal((await ledger.reconcileLeg(first)).legs[0].state, 'settled');
  assert.equal((await ledger.refundLeg(first)).legs[0].state, 'refunded');
  assert.equal((await ledger.refundLeg(first)).legs[0].state, 'refunded');
  assert.deepEqual((await ledger.voidLeg(second)).legs.map(({ state }) => state), ['refunded', 'voided']);

  const { rows } = await db.query(`
    select operation, operation_reference from private.gp_giving_submissions
    where leg_id in ($1, $2) and operation <> 'charge' order by operation
  `, [first.legId, second.legId]);
  assert.match(rows[0].operation_reference, /^gp_refund_/);
  assert.match(rows[1].operation_reference, /^gp_void_/);
});

test('legacy giving sessions and ledger receive no rehearsal records', async () => {
  for (const table of ['giving_sessions', 'giving_transaction_legs', 'giving_ledger']) {
    const { rows } = await db.query('select count(*)::int as count from public.' + table);
    assert.equal(rows[0].count, 0);
  }
});
