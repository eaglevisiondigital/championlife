import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { test } from 'node:test';
import { openServeFixture, syntheticTenant } from './serve-teams.fixture.mjs';
import { localPostgres } from './local-postgres.mjs';
import { createServeDeliveryHandler, serveDeliverySender } from '../../supabase/functions/serve-delivery/worker.mjs';

const proofOrigin = process.env.SERVE_EMAIL_PROOF_ORIGIN ?? 'https://serve-proof.example.invalid';
const proofDir = process.env.SERVE_EMAIL_PROOF_DIR;
const config = {
  enabled: true,
  supabaseUrl: 'https://synthetic.supabase.co',
  serviceKey: 'synthetic-service-key',
  invokeSecret: 'synthetic-invocation-key-for-test-only',
  siteOrigin: proofOrigin,
  resendKey: 'synthetic-no-send-key',
  emailFrom: 'Serving Team <serving@example.invalid>',
  syntheticTransport: true
};
const servedMessages = [
  ['request', 'New serving request'],
  ['week-ahead', 'Week-ahead serving summary'],
  ['day-before', 'Day-before serving reminder']
];

async function writeProof(messages, member, serviceDate) {
  if (!proofDir) return;
  await mkdir(proofDir, { recursive: true });
  const files = [];
  for (const [name, subject] of servedMessages) {
    const message = messages.find(item => item.subject === subject && item.to.includes(member.email));
    assert.ok(message, `Missing captured ${subject} email`);
    await writeFile(path.join(proofDir, `${name}.html`), message.html);
    await writeFile(path.join(proofDir, `${name}.txt`), message.text);
    files.push({ html: `${name}.html`, text: `${name}.txt`, subject, to: member.email });
  }
  const links = files.map(file => `<li><a href="${file.html}">${file.subject}</a> · <a href="${file.text}">Plain text</a></li>`).join('\n');
  await writeFile(path.join(proofDir, 'index.html'), `<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Serve Teams email proof</title></head>
<body style="max-width:48rem;margin:2rem auto;padding:0 1rem;font:16px/1.5 system-ui,sans-serif;color:#213332">
<h1>Serve Teams email proof</h1>
<p>The build ran the scheduling transactions and delivery worker against a disposable database with synthetic people. A mock Resend transport captured these rendered emails for the ${serviceDate} Sunday Morning plan. No email was sent.</p>
<ul>${links}</ul>
<p><a href="evidence.json">Evidence manifest</a></p>
</body>
</html>`);
  await writeFile(path.join(proofDir, 'evidence.json'), JSON.stringify({
    source: 'Synthetic scheduling transactions and Serve Teams worker with mock Resend transport',
    revision: process.env.SERVE_EMAIL_PROOF_REVISION || null,
    tenant: syntheticTenant,
    service_date: serviceDate,
    files
  }, null, 2) + '\n');
}

