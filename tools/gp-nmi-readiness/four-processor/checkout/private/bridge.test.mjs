// In-process boundary tests only. No use of an issuer, real operator, signed
// packet, real ticket, SDK, database, browser network or provider transport.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {test, after} from 'node:test';
import {createCheckoutBridge} from './bridge.mjs';

const original = globalThis.fetch;
let attempts = 0;
globalThis.fetch = () => { attempts++; throw Error('Network disabled'); };
after(() => {
  globalThis.fetch = original;
  assert.equal(attempts,0);
});
const origin='https://deploy-preview-237--championlifechurch.netlify.app';
const project='https://rypmibgtfdynbxcrdtvc.supabase.co';
const runner=project+'/functions/v1/gp-1370202-acceptance-checkout';
const issuer=project+'/functions/v1/gp-1370202-acceptance-issuer';
const path=origin+'/gp-split/checkout';
const query='{"action":"availability"}';
const enabled={available:true,merchant:'1370202',testMode:true,saveCard:false,currency:'USD'};
const host='a'.repeat(64),ticket='b'.repeat(64);
const hostCookie='__Host-gp-operator='+host;
const ticketCookie='__Host-gp-split='+ticket;
const testCookie=ticketCookie+'; Path=/; Max-Age=55; Secure; HttpOnly; SameSite=Strict';
const sha=s=>createHash('sha256').update(s).digest('hex');
const start=1700000000000;
const subject='00000000-0000-4000-8000-000000000001';
const checkout='00000000-0000-4000-8000-000000000002';
const exchangeId='00000000-0000-4000-8000-000000000003';

// Fetch assigns the final URL on an actual HTTP response.
function localReply(url,body,init) {
  return Object.defineProperty(new Response(body,init),'url',{value:url});
}
const response=(body=enabled,options={})=>localReply(runner,JSON.stringify(body),
  {headers:{'Content-Type':'application/json'},...options});
function request({url=path,method='POST',body=query,headers={},signal}={}) {
  return new Request(url,{method,signal,body:method==='GET'?undefined:body,headers:{
    origin,'sec-fetch-site':'same-origin','content-type':'application/json',
    cookie:hostCookie+'; irrelevant=discard; '+ticketCookie,...headers,
  }});
}
function fixture({unbound=false,patch={},reply,previewCommit}={}) {
  const row={
    sessionHash:sha(host),ticketHash:unbound?null:sha(ticket),active:true,supervised:true,
    ticketUntilMs:unbound?null:start+55000,
    origin,project,subject,checkout,exchangeId,role:'runner',release:'be663a89df9ca90b951632e3a6f7f01ea7dc61d7',
    merchant:'1370202',testMode:true,purpose:'gp-acceptance-once-v1',currency:'USD',code:'1211',
    amountMinor:'500',checkoutOpen:false,controlRevision:1,disabled:['8494014','8494076','8494077','8494089'],
    accessToken:'local-operator-fixture',observedMs:start-1000,
    fromMs:start,untilMs:start+60000,expiresMs:start+90000,...patch,
  };
  const trace={reads:[],writes:[],requests:[],clock:start+1000};
  const sessions={
    async read(hash) {
      trace.reads.push(hash);
      return hash===row.sessionHash ? structuredClone(row) : null;
    },
    async bindOnce(data) {
      trace.writes.push(data);
      if (!row.active || row.ticketHash !== null || ['sessionHash','subject','checkout','exchangeId','fromMs','untilMs']
          .some(key=>data[key]!==row[key])) return false;
      row.ticketHash=data.ticketHash;
      row.ticketUntilMs=data.ticketUntilMs;
      return true;
    },
  };
  const bridge=createCheckoutBridge({sessions,previewCommit,now:()=>trace.clock,transport:async(url,options)=>{
    trace.requests.push({url,options});
    return reply ? reply(row,trace) : response();
  }});
  const delivery=(cookie=testCookie,extra={})=>({
    sessionHash:row.sessionHash,subject:row.subject,checkout:row.checkout,exchangeId:row.exchangeId,issuedAtMs:start,
    response:localReply(issuer,null,{status:204,headers:{'set-cookie':cookie}}),...extra,
  });
  return {row,trace,sessions,bridge,delivery};
}
async function denied(result) {
  const r=await result;
  assert.equal(r.status,403);
  assert.match(r.headers.get('cache-control'),/no-store/);
  assert.equal(r.headers.has('set-cookie'),false);
  assert.equal(r.headers.has('access-control-allow-origin'),false);
  assert.deepEqual(await r.json(),{available:false,retry_automatically:false});
}

