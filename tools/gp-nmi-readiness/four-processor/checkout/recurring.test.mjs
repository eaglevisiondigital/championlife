// Synthetic decisions only. This runner never calls a payment, mail or gateway API.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {randomUUID} from 'node:crypto';
import {withCluster} from './recurring.cluster.mjs';
import {recurringRehearsal} from './recurring.mjs';

const file = name=>readFileSync(new URL(name,import.meta.url),'utf8');
const routing = JSON.parse(readFileSync(process.argv[2],'utf8'));
const owner = randomUUID(), stranger = randomUUID();
const schema = 'gp_recurring_rehearsal';
const tables = ['reviews','acceptances','schedules','cancellations'];
const split = ['authorizations','captures','consents','controls','dispatches','identifiers','lines',
  'orders','postings','responses','revocations','starts','transactions','webhook_actions','webhook_deliveries'];
const results={merchant:'1370202',mode:'offline',restarts:0,emptyChecks:0,refusals:[],cases:[]};
let remoteAttempts=0;
globalThis.fetch=globalThis.WebSocket=function(){remoteAttempts++;throw Error('No network')};

async function empty(db) {
  const {rows}=await db.query("select tablename from pg_tables where schemaname='gp_split_test'");
  assert.deepEqual(rows.map(r=>r.tablename).sort(),split);
  for (const table of split)
    assert.equal((await db.query('select count(*) as n from gp_split_test.'+table)).rows[0].n,0,table);
  results.emptyChecks++;
}
async function history(db) {
  const snapshot={};
  for (const table of tables) {
    const {rows}=await db.query('select to_jsonb(t)::text as saved from '+schema+'.'+table+' t order by 1');
    snapshot[table]=rows.map(r=>r.saved);
  }
  return snapshot;
}
const counts = h => tables.map(k=>h[k].length);
async function refuse(name,task,pattern=/Recurring rehearsal held/) {
  await assert.rejects(task,pattern);
  results.refusals.push(name);
}
const ids = ['1211','1212','1217','21132','21131','4144','1214','1215'];
const choices = ['monthly','weekly','once','biweekly','once','monthly','weekly','biweekly'];
const dates = {monthly:'2028-02-29',weekly:'2028-02-07',biweekly:'2028-02-14',once:null};
const examples=[];
for (const currency of ['USD','CAD']) for(const length of [1,8]){
  const lines=ids.slice(0,length).map((code,i)=>({
    code,frequency:choices[i],amount_minor:String((currency==='USD'?500:617)+i)
  }));
  examples.push({id:randomUUID(),gift:{currency,lines},anchor:'2028-01-31'});
}
const target = s=>({review:s.review_id,code:s.code,schedule:s.id});
const approve = terms=>({terms,storeMethod:true,repeatUntilCancelled:true});

