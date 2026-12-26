// TEST-only consent. PostgreSQL listens on a private disposable socket.
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {setTimeout as delay} from 'node:timers/promises';
import {withCluster} from './recurring.cluster.mjs';
import {recurringRehearsal} from './recurring.mjs';

const routes=JSON.parse(readFileSync(process.argv[2],'utf8'));
const file=p=>readFileSync(new URL(p,import.meta.url),'utf8');
const schema='gp_recurring_rehearsal';
const codes=['1211','1212','1217','21132','21131','4144','1214','1215'];
const frequencies=['weekly','biweekly','monthly'];
const anchor='2028-01-31';
const approve=terms=>({terms,storeMethod:true,repeatUntilCancelled:true});
const target=s=>({review:s.review_id,code:s.code,schedule:s.id});
const line=(snapshot,code)=>snapshot.schedules.find(s=>s.code===code);
const other=(snapshot,targets)=>snapshot.schedules.filter(s=>!targets.includes(s.code));
const evidence={merchant:'1370202',mode:'offline',pairs:[],siblings:0,races:[],refusals:[],
  rollbacks:[],emptyChecks:0,calendars:0,duplicateChecks:0};
let outbound=0;
globalThis.fetch=globalThis.WebSocket=()=>{outbound++;throw Error('Unexpected network')};

function gift(currency,once){
  return {currency,lines:codes.map((code,i)=>({code,amount_minor:String(500+i*20),
    frequency:code===once?'once':frequencies[i%3]}))};
}
function change(doc,code,delta=1){
  const prior=doc.lines.find(l=>l.code===code);
  return {code,currency:doc.currency,amount_minor:String(Number(prior.amount_minor)+delta),
    frequency:frequencies[(frequencies.indexOf(prior.frequency)+1)%3]};
}
function due(frequency,cycle){
  return (frequency==='monthly'?new Date(Date.UTC(2028,cycle+1,0)):
    new Date(Date.UTC(2028,0,31+cycle*(frequency==='weekly'?7:14)))).toISOString().slice(0,10);
}
const held=/Recurring rehearsal held/;
async function refuse(label,fn,pattern=held){
  await assert.rejects(fn,pattern);
  evidence.refusals.push(label);
}
async function history(db){
  const data={};
  for(const t of ['reviews','acceptances','schedules','cancellations']){
    data[t]=(await db.query('select to_jsonb(x)::text as v from '+schema+'.'+t+' x order by 1')).rows;
  }
  return data;
}
async function empty(db){
  const {rows}=await db.query("select tablename from pg_tables where schemaname='gp_split_test'");
  assert.equal(rows.length,15);
  for(const {tablename} of rows){
    assert.match(tablename,/^[a-z_]+$/);
    assert.equal((await db.query('select count(*) as n from gp_split_test.'+tablename)).rows[0].n,0);
  }
  const {rows:[r]}=await db.query(`select count(*) as n from ${schema}.instructions
    where active or next_run_at is not null or (state='held')<>(next_projection is not null)`);
  assert.equal(r.n,0);
  evidence.emptyChecks++;
}

