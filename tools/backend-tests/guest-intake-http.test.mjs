import assert from 'node:assert/strict';
import { test } from 'node:test';
import netlifyGuestIntake from '../../netlify/functions/guest-intake.mjs';
import { handleGuestIntake, hasPrayerRequest } from '../../supabase/functions/_shared/guest-intake.mjs';

const origin = 'https://championlifefwb.com';
const handlerUrl = `${origin}/.netlify/functions/guest-intake`;
const sample = {
  requestId: 'a84c9cd1-5383-423e-8e98-9c7818409a4f', visitNumber: 1,
  firstName: ' Synthetic ', lastName: 'Guest', email: 'guest-preview@example.invalid',
  interests: ['Small Groups', 'Volunteering'], notes: 'Please keep my family in your prayers.'
};
const backend = { url: 'https://isolated.supabase.co', key: 'test-key' };

function request(body, headers = {}) {
  return new Request(handlerUrl, {
    method: 'POST', headers: { Origin: origin, 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body)
  });
}

test('explicit prayer requests route and ordinary notes stay private from the prayer queue', () => {
  for (const notes of [sample.notes, 'Could you pray for my dad?', 'Prayer request: healing', 'Pray that I find work.', 'Healing for my sister.']) {
    assert.equal(hasPrayerRequest(notes), true, notes);
  }
  for (const notes of ['', 'I work near the church and may attend Sundays.', 'I already pray for the church.', 'No prayer requests.']) {
    assert.equal(hasPrayerRequest(notes), false, notes);
  }
});

test('first visit sends normalized fields and returns only a private, stable browser credential', async () => {
  const calls = [];
  const fetcher = async (url, options) => {
    calls.push({ url: url.pathname, body: JSON.parse(options.body) });
    return Response.json({ registrationId: 'internal-registration', personId: 'internal-person', issueReturnToken: true });
  };
  const first = await handleGuestIntake(request(sample), { ...backend, fetcher });
  const retry = await handleGuestIntake(request(sample), { ...backend, fetcher });
  assert.equal(first.status, 200);
  assert.deepEqual(await first.json(), { ok: true });
  const cookie = first.headers.get('set-cookie');
  assert.match(cookie, /^__Secure-champion_guest_return=[a-f\d]{64};/);
  assert.match(cookie, /HttpOnly; Secure; SameSite=Strict/);
  assert.equal(retry.headers.get('set-cookie'), cookie);
  const { url, body: { p_payload: payload } } = calls[0];
  assert.equal(url, '/rest/v1/rpc/record_guest_intake');
  assert.equal(payload.firstName, 'Synthetic');
  assert.equal(payload.visitNumber, 1);
  assert.equal(payload.spouseName, '');
  assert.deepEqual(payload.kids, []);
  assert.equal(payload.attendedClassToday, false);
  assert.equal(payload.wantsPrayer, true);
  assert.deepEqual(payload.interests, ['Volunteering', 'Small Groups']);
  assert.match(payload.newReturnTokenHash, /^[a-f\d]{64}$/);
  assert.ok(!cookie.includes(payload.newReturnTokenHash));
});

test('a returning guest submits all family answers together without client-supplied household or person IDs', async () => {
  const calls = [];
  const fetcher = async (url, options) => {
    if (url.pathname === '/rest/v1/rpc/guest_intake_prefill') {
      return Response.json({ firstName: 'TEST', lastName: 'Family', email: 'guest-preview+family@example.invalid' });
    }
    calls.push({ path: url.pathname, payload: JSON.parse(options.body).p_payload });
    return Response.json({ registrationId: 'internal-registration', householdId: 'internal-household' });
  };
  const headers = { Cookie: `__Secure-champion_guest_return=${'a'.repeat(64)}` };
  const response = await handleGuestIntake(request({
    requestId: sample.requestId, visitNumber: 2, notes: sample.notes,
    spouseName: '  Taylor   Family ', attendedClassToday: true, householdId: 'untrusted',
    kids: [{ firstName: ' Remy ', age: 0, personId: 'untrusted' }, { firstName: 'Zoë', age: 6 }]
  }, headers), { ...backend, fetcher, syntheticOnly: true });
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { ok: true });
  assert.equal(calls.length, 1);
  const [{ path, payload }] = calls;
  assert.equal(path, '/rest/v1/rpc/record_guest_card_family');
  assert.match(payload.returnTokenHash, /^[a-f\d]{64}$/);
  assert.equal(payload.householdId, undefined);
  assert.equal(payload.spouseName, 'Taylor Family');
  assert.deepEqual(payload.kids, [{ firstName: 'Remy', age: 0 }, { firstName: 'Zoë', age: 6 }]);
  assert.equal(payload.attendedClassToday, true);
  assert.equal(payload.wantsPrayer, true);
});

