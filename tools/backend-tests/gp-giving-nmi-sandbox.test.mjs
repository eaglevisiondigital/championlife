import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { PGlite } from '@electric-sql/pglite';
import { createGpGivingLedger, createGpGivingLedgerStore } from '../../supabase/functions/_shared/giving/gp-giving-ledger.mjs';
import { GP_NMI_SANDBOX_PROJECT, createNmiSandboxGpGivingProcessor } from '../../supabase/functions/_shared/payments/gp-giving-nmi-sandbox.mjs';
import { f, fixtureSQL, id } from './giving-fixture.mjs';
import { localPostgres } from './local-postgres.mjs';
import { gpGivingOrder, nmiMigrationOrder } from './migration-order.mjs';

const scope = {
  provider: 'nmi', environment: 'sandbox', organization_id: f.org,
  gateway_id: f.nmi, currency: 'USD', secret_version: 1,
};
const config = {
  enabled: true, organization_id: f.org, gateway_id: f.nmi, project: GP_NMI_SANDBOX_PROJECT,
  acceptance_pin: { name: 'champion-life-nmi-giving-acceptance', project: GP_NMI_SANDBOX_PROJECT },
};
const routes = [{ mid: '8494014', processor_id: 'nmi-online' }, { mid: '8494076', processor_id: 'nmi-youth' }];
const token = 'selectedTestToken_1';
const providerKey = 'fake_test_only_credential';
const readSecret = name => {
  assert.equal(name, `PAYMENTS_${f.nmi.replaceAll('-', '').toUpperCase()}_SANDBOX_V1`);
  return providerKey;
};
const approved = fields => new Response(new URLSearchParams({ response: '1', response_code: '100', ...fields }));

function claimMemoryJournal() {
  const seen = new Set();
  return async ({ operation, key }) => {
    const intent = `${operation}:${key}`;
    if (seen.has(intent)) return false;
    seen.add(intent);
    return true;
  };
}

function makeProcessor(fetcher, options) {
  return createNmiSandboxGpGivingProcessor({ config, scope, routes, readSecret, fetcher,
    claimIntent: claimMemoryJournal(), ...options });
}

function checkRequest(url, request, path) {
  assert.equal(url, `https://sandbox.nmi.com/api/${path}.php`);
  assert.equal(request.method, 'POST');
  assert.equal(request.redirect, 'error');
  assert.equal(request.headers['Content-Type'], 'application/x-www-form-urlencoded');
  assert.ok(request.signal);
  assert.equal(request.body.get('security_key'), providerKey);
  return Object.fromEntries(request.body);
}

function withoutEnvelope({ security_key, orderid, ...fields }) {
  assert.equal(security_key, providerKey);
  assert.match(orderid, /^GP[a-f0-9]{60}$/);
  return fields;
}

