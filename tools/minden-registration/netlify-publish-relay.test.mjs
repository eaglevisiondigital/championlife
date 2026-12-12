import assert from 'node:assert/strict';
import { createHash, createHmac } from 'node:crypto';
import test from 'node:test';
import { createNetlifyPublishRelay } from './netlify-publish-relay.mjs';

const siteId = '2b2af9ba-7001-4e96-9aef-44f012cc4397';
const deployId = '6b1a0875eb351e5ec34f29f0';
const olderDeploy = '6b19f98ca0e504dd30a80b98';
const siteApi = `https://api.netlify.com/api/v1/sites/${siteId}`;
const dispatchApi = 'https://api.github.com/repos/eaglevisiondigital/championlife/dispatches';
const signatureSecret = 'fixture-netlify-signature-secret';
const netlifyToken = 'fixture-netlify-read-token';
const githubToken = 'fixture-github-dispatch-token';
const rawPayload = ` { "site_id": "${siteId}", "id": "${deployId}", "title": "Minden — verify" }\n`;

function sign(rawBody, { algorithm = 'HS256', issuer = 'netlify' } = {}) {
  const base64 = (payload) => Buffer.from(JSON.stringify(payload)).toString('base64url');
  const header = base64({ alg: algorithm, typ: 'JWT' });
  const claims = base64({ iss: issuer, sha256: createHash('sha256').update(rawBody).digest('hex') });
  const mac = createHmac('sha256', signatureSecret).update(`${header}.${claims}`).digest('base64url');
  return `${header}.${claims}.${mac}`;
}

function webhook({ body = rawPayload, signature = sign(body), event = 'deploy_created' } = {}) {
  const headers = { 'X-Webhook-Signature': signature };
  if (event) headers['X-Netlify-Event'] = event;
  return new Request('https://watcher.example/netlify', {
    method: 'POST', body,
    headers,
  });
}

function fixture({ published = deployId, context = 'production', failure = null, scopedSite = siteId } = {}) {
  const calls = [];
  const relay = createNetlifyPublishRelay({
    signatureSecret, netlifyToken, githubToken,
    async request(url, options) {
      calls.push({ url, ...options });
      if (url === failure) return new Response(`${netlifyToken} ${githubToken}`, { status: 403 });
      if (url === siteApi) return Response.json({ id: siteId, published_deploy: { id: published } });
      if (url === `${siteApi}/deploys/${deployId}`) {
        return Response.json({ id: deployId, site_id: scopedSite, context, state: 'ready', published_at: '2026-12-10T14:41:27.092Z' });
      }
      assert.equal(url, dispatchApi);
      return new Response(null, { status: 204 });
    },
  });
  return { calls, relay };
}

test('rejects byte tampering, incorrect JWS algorithm or issuer before any lookup', async () => {
  const { calls, relay } = fixture();
  for (const incoming of [
    webhook({ body: rawPayload.trim(), signature: sign(rawPayload) }),
    webhook({ signature: sign(rawPayload, { algorithm: 'HS512' }) }),
    webhook({ signature: sign(rawPayload, { issuer: 'other' }) }),
    webhook({ signature: 'forged' }),
  ]) {
    assert.equal((await relay(incoming)).status, 401);
  }
  assert.deepEqual(calls, []);
});

test('rejects authenticated requests for another site and invalid IDs', async () => {
  const { calls, relay } = fixture();
  assert.equal((await relay(webhook({ body: rawPayload.replace(siteId, 'other-site') }))).status, 403);
  assert.equal((await relay(webhook({ body: rawPayload.replace(deployId, '../untrusted') }))).status, 400);
  assert.deepEqual(calls, []);
});

test('ignores an ordinary ready build when the exact deploy is not published', async () => {
  const { calls, relay } = fixture({ published: olderDeploy });
  const event = webhook({ body: JSON.stringify({ site_id: siteId, id: deployId, state: 'ready', context: 'production' }) });
  assert.equal((await relay(event)).status, 204);
  assert.deepEqual(calls.map(({ url }) => url), [siteApi]);
});

for (const [event, context] of [
  ['deploy_created', 'production'], ['deploy_restored', 'deploy-preview'],
  ['deploy_locked', 'deploy-preview'], [null, 'production'],
]) {
  test(`dispatches an exact live ${context} deploy with ${event ?? 'no event header'}`, async () => {
    const { calls, relay } = fixture({ context });
    assert.equal((await relay(webhook({ event }))).status, 202);
    assert.deepEqual(calls.map(({ url }) => url), [siteApi, `${siteApi}/deploys/${deployId}`, dispatchApi]);
    for (const call of calls.slice(0, 2)) {
      assert.equal(call.headers.Authorization, `Bearer ${netlifyToken}`);
      assert.equal(call.redirect, 'error');
    }
    assert.equal(calls[2].headers.Authorization, `Bearer ${githubToken}`);
    assert.equal(calls[2].method, 'POST');
    assert.deepEqual(JSON.parse(calls[2].body), {
      event_type: 'championlife-production-published', client_payload: { deploy_id: deployId },
    });
  });
}

test('rejects a scoped Netlify deploy response from the wrong site', async () => {
  const { calls, relay } = fixture({ scopedSite: 'other-site' });
  assert.equal((await relay(webhook())).status, 502);
  assert.deepEqual(calls.map(({ url }) => url), [siteApi, `${siteApi}/deploys/${deployId}`]);
});

test('returns a bounded failure without including an upstream error body', async () => {
  const { relay } = fixture({ failure: dispatchApi });
  const response = await relay(webhook());
  assert.equal(response.status, 502);
  assert.equal(await response.text(), 'Publication verification or dispatch failed.');
});