test('malformed family answers cannot trigger a partial card submission', async () => {
  const child = { firstName: 'TEST', age: 6 };
  const fetcher = () => assert.fail('Database must not be called');
  for (const fields of [
    { spouseName: 'Taylor' }, { spouseName: 3 }, { spouseName: 'T ' + 'a'.repeat(99) },
    { kids: child }, { kids: Array(21).fill(child) }, { kids: [null] },
    { kids: [child, { firstName: ' test ', age: 6 }] },
    ...['', ' ', 'a'.repeat(101), 'A\0B', undefined].map(firstName => ({ kids: [{ ...child, firstName }] })),
    ...[-1, 121, 0.5, '6', null, undefined].map(age => ({ kids: [{ ...child, age }] })),
    { attendedClassToday: 'false' }, { attendedClassToday: 1 }
  ]) {
    const response = await handleGuestIntake(request({ ...sample, ...fields }), { ...backend, fetcher });
    assert.equal(response.status, 400);
  }
});

test('new answers never fall back to a database that ignores them, and family conflicts stay private', async () => {
  const calls = [];
  const fetcher = async url => {
    calls.push(url.pathname);
    return Response.json({ code: 'PGRST202' }, { status: 404 });
  };
  for (const fields of [
    { spouseName: 'Taylor Family' }, { attendedClassToday: true },
    { kids: Array.from({ length: 20 }, (_, i) => ({ firstName: 'TEST', age: 120 - i })) }
  ]) {
    const response = await handleGuestIntake(request({ ...sample, ...fields }), { ...backend, fetcher });
    assert.equal(response.status, 503);
  }
  assert.deepEqual(calls, Array(3).fill('/rest/v1/rpc/record_guest_card_family'));
  const blocked = await handleGuestIntake(request({ ...sample, spouseName: 'Taylor Family' }), {
    ...backend, fetcher: async () => Response.json({
      code: '42501', message: 'Guest family verification required', details: 'private'
    }, { status: 403 })
  });
  assert.equal(blocked.status, 403);
  assert.deepEqual(await blocked.json(), {
    error: { code: 'family_verification', message: 'Please ask the guest team for help recording your family.' }
  });
});

test('prefill requires the browser credential and filters prayer and internal data', async () => {
  let tokenHash;
  const fetcher = async (url, options) => {
    assert.equal(url.pathname, '/rest/v1/rpc/guest_intake_prefill');
    tokenHash = JSON.parse(options.body).p_token_hash;
    return Response.json({
      firstName: 'Synthetic', notes: 'private', personId: 'internal', interests: ['Prayer Request'],
      spouseName: 'Taylor Family', kids: [{ firstName: 'TEST', age: 7 }], attendedClassToday: true
    });
  };
  const missing = await handleGuestIntake(request({ action: 'prefill' }), { ...backend, fetcher });
  assert.deepEqual(await missing.json(), { ok: true, details: null });
  assert.equal(tokenHash, undefined);
  const prefilled = await handleGuestIntake(request({ action: 'prefill' }, {
    Cookie: `__Secure-champion_guest_return=${'a'.repeat(64)}`
  }), { ...backend, fetcher });
  const { details } = await prefilled.json();
  assert.match(tokenHash, /^[a-f\d]{64}$/);
  assert.equal(details.firstName, 'Synthetic');
  assert.equal(details.notes, undefined);
  assert.equal(details.personId, undefined);
  assert.equal(details.interests, undefined);
  assert.equal(details.spouseName, undefined);
  assert.equal(details.kids, undefined);
  assert.equal(details.attendedClassToday, undefined);
});