test('host consumes an issuer receipt once, only the bound operator can read availability',async()=>{
  const {trace,row,bridge,delivery}=fixture({unbound:true});
  await denied(bridge.handle(request()));
  assert.equal(trace.requests.length,0);
  const bound=await bridge.acceptIssuedTicket(delivery());
  assert.equal(bound.status,204);
  assert.equal(bound.headers.get('set-cookie'),testCookie.replace('Age=55','Age=54'));
  assert.equal(await bound.text(),'');
  assert.deepEqual(trace.writes,[{sessionHash:sha(host),ticketHash:sha(ticket),checkout,subject,exchangeId,
    fromMs:start,untilMs:start+60000,ticketUntilMs:start+55000}]);
  await denied(bridge.acceptIssuedTicket(delivery()));
  assert.equal(trace.writes.length,1);
  const r=await bridge.handle(request({headers:{'x-user-id':'ignored','x-forwarded-host':'ignored.invalid'}}));
  assert.equal(r.status,200);
  assert.deepEqual(await r.json(),{...enabled,reviewOnly:true});
  assert(!r.headers.has('set-cookie'));
  assert.match(r.headers.get('cache-control'),/no-store/);
  assert.equal(trace.requests.length,1);
  const [{url,options}]=trace.requests;
  assert.equal(url,runner);
  assert.equal(options.method,'POST');
  assert.equal(options.body,query);
  assert.equal(options.cache,'no-store');
  assert.equal(options.redirect,'error');
  assert.equal(options.credentials,'omit');
  assert.deepEqual(options.headers,{origin,'content-type':'application/json','accept-encoding':'identity',cookie:ticketCookie,
    authorization:'Bearer '+row.accessToken});
  assert(trace.reads.every(h=>h===sha(host)));
});
test('competing issuer receipts cannot both attach',async()=>{
  const {bridge,delivery}=fixture({unbound:true});
  const results=await Promise.all([bridge.acceptIssuedTicket(delivery()),bridge.acceptIssuedTicket(delivery())]);
  assert.deepEqual(results.map(r=>r.status).sort(),[204,403]);
  assert.equal(results.filter(r=>r.headers.has('set-cookie')).length,1);
});
test('lost storage acknowledgment never rebinds or returns a cookie',async()=>{
  const {sessions,bridge,delivery,trace}=fixture({unbound:true});
  const bind=sessions.bindOnce;
  sessions.bindOnce=async input=>{await bind(input);throw Error('lost');};
  await denied(bridge.acceptIssuedTicket(delivery()));
  await denied(bridge.acceptIssuedTicket(delivery()));
  assert.equal(trace.writes.length,1);
  assert.equal(trace.requests.length,0);
});

const boundary=[
  {url:path+'?mode=test'}, {url:path+'/'}, {url:origin+'/giving-test/online/'},
  {url:'https://other.invalid/gp-split/checkout'}, {method:'GET'}, {method:'OPTIONS'},
  {headers:{origin:'https://other.invalid'}}, {headers:{'sec-fetch-site':'same-site'}},
  {headers:{'content-type':'text/plain'}}, {headers:{'content-encoding':'gzip'}},
  {headers:{authorization:'bearer ignored'}}, {headers:{apikey:'ignored'}},
  {headers:{'x-http-method-override':'GET'}}, {headers:{'content-length':'2'}},
  {signal:AbortSignal.abort()}, {body:'{"action":"availability","action":"availability"}'},
  {body:query+' '}, {body:'x'.repeat(4097)}, {body:'{"action":"availability","role":"runner"}'},
  ...['issue','stop','reserve','submit','status','tokenize'].map(action=>({body:JSON.stringify({action})})),
  ...[hostCookie,ticketCookie,'',hostCookie+'; '+ticketCookie+'; '+ticketCookie,
    hostCookie+'; '+hostCookie+'; '+ticketCookie,hostCookie+', '+ticketCookie,
    hostCookie+'; '+ticketCookie.slice(0,-1),hostCookie+'; '+ticketCookie+'; __Host-gp-split =x']
    .map(cookie=>({headers:{cookie}})),
];
for(const [i,data] of boundary.entries()) test('reject invalid browser request '+(i+1),async()=>{
  const {trace,bridge}=fixture();
  await denied(bridge.handle(request(data)));
  assert.deepEqual([trace.reads.length,trace.writes.length,trace.requests.length],[0,0,0]);
});

