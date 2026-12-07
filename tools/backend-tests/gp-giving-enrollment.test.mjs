import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { PGlite } from '@electric-sql/pglite';
import { JSDOM } from 'jsdom';
import { createGpGivingEnrollmentHandler } from '../../supabase/functions/gp-giving-enrollment/gateway.mjs';
import { createFakeGpGivingProcessor } from '../../supabase/functions/_shared/payments/gp-giving-processor.mjs';
import { f, fixtureSQL } from './giving-fixture.mjs';
import { nmiMigrationOrder, gpGivingOrder } from './migration-order.mjs';

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');
const project = 'http://127.0.0.1:54321';
const origin = 'http://127.0.0.1:3000';
const config = {
  enabled: true, project, origins: [origin], publicKey: 'fake-public',
  serviceKey: 'fake-service', organizationId: f.org,
};
const approved = 'gp-test-card:approved';
const session = { access_token: 'synthetic-confirmed-bearer' };
const actorAuthorization = 'Bearer ' + session.access_token;
const firstToken = 'c'.repeat(64);
const secondToken = 'd'.repeat(64);
const thirdToken = 'e'.repeat(64);
const phone = '+12025550101';
const tokenDigest = (token) => createHash('sha256').update(token).digest('hex');

function request(body = {}, { authorization = actorAuthorization, requestOrigin = origin } = {}) {
  const headers = { Origin: requestOrigin, 'Content-Type': 'application/json' };
  if (authorization) headers.Authorization = authorization;
  return new Request(project + '/functions/v1/gp-giving-enrollment', {
    method: 'POST',
    headers,
    body: JSON.stringify({ organizationId: f.org, requestKey: randomUUID(), cardToken: approved, ...body }),
  });
}

