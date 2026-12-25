// Isolated TEST review fixtures. No SDK, payment store or gateway client.
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {setTimeout as delay} from 'node:timers/promises';
import {withCluster} from './recurring.cluster.mjs';
import {recurringRehearsal} from './recurring.mjs';

const map=JSON.parse(readFileSync(process.argv[2],'utf8'));
const file=p=>readFileSync(new URL(p,import.meta.url),'utf8');
const codes=['1211','1212','1217','21132','21131','4144','1214','1215'];
const currencies=['USD','CAD'];
const anchor='2028-01-31',schema='gp_recurring_rehearsal';
const approve=terms=>({terms,storeMethod:true,repeatUntilCancelled:true});
const cancelRef=s=>({review:s.review_id,code:s.code,schedule:s.id});
const evidence={merchant:'1370202',mode:'offline',edits:[],races:[],refusals:[],
  emptyChecks:0,cycles:24,untouched:0,otherCurrency:0};
let outbound=0;
globalThis.fetch=globalThis.WebSocket=()=>{outbound++;throw Error('Unexpected network')};

function gift(currency,once){
  return {currency,lines:codes.map((code,i)=>({
    code,amount_minor:String(500+10*i),
    frequency:code===once?'once':['monthly','weekly','biweekly'][i%3]
  }))};
}
function edit(currency,code,original,changeCadence){
  const l=original.lines.find(x=>x.code===code);
  return {code,currency,amount_minor:String(Number(l.amount_minor)+(currency==='USD'?1:-1)),
    frequency:changeCadence?(l.frequency==='monthly'?'weekly':'monthly'):l.frequency};
}
const byCurrency=(snapshot,c)=>snapshot.schedules.filter(s=>s.currency===c);
const byCode=(snapshot,c,f)=>byCurrency(snapshot,c).find(l=>l.code===f);
const held=/Recurring rehearsal held/;
async function refusal(label,fn,pattern=held){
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

// Independent expected totals from donor choices, without reading the database.
function expected(gifts){
  const result={};
  for(const {currency,lines} of gifts)
    for(const line of lines)if(line.frequency!=='once'){
      const bucket=result[currency]??={};
      bucket[line.frequency]=(bucket[line.frequency]??0)+Number(line.amount_minor);
    }
  return result;
}
function due(frequency,cycle){
  const date=frequency==='monthly'?new Date(Date.UTC(2028,cycle+1,0)):
    new Date(Date.UTC(2028,0,31+cycle*(frequency==='weekly'?7:14)));
  return date.toISOString().slice(0,10);
}
async function projections(api,documents,snapshot){
  const order=(a,b)=>a.currency.localeCompare(b.currency)||a.code.localeCompare(b.code);
  for(let c=1;c<=evidence.cycles;c++){
    const projected=[];
    for(const doc of documents)projected.push(...await api.project(doc.review,c));
    const wanted=snapshot.schedules.map(l=>({code:l.code,currency:l.currency,
      amount_minor:l.amount_minor,date:due(l.frequency,c)}));
    assert.deepEqual(projected.sort(order),wanted.sort(order));
  }
}

await withCluster(async cluster=>{
  let a=await cluster.connect(),b=await cluster.connect(),observer=await cluster.connect();
  const saved=[];
  for(const name of ['store.sql','authority.sql','../webhook/inbox.sql'])await a.query(file(name));
  await a.query("set gp.rehearsal='1370202-recurring'");
  await a.query(file('recurring.offline.sql'));
  await empty(a);
  const stranger=recurringRehearsal(observer,map,randomUUID());

  for(const [i,code] of codes.entries()){
    const owner=randomUUID(),api=recurringRehearsal(a,map,owner),tab=recurringRehearsal(b,map,owner);
    const once=codes[(i+7)%8],nextCode=codes[(i+1)%8];
    const gifts=currencies.map(c=>gift(c,once));
    const docs=[],current={},last={},roots={},all=[];
    for(const g of gifts){
      const doc=await api.review(randomUUID(),g,anchor);
      assert.equal(await api.accept(approve(doc)),'recorded');
      docs.push(doc);
      current[g.currency]=doc;
      roots[g.currency]=doc.review;
    }
    assert.deepEqual(await stranger.portfolio(),{schedules:[],totals:{}});
    const initial=await api.portfolio();
    assert.deepEqual(initial.totals,expected(gifts));
    assert.equal(initial.schedules.length,14);
    assert.equal(initial.schedules.some(s=>s.code===once),false);
    const order=i%2?['CAD','USD']:currencies;
    for(const target of [code,nextCode]){
      for(const currency of order){
        const other=currency==='USD'?'CAD':'USD';
        const parent=current[currency],before=await api.portfolio();
        const input=edit(currency,target,parent,target!==code);
        const old=byCode(before,currency,target);
        const label=currency+' '+target+' '+(target===code?'amount':'cadence');
        const id=randomUUID();
        const draft=await api.replaceFund(parent.review,id,input);
        assert.deepEqual(await tab.replaceFund(parent.review,id,input),draft);
        assert.deepEqual(await tab.portfolio(),before);
        assert.equal(draft.editCode,target);
        assert.equal(draft.currency,currency);
        assert.equal(draft.anchor,anchor);
        assert.deepEqual(draft.lines.filter(l=>l.code!==target),parent.lines.filter(l=>l.code!==target));
        await refusal(label+' stale approval',()=>tab.accept(approve(parent)));
        await refusal(label+' foreign currency',()=>tab.accept(approve({...draft,currency:other})));
        await refusal(label+' copied consent',()=>tab.accept({...approve(draft),storeMethod:false}));
        await refusal(label+' sibling change',()=>tab.accept(approve({...draft,lines:draft.lines.map(
          l=>l.code===once?{...l,amount_minor:'300'}:l)})));
        await refusal(label+' edit other gift in wrong currency',
          ()=>tab.replaceFund(current[other].review,randomUUID(),input));
        await refusal(label+' foreign owner',()=>stranger.replaceFund(parent.review,randomUUID(),input));
        assert.deepEqual(await tab.portfolio(),before);
        assert.equal(await tab.accept(approve(draft)),'recorded');
        assert.equal(await api.accept(approve(draft)),'already_recorded');
        const snapshot=await tab.portfolio(),fresh=byCode(snapshot,currency,target);
        assert.notEqual(fresh.id,old.id);
        assert.equal(fresh.review_id,id);
        assert.equal(fresh.root_id,roots[currency]);
        assert.equal(fresh.amount_minor,Number(input.amount_minor));
        assert.equal(fresh.frequency,input.frequency);
        assert.equal(fresh.next_projection,due(input.frequency,1));
        assert.deepEqual((await api.inspect(id)).schedules.map(s=>s.id),[fresh.id]);
        const retired=(await tab.inspect(old.review_id)).schedules.find(s=>s.id===old.id);
        assert.equal(retired.state,'superseded');
        assert.equal(retired.next_projection,null);
        const siblings=s=>byCurrency(s,currency).filter(l=>l.code!==target);
        assert.equal(siblings(snapshot).length,6);
        assert.deepEqual(siblings(snapshot),siblings(before));
        assert.deepEqual(byCurrency(snapshot,other),byCurrency(before,other));
        evidence.untouched+=6;
        evidence.otherCurrency+=7;
        const g=gifts.find(x=>x.currency===currency);
        const line=g.lines.find(l=>l.code===target);
        Object.assign(line,{amount_minor:input.amount_minor,frequency:input.frequency});
        assert.deepEqual(snapshot.totals,expected(gifts));
        assert.equal(snapshot.schedules.length,14);
        docs.push(draft);
        current[currency]=draft;
        last[currency]={parent:parent.review,id,input,draft};
        all.push({currency,target,once,was:old.amount_minor,now:fresh.amount_minor,
          frequency:fresh.frequency,totals:snapshot.totals});
      }
    }
    const snapshot=await api.portfolio();
    assert.equal(snapshot.schedules.some(s=>s.code===once),false);
    assert.deepEqual(await stranger.portfolio(),{schedules:[],totals:{}});
    evidence.edits.push(...all);
    saved.push({owner,docs,snapshot,last});
    await empty(a);
  }
// Reject edits that try to carry unapproved sibling terms, including
  // malformed review records presented directly to the disposable database.
  {
    const owner=randomUUID(),api=recurringRehearsal(a,map,owner);
    const root=await api.review(randomUUID(),gift('USD','1217'),anchor);
    const change=edit('USD','1211',root,false);
    await refusal('unaccepted root',()=>api.replaceFund(root.review,randomUUID(),change));
    await api.accept(approve(root));
    await refusal('whole gift currency swap',()=>api.replace(root.review,randomUUID(),gift('CAD','1217'),anchor));
    await refusal('line currency injection',()=>api.review(randomUUID(),{currency:'USD',
      lines:[{...gift('USD','1217').lines[0],currency:'CAD'}]},anchor),/Invalid TEST gift intent/);
    await refusal('one-time recurring conversion',()=>api.replaceFund(root.review,randomUUID(),{...change,code:'1217'}));
    await refusal('route injection',()=>api.replaceFund(root.review,randomUUID(),{...change,destination:'Kids'}));
    await refusal('unchanged terms',()=>api.replaceFund(root.review,randomUUID(),{...change,amount_minor:'500'}));
    const before=await history(a);
    await a.query('begin');
    const draft=await api.replaceFund(root.review,randomUUID(),change);
    await a.query('rollback');
    for(const [key,mutate] of [
      ['sibling amount',v=>v.lines[1].amount_minor='900'],
      ['order',v=>v.lines.reverse()],
      ['missing line',v=>v.lines.pop()],
      ['currency',v=>v.currency='CAD'],
      ['anchor',v=>v.anchor='2028-01-30'],
      ['mislabelled edit',v=>v.editCode='1212'],
      ['destination',v=>v.lines[0].destination='Kids'],
      ['untrue cancellation',v=>v.cancelledCodes=['1212']]
    ]){
      const bad=structuredClone(draft);
      mutate(bad);
      await refusal('database '+key,()=>a.query(`insert into ${schema}.reviews(id,owner_id,terms,previous_id)
        values($1,$2,$3,$4)`,[bad.review,owner,bad,root.review]));
    }
    assert.deepEqual(await history(a),before);
    const pending=await api.replaceFund(root.review,draft.review,change);
    await refusal('draft cannot modify a different sibling',
      ()=>api.replaceFund(pending.review,randomUUID(),edit('USD','1212',root,false)));
    const final=await api.replaceFund(pending.review,randomUUID(),{...change,amount_minor:'601'});
    await refusal('stale targeted draft',()=>api.accept(approve(pending)));
    assert.equal(await api.accept(approve(final)),'recorded');
    await refusal('duplicate sibling through direct schedule insert',()=>a.query(`
      insert into ${schema}.schedules(review_id,code,currency,amount_minor,frequency,anchor,projected_next)
      select $1,code,currency,amount_minor,frequency,anchor,projected_next from ${schema}.schedules
      where review_id=$2 and code='1212'`,[final.review,root.review]),/Missing matching recurring consent/);
    assert.equal((await api.portfolio()).schedules.length,7);
  }
  // The earlier cancellation reference must follow the edited fund across
  // versions while the same code in the second currency remains intact.
  const raceChecks=[];
  for(const currency of currencies)for(const cancelFirst of [true,false]){
    const other=currency==='USD'?'CAD':'USD';
    const owner=randomUUID(),api=recurringRehearsal(a,map,owner),tab=recurringRehearsal(b,map,owner);
    const root=await api.review(randomUUID(),gift(currency,'1217'),anchor);
    const separate=await api.review(randomUUID(),gift(other,'1217'),anchor);
    for(const doc of [root,separate])await api.accept(approve(doc));
    const before=await api.portfolio(),cancel=cancelRef(byCode(before,currency,'1214'));
    const draft=await api.replaceFund(root.review,randomUUID(),edit(currency,'1214',root,true));
    const label=currency+(cancelFirst?' cancel first':' accept first');
    await a.query('begin');
    if(cancelFirst)assert.equal(await api.cancel(cancel),'cancelled');
    else assert.equal(await api.accept(approve(draft)),'recorded');
    const waiter=(cancelFirst?tab.accept(approve(draft)):tab.cancel(cancel))
      .then(result=>({result}),error=>({error}));
    const start=Date.now();
    while(!(await observer.query('select $1::integer=any(pg_blocking_pids($2::integer)) as waiting',
      [a.processID,b.processID])).rows[0].waiting){
      assert(Date.now()-start<5000,'no overlap');
      await delay(5);
    }
    await a.query('commit');
    const result=await waiter;
    if(cancelFirst)assert.match(result.error?.message??'',held);
    else assert.equal(result.result,'cancelled');
    const after=await tab.portfolio();
    assert.deepEqual(after.schedules,before.schedules.filter(s=>s.currency!==currency||s.code!=='1214'));
    assert.deepEqual(byCurrency(after,other),byCurrency(before,other));
    assert.equal(await tab.cancel(cancel),'already_cancelled');
    await refusal(label+' revive cancelled fund',()=>api.replaceFund(draft.review,randomUUID(),
      edit(currency,'1214',draft,false)));
    // A fresh review of a different sibling discloses the cancellation.
    // If cancellation invalidated a draft, it cannot contribute even a single term.
    const siblingCode='1215';
    const sibling=await api.replaceFund(draft.review,randomUUID(),edit(currency,siblingCode,root,true));
    assert.deepEqual(sibling.cancelledCodes,['1214']);
    assert.deepEqual(sibling.lines.find(l=>l.code==='1214'),
      (cancelFirst?root:draft).lines.find(l=>l.code==='1214'));
    await refusal(label+' hide cancellation',()=>tab.accept(approve({...sibling,cancelledCodes:[]})));
    assert.equal(await api.accept(approve(sibling)),'recorded');
    const final=await api.portfolio();
    const unaffected=snapshot=>snapshot.schedules.filter(s=>s.currency!==currency||s.code!==siblingCode);
    assert.deepEqual(unaffected(final),unaffected(after));
    assert.equal(final.schedules.length,13);
    assert.equal(byCode(final,currency,'1214'),undefined);
    raceChecks.push({owner,cancel,sibling,final});
    evidence.races.push({currency,cancelFirst,blocked:true,editedAfterCancel:siblingCode,
      cancelled:'1214',held:final.schedules.length,otherCurrencyIntact:true});
    await empty(a);
  }
  const durable=await history(a);
  await cluster.restart();
  a=await cluster.connect();
  for(const {owner,docs,snapshot,last} of saved){
    const api=recurringRehearsal(a,map,owner);
    assert.deepEqual(await api.portfolio(),snapshot);
    for(const {parent,id,input,draft} of Object.values(last)){
      assert.deepEqual(await api.replaceFund(parent,id,input),draft);
      assert.equal(await api.accept(approve(draft)),'already_recorded');
    }
    assert.deepEqual(await api.portfolio(),snapshot);
    await projections(api,docs,snapshot);
  }
  for(const {owner,cancel,sibling,final} of raceChecks){
    const api=recurringRehearsal(a,map,owner);
    assert.equal(await api.cancel(cancel),'already_cancelled');
    assert.equal(await api.accept(approve(sibling)),'already_recorded');
    assert.deepEqual(await api.portfolio(),final);
  }
  assert.deepEqual(await history(a),durable);
  await empty(a);
  assert.equal(outbound,0);
  evidence.history=Object.fromEntries(Object.entries(durable).map(([k,v])=>[k,v.length]));
  Object.assign(evidence,{historyPreserved:true,outbound});
});
console.log(JSON.stringify(evidence,null,2));