const invalidSessions=[
  {active:false},{supervised:false},{role:'issuer'},{role:'stop'},{project:'https://other.invalid'},
  {merchant:'1376550'},{testMode:false},{origin:'https://other.invalid'},{release:'a'.repeat(40)},
  {code:'21131'},{currency:'CAD'},{amountMinor:'501'},{purpose:'gp-acceptance-v1'},
  {checkoutOpen:true},{controlRevision:2},{disabled:['8494014']},{subject:checkout},
  {ticketHash:sha(host)},{ticketHash:sha('another')},{sessionHash:sha('other')},
  {fromMs:start+2000},{untilMs:start+60001},{untilMs:start+31000},{observedMs:start-30000},
  {observedMs:start+1},{expiresMs:start+31000},{ticketUntilMs:start+31000},{accessToken:''},
];
for(const [i,patch] of invalidSessions.entries()) test('refuse wrong session or scope '+(i+1),async()=>{
  const {trace,bridge}=fixture({patch});
  await denied(bridge.handle(request()));
  assert.equal(trace.requests.length,0);
});

const badReceipts=[
  testCookie.replace('; HttpOnly',''),testCookie.replace('; Secure',''),testCookie.replace('Strict','Lax'),
  testCookie.replace('Path=/','Path=/app'),testCookie.replace('55','61'),testCookie.replace('55','31'),
  testCookie+'; Domain=example.invalid',testCookie.replace(ticket,host),testCookie+', '+testCookie,
];
for(const [i,cookie] of badReceipts.entries()) test('reject malformed receipt '+(i+1),async()=>{
  const {trace,bridge,delivery}=fixture({unbound:true});
  await denied(bridge.acceptIssuedTicket(delivery(cookie)));
  assert.equal(trace.writes.length,0);
});
test('refuse wrong issuing service, mismatched case or time before binding',async()=>{
  const {trace,bridge,delivery}=fixture({unbound:true});
  for(const extra of [
    {response:localReply(runner,null,{status:204,headers:{'set-cookie':testCookie}})},
    {response:localReply(issuer,null,{status:200,headers:{'set-cookie':testCookie}})},
    {subject:checkout},{checkout:subject},{exchangeId:subject},{issuedAtMs:start-1},{issuedAtMs:start+2000},
  ]) await denied(bridge.acceptIssuedTicket(delivery(undefined,extra)));
  assert.equal(trace.writes.length,0);
});

const badResponses=[
  ()=>response({available:false,existing:{order:checkout}}),()=>response({...enabled,merchant:'1376550'}),
  ()=>response({...enabled,testMode:false}),()=>response({...enabled,saveCard:true}),
  ()=>response({...enabled,currency:'CAD'}),()=>response({...enabled,excess:'hidden'}),
  ()=>response(enabled,{status:403}),()=>response(enabled,{status:302}),
  ()=>response(enabled,{headers:{'set-cookie':'ignored','content-type':'application/json'}}),
  ()=>localReply(issuer,JSON.stringify(enabled),{headers:{'content-type':'application/json'}}),
  ()=>localReply(runner,'{bad'),()=>localReply(runner,'x'.repeat(513),{headers:{'content-type':'application/json'}}),
  ()=>{throw Error('lost response');},row=>{row.active=false;return response();},
  row=>{row.subject='00000000-0000-4000-8000-000000000003';return response();},
  (_,trace)=>{trace.clock+=30000;return response();},
];
for(const [i,reply] of badResponses.entries()) test('discard ambiguous or stale runner result '+(i+1),async()=>{
  const {trace,bridge}=fixture({reply});
  await denied(bridge.handle(request()));
  assert.equal(trace.requests.length,1);
  assert.equal(trace.writes.length,0);
});

test('a host enforces one ticket hash globally across competing operator sessions',async()=>{
  const used=new Set();
  const a=fixture({unbound:true}),b=fixture({unbound:true,patch:{
    sessionHash:sha('c'.repeat(64)),subject:'00000000-0000-4000-8000-000000000004',
    exchangeId:'00000000-0000-4000-8000-000000000005',checkout:'00000000-0000-4000-8000-000000000006',
  }});
  for (const f of [a,b]) {
    const bind=f.sessions.bindOnce;
    f.sessions.bindOnce=async input=>{
      if (used.has(input.ticketHash)) return false;
      used.add(input.ticketHash);
      return bind(input);
    };
  }
  const results=await Promise.all([a,b].map(f=>f.bridge.acceptIssuedTicket(f.delivery())));
  assert.deepEqual(results.map(r=>r.status).sort(),[204,403]);
  assert.equal(used.size,1);
});
test('an explicitly UTF-8 decoded compressed availability reply is accepted',async()=>{
  const {bridge}=fixture({reply:()=>response(enabled,{headers:{
    'content-type':'application/json; charset=utf-8','content-encoding':'gzip','content-length':'80',
  }})});
  assert.equal((await bridge.handle(request())).status,200);
});