test('vault validate, same-MID consolidation and decline isolation run through the actual GP ledger', async () => {
  const db = process.env.TEST_NATIVE_PG === '1' ? await localPostgres() : new PGlite();
  try {
    const load = async path => db.exec(await readFile(new URL(path, import.meta.url), 'utf8'));
    await load('fixtures/supabase-test-bootstrap.sql');
    await load('../../supabase/bootstrap/automatic-rls.sql');
    for (const migration of [...nmiMigrationOrder, ...gpGivingOrder]) await load(`../../supabase/migrations/${migration}`);
    await db.exec(fixtureSQL);
    await db.query('update public.giving_funds set is_public = true where organization_id = $1', [f.org]);
    await db.query('update public.giving_processor_routes set mid_reference = $1 where id = $2', [routes[0].mid, f.mainRoute]);
    await db.query('update public.giving_processor_routes set mid_reference = $1 where id = $2', [routes[1].mid, f.youthRoute]);
    const anotherSandboxGateway = id(33);
    await db.query("insert into public.giving_gateway_accounts(id, organization_id, provider, label) values ($1, $2, 'nmi', 'Another sandbox account')",
      [anotherSandboxGateway, f.org]);
    await db.query(`insert into private.payments_nmi_accounts(organization_id, gateway_id, enabled, last_verified_at)
      values ($1, $2, true, now()), ($1, $3, true, now())`, [f.org, f.nmi, anotherSandboxGateway]);
    await db.query(`insert into private.payments_nmi_routes
      (organization_id, gateway_id, route_id, processor_id, enabled, verified_at, proof_reference)
      values ($1, $2, $3, $4, true, now(), 'local contract fixture'),
             ($1, $2, $5, $6, true, now(), 'local contract fixture')`,
    [f.org, f.nmi, f.mainRoute, routes[0].processor_id, f.youthRoute, routes[1].processor_id]);

    const requestBodies = [];
    let settlementAmount = '50.00';
    let condition = 'complete';
    let saleReference = 'nmi-sale-12';
    const processor = makeProcessor(async (url, request) => {
      if (url.endsWith('/query.php')) {
        const { transaction_id } = checkRequest(url, request, 'query');
        return queryResponse({ transactionId: transaction_id, processor: routes[0].processor_id,
          condition, amount: settlementAmount });
      }
      const body = checkRequest(url, request, 'transact');
      requestBodies.push(body);
      if (body.type === 'validate') return approved({ customer_vault_id: '543210' });
      if (body.type === 'refund') return approved({ transactionid: 'nmi-refund-13' });
      if (body.type === 'void') return approved({ transactionid: 'nmi-void-14' });
      if (body.processor_id === routes[1].processor_id) {
        return new Response(new URLSearchParams({ response: '2', response_code: '202', transactionid: 'nmi-decline-11' }));
      }
      return approved({ transactionid: saleReference, customer_vault_id: '543210' });
    }, {
      claimIntent: async ({ operation, key, orderReference, processorId }) => {
        const claim = async (gateway, processor) => (await db.query(
          'select public.gp_giving_claim_nmi_sandbox_intent($1, $2, $3, $4, $5, $6) as value',
          [f.org, gateway, operation, key, orderReference, processor],
        )).rows[0].value;
        if (operation !== 'enroll') {
          assert.equal(await claim(f.nmi, 'unverified-processor'), false);
          assert.equal(await claim(anotherSandboxGateway, processorId), false);
        }
        return claim(f.nmi, processorId);
      },
    });
    const store = createGpGivingLedgerStore({ rpc: async (action, org, payload) => (await db.query(
      'select public.gp_giving_ledger($1, $2, $3) as value', [action, org, payload],
    )).rows[0].value });
    const ledger = createGpGivingLedger({ processor, store });
    const identity = { organizationId: f.org, personId: f.person };
    const vault = await processor.enrollVault({ cardToken: token, idempotencyKey: `${f.org}:${f.person}` });
    assert.deepEqual(vault, { vaultReference: 'nmi_vault:543210', state: 'enrolled', preauthorizationAmountCents: 0 });
    const checkout = await ledger.createCheckout({ ...identity, requestKey: 'sandbox-gp-test-1', source: 'web',
      designations: [
        { fundId: f.youthFund, amountCents: 75 },
        { fundId: f.mainFund, amountCents: 5000 },
        { fundId: f.parent, amountCents: 5000 },
        { fundId: f.mainFund, amountCents: 5000 },
      ],
    });
    const submit = () => ledger.submitCheckout({ ...identity, checkoutId: checkout.id, vaultReference: vault.vaultReference });
    const result = await submit();
    await submit();
    assert.deepEqual(requestBodies.map(withoutEnvelope), [
      { type: 'validate', amount: '0.00', currency: 'USD', payment_token: token, customer_vault: 'add_customer' },
      { type: 'sale', amount: '0.75', currency: 'USD', customer_vault_id: '543210', processor_id: 'nmi-youth' },
      { type: 'sale', amount: '150.00', currency: 'USD', customer_vault_id: '543210', processor_id: 'nmi-online' },
    ]);
    assert.deepEqual(result.legs.map(row => [row.amountMinor, row.state, row.transactionReference]), [
      [75, 'failed', 'nmi-decline-11'], [5000, 'submitted', 'nmi-sale-12'],
      [5000, 'submitted', 'nmi-sale-12'], [5000, 'submitted', 'nmi-sale-12'],
    ]);
    const reconciliation = { ...identity, checkoutId: checkout.id, legId: result.legs[2].id };
    await assert.rejects(ledger.reconcileLeg(reconciliation), { code: 'amount_mismatch' });
    assert.deepEqual((await ledger.getCheckout(reconciliation)).legs.map(({ state }) => state),
      ['failed', 'submitted', 'submitted', 'submitted']);
    settlementAmount = '150.00';
    assert.deepEqual((await ledger.reconcileLeg(reconciliation)).legs.map(({ state }) => state),
      ['failed', 'settled', 'settled', 'settled']);
    assert.deepEqual((await ledger.refundLeg(reconciliation)).legs.map(({ state }) => state),
      ['failed', 'settled', 'refunded', 'settled']);
    assert.deepEqual(withoutEnvelope(requestBodies.at(-1)), { type: 'refund', transactionid: 'nmi-sale-12', amount: '50.00' });

    saleReference = 'nmi-sale-15';
    condition = 'pendingsettlement';
    settlementAmount = '50.00';
    const voidCheckout = await ledger.createCheckout({ ...identity, requestKey: 'sandbox-gp-test-void', source: 'web',
      designations: [{ fundId: f.mainFund, amountCents: 5000 }],
    });
    const voided = await ledger.submitCheckout({ ...identity, checkoutId: voidCheckout.id, vaultReference: vault.vaultReference });
    assert.equal((await ledger.voidLeg({ ...identity, checkoutId: voidCheckout.id, legId: voided.legs[0].id })).legs[0].state, 'voided');
    assert.deepEqual(withoutEnvelope(requestBodies.at(-1)), { type: 'void', transactionid: 'nmi-sale-15' });
  } finally { await db.close(); }
});

