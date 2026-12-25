// Private rehearsal only. No SDK, submission, payment, external host or credential.
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {setTimeout as delay} from 'node:timers/promises';
import {withCluster} from './recurring.cluster.mjs';
import {recurringRehearsal} from './recurring.mjs';
import {checkTabs} from './replacement.tabs.mjs';

const map=JSON.parse(readFileSync(process.argv[2],'utf8'));
const owner=randomUUID(), outsider=randomUUID();
const anchor='2028-01-31';
const schema='gp_recurring_rehearsal';
const file=path=>readFileSync(new URL(path,import.meta.url),'utf8');
const approve=terms=>({terms,storeMethod:true,repeatUntilCancelled:true});
const gift=(currency,amount_minor='500',frequency='monthly')=>({currency,lines:[
  {code:'1211',amount_minor,frequency},
  {code:'1212',amount_minor:'225',frequency:'weekly'},
  {code:'1217',amount_minor:'150',frequency:'once'}
]});
const target=s=>({review:s.review_id,code:s.code,schedule:s.id});
const evidence={mode:'offline',merchant:'1370202',locks:[],refusals:[],scenarios:[],emptyChecks:0};
let outbound=0;
globalThis.fetch=globalThis.WebSocket=function(){outbound++;throw Error('Unexpected network')};
async function refused(label,fn) {
  await assert.rejects(fn,/Recurring rehearsal held/);
  evidence.refusals.push(label);
}
async function untouched(db) {
  const {rows}=await db.query("select tablename from pg_tables where schemaname='gp_split_test'");
  assert.equal(rows.length,15);
  for(const {tablename} of rows) {
    assert.match(tablename,/^[a-z_]+$/);
    assert.equal((await db.query('select count(*) as n from gp_split_test.'+tablename)).rows[0].n,0);
  }
  const {rows:[r]}=await db.query(`select count(*) filter(where active or next_run_at is not null) as runnable,
    count(*) filter(where state<>'held' and next_projection is not null) as stale from ${schema}.instructions`);
  assert.deepEqual(r,{runnable:0,stale:0});
  evidence.emptyChecks++;
}
async function history(db){
  const saved={};
  for(const t of ['reviews','acceptances','schedules','cancellations']){
    saved[t]=(await db.query('select to_jsonb(x)::text as contents from '+schema+'.'+t+' x order by 1')).rows;
  }
  return saved;
}

