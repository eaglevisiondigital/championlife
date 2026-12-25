// Private, offline only. The caller supplies a trusted synthetic owner and UTC
// anchor. This module has no browser action, gateway, scheduler or payment store.
import {readFileSync} from 'node:fs';
import {isDeepStrictEqual as same} from 'node:util';
import {intentDate, planIntent} from './intent.mjs';

const titles = new Map(JSON.parse(readFileSync(new URL('../held-catalog.json',import.meta.url)))
  .flatMap(r=>r.funds));
const disclosure = 'TEST rehearsal. I agree to storing a test payment method and giving separately to each fund as shown. Only recurring lines repeat until I cancel them. No payment method will be stored and no payment will run in this rehearsal.';
const editDisclosure = 'TEST rehearsal. I agree to storing a test payment method and repeating only the edited fund as shown until I cancel it. Other funds keep their existing terms. Cancelled funds stay cancelled. No payment method will be stored and no payment will run in this rehearsal.';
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

  async function writeReview(previous, reviewId, gift, anchor, editCode=null) {
    check(id(reviewId) && (previous===null || (id(previous) && previous!==reviewId)));
    const plan = await planIntent(map,gift,anchor);
    check(plan.merchant==='1370202' && !plan.payable && plan.lines.some(l=>l.schedule));
    const terms = {review:reviewId, merchant:plan.merchant, version:'recurring-rehearsal-v1',
      disclosure, currency:plan.currency, anchor,
      lines:plan.lines.map(({code,amount_minor,frequency,destination,schedule})=>{
        check(titles.has(code));
        return {code,title:titles.get(code),amount_minor,frequency,destination,next:schedule?.next ?? null};
      })};
    if (previous!==null) terms.replaces=previous;
    if (editCode!==null) {
      const {rows}=await db.query(`select c.code from ${schema}.cancellations c
        join ${schema}.reviews r using (owner_id,root_id)
        where r.id=$1 and r.owner_id=$2 order by c.code`,[previous,owner]);
      terms.editCode=editCode;
      terms.cancelledCodes=rows.map(r=>r.code);
      terms.disclosure=editDisclosure;
      check(!terms.cancelledCodes.includes(editCode));
    }
    const result = await db.query(`insert into ${schema}.reviews(id,owner_id,terms,previous_id)
      values($1,$2,$3,$4) on conflict (id) do nothing`,[reviewId,owner,terms,previous]);
    if (!result.rowCount) {
      const stored = await inspect(reviewId);
      check(!stored.replaced && same(stored.terms,terms));
    }
    return terms;
  }

  // New gifts and edits are distinct. An edit must name the exact version
  // being replaced and gets a fresh ID. It never copies earlier agreements.
  const review = (reviewId,gift,anchor)=>writeReview(null,reviewId,gift,anchor);
  const replace = async (previous,reviewId,gift,anchor)=>{
    check(id(previous));
    return writeReview(previous,reviewId,gift,anchor);
  };

  // A line edit cannot supply sibling terms, a destination, or a new anchor.
  // Currency is an assertion about the selected gift, never a conversion.
  async function replaceFund(previous,reviewId,edit) {
    check(exact(edit,['code','currency','amount_minor','frequency']));
    const {code,currency,amount_minor,frequency}=edit;
    check(titles.has(code) && ['weekly','biweekly','monthly'].includes(frequency));
    check(id(previous));
    const {rows}=await db.query(`select r.terms from ${schema}.reviews parent
      join ${schema}.reviews r using (root_id,owner_id)
      join ${schema}.acceptances a on a.review_id=r.id
      where parent.id=$1 and parent.owner_id=$2 and r.revision<=parent.revision
      order by r.revision desc limit 1`,[previous,owner]);
    check(rows.length===1);
    const {terms}=rows[0];
    const target=terms.lines.find(l=>l.code===code);
    check(currency===terms.currency && target && target.next &&
      (amount_minor!==target.amount_minor || frequency!==target.frequency));
    const lines=terms.lines.map(l=>l.code===code ? {code,amount_minor,frequency} :
      {code:l.code,amount_minor:l.amount_minor,frequency:l.frequency});
    return writeReview(previous,reviewId,{currency,lines},terms.anchor,code);
  }

  async function inspect(reviewId) {
    check(id(reviewId));
    const {rows} = await db.query(`select r.terms, r.reviewed_at, a.accepted_at, r.revision,
        exists(select from ${schema}.reviews v where v.previous_id=r.id) as replaced,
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
    check(!stored.replaced && stored.accepted_at && same(stored.terms,terms));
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
      on conflict (root_id,code) do nothing`,[schedule,owner,review,code]);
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

  // One snapshot of the donor's held schedules across gifts and currencies.
  // Preserve the originating review and schedule IDs for cancellation.
  async function portfolio() {
    const {rows}=await db.query(`select r.root_id, to_jsonb(i)-'owner_id' as line
      from ${schema}.instructions i join ${schema}.reviews r on r.id=i.review_id
      where i.owner_id=$1 and i.state='held' order by i.currency,r.root_id,i.code`,[owner]);
    const totals={},seen=new Set();
    const schedules=rows.map(({root_id,line})=>{
      const key=root_id+':'+line.code;
      check(!seen.has(key) && !line.active && line.next_run_at===null);
      seen.add(key);
      const bucket=totals[line.currency]??={};
      const n=(bucket[line.frequency]??0)+line.amount_minor;
      check(Number.isSafeInteger(n));
      bucket[line.frequency]=n;
      return {root_id,...line};
    });
    return {schedules,totals};
  }
  return Object.freeze({review,replace,replaceFund,inspect,accept,cancel,project,portfolio});
}
