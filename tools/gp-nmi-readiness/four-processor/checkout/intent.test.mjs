// Rehearse only the private backend's nonpayable intent planner. No SDK or
// payment transport, store, listener, key, ticket or database is needed.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {registerHooks} from 'node:module';

const map = JSON.parse(await readFile(process.argv[2], 'utf8'));
const modules = ['./intent.mjs', '../plan.mjs'].map(path => new URL(path, import.meta.url).href);
const loaded = new Set();
let outbound = 0;
function forbidden() { outbound++; throw Error('Unexpected network access'); }
globalThis.fetch = forbidden;
globalThis.WebSocket = forbidden;
registerHooks({resolve(specifier, context, next) {
  const entry = next(specifier, context);
  assert(modules.includes(entry.url), 'Only the planner and checkout routing may load');
  loaded.add(entry.url);
  return entry;
}});
const {planIntent, planBatch, intentDate} = await import('./intent.mjs');
const {checkoutPlan} = await import('../plan.mjs');

const anchor = '2028-01-31';
const codes = ['1211','21132','1214','1215','1212','1217','21131','4144'];
const roles = ['Online','SowGo','Kids','Youth','Online','Online','SowGo','SowGo'];
const frequencies = ['monthly','once','weekly','biweekly'];
const next = {monthly:'2028-02-29', once:null, weekly:'2028-02-07', biweekly:'2028-02-14'};
const amounts = [500,600,700,800,901,1002,1103,1204];
const line = (code, frequency, cents = 500) => ({code, frequency, amount_minor:String(cents)});
const gift = (currency, offset = 0) => ({currency, lines:codes.map((code,i) =>
  line(code,frequencies[i%4],amounts[i]+offset))});
const single = (currency, term) => ({currency, lines:[term]});
const result = {singles:0, calendar:0, rejected:[], hostedReviewComparisons:0};

function held(plan) {
  assert.equal(plan.mode, 'intent_only');
  assert.equal(plan.merchant, '1370202');
  assert.equal(plan.payable, false);
  assert(Object.isFrozen(plan) && Object.isFrozen(plan.lines) && Object.isFrozen(plan.totals[plan.currency]));
  assert.deepEqual(Object.keys(plan).sort(), ['currency','lines','merchant','mode','payable','totals']);
  for (const x of plan.lines) {
    assert(Object.isFrozen(x));
    assert.deepEqual(Object.keys(x).sort(),
      ['amount_minor','code','currency','destination','frequency','mid','processor','schedule']);
    assert.equal(x.currency, plan.currency);
    const role = roles[codes.indexOf(x.code)];
    assert.equal(x.destination, role);
    assert.equal(x.processor, map.routes[role].processor);
    assert.equal(x.mid, map.routes[role].mid);
    if (x.frequency === 'once') assert.equal(x.schedule, null);
    else {
      assert(Object.isFrozen(x.schedule));
      assert.deepEqual(x.schedule, {anchor, next:next[x.frequency], active:false});
    }
  }
}

for (const currency of ['USD','CAD']) for (const code of codes) for (const frequency of frequencies) {
  const request = single(currency, line(code, frequency));
  const plan = await planIntent(map, request, anchor);
  held(plan);
  assert.deepEqual(plan.totals, {[currency]:{[frequency]:500}});
  assert.equal(plan.lines[0].code, code);
  assert.equal(plan.lines[0].frequency, frequency);
  result.singles++;
}

// Use different amounts across currencies, and repeat frequencies across
// processors. None of the six recurring lines may absorb a sibling.
const batch = await planBatch(map,[gift('USD'), gift('CAD',1)],anchor);
assert.deepEqual(batch.totals, {
  USD:{monthly:1401,once:1602,weekly:1803,biweekly:2004},
  CAD:{monthly:1403,once:1604,weekly:1805,biweekly:2006}
});
for (const [index,plan] of batch.plans.entries()) {
  held(plan);
  assert.equal(plan.lines.filter(x=>x.schedule).length, 6);
  assert.deepEqual(plan.lines.map(({code,amount_minor,frequency})=>({code,amount_minor,frequency})),
    gift(plan.currency,index).lines);
}
// Check the private inventory above, but leave IDs out of logs.
result.batch = {totals:batch.totals, plans:batch.plans.map(p => ({
  ...p, lines:p.lines.map(({processor,mid,...terms})=>terms)
}))};
const again = await planBatch(map,[gift('USD'), gift('CAD',1)],anchor);
assert.deepEqual(again, batch);
assert.throws(()=>{batch.plans[0].lines[0].schedule.active=true}, TypeError);
assert.throws(()=>{batch.totals.CAD.weekly=0}, TypeError);
const input = gift('CAD');
const inflight = planIntent(map,input,anchor);
input.lines[0].frequency = 'once';
input.lines[1].amount_minor = '99999';
input.currency = 'USD';
assert.deepEqual(await inflight, await planIntent(map,gift('CAD'),anchor));
const reversed = gift('USD');
reversed.lines.reverse();
assert.deepEqual((await planIntent(map,reversed,anchor)).lines, [...batch.plans[0].lines].reverse());
const maximum = gift('CAD');
maximum.lines = codes.map(code=>line(code,'monthly',999999));
assert.deepEqual((await planIntent(map,maximum,anchor)).totals, {CAD:{monthly:7999992}});
assert.deepEqual((await planBatch(map,[single('CAD',line('1211','once',100)),single('USD',line('1212','once',101)),
  single('CAD',line('1215','once',102))],anchor)).totals, {CAD:{once:202},USD:{once:101}});