await withCluster(async cluster=>{
  let a,b,observer,first,second,other;
  const checks=[];
  async function connect() {
    [a,b,observer]=await Promise.all([cluster.connect(),cluster.connect(),cluster.connect()]);
    first=recurringRehearsal(a,map,owner);
    second=recurringRehearsal(b,map,owner);
    other=recurringRehearsal(observer,map,outsider);
  }
  await connect();
  for (const name of ['store.sql','authority.sql','../webhook/inbox.sql'])await a.query(file(name));
  await a.query("set gp.rehearsal='1370202-recurring'");
  await a.query(file('recurring.offline.sql'));
  await untouched(a);

  // A third connection proves overlap. A pair of sequential promises would
  // not exercise the stale snapshot that can occur while a writer waits.
  async function overlap(label,leading,waiting,expected) {
    await a.query('begin');
    try {
      await leading();
      const queued=waiting().then(value=>({value}),error=>({error}));
      const deadline=Date.now()+5000;
      for(;;) {
        const {rows:[r]}=await observer.query(
          'select $1::integer=any(pg_blocking_pids($2::integer)) as blocked',[a.processID,b.processID]);
        if(r.blocked) break;
        assert(Date.now()<deadline,'No lock overlap for '+label);
        await delay(5);
      }
      await a.query('commit');
      const result=await queued;
      if(expected==='refused'){
        assert.match(result.error?.message??'',/Recurring rehearsal held/);
        evidence.refusals.push(label);
      } else assert.deepEqual(result,{value:expected});
      evidence.locks.push({label,blocked:true,resumed:expected});
    } catch(err) {
      await a.query('rollback');
      throw err;
    }
  }

  evidence.tabs=await checkTabs({first,second});
  await untouched(a);
  for (const currency of ['USD','CAD']) {
    const old=randomUUID(),pending=randomUUID(),latest=randomUUID();
    const original=await first.review(old,gift(currency),anchor);
    const edited=gift(currency,'725','biweekly');
    await refused(currency+' no parent',()=>first.replace(null,pending,edited,anchor));
    await first.accept(approve(original));
    const saved=await first.inspect(old);
    let terms;
    await overlap(currency+' competing edits',
      async()=>{terms=await first.replace(old,pending,edited,anchor)},
      ()=>second.replace(old,randomUUID(),gift(currency,'850'),anchor),'refused');
    assert.deepEqual(await second.replace(old,pending,edited,anchor),terms);
    assert.deepEqual((await second.inspect(old)).schedules,saved.schedules);
    assert.deepEqual((await second.inspect(pending)).schedules,[]);
    await refused(currency+' mismatched replacement replay',()=>second.replace(old,pending,gift(currency),anchor));
    await refused(currency+' wrong owner edits',()=>other.replace(pending,randomUUID(),edited,anchor));
    await refused(currency+' changed recurring cadence',()=>second.accept(approve({
      ...terms,lines:terms.lines.map(l=>l.code==='1211'?{...l,frequency:'monthly'}:l)
    })));
    await refused(currency+' currency swap',()=>second.accept(approve({...terms,currency:currency==='USD'?'CAD':'USD'})));
    // An aborted edit leaves its parent eligible and no orphaned review.
    const snapshot=await history(a);
    await a.query('begin');
    await first.replace(pending,latest,gift(currency,'925','biweekly'),anchor);
    assert.deepEqual(await history(b),snapshot);
    await a.query('rollback');
    assert.deepEqual(await history(a),snapshot);

    let fresh;
    await overlap(currency+' old decision waits for edit',
      async()=>{fresh=await first.replace(pending,latest,gift(currency,'925','biweekly'),anchor)},
      ()=>second.accept(approve(terms)),'refused');
    assert.equal((await second.inspect(latest)).revision,3);
    assert.equal((await second.inspect(pending)).accepted_at,null);
    assert.deepEqual((await second.inspect(old)).schedules,saved.schedules);
    await refused(currency+' stale original acceptance',()=>second.accept(approve(original)));
    await refused(currency+' copied checkboxes with stale terms',()=>second.accept(approve({...terms,review:latest})));
    await refused(currency+' missing fresh storage agreement',()=>first.accept({...approve(fresh),storeMethod:false}));
    await refused(currency+' missing fresh recurring agreement',()=>first.accept({...approve(fresh),repeatUntilCancelled:false}));
    await overlap(currency+' duplicate fresh decision',
      async()=>assert.equal(await first.accept(approve(fresh)),'recorded'),
      ()=>second.accept(approve(fresh)),'already_recorded');
    assert.deepEqual(await first.project(old,1),[]);
    assert.deepEqual(await first.project(pending,1),[]);
    assert((await first.inspect(old)).schedules.every(s=>s.state==='superseded' && s.next_projection===null));
    assert.deepEqual(await first.project(latest,1),[
      {code:'1211',currency,amount_minor:925,date:'2028-02-14'},
      {code:'1212',currency,amount_minor:225,date:'2028-02-07'}
    ]);
    checks.push({currency,old,pending,latest,original,terms,fresh});
    evidence.scenarios.push({currency,case:'replaced',reviewedMinor:[500,725,925],
      effectiveMinor:925,frequency:'biweekly',next:'2028-02-14',keptSibling:'1212',oneTimeScheduled:false});
    await untouched(a);

    for (const cancellationFirst of [true,false]) {
      const base=randomUUID(),replacement=randomUUID();
      const prior=await first.review(base,gift(currency),anchor);
      await first.accept(approve(prior));
      const current=(await second.inspect(base)).schedules;
      const cancel=target(current.find(s=>s.code==='1211'));
      const changed=await first.replace(base,replacement,edited,anchor);
      if (cancellationFirst) {
        await overlap(currency+' cancel first',async()=>assert.equal(await first.cancel(cancel),'cancelled'),
          ()=>second.accept(approve(changed)),'refused');
        await refused(currency+' late decision after cancellation',()=>first.accept(approve(changed)));
        assert.deepEqual((await first.inspect(replacement)).schedules,[]);
        assert.deepEqual((await first.inspect(base)).schedules.find(s=>s.code==='1212'),
          current.find(s=>s.code==='1212'));
      } else {
        await overlap(currency+' consent first',async()=>assert.equal(await first.accept(approve(changed)),'recorded'),
          ()=>second.cancel(cancel),'cancelled');
        const updated=(await first.inspect(replacement)).schedules;
        const cancelled=updated.find(s=>s.code==='1211');
        assert.equal(cancelled.state,'cancelled');
        assert.equal(cancelled.next_projection,null);
        assert.notEqual(cancelled.id,cancel.schedule);
        assert.equal(await second.cancel(target(cancelled)),'already_cancelled');
        assert.equal(await second.accept(approve(changed)),'already_recorded');
      }
      const effective=cancellationFirst?base:replacement;
      const sibling=await first.project(effective,1);
      assert.deepEqual(sibling,[{code:'1212',currency,amount_minor:225,date:'2028-02-07'}]);
      assert.equal(await first.cancel(cancel),'already_cancelled');
      await refused(currency+' wrong owner cancels',()=>other.cancel(cancel));
      await refused(currency+' foreign schedule ID',()=>second.cancel({...cancel,review:old}));
      const revival=await first.replace(replacement,randomUUID(),gift(currency,'1300'),anchor);
      await refused(currency+' same fund revived by fresh revision',()=>first.accept(approve(revival)));
      checks.push({currency,base,replacement,prior,changed,cancel,effective});
      evidence.scenarios.push({currency,case:cancellationFirst?'cancel first':'consent first',
        replacementRecorded:!cancellationFirst,cancelledCode:'1211',next:null,keptSibling:'1212'});
      await untouched(a);
    }
  }
  const durable=await history(a);
  const {rows:[audit]}=await a.query(`select count(*) as errors
    from ${schema}.reviews r
    left join ${schema}.reviews p on p.id=r.previous_id
    left join ${schema}.acceptances d on d.review_id=r.id
    left join ${schema}.instructions i on i.review_id=r.id
    where r.reviewed_at<p.reviewed_at or d.accepted_at<r.reviewed_at
       or i.cancelled_at<d.accepted_at`);
  assert.equal(audit.errors,0);
  await cluster.restart();
  await connect();
  assert.deepEqual(await history(a),durable);
  for (const row of checks) {
    if(row.latest) {
      for(const doc of [row.original,row.terms])
        await refused(row.currency+' stale version after restart',()=>second.accept(approve(doc)));
      assert.equal(await first.accept(approve(row.fresh)),'already_recorded');
      for(let cycle=1;cycle<=24;cycle++){
        assert.deepEqual(await first.project(row.old,cycle),[]);
        assert.deepEqual(await first.project(row.pending,cycle),[]);
        assert.deepEqual((await first.project(row.latest,cycle)).map(l=>l.code),['1211','1212']);
      }
    } else {
      assert.equal(await first.cancel(row.cancel),'already_cancelled');
      for(let cycle=1;cycle<=24;cycle++){
        for(const reviewId of [row.base,row.replacement])
          assert.deepEqual((await first.project(reviewId,cycle)).map(l=>l.code),reviewId===row.effective?['1212']:[]);
      }
    }
  }
  assert.deepEqual(await history(b),durable);
  await untouched(a);
  const counts=Object.fromEntries(Object.entries(durable).map(([k,v])=>[k,v.length]));
  assert.deepEqual(counts,{reviews:22,acceptances:12,schedules:22,cancellations:6});
  assert.equal(outbound,0);
  Object.assign(evidence,{history:counts,cyclesPerReview:24,historyPreserved:true,outbound});
});
console.log(JSON.stringify(evidence,null,2));
