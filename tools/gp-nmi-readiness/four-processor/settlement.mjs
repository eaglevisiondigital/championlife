// TEST 1370202 only. No credentials or network. Compare a complete, redacted
// single-checkout interval. This tool can never approve a checkout or switch.
import {createHash} from 'node:crypto';
import {constants,openSync,closeSync,fstatSync,readFileSync,realpathSync} from 'node:fs';
import {join,sep} from 'node:path';
import {pathToFileURL} from 'node:url';
import {merchant,plan,reconcile} from './plan.mjs';

const names=['order.json','browser.json','sales.json','query.json','ledger.json','partner.csv'];
const roles=['Online','SowGo','Kids','Youth'];
const protectedIds=new Set(['142b386e-c88e-4e16-b0b5-cc6da822824a','960c7207-aea4-4036-990f-de78fcd47573']);
const uuid=x=>typeof x==='string' && /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(x) &&
  !protectedIds.has(x) && !/^0+$/.test(x.replaceAll('-',''));
const providerId=x=>typeof x==='string' && /^[A-Za-z0-9][A-Za-z0-9_-]{0,99}$/.test(x) &&
  !/^\d{13,19}$/.test(x.replaceAll('-','')) && !protectedIds.has(x.toLowerCase());
const sha=x=>createHash('sha256').update(x).digest('hex');
const simulated=x=>/^(?:fixture|synthetic|mock|sample)(?:[-_]|$)/i.test(x);
const fields=(x,keys)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===keys.length&&
  keys.every(k=>Object.hasOwn(x,k));
const iso=x=>typeof x==='string' && /^[0-9]{4}-/.test(x) &&
  Number.isFinite(Date.parse(x)) && new Date(x).toISOString()===x;
const unique=rows=>new Set(rows).size===rows.length;
class Hold extends Error {}
function need(ok,where){if(!ok)throw new Hold(where)}
function bytes(x){
  need(x instanceof Uint8Array && x.length>0 && x.length<=262144,'evidence size');
  return new TextDecoder('utf-8',{fatal:true}).decode(x);
}
function record(raw){
  const text=bytes(raw).trim(), v=JSON.parse(text);
  // Reject repeated keys and ambiguous representations in the redacted packet.
  need(text===JSON.stringify(v)||text===JSON.stringify(v,null,2),'noncanonical JSON');
  return v;
}
function local(file){
  const fd=openSync(file,constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_NONBLOCK);
  try{
    const info=fstatSync(fd);
    need(info.isFile() && info.size>0 && info.size<=262144,'file type or size');
    return readFileSync(fd);
  }finally{closeSync(fd)}
}
export const columns='merchant_id,test_mode,processor_id,transaction_id,order_id,action_type,status,currency,amount,posted_at,batch_id';

// The partner report does not know the platform order or fund code. Join by
// the gateway order ID and transaction ID. Never infer order from row position.
function parsePartner(raw,review,claimedAt) {
  const rows=bytes(raw).replace(/\r\n/g,'\n').replace(/\n$/,'').split('\n');
  need(rows.shift()===columns && rows.length>=4 && rows.length<=8,'partner header or row count');
  const counts=new Map();
  const records=rows.map(line=>{
    need(/^[a-zA-Z0-9_.,:-]+$/.test(line) && line.split(',').length===11,'normalized CSV');
    const [id,mode,processor,transaction,reference,action,status,currency,amount,at,batch]=line.split(',');
    need(id===merchant && mode==='TEST' && action==='sale' && status==='settled' &&
      currency==='USD' && /^(?:[1-9][0-9]{0,3})\.[0-9]{2}$/.test(amount) &&
      providerId(batch) && providerId(transaction) && uuid(reference) &&
      iso(at) && Date.parse(at)>=Date.parse(claimedAt) && Date.parse(at)<Date.parse(review.end),'partner transaction');
    counts.set(processor,(counts.get(processor)||0)+1);
    return {reference,transaction,processor,currency,amount_minor:amount.replace('.',''),batch};
  });
  need(counts.size===4 && fields(review.processorRows,[...counts.keys()]) &&
    [...counts].every(([key,value])=>review.processorRows[key]===value),'independent processor counts');
  return records;
}

const scope=['merchant','testMode','order'];
const shared=['reference','transaction','processor','currency','amount_minor'];
const scoped=(v,order)=>v.merchant===merchant && v.testMode===true && v.order===order;
const same=(a,b,keys)=>keys.every(k=>a[k]===b[k]);
const result=(status,extra={})=>({status,merchant,authorized:false,payable:false,hostedCredit:false,...extra});

