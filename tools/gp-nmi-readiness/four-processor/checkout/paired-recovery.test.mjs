// Local Unix sockets only. Interrupt a real transaction at each side of
// COMMIT. No tokenization, payment submission, dispatch, HTTP or mail client.
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {execFileSync} from 'node:child_process';
import {setTimeout as delay} from 'node:timers/promises';
import {withCluster} from './recurring.cluster.mjs';
import {recurringRehearsal} from './recurring.mjs';
import {recoverPair,stagePairEvidence} from './paired-recovery.mjs';

const schema='gp_recurring_rehearsal';
const codes=['1211','1212','1217','21132','21131','4144','1214','1215'];
const cadences=['weekly','biweekly','monthly'];
const anchor='2028-01-31';
const file=name=>readFileSync(new URL(name,import.meta.url),'utf8');
const approve=terms=>({terms,storeMethod:true,repeatUntilCancelled:true});
const held=reason=>({outcome:'held',reason});
const committed={outcome:'committed',historical:false};
const line=(p,code)=>p.schedules.find(s=>s.code===code);
const siblings=(p,pair)=>p.schedules.filter(s=>!pair.includes(s.code));
const results={merchant:'1370202',mode:'offline',cases:[],pendingHolds:0,acknowledgments:0,
  siblingComparisons:0,confirmedReplays:0,duplicateWaits:0,abortedReadBacks:0,refusals:[],historyChecks:0,
  emptyChecks:0,restarts:0,processChecks:0,later:[]};
let outbound=0;
globalThis.fetch=globalThis.WebSocket=()=>{outbound++;throw Error('Unexpected network')};

function gift(currency,once){
  return {currency,lines:codes.map((code,i)=>({code,amount_minor:String(600+25*i),
    frequency:once===code?'once':cadences[i%3]}))};
}
function change(root,code,delta){
  const prior=root.lines.find(l=>l.code===code);
  return {code,currency:root.currency,amount_minor:String(Number(prior.amount_minor)+delta),
    frequency:cadences[(cadences.indexOf(prior.frequency)+1)%3]};
}
async function history(db){
  const all={};
  for(const t of ['reviews','acceptances','schedules','cancellations']){
    all[t]=(await db.query('select to_jsonb(x)::text as row from '+schema+'.'+t+' x order by 1')).rows;
  }
  return all;
}
async function checkHistory(db,expected){
  assert.deepEqual(await history(db),expected);
  results.historyChecks++;
}
async function empty(db){
  const {rows}=await db.query("select tablename from pg_tables where schemaname='gp_split_test'");
  assert.equal(rows.length,15);
  for(const {tablename} of rows){
    assert.match(tablename,/^[a-z_]+$/);
    assert.equal((await db.query('select count(*) as n from gp_split_test.'+tablename)).rows[0].n,0);
  }
  assert.equal((await db.query(`select count(*) as n from ${schema}.instructions
    where active or next_run_at is not null or (state='held')<>(next_projection is not null)`)).rows[0].n,0);
  results.emptyChecks++;
}
async function reader(cluster){
  const db=await cluster.connect();
  await db.query('set default_transaction_read_only=on');
  assert.equal((await db.query('show transaction_read_only')).rows[0].transaction_read_only,'on');
  return db;
}

async function waitForStatus(db,xid,expected){
  const start=Date.now();
  for(;;){
    const {rows:[{status}]}=await db.query('select pg_xact_status($1::xid8) as status',[xid]);
    if(status===expected)return;
    assert.equal(status,'in progress');
    assert(Date.now()-start<5000,'unresolved transaction');
    await delay(2);
  }
}

