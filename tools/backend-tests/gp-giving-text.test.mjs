import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { after, before, test } from 'node:test';
import { PGlite } from '@electric-sql/pglite';
import { f, paymentsFixtureSQL } from './payments-fixture.mjs';
import { parseGpGivingText, createFakeGpGivingMessaging } from '../../supabase/functions/_shared/giving/gp-giving-text.mjs';
import { createGpGivingTextHandler } from '../../supabase/functions/gp-giving-text/gateway.mjs';
import { createGpGivingEnrollmentHandler } from '../../supabase/functions/gp-giving-enrollment/gateway.mjs';
import { createFakeGpGivingProcessor } from '../../supabase/functions/_shared/payments/gp-giving-processor.mjs';

const phone = '+12025550123';
const secondPhone = '+12025550124';
const foreignPhone = '+12025550125';
const email = 'synthetic-gp@example.test';
const config = {
  enabled: true, project: 'http://127.0.0.1:54321', publicKey: 'synthetic-public',
  serviceKey: 'synthetic-service', organizationId: f.org, origins: ['http://127.0.0.1:3456'],
  fundId: f.youthFund, fakeKey: 'synthetic-only-text-rehearsal-key-0123456789',
};
const sqlFile = (file) => readFileSync(new URL(file, import.meta.url), 'utf8');

let db;
let ingress;
let enrollment;

async function offlineFetch(url, init) {
  assert.equal(new URL(url).origin, config.project);
  assert.equal(new Headers(init.headers).get('authorization'), 'Bearer ' + config.serviceKey);
  const { p_action, p_org, p_payload, p_message_id, p_phone, p_command, p_amount, p_fund, p_setup_hash } = JSON.parse(init.body);
  const name = new URL(url).pathname.split('/').at(-1);
  const allowed = new Set(['gp_giving_text_begin', 'gp_giving_enrollment_service', 'gp_giving_ledger', 'gp_giving_receipt']);
  assert.ok(allowed.has(name), name);
  const isText = name === 'gp_giving_text_begin';
  const parameters = isText
    ? [p_org, p_message_id, p_phone, p_command, p_amount, p_fund, p_setup_hash]
    : [p_action, p_org, JSON.stringify(p_payload)];
  const placeholders = parameters.map((_, index) => '$' + (index + 1)).join(',');
  try {
    const { rows } = await db.transaction(async (tx) => {
      await tx.exec('set local role service_role');
      return tx.query(`select public.${name}(${placeholders}) as result`, parameters);
    });
    return Response.json(rows[0].result);
  } catch (error) {
    const status = { 23505: 409, 42501: 403 }[error.code] ?? 500;
    if (status === 500) throw error;
    return Response.json({ code: error.code }, { status });
  }
}

before(async () => {
  db = new PGlite();
  await db.exec(sqlFile('fixtures/supabase-test-bootstrap.sql'));
  await db.exec(sqlFile('../../supabase/bootstrap/automatic-rls.sql'));
  const migrations = '../../supabase/migrations/';
  for (const file of readdirSync(new URL(migrations, import.meta.url)).filter((file) => file.endsWith('.sql')).sort()) {
    await db.exec(sqlFile(migrations + file));
  }
  await db.exec(paymentsFixtureSQL);
  await db.query('update public.giving_funds set is_public = true where id = $1', [f.youthFund]);
  await db.exec(`
    alter table public.organization_people disable trigger user;
    update public.organization_people set phone = '(202) 555-0123', email = '${email}' where id = '${f.person}';
    update public.organization_people set phone = '${secondPhone}', email = 'second-gp@example.test' where id = '${f.secondPerson}';
    update public.organization_people set phone = '${foreignPhone}' where id = '${f.foreignPerson}';
    alter table public.organization_people enable trigger user;
  `);
  ingress = createGpGivingTextHandler(config, { fetcher: offlineFetch });
  enrollment = createGpGivingEnrollmentHandler(config, { fetcher: offlineFetch });
});

after(async () => { await db?.close(); });

function inbound(messageId, body, { from = phone, key = config.fakeKey, extra = {} } = {}) {
  return new Request(config.project + '/functions/v1/gp-giving-text', {
    method: 'POST', headers: { 'x-gp-giving-test-key': key },
    body: JSON.stringify({ messageId, from, body, ...extra }),
  });
}

function enroll(setupToken, requestKey = randomUUID()) {
  return enrollment(new Request(config.project + '/functions/v1/gp-giving-enrollment', {
    method: 'POST', headers: { Origin: config.origins[0] },
    body: JSON.stringify({ organizationId: f.org, requestKey, setupToken, cardToken: 'gp-test-card:approved' }),
  }));
}

