// Redacted, synthetic input only. The map is an operator file. No secret input.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {exampleLines,plan,merchant} from './plan.mjs';
import {columns,compare} from './settlement.mjs';
const map=JSON.parse(readFileSync(process.argv[2],'utf8'));
const fixture={fixture:true};
const hash=data=>createHash('sha256').update(data).digest('hex');
const uuid=()=>crypto.randomUUID();
async function sample(all,rotate=0){
  const lines=exampleLines(all);
  lines.push(...lines.splice(0,rotate));
  // Deliberately equal line amounts on two routes, each with several funds.
  const target=await plan(map,uuid(),lines);
  const common={merchant,testMode:true,order:target.order};
  const browser={...common,checkoutCount:1,tokenizationCount:1,consent:true,
    amount_minor:String(lines.length*100),currency:'USD'};
  const sales=[],queries=[],ledger=[],csv=[];
  const processorRows={};
  for(const [i,l] of target.legs.entries()){
    const {reference,processor,currency,amount_minor,code}=l;
    const row={merchant,testMode:true,reference,processor,currency,amount_minor,transaction:'fixture-'+i};
    sales.push({...row,order:target.order,code,approved:true,method:i?'vault':'token',initial:i?'fixture-0':null});
    queries.push({...row,status:'settled'});
    ledger.push({...row,order:target.order,code,posting:uuid(),status:'posted'});
    processorRows[processor]=(processorRows[processor]||0)+1;
    csv.push([merchant,'TEST',processor,row.transaction,reference,'sale','settled',currency,'1.00',
      '2026-01-01T00:10:00.000Z','batch-'+l.destination]);
  }
  const review={...common,mode:'synthetic_fixture',start:'2026-01-01T00:00:00.000Z',
    end:'2026-01-02T00:00:00.000Z',complete:true,processorRows};
  return structuredClone({target,browser,sales,queries,ledger,csv,review});
}
function packet({target,browser,sales,queries,ledger,csv,review}) {
  const files={};
  for(const [name,x] of Object.entries({order:target,browser,sales,query:queries,ledger}))
    files[name+'.json']=Buffer.from(JSON.stringify(x));
  files['partner.csv']=Buffer.from([columns,...csv.map(r=>r.join(','))].join('\r\n')+'\r\n');
  const digests=Object.fromEntries(Object.entries(files).map(([key,data])=>[key,hash(data)]));
  return [{...review,digests},files];
}
let checks=0;
const blocked=async(input,testMap=map,options=fixture)=>{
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
    const r=await compare(map,...packet(data),fixture);
    assert.equal(r.status,'FIXTURE_ONLY');
    assert.equal(r.count,n);assert.equal(r.amount_minor,String(n*100));
    assert.equal(r.variance_minor,'0');
    assert.deepEqual(r.routeCounts,{Online:all?3:1,SowGo:all?3:1,Kids:1,Youth:1});
    assert(!(r.authorized||r.payable||r.hostedCredit));
  }
  const mutate=async fn=>{const d=structuredClone(base);fn(d);await blocked(packet(d))};
  for(const change of [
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
  const [review,files]=packet(base);
  await blocked([review,files],map,{});
  await blocked([{...review,mode:'independent_test'},files],map,{});
  for(const k of Object.keys(files))await blocked([review,{...files,[k]:Buffer.concat([files[k],Buffer.from(' ')])}]);
  const edited=structuredClone(map);
  edited.routes.Kids=edited.routes.Youth;
  await blocked([review,files],edited);
  console.log('PASS',n,'funds,',n,'first-fund positions, unordered sources and',checks-initial,'holds. No authorization.');
}
console.log('PASS',checks,'total holds. No network, payment, token or delivery. Fixtures only.');
