// Private, offline only. The caller supplies a trusted synthetic owner and UTC
// anchor. This module has no browser action, gateway, scheduler or payment store.
import {readFileSync} from 'node:fs';
import {isDeepStrictEqual as same} from 'node:util';
import {intentDate, planIntent} from './intent.mjs';

const titles = new Map(JSON.parse(readFileSync(new URL('../held-catalog.json',import.meta.url)))
  .flatMap(r=>r.funds));
const disclosure = 'TEST rehearsal. I agree to storing a test payment method and giving separately to each fund as shown. Only recurring lines repeat until I cancel them. No payment method will be stored and no payment will run in this rehearsal.';
const schema = 'gp_recurring_rehearsal';
const check = ok => { if (!ok) throw Error('Recurring rehearsal held'); };
const id = s => typeof s==='string' &&
  /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(s) &&
  !['142b386e-c88e-4e16-b0b5-cc6da822824a','960c7207-aea4-4036-990f-de78fcd47573'].includes(s);
const exact = (item,keys) => item && Object.getPrototypeOf(item)===Object.prototype &&
  Object.keys(item).length===keys.length && keys.every(k=>Object.hasOwn(item,k));

export function recurringRehearsal(db, routing, owner) {
  check(id(owner) && typeof db?.host==='string' && db.host.startsWith('/tmp/gp-recur-'));
  const map = structuredClone(routing);

  async function review(reviewId, gift, anchor) {
    check(id(reviewId));
    const plan = await planIntent(map,gift,anchor);
    check(plan.merchant==='1370202' && !plan.payable && plan.lines.some(l=>l.schedule));
    const terms = {review:reviewId, merchant:plan.merchant, version:'recurring-rehearsal-v1',
      disclosure, currency:plan.currency, anchor,
      lines:plan.lines.map(({code,amount_minor,frequency,destination,schedule})=>{
        check(titles.has(code));
        return {code,title:titles.get(code),amount_minor,frequency,destination,next:schedule?.next ?? null};
      })};
    const result = await db.query(`insert into ${schema}.reviews(id,owner_id,terms)
      values($1,$2,$3) on conflict (id) do nothing`,[reviewId,owner,terms]);
    if (!result.rowCount) {
      const stored = await inspect(reviewId);
      check(same(stored.terms,terms));
    }
    return terms;
  }

  async function inspect(reviewId) {
    check(id(reviewId));
    const {rows} = await db.query(`select r.terms, r.reviewed_at, a.accepted_at,
        coalesce((select jsonb_agg(to_jsonb(i)-'owner_id' order by i.code)
          from ${schema}.instructions i where i.review_id=r.id and i.owner_id=r.owner_id),'[]') as schedules
      from ${schema}.reviews r left join ${schema}.acceptances a on a.review_id=r.id
      where r.id=$1 and r.owner_id=$2`,[reviewId,owner]);
    check(rows.length===1);
    return rows[0];
  }

  // Affirm both disclosures and bind them to the entire reviewed document.
  // Never derive the schedule from the caller's copy. SQL reads the saved terms.
  async function accept(decision) {
    check(exact(decision,['terms','storeMethod','repeatUntilCancelled']) &&
      decision.storeMethod===true && decision.repeatUntilCancelled===true);
    const terms = structuredClone(decision.terms);
    check(id(terms?.review));
    const {rowCount} = await db.query(`insert into ${schema}.acceptances
        (review_id,owner_id,store_method,repeat_until_cancelled)
      select id,owner_id,true,true from ${schema}.reviews
        where id=$1 and owner_id=$2 and terms=$3::jsonb
      on conflict (review_id) do nothing`,[terms.review,owner,terms]);
    if (rowCount===1) return 'recorded';
    const stored = await inspect(terms.review);
    check(stored.accepted_at && same(stored.terms,terms));
    return 'already_recorded';
  }

  async function cancel(target) {
    check(exact(target,['review','code','schedule']));
    const {review,code,schedule}=target;
    check(id(review) && id(schedule) && titles.has(code));
    const {rowCount} = await db.query(`insert into ${schema}.cancellations
        (schedule_id,owner_id,review_id,code)
      select id,owner_id,review_id,code from ${schema}.instructions
        where id=$1 and owner_id=$2 and review_id=$3 and code=$4
      on conflict (schedule_id) do nothing`,[schedule,owner,review,code]);
    if (rowCount===1) return 'cancelled';
    const stored = await inspect(review);
    check(stored.schedules.some(s=>s.id===schedule && s.code===code && s.state==='cancelled'));
    return 'already_cancelled';
  }

  // A calendar projection is for inspection only. It cannot enqueue work.
  async function project(reviewId, cycle) {
    check(Number.isSafeInteger(cycle) && cycle>0);
    const {schedules} = await inspect(reviewId);
    return schedules.filter(s=>s.state==='held').map(s=>({
      code:s.code, currency:s.currency, amount_minor:s.amount_minor,
      date:intentDate(s.anchor,s.frequency,cycle)
    }));
  }
  return Object.freeze({review,inspect,accept,cancel,project});
}
