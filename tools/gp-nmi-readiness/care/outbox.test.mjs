// Local, disposable PostgreSQL and in-memory sink only. No outbound mail.
import { strict as assert } from 'node:assert';
import { createHash, randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { drainNotices as pinned } from './outbox.mjs';

const { PGlite } = createRequire(new URL('../../backend-tests/package.json', import.meta.url))('@electric-sql/pglite');
const db = new PGlite('memory://');
const read = name => readFileSync(new URL(name, import.meta.url), 'utf8');
// Substitute only the inbox pin in the in-memory module. There is no mutable
// address override in the worker. First prove the unchanged module refuses it.
const address = 'donor@example.invalid';
const hash = createHash('sha256').update(address).digest('hex');
const code = read('./outbox.mjs').replace(/const inboxHash = '[a-f0-9]{64}'/, `const inboxHash = '${hash}'`)
  .replace("'./notices.mjs'", JSON.stringify(new URL('./notices.mjs', import.meta.url).href));
const { drainNotices, verifyInbox } = await import('data:text/javascript;base64,' +
  Buffer.from(code + '\n//# sourceURL=outbox.fixture.mjs\n').toString('base64'));
const at = '2026-12-26T13:30:00Z';
const person = randomUUID();
const sent = [];
const sink = {
  now: () => new Date(at),
  recipientFor: async id => { assert.equal(id, person); return address; },
  send: async envelope => {
    sent.push(envelope);
    assert.deepEqual(envelope.to, [address]);
    assert.match(envelope.subject, /^\[TEST\]/);
    assert.match(envelope.html, /src="cid:champion-life-gold"/);
    assert.equal(envelope.attachments.length, 1);
    return { id: 'synthetic-' + sent.length };
  }
};
const query = async (sql, args = []) => (await db.query(sql, args)).rows;
const row = async id => (await query('select * from gp_care_1376550.notice where id=$1', [id]))[0];
async function seed(kind, status, change = {}, overrides = {}, currency = 'USD') {
  const gift = randomUUID(), id = randomUUID();
  const reference = kind === 'receipt' ? randomUUID() : null;
  const facts = {
    brand: 'SowGo Outreach', fund: 'SowGo Outreach Monthly Partner', currency, cents: 503,
    frequency: 'monthly', expiry: '2027-01', last4: '0042', nextDue: '2027-01-26',
    cycle: 2, methodVersion: 1, retryOn: kind === 'failed' ? '2026-12-29' : null
  };
  const schedule = { ...facts, id: gift, merchant: '1376550', processor: 'SowGo', status, ...change };
  const payload = { ...facts, reference, kind, occurredOn: at.slice(0, 10), ...overrides };
  await query('insert into gp_care_1376550.schedule values ($1,$2,$3)', [gift, person, JSON.stringify(schedule)]);
  if (reference) await query(`insert into gp_care_1376550.operation(id,gift,cycle,slot,state,reference,at_time)
    values($1,$2,1,'scheduled','paid',$3,$4)`, [reference, gift, 'fixture-' + id, at]);
  await query(`insert into gp_care_1376550.notice(id,gift,dedupe,payload,created)
    values($1,$2,$3,$4,$5)`, [id, gift, kind, JSON.stringify(payload), at]);
  return { gift, id };
}
const counts = (accepted = 0, suppressed = 0, review = 0) => ({ accepted, suppressed, review });
try {
  await db.exec(read('./care.sql'));
  await seed('expiry', 'active');
  assert.deepEqual(await pinned(db, sink), counts(0, 0, 1));
  assert.equal(sent.length, 0);

  const ids = [];
  for (const currency of ['USD', 'CAD']) {
    for (const [kind, status] of Object.entries({
      failed:'at_risk', lapsed:'lapsed', receipt:'active', expiry:'active',
      update_link:'lapsed', card_changed:'active', cancelled:'cancelled'
    })) ids.push((await seed(kind, status, {}, {}, currency)).id);
  }
  assert.deepEqual(await drainNotices(db, { ...sink, now: '2026-12-26T13:29:59Z' }), counts());
  const results = await Promise.all([drainNotices(db, sink), drainNotices(db, sink)]);
  assert.equal(results[0].accepted + results[1].accepted, ids.length);
  assert.equal(sent.length, 14);
  assert.equal(new Set(sent.map(m => m.idempotencyKey)).size, 14);
  for (const id of ids) {
    assert.equal((await row(id)).state, 'accepted');
    assert.equal((await row(id)).inbox_at, null);
    assert.ok(sent.some(e => e.idempotencyKey === 'gp-care-1376550-' + id));
  }
  const id = ids[2];
  const envelope = sent.find(e => e.idempotencyKey.endsWith(id));
  const proof = { id, folder: 'inbox', transportId: (await row(id)).transport_id,
    subject: envelope.subject, receivedAt: '2026-12-26T13:31:00Z', recipient: address };
  const verify = async (observed, expected) => observed.transportId === proof.transportId &&
    expected.html === envelope.html && expected.text === envelope.text;
  for (const patch of [
    { folder:'delivered' }, { id:ids[0] }, { transportId:'other' }, { recipient:'other@example.invalid' },
    { subject:'wrong' }, { receivedAt:'2026-12-25T00:00:00Z' }
  ]) await assert.rejects(verifyInbox(db, { ...proof, ...patch }, verify));
  await assert.rejects(verifyInbox(db, proof, async () => false));
  assert.equal((await row(id)).state, 'accepted');
  assert.equal(await verifyInbox(db, proof, verify), 'inbox');
  assert.equal(await verifyInbox(db, proof, verify), 'inbox');
  await assert.rejects(verifyInbox(db, { ...proof, receivedAt:'2026-12-28T00:00:00Z' }, verify));

  // Replacement, successful recovery, a later attempt and cancellation each
  // invalidate prior reminders. A committed claim does not freeze eligibility.
  for (const kind of ['failed','lapsed','update_link']) {
    await seed(kind, 'active', { cycle: 3 });
    await seed(kind, 'cancelled');
    await seed(kind, kind === 'failed' ? 'at_risk' : 'lapsed', { methodVersion: 2 });
  }
  await seed('expiry', 'active', { methodVersion: 2 });
  await seed('expiry', 'cancelled');
  await seed('failed', 'at_risk', { retryOn:'2027-01-02' });
  assert.deepEqual(await drainNotices(db, sink), counts(0, 12));
  const race = await seed('failed', 'at_risk');
  let durableClaim = false;
  assert.deepEqual(await drainNotices(db, { ...sink, recipientFor: async () => {
    durableClaim = (await row(race.id)).state === 'sending';
    await query(`update gp_care_1376550.schedule set data=data || '{"methodVersion":2}'::jsonb where id=$1`, [race.gift]);
    return address;
  }}), counts(0, 1));
  assert.equal(durableClaim, true);
  await seed('receipt', 'active', {}, { reference: randomUUID() });
  await seed('expiry', 'active', {}, { cents: 504 });
  assert.deepEqual(await drainNotices(db, sink), counts(0, 0, 2));
  await seed('failed', 'at_risk');
  assert.deepEqual(await drainNotices(db, { ...sink, recipientFor: () => 'other@example.invalid' }), counts(0, 0, 1));
  assert.equal(sent.length, 14);

  const unknown = await seed('expiry', 'active');
  let handoffs = 0;
  assert.deepEqual(await drainNotices(db, { ...sink, send: async () => {
    handoffs++;
    throw Error('unknown handoff');
  }}), counts(0, 0, 1));
  assert.equal((await row(unknown.id)).state, 'review');
  const crash = await seed('expiry', 'active');
  const lostClaim = { transaction: async fn => { await db.transaction(fn); throw Error('claim acknowledgement lost'); } };
  await assert.rejects(drainNotices(lostClaim, sink), /claim acknowledgement lost/);
  assert.equal((await row(crash.id)).state, 'sending');
  await seed('expiry', 'active');
  let calls = 0;
  const lostAccept = { transaction: async fn => {
    const result = await db.transaction(fn);
    if (++calls === 2) throw Error('acceptance acknowledgement lost');
    return result;
  }};
  assert.deepEqual(await drainNotices(lostAccept, sink), counts(1));
  assert.deepEqual(await drainNotices(db, sink), counts());
  assert.equal(handoffs, 1);
  assert.equal(sent.length, 15);
  assert.equal(new Set(sent.map(m => m.idempotencyKey)).size, 15);
  console.log('PASS offline PGlite. 14 USD/CAD notices across 2 drains, 13 stale suppressed, 8 bad inbox proofs refused, 1 synthetic proof idempotent. Unknown and lost acknowledgements never resent. No real mail.');
} finally { await db.close(); }