// Production of the evidence is independent. Only hashes, counts and redacted
// records enter here. The caller must retain and review the original sources.
export async function compare(map,review,files,{fixture=false,claim}={}) {
  try {
    need(fields(review,['mode','merchant','testMode','order','complete','start','end','processorRows','digests']) &&
      review.mode===(fixture?'synthetic_fixture':'independent_test') && scoped(review,review.order) && uuid(review.order) &&
      review.complete===true && iso(review.start) && iso(review.end) &&
      Date.parse(review.start)<Date.parse(review.end) && Date.parse(review.end)<=Date.now(),'closed review interval');
    // Read this export separately from the six evidence files. Match the
    // order frozen before tokenization and the original database joins.
    need(fields(claim,['merchant','mode','order','claimedAt','orderSha256','legs']) &&
      claim.merchant===merchant && claim.mode===review.mode && claim.order===review.order &&
      iso(claim.claimedAt) && Date.parse(review.start)<=Date.parse(claim.claimedAt) &&
      Date.parse(claim.claimedAt)<Date.parse(review.end),'checkout claim or time');
    need(fields(review.digests,names) && fields(files,names) &&
      names.every(k=>files[k] instanceof Uint8Array && sha(files[k])===review.digests[k]),'file fingerprints');
    const [order,browser,sales,queries,ledger]=names.slice(0,5).map(k=>record(files[k]));
    const records=parsePartner(files['partner.csv'],review,claim.claimedAt);
    need(claim.orderSha256===sha(JSON.stringify(order)),'order differs from pre-tokenization claim');
    need(fields(order,['merchant','mode','order','legs']) && order.merchant===merchant &&
      order.mode==='test_only' && order.order===review.order && Array.isArray(order.legs) &&
      order.legs.length===records.length,'frozen order');
    const {legs}=order;
    // Recompute the approved processor and MID from each code. The planner's
    // new random IDs are deliberately ignored. The frozen references govern.
    const expected=await plan(map,order.order,legs.map(({code,amount_minor})=>({code,amount_minor})));
    need(legs.every((l,i)=>fields(l,Object.keys(expected.legs[i])) && uuid(l.reference) &&
      same(l,expected.legs[i],['order','code','amount_minor','currency','destination','processor','mid'])) &&
      unique([order.order,...legs.map(l=>l.reference)]),'leg identity or route');
    need(fields(browser,[...scope,'checkoutCount','tokenizationCount','consent','amount_minor','currency']) &&
      scoped(browser,order.order) && browser.checkoutCount===1 && browser.tokenizationCount===1 &&
      browser.consent===true && browser.currency==='USD' &&
      browser.amount_minor===String(legs.reduce((sum,l)=>sum+Number(l.amount_minor),0)),'checkout or tokenization');
    const keyed=(items,columns,label)=>{
      need(Array.isArray(items) && items.length===legs.length &&
        items.every(v=>fields(v,columns)) && unique(items.map(v=>v.reference)) &&
        unique(items.map(v=>v.transaction)) && items.every(v=>providerId(v.transaction) &&
          simulated(v.transaction)===fixture &&
          ![order.order,...legs.map(l=>l.reference)].includes(v.transaction.toLowerCase())),label);
      return new Map(items.map(v=>[v.reference,v]));
    };
    const log=keyed(sales,[...scope,...shared,'code','method','initial','approved'],'dispatch claims');
    const lookup=keyed(queries,['merchant','testMode',...shared,'status'],'Query coverage');
    const book=keyed(ledger,[...scope,...shared,'code','posting','status'],'ledger coverage');
    const statement=keyed(records,[...shared,'batch'],'partner coverage');
    need(ledger.every(x=>uuid(x.posting))&&unique(ledger.map(x=>x.posting)),'duplicate posting');
    const saved=keyed(claim.legs,['reference','transaction','posting'],'claim coverage');
    need(unique([order.order,...legs.map(x=>x.reference),...ledger.map(x=>x.posting)]) &&
      ledger.every(x=>!ledger.some(y=>y.transaction.toLowerCase()===x.posting)),'overlapping record IDs');
    const first=log.get(legs[0].reference)?.transaction;
    const matched=[];
    for(const [i,leg] of legs.entries()) {
      const s=log.get(leg.reference),q=lookup.get(leg.reference),p=book.get(leg.reference),a=statement.get(leg.reference);
      need(s&&q&&p&&a,'unmatched reference');
      need(scoped(s,leg.order)&&s.approved===true&&same(s,leg,['reference','processor','code','currency','amount_minor'])&&
        (i===0?s.method==='token'&&s.initial===null:s.method==='vault'&&s.initial===first),'token or Vault chain');
      need(q.merchant===merchant&&q.testMode===true&&q.status==='settled'&&same(q,s,shared),'settled Query');
      need(scoped(p,leg.order)&&p.code===leg.code&&p.status==='posted'&&same(p,s,shared),'fund posting');
      const prior=saved.get(leg.reference);
      need(prior && same(prior,p,['reference','transaction','posting']),'original transaction and posting');
      need(same(a,s,shared),'independent transaction');
      // MID is established by the approved route map. It is not a field in
      // the partner action file and cannot independently prove bank funding.
      matched.push({...q,order:leg.order,code:leg.code,mid:leg.mid});
    }
    const count=reconcile(order,matched);
    return result(fixture?'FIXTURE_ONLY':'CONSISTENT_OFFLINE_ONLY',{count,currency:'USD',amount_minor:browser.amount_minor,
      variance_minor:'0',funds:legs.map(l=>({code:l.code,route:l.destination,amount_minor:l.amount_minor})),
      routeCounts:Object.fromEntries(roles.map(role=>[role,legs.filter(l=>l.destination===role).length]))});
  } catch(e){return result('HOLD',{check:e instanceof Hold?e.message:'unreadable evidence or unapproved plan'})}
}

if(process.argv[1] && pathToFileURL(process.argv[1]).href===import.meta.url){
  let r=result('HOLD',{check:'missing or invalid evidence'});
  try{
    const [mapPath,folder,claimPath]=process.argv.slice(2);
    need(process.argv.length===5,'separate database claim required');
    need(!realpathSync(claimPath).startsWith(realpathSync(folder)+sep),'claim inside evidence directory');
    const claim=record(local(claimPath));
    r=await compare(JSON.parse(bytes(local(mapPath))),record(local(join(folder,'review.json'))),
      Object.fromEntries(names.map(name=>[name,local(join(folder,name))])),{claim});
  }catch{}
  console.log(JSON.stringify(r));
  process.exitCode=r.status==='HOLD'?2:0;
}