test('return visits can omit all contact fields and surface a safe unmatched error', async () => {
  const fetcher = async (url, options) => {
    const { p_payload: payload } = JSON.parse(options.body);
    assert.equal(payload.visitNumber, 3);
    assert.equal(payload.firstName, '');
    assert.equal(payload.email, '');
    assert.equal(payload.newReturnTokenHash, null);
    return Response.json({ code: '42501', message: 'Guest match required' }, { status: 403 });
  };
  const response = await handleGuestIntake(request({ requestId: sample.requestId, visitNumber: 3 }), { ...backend, fetcher });
  assert.equal(response.status, 404);
  assert.equal((await response.json()).error.code, 'guest_not_matched');
});

test('invalid, cross-origin, honeypot and synthetic preview requests cannot write', async () => {
  const fetcher = () => assert.fail('Database must not be called');
  const options = { ...backend, fetcher, syntheticOnly: true };
  assert.equal((await handleGuestIntake(request({ ...sample, firstName: '' }), options)).status, 400);
  assert.equal((await handleGuestIntake(request(sample, { Origin: 'https://other.example' }), options)).status, 403);
  assert.equal((await handleGuestIntake(request({ ...sample, email: 'real@example.com' }), options)).status, 403);
  assert.equal((await handleGuestIntake(request({ ...sample, website: 'bot' }), options)).status, 200);
  assert.equal((await netlifyGuestIntake(request(sample), { deploy: { context: 'deploy-preview' } })).status, 503);
});

test('Deploy Preview requires an exact origin and a dedicated non-production database binding', async (t) => {
  const previewOrigin = 'https://deploy-preview-201--championlifechurch.netlify.app';
  const previewRequest = body => new Request(`${previewOrigin}/.netlify/functions/guest-intake`, {
    method: 'POST', headers: { Origin: previewOrigin, 'Content-Type': 'application/json' }, body: JSON.stringify(body)
  });
  const values = {
    GUEST_INTAKE_PREVIEW_ORIGIN: previewOrigin,
    GUEST_INTAKE_PREVIEW_SUPABASE_URL: 'https://abcdefghijklmnopqrst.supabase.co',
    GUEST_INTAKE_PREVIEW_SUPABASE_SERVICE_ROLE_KEY: 'preview-test-key',
    SUPABASE_URL: 'https://exdocjbmylgxssanymjk.supabase.co',
    SUPABASE_SERVICE_ROLE_KEY: 'production-test-key'
  };
  const oldNetlify = globalThis.Netlify;
  globalThis.Netlify = { env: { get: name => values[name] } };
  t.after(() => { globalThis.Netlify = oldNetlify; });

  const fetcher = t.mock.method(globalThis, 'fetch', (url, options) => {
    assert.equal(url.origin, values.GUEST_INTAKE_PREVIEW_SUPABASE_URL);
    assert.equal(options.headers.Authorization, 'Bearer preview-test-key');
    return Response.json({ registrationId: 'internal-registration', issueReturnToken: true });
  });
  const preview = { deploy: { context: 'deploy-preview', published: false } };
  assert.equal((await netlifyGuestIntake(previewRequest(sample), preview)).status, 200);
  assert.equal((await netlifyGuestIntake(previewRequest({ ...sample, email: 'outside-preview@example.com' }), preview)).status, 403);
  assert.equal((await netlifyGuestIntake(request(sample), preview)).status, 503);
  assert.equal((await netlifyGuestIntake(previewRequest(sample), { deploy: { context: 'production', published: true } })).status, 503);
  values.GUEST_INTAKE_PREVIEW_SUPABASE_URL = values.SUPABASE_URL;
  assert.equal((await netlifyGuestIntake(previewRequest(sample), preview)).status, 503);
  values.GUEST_INTAKE_PREVIEW_SUPABASE_URL = 'https://bkbmjisprwmkptywtmih.supabase.co';
  assert.equal((await netlifyGuestIntake(previewRequest(sample), preview)).status, 503);
  assert.equal(fetcher.mock.callCount(), 1);
});