function queryResponse({ transactionId, processor, condition, amount = '12.02', refunds = '' }) {
  return new Response(`<nm_response><transaction><transaction_id>${transactionId}</transaction_id>` +
    `<processor_id>${processor}</processor_id><currency>USD</currency><amount>${amount}</amount>` +
    `<condition>${condition}</condition>${refunds}</transaction></nm_response>`);
}

test('adjustments verify the original route and preserve the original and adjustment IDs', async () => {
  const writes = [];
  const processor = makeProcessor(async (url, request) => {
    if (url.endsWith('/query.php')) {
      const { transaction_id } = checkRequest(url, request, 'query');
      return queryResponse({ transactionId: transaction_id, processor: transaction_id === 'youth-sale' ? 'nmi-youth' : 'nmi-online',
        condition: transaction_id === 'youth-sale' ? 'complete' : 'pendingsettlement' });
    }
    const body = withoutEnvelope(checkRequest(url, request, 'transact'));
    writes.push(body);
    return approved({ transactionid: body.type === 'refund' ? 'youth-refund' : 'online-void' });
  });
  const refund = { transactionReference: 'youth-sale', mid: routes[1].mid, amountCents: 1202,
    idempotencyKey: 'refund-12', saleAmountCents: 1202 };
  await assert.rejects(processor.refund({ ...refund, mid: routes[0].mid }), { code: 'processor_unavailable' });
  await assert.rejects(processor.refund({ ...refund, saleAmountCents: 1203 }), { code: 'processor_unavailable' });
  await assert.rejects(processor.refund({ ...refund, amountCents: 1203 }), { code: 'invalid_state' });
  assert.deepEqual(await processor.refund(refund), {
    transactionReference: 'youth-sale', refundReference: 'youth-refund', state: 'refunded',
  });
  assert.deepEqual(await processor.void({ transactionReference: 'online-sale', mid: routes[0].mid,
    idempotencyKey: 'void-13', saleAmountCents: 1202 }), {
    transactionReference: 'online-sale', voidReference: 'online-void', state: 'voided',
  });
  assert.deepEqual(writes, [
    { type: 'refund', transactionid: 'youth-sale', amount: '12.02' },
    { type: 'void', transactionid: 'online-sale' },
  ]);
  assert.deepEqual(await processor.status({ transactionReference: 'youth-sale', mid: routes[1].mid }), {
    transactionReference: 'youth-sale', state: 'settled', amountMinor: '1202',
  });
});

