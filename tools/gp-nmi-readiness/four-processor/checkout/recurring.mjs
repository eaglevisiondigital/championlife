// Private, offline only. The caller supplies a trusted synthetic owner and UTC
// anchor. This module has no browser action, gateway, scheduler or payment store.
import {readFileSync} from 'node:fs';
import {isDeepStrictEqual as same} from 'node:util';
import {intentDate, planIntent} from './intent.mjs';

const titles = new Map(JSON.parse(readFileSync(new URL('../held-catalog.json',import.meta.url)))
  .flatMap(r=>r.funds));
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

  async function writeReview(previous, reviewId, gift, anchor, targets=null) {
    check(id(reviewId) && (previous===null || (id(previous) && previous!==reviewId)));
    const plan = await planIntent(map,gift,anchor);
    check(plan.merchant==='1370202' && !plan.payable && plan.lines.some(l=>l.schedule));
    const {rows:[{disclosure}]}=await db.query(`select ${schema}.review_disclosure($1) as disclosure`,
      [targets?.length??0]);
    const terms = {review:reviewId, merchant:plan.merchant, version:'recurring-rehearsal-v1',
      disclosure, currency:plan.currency, anchor,
      lines:plan.lines.map(({code,amount_minor,frequency,destination,schedule})=>{
        check(titles.has(code));
        return {code,title:titles.get(code),amount_minor,frequency,destination,next:schedule?.next ?? null};
      })};
    if (previous!==null) terms.replaces=previous;
    if (targets!==null) {
      const {rows}=await db.query(`select c.code from ${schema}.cancellations c
        join ${schema}.reviews r using (owner_id,root_id)
        where r.id=$1 and r.owner_id=$2 order by c.code`,[previous,owner]);
      if (targets.length===1) terms.editCode=targets[0];
      else terms.editCodes=targets;
      terms.cancelledCodes=rows.map(r=>r.code);
      check(targets.every(code=>!terms.cancelledCodes.includes(code)));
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
  const replaceFund=(previous,reviewId,edit)=>replaceLines(previous,reviewId,[edit],1);
  const replacePair=(previous,reviewId,edits)=>replaceLines(previous,reviewId,edits,2);

  async function replaceLines(previous,reviewId,edits,count) {
    check(id(previous) && Array.isArray(edits) && edits.length===count && Object.keys(edits).length===count);
    // Snapshot each change before reading the accepted baseline. One bad or
    // missing target must never silently turn a pair into a single edit.
    const changes=new Map();
    for(let i=0;i<count;i++){
      check(Object.hasOwn(edits,i) && exact(edits[i],['code','currency','amount_minor','frequency']));
      const {code,currency,amount_minor,frequency}=edits[i];
      check(titles.has(code) && !changes.has(code) && ['weekly','biweekly','monthly'].includes(frequency));
      check(typeof amount_minor==='string' && /^[1-9]\d{2,5}$/.test(amount_minor));
      changes.set(code,{currency,amount_minor,frequency});
    }
    const {rows}=await db.query(`select r.terms from ${schema}.reviews parent
      join ${schema}.reviews r using (root_id,owner_id)
      join ${schema}.acceptances a on a.review_id=r.id
      where parent.id=$1 and parent.owner_id=$2 and r.revision<=parent.revision
      order by r.revision desc limit 1`,[previous,owner]);
    check(rows.length===1);
    const {currency,anchor,lines:original}=rows[0].terms;
    const targets=[];
    const lines=original.map(l=>{
      const {code}=l,change=changes.get(code);
      if (!change) return {code,amount_minor:l.amount_minor,frequency:l.frequency};
      const {amount_minor,frequency}=change;
      check(currency===change.currency && l.next &&
        (amount_minor!==l.amount_minor || frequency!==l.frequency));
      targets.push(code);
      return {code,amount_minor,frequency};
    });
    check(targets.length===count);
    return writeReview(previous,reviewId,{currency,lines},anchor,targets);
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
  return Object.freeze({review,replace,replaceFund,replacePair,inspect,accept,cancel,project,portfolio});
}