test('vault enrollment through gateway and local Postgres', async (suite) => {
  const db = new PGlite();
  const sql = (query, args = []) => db.query(query, args).then(({ rows }) => rows);
  const rpc = async (action, payload, org = f.org) => {
    const [row] = await sql('select public.gp_giving_enrollment_service($1,$2,$3) result', [action, org, payload]);
    return row.result;
  };
  const fixtureInsert = (hash, expiration) => sql(
    'insert into private.gp_giving_sms_setup(token_hash,organization_id,person_id,phone_e164,expires_at) values($1,$2,$3,$4,$5)',
    [hash, f.org, f.secondPerson, phone, expiration],
  );
  const paths = [];
  const preauthorizations = [];
  const processor = createFakeGpGivingProcessor();
  const fakeFetcher = async (url, params) => {
    paths.push(url);
    if (url === project + '/auth/v1/user') {
      assert.equal(params.headers.apikey, config.publicKey);
      const actor = {
        [actorAuthorization]: f.donor,
        'Bearer synthetic-ordinary-bearer': f.otherDonor,
      }[params.headers.Authorization];
      return actor
        ? Response.json({ id: actor, email_confirmed_at: '2026-12-02', is_anonymous: false })
        : Response.json({}, { status: 401 });
    }
    assert.equal(url, project + '/rest/v1/rpc/gp_giving_enrollment_service');
    assert.equal(params.headers.apikey, config.serviceKey);
    const call = JSON.parse(params.body);
    assert.doesNotMatch(params.body, /setupToken|gp-test-card|synthetic-confirmed-bearer/);
    try {
      return Response.json(await rpc(call.p_action, call.p_payload, call.p_org));
    } catch (error) {
      if (error.code === '42501') return Response.json({}, { status: 403 });
      throw error;
    }
  };
  const makeHandler = (settings = config) => createGpGivingEnrollmentHandler(settings, {
    fetcher: fakeFetcher,
    processor: {
      enrollVault(input) {
        preauthorizations.push(input);
        return processor.enrollVault(input);
      },
    },
  });
  const handle = makeHandler();

  try {
    await db.exec(read('./fixtures/supabase-test-bootstrap.sql'));
    await db.exec(read('../../supabase/bootstrap/automatic-rls.sql'));
    for (const migration of [...nmiMigrationOrder, ...gpGivingOrder.slice(0, 2)]) {
      await db.exec(read('../../supabase/migrations/' + migration));
    }
    await db.exec(fixtureSQL);
    await db.exec('alter table organization_people disable trigger user');
    await sql('update organization_people set phone=$1 where organization_id=$2 and id=$3', [
      '(202) 555-0101', f.org, f.secondPerson,
    ]);
    await db.exec('alter table organization_people enable trigger user');
    await sql(
      'insert into private.giving_donor_account_links(organization_id,person_id,user_id,active,verification_reference,verified_household_id) values($1,$2,$3,true,$4,$5)',
      [f.org, f.person, f.donor, 'Synthetic reviewed financial ownership', f.household],
    );
    await fixtureInsert(tokenDigest(firstToken), new Date(Date.now() + 60_000));
    await fixtureInsert(tokenDigest(secondToken), new Date(Date.now() - 60_000));
    await fixtureInsert(tokenDigest(thirdToken), new Date(Date.now() + 60_000));

    await suite.test('disabled and wrong-origin requests skip Auth, ledger, and processor', async () => {
      assert.equal((await makeHandler({ ...config, enabled: false })(request())).status, 503);
      assert.equal((await handle(request({}, { requestOrigin: 'http://localhost:9000' }))).status, 503);
      assert.equal(paths.length, 0);
      assert.equal(preauthorizations.length, 0);
    });

    await suite.test('RPC is service-only; vault rows stay private even from the service role', async () => {
      for (const role of ['anon', 'authenticated']) {
        await db.exec('set role ' + role);
        await assert.rejects(rpc('lookup', { actor_id: f.donor }), { code: '42501' });
        await db.exec('reset role');
      }
      await db.exec('set role service_role');
      await assert.rejects(sql('select * from private.gp_giving_vaults'), { code: '42501' });
    });

    await suite.test('forged identity, raw card data, and foreign organizations are rejected before Auth', async () => {
      assert.equal((await handle(request({ personId: f.person }))).status, 400);
      assert.equal((await handle(request({ cardToken: '4242424242424242' }))).status, 400);
      assert.equal((await handle(request({ organizationId: f.other }))).status, 403);
      assert.equal((await handle(request({ setupToken: firstToken }))).status, 401);
      assert.equal(paths.length, 0);
    });

    await suite.test('general account contact lacks reviewed enrollment authority', async () => {
      const response = await handle(request({}, { authorization: 'Bearer synthetic-ordinary-bearer' }));
      assert.equal(response.status, 403);
      assert.equal(preauthorizations.length, 0);
      await assert.rejects(rpc('lookup', { actor_id: f.donor }, f.other), { code: '42501' });
    });

    await suite.test('decline and temporary failure leave no vault binding', async () => {
      const decline = await handle(request({ cardToken: 'gp-test-card:declined' }));
      assert.equal(decline.status, 422);
      const held = await handle(request({ cardToken: 'gp-test-card:retryable' }));
      assert.equal(held.status, 503);
      assert.equal((await rpc('lookup', { actor_id: f.donor })).vault_reference, null);
    });

    await suite.test('verified web donor enrolls once, using the organization and reviewed household', async () => {
      const requestKey = randomUUID();
      const before = preauthorizations.length;
      const enrolled = await handle(request({ requestKey }));
      assert.deepEqual(await enrolled.json(), { status: 'enrolled', preauthorizationAmountCents: 0 });
      const result = await rpc('lookup', { actor_id: f.donor });
      assert.equal(result.person_id, f.person);
      assert.equal(result.household_id, f.household);
      assert.match(result.vault_reference, /^gp_vault_[a-f0-9]{64}$/);
      assert.equal(preauthorizations.at(-1).idempotencyKey, [f.org, f.person, requestKey].join(':'));
      await handle(request({ requestKey }));
      assert.equal(preauthorizations.length, before + 1);
      await db.exec('reset role');
      const [row] = await sql('select household_id from private.gp_giving_vaults where person_id=$1', [f.person]);
      assert.equal(row.household_id, f.household);
      await db.exec('set role service_role');
    });

    await suite.test('enrollment cannot complete for a different person than prepare resolved', async () => {
      await assert.rejects(rpc('complete', {
        actor_id: f.donor, person_id: f.secondPerson, request_key: randomUUID(),
      }), { code: '42501' });
    });

    await suite.test('SMS setup is tenant-scoped and expires', async () => {
      const before = preauthorizations.length;
      const expired = await handle(request({ setupToken: secondToken }, { authorization: null }));
      assert.equal(expired.status, 403);
      await assert.rejects(rpc('prepare', {
        setup_hash: tokenDigest(firstToken), request_key: randomUUID(),
      }, f.other), { code: '42501' });
      assert.equal(preauthorizations.length, before);
    });

    await suite.test('SMS approval binds once, keeps response retry safe, and returns no vault references', async () => {
      const requestKey = randomUUID();
      const before = paths.length;
      const sms = () => handle(request({ setupToken: firstToken, requestKey }, { authorization: null }));
      const response = await sms();
      assert.equal(response.status, 200);
      assert.deepEqual(await response.json(), { status: 'enrolled', preauthorizationAmountCents: 0 });
      assert.ok(paths.slice(before).every(url => url.includes('/rest/v1/')));
      assert.equal((await sms()).status, 200);
      assert.equal((await handle(request({ setupToken: firstToken }, { authorization: null }))).status, 403);
      const [row] = await sql('select consumed_at,request_key from private.gp_giving_sms_setup where token_hash=$1', [tokenDigest(firstToken)]);
      assert.ok(row.consumed_at);
      assert.equal(row.request_key, requestKey);
      const [bound] = await sql('select phone_e164 from private.gp_giving_sms_bindings where organization_id=$1 and person_id=$2', [f.org, f.secondPerson]);
      assert.equal(bound.phone_e164, phone);
      assert.match((await rpc('lookup', { person_id: f.secondPerson })).vault_reference, /^gp_vault_/);
    });

    await suite.test('SMS completion rejects a phone reassigned since link issuance', async () => {
      await db.exec('reset role');
      await db.exec('alter table organization_people disable trigger user');
      await sql('update organization_people set phone=$1 where organization_id=$2 and id=$3', [
        '202-555-0102', f.org, f.secondPerson,
      ]);
      await db.exec('alter table organization_people enable trigger user');
      await db.exec('set role service_role');
      const result = await handle(request({ setupToken: thirdToken }, { authorization: null }));
      assert.equal(result.status, 403);
      const [row] = await sql('select consumed_at from private.gp_giving_sms_setup where token_hash=$1', [tokenDigest(thirdToken)]);
      assert.equal(row.consumed_at, null);
    });
  } finally {
    await db.close();
  }
});