test('settlement preserves the exact descriptor only when supplied by the reviewed source', async () => {
  const descriptor = ' TEST CHURCH#ONLINE ';
  const fetcher = async (url, request) => {
    const { transaction_id } = checkRequest(url, request, 'query');
    return queryResponse({ transactionId: transaction_id, processor: 'nmi-online', condition: 'complete' });
  };
  const input = { transactionReference: 'online-sale', mid: routes[0].mid };
  const processor = makeProcessor(fetcher, { readStatementDescriptor: async transaction => {
    assert.equal(transaction.provider_reference, input.transactionReference);
    assert.equal(transaction.processor_id, 'nmi-online');
    return descriptor;
  } });
  assert.deepEqual(await processor.status(input), {
    transactionReference: 'online-sale', state: 'settled', amountMinor: '1202', statementDescriptor: descriptor,
  });
  await assert.rejects(makeProcessor(fetcher, { readStatementDescriptor: () => '\nunsafe' }).status(input),
    { code: 'processor_unavailable' });
});

test('uncertain outcomes do not resend, including when separate workers claim the same intent', async () => {
  const claimIntent = claimMemoryJournal();
  let calls = 0;
  const fetcher = async () => { calls += 1; throw Error('transport rejected a sensitive provider response'); };
  const workers = [makeProcessor(fetcher, { claimIntent }), makeProcessor(fetcher, { claimIntent })];
  const charge = { vaultReference: 'nmi_vault:543210', mid: routes[0].mid, amountCents: 123, idempotencyKey: 'same-sale' };
  const outcomes = await Promise.allSettled(workers.map(worker => worker.charge(charge)));
  assert.equal(calls, 1);
  for (const outcome of outcomes) {
    assert.equal(outcome.status, 'rejected');
    assert.equal(outcome.reason.code, 'processor_unavailable');
    assert.doesNotMatch(outcome.reason.message, /sensitive provider/);
  }
  await assert.rejects(workers[0].charge(charge), { code: 'processor_unavailable' });
  assert.equal(calls, 1);
});

test('production targets, missing sandbox credentials, placeholder routes and card data fail closed', async () => {
  const unused = () => assert.fail('unreviewed payment reached provider or journal');
  assert.throws(() => makeProcessor(unused, { config: { ...config, project: 'https://exdocjbmylgxssanymjk.supabase.co' } }),
    { code: 'configuration_error' });
  assert.throws(() => makeProcessor(unused, { scope: { ...scope, environment: 'live' } }), { code: 'configuration_error' });
  assert.throws(() => makeProcessor(unused, { routes: [{ mid: '8494014', processor_id: 'PENDING_ONLINE' }] }),
    { code: 'configuration_error' });
  const processor = makeProcessor(unused, { claimIntent: unused, readSecret: () => undefined });
  await assert.rejects(processor.enrollVault({ cardToken: token, idempotencyKey: 'held-key' }), { code: 'configuration_error' });
  await assert.rejects(processor.enrollVault({ cardToken: '4111111111111111', idempotencyKey: 'held-key' }), { code: 'invalid_input' });
});

test('a mismatching provider processor ID and a redirect both hold the dispatched intent', async () => {
  const responses = [approved({ transactionid: 'sale-wrong-route', processor_id: 'nmi-youth' }), Response.redirect('https://example.test')];
  const processor = makeProcessor(async (url, request) => {
    checkRequest(url, request, 'transact');
    return responses.shift();
  });
  const charge = { vaultReference: 'nmi_vault:543210', mid: routes[0].mid, amountCents: 123, idempotencyKey: 'wrong-route' };
  await assert.rejects(processor.charge(charge), { code: 'processor_unavailable' });
  await assert.rejects(processor.charge({ ...charge, idempotencyKey: 'redirected-sale' }), { code: 'processor_unavailable' });
  assert.equal(responses.length, 0);
});
