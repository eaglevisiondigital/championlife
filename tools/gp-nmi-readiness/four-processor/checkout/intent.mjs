// Private, held checkout planning for 1370202. No credentials, order store,
// dispatch or scheduler. The executable one-time contract stays unchanged.
import {checkoutPlan} from '../plan.mjs';

const frequencies = new Set(['once', 'weekly', 'biweekly', 'monthly']);
function requireIntent(ok) {
  if (!ok) throw Error('Invalid TEST gift intent');
}
function fields(value, keys) {
  requireIntent(value && Object.getPrototypeOf(value) === Object.prototype &&
    Object.keys(value).length === keys.length && keys.every(k => Object.hasOwn(value, k)));
}
function anchorDate(anchor) {
  requireIntent(typeof anchor === 'string' && /^[1-9]\d{3}-\d\d-\d\d$/.test(anchor));
  const date = new Date(anchor + 'T00:00:00Z');
  requireIntent(Number.isFinite(date.valueOf()) && date.toISOString().slice(0, 10) === anchor);
  return date;
}

// Project a future cycle from the *original* UTC date, never the last
// clipped date. January 31 -> February 28/29 -> March 31.
export function intentDate(anchor, frequency, cycle = 1) {
  const date = anchorDate(anchor);
  requireIntent(frequencies.has(frequency) && Number.isSafeInteger(cycle) && cycle > 0);
  if (frequency === 'once') return null;
  if (frequency === 'monthly') {
    const day = date.getUTCDate();
    date.setUTCMonth(date.getUTCMonth() + cycle + 1, 0);
    date.setUTCDate(Math.min(day, date.getUTCDate()));
  } else {
    date.setUTCDate(date.getUTCDate() + cycle * (frequency === 'weekly' ? 7 : 14));
  }
  requireIntent(date.getUTCFullYear() <= 9999);
  return date.toISOString().slice(0, 10);
}

// One currency per gift. Never net across currencies or add unrelated
// intervals together. Only server-derived lines enter this accumulator.
function totalsFor(lines) {
  const totals = {};
  for (const {currency, frequency, amount_minor} of lines) {
    const bucket = totals[currency] ??= {};
    bucket[frequency] = (bucket[frequency] ?? 0) + Number(amount_minor);
    requireIntent(Number.isSafeInteger(bucket[frequency]));
  }
  for (const bucket of Object.values(totals)) Object.freeze(bucket);
  return Object.freeze(totals);
}

// The caller supplies the rehearsal anchor separately. Never accept a donor
// start date, schedule, route or price summary. Copy every term before await.
export async function planIntent(routing, gift, anchor) {
  fields(gift, ['currency', 'lines']);
  anchorDate(anchor);
  const {currency, lines} = gift;
  requireIntent(Array.isArray(lines) && lines.length >= 1 && lines.length <= 8 &&
    Object.keys(lines).length === lines.length);
  const terms = [], cadence = [];
  for (let i = 0; i < lines.length; i++) {
    requireIntent(Object.hasOwn(lines, i));
    const line = lines[i];
    fields(line, ['code', 'amount_minor', 'frequency']);
    const {code, amount_minor, frequency} = line;
    requireIntent(frequencies.has(frequency));
    terms.push({code, amount_minor});
    cadence.push(frequency);
  }
  // Reuse the actual checkout's pinned map, amount and designation checks.
  // Discard the planner's ephemeral UUIDs. This result cannot be reserved.
  const plan = await checkoutPlan(routing, crypto.randomUUID(), terms, currency);
  const intents = plan.legs.map(({code, amount_minor, destination, processor, mid}, i) => {
    const frequency = cadence[i];
    const next = intentDate(anchor, frequency);
    const schedule = next === null ? null : Object.freeze({anchor, next, active: false});
    return Object.freeze({code, amount_minor, currency, frequency, destination, processor, mid, schedule});
  });
  return Object.freeze({merchant: plan.merchant, mode: 'intent_only', payable: false,
    currency, lines: Object.freeze(intents), totals: totalsFor(intents)});
}

// Compare independent gift plans, e.g. one USD and one CAD. Never trust a
// caller's aggregate or accept a hybrid-currency checkout.
export async function planBatch(routing, gifts, anchor) {
  requireIntent(Array.isArray(gifts) && gifts.length > 0);
  const plans = await Promise.all(Array.from(gifts, gift => planIntent(routing, gift, anchor)));
  return Object.freeze({plans: Object.freeze(plans), totals: totalsFor(plans.flatMap(p => p.lines))});
}