await withCluster(async cluster=>{
  let a,b,app,other,outsider;
  async function connect(){
    a=await cluster.connect();
    b=await cluster.connect();
    app=recurringRehearsal(a,routing,owner);
    other=recurringRehearsal(b,routing,owner);
    outsider=recurringRehearsal(b,routing,stranger);
  }
  async function restart(expected){
    await cluster.restart();
    await connect();
    await empty(a);
    assert.deepEqual(await history(a),expected);
    results.restarts++;
  }
  await connect();
  for(const sql of ['store.sql','authority.sql','../webhook/inbox.sql'])await a.query(file(sql));
  await empty(a);
  const local=file('recurring.offline.sql');
  await refuse('missing rehearsal marker',()=>a.query(local),/Disposable socket-only/);
  await a.query('rollback');
  await a.query("set gp.rehearsal='1370202-recurring'");
  await a.query(local);

  const first=examples[0], mixed=examples[1];
  await refuse('once-only enrollment',()=>app.review(randomUUID(),{
    currency:'CAD',lines:[{code:'1211',frequency:'once',amount_minor:'500'}]},first.anchor));
  await refuse('protected review',()=>app.review('142b386e-c88e-4e16-b0b5-cc6da822824a',first.gift,first.anchor));
  await refuse('untrusted anchor',()=>app.review(randomUUID(),{...first.gift,starts_on:first.anchor},first.anchor),
    /Invalid TEST gift intent/);
  for(const x of examples){
    x.terms=await app.review(x.id,x.gift,x.anchor);
    assert.deepEqual(await other.review(x.id,x.gift,x.anchor),x.terms);
    assert.match(x.terms.disclosure,/until I cancel/);
    assert.equal(x.terms.lines.length,x.gift.lines.length);
    const review=await app.inspect(x.id);
    assert.equal(review.accepted_at,null);
    assert.deepEqual(review.schedules,[]);
    assert.deepEqual(review.terms,x.terms);
    for(const [i,l] of x.terms.lines.entries()){
      assert.equal(l.next,dates[l.frequency]);
      assert.equal(l.code,x.gift.lines[i].code);
      assert.equal(l.amount_minor,x.gift.lines[i].amount_minor);
      assert.equal(l.frequency,x.gift.lines[i].frequency);
    }
  }
  const reviews=await history(a);
  assert.deepEqual(counts(reviews),[4,0,0,0]);
  await refuse('review reused for different gift',()=>app.review(first.id,mixed.gift,first.anchor));
  await refuse('wrong owner reads review',()=>outsider.inspect(first.id));
  await refuse('wrong owner consents',()=>outsider.accept(approve(first.terms)));
  for(const [name,change] of Object.entries({
    'missing agreement':d=>{delete d.repeatUntilCancelled},
    'storage refused':d=>{d.storeMethod=false},
    'recurrence refused':d=>{d.repeatUntilCancelled=false},
    'ambiguous choice':d=>{d.storeMethod='true'},
    'unexpected field':d=>{d.active=true},
    'wrong review':d=>{d.terms.review=first.id},
    'wrong merchant':d=>{d.terms.merchant='1376550'},
    'changed disclosure':d=>{d.terms.disclosure='other'},
    'changed version':d=>{d.terms.version='old'},
    'currency substituted':d=>{d.terms.currency='CAD'},
    'anchor changed':d=>{d.terms.anchor='2028-01-30'},
    'amount changed':d=>{d.terms.lines[0].amount_minor='501'},
    'same processor fund swap':d=>{d.terms.lines[0].code='1212'},
    'title changed':d=>{d.terms.lines[0].title='Tithe'},
    'route changed':d=>{d.terms.lines[0].destination='Kids'},
    'one time promoted':d=>{d.terms.lines[2].frequency='monthly'},
    'missing frequency':d=>{delete d.terms.lines[0].frequency},
    'next date changed':d=>{d.terms.lines[0].next='2028-03-01'},
    'line removed':d=>d.terms.lines.pop(),
    'line order changed':d=>d.terms.lines.reverse()
  })){
    const decision=approve(structuredClone(mixed.terms));
    change(decision);
    await refuse(name,()=>app.accept(decision));
  }
  assert.deepEqual(await history(a),reviews);
  // Leave a decision uncommitted. No second connection may see any part of it.
  await a.query('begin');
  await app.accept(approve(mixed.terms));
  assert.deepEqual(counts(await history(a)),[4,1,6,0]);
  assert.deepEqual(await history(b),reviews);
  await restart(reviews);

  for(const x of examples){
    const race=await Promise.all([app,other].map(api=>api.accept(approve(x.terms))));
    assert.deepEqual(race.sort(),['already_recorded','recorded']);
  }
  const accepted=await history(a);
  assert.deepEqual(counts(accepted),[4,4,14,0]);
  assert(accepted.acceptances.map(row=>JSON.parse(row)).every(row=>
    row.store_method && row.repeat_until_cancelled && row.accepted_at && row.owner_id===owner));
  await restart(accepted);
  for(const x of examples){
    x.saved=await app.inspect(x.id);
    assert.deepEqual(x.saved.terms,x.terms);
    assert(x.saved.accepted_at>=x.saved.reviewed_at);
    const saved=x.saved.schedules;
    assert.equal(saved.length,x.gift.lines.filter(l=>l.frequency!=='once').length);
    assert.equal(new Set(saved.map(s=>s.code)).size,saved.length);
    for(const l of x.gift.lines){
      const entry=saved.find(s=>s.code===l.code);
      if(l.frequency==='once'){assert.equal(entry,undefined);continue;}
      assert.deepEqual([entry.currency,entry.amount_minor,entry.frequency,entry.anchor,entry.next_projection,
        entry.state,entry.active,entry.next_run_at,entry.cancelled_at],
        [x.gift.currency,Number(l.amount_minor),l.frequency,x.anchor,dates[l.frequency],'held',false,null,null]);
    }
    assert.equal((await app.project(x.id,2)).find(l=>l.code==='1211').date,'2028-03-31');
  }
  const primary = target(mixed.saved.schedules.find(s=>s.code==='1211'));
  await refuse('wrong owner cancels',()=>outsider.cancel(primary));
  await refuse('wrong review cancels',()=>app.cancel({...primary,review:first.id}));
  await refuse('wrong fund cancels',()=>app.cancel({...primary,code:'1212'}));
  await refuse('wrong schedule cancels',()=>app.cancel({...primary,schedule:randomUUID()}));
  await refuse('unconsented schedule insert',()=>a.query(`insert into ${schema}.schedules
    (review_id,code,currency,amount_minor,frequency,anchor,projected_next)
    values($1,'1217','USD',502,'monthly','2028-01-31','2028-02-29')`,[mixed.id]),/Missing matching recurring consent/);
  await refuse('changed terms after consent',()=>app.accept(approve({...mixed.terms,currency:'CAD'})));
  assert.deepEqual(await history(a),accepted);
  // Interrupt a cancellation before commit. A clean retry must still work.
  await a.query('begin');
  assert.equal(await app.cancel(primary),'cancelled');
  assert.deepEqual(counts(await history(a)),[4,4,14,1]);
  assert.deepEqual(await history(b),accepted);
  await restart(accepted);

  let cancelled=0;
  for(const x of examples){
    x.removed=x.saved.schedules.filter(s=>['1211','1214','1215'].includes(s.code));
    for(const s of x.removed){
      const race=await Promise.all([app,other].map(api=>api.cancel(target(s))));
      assert.deepEqual(race.sort(),['already_cancelled','cancelled']);
      cancelled++;
    }
    const current=await app.inspect(x.id);
    assert.deepEqual(current.terms,x.terms);
    for(const s of current.schedules){
      const prev=x.saved.schedules.find(row=>s.id===row.id);
      if(!x.removed.includes(prev))assert.deepEqual(s,prev);
      else{
        assert(Date.parse(s.cancelled_at)>=Date.parse(s.accepted_at));
        assert.deepEqual(s,{...prev,state:'cancelled',cancelled_at:s.cancelled_at,next_projection:null});
      }
    }
    const {review,...reviewedTerms}=current.terms;
    assert.equal(review,x.id);
    results.cases.push({currency:x.gift.currency,consented:x.terms.lines.length,reviewedTerms,
      before:x.saved.schedules.map(s=>[s.code,s.currency,s.amount_minor,s.frequency,s.next_projection]),
      after:current.schedules.map(s=>[s.code,s.state,s.next_projection])});
  }
  const final=await history(a);
  assert.deepEqual(counts(final),[4,4,14,8]);
  for(const name of tables.slice(0,3)) assert.deepEqual(final[name],accepted[name]);
  for(const name of tables)
    await refuse('delete from '+name,()=>a.query('delete from '+schema+'.'+name),/Immutable rehearsal history/);
  // Include all FK dependents so the history guard itself must refuse the operation.
  await refuse('truncate history',()=>a.query('truncate '+tables.map(t=>schema+'.'+t).join(',')),
    /Immutable rehearsal history/);
  await refuse('edit terms',()=>a.query(`update ${schema}.reviews set terms='{}'`),/Immutable rehearsal history/);
  await refuse('edit agreement',()=>a.query(`update ${schema}.acceptances set store_method=false`),/Immutable rehearsal history/);
  await refuse('edit schedule',()=>a.query(`update ${schema}.schedules set amount_minor=110`),/Immutable rehearsal history/);
  await refuse('edit cancellation',()=>a.query(`update ${schema}.cancellations set cancelled_at=now()`),/Immutable rehearsal history/);
  assert.deepEqual(await history(a),final);
  await restart(final);
  for (const x of examples) {
    assert.deepEqual(await app.review(x.id,x.gift,x.anchor),x.terms);
    assert.equal(await other.accept(approve(x.terms)),'already_recorded');
    for(const s of x.removed)assert.equal(await app.cancel(target(s)),'already_cancelled');
    const kept=x.saved.schedules.filter(s=>!x.removed.includes(s)).map(s=>s.code);
    for (let cycle=1;cycle<=24;cycle++)
      assert.deepEqual((await app.project(x.id,cycle)).map(l=>l.code),kept);
  }
  assert.deepEqual(await history(a),final);
  await empty(a);
  assert.equal(remoteAttempts,0);
  const states=await a.query(`select currency,count(*) as schedules,
      count(*) filter(where state='cancelled') as cancelled,
      count(*) filter(where state='held') as held,
      count(*) filter(where active or next_run_at is not null) as executable
    from ${schema}.instructions group by currency order by currency`);
  assert.deepEqual(states.rows,['CAD','USD'].map(currency=>({currency,schedules:7,cancelled:4,held:3,executable:0})));
  Object.assign(results,{states:states.rows,history:counts(final),cancelled,cyclesChecked:24,
    decisionsRaced:examples.length,cancellationsRaced:cancelled,splitTables:split.length,remoteAttempts});
});
console.log(JSON.stringify(results,null,2));
