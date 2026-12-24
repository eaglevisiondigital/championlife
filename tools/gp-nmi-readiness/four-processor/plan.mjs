// Pure routing shared by the read-only display and the separate server checkout.
// The server supplies the private inventory. No destination comes from the client.
export const project='https://rypmibgtfdynbxcrdtvc.supabase.co';
export const origin='https://deploy-preview-237--championlifechurch.netlify.app';
export const merchant='1370202';
const approved='8adda984594c7d2e40f72a69f4972d58e180681c3806235f504cad6dd91f395b';
const assignments=new Map([
  ['1211','Online'],['1212','Online'],['1217','Online'],['21132','SowGo'],
  ['21131','SowGo'],['4144','SowGo'],['1214','Kids'],['1215','Youth']
]);
const requireMatch=x=>{if(!x)throw Error('Four-processor test plan held')};
const id=x=>typeof x==='string' && /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/.test(x);
export async function verifyMap(config) {
  const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(config)));
  requireMatch(Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,'0')).join('')===approved);
  requireMatch(config.merchant===merchant && config.mode==='test_only');
  for(const f of ['processor','mid'])
    requireMatch(new Set(Object.values(config.routes).map(r=>r[f])).size===4);
}
// The proof must exercise all four destinations. Several funds can share a
// processor, but never a leg. Derive routing from code, never a caller's MID.
export async function plan(config,order,lines) {
  const result=await checkoutPlan(config,order,lines,'USD');
  requireMatch(new Set(result.legs.map(l=>l.processor)).size===4);
  return result;
}

// A real gift may use any subset, including multiple funds on one processor.
export async function checkoutPlan(config,order,input,currency) {
  const lines=structuredClone(input);
  requireMatch(currency==='USD' || currency==='CAD');
  const map=structuredClone(config);
  await verifyMap(map);
  requireMatch(id(order) && Array.isArray(lines) && lines.length>=1 && lines.length<=8);
  const seen=new Set();
  const legs=lines.map(line=>{
    requireMatch(line && Object.keys(line).sort().join(',')==='amount_minor,code');
    const {code,amount_minor}=line;
    requireMatch(assignments.has(code) && !seen.has(code) && typeof amount_minor==='string' &&
      /^[1-9]\d{0,5}$/.test(amount_minor) && Number(amount_minor)>=100);
    seen.add(code);
    const destination=assignments.get(code);
    return Object.freeze({order,reference:crypto.randomUUID(),code,amount_minor,currency,
      destination,...map.routes[destination]});
  });
  return Object.freeze({merchant,order,mode:'test_only',legs:Object.freeze(legs)});
}
export const exampleLines=all=>(all?[...assignments.keys()]:['1211','21132','1214','1215'])
  .map(code=>({code,amount_minor:'100'}));

// Compare one independently read settlement per reference and exact processor.
// Called only by the private rehearsal. No totals-only or mixed mode approval.
export function reconcile(order,records) {
  requireMatch(order.merchant===merchant && order.mode==='test_only' &&
    Array.isArray(records) && records.length===order.legs.length);
  const unique=new Set();
  for(const leg of order.legs){
    const r=records.find(x=>x.reference===leg.reference);
    requireMatch(r && r.merchant===merchant && r.testMode===true &&
      r.status==='settled' && r.order===order.order && r.code===leg.code &&
      r.processor===leg.processor && r.mid===leg.mid && r.currency===leg.currency &&
      r.amount_minor===leg.amount_minor && typeof r.transaction==='string' &&
      /^[a-zA-Z0-9_-]{1,100}$/.test(r.transaction) && !unique.has(r.transaction));
    unique.add(r.transaction);
  }
  return unique.size;
}
