// Fixture input for both tests. Never use this to derive a partner record,
// transaction ID or browser count for a supervised checkout.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {merchant} from './plan.mjs';
import {columns,compare} from './settlement.mjs';
const hash=data=>createHash('sha256').update(data).digest('hex');

export function samplePacket(target,claim,at='2026-01-01T00:10:00.000Z',end='2026-01-02T00:00:00.000Z'){
  const common={merchant,testMode:true,order:target.order};
  const amount_minor=String(target.legs.reduce((n,l)=>n+Number(l.amount_minor),0));
  const browser={...common,checkoutCount:1,tokenizationCount:1,consent:true,amount_minor,currency:'USD'};
  const sales=[],queries=[],ledger=[],csv=[];
  const processorRows={};
  const claimed=new Map(claim.legs.map(x=>[x.reference,x]));
  for(const [i,l] of target.legs.entries()){
    const {reference,processor,currency,amount_minor,code}=l;
    const {posting,transaction}=claimed.get(reference);
    const row={merchant,testMode:true,reference,processor,currency,amount_minor,transaction};
    sales.push({...row,order:target.order,code,approved:true,method:i?'vault':'token',
      initial:i?sales[0].transaction:null});
    queries.push({...row,status:'settled'});
    ledger.push({...row,order:target.order,code,posting,status:'posted'});
    processorRows[processor]=(processorRows[processor]||0)+1;
    csv.push([merchant,'TEST',processor,transaction,reference,'sale','settled',currency,
      (Number(amount_minor)/100).toFixed(2),at,'batch-'+l.destination]);
  }
  const review={...common,mode:'synthetic_fixture',start:claim.claimedAt,end,complete:true,processorRows};
  return structuredClone({target,browser,sales,queries,ledger,csv,review,claim});
}

export function packet({target,browser,sales,queries,ledger,csv,review}) {
  const files={};
  for(const [name,x] of Object.entries({order:target,browser,sales,query:queries,ledger}))
    files[name+'.json']=Buffer.from(JSON.stringify(x));
  files['partner.csv']=Buffer.from([columns,...csv.map(r=>r.join(','))].join('\r\n')+'\r\n');
  const digests=Object.fromEntries(Object.entries(files).map(([key,data])=>[key,hash(data)]));
  return [{...review,digests},files];
}

async function observed(target,claim){
  // Include the claim timestamp, even if this process ran in one millisecond.
  const at=new Date().toISOString();
  await new Promise(resolve=>setTimeout(resolve,10));
  return samplePacket(target,claim,at,new Date().toISOString());
}

// These checks must fail on the specific conflict before the private route
// map is needed. CI receives no routing inventory and cannot validate a sale.
export async function checkTampering(target,claim){
  const base=await observed(target,claim);
  const deny=async (change,reason)=>{
    const data=structuredClone(base);
    change(data);
    const result=await compare(null,...packet(data),{fixture:true,claim});
    assert.equal(result.status,'HOLD');
    assert.equal(result.check,reason);
  };
  await deny(d=>{d.review.start='+010000-01-01T00:00:00.000Z'},'closed review interval');
  await deny(d=>{
    const id=crypto.randomUUID();
    for(const x of [d.review,d.target,...d.target.legs,d.browser,...d.sales,...d.ledger])x.order=id;
  },'checkout claim or time');
  await deny(d=>{
    for(const group of [d.target.legs,d.sales,d.ledger])group[0].code='1212';
  },'order differs from pre-tokenization claim');
  console.log('PASS independent PostgreSQL read rejected changed order, relabeled fund and invalid interval.');
}

export async function checkPacket(map,target,claim){
  const sample=await observed(target,claim);
  const options={fixture:true,claim};
  const result=await compare(map,...packet(sample),options);
  assert.equal(result.status,'FIXTURE_ONLY',result.check);
  assert.equal(result.count,target.legs.length);
  assert.equal(result.variance_minor,'0');
  assert(!(result.authorized||result.payable||result.hostedCredit));
  sample.ledger[0].posting=crypto.randomUUID();
  const changed=await compare(map,...packet(sample),options);
  assert.equal(changed.status,'HOLD');
  assert.equal(changed.check,'original transaction and posting');
  console.log('PASS PostgreSQL claims against the private route map. Synthetic only. Replaced posting refused.');
}
