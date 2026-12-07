import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFile } from 'node:fs/promises';
import { JSDOM } from 'jsdom';
import { gpSandboxPreviewConfiguration } from '../site-build/build.mjs';
import { createGpGivingCheckoutHandler } from '../../supabase/functions/gp-giving-checkout/gateway.mjs';
import { createGpGivingEnrollmentHandler } from '../../supabase/functions/gp-giving-enrollment/gateway.mjs';
import { GP_GIVING_SANDBOX } from '../../supabase/functions/_shared/giving/gp-giving-sandbox-config.mjs';
import { readGpGivingRuntime } from '../../supabase/functions/_shared/giving/gp-giving-sandbox-runtime.mjs';

const { project, organizationId, gatewayId, branch } = GP_GIVING_SANDBOX;
const origin = 'https://deploy-preview-188--championlifechurch.netlify.app';
const candidateSha = 'a'.repeat(40);
const actor = '4e248565-53a4-4d16-a63a-bbbb88369001';
const otherActor = '4e248565-53a4-4d16-a63a-bbbb88369002';
const checkoutId = '4e248565-53a4-4d16-a63a-bbbb88369003';
const personId = '4e248565-53a4-4d16-a63a-bbbb88369004';
const receiptEmail = 'synthetic@example.test';
const legId = '4e248565-53a4-4d16-a63a-bbbb88369005';
const secondLeg = '4e248565-53a4-4d16-a63a-bbbb88369006';
const cardToken = 'fixture_payment_token';
const publicKey = 'sb_publishable_example';
const serviceKey = 'sample-service-only';
const readJson = (value, status = 200) => Response.json(value, { status });
const noCall = () => assert.fail('The held candidate should never dispatch.');
const allowlistedConfig = {
  enabled: true, sandbox: true, project, publicKey, serviceKey, organizationId, candidateSha,
  origins: [origin], testActorIds: new Set([actor]), testOperatorIds: new Set(),
};

function request(body, { from = origin, sha = candidateSha } = {}) {
  return new Request(project + '/functions/v1/gp-giving-checkout', {
    method: 'POST', body: JSON.stringify(body),
    headers: { Origin: from, 'X-GP-Candidate-Sha': sha, Authorization: 'Bearer synthetic_access_token_value' },
  });
}

test('hosted browser config activates for the exact approved draft preview only', () => {
  const env = {
    CONTEXT: 'deploy-preview', BRANCH: branch, COMMIT_REF: candidateSha, DEPLOY_PRIME_URL: origin,
    GP_GIVING_SANDBOX_PREVIEW_ENABLED: 'true', GP_GIVING_SANDBOX_APPROVED_CANDIDATE_SHA: candidateSha,
    GP_GIVING_SANDBOX_PUBLISHABLE_KEY: publicKey,
    GP_GIVING_SANDBOX_PUBLIC_TOKENIZATION_KEY: 'abcdef-abcdef-abcdef-abcdef',
    GP_GIVING_SANDBOX_MERCHANT_REFERENCE: 'merchant-example',
    PAYMENTS_SERVER_ONLY: 'must-stay-private',
  };
  const production = { publishableKey: 'different-production-key' };
  const ready = gpSandboxPreviewConfiguration(env, production);
  assert.equal(ready.project, project);
  assert.equal(ready.candidateSha, candidateSha);
  assert.doesNotMatch(JSON.stringify(ready), /must-stay-private/);
  for (const patch of [{ CONTEXT: 'production' }, { CONTEXT: 'branch-deploy' }, { BRANCH: 'main' },
    { GP_GIVING_SANDBOX_PREVIEW_ENABLED: 'false' }]) {
    assert.equal(gpSandboxPreviewConfiguration({ ...env, ...patch }, production), null);
  }
  for (const patch of [{ COMMIT_REF: 'b'.repeat(40) }, { DEPLOY_PRIME_URL: 'https://championlifechurch.netlify.app' },
    { GP_GIVING_SANDBOX_PUBLISHABLE_KEY: 'sb_secret_wrong' }, { GP_GIVING_SANDBOX_PUBLIC_TOKENIZATION_KEY: 'server-key' }]) {
    assert.throws(() => gpSandboxPreviewConfiguration({ ...env, ...patch }, production), /configuration/);
  }
});

