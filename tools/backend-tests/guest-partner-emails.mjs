import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';
import { handleGuestIntake } from '../../supabase/functions/_shared/guest-intake.mjs';
import { createGuestDeliveryHandler } from '../../supabase/functions/guest-flow-delivery/worker.mjs';
import { createHandler as createPartnerHandler } from '../../supabase/functions/outreach-partner-submit/gateway.mjs';

const migration = '20261205000100_guest_partner_emails.sql';
const churchOrigin = 'https://championlifefwb.com';
const preview207 = 'https://deploy-preview-207--championlifechurch.netlify.app';
const approvedInboxHash = 'e45685bdbb31efc6b2d7e45a9c12794050d52599ff0334fdb2dd1c0eb44e9adb';
const sha256 = (value) => createHash('sha256').update(value).digest('hex');

export async function runGuestPartnerEmailProof({
  db, readFile, migrationOrder, siteOrigin = churchOrigin, deliver, runId,
  firstVisitVideoPending = false, approvedInbox
}) {
  const live = typeof deliver === 'function';
  if (live && (siteOrigin !== preview207 || !/^[a-f0-9]{40}$/.test(runId ?? '') ||
      firstVisitVideoPending !== true || typeof approvedInbox !== 'string' ||
      sha256(approvedInbox) !== approvedInboxHash)) {
    throw new Error('The guest and partner email proof transport is not configured.');
  }

  const query = async (sql, params = []) => (await db.query(sql, params)).rows;
  const value = async (sql, params) => (await query(sql, params))[0]?.value;
  const register = (payload) => value('select public.record_guest_intake($1::jsonb) as value', [
    { visitNumber: 1, interests: [], wantsPrayer: false, ...payload }
  ]);
  const partner = (payload) => value('select public.outreach_partner_gateway($1::jsonb, $2::text) as value', [
    payload, sha256('synthetic-partner-signup-network')
  ]);

  const guestEmail = 'guest-preview+three-emails@example.invalid';
  const partnerEmail = 'partner-preview+three-emails@example.invalid';
  const firstVisit = {
    requestId: randomUUID(), visitNumber: 1, firstName: 'Avery & Jo', lastName: 'Fixture', email: guestEmail
  };
  const secondVisit = { requestId: randomUUID(), visitNumber: 2 };
  const makePartner = (number, email, frequency = 'Monthly', brand = 'sowgo') => ({
    brand, source_path: '/partner/', request_key: randomUUID(), fields: {
      'first-name': 'Morgan', 'last-name': 'Fixture', email,
      'address-line-1': '1 Example Street', city: 'Example', 'state-province': 'FL',
      'postal-code': '32548', phone: `85055501${number}`,
      'commitment-amount': '25.75', 'commitment-frequency': frequency
    }
  });

  const config = {
    enabled: true, supabaseUrl: 'https://isolated-preview.example.invalid',
    siteOrigin,
    showPendingVideo: firstVisitVideoPending,
    serviceKey: 'synthetic-service-role',
    invokeSecret: 'synthetic-worker-secret-for-mail-test', resendKey: 'synthetic-resend-key',
    emailFrom: 'Champion Life <outreach@auth.championlifefwb.com>'
  };

  async function connectionCard(payload, cookie = '') {
    let receipt;
    const request = new Request(`${config.siteOrigin}/.netlify/functions/guest-intake`, {
      method: 'POST', headers: { Origin: config.siteOrigin, 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify(payload)
    });
    const response = await handleGuestIntake(request, {
      url: config.supabaseUrl, key: config.serviceKey, expectedOrigin: config.siteOrigin, syntheticOnly: true,
      fetcher: async (url, options) => {
        assert.equal(url.origin, config.supabaseUrl);
        const body = JSON.parse(options.body);
        if (url.pathname === '/rest/v1/rpc/guest_intake_prefill') {
          return Response.json(await value('select public.guest_intake_prefill($1) as value', [body.p_token_hash]));
        }
        assert.equal(url.pathname, '/rest/v1/rpc/record_guest_intake');
        receipt = await register(body.p_payload);
        return Response.json(receipt);
      }
    });
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { ok: true });
    return { receipt, cookie: response.headers.get('set-cookie')?.split(';')[0] };
  }

  const partnerConfig = {
    url: 'https://abcdefghijklmnopqrst.supabase.co', serviceKey: config.serviceKey,
    origins: [config.siteOrigin], hostnames: [new URL(config.siteOrigin).hostname],
    action: 'outreach_partner', pepper: 'synthetic-partner-network-fingerprint',
    turnstileSecret: 'synthetic-turnstile-secret'
  };
  const handlePartner = createPartnerHandler(partnerConfig, async (url, options) => {
    if (url === 'https://challenges.cloudflare.com/turnstile/v0/siteverify') {
      return Response.json({ success: true, action: partnerConfig.action, hostname: partnerConfig.hostnames[0] });
    }
    assert.equal(url, `${partnerConfig.url}/rest/v1/rpc/outreach_partner_gateway`);
    const { p_data, p_network } = JSON.parse(options.body);
    return Response.json(await value('select public.outreach_partner_gateway($1, $2) as value', [p_data, p_network]));
  });
  async function partnerForm(payload) {
    const response = await handlePartner(new Request(`${partnerConfig.url}/functions/v1/outreach-partner-submit`, {
      method: 'POST', headers: { Origin: config.siteOrigin, 'Content-Type': 'application/json', 'cf-connecting-ip': '192.0.2.1' },
      body: JSON.stringify({ payload, turnstile_token: randomUUID() })
    }));
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { accepted: true });
  }

  const providerSender = 'Pastor Roddy and Pastor Danielle Shaffer <outreach@auth.championlifefwb.com>';
  const claims = [];
  const providerPosts = [];
  const providerIds = new Map();
  let verifiedLivePosts;
  const fetcher = async (endpoint, request) => {
    const url = String(endpoint);
    assert.equal(request.method, 'POST');
    const body = JSON.parse(request.body);
    if (url === `${config.supabaseUrl}/rest/v1/rpc/guest_flow_delivery`) {
      assert.equal(request.headers.Authorization, `Bearer ${config.serviceKey}`);
      const { p_action, p_id, p_lease, p_data } = body;
      const result = await value('select public.guest_flow_delivery($1, $2, $3, $4) as value', [
        p_action, p_id, p_lease, p_data
      ]);
      if (result.state === 'sending') claims.push(result);
      return Response.json(result);
    }
    assert.equal(url, 'https://api.resend.com/emails');
    assert.equal(request.headers.Authorization, `Bearer ${config.resendKey}`);
    const key = request.headers['Idempotency-Key'];
    const kind = claims.find(({ id }) => key === `guest-flow-v1/${id}`)?.kind;
    assert.ok(kind);
    let id = randomUUID();
    if (verifiedLivePosts && kind !== 'manual-follow-up') {
      assert.deepEqual(body, verifiedLivePosts.get(kind), 'Only the verified fixture payload can reach the provider.');
      assert.ok(!providerIds.has(kind));
      const delivery = await deliver({
        kind, body: { ...body, to: [approvedInbox] },
        idempotencyKey: `guest-partner-proof/pr207/${runId}/${kind}`
      });
      id = delivery.id;
      providerIds.set(kind, id);
    }
    providerPosts.push({ body, id, key });
    return Response.json({ id });
  };

  const drain = async () => {
    const handler = createGuestDeliveryHandler(config, { fetcher });
    const response = await handler(new Request('https://worker.example.invalid/guest-flow-delivery', {
      method: 'POST', headers: { Authorization: `Bearer ${config.invokeSecret}` }
    }));
    const result = await response.json();
    assert.equal(response.status, 200, JSON.stringify(result));
    assert.equal(result.state, 'processed');
    return result.counts;
  };

  const nextSteps = 'https://sowgo.org/next-steps/';
  const dreamTrack = `${config.siteOrigin}/dream-track-access.html`;
  const expected = [
    {
      kind: 'first-visit-email', email: guestEmail, firstName: firstVisit.firstName,
      subject: 'Thank you for being our guest today at Champion Life', headline: 'We Are So Thankful You Came',
      links: [['Explore Next Steps', nextSteps]]
    },
    {
      kind: 'second-visit-email', email: guestEmail, firstName: firstVisit.firstName,
      subject: 'You came back - welcome back to Champion Life', headline: 'Welcome Back, We Saved You a Seat',
      links: [['Register for Dream Track', dreamTrack], ['Explore Next Steps', nextSteps]]
    },
    {
      kind: 'partner-welcome', email: partnerEmail, firstName: 'Morgan',
      subject: 'Welcome to the family, Partner', headline: 'The Power of Partnership',
      links: [
        ['Champion Life Website', churchOrigin], ['Watch a Service', 'https://www.youtube.com/@ChampionLifeFWB'],
        ['SowGo', 'https://sowgo.org'], ['Next Steps', nextSteps], ['Dream Track', dreamTrack]
      ]
    }
  ];

  await db.exec(await readFile('tools/backend-tests/fixtures/supabase-test-bootstrap.sql'));
  await db.exec(await readFile('supabase/bootstrap/automatic-rls.sql'));
  assert.ok(migrationOrder.includes(migration));
  for (const sql of migrationOrder.filter((name) => name !== migration)) {
    await db.exec(await readFile(`supabase/migrations/${sql}`));
  }

  const legacyEmail = 'prior-guest@example.invalid';
  const legacyTokenHash = sha256('prior-return-token');
  const legacyGuest = {
    requestId: randomUUID(), firstName: 'Prior', lastName: 'Guest', email: legacyEmail,
    newReturnTokenHash: legacyTokenHash
  };
  const legacyPartner = makePartner(21, 'prior-partner@example.invalid');
  await db.exec('set role service_role');
  const legacyVisit = await register(legacyGuest);
  await register({ requestId: randomUUID(), visitNumber: 2, returnTokenHash: legacyTokenHash });
  assert.deepEqual(await partner(legacyPartner), { accepted: true });
  await db.exec('reset role');
  await query(`select private.enqueue_guest_flow_event(
    (select id from public.organizations where slug = 'champion-life'), $1, 'manual-follow-up', $2::jsonb
  )`, [randomUUID(), { person_id: legacyVisit.personId, email: legacyEmail }]);
  await db.exec(await readFile(`supabase/migrations/${migration}`));

  await db.exec('set role service_role');
  assert.deepEqual(await register(legacyGuest), { ...legacyVisit, replayed: true });
  assert.equal((await register({ requestId: randomUUID(), visitNumber: 2, returnTokenHash: legacyTokenHash })).visitNumber, 2);
  assert.deepEqual(await partner(legacyPartner), { accepted: true });

  const { receipt: initial, cookie } = await connectionCard(firstVisit);
  assert.equal(initial.visitNumber, 1);
  assert.match(cookie, /^__Secure-champion_guest_return=[a-f\d]{64}$/);
  assert.deepEqual((await connectionCard(firstVisit)).receipt, { ...initial, replayed: true });
  assert.equal((await connectionCard({ ...firstVisit, requestId: randomUUID() })).receipt.personId, initial.personId);
  const { receipt: returning } = await connectionCard(secondVisit, cookie);
  assert.equal(returning.personId, initial.personId);
  assert.equal(returning.visitNumber, 2);
  assert.deepEqual((await connectionCard(secondVisit, cookie)).receipt, { ...returning, replayed: true });
  const returnAgain = async (visitNumber) => (
    await connectionCard({ requestId: randomUUID(), visitNumber }, cookie)
  ).receipt.visitNumber;
  assert.equal(await returnAgain(2), 2);
  assert.equal(await returnAgain(3), 3);
  assert.equal(await returnAgain(2), 3);
  await register({ requestId: randomUUID(), firstName: 'No email', lastName: 'Fixture' });

  const signUp = makePartner(22, partnerEmail);
  for (const payload of [signUp, signUp, makePartner(23, 'weekly@example.invalid', 'Weekly'),
    makePartner(24, 'champion-life@example.invalid', 'Monthly', 'champion-life')]) {
    await partnerForm(payload);
  }
  await db.exec('begin');
  await register({ requestId: randomUUID(), firstName: 'Rolled back', lastName: 'Fixture',
    email: 'rolled-back@example.invalid' });
  assert.deepEqual(await partner(makePartner(25, 'rolled-back-partner@example.invalid')), { accepted: true });
  await db.exec('rollback');

  const legacyClaim = () => value("select public.guest_flow_delivery('claim', null, null, '{\"email\":true}') as value");
  await db.exec('begin');
  assert.equal((await legacyClaim()).kind, 'manual-follow-up');
  assert.deepEqual(await legacyClaim(), { state: 'empty' });
  await db.exec('rollback');

  if (live) await db.exec('begin');
  assert.deepEqual(await drain(), { accepted: 4 });
  assert.deepEqual(await drain(), {});
  assert.equal(providerPosts.length, 4);
  assert.equal(new Set(providerPosts.map(({ key }) => key)).size, 4);

  const proof = [];
  for (const { kind, email, firstName, subject, headline, links } of expected) {
    const matchingClaims = claims.filter((record) => record.kind === kind);
    assert.equal(matchingClaims.length, 1, `one ${kind} claim after repeated triggers`);
    const [claim] = matchingClaims;
    assert.equal(claim.destination, email);
    assert.equal(claim.first_name, firstName);
    const post = providerPosts.find(({ key }) => key === `guest-flow-v1/${claim.id}`);
    assert.ok(post, `expected a provider payload for ${kind}`);
    assert.equal(post.body.subject, subject);
    assert.equal(post.body.from, providerSender);
    assert.deepEqual(post.body.to, [email]);
    assert.ok(post.body.text.includes(`Dear ${firstName},`));

    const html = post.body.html;
    assert.ok(html.includes(`>${headline}</h1>`));
    assert.ok(html.includes(`<p>Dear ${firstName.replaceAll('&', '&amp;')},</p>`));
    assert.ok(html.includes('Pastor Roddy and Pastor Danielle Shaffer'));
    assert.ok(html.includes(`src="${siteOrigin}/assets/images/logo-gold.png" alt="Champion Life Church"`));
    const actualLinks = [...html.matchAll(/<a href="([^"]+)"[^>]*>([^<]+)<\/a>/g)]
      .map(([, href, label]) => [label, href]);
    assert.deepEqual(actualLinks, links);

    const pendingVideo = firstVisitVideoPending && kind === 'first-visit-email';
    for (const marker of ['A video from Pastor Roddy', 'Awaiting David’s link']) {
      assert.equal(html.includes(marker), pendingVideo);
      assert.equal(post.body.text.includes(marker), pendingVideo);
    }
    proof.push({ kind, post, firstName: claim.first_name, headline, links: actualLinks, pendingVideo });
  }

  const oldPost = providerPosts.find(({ body }) => body.to[0] === legacyEmail);
  assert.deepEqual(oldPost?.body, {
    from: config.emailFrom, to: [legacyEmail], subject: 'Your invitation to Dream Track', text: [
      'Thank you for connecting with Champion Life!',
      'Dream Track is a seven-lesson course that helps you learn about Champion Life and take your next step toward serving.',
      `Learn more and sign up: ${config.siteOrigin}/guest-dream-track.html`
    ].join('\n\n')
  });

  // Re-run after validating the entire synthetic payload, including the repeat count.
  // Only these captured messages may be sent. The existing invitation stays mocked.
  if (live) {
    await db.exec('rollback');
    claims.length = 0;
    providerPosts.length = 0;
    verifiedLivePosts = new Map(proof.map(({ kind, post }) => [kind, post.body]));
    assert.deepEqual(await drain(), { accepted: 4 });
    assert.deepEqual(await drain(), {});
    assert.equal(providerIds.size, 3);
    assert.equal(new Set(providerIds.values()).size, 3);
  } else {
    // A distinct sign-up for the same address should retain its own receipt.
    await partnerForm(signUp);
    assert.deepEqual(await drain(), {});
    await partnerForm({ ...signUp, request_key: randomUUID() });
    assert.deepEqual(await drain(), { accepted: 1 });
    assert.equal(providerPosts.at(-1).body.subject, expected[2].subject);
    assert.notEqual(providerPosts.at(-1).key, providerPosts.find(({ body }) => body.to[0] === partnerEmail).key);
  }

  await db.exec('reset role');
  const deliveries = await query(`select id, state, attempts, provider_id from private.guest_delivery_targets`);
  for (const post of providerPosts) {
    const delivery = deliveries.find(({ id }) => post.key === `guest-flow-v1/${id}`);
    assert.ok(delivery);
    assert.equal(delivery.state, 'accepted');
    assert.equal(delivery.attempts, 1);
    assert.equal(delivery.provider_id, post.id);
  }
  return {
    emails: proof.map(({ kind, post, firstName, headline, links, pendingVideo }) => ({
      kind, subject: post.body.subject, sender: post.body.from, firstName, headline, links,
      trigger: kind === 'partner-welcome' ? 'Outreach partner form handler' : 'Connection Card handler',
      sendsAfterRepeatedTrigger: 1, pendingVideo, renderedHtml: post.body.html,
      ...(live ? { providerId: providerIds.get(kind) } : {})
    }))
  };
}
