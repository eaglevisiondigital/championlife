import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { after, before, test } from 'node:test';
import { randomUUID } from 'node:crypto';
import { PGlite } from '@electric-sql/pglite';
import { JSDOM } from 'jsdom';
import { createGpGivingCheckoutHandler } from '../../supabase/functions/gp-giving-checkout/gateway.mjs';
import { createGpGivingEnrollmentHandler } from '../../supabase/functions/gp-giving-enrollment/gateway.mjs';
import { readGpGivingRehearsal } from '../../supabase/functions/_shared/giving/gp-giving-rehearsal.mjs';
import { mountGpGivingCheckout } from '../../assets/js/gp-giving-checkout.js';
import { gpRehearsalConfiguration } from '../site-build/build.mjs';
import { f, fixtureSQL } from './giving-fixture.mjs';
import { gpGivingOrder, nmiMigrationOrder } from './migration-order.mjs';

const db = new PGlite();
const project = 'http://127.0.0.1:54321';
const origin = 'http://127.0.0.1:3000';
const publicKey = 'sb_publishable_rehearsal_fixture';
const donorBearer = 'Bearer confirmed-donor-fixture-access-token';
const secondBearer = 'Bearer confirmed-second-fixture-access-token';
const unrelatedBearer = 'Bearer confirmed-unrelated-fixture-access-token';
const donorEmail = 'confirmed-web-giver@example.test';
const env = {
  GP_GIVING_REHEARSAL_ENABLED: 'true',
  GP_GIVING_ORGANIZATION_ID: f.org,
  GP_GIVING_ALLOWED_ORIGINS: origin,
  SUPABASE_URL: project,
  SUPABASE_ANON_KEY: publicKey,
  SUPABASE_SERVICE_ROLE_KEY: 'service-role-test-fixture'
};
const configuration = values => readGpGivingRehearsal(key => values[key] || '');
const config = configuration(env);
const load = async path => db.exec(await readFile(new URL(path, import.meta.url), 'utf8'));
const json = (data, status = 200) => new Response(JSON.stringify(data), { status });
const read = async response => {
  assert.equal(response.status, 200, await response.clone().text());
  return response.json();
};

let requests = 0;
async function localRest(url, options) {
  requests++;
  assert.equal(new URL(url).origin, project);
  if (url.endsWith('/auth/v1/user')) {
    assert.equal(options.headers.apikey, publicKey);
    const bearer = options.headers.Authorization;
    const user = new Map([[donorBearer, f.donor], [secondBearer, f.otherDonor], [unrelatedBearer, f.ordinary]]).get(bearer);
    if (!user) return json({}, 401);
    return json({ id: user, email: donorEmail, email_confirmed_at: 'fixture' });
  }
  const rpcName = new URL(url).pathname.split('/').at(-1);
  assert.ok(['gp_giving_ledger', 'gp_giving_enrollment_service', 'gp_giving_receipt'].includes(rpcName));
  assert.equal(options.headers.apikey, config.serviceKey);
  const { p_action, p_org, p_payload } = JSON.parse(options.body);
  await db.exec('set role service_role');
  try {
    const { rows } = await db.query('select public.' + rpcName + '($1,$2,$3) as value', [p_action, p_org, p_payload]);
    return json(rows[0].value);
  } catch (error) {
    return json({ code: error.code }, error.code === '42501' ? 403 : 400);
  } finally {
    await db.exec('reset role');
  }
}

const handler = createGpGivingCheckoutHandler(config, localRest);
const request = (data, { bearer = donorBearer, from = origin, method = 'POST' } = {}) => {
  const headers = { Origin: from, 'Content-Type': 'application/json' };
  if (bearer) headers.Authorization = bearer;
  return new Request(project + '/functions/v1/gp-giving-checkout', {
    method, headers, body: method === 'POST' ? JSON.stringify(data) : undefined
  });
};
const tagged = () => ({
  action: 'create', requestKey: randomUUID(), source: 'watch', streamTag: 'youtube-aBcDeFgHiJ7',
  attributedFundCode: 'main', designations: [
    { fundId: f.mainFund, amountCents: 2500 }, { fundId: f.youthFund, amountCents: 1000 }
  ]
});