await withCluster(async cluster=>{
  const a=await cluster.connect(),b=await cluster.connect(),observer=await cluster.connect();
  const saved=[];
  for(const name of ['store.sql','authority.sql','../webhook/inbox.sql'])await a.query(file(name));
  await a.query("set gp.rehearsal='1370202-recurring'");
  await a.query(file('recurring.offline.sql'));
  await empty(a);

  async function fixture(currency,once='1217'){
    const owner=randomUUID(),api=recurringRehearsal(a,routes,owner),tab=recurringRehearsal(b,routes,owner);
    const root=await api.review(randomUUID(),gift(currency,once),anchor);
    assert.equal(await api.accept(approve(root)),'recorded');
    const before=await tab.portfolio();
    assert.equal(before.schedules.length,7);
    assert(!line(before,once));
    return {owner,api,tab,root,before};
  }

  // The waiting operation must really be blocked, not merely started later.
  // Keep timestamps as PostgreSQL text for microsecond precision.
  async function race(label,leader,waiter,expected){
    await a.query('begin');
    try{
      await leader();
      const done=waiter().then(value=>({value}),err=>({err}));
      const start=Date.now();
      let sample;
      while(!sample){
        const {rows:[row]}=await observer.query(`select clock_timestamp()::text as stamp
          where $1::integer=any(pg_blocking_pids($2::integer))`,[a.processID,b.processID]);
        sample=row?.stamp;
        assert(Date.now()-start<5000,label+' did not block');
        if(!sample)await delay(5);
      }
      await a.query('commit');
      const result=await done;
      if(expected==='refused'){
        assert.match(result.err?.message??'',held);
        evidence.refusals.push(label);
      }else assert.deepEqual(result,{value:expected});
      evidence.races.push({label,blocked:true,outcome:expected});
      return sample;
    }catch(err){await a.query('rollback');throw err}
  }

  async function timedPair(draft,stamp=null){
    const {rows:[x]}=await observer.query(`select count(*) as n,count(distinct i.accepted_at) as stamps,
        bool_and(i.accepted_at>=r.reviewed_at and r.reviewed_at>p.accepted_at
          and ($2::timestamptz is null or i.accepted_at>=$2)) as ordered
      from ${schema}.instructions i join ${schema}.reviews r on i.review_id=r.id
      join ${schema}.acceptances p on p.review_id=r.root_id where i.review_id=$1`,[draft.review,stamp]);
    assert.deepEqual(x,{n:2,stamps:1,ordered:true});
  }

  for(const currency of ['USD','CAD']){
    // All 28 unordered pairs, both within one processor and across processors.
    for(const [i,x] of codes.entries())for(const y of codes.slice(i+1)){
      const pair=[x,y],once=codes.find(c=>!pair.includes(c));
      const {owner,api,tab,root,before}=await fixture(currency,once);
      const id=randomUUID(),edits=[change(root,y,-1),change(root,x,1)];
      const draft=await api.replacePair(root.review,id,edits);
      assert.deepEqual(draft.editCodes,pair);
      assert.match(draft.disclosure,/both edited funds/);
      assert.deepEqual(draft.lines.filter(l=>!pair.includes(l.code)),root.lines.filter(l=>!pair.includes(l.code)));
      assert.deepEqual(await tab.replacePair(root.review,id,[...edits].reverse()),draft);
      assert.deepEqual(await tab.portfolio(),before);
      assert.equal((await tab.inspect(id)).accepted_at,null);
      assert.deepEqual((await tab.inspect(id)).schedules,[]);
      // Another session cannot observe half of the pair, even mid-transaction.
      await a.query('begin');
      assert.equal(await api.accept(approve(draft)),'recorded');
      assert.deepEqual(await tab.portfolio(),before);
      await a.query('commit');
      const after=await tab.portfolio();
      assert.equal(after.schedules.length,7);
      assert.deepEqual(other(after,pair),other(before,pair));
      assert(!line(after,once));
      const originals=(await tab.inspect(root.review)).schedules;
      for(const edit of edits){
        const prior=line(before,edit.code),now=line(after,edit.code);
        assert.notEqual(now.id,prior.id);
        assert.equal(now.review_id,id);
        assert.equal(now.amount_minor,Number(edit.amount_minor));
        assert.equal(now.frequency,edit.frequency);
        assert.equal(now.next_projection,due(edit.frequency,1));
        assert.equal(now.currency,currency);
        const old=originals.find(s=>s.id===prior.id);
        assert.equal(old.state,'superseded');
        assert.equal(old.next_projection,null);
      }
      await timedPair(draft);
      const totals={};
      for(const item of root.lines){
        const l=edits.find(e=>e.code===item.code)??item;
        if(l.frequency!=='once')totals[l.frequency]=(totals[l.frequency]??0)+Number(l.amount_minor);
      }
      assert.deepEqual(after.totals,{[currency]:totals});
      assert.equal(await api.accept(approve(draft)),'already_recorded');
      assert.deepEqual(await tab.portfolio(),after);
      saved.push({owner,root,draft,after});
      evidence.pairs.push({currency,pair,once,fresh:2,sharedConsent:true,totals});
      evidence.siblings+=5;
    }
    await empty(a);
const pair=['1211','21132'];
    const make=root=>pair.map(code=>change(root,code));
    const label=reason=>currency+' '+reason;
    {
      const {owner,api,tab,root,before}=await fixture(currency);
      const [x,y]=make(root);
      const base=await history(a);
      for(const [name,bad] of [
        ['single',[x]],['empty',[]],['too many',[x,y,change(root,'1215')]],
        ['duplicate',[x,x]],['sparse',[x,,]],['unchanged second',[x,change(root,'21132')]],
        ['unrecognized fund',[x,{...y,code:'9999'}]],['wrong currency',[x,{...y,currency:currency==='USD'?'CAD':'USD'}]],
        ['bad amount',[x,{...y,amount_minor:'099'}]],['injected route',[x,{...y,processor:'other'}]],
        ['one-time target',[x,change(root,'1217')]],['missing cadence',[x,{...y,frequency:null}]],
        ['one-time change',[x,{...y,frequency:'once'}]]
      ]){
        if(name==='unchanged second'){
          const original=root.lines.find(l=>l.code===y.code);
          Object.assign(bad[1],{frequency:original.frequency,amount_minor:original.amount_minor});
        }
        await refuse(label(name),()=>api.replacePair(root.review,randomUUID(),bad));
      }
      const stranger=recurringRehearsal(observer,routes,randomUUID());
      await refuse(label('different owner'),()=>stranger.replacePair(root.review,randomUUID(),[x,y]));
      await a.query('begin');
      const trial=await api.replacePair(root.review,randomUUID(),[x,y]);
      await a.query('rollback');
      for(const [name,mutate] of [
        ['duplicate target',v=>v.editCodes=[x.code,x.code]],
        ['reverse targets',v=>v.editCodes.reverse()],
        ['third target',v=>v.editCodes.push('1215')],
        ['single and pair',v=>v.editCode=x.code],
        ['other disclosure',v=>v.disclosure=root.disclosure],
        ['missing disclosure',v=>delete v.disclosure],
        ['sibling changed',v=>v.lines[1].amount_minor='2000'],
        ['only one changed',v=>v.lines[3]=root.lines[3]],
        ['wrong second route',v=>v.lines[3].destination='Online'],
        ['injected cancel',v=>v.cancelledCodes=['1214']]
      ]){
        const bad=structuredClone(trial);
        mutate(bad);
        await refuse(label('database '+name),()=>a.query(`insert into ${schema}.reviews(id,owner_id,terms,previous_id)
          values($1,$2,$3,$4)`,[bad.review,owner,bad,root.review]));
      }
      assert.deepEqual(await history(a),base);
      const inputs=make(root);
      const pending=api.replacePair(root.review,trial.review,inputs);
      inputs[1].amount_minor='9999';
      const draft=await pending;
      assert.deepEqual(draft,trial);
      const unchanged=await history(a);
      await refuse(label('stale parent'),()=>tab.accept(approve(root)));
      await refuse(label('stale sibling tab'),()=>tab.replaceFund(root.review,randomUUID(),change(root,'1215')));
      await refuse(label('old amount in consent'),()=>tab.accept(approve({...draft,lines:root.lines})));
      await refuse(label('partial choice'),()=>tab.accept(approve({...draft,editCodes:[x.code]})));
      await refuse(label('missing storage'),()=>tab.accept({...approve(draft),storeMethod:false}));
      await refuse(label('missing repeat'),()=>tab.accept({...approve(draft),repeatUntilCancelled:false}));
      await refuse(label('other owner approval'),()=>stranger.accept(approve(draft)));
      assert.deepEqual(await history(b),unchanged);

      // Test-only fault on the second row. Observe that the first insert
      // already happened, then either raise or silently skip the second.
      await a.query(`create function ${schema}.fail_second() returns trigger language plpgsql as $$
        begin
          if new.code='21132' then
            if not exists(select from ${schema}.schedules where review_id=new.review_id and code='1211')
            then raise exception 'Expected first insertion'; end if;
            if current_setting('gp.pair_fault')='raise' then raise exception 'Second insertion failed'; end if;
            return null;
          end if;
          return new;
        end $$;
        create trigger zz_second before insert on ${schema}.schedules
        for each row execute function ${schema}.fail_second()`);
      for(const fault of ['raise','skip']){
        await a.query("select set_config('gp.pair_fault',$1,false)",[fault]);
        await refuse(label('rollback '+fault),()=>api.accept(approve(draft)),
          fault==='raise'?/Second insertion failed/:held);
        assert.deepEqual(await history(b),unchanged);
        assert.deepEqual(await tab.portfolio(),before);
        evidence.rollbacks.push({currency,fault,partialRows:0});
      }
      await a.query(`drop trigger zz_second on ${schema}.schedules; drop function ${schema}.fail_second()`);
      // Competing tabs cannot turn an intervening edit into an approval.
      let latest;
      await race(label('old approval waits for newer draft'),
        async()=>{latest=await api.replacePair(draft.review,randomUUID(),pair.map(c=>change(root,c,2)))},
        ()=>tab.accept(approve(draft)),'refused');
      assert.deepEqual(await api.portfolio(),before);
      assert.equal((await api.inspect(draft.review)).accepted_at,null);
      await race(label('duplicate pair approval'),()=>api.accept(approve(latest)),
        ()=>tab.accept(approve(latest)),'already_recorded');
      await timedPair(latest);
      assert.deepEqual(other(await tab.portfolio(),pair),other(before,pair));
    }

    // Two tabs editing different funds from the same starting consent.
    // Never merge their decisions. A losing edit needs a new review.
    for(const [first,second] of [pair,[...pair].reverse()]){
      const {api,tab,root,before}=await fixture(currency);
      let winning;
      await race(label('two tabs '+first+' first'),
        async()=>{winning=await api.replaceFund(root.review,randomUUID(),change(root,first))},
        ()=>tab.replaceFund(root.review,randomUUID(),change(root,second)),'refused');
      assert.deepEqual(await tab.portfolio(),before);
      assert.equal((await a.query(`select count(*) as n from ${schema}.reviews where root_id=$1`,
        [root.review])).rows[0].n,2);
      await api.accept(approve(winning));
      const midpoint=await api.portfolio();
      assert.deepEqual(other(midpoint,[first]),other(before,[first]));
      await refuse(label('retry stale '+second),()=>tab.replaceFund(root.review,randomUUID(),change(root,second)));
      const fresh=await tab.replaceFund(winning.review,randomUUID(),change(root,second));
      assert.deepEqual(await api.portfolio(),midpoint);
      assert.equal(await tab.accept(approve(fresh)),'recorded');
      const after=await api.portfolio();
      assert.deepEqual(other(after,[second]),other(midpoint,[second]));
      assert.notEqual(line(after,second).id,line(before,second).id);
      assert.equal((await a.query(`select s.accepted_at>=r.reviewed_at and r.reviewed_at>f.accepted_at as ordered
        from ${schema}.reviews r join ${schema}.acceptances f on f.review_id=r.previous_id
        join ${schema}.acceptances s on s.review_id=r.id where r.id=$1`,[fresh.review])).rows[0].ordered,true);
    }

    // A transaction that parked behind the original review lock needs the
    // actual time of consent, never the time when the waiter started.
    {
      const {api,tab,root}=await fixture(currency);
      const pending=await api.replacePair(root.review,randomUUID(),make(root));
      const sample=await race(label('acceptance waits for lock'),
        ()=>a.query(`select 1 from ${schema}.reviews where id=$1 for update`,[root.review]),
        ()=>tab.accept(approve(pending)),'recorded');
      await timedPair(pending,sample);
    }
    await empty(a);
// Cancellation can win on either target or on a sibling. The whole
    // reviewed pair is stale if the donor's cancellation wins first.
    for(const code of [...pair,'1214'])for(const cancelFirst of [true,false]){
      const {api,tab,root,before}=await fixture(currency);
      const cancel=target(line(before,code));
      const draft=await api.replacePair(root.review,randomUUID(),make(root));
      const stamp=await race(label((cancelFirst?'cancel first ':'approve first ')+code),
        ()=>cancelFirst?api.cancel(cancel):api.accept(approve(draft)),
        ()=>cancelFirst?tab.accept(approve(draft)):tab.cancel(cancel),
        cancelFirst?'refused':'cancelled');
      const after=await tab.portfolio(),state=await api.inspect(draft.review);
      assert.equal(after.schedules.length,6);
      assert(!line(after,code));
      assert.equal(await api.cancel(cancel),'already_cancelled');
      if(cancelFirst){
        assert.equal(state.accepted_at,null);
        assert.deepEqual(state.schedules,[]);
        assert.deepEqual(after.schedules,other(before,[code]));
        await refuse(label('late consent '+code),()=>api.accept(approve(draft)));
        const survivor=pair.find(c=>c!==code);
        const retry=pair.includes(code)
          ?await tab.replaceFund(draft.review,randomUUID(),change(root,survivor))
          :await tab.replacePair(draft.review,randomUUID(),make(root));
        assert.deepEqual(retry.cancelledCodes,[code]);
        assert.deepEqual(retry.lines.find(l=>l.code===code),root.lines.find(l=>l.code===code));
        await refuse(label('hidden cancellation '+code),()=>api.accept(approve({...retry,cancelledCodes:[]})));
        assert.equal(await api.accept(approve(retry)),'recorded');
        const final=await tab.portfolio();
        assert(!line(final,code));
        assert.deepEqual(other(final,pair),other(after,pair));
        assert.notEqual(line(final,survivor).id,line(before,survivor).id);
      }else{
        await timedPair(draft);
        const {rows:[timing]}=await a.query(`select c.cancelled_at>=a.accepted_at
          and c.cancelled_at>=$2::timestamptz as ordered
          from ${schema}.reviews r join ${schema}.acceptances a on a.review_id=r.id
          join ${schema}.cancellations c using(root_id) where r.id=$1`,[draft.review,stamp]);
        assert(timing.ordered);
        assert.deepEqual(other(after,pair),other(before,[...pair,code]));
        for(const c of pair.filter(c=>c!==code)){
          assert.notEqual(line(after,c).id,line(before,c).id);
          assert.equal(line(after,c).review_id,draft.review);
        }
        assert.equal(await api.accept(approve(draft)),'already_recorded');
        assert.deepEqual(await tab.portfolio(),after);
      }
      await empty(a);
    }
  }
  const snapshot=await history(a);
  await cluster.restart();
  const db=await cluster.connect();
  assert.deepEqual(await history(db),snapshot);
  for(const {owner,root,draft,after} of saved){
    const api=recurringRehearsal(db,routes,owner);
    assert.deepEqual(await api.portfolio(),after);
    assert.equal(await api.accept(approve(draft)),'already_recorded');
    evidence.duplicateChecks++;
    for(let cycle=1;cycle<=24;cycle++){
      const expected=after.schedules.map(s=>({code:s.code,currency:s.currency,
        amount_minor:s.amount_minor,date:due(s.frequency,cycle)}));
      const projected=[...await api.project(root.review,cycle),...await api.project(draft.review,cycle)];
      const order=(l,r)=>l.code.localeCompare(r.code);
      assert.deepEqual(projected.sort(order),expected.sort(order));
      evidence.calendars++;
    }
  }
  assert.deepEqual(await history(db),snapshot);
  await empty(db);
  assert.equal(outbound,0);
  evidence.history=Object.fromEntries(Object.entries(snapshot).map(([t,rows])=>[t,rows.length]));
  Object.assign(evidence,{historyPreserved:true,outbound});
});
console.log(JSON.stringify(evidence,null,2));