test('preview return cookies cannot prefill or update guests outside the synthetic fixture', async () => {
  const options = {
    ...backend, syntheticOnly: true,
    fetcher: async url => {
      assert.equal(url.pathname, '/rest/v1/rpc/guest_intake_prefill');
      return Response.json({ firstName: 'Fixture', email: 'unrelated-fixture@example.com' });
    }
  };
  const headers = { Cookie: `__Secure-champion_guest_return=${'a'.repeat(64)}` };
  const prefill = await handleGuestIntake(request({ action: 'prefill' }, headers), options);
  assert.deepEqual(await prefill.json(), { ok: true, details: null });
  const returnVisit = await handleGuestIntake(request({ ...sample, visitNumber: 2 }, headers), options);
  assert.equal(returnVisit.status, 403);
});

test('PR #201 and #214 can use the existing binding only for the pinned preview and project', async (t) => {
  const previewOrigin = 'https://deploy-preview-201--championlifechurch.netlify.app';
  const releasePreviewOrigin = 'https://deploy-preview-214--championlifechurch.netlify.app';
  const previewBackend = 'https://lyyunfsiiihivmelnvlt.supabase.co';
  const proofGuest = { ...sample, email: 'proof.guest201@example.com' };
  const values = { SUPABASE_URL: previewBackend, SUPABASE_SERVICE_ROLE_KEY: 'preview-test-key' };
  const preview = { deploy: { context: 'deploy-preview', published: false } };
  const submit = (body, formOrigin = previewOrigin, headers = {}, context = preview) => netlifyGuestIntake(
    new Request(`${formOrigin}/.netlify/functions/guest-intake`, {
      method: 'POST', headers: { Origin: formOrigin, 'Content-Type': 'application/json', ...headers },
      body: JSON.stringify(body)
    }), context
  );
  const oldNetlify = globalThis.Netlify;
  globalThis.Netlify = { env: { get: name => values[name] } };
  t.after(() => { globalThis.Netlify = oldNetlify; });
  const fetcher = t.mock.method(globalThis, 'fetch', (url, options) => {
    assert.equal(url.origin, previewBackend);
    assert.equal(options.headers.Authorization, 'Bearer preview-test-key');
    return url.pathname.endsWith('/guest_intake_prefill')
      ? Response.json({ email: proofGuest.email })
      : Response.json({ registrationId: 'internal-registration', issueReturnToken: true });
  });

  // The unbuilt PR 247 adapter is closed even if another preview has a valid backend.
  const familyOrigin = 'https://deploy-preview-247--championlifechurch.netlify.app';
  assert.equal((await submit(sample, familyOrigin)).status, 503);
  assert.equal(fetcher.mock.callCount(), 0);
  const first = await submit(proofGuest);
  assert.equal(first.status, 200);
  const headers = { Cookie: first.headers.get('set-cookie').split(';')[0] };
  const prefill = await submit({ action: 'prefill' }, previewOrigin, headers);
  assert.equal((await prefill.json()).details.email, proofGuest.email);
  assert.equal((await submit({ requestId: sample.requestId, visitNumber: 2 }, previewOrigin, headers)).status, 200);
  assert.equal((await submit({ ...sample, email: 'guest-preview+gp214@example.invalid' }, releasePreviewOrigin)).status, 200);
  assert.equal((await submit(proofGuest, releasePreviewOrigin)).status, 403);
  assert.equal((await submit(proofGuest, releasePreviewOrigin, {}, {
    deploy: { context: 'deploy-preview', published: true }
  })).status, 503);
  assert.equal((await submit({ ...sample, email: 'another@example.com' })).status, 403);
  assert.equal((await submit(proofGuest, 'https://deploy-preview-202--championlifechurch.netlify.app')).status, 503);
  values.SUPABASE_URL = 'https://exdocjbmylgxssanymjk.supabase.co';
  assert.equal((await submit(proofGuest)).status, 503);
  assert.equal((await submit(proofGuest, releasePreviewOrigin)).status, 503);
  values.SUPABASE_URL = previewBackend;
  values.GUEST_INTAKE_PREVIEW_ORIGIN = previewOrigin;
  assert.equal((await submit(proofGuest)).status, 503);
  assert.equal(fetcher.mock.callCount(), 5);
});