before(async () => {
  await load('fixtures/supabase-test-bootstrap.sql');
  await load('../../supabase/bootstrap/automatic-rls.sql');
  for (const file of [...nmiMigrationOrder, ...gpGivingOrder]) await load('../../supabase/migrations/' + file);
  await db.exec(fixtureSQL);
  await db.query("update public.giving_funds set code='main' where id=$1", [f.mainFund]);
  await db.query('update public.giving_funds set is_public=true where id in ($1, $2)', [f.mainFund, f.youthFund]);
  await db.query(`insert into private.giving_donor_account_links
    (organization_id,person_id,user_id,active,verification_reference) values
    ($1,$2,$3,true,'fixture'), ($1,$4,$5,true,'fixture')`,
  [f.org, f.person, f.donor, f.secondPerson, f.otherDonor]);
});
after(() => db.close());

test('local rehearsal runtime rejects cloud, invalid tenant, non-local origin and hosted builds', () => {
  assert.ok(config.enabled);
  assert.ok(configuration({ ...env, SUPABASE_URL: 'http://kong:8000' }).enabled);
  for (const patch of [
    { SUPABASE_URL: 'https://production.supabase.co' },
    { SUPABASE_URL: 'http://127.0.0.1:54321/' },
    { GP_GIVING_ALLOWED_ORIGINS: 'https://public.example' },
    { GP_GIVING_ORGANIZATION_ID: 'unscoped' },
    { GP_GIVING_REHEARSAL_ENABLED: 'false' },
    { SUPABASE_SERVICE_ROLE_KEY: '' }
  ]) assert.equal(configuration({ ...env, ...patch }).enabled, false);
  const local = {
    ...env, CONTEXT: 'dev', GP_GIVING_LOCAL_SUPABASE_URL: project, GP_GIVING_LOCAL_PUBLISHABLE_KEY: publicKey
  };
  const production = { publishableKey: 'different-public-key' };
  assert.deepEqual(gpRehearsalConfiguration(local, production), { project, publishableKey: publicKey, organizationId: f.org });
  for (const CONTEXT of ['production', 'branch-deploy', 'deploy-preview', '']) {
    assert.equal(gpRehearsalConfiguration({ ...local, CONTEXT }, production), null);
  }
  assert.equal(gpRehearsalConfiguration({ ...local, NETLIFY: 'true' }, production), null);
  assert.throws(() => gpRehearsalConfiguration({ ...local, GP_GIVING_LOCAL_PUBLISHABLE_KEY: 'sb_secret_example' }, production));
});

test('blocked origins, methods, invalid input and missing auth cannot reach the database', async () => {
  const before = requests;
  assert.equal((await createGpGivingCheckoutHandler({ ...config, enabled: false }, localRest)(request({ action: 'funds' }))).status, 503);
  assert.equal((await handler(request({ action: 'funds' }, { from: 'https://public.example' }))).status, 503);
  const preflight = await handler(request({}, { method: 'OPTIONS' }));
  assert.equal(preflight.status, 204);
  assert.equal(preflight.headers.get('Access-Control-Allow-Origin'), origin);
  assert.equal((await handler(request({}, { method: 'GET' }))).status, 405);
  assert.equal((await handler(request({ action: 'funds' }, { bearer: '' }))).status, 401);
  assert.equal((await handler(request({ ...tagged(), organizationId: f.other }))).status, 400);
  assert.equal((await handler(request({ ...tagged(), attributedFundCode: 'local-missions' }))).status, 400);
  assert.equal((await handler(request({ ...tagged(), designations: [{ fundId: [f.mainFund], amountCents: 100 }] }))).status, 400);
  assert.equal(requests, before);
});