test('no inferred Fetch Metadata in the bridge',async()=>{
  const {bridge,trace}=fixture();
  const r=request();
  r.headers.delete('sec-fetch-site');
  await denied(bridge.handle(r));
  assert.equal(trace.requests.length,0);
});

// Offline boundary checks. No runner, gateway, provider fields or payment methods.
const previewCommit='c'.repeat(40);
const fixed={action:'reserve',lines:[{code:'1211',amount_minor:'500'}],currency:'USD',consent:'checkout-once-v1'};
function onlineFixture(reply) {
  const f=fixture({previewCommit,reply});
  const {row,sessions,trace}=f;
  row.online={previewCommit,subject,checkout,exchangeId,ticketHash:row.ticketHash,untilMs:row.ticketUntilMs,
    processor:'8494014',supervised:true,dispatch:true,singleUse:true,stopReady:true};
  trace.claims=[];
  sessions.bindOrder=()=>assert.fail('unexpected order binding');
  sessions.claimOnce=claim=>{trace.claims.push(claim);return false;};
  return f;
}
const getOnline=()=>new Request(origin+'/giving-test/online/',{headers:{cookie:hostCookie+'; '+ticketCookie}});
for(const [field,wrong] of Object.entries({previewCommit:'e'.repeat(40),processor:'8494089',
  untilMs:start+58000,subject:checkout,checkout:subject,exchangeId:subject,ticketHash:sha(host),
  supervised:false,dispatch:false,singleUse:false,stopReady:false,override:true})){
  test('hold private Online with incorrect '+field,async()=>{
    const {bridge,row,trace}=onlineFixture();
    row.online[field]=wrong;
    assert.equal(await bridge.supervisedView(getOnline()),false);
    await denied(bridge.handle(request()));
    assert.equal(trace.requests.length,0);
  });
}
test('no admission without an atomic host claim store',async()=>{
  const {sessions,bridge,trace}=onlineFixture();
  delete sessions.claimOnce;
  assert.equal(await bridge.supervisedView(getOnline()),false);
  await denied(bridge.handle(request()));
  assert.equal(trace.requests.length,0);
});
test('a prior availability-only session cannot reserve the one-time case',async()=>{
  const {bridge,trace}=fixture();
  await denied(bridge.handle(request({body:JSON.stringify(fixed)})));
  assert.equal(trace.requests.length,0);
});
test('changes to amount, designation, consent, currency or operation never reach a claim',async()=>{
  const {bridge,trace}=onlineFixture();
  for(const changed of [{currency:'CAD'},{lines:[{code:'21131',amount_minor:'500'}]},
    {lines:[{code:'1211',amount_minor:'501'}]},{lines:[...fixed.lines,...fixed.lines]},
    {consent:true},{consent:false},{action:'issue'},{merchant:'1376550'},{payment_method:'saved'}]){
    await denied(bridge.handle(request({body:JSON.stringify({...fixed,...changed})})));
  }
  assert.equal(trace.claims.length+trace.requests.length,0);
});
test('refusal, missing claim acknowledgment and revocation all stop before transport',async()=>{
  for(const how of ['refuse','lost','revoked','stale']){
    const {bridge,trace,sessions,row}=onlineFixture();
    if(how==='lost') sessions.claimOnce=()=>{throw Error('offline lost acknowledgment');};
    if(how==='revoked') sessions.claimOnce=()=>{row.active=false;return true;};
    if(how==='stale') sessions.claimOnce=()=>{trace.clock+=30000;return true;};
    await denied(bridge.handle(request({body:JSON.stringify(fixed)})));
    assert.equal(trace.requests.length,0);
  }
});
test('supervised availability checks authorization again before releasing the UI',async()=>{
  const {bridge,trace}=onlineFixture(row=>{delete row.online;return response();});
  await denied(bridge.handle(request()));
  assert.equal(trace.requests.length,1);
});
test('a status read can finish inside the final 30 seconds, never past expiry',async()=>{
  const order='00000000-0000-4000-8000-000000000009';
  const body=JSON.stringify({action:'status',order});
  const snapshot={order,status:'review',lines:[{code:'1211',amount_minor:'500',currency:'USD',status:'review'}]};
  const {bridge,trace}=onlineFixture(()=>response(snapshot));
  trace.clock=start+45000;
  assert.deepEqual(await (await bridge.handle(request({body}))).json(),snapshot);
  await denied(bridge.handle(request({body:JSON.stringify(fixed)})));
  trace.clock=start+55000;
  await denied(bridge.handle(request({body})));
  assert.equal(trace.requests.length,1);
  assert.equal(trace.claims.length,0);
});