test('edge runtime rejects placeholders and cannot dispatch without the dedicated intent claim', async () => {
  const routes = [
    { designation: 'Online', mid: '8494014', processor_id: 'processor1' },
    { designation: 'Youth', mid: '8494076', processor_id: 'processor2' },
    { designation: 'Kids', mid: '8494077', processor_id: 'processor3' },
    { designation: 'SowGo Outreach', mid: '8494089', processor_id: 'processor4' },
  ];
  const env = {
    SUPABASE_URL: project, SUPABASE_ANON_KEY: publicKey, SUPABASE_SERVICE_ROLE_KEY: serviceKey,
    GP_GIVING_SANDBOX_ENABLED: 'true', GP_GIVING_SANDBOX_PREVIEW_ORIGIN: origin,
    GP_GIVING_SANDBOX_APPROVED_CANDIDATE_SHA: candidateSha, GP_GIVING_SANDBOX_TEST_ACTOR_IDS: actor,
    GP_GIVING_SANDBOX_SECRET_VERSION: '1', GP_GIVING_SANDBOX_VERIFIED_ROUTES: JSON.stringify(routes),
    [`PAYMENTS_${gatewayId.replaceAll('-', '').toUpperCase()}_SANDBOX_V1`]: 'mock-scope-credential-only',
  };
  for (const patch of [
    { SUPABASE_URL: 'https://exdocjbmylgxssanymjk.supabase.co' },
    { GP_GIVING_SANDBOX_VERIFIED_ROUTES: JSON.stringify([{ ...routes[0], processor_id: 'placeholder-online' }, ...routes.slice(1)]) },
    { GP_GIVING_SANDBOX_TEST_ACTOR_IDS: '' },
  ]) {
    const settings = { ...env, ...patch };
    assert.equal(readGpGivingRuntime(key => settings[key] || '', noCall).config.enabled, false);
  }
  const claims = [];
  const { config, processor } = readGpGivingRuntime(key => env[key] || '', async (url, options) => {
    assert.equal(url, `${project}/rest/v1/rpc/gp_giving_claim_nmi_sandbox_intent`);
    assert.equal(options.redirect, 'error');
    claims.push(JSON.parse(options.body));
    return readJson(false);
  });
  assert.equal(config.sandbox, true);
  assert.equal(config.testOperatorIds.size, 0);
  await assert.rejects(processor.enrollVault({ cardToken, idempotencyKey: 'fixture-enroll' }), /Resolve the recorded sandbox intent/);
  assert.equal(claims.length, 1);
  assert.equal(claims[0].p_gateway, gatewayId);
  assert.equal(claims[0].p_operation, 'enroll');
});

test('sandbox enrollment allows only the approved actor, binds the request to the candidate and scopes one vault intent per donor', async () => {
  const calls = [];
  const processor = { async enrollVault(payload) {
    calls.push(payload);
    return { state: 'enrolled', vaultReference: 'nmi_vault:vault-example', preauthorizationAmountCents: 0 };
  } };
  const fetcher = async (url, options) => {
    if (url.endsWith('/auth/v1/user')) return readJson({ id: actor, email_confirmed_at: 'fixture' });
    const { p_action, p_payload } = JSON.parse(options.body);
    if (p_action === 'prepare') return readJson({ person_id: personId, needs_preauthorization: true });
    assert.equal(p_payload.vault_reference, 'nmi_vault:vault-example');
    return readJson({ enrolled: true });
  };
  const handle = createGpGivingEnrollmentHandler(allowlistedConfig, { fetcher, processor });
  const body = { organizationId, cardToken, requestKey: checkoutId };
  assert.equal((await handle(request(body, { sha: 'b'.repeat(40) }))).status, 403);
  assert.equal((await handle(request({ ...body, cardToken: 'gp-test-card:approved' }))).status, 400);
  assert.equal((await handle(request({ ...body, setupToken: 'a'.repeat(64) }))).status, 400);
  assert.equal((await handle(request(body))).status, 200);
  assert.deepEqual(calls, [{ cardToken, idempotencyKey: `${organizationId}:${personId}` }]);
});