test('signed-in fund catalog excludes MID and checkout requires confirmed vault binding', async () => {
  const unauthorized = await handler(request({ action: 'funds' }, { bearer: unrelatedBearer }));
  assert.equal(unauthorized.status, 403);
  const { funds, enrolled } = await read(await handler(request({ action: 'funds' })));
  assert.equal(enrolled, false);
  assert.ok(funds.some(fund => fund.code === 'main'));
  assert.ok(funds.every(fund => !Object.hasOwn(fund, 'mid')));
  const unbound = await handler(request(tagged()));
  assert.equal(unbound.status, 403);
  assert.deepEqual(await unbound.json(), { error: 'enrollment_required' });
});

test('one browser enrollment feeds two MID submissions and one receipt across settlement and retries', async () => {
  const receipts = [];
  const createMessaging = () => ({ sendEmail: async message => { receipts.push(message); } });
  const receiptHandler = createGpGivingCheckoutHandler(config, localRest, undefined, createMessaging);
  const enroll = createGpGivingEnrollmentHandler(config, { fetcher: localRest });
  for (const bearer of [donorBearer, secondBearer]) {
    const enrollment = await read(await enroll(request({
      organizationId: f.org, cardToken: 'gp-test-card:approved', requestKey: randomUUID()
    }, { bearer })));
    assert.deepEqual(enrollment, { status: 'enrolled', preauthorizationAmountCents: 0 });
  }
  const checkoutRequest = tagged();
  const pending = await read(await receiptHandler(request(checkoutRequest)));
  assert.equal(pending.totalMinor, 3500);
  assert.equal(pending.attributedFundId, f.mainFund);
  assert.equal(pending.streamTag, checkoutRequest.streamTag);
  assert.deepEqual(pending.legs.map(leg => leg.state), ['pending', 'pending']);
  assert.deepEqual(await read(await receiptHandler(request(checkoutRequest))), pending);
  assert.equal((await handler(request({ ...checkoutRequest, designations: [{ fundId: f.youthFund, amountCents: 100 }] }))).status, 400);
  const command = { checkoutId: pending.id };
  assert.equal((await receiptHandler(request({ ...command, action: 'submit' }, { bearer: secondBearer }))).status, 403);
  assert.deepEqual(receipts, []);
  const submitted = await read(await receiptHandler(request({ ...command, action: 'submit' })));
  assert.deepEqual(submitted.legs.map(leg => leg.state), ['submitted', 'submitted']);
  assert.equal(receipts.length, 1);
  assert.equal(receipts[0].to, donorEmail);
  assert.equal(receipts[0].idempotencyKey, `gp-giving-receipt-v1/${pending.id}`);
  const receiptLines = receipts[0].text.split('\n').filter(line => line.includes('Transaction ID'));
  assert.equal(receiptLines.length, 2);
  assert.match(receiptLines[0], /^Foreign Missions · \$25\.00 · Submitted · Statement descriptor .+ · Transaction ID gp_tx_/);
  assert.match(receiptLines[1], /^Local Missions · \$10\.00 · Submitted · Statement descriptor .+ · Transaction ID gp_tx_/);
  const transactions = await db.query(`select statement_descriptor, transaction_reference
    from private.gp_giving_legs where checkout_id=$1 order by designation_number`, [pending.id]);
  assert.equal(new Set(transactions.rows.map(row => row.transaction_reference)).size, 2);
  transactions.rows.forEach(({ statement_descriptor, transaction_reference }, index) => {
    assert.ok(receiptLines[index].endsWith(`Statement descriptor ${statement_descriptor} · Transaction ID ${transaction_reference}`));
  });
  assert.ok(!JSON.stringify(submitted).includes(donorEmail));
  const freshIsolate = createGpGivingCheckoutHandler(config, localRest, undefined, createMessaging);
  assert.deepEqual(await read(await freshIsolate(request({ ...command, action: 'submit' }))), submitted);
  const settled = await read(await freshIsolate(request({ ...command, action: 'settle' })));
  assert.deepEqual(settled.legs.map(leg => leg.state), ['settled', 'settled']);
  assert.deepEqual(await read(await receiptHandler(request({ ...command, action: 'status' }))), settled);
  assert.equal(receipts.length, 1);
  assert.ok(!JSON.stringify(settled).includes('synthetic-mid'));
  assert.equal((await db.query("select count(*)::int as total from public.giving_ledger")).rows[0].total, 0);
});