// Pause reads on the disposable writer socket before sending COMMIT. A
// different connection must see the committed xid while the original client
// still has an unresolved query. Destroy the socket without resuming reads.
async function interrupt(writer,observer,xid,afterCommit){
  const socket=writer.connection.stream;
  let replies=0,delivered=false,error;
  const ended=new Promise(resolve=>writer.once('end',resolve));
  writer.on('error',err=>{error=err});
  writer.connection.on('commandComplete',()=>{replies++});
  const sent=socket.bytesWritten;
  socket.pause();
  let response;
  if(afterCommit){
    response=writer.query('commit').then(()=>{delivered=true},err=>err);
    await waitForStatus(observer,xid,'committed');
    assert(socket.bytesWritten>sent);
  }else assert.equal(socket.bytesWritten,sent);
  assert(socket.isPaused());
  assert.equal(replies,0);
  assert.equal(delivered,false);
  socket.destroy();
  await ended;
  if(afterCommit){
    const failure=await response;
    assert.match(failure?.message??'',/connection terminated/i);
    assert.equal(delivered,false);
  }else await waitForStatus(observer,xid,'aborted');
  assert.match(error?.message??'',/connection terminated/i);
  assert.equal(replies,0);
  results.acknowledgments+=replies;
}

// Read-back in a new Node process with only held evidence and a local path.
// No original client object, route configuration or transactional state.
async function independent(){
  const {socket,rows}=JSON.parse(readFileSync(0,'utf8'));
  assert.match(socket,/^\/tmp\/gp-recur-[a-zA-Z0-9]+\/socket$/);
  const pg=createRequire(new URL('../../../backend-tests/package.json',import.meta.url))('pg');
  const db=new pg.Client({host:socket,port:55488,user:'postgres',database:'postgres',
    options:'-c default_transaction_read_only=on',ssl:false,connectionTimeoutMillis:5000,query_timeout:10000});
  await db.connect();
  const responses=[];
  try{
    for(const {owner,decision,retained} of rows)
      responses.push(await recoverPair(db,owner,decision,retained));
  }finally{await db.end()}
  assert.equal(outbound,0);
  console.log(JSON.stringify(responses));
}
function independentRead(socket,rows){
  const raw=execFileSync(process.execPath,[process.argv[1],'--reader'],{
    input:JSON.stringify({socket,rows:rows.map(({owner,decision,retained})=>({owner,decision,retained}))}),
    env:{PATH:process.env.PATH,TZ:'UTC',LANG:'C'},timeout:30000,encoding:'utf8'});
  assert.deepEqual(JSON.parse(raw),rows.map(r=>r.expected));
  results.processChecks+=rows.length;
}

