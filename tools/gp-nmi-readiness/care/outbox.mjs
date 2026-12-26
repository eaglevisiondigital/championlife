// TEST server only. No transport, credentials, scheduled invocation or
// recipient input from the browser. Provider acceptance is never inbox proof.
import { createHash } from 'node:crypto';
import { renderNotice } from './notices.mjs';

const inboxHash = '369b727e15aa10e94fa4dc082f5b37b9f783b0e905b40074690d5189fd9f6b00';
export const allowed = address => typeof address === 'string' &&
  createHash('sha256').update(address).digest('hex') === inboxHash;
const check = ok => { if (!ok) throw Error('Hold recurring TEST notice for review'); };
const timestamp = value => new Date(value).toISOString();

// Commit the claim before any handoff. A crash leaves "sending" for review.
// This worker never reclaims an uncertain delivery, even after a restart.
async function claim(db, until) {
  return db.transaction(async tx => {
    const result = await tx.query(`
      with candidate as (
        select n.id,s.person from gp_care_1376550.notice n
        join gp_care_1376550.schedule s on s.id=n.gift
        where n.state='queued' and n.created<=$1 and s.data->>'busy' is null
        order by n.created,n.id limit 1 for update of n skip locked
      )
      update gp_care_1376550.notice n set state='sending'
      from candidate c where n.id=c.id and n.state='queued'
      returning n.id,n.gift,c.person`, [until]);
    return result.rows[0];
  });
}

async function finish(tx, id, state, transport = null) {
  const result = await tx.query(`update gp_care_1376550.notice set state=$2,transport_id=$3
    where id=$1 and state='sending' and transport_id is null returning state`, [id, state, transport]);
  check(result.rows.length === 1);
  return state;
}

function current(data, payload, day) {
  if (payload.kind === 'receipt') return true; // Historical payment, checked against its operation below.
  if (payload.kind === 'cancelled') return data.status === 'cancelled';
  if (data.status === 'cancelled' || data.methodVersion !== payload.methodVersion) return false;
  if (payload.kind === 'card_changed') return true;
  if (data.status === 'review') return false;
  // Expiry belongs to a card, not one payment cycle. A normal installment
  // must not drop the single pre-notice for a still-expiring card.
  if (payload.kind === 'expiry') return data.expiry === payload.expiry && data.expiry >= day.slice(0, 7);
  if (data.cycle !== payload.cycle) return false;
  switch (payload.kind) {
    case 'failed':
      return data.status === 'at_risk' && data.retryOn === payload.retryOn &&
        (!payload.retryOn || payload.retryOn > day);
    case 'lapsed':
      return data.status === 'lapsed';
    case 'update_link':
      return ['at_risk', 'lapsed'].includes(data.status);
    default:
      throw Error('Unknown TEST notice');
  }
}

async function dispatch(tx, item, recipient, until, send) {
  // Re-read under a schedule lock after recipient resolution. A card change,
  // cancellation or recovery that committed in between must win.
  const { rows } = await tx.query(`select s.data,n.payload from gp_care_1376550.schedule s
    join gp_care_1376550.notice n on n.gift=s.id
    where s.id=$1 and s.person=$2 and n.id=$3 and n.state='sending'
      and n.transport_id is null for update of s,n`, [item.gift, item.person, item.id]);
  check(rows.length === 1 && allowed(recipient));
  const { data, payload } = rows[0];
  check(data.merchant === '1376550' && data.id === item.gift && !data.busy &&
    Number.isSafeInteger(payload.methodVersion) && Number.isSafeInteger(payload.cycle) &&
    (payload.processor === undefined || payload.processor === data.processor) &&
    ['brand','fund','frequency','currency','cents'].every(k => payload[k] === data[k]));
  if (!current(data, payload, until.slice(0, 10))) return finish(tx, item.id, 'suppressed');
  if (payload.kind === 'receipt') {
    const paid = await tx.query(`select id from gp_care_1376550.operation
      where gift=$1 and id=$2 and state='paid' and reference is not null`, [item.gift, payload.reference]);
    check(paid.rows.length === 1);
  }
  // Pass only the notice coordinates to the server-side delivery boundary.
  const result = await send({
    to: [recipient], idempotencyKey: 'gp-care-1376550-' + item.id,
    ...renderNotice(payload)
  }, tx, {id:item.id, gift:item.gift, person:item.person, kind:payload.kind, operation:payload.reference});
  check(!result?.error && typeof result?.id === 'string' && /^[a-zA-Z0-9_-]{1,120}$/.test(result.id));
  return finish(tx, item.id, 'accepted', result.id);
}

export async function drainNotices(db, { send, recipientFor, now = Date.now }) {
  check(typeof send === 'function' && typeof recipientFor === 'function');
  const until = timestamp(typeof now === 'function' ? now() : now);
  const counts = { accepted: 0, suppressed: 0, review: 0 };
  for (;;) {
    const item = await claim(db, until);
    if (!item) return counts;
    try {
      const recipient = await recipientFor(item.person);
      const outcome = await db.transaction(tx => dispatch(tx, item, recipient, until, send));
      counts[outcome]++;
    } catch {
      // A lost commit acknowledgement may already have recorded acceptance.
      // Only move a still-unresolved claim to review. Never repeat send().
      const state = await db.transaction(async tx => {
        const { rows } = await tx.query('select state from gp_care_1376550.notice where id=$1 for update', [item.id]);
        if (rows[0]?.state === 'sending') return finish(tx, item.id, 'review');
        check(['accepted', 'inbox', 'suppressed'].includes(rows[0]?.state));
        return rows[0].state === 'inbox' ? 'accepted' : rows[0].state;
      });
      counts[state]++;
    }
  }
}

// The trusted verifier must compare actual inbox evidence with this exact
// rendered notice. A sender response or provider delivery flag is insufficient.
export async function verifyInbox(db, proof, verify) {
  check(proof?.folder === 'inbox' && allowed(proof.recipient) && typeof verify === 'function');
  const receivedAt = timestamp(proof.receivedAt);
  return db.transaction(async tx => {
    const { rows } = await tx.query(`select payload,state,inbox_at from gp_care_1376550.notice
      where id=$1 and transport_id=$2 and state in ('accepted','inbox') and created<=$3
      for update`, [proof.id, proof.transportId, receivedAt]);
    check(rows.length === 1);
    const expected = renderNotice(rows[0].payload);
    check(expected.subject === proof.subject && await verify(proof, expected) === true);
    if (rows[0].state === 'inbox') check(timestamp(rows[0].inbox_at) === receivedAt);
    else await tx.query(`update gp_care_1376550.notice set state='inbox', inbox_at=$2
      where id=$1 and state='accepted'`, [proof.id, receivedAt]);
    return 'inbox';
  });
}