const page = read('../../gp-giving-enrollment.html');
const script = read('../../assets/js/gp-giving-enrollment.js');
const statusMessage = (window) => window.document.getElementById('gp-enrollment-status').textContent;
const form = (window) => window.document.getElementById('gp-enrollment-form');

function loadPage({ search = '', hash = '', browserConfig, auth, onFetch }) {
  const dom = new JSDOM(page, { url: origin + '/gp-giving-enrollment.html' + search + hash, runScripts: 'outside-only' });
  dom.window.CHAMPION_GP_GIVING = browserConfig;
  dom.window.ChampionLifeAuth = auth;
  dom.window.fetch = onFetch;
  dom.window.eval(script);
  return dom.window;
}

test('page holds with no rehearsal config and exposes no real card inputs', () => {
  const window = loadPage({});
  assert.match(statusMessage(window), /local rehearsal/);
  assert.equal(form(window).hidden, true);
  assert.equal(form(window).querySelector('input'), null);
  window.close();
});

test('SMS page scrubs its capability and hands it directly to the rehearsal API', async () => {
  const browserConfig = { project, publishableKey: config.publicKey, organizationId: f.org };
  let reply;
  const sent = new Promise((resolve) => { reply = resolve; });
  const window = loadPage({
    hash: '#setup=' + firstToken,
    browserConfig,
    onFetch: (url, params) => {
      reply({ url, ...params });
      return Response.json({ status: 'enrolled' });
    },
  });
  assert.equal(window.location.hash, '');
  assert.equal(form(window).hidden, false);
  form(window).dispatchEvent(new window.Event('submit', { cancelable: true }));
  const call = await sent;
  assert.equal(call.headers.Authorization, undefined);
  assert.equal(JSON.parse(call.body).setupToken, firstToken);
  assert.match(call.url, /\/gp-giving-enrollment$/);
  await new Promise((resolve) => setTimeout(resolve, 0));
  assert.match(statusMessage(window), /setup is complete/);
  assert.equal(form(window).hidden, true);
  window.close();
});

test('web page reuses the signed-in rehearsal session and preserves quick-give attribution', async () => {
  const browserConfig = { project, publishableKey: config.publicKey, organizationId: f.org };
  let reply;
  const sent = new Promise((resolve) => { reply = resolve; });
  const search = '?source=watch&stream=youtube-aBcDeFgHiJ7&fund=main&amount_cents=2500';
  const window = loadPage({
    search,
    browserConfig,
    auth: { getSession: async () => session },
    onFetch: (url, params) => {
      reply({ url, ...params });
      return Response.json({ status: 'enrolled' });
    },
  });
  await new Promise((resolve) => setTimeout(resolve, 0));
  assert.equal(form(window).hidden, false);
  form(window).dispatchEvent(new window.Event('submit', { cancelable: true }));
  const call = await sent;
  assert.equal(call.headers.Authorization, actorAuthorization);
  assert.equal(JSON.parse(call.body).setupToken, undefined);
  await new Promise((resolve) => setTimeout(resolve, 0));
  const checkout = window.document.getElementById('gp-enrollment-checkout');
  assert.equal(checkout.hidden, false);
  assert.equal(checkout.href, origin + '/gp-giving-checkout.html' + search);
  assert.equal(window.document.getElementById('gp-enrollment-sign-in').href, checkout.href);
  window.close();
});