async function run(cluster){
  const routes=JSON.parse(readFileSync(process.argv[2],'utf8'));
  const api=(db,owner)=>recurringRehearsal(db,routes,owner);
  let setup=await cluster.connect(),observer=await reader(cluster);
  for(const name of ['store.sql','authority.sql','../webhook/inbox.sql'])await setup.query(file(name));
  await setup.query("set gp.rehearsal='1370202-recurring'");
  await setup.query(file('recurring.offline.sql'));
  await empty(observer);
  const saved=[];
  for(const currency of ['USD','CAD']){
    for(const [i,x] of codes.entries())for(const y of codes.slice(i+1)){
      const pair=[x,y],once=codes.find(c=>!pair.includes(c));
      for(const afterCommit of [true,false]){
        const owner=randomUUID(),admin=api(setup,owner),view=api(observer,owner);
        const root=await admin.review(randomUUID(),gift(currency,once),anchor);
        await admin.accept(approve(root));
        const before=await view.portfolio();
        assert.equal(before.schedules.length,7);
        const draft=await admin.replacePair(root.review,randomUUID(),
          [change(root,x,17),change(root,y,-13)]);
        const decision=approve(draft);
        const writer=await cluster.connect(),attempt=api(writer,owner);
        await writer.query('begin');
        await writer.query('set local synchronous_commit=on');
        assert.equal(await attempt.accept(decision),'recorded');
        const retained=await stagePairEvidence(writer,owner,decision);
        const staged=await attempt.portfolio();
        assert.equal(staged.schedules.length,7);
        assert(!line(staged,once));
        assert.deepEqual(siblings(staged,pair),siblings(before,pair));
        for(const code of pair){
          const s=line(staged,code);
          assert.notEqual(s.id,line(before,code).id);
          assert.equal(s.id,retained.schedules.find(l=>l.code===code).id);
          assert.equal(s.review_id,draft.review);
          assert.equal(s.accepted_at,retained.consent.accepted_at);
        }
        assert.deepEqual(await view.portfolio(),before);
        assert.deepEqual(await recoverPair(observer,owner,decision,retained),held('in_progress'));
        results.pendingHolds++;
        await interrupt(writer,observer,retained.xid,afterCommit);
        const expected=afterCommit?committed:held('aborted'),portfolio=afterCommit?staged:before;
        assert.deepEqual(await recoverPair(observer,owner,decision,retained),expected);
        assert.deepEqual(await view.portfolio(),portfolio);
        const state=await view.inspect(draft.review);
        assert.equal(state.schedules.length,afterCommit?2:0);
        assert.equal(Boolean(state.accepted_at),afterCommit);
        results.cases.push({currency,pair,once,interruption:afterCommit?'lost_reply':'before_commit',
          outcome:afterCommit?'committed':'aborted_held',replacements:state.schedules.length});
        saved.push({owner,decision,retained,expected,portfolio,before,root,afterCommit});
      }
    }
    await empty(observer);
  }
const original=await history(observer);
  await cluster.restart();
  results.restarts++;
  observer=await reader(cluster);
  await checkHistory(observer,original);
  independentRead(observer.host,saved);
  await checkHistory(observer,original);
  await empty(observer);
  setup=await cluster.connect();
  const second=await cluster.connect();
  const lookup=(r,db=observer)=>recoverPair(db,r.owner,r.decision,r.retained);
  results.initialHistory=Object.fromEntries(Object.entries(original).map(([k,v])=>[k,v.length]));
  assert.deepEqual(results.initialHistory,{reviews:224,acceptances:168,schedules:896,cancellations:0});
  for(const fixture of saved){
    const {owner,decision,portfolio,before,afterCommit}=fixture;
    const view=api(observer,owner);
    assert.deepEqual(await view.portfolio(),portfolio);
    const untouched=siblings(portfolio,decision.terms.editCodes);
    assert.equal(untouched.length,5);
    assert.deepEqual(untouched,siblings(before,decision.terms.editCodes));
    results.siblingComparisons+=untouched.length;
    const resolved=await lookup(fixture);
    assert.deepEqual(resolved,fixture.expected);
    if(resolved.outcome==='committed' && !resolved.historical){
      // Deliberately exercise the existing duplicate guard only after a
      // positive read-back. The recovery module itself never writes.
      assert(afterCommit);
      await setup.query('begin');
      try{
        assert.equal(await api(setup,owner).accept(decision),'already_recorded');
        const queued=api(second,owner).accept(decision).then(value=>({value}),error=>({error}));
        const start=Date.now();
        while(!(await observer.query('select $1::integer=any(pg_blocking_pids($2::integer)) as waiting',
          [setup.processID,second.processID])).rows[0].waiting){
          assert(Date.now()-start<5000,'expected overlapping duplicate approvals');
          await delay(2);
        }
        results.duplicateWaits++;
        assert.deepEqual(await view.portfolio(),portfolio);
        await setup.query('commit');
        assert.deepEqual(await queued,{value:'already_recorded'});
        results.confirmedReplays+=2;
      }catch(err){await setup.query('rollback');throw err}
    }else{
      assert(!afterCommit);
      assert.deepEqual(resolved,held('aborted'));
      assert.deepEqual(await lookup(fixture),held('aborted'));
      const unchanged=await view.inspect(decision.terms.review);
      assert.equal(unchanged.accepted_at,null);
      assert.deepEqual(unchanged.schedules,[]);
      results.abortedReadBacks++;
    }
    assert.deepEqual(await view.portfolio(),portfolio);
  }
  await checkHistory(observer,original);
  await empty(observer);

  // Retained evidence belongs to a specific owner, immutable decision,
  // database and xid. No missing or modified field is permission to replay.
  for(const currency of ['USD','CAD']){
    const rows=saved.filter(r=>r.afterCommit && r.decision.terms.currency===currency);
    const [first,next]=rows;
    const other=saved.find(r=>r.afterCommit && r.decision.terms.currency!==currency);
    for(const [name,alter] of [
      ['no receipt',r=>delete r.retained],
      ['different cluster',r=>r.retained.cluster='0'],
      ['different database',r=>r.retained.database='0'],
      ['other owner',r=>r.owner=next.owner],
      ['other review',r=>r.decision=next.decision],
      ['other transaction',r=>r.retained.xid=next.retained.xid],
      ['missing consent',r=>delete r.retained.consent],
      ['altered consent time',r=>r.retained.consent.accepted_at=r.retained.review.reviewed_at],
      ['partial pair',r=>r.retained.schedules.pop()],
      ['duplicate fund',r=>r.retained.schedules[1]=r.retained.schedules[0]],
      ['swapped ID',r=>r.retained.schedules[0].id=next.retained.schedules[0].id],
      ['mixed currency',r=>r.retained.schedules[0]=other.retained.schedules[0]],
      ['mutated decision',r=>r.decision.terms.lines[0].amount_minor='999'],
      ['missing repeat approval',r=>r.decision.repeatUntilCancelled=false],
      ['missing storage approval',r=>r.decision.storeMethod=false],
      ['stale terms',r=>r.decision.terms=r.root],
    ]){
      const bad=structuredClone(first);
      alter(bad);
      assert.equal((await lookup(bad)).outcome,'held',name);
      results.refusals.push(currency+' '+name);
    }
    assert.deepEqual(await lookup(first,setup),held('unverified'));
    results.refusals.push(currency+' writable recovery session');
  }
  await checkHistory(observer,original);

  // A confirmed historical result is distinct from current eligibility.
  // Old cancellation references and newer approvals must continue to win.
  for(const currency of ['USD','CAD']){
    const rows=saved.filter(r=>r.afterCommit && r.decision.terms.currency===currency);
    for(const [i,action] of ['cancel first','cancel second','supersede'].entries()){
      const fixture=rows[i],{owner,decision,before,portfolio}=fixture;
      const edit=api(setup,owner),[x,y]=decision.terms.editCodes;
      const selected=i===1?y:x;
      const unaffected=siblings(portfolio,[selected]);
      if(i<2){
        const s=line(before,selected);
        const request={code:selected,schedule:s.id,review:s.review_id};
        assert.equal(await edit.cancel(request),'cancelled');
        assert.equal(await edit.cancel(request),'already_cancelled');
      }else{
        const fresh=await edit.replaceFund(decision.terms.review,randomUUID(),change(decision.terms,x,20));
        assert.equal(await edit.accept(approve(fresh)),'recorded');
        await assert.rejects(()=>edit.accept(decision),/Recurring rehearsal held/);
      }
      const current=await api(observer,owner).portfolio();
      assert.deepEqual(siblings(current,[selected]),unaffected);
      if(i<2)assert.equal(line(current,selected),undefined);
      else assert.notEqual(line(current,selected).id,line(portfolio,selected).id);
      const confirmed={outcome:'committed',historical:true};
      assert.deepEqual(await lookup(fixture),confirmed);
      fixture.expected=confirmed;
      fixture.portfolio=current;
      results.later.push({currency,action,historical:true});
    }
  }
  const final=await history(observer);
  for(const [table,rows] of Object.entries(original)){
    const all=new Set(final[table].map(r=>r.row));
    for(const {row} of rows)assert(all.has(row),table+' lost evidence');
  }
  await empty(observer);
  await cluster.restart();
  results.restarts++;
  observer=await reader(cluster);
  await checkHistory(observer,final);
  independentRead(observer.host,saved);
  for(const r of saved){
    assert.deepEqual(await lookup(r),r.expected);
    assert.deepEqual(await api(observer,r.owner).portfolio(),r.portfolio);
  }
  await checkHistory(observer,final);
  await empty(observer);
  results.finalHistory=Object.fromEntries(Object.entries(final).map(([k,v])=>[k,v.length]));
  assert.deepEqual(results.finalHistory,{reviews:226,acceptances:170,schedules:898,cancellations:4});
  assert.equal(results.confirmedReplays,112);
  assert.equal(results.duplicateWaits,56);
  assert.equal(results.abortedReadBacks,56);
  assert.equal(results.siblingComparisons,560);
}

if(process.argv[2]==='--reader')await independent();
else{
  await withCluster(run);
  assert.equal(outbound,0);
  console.log(JSON.stringify({...results,outbound},null,2));
}