function extractSetup(capture) {
  const link = new URL(capture.text.match(/https?:\/\/\S+/)[0].replace(/\.$/, ''));
  assert.equal(link.origin, config.origins[0]);
  assert.equal(link.pathname, '/gp-giving-enrollment.html');
  assert.equal(link.search, '');
  const token = new URLSearchParams(link.hash.slice(1)).get('setup');
  assert.match(token, /^[0-9a-f]{64}$/);
  return token;
}

test('GIVE parsing handles exact cents and rejects invalid amounts', () => {
  assert.deepEqual(parseGpGivingText('  gIvE '), { command: 'give', amountCents: null });
  assert.deepEqual(parseGpGivingText('Give $20.5'), { command: 'amount', amountCents: 2050 });
  assert.deepEqual(parseGpGivingText('GIVE 0.01'), { command: 'amount', amountCents: 1 });
  assert.deepEqual(parseGpGivingText('GIVE 999999.99'), { command: 'amount', amountCents: 99_999_999 });
  for (const body of ['GIVE 0', 'GIVE -10', 'GIVE 1.234', 'GIVE 1e2', 'GIVE 1000000', 'GIVE 10 later', 'GIFT 10']) {
    assert.deepEqual(parseGpGivingText(body), { command: 'usage', amountCents: null }, body);
  }
});

test('fake ingress is explicitly enabled, authenticated and scoped to server config', async () => {
  const fetcher = () => assert.fail('Untrusted ingress should never call the database');
  const disabled = createGpGivingTextHandler({ ...config, enabled: false }, { fetcher });
  const external = createGpGivingTextHandler({ ...config, origins: ['https://example.test'] }, { fetcher });
  const gated = createGpGivingTextHandler(config, { fetcher });
  assert.equal((await disabled(inbound('disabled', 'GIVE'))).status, 404);
  assert.equal((await external(inbound('external', 'GIVE'))).status, 404);
  assert.equal((await gated(inbound('unauthenticated', 'GIVE', { key: 'wrong' }))).status, 401);
  assert.equal((await gated(inbound('untrusted', 'GIVE', { extra: { organizationId: f.other } }))).status, 400);
  assert.equal((await gated(inbound('invalid', 'GIVE', { from: '2025550123' }))).status, 400);
  assert.equal((await gated(inbound('oversized', 'x'.repeat(9000)))).status, 413);
});

test('first text enrolls a one-time phone-bound vault; the next amount uses the shared ledger and fake receipts', async () => {
  const issued = await ingress(inbound('initial-amount', 'GIVE 25'));
  assert.equal(issued.status, 200);
  const setup = await issued.json();
  assert.equal(setup.outcome, 'setup_required');
  assert.equal(setup.captured.length, 1);
  assert.equal(setup.captured[0].to, phone);
  const token = extractSetup(setup.captured[0]);
  const duplicateSetup = await ingress(inbound('initial-amount', 'GIVE 25'));
  assert.deepEqual(await duplicateSetup.json(), setup);

  const hash = createHash('sha256').update(token).digest('hex');
  assert.deepEqual((await db.query('select token_hash,person_id,consumed_at from private.gp_giving_sms_setup')).rows, [
    { token_hash: hash, person_id: f.person, consumed_at: null },
  ]);

  const requestKey = randomUUID();
  const enrolled = await enroll(token, requestKey);
  assert.equal(enrolled.status, 200);
  assert.deepEqual(await enrolled.json(), { status: 'enrolled', preauthorizationAmountCents: 0 });
  assert.equal((await enroll(token, requestKey)).status, 200);
  assert.equal((await enroll(token)).status, 403);
  assert.deepEqual((await db.query('select phone_e164,person_id from private.gp_giving_sms_bindings')).rows, [
    { phone_e164: phone, person_id: f.person },
  ]);
  const historicalEvent = await ingress(inbound('initial-amount', 'GIVE 25'));
  assert.deepEqual(await historicalEvent.json(), { outcome: 'setup_inactive', captured: [] });
  const amountPrompt = await ingress(inbound('amount-prompt', 'GIVE'));
  assert.equal((await amountPrompt.json()).outcome, 'amount_required');
  assert.equal((await db.query('select count(*)::integer as n from private.gp_giving_checkouts')).rows[0].n, 0);

  const response = await ingress(inbound('confirmed-text', 'GIVE 12.34'));
  assert.equal(response.status, 200);
  const result = await response.json();
  assert.equal(result.outcome, 'submitted');
  assert.deepEqual(result.captured.map(({ channel, to }) => [channel, to]), [['sms', phone], ['email', email]]);
  const [sms, receipt] = result.captured;
  assert.match(sms.text, /\$12\.34 to Local Missions was submitted.*rehearsal/);
  assert.equal(receipt.idempotencyKey, `gp-giving-receipt-v1/${result.checkoutId}`);
  assert.match(receipt.text, /Local Missions · \$12\.34 · Submitted · Statement descriptor .+ · Transaction ID gp_tx_/);
  assert.match(receipt.text, new RegExp(result.checkoutId));
  const replay = await ingress(inbound('confirmed-text', 'GIVE 12.34'));
  assert.deepEqual(await replay.json(), { ...result, captured: [sms] });
  assert.equal((await ingress(inbound('confirmed-text', 'GIVE 18'))).status, 409);

  const legs = await db.query(`
    select c.source,c.person_id,c.household_id,l.fund_id,l.mid,l.amount_minor::integer,l.state
    from private.gp_giving_legs l join private.gp_giving_checkouts c on c.id=l.checkout_id
  `);
  assert.deepEqual(legs.rows, [{
    source: 'sms', person_id: f.person, household_id: f.household, fund_id: f.youthFund,
    mid: 'synthetic-mid-youth', amount_minor: 1234, state: 'submitted',
  }]);
  assert.equal((await db.query('select count(*)::integer as n from private.gp_giving_submissions')).rows[0].n, 1);
  assert.equal((await db.query('select count(*)::integer as n from public.giving_ledger')).rows[0].n, 0);
});

