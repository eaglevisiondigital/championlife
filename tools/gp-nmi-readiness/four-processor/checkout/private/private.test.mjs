// Socket-only PostgreSQL, throwaway signatures, synthetic transport.
// No HTTP server or browser. All Requests below stay inside this process.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createHash, generateKeyPairSync, randomUUID, sign as seal } from 'node:crypto';
import { fixture, key } from '../fixture.mjs';
import { merchant, origin, project, exampleLines } from '../../plan.mjs';
import { privateName, publicName } from '../../stage.mjs';
import { createIssuer } from './authority.mjs';
import { createRunner } from './runner.mjs';
import { testRefusals } from './refusals.test.mjs';

let external = 0;
globalThis.fetch = async () => {
  external++;
  throw Error('No external I/O');
};
const sha = (data) => createHash('sha256').update(data).digest('hex');
const { privateKey, publicKey: verifier } = generateKeyPairSync('ed25519');
const release = 'a'.repeat(40);
const synthetic = 'offline-' + randomUUID();
const sign = (d) => {
  const payload = JSON.stringify(d);
  return { payload, signature: seal(null, Buffer.from(payload), privateKey).toString('base64url') };
};
const { routing, db, query } = await fixture(process.argv[2]);
const file = (name) => readFile(new URL(name, import.meta.url), 'utf8');
const scalar = async (sql) => (await query(sql))[0].n;
const ticketCount = () => scalar('select count(*) as n from gp_split_test.authorizations');
const count = (table) => scalar('select count(*) as n from gp_split_test.' + table);
let refused = 0;
async function deny(result) {
  const reply = await result;
  assert.equal(reply.status, 403);
  assert.equal(reply.headers.has('set-cookie'), false);
  assert.deepEqual(await reply.json(), { available: false, retry_automatically: false });
  refused++;
}
async function roleQuery(role) {
  const client = await db.connect();
  await client.query('set role ' + role);
  return async (sql, args) => (await client.query(sql, args)).rows;
}
try {
  const review = await file('gate.sql.review');
  await assert.rejects(db.exec(review), /requires reviewed ABC/);
  await db.exec('rollback');
  await db.exec(await file('../../webhook/inbox.sql'));
  // Keep the prior-use check inside an uncommitted test fixture.
  await db.exec('begin; insert into gp_split_test.identifiers values(gen_random_uuid())');
  await assert.rejects(db.exec(review.replace('begin;', '')), /Preserve existing/);
  await db.exec('rollback');
  await db.exec(review);
  await db.exec(
    'create role test_issuer; create role test_runner; create role test_stop;' +
      'grant usage on schema gp_split_private to test_issuer,test_runner,test_stop;' +
      'grant execute on function gp_split_private.issue(jsonb,text,text,jsonb) to test_issuer;' +
      'grant execute on function gp_split_private.step(text,text,text,jsonb) to test_runner;' +
      'grant execute on function gp_split_private.revoke_ticket(uuid) to test_stop;'
  );
  const issue = await roleQuery('test_issuer');
  const run = await roleQuery('test_runner');
  const secondIssuer = await roleQuery('test_issuer');
  const secondRunner = await roleQuery('test_runner');
  const pids = await Promise.all(
    [issue, secondIssuer, run, secondRunner].map(
      async (q) => (await q('select pg_backend_pid() as pid'))[0].pid
    )
  );
  assert.equal(new Set(pids).size, 4);
  const stop = await roleQuery('test_stop');
  const commands = [
    'select gp_split_private.issue(null,null,null,null)',
    'select gp_split_private.step(null,null,null,null)',
    'select gp_split_private.revoke_ticket(null)',
  ];
  let deniedSQL = 0;
  for (const [index, client] of [issue, run, stop].entries()) {
    for (const sql of [
      ...commands.filter((_, i) => i !== index),
      'select * from gp_split_private.bindings',
      'select * from gp_split_test.authorizations',
      'delete from gp_split_test.controls',
      'select gp_split_test.recover(null,null,null,null)',
      'select gp_split_test.claim(null,null)',
    ]) {
      await assert.rejects(client(sql), { code: '42501' });
      deniedSQL++;
    }
  }

  const pinned = Object.values(routing.routes)
    .map((r) => r.processor)
    .sort();
  const processors = Object.fromEntries(
    Object.entries(routing.routes).map(([k, r]) => [
      k,
      {
        ...r,
        active: true,
        queryVerified: true,
        vaultCreate: true,
        currencies: ['USD'],
        reuseFrom: pinned,
      },
    ])
  );
  const stats = { sales: [], lookups: [], reads: 0 };
  let fault;
  // The checkout transport receives strings and parses synthetic Responses.
  // No transport request is forwarded, even for an unexpected operation.
  async function mock(url, { body }) {
    const p = Object.fromEntries(body);
    assert.equal(p.security_key, synthetic);
    assert(['USD', 'CAD'].includes(p.currency ?? 'USD'));
    if (url.endsWith('/transact.php')) {
      assert.equal(p.type, 'sale');
      const tx = String(100000 + stats.sales.length);
      stats.sales.push({
        tx,
        currency: p.currency,
        storageFields: Object.keys(p).filter((k) =>
          /vault|stored_credential|initial_transaction|recurring|subscription/.test(k)
        ),
        processor: p.processor_id,
        amount: p.amount,
        ref: p.orderid,
        token: !!p.payment_token,
        reuse: p.customer_vault_id === 'offline-only',
        initial: p.initial_transaction_id,
      });
      if (fault === 'lost') throw Error('synthetic lost response');
      if (fault === 'hold') await query('update gp_split_test.controls set dispatch_enabled=false');
      return new Response(
        new URLSearchParams({
          response: '1',
          test_mode: '1',
          response_code: '100',
          transactionid: tx,
          ...(p.customer_vault || p.customer_vault_id || fault === 'unexpected-storage'
            ? { customer_vault_id: 'offline-only' }
            : {}),
          orderid: p.orderid,
          processor_id: p.processor_id,
        })
      );
    }
    assert(url.endsWith('/query.php'));
    const sale = stats.sales.find((s) => s.tx === p.transaction_id);
    assert.equal(sale.processor, p.processor_id);
    stats.lookups.push(sale.tx);
    return new Response(
      '<nm_response><transaction><transaction_id>' +
        sale.tx +
        '</transaction_id><order_id>' +
        sale.ref +
        '</order_id><merchant_id>1370202</merchant_id>' +
        '<test_mode>1</test_mode><processor_id>' +
        sale.processor +
        '</processor_id><currency>' + sale.currency + '</currency>' +
        '<condition>complete</condition><action><amount>' +
        sale.amount +
        '</amount>' +
        '<action_type>sale</action_type><success>1</success></action></transaction></nm_response>'
    );
  }
  function scenario(lines = exampleLines(false), lifetime = 55000, onceCurrency) {
    const fromMs = Date.now();
    const d = {
      purpose: onceCurrency ? 'gp-acceptance-once-v1' : 'gp-acceptance-v1',
      project,
      merchant,
      mode: 'test_only',
      release,
      checkout: randomUUID(),
      approval: randomUUID(),
      evidence: randomUUID(),
      handoff: randomUUID(),
      currency: onceCurrency || 'USD',
      lines,
      fromMs,
      untilMs: fromMs + lifetime,
      statusUntilMs: fromMs + 24 * 3600000,
      privatePin: sha(synthetic),
      publicPin: sha(key),
    };
    const context = {
      observedMs: fromMs - 200,
      project,
      merchant,
      release,
      origin,
      supervised: true,
      handoff: d.handoff,
      evidence: d.evidence,
      testMode: true,
      ...(onceCurrency ? { storage: 'single-use-only' } : { vault: 'Active' }),
      currency: d.currency,
      controlRevision: 1,
      checkoutOpen: false,
      disabled: pinned,
      privatePin: d.privatePin,
      publicPin: d.publicPin,
    };
    const options = (role) => ({ routing, release, verifier, attest: async () => ({ role, ...context }) });
    const issuer = createIssuer({ ...options('issuer'), query: issue });
    const makeRunner = (client) =>
      createRunner({
        ...options('runner'),
        query: client,
        fetcher: mock,
        readSecret: async (name) => {
          stats.reads++;
          assert([publicName, privateName].includes(name));
          return name === publicName ? key : synthetic;
        },
      });
    const runner = makeRunner(run);
    const approve = { action: 'reserve', currency: d.currency, consent: onceCurrency ? 'checkout-once-v1' : true, lines };
    const envelope = sign(d);
    async function publish(routes = processors) {
      await query('delete from gp_split_test.controls');
      await query(
        "insert into gp_split_test.controls values ('1370202',to_timestamp($1::bigint/1000.0)," +
          'true,true,true,true,true,true,false,$2,$3)',
        [fromMs - 200, JSON.stringify(routes), d.evidence]
      );
    }
    function request(cookie, body, overrides = {}) {
      return new Request(origin + '/gp-split/checkout', {
        method: 'POST',
        headers: { origin, 'content-type': 'application/json', cookie, ...overrides },
        body: JSON.stringify(body),
      });
    }
    function handle(cookie, body, headers) {
      return runner.handle(envelope, request(cookie, body, headers));
    }
    return { issuer, runner, makeRunner, context, d, options, approve, handle, envelope, publish, request };
  }
  function cookie(reply) {
    assert.equal(reply.status, 204);
    const header = reply.headers.get('set-cookie');
    assert.match(
      header,
      /^__Host-gp-split=[0-9a-f]{64}; Path=\/; Max-Age=[0-9]+; Secure; HttpOnly; SameSite=Strict$/
    );
    assert.equal(reply.headers.get('cache-control'), 'no-store');
    return header.split(';')[0];
  }
  const grant = async (s) => cookie(await s.issuer.issue(s.envelope));
  const reserve = async (s, c) => {
    const r = await s.handle(c, s.approve);
    assert.equal(r.status, 200);
    const body = await r.json();
    assert.equal(body.publicKey, key);
    return { action: 'submit', order: body.order, payment_token: 'fixture-' + randomUUID() };
  };

  const s = scenario();
  // Empty held installation, then Pending Vault with otherwise positive evidence.
  await deny(s.issuer.issue(s.envelope));
  await s.publish();
  for (const change of [
    { vault: 'Pending' },
    { vault: 'Offered' },
    { testMode: false },
    { supervised: false },
    { role: 'runner' },
    { disabled: pinned.slice(1) },
    { checkoutOpen: true },
    { controlRevision: 2 },
    { handoff: randomUUID() },
    { observedMs: Date.now() - 61000 },
    { evidence: randomUUID() },
    { privatePin: sha('other') },
    { publicPin: sha('other') },
    { merchant: '1376550' },
  ]) {
    const before = { ...s.context };
    Object.assign(s.context, change);
    await deny(s.issuer.issue(s.envelope));
    for (const k of Object.keys(change)) delete s.context[k];
    Object.assign(s.context, before);
  }
  for (const change of [
    'test_mode=false',
    'step_zero=false',
    'query_access=false',
    'webhook_verified=false',
    'vault_create=false',
    'dispatch_enabled=false',
    'evidence_id=gen_random_uuid()',
    "observed_at=now()-interval '65 seconds'",
    "observed_at=now()+interval '1 minute'",
    "processors=jsonb_set(processors,'{Online,vaultCreate}','false')",
    "processors=jsonb_set(processors,'{SowGo,reuseFrom}','[]')",
    "processors=jsonb_set(processors,'{Youth,mid}','\"other\"')",
    "processors=jsonb_set(processors,'{Kids,currencies}','[\"CAD\"]')",
  ]) {
    await query('update gp_split_test.controls set ' + change);
    await deny(s.issuer.issue(s.envelope));
    await s.publish();
  }
  const badApprovals = await testRefusals({ issuer: s.issuer, valid: s.d, sign, ticketCount });
  assert.equal(await ticketCount(), 0);
  assert.equal(stats.reads, 0);
  const holdsBeforeIssue = refused;
  const competingIssuer = createIssuer({ ...s.options('issuer'), query: secondIssuer });
  const race = await Promise.all([s.issuer.issue(s.envelope), competingIssuer.issue(s.envelope)]);
  assert.deepEqual(race.map((r) => r.status).sort(), [204, 403]);
  const c = cookie(race.find((r) => r.status === 204));
  await deny(s.issuer.issue(sign({ ...s.d, approval: randomUUID(), checkout: randomUUID() })));
  assert.equal(await ticketCount(), 1);
  const available = { action: 'availability' };
  await deny(s.handle('', available));
  await deny(s.handle(c, available, { origin: 'https://wrong.invalid' }));
  await deny(s.handle(c, { ...s.approve, consent: false }));
  await deny(s.handle(c, { ...s.approve, currency: 'CAD' }));
  await deny(s.handle(c, { ...s.approve, lines: s.d.lines.toReversed() }));
  await deny(s.handle(c, { ...s.approve, processor: '8494014' }));
  const foreign = sign({ ...s.d, approval: randomUUID() });
  await deny(s.runner.handle(foreign, s.request(c, available)));
  assert.equal(await count('orders'), 0);
  assert.equal(stats.reads, 0);
  assert.equal((await (await s.handle(c, available)).json()).available, true);
  const submit = await reserve(s, c);
  await deny(s.handle(c, s.approve));
  await deny(s.handle(c, { ...submit, order: '142b386e-c88e-4e16-b0b5-cc6da822824a' }));
  const competingRunner = s.makeRunner(secondRunner);
  const responses = await Promise.all([
    s.handle(c, submit),
    competingRunner.handle(s.envelope, s.request(c, submit)),
  ]);
  assert(responses.some((r) => r.status === 200));
  const replay = await (await s.handle(c, submit)).json();
  assert.equal(replay.status, 'settled');
  assert.equal(stats.sales.length, 4);
  assert.equal(stats.lookups.length, 4);
  assert.equal(stats.sales.filter((x) => x.token).length, 1);
  assert.equal(stats.sales.filter((x) => x.reuse && x.initial === stats.sales[0].tx).length, 3);
  assert.equal(new Set(stats.sales.map((x) => x.ref)).size, 4);
  assert.equal(await count('consents'), 1);
  assert.equal(await count('starts'), 1);
  const ledger = await query('select * from gp_split_test.ledger where order_id=$1', [submit.order]);
  assert.equal(ledger.length, 4);
  for (const [i, r] of ['Online', 'SowGo', 'Kids', 'Youth'].entries()) {
    const leg = ledger.find((l) => l.code === s.d.lines[i].code);
    assert.equal(leg.transaction_id, stats.sales[i].tx);
    assert.equal(leg.processor, routing.routes[r].processor);
    assert.equal(leg.mid, routing.routes[r].mid);
    assert.equal(leg.amount_minor, s.d.lines[i].amount_minor);
  }
  await stop('select gp_split_private.revoke_ticket($1)', [s.d.checkout]);
  await deny(s.handle(c, submit));
  assert.equal(stats.sales.length, 4);

  const orphan = scenario();
  await orphan.publish();
  const lost = createIssuer({
    ...orphan.options('issuer'),
    query: async (...args) => {
      await issue(...args);
      throw Error('Lost acknowledgement');
    },
  });
  await deny(lost.issue(orphan.envelope));
  await deny(orphan.issuer.issue(orphan.envelope));
  assert.equal(await ticketCount(), 2);
  assert.equal(await count('orders'), 1);

  for (const drift of ['evidence_id=gen_random_uuid()', 'recovery_enabled=true']) {
    const other = scenario();
    await other.publish();
    const session = await grant(other);
    await query('update gp_split_test.controls set ' + drift);
    await deny(other.handle(session, other.approve));
  }
  assert.equal(await count('orders'), 1);
  const heldAfterIssue = scenario();
  await heldAfterIssue.publish();
  const heldCookie = await grant(heldAfterIssue);
  heldAfterIssue.context.vault = 'Pending';
  await deny(heldAfterIssue.handle(heldCookie, heldAfterIssue.approve));
  assert.equal(await count('orders'), 1);
  for (fault of ['lost', 'hold']) {
    const other = scenario();
    await other.publish();
    const session = await grant(other);
    const once = await reserve(other, session);
    const before = stats.sales.length;
    const first = await other.handle(session, once);
    const again = await other.handle(session, once);
    if (fault === 'lost') {
      assert.equal((await first.json()).status, 'review');
      assert.equal((await again.json()).status, 'review');
    } else {
      assert.equal(first.status, 403);
      assert.equal(again.status, 403);
    }
    assert.equal(stats.sales.length, before + 1);
    assert.equal(stats.lookups.length, 4);
    assert.equal(await count('postings'), 4);
  }
  // An expired dispatch window can never start payment. A separate observer
  // can still read the committed order within the explicitly approved status window.
  const short = scenario([{ code: '1211', amount_minor: '500' }], 2000);
  await short.publish();
  const shortSession = await grant(short);
  const delayed = await reserve(short, shortSession);
  await new Promise((resolve) => setTimeout(resolve, short.d.untilMs - Date.now() + 50));
  await deny(short.handle(shortSession, delayed));
  await query('update gp_split_test.controls set recovery_enabled=true');
  const status = 'select gp_split_test.review_permission($1) as permit';
  const [{ permit }] = await query(status, [delayed.order]);
  assert.equal(permit.dispatch, false);
  assert.equal(permit.current, true);
  assert.equal(permit.recovery, true);
  await assert.rejects(run(status, [delayed.order]), { code: '42501' });
  assert.equal(await count('starts'), 3);
  assert.equal(await count('dispatches'), 6);
  assert.equal(await count('webhook_deliveries'), 0);
  assert.equal(await count('webhook_actions'), 0);
  fault = undefined;
  for (const currency of ['USD', 'CAD']) {
    const lines = [{ code: '1211', amount_minor: '500' }];
    const one = scenario(lines, 55000, currency);
    const other = currency === 'USD' ? 'CAD' : 'USD';
    const routes = structuredClone(processors);
    for (const route of Object.values(routes)) {
      route.vaultCreate = false;
      route.reuseFrom = [];
      route.currencies = [currency];
    }
    async function noStorage() {
      await one.publish(routes);
      await query('update gp_split_test.controls set vault_create=false');
    }
    await noStorage();
    for (const change of [
      { currency: other },
      { purpose: 'gp-acceptance-v1' },
      { lines: [...lines, { code: '1215', amount_minor: '100' }] },
      { lines: [{ code: '1212', amount_minor: '500' }] },
      { lines: [{ code: '1211', amount_minor: '501' }] },
      { lines: [{ ...lines[0], frequency: 'monthly' }] },
    ]) await deny(one.issuer.issue(sign({ ...one.d, ...change })));
    for (const change of [
      'test_mode=false', 'step_zero=false', 'query_access=false',
      'webhook_verified=false', 'dispatch_enabled=false',
      "processors=jsonb_set(processors,'{Online,queryVerified}','false')",
      "processors=jsonb_set(processors,'{Online,currencies}','[]')",
    ]) {
      await query('update gp_split_test.controls set ' + change);
      await deny(one.issuer.issue(one.envelope));
      await noStorage();
    }
    const session = await grant(one);
    assert.deepEqual(await (await one.handle(session, available)).json(),
      { available: true, merchant, testMode: true, saveCard: false, currency });
    await deny(one.handle(session, { ...one.approve, consent: true }));
    await deny(one.handle(session, { ...one.approve, currency: other }));
    const first = stats.sales.length, postings = await count('postings');
    const payload = await reserve(one, session);
    const [consent] = await query('select consent_version from gp_split_test.consents where oid=$1', [payload.order]);
    assert.equal(consent.consent_version, 'checkout-once-v1');
    const result = await (await one.handle(session, payload)).json();
    assert.equal(result.status, 'settled');
    assert.deepEqual(await (await one.handle(session, payload)).json(), result);
    assert.equal(stats.sales.length, first + 1);
    assert.equal(await count('postings'), postings + 1);
    const sale = stats.sales[first];
    assert.equal(sale.currency, currency);
    assert.equal(sale.amount, '5.00');
    assert.equal(sale.processor, routing.routes.Online.processor);
    assert.equal(sale.token, true);
    assert.deepEqual(sale.storageFields, []);
    const [{ permit: readBack }] = await query(status, [payload.order]);
    assert.equal(readBack.saveCard, false);
    assert.equal(readBack.current, true);
    await stop('select gp_split_private.revoke_ticket($1)', [one.d.checkout]);
    await deny(one.handle(session, payload));
    console.log('PASS', currency, 'signed 1211 single, no Vault permission or storage, one synthetic posting after replay, 16 refusals');
  }
  // A storage indication on a single-use response is ambiguous. Never retry it.
  fault = 'unexpected-storage';
  const mismatch = scenario([{code:'1211',amount_minor:'500'}], 55000, 'USD');
  await mismatch.publish();
  const last = await grant(mismatch), unexpected = await reserve(mismatch, last);
  const beforeSales = stats.sales.length, beforePostings = await count('postings');
  for (let i=0;i<2;i++) assert.equal((await (await mismatch.handle(last, unexpected)).json()).status, 'review');
  assert.equal(stats.sales.length, beforeSales+1);
  assert.equal(await count('postings'), beforePostings);
  console.log('PASS unexpected storage response held, no second dispatch and no posting');
  assert.equal(external, 0);
  console.log(
    JSON.stringify({
      result: 'PASS',
      scope: 'disposable socket PostgreSQL, synthetic transport',
      deniedSQL,
      badApprovals,
      holdsBeforeIssue,
      otherRefusals: refused - holdsBeforeIssue,
      distinctRaceConnections: pids.length,
      expiredDispatchHeld: true,
      separateStatusWindow: true,
      successfulIssuesInRace: 1,
      committedWithoutCookie: 1,
      reissuedAfterLoss: 0,
      happyPath: { funds: 4, processors: 4, tokenUses: 1, vaultUses: 3, syntheticPostings: 4 },
      interrupted: 2,
      extraDispatches: 0,
      extraPostings: 0,
      externalRequests: external,
    })
  );
} finally {
  await db.close();
}