test('a receipt delivery error preserves checkout success and status retries the frozen receipt', async () => {
  const attempts = [];
  const createMessaging = () => ({
    async sendEmail(message) {
      attempts.push(message);
      if (attempts.length === 1) throw new Error('Indeterminate fixture delivery');
    },
  });
  const receiptHandler = createGpGivingCheckoutHandler(config, localRest, undefined, createMessaging);
  const pending = await read(await receiptHandler(request(tagged())));
  const action = action => request({ action, checkoutId: pending.id });
  const submitted = await read(await receiptHandler(action('submit')));
  assert.ok(submitted.legs.every(leg => leg.state === 'submitted'));
  assert.deepEqual(await read(await receiptHandler(action('status'))), submitted);
  assert.equal(attempts.length, 1);
  await db.query(`update private.gp_giving_receipt_outbox set lease_until=now()-interval '1 second'
    where checkout_id=$1`, [pending.id]);
  const freshIsolate = createGpGivingCheckoutHandler(config, localRest, undefined, createMessaging);
  assert.deepEqual(await read(await freshIsolate(action('status'))), submitted);
  assert.equal(attempts.length, 2);
  assert.deepEqual(attempts[0], attempts[1]);
  assert.deepEqual(await read(await receiptHandler(action('status'))), submitted);
  assert.equal(attempts.length, 2);
});

test('browser selects tagged designation and enters a second amount before submitting', async () => {
  const html = await readFile(new URL('../../gp-giving-checkout.html', import.meta.url), 'utf8');
  const dom = new JSDOM(html, { url: origin + '/gp-giving-checkout.html?source=app&stream=tap&fund=main&amount_cents=2500' });
  const { window } = dom;
  try {
    window.CHAMPION_GP_GIVING = { project, publishableKey: publicKey, organizationId: f.org };
    window.supabase = { createClient: () => ({ auth: { getSession: async () => ({
      data: { session: { user: { id: f.donor }, access_token: donorBearer.slice(7) } }
    }) } }) };
    window.fetch = (url, options) => handler(new Request(url, {
      ...options, headers: { ...options.headers, Origin: origin }
    }));
    await mountGpGivingCheckout(window);
    const doc = window.document;
    const form = doc.querySelector('#gp-checkout-designations');
    const enrollment = new URL(doc.querySelector('#gp-checkout-enroll').href);
    assert.equal(enrollment.pathname, '/gp-giving-enrollment.html');
    assert.deepEqual(Object.fromEntries(enrollment.searchParams), { source: 'app', stream: 'tap', fund: 'main', amount_cents: '2500' });
    assert.equal(form.querySelector('select').value, f.mainFund);
    assert.ok(form.querySelector('select').disabled);
    assert.equal(form.querySelector('input').value, '25.00');
    doc.querySelector('#gp-checkout-add').click();
    form.querySelectorAll('select')[1].value = f.youthFund;
    form.querySelectorAll('input')[1].value = '10.00';
    form.dispatchEvent(new window.Event('submit', { cancelable: true }));
    await new Promise((resolve, reject) => {
      const review = doc.querySelector('#gp-checkout-review');
      const timer = setTimeout(() => { observer.disconnect(); reject(new Error(doc.querySelector('#gp-checkout-message').textContent)); }, 3000);
      const observer = new window.MutationObserver(() => {
        if (review.hidden) return;
        clearTimeout(timer);
        observer.disconnect();
        resolve();
      });
      observer.observe(review, { attributes: true, attributeFilter: ['hidden'] });
    });
    assert.match(doc.querySelector('#gp-checkout-total').textContent, /35\.00/);
    assert.equal(doc.querySelectorAll('#gp-checkout-leg-list li').length, 2);
  } finally {
    window.close();
  }
});