test('a declined fake leg produces only a failure text and remains a single failed submission on retry', async () => {
  const declined = createGpGivingTextHandler(config, {
    fetcher: offlineFetch,
    processor: createFakeGpGivingProcessor({ chargeScenario: 'declined' }),
  });
  const response = await declined(inbound('declined-text', 'GIVE 17'));
  assert.equal(response.status, 200);
  const result = await response.json();
  assert.equal(result.outcome, 'failed');
  assert.equal(result.captured.length, 1);
  assert.equal(result.captured[0].channel, 'sms');
  const replay = await declined(inbound('declined-text', 'GIVE 17'));
  assert.deepEqual(await replay.json(), result);
  const { rows } = await db.query(`
    select l.state,s.status from private.gp_giving_legs l
    join private.gp_giving_submissions s on s.leg_id=l.id
    where l.checkout_id=$1
  `, [result.checkoutId]);
  assert.deepEqual(rows, [{ state: 'failed', status: 'failed' }]);
});

test('SMS setup is tenant-bound, expiring and unavailable with ambiguous authoritative phones', async () => {
  const foreign = await ingress(inbound('foreign-number', 'GIVE', { from: foreignPhone }));
  assert.equal((await foreign.json()).outcome, 'unavailable');
  const first = await ingress(inbound('second-person', 'GIVE', { from: secondPhone }));
  const token = extractSetup((await first.json()).captured[0]);
  await db.exec(`update private.gp_giving_sms_setup set expires_at=now()-interval '1 minute' where person_id='${f.secondPerson}'`);
  assert.equal((await enroll(token)).status, 403);
  const repeated = await ingress(inbound('second-person', 'GIVE', { from: secondPhone }));
  assert.deepEqual(await repeated.json(), { outcome: 'setup_inactive', captured: [] });

  await db.exec(`
    alter table public.organization_people disable trigger user;
    update public.organization_people set phone = '${phone}' where id = '${f.secondPerson}';
    alter table public.organization_people enable trigger user;
  `);
  const ambiguous = await ingress(inbound('ambiguous-number', 'GIVE 25'));
  assert.equal((await ambiguous.json()).outcome, 'unavailable');
  const prior = await ingress(inbound('confirmed-text', 'GIVE 12.34'));
  assert.equal((await prior.json()).outcome, 'unavailable');
  assert.equal((await db.query('select count(*)::integer as n from private.gp_giving_submissions')).rows[0].n, 2);
});

test('SMS challenge and binding rows are private, and fake captures are idempotent', async () => {
  const privileges = await db.query(`
    select has_function_privilege('authenticated','public.gp_giving_text_begin(uuid,text,text,text,integer,uuid,text)','execute') as rpc,
      has_table_privilege('authenticated','private.gp_giving_sms_setup','select') as setup,
      has_table_privilege('anon','private.gp_giving_sms_bindings','select') as binding
  `);
  assert.deepEqual(privileges.rows, [{ rpc: false, setup: false, binding: false }]);
  const messaging = createFakeGpGivingMessaging();
  await messaging.sendSms({ idempotencyKey: 'sms-one', to: phone, text: 'Fixture receipt' });
  await messaging.sendSms({ idempotencyKey: 'sms-one', to: phone, text: 'Fixture receipt' });
  assert.deepEqual(messaging.messages(), [{ channel: 'sms', idempotencyKey: 'sms-one', to: phone, text: 'Fixture receipt' }]);
});