test('serving requests and automatic reminders render from committed synthetic scheduling transactions', async t => {
  const database = process.env.TEST_NATIVE_PG === '1' ? await localPostgres() : undefined;
  const fixture = await openServeFixture({ database });
  t.after(() => fixture.db.close());
  const { as, members, org, plans, positions, scalar, serving } = fixture;
  const { worshipLeader, worshipMember, secondMember } = members;
  const plan = plans[0];
  const captures = [];
  const rpc = (action, id = null, lease = null, data = {}) => scalar(
    'select public.serve_delivery($1::text, $2::uuid, $3::uuid, $4::jsonb) as result', [action, id, lease, data]
  );
  const fetcher = async (url, options) => {
    if (url instanceof URL && url.origin === config.supabaseUrl) {
      assert.equal(url.pathname, '/rest/v1/rpc/serve_delivery');
      assert.equal(options.headers.Authorization, `Bearer ${config.serviceKey}`);
      const { p_action, p_id, p_lease, p_data } = JSON.parse(options.body);
      return Response.json(await rpc(p_action, p_id, p_lease, p_data));
    }
    assert.equal(url, 'https://api.resend.com/emails');
    const message = JSON.parse(options.body);
    assert.ok(message.to.every(email => email.endsWith('@example.invalid')));
    assert.match(options.headers['Idempotency-Key'], /^serve-teams-v1\/[0-9a-f-]{36}$/);
    captures.push({ ...message, key: options.headers['Idempotency-Key'] });
    return Response.json({ id: randomUUID() });
  };
  const handler = createServeDeliveryHandler(config, { fetcher });
  const invoke = (secret = config.invokeSecret) => handler(new Request('https://worker.example.invalid', {
    method: 'POST', headers: { Authorization: `Bearer ${secret}` }
  }));
  const assign = (person, position_id, confirmed = false) => serving(worshipLeader, 'assign', {
    plan_id: plan.id, position_id, person_id: person.person, confirmed, acknowledged_warnings: []
  });
  const respond = (person, assignment_id, state) => serving(person, 'respond', { assignment_id, state });
  const notices = person => as(person.user, 'authenticated', () =>
    scalar('select public.serve_member($1::uuid, null) as result', [org]).then(result => result.notices));
  const queue = days => {
    const at = new Date(new Date(plan.starts_at).getTime() - days * 86_400_000).toISOString();
    return scalar('select private.serve_queue_reminders($1::timestamptz) as result', [at]);
  };

  await assert.rejects(() => as(worshipMember.user, 'authenticated', () => rpc('queue')), { code: '42501' });
  await assert.rejects(() => as(null, 'anon', () => rpc('claim')), { code: '42501' });
  assert.equal((await invoke('incorrect')).status, 403);
  const request = await assign(worshipMember, positions.vocals);
  const declined = await assign(secondMember, positions.sound);
  assert.ok(request.id && declined.id);
  const ownNotices = await notices(worshipMember);
  assert.deepEqual(ownNotices.map(notice => [notice.kind, notice.assignment_id]), [['request', request.id]]);
  await as(null, 'service_role', async () => {
    const response = await invoke();
    assert.equal(response.status, 200, JSON.stringify(await response.clone().json()));
    assert.equal((await response.json()).counts.accepted, 2);
  });
  const mail = captures.find(item => item.to.includes(worshipMember.email));
  assert.equal(mail.subject, 'New serving request');
  assert.match(mail.html, /Worship · Vocals/);
  assert.match(mail.html, /Sunday Morning/);
  assert.match(mail.html, /10:00 AM/);
  assert.ok(mail.text.includes(`organization=${syntheticTenant}#request-${request.id}`));
  await assert.rejects(() => respond(secondMember, request.id, 'confirmed'), { code: '42501' });
  await respond(worshipMember, request.id, 'confirmed');
  await respond(secondMember, declined.id, 'declined');
  assert.ok((await notices(worshipLeader)).some(notice => notice.kind === 'declined' && notice.assignment_id === declined.id
    && notice.message.includes('The slot is open.')));
  assert.equal(await queue(8), 0);
  assert.equal(await queue(7), 1);
  assert.equal(await queue(7), 0);
  assert.equal(await queue(1), 1);
  assert.equal(await queue(1), 0);

  await as(null, 'service_role', async () => {
    const response = await invoke();
    assert.equal(response.status, 200, JSON.stringify(await response.clone().json()));
    assert.equal((await response.json()).counts.accepted, 2);
    assert.deepEqual((await (await invoke()).json()).counts, {});
  });
  const related = captures.filter(item => item.to.includes(worshipMember.email));
  assert.deepEqual(related.map(item => item.subject).sort(), servedMessages.map(([, subject]) => subject).sort());
  assert.ok(related.every(item => item.html.includes('Community Volunteers')));
  assert.deepEqual((await notices(worshipMember)).map(notice => notice.kind).sort(), ['day_reminder', 'request', 'week_reminder']);
  assert.equal(await scalar("select count(*)::integer as result from private.serve_delivery_outbox where state = 'accepted'"), 4);

  const replaced = await assign(secondMember, positions.sound);
  assert.ok(replaced.id, 'a declined assignment reopens the position');
  const claim = await as(null, 'service_role', () => rpc('claim'));
  assert.equal(claim.assignments[0].id, replaced.id);
  await respond(secondMember, replaced.id, 'declined');
  const stale = await as(null, 'service_role', () => rpc('start', claim.id, claim.lease));
  assert.equal(stale.state, 'cancelled', 'delivery rechecks assignment state after claim');
  assert.equal(captures.length, 4);

  let attemptedNetwork = false;
  const live = serveDeliverySender({ ...config, syntheticTransport: false }, async () => {
    attemptedNetwork = true;
    throw new Error('Reserved synthetic address must not reach the provider');
  });
  assert.equal((await live(randomUUID(), JSON.stringify(mail))).state, 'failed');
  assert.equal(attemptedNetwork, false);
  await writeProof(related, worshipMember, plan.plan_date);
});