for (const args of [
  ['2027-01-31','monthly',1,'2027-02-28'],['2028-01-31','monthly',1,'2028-02-29'],
  ['2028-01-31','monthly',2,'2028-03-31'],['2027-01-30','monthly',2,'2027-03-30'],
  ['2028-02-29','monthly',12,'2029-02-28'],['2028-02-29','monthly',48,'2032-02-29'],
  ['2027-12-31','monthly',1,'2028-01-31'],['2027-12-31','weekly',1,'2028-01-07'],
  ['2028-02-22','weekly',1,'2028-02-29'],['2028-02-22','biweekly',1,'2028-03-07'],
  ['2026-03-01','weekly',2,'2026-03-15'],['2026-10-25','biweekly',2,'2026-11-22'],
  ['2026-12-25','once',1,null]
]) {
  assert.equal(intentDate(...args.slice(0,3)),args[3]);
  result.calendar++;
}
for (const cycle of [-1,0,1.1,'2',Infinity,Number.MAX_SAFE_INTEGER])
  assert.throws(()=>intentDate(anchor,'weekly',cycle));

async function reject(name, change) {
  const example = {routing:structuredClone(map), gift:gift('CAD'), anchor};
  change(example,example.gift.lines[0]);
  await assert.rejects(planIntent(example.routing, example.gift, example.anchor),
    /^(Error: )?(Invalid TEST gift intent|Four-processor test plan held)$/);
  result.rejected.push(name);
}
for (const f of [undefined,null,'','Monthly','mixed','daily','twice_monthly',1])
  await reject('bad frequency '+String(f),(_,l)=>{l.frequency=f});
for (const m of [500,'0','99','-100','1000000','0500','1.00','1e3','100.5','500 '])
  await reject('bad minor '+typeof m+' '+m,(_,l)=>{l.amount_minor=m});
for (const date of ['2027-02-29','2028-02-30','2028-1-1','2028-01-31T00:00:00Z','9999-12-31',null])
  await reject('bad date '+date,x=>{x.anchor=date});
for (const [name,change] of Object.entries({
  'partial frequency':(_,l)=>{delete l.frequency},
  'global frequency':x=>{x.gift.frequency='once'},
  'inline schedule':(_,l)=>{l.schedule={active:true}},
  'donor start':x=>{x.gift.starts_on=anchor},
  'unassigned designation':(_,l)=>{l.code='Greece'},
  'duplicate fund':(_,l)=>{l.code='1212'},
  'unselected fund':(_,l)=>{l.code=''},
  'missing fund':(_,l)=>{delete l.code},
  'caller processor':(_,l)=>{l.processor='other'},
  'caller MID':(_,l)=>{l.mid='other'},
  'mixed currency':(_,l)=>{l.currency='USD'},
  'no currency':x=>{delete x.gift.currency},
  'other currency':x=>{x.gift.currency='EUR'},
  'caller totals':x=>{x.gift.totals={}},
  'empty':x=>{x.gift.lines=[]},
  'sparse':x=>{delete x.gift.lines[1]},
  'too many lines':x=>{x.gift.lines.push(line('1211','once'))},
  'wrong merchant':x=>{x.routing.merchant='1376550'},
  'wrong mode':x=>{x.routing.mode='live'},
  'wrong map':x=>{x.routing.routes.Youth=x.routing.routes.Online},
  'untrusted order':x=>{x.gift.order=crypto.randomUUID()},
  'client action':x=>{x.gift.action='reserve'}
})) await reject(name, change);
await assert.rejects(planBatch(map,[gift('USD'),gift('EUR')],anchor));
await assert.rejects(planBatch(map,[],anchor));
// A scheduled draft cannot fall through the existing one-time planner.
for (const request of [gift('USD'),gift('CAD'),...batch.plans])
  await assert.rejects(checkoutPlan(map,crypto.randomUUID(),request.lines,request.currency),
    /Four-processor test plan held/);
// Optional private evidence from the held preview. Reconstruct the input
// terms, never pass its totals or routes into the checkout backend.
if (process.argv[3]) {
  const proof = JSON.parse(await readFile(process.argv[3],'utf8'));
  assert.equal(proof.payable,false);
  assert.equal(proof.submissions,0);
  assert.equal(proof.tokenizations,0);
  assert.equal(proof.views.length,8);
  async function compare(currency, lines, expected) {
    const plan = await planIntent(map,{currency,lines},anchor);
    held(plan);
    assert.deepEqual(plan.totals, {[currency]:expected});
    assert.deepEqual(plan.lines.map(x=>line(x.code,x.frequency,x.amount_minor)),lines);
    result.hostedReviewComparisons++;
  }
  for (const v of proof.views) {
    for (const s of v.singles)
      await compare(s.currency,[line(v.first,s.frequency,s.amountMinor)],{[s.frequency]:s.amountMinor});
    // The recorded four-line fixtures used 5, 6, 7 and 8 in that order.
    for (const fixture of [v.mixedCad,...(v.allFunds ?? [])])
      await compare(fixture.currency,fixture.selection.map((code,i)=>
        line(code,fixture.frequencies[i],(fixture.minor ?? amounts)[i])),fixture.totalsMinor);
  }
  for (const v of proof.mixed)
    await compare(v.currency,v.selection.map((code,i)=>line(code,'once',amounts[i])),{once:v.totalMinor});
  assert.equal(result.hostedReviewComparisons,78);
}
assert.deepEqual(loaded,new Set(modules));
assert.equal(outbound,0);
result.outboundAttempts = outbound;
result.loaded = ['intent.mjs','plan.mjs'];
console.log(JSON.stringify(result,null,2));
