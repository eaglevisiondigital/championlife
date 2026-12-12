import assert from 'node:assert/strict';
import test from 'node:test';
import { checkPublication } from './check-publication.mjs';

const siteId = '2b2af9ba-7001-4e96-9aef-44f012cc4397';
const expectedDeploy = '6b1a0875eb351e5ec34f29f0';
const anotherDeploy = '6b19f98ca0e504dd30a80b98';

function fixture({ currentId = expectedDeploy, context = 'production', publishedAt = '2026-12-10T14:41:27Z' } = {}) {
  const requests = [];
  const request = async (url, options) => {
    assert.equal(new URL(url).origin, 'https://api.netlify.com');
    assert.equal(options.redirect, 'error');
    requests.push(url);
    return Response.json(requests.length === 1
      ? { published_deploy: { id: currentId } }
      : { id: expectedDeploy, context, state: 'ready', published_at: publishedAt });
  };
  const options = { siteId, expectedDeploy, token: 'fixture-token', request };
  return { options, requests };
}

test('checks the exact production publication before and after the live smoke', async () => {
  for (const phase of ['before', 'after']) {
    const { options, requests } = fixture();
    assert.deepEqual(await checkPublication({ ...options, phase }), { id: expectedDeploy, context: 'production' });
    assert.deepEqual(requests.map(url => new URL(url).pathname), [
      `/api/v1/sites/${siteId}`,
      `/api/v1/sites/${siteId}/deploys/${expectedDeploy}`,
    ]);
  }
});

test('rejects a ready build with no publication record or a superseded publication', async () => {
  const unpublished = fixture({ publishedAt: null });
  await assert.rejects(checkPublication({ ...unpublished.options, phase: 'before' }), /no ready publication record/);
  const superseded = fixture({ currentId: anotherDeploy });
  await assert.rejects(checkPublication({ ...superseded.options, phase: 'after' }), /is not current/);
  assert.equal(superseded.requests.length, 1);
});

test('a promoted Deploy Preview still gets a live browser check and fails the context check', async () => {
  const before = fixture({ context: 'deploy-preview' });
  const after = fixture({ context: 'deploy-preview' });
  assert.equal((await checkPublication({ ...before.options, phase: 'before' })).context, 'deploy-preview');
  await assert.rejects(checkPublication({ ...after.options, phase: 'after' }), /was built in deploy-preview context/);
});