test('hosted card fields mount only for the reviewed sandbox merchant and send one opaque token', async () => {
  const root = new URL('../../', import.meta.url);
  const [html, script] = await Promise.all([
    readFile(new URL('gp-giving-enrollment.html', root), 'utf8'),
    readFile(new URL('assets/js/gp-giving-enrollment.js', root), 'utf8'),
  ]);
  const fixture = { sandbox: true, project, publicKey, publishableKey: publicKey, organizationId,
    origin, candidateSha, tokenizationKey: 'abcdef-abcdef-abcdef-abcdef', merchantReference: 'approved-merchant' };
  const cases = [
    { testMode: false, merchantId: fixture.merchantReference },
    { testMode: true, merchantId: 'another-merchant' },
    { testMode: true, merchantId: fixture.merchantReference },
  ];
  for (const [index, response] of cases.entries()) {
    const dom = new JSDOM(html, { url: `${origin}/gp-giving-enrollment.html`, runScripts: 'outside-only' });
    const { window } = dom;
    let hosted;
    let destroyed = false;
    const sent = [];
    window.CHAMPION_GP_GIVING = fixture;
    window.supabase = { createClient: () => ({ auth: { getSession: async () => ({
      data: { session: { access_token: 'synthetic-session' } },
    }) } }) };
    window.NmiSandboxComponent = {
      async createNmiToken(key) { assert.equal(key, fixture.tokenizationKey); return { ...response, currencies: ['USD'] }; },
      mountNmiPayments(_, settings) { hosted = settings; return { destroy() { destroyed = true; } }; },
    };
    window.fetch = async (url, options) => { sent.push({ url, options }); return readJson({ status: 'enrolled' }); };
    try {
      window.eval(script);
      await new Promise(resolve => setImmediate(resolve));
      if (index < 2) {
        assert.equal(hosted, undefined);
        assert.equal(sent.length, 0);
        continue;
      }
      const form = window.document.getElementById('gp-enrollment-form');
      const button = form.querySelector('button');
      assert.equal(form.querySelector('input'), null);
      assert.equal(button.disabled, true);
      hosted.onChange({ complete: true, token: '1234512345123451' });
      assert.equal(button.disabled, true);
      hosted.onChange({ complete: true, token: cardToken, lookupData: { ignored: true } });
      assert.equal(button.disabled, false);
      form.dispatchEvent(new window.Event('submit', { cancelable: true }));
      form.dispatchEvent(new window.Event('submit', { cancelable: true }));
      await new Promise(resolve => setImmediate(resolve));
      assert.equal(destroyed, true);
      assert.equal(sent.length, 1);
      assert.equal(sent[0].url, `${project}/functions/v1/gp-giving-enrollment`);
      assert.equal(sent[0].options.headers['X-GP-Candidate-Sha'], candidateSha);
      const body = JSON.parse(sent[0].options.body);
      assert.equal(body.cardToken, cardToken);
      assert.deepEqual(Object.keys(body).sort(), ['cardToken', 'organizationId', 'requestKey']);
      assert.equal(window.localStorage.length, 0);
      assert.equal(window.sessionStorage.length, 0);
    } finally {
      window.close();
    }
  }
});

test('sandbox settlement observes a shared sale once, stages a held receipt and restricts adjustments to its allowlisted actor', async () => {
  const calls = [];
  const ledger = { id: checkoutId, legs: [
    { id: legId, transactionReference: 'provider-123', state: 'submitted' },
    { id: secondLeg, transactionReference: 'provider-123', state: 'submitted' },
  ] };
  const fetcher = async (url, options) => {
    if (url.endsWith('/auth/v1/user')) return readJson({ id: actor, email: receiptEmail, email_confirmed_at: 'fixture' });
    const { p_action, p_payload } = JSON.parse(options.body);
    if (url.endsWith('gp_giving_enrollment_service')) return readJson({ person_id: personId, vault_reference: 'nmi_vault:fixture' });
    assert.equal(p_payload.personId, personId);
    calls.push(p_action);
    if (p_action === 'get') return readJson(ledger);
    if (p_action === 'leg') return readJson({ ...ledger.legs[0], mid: '8494014', amountCents: 10000 });
    if (p_action === 'observe') {
      for (const leg of ledger.legs) leg.state = p_payload.state;
      return readJson(null);
    }
    if (p_action === 'claim' && url.endsWith('gp_giving_receipt')) {
      assert.equal(p_payload.recipient, receiptEmail);
      return readJson(null);
    }
    if (p_action === 'claim') {
      assert.equal(p_payload.legId, legId);
      assert.equal(p_payload.operation, 'refund');
      return readJson(null);
    }
    assert.fail(`Unexpected action ${p_action}`);
  };
  let observations = 0;
  const processor = { async status(input) {
    observations++;
    assert.equal(input.transactionReference, 'provider-123');
    return { transactionReference: input.transactionReference, state: 'settled', statementDescriptor: 'Exact descriptor' };
  } };
  const ordinary = createGpGivingCheckoutHandler(allowlistedConfig, fetcher, processor, noCall);
  const authorized = createGpGivingCheckoutHandler({ ...allowlistedConfig, testOperatorIds: new Set([actor]) },
    fetcher, processor, noCall);
  const unrelated = createGpGivingCheckoutHandler({ ...allowlistedConfig, testActorIds: new Set([otherActor]) },
    fetcher, processor, noCall);
  const adjust = { action: 'refund', checkoutId, legId };
  assert.equal((await ordinary(request(adjust))).status, 403);
  assert.equal((await unrelated(request(adjust))).status, 401);
  assert.equal((await authorized(request({ ...adjust, amountCents: 500 }))).status, 400);
  assert.equal((await ordinary(request({ action: 'settle', checkoutId }))).status, 200);
  assert.equal(observations, 1);
  assert.deepEqual(calls, ['get', 'leg', 'observe', 'get', 'claim']);
  assert.equal((await authorized(request(adjust))).status, 200);
  assert.deepEqual(calls.slice(-2), ['claim', 'get']);
});
