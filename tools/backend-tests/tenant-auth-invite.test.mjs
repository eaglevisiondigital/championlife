import assert from 'node:assert/strict';
import { test } from 'node:test';
import { inviteTarget, prepareTenantInvite, sendTenantInvite } from '../tenant-auth/invite.mjs';

const projectUrl = 'https://unyjjdymahfsbwmravbk.supabase.co';
const origin = 'https://deploy-preview-221--championlifechurch.netlify.app';
const productionUrl = 'https://exdocjbmylgxssanymjk.supabase.co';
const canonicalOrigin = 'https://championlifefwb.com';
const pins = {
  denied: ['exdocjbmylgxssanymjk'],
  branches: { preview: 'unyjjdymahfsbwmravbk' },
  previewBuilds: { preview: { origin } }
};
const target = inviteTarget(projectUrl, origin, { canonicalOrigin }, pins);
const recipient = 'bessemer-fixture@example.test';
const next = '/staff-outreach-registration.html?campaign=Bessemer#registration';
const adminKey = 'synthetic-admin-secret-at-least-32-bytes';
const id = '96239654-69c8-44e3-8890-008fe27d0286';

test('the sender binds the tenant and Auth authority to the same environment', () => {
  assert.equal(target.production, false);
  assert.equal(inviteTarget(productionUrl, canonicalOrigin, { canonicalOrigin }, pins).production, true);
  assert.throws(() => inviteTarget(productionUrl, origin, { canonicalOrigin }, pins), /pinned/);
  assert.throws(() => inviteTarget(projectUrl, canonicalOrigin, { canonicalOrigin }, pins), /pinned/);
  assert.throws(() => inviteTarget(projectUrl, origin.replace('221', '220'), { canonicalOrigin }, pins), /pinned/);
});

test('the two brands use one finish flow and keep only safe local destinations', () => {
  const sowgo = prepareTenantInvite({ recipient, brand: 'sowgo', next }, target);
  const redirect = new URL(sowgo.redirect);
  assert.equal(redirect.origin, origin);
  assert.equal(redirect.pathname, '/account/champion-life/finish/sowgo');
  assert.equal(redirect.searchParams.get('next'), next);
  const church = prepareTenantInvite({ recipient, brand: 'champion-life' }, target);
  assert.equal(church.redirect, origin + '/account/champion-life/finish');
  for (const next of ['//other.example', '/%2fother.example', '/%252fother.example',
    '/%5Cother.example', '/page?bad=%0d', 'https://other.example/', '/account/champion-life/finish',
    '/outreach-login.html', '/page?code=old-auth-code', '/page#token_hash=old-auth-token']) {
    assert.throws(() => prepareTenantInvite({ recipient, brand: 'sowgo', next }, target), /invite destination/i);
  }
  assert.throws(() => prepareTenantInvite({ recipient: 'real@championlifefwb.com', brand: 'sowgo' }, target), /synthetic/);
  assert.throws(() => prepareTenantInvite({ recipient: 'a@example.test,b@example.test', brand: 'sowgo' }, target), /one valid/);
});

test('the real sender API contract delivers the chosen template and records administrator-only branding', async () => {
  const invite = prepareTenantInvite({ recipient, brand: 'sowgo', next }, target);
  const calls = [];
  const result = await sendTenantInvite(invite, target, adminKey, async (url, options) => {
    calls.push({ url: new URL(url), ...options });
    return Response.json({ id, email: recipient });
  });
  assert.equal(result, id);
  assert.deepEqual(calls.map(call => [call.url.origin, call.url.pathname, call.method, call.redirect]), [
    [projectUrl, '/auth/v1/invite', 'POST', 'error'],
    [projectUrl, '/auth/v1/admin/users/' + id, 'PUT', 'error']
  ]);
  assert.equal(calls[0].url.searchParams.get('redirect_to'), invite.redirect);
  assert.deepEqual(JSON.parse(calls[0].body), { email: recipient });
  assert.deepEqual(JSON.parse(calls[1].body), { app_metadata: { gp_invite_brand: 'sowgo' } });
  assert.ok(calls.every(call => call.headers.apikey === adminKey && call.headers.Authorization === 'Bearer ' + adminKey));
});

test('the sender stops on a confirmed identity or ambiguous invite and reports a brand-only repair after acceptance', async () => {
  const invite = prepareTenantInvite({ recipient, brand: 'champion-life' }, target);
  await assert.rejects(sendTenantInvite(invite, target, adminKey, async () =>
    Response.json({ error_code: 'email_exists' }, { status: 422 })), /already has a confirmed account/);
  await assert.rejects(sendTenantInvite(invite, target, adminKey, async () => {
    throw new Error('Connection lost');
  }), /outcome is unknown/);
  let calls = 0;
  await assert.rejects(sendTenantInvite(invite, target, adminKey, async () => {
    calls += 1;
    return calls === 1 ? Response.json({ id, email: recipient }) : Response.json({}, { status: 503 });
  }), /Record gp_invite_brand=champion-life/);
  assert.equal(calls, 2);
});
