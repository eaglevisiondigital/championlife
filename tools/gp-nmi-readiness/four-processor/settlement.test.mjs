// Redacted, synthetic input only. The map is an operator file. No secret input.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {exampleLines,plan,merchant} from './plan.mjs';
import {compare} from './settlement.mjs';
import {packet,samplePacket} from './claims.packet.mjs';
const map=JSON.parse(readFileSync(process.argv[2],'utf8'));
const fixture=claim=>({fixture:true,claim});
const hash=data=>createHash('sha256').update(data).digest('hex');
const uuid=()=>crypto.randomUUID();
async function sample(all,rotate=0){
  const lines=exampleLines(all);
  lines.push(...lines.splice(0,rotate));
  // Deliberately equal line amounts on two routes, each with several funds.
  const target=await plan(map,uuid(),lines);
  const claim={merchant,mode:'synthetic_fixture',order:target.order,orderSha256:hash(JSON.stringify(target)),
    claimedAt:'2026-01-01T00:00:00.000Z',legs:target.legs.map(({reference},i)=>({
      reference,transaction:'fixture-'+i,posting:uuid()
    }))};
  return samplePacket(target,claim);
}
let checks=0;
const blocked=async(input,options,testMap=map)=>{
  const r=await compare(testMap,...input,options);
  assert.equal(r.status,'HOLD','case '+(checks+1));
  assert(!(r.authorized||r.payable||r.hostedCredit));
  assert(!Object.hasOwn(r,'variance_minor'));
  checks++;
};
for(const all of [false,true]) {
  const base=await sample(all);
  const n=all?8:4,initial=checks;
  for(let i=0;i<n;i++) {
    const data=await sample(all,i);
    for(const field of ['sales','queries','ledger','csv'])data[field].reverse();
    data.claim.legs.reverse();
    const r=await compare(map,...packet(data),fixture(data.claim));
    assert.equal(r.status,'FIXTURE_ONLY');
    assert.equal(r.count,n);assert.equal(r.amount_minor,String(n*100));
    assert.equal(r.variance_minor,'0');
    assert.deepEqual(r.routeCounts,{Online:all?3:1,SowGo:all?3:1,Kids:1,Youth:1});
    assert(!(r.authorized||r.payable||r.hostedCredit));
  }
  const mutate=async fn=>{const d=structuredClone(base);fn(d);await blocked(packet(d),fixture(d.claim))};
  for(const change of [
    d=>d.review.start='+010000-01-01T00:00:00.000Z',
    d=>d.claim.claimedAt='+010000-01-01T00:00:00.000Z',
    d=>d.claim.claimedAt='2026-01-01T00:10:00.001Z',
    d=>d.claim.claimedAt='2025-12-31T23:59:59.999Z',
    d=>d.claim.claimedAt=d.review.end,d=>d.claim.legs.pop(),
    d=>d.claim.legs.push(d.claim.legs[0]),d=>d.claim.orderSha256='0'.repeat(64),
    d=>d.claim.mode='independent_test',d=>d.claim.merchant='1376550',d=>d.claim.extra='unknown',
    d=>d.claim.legs[0].posting=uuid(),d=>d.claim.legs[0].reference=uuid(),
    d=>d.claim.legs[0].transaction='fixture-changed',
    d=>d.ledger[0].posting=d.claim.legs[0].posting=d.target.order,
    d=>d.ledger[0].posting=d.claim.legs[0].posting=d.target.legs[1].reference,
    d=>d.ledger[0].posting=uuid(),
    d=>{const next=uuid();for(const x of [d.target,d.review,d.browser,...d.target.legs,...d.sales,...d.ledger])x.order=next},
    d=>{for(const group of [d.sales,d.queries,d.ledger])group[1].transaction='fixture-replaced';
      d.csv[1][3]='fixture-replaced'},
    d=>d.review.order=uuid(),d=>d.review.merchant='1376550',d=>d.review.complete=false,
    d=>d.review.end=d.review.start,d=>d.review.end='2099-01-01T00:00:00.000Z',
    d=>d.review.start='2026-01-01T00:11:00.000Z',d=>d.review.processorRows[d.csv[0][2]]++,
    d=>d.target.legs[0].reference=d.target.order,d=>d.target.legs[0].order=uuid(),
    d=>d.target.legs[1].reference=d.target.legs[0].reference,d=>d.target.legs[1].code=d.target.legs[0].code,
    d=>d.target.legs[0].mid=d.target.legs.at(-1).mid,d=>d.target.legs[0].destination='Youth',
    d=>d.target.legs[0].code='21134',d=>d.target.legs[0].code='7112',d=>d.target.legs[0].code='',
    d=>d.browser.tokenizationCount=2,d=>d.browser.checkoutCount=2,d=>d.browser.order=uuid(),
    d=>d.browser.testMode=false,d=>d.browser.consent=false,d=>d.browser.amount_minor='999',
    d=>d.browser.token='should-never-be-in-input',d=>d.sales[0].approved=false,
    d=>d.sales[1].method='token',d=>d.sales[1].initial='fixture-2',d=>d.sales[0].method='vault',
    d=>d.sales[1].order=uuid(),d=>d.queries[1].status='captured',d=>d.queries[0].status='pending',
    d=>d.ledger[1].posting=d.ledger[0].posting,d=>d.ledger[0].code='1214',
    d=>d.ledger[0].status='refunded',d=>d.ledger[0].order=uuid(),d=>d.csv.push(d.csv[0]),
    d=>d.csv.pop(),d=>d.csv[0][0]='1376550',d=>d.csv[0][1]='LIVE',d=>d.csv[0][2]='8548094',
    d=>d.csv[1][3]=d.csv[0][3],d=>d.csv[1][4]=d.csv[0][4],d=>d.csv[0][5]='void',
    d=>d.csv[0][6]='captured',d=>d.csv[0][7]='CAD',d=>d.csv[0][8]='1.001',
    d=>d.csv[0][9]=d.review.end,d=>d.csv[0][10]='',d=>{d.csv[0][8]='1.01';d.csv[1][8]='0.99'},
    d=>{d.ledger[0].amount_minor='101';d.ledger[1].amount_minor='99'},
    d=>{d.ledger[0].reference=d.ledger[1].reference;d.ledger[1].reference=d.sales[0].reference}
  ]) await mutate(change);
  for(const group of ['sales','queries','ledger']){
    for(const patch of [{reference:uuid()},{processor:'8548095'},{amount_minor:'101'},
      {currency:'CAD'},{transaction:'fixture-2'},{testMode:false},{merchant:'1376550'}])
      await mutate(d=>Object.assign(d[group][0],patch));
    await mutate(d=>d[group].pop());await mutate(d=>d[group].push(d[group][0]));
  }
  if(!all)await mutate(d=>{for(const group of [d.target.legs,d.sales,d.ledger])group[0].code='1212'});
  const [review,files]=packet(base);
  const options=fixture(base.claim);
  await blocked([review,files],{fixture:true});
  await blocked([review,files],{claim:base.claim});
  await blocked([{...review,mode:'independent_test'},files],{claim:{...base.claim,mode:'independent_test'}});
  for(const k of Object.keys(files))await blocked([review,{...files,[k]:Buffer.concat([files[k],Buffer.from(' ')])}],options);
  const edited=structuredClone(map);
  edited.routes.Kids=edited.routes.Youth;
  await blocked([review,files],options,edited);
  console.log('PASS',n,'funds,',n,'first-fund positions, unordered sources and',checks-initial,'holds. No authorization.');
}
console.log('PASS',checks,'total holds. No network, payment, token or delivery. Fixtures only.');
