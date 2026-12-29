// Draft, server only. No listener, default fetch, ambient credentials or public build import.
// Availability is the default. A separate host-only grant can admit the exact
// one-time Online case. The runner independently authenticates every operation.
import { createHash } from 'node:crypto';
import { isDeepStrictEqual as same } from 'node:util';
import { merchant, origin, project } from '../../plan.mjs';

const release = 'be663a89df9ca90b951632e3a6f7f01ea7dc61d7';
const destination = project + '/functions/v1/gp-1370202-acceptance-checkout';
const hostCookie = '__Host-gp-operator';
const ticketCookie = '__Host-gp-split';
const line = Object.freeze({code:'1211',amount_minor:'500'});
const reserve = {action:'reserve',lines:[line],currency:'USD',consent:'checkout-once-v1'};
const expected = Object.freeze({available:true, merchant:'1370202', testMode:true, saveCard:false, currency:'USD'});
const headers = {
  'Cache-Control':'private, no-store', 'X-Content-Type-Options':'nosniff',
  'Referrer-Policy':'no-referrer', 'Cross-Origin-Resource-Policy':'same-origin',
  'Content-Security-Policy':"default-src 'none'; frame-ancestors 'none'; form-action 'none'",
};
const deny = () => Response.json({available:false,retry_automatically:false},{status:403,headers});
const sha = value => createHash('sha256').update(value).digest('hex');
const opaque = value => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value);
const uuid = value => typeof value === 'string' &&
  /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(value);
const check = ok => { if (!ok) throw Error('Supervised checkout held'); };

function readCookies(header) {
  check(header && header.length <= 8192 && !header.includes(','));
  const values = new Map();
  for (const part of header.split(';')) {
    const entry = part.trim();
    const split = entry.indexOf('=');
    check(split > 0);
    const name = entry.slice(0, split);
    check(name.trim() === name);
    if (name !== hostCookie && name !== ticketCookie) continue;
    const value = entry.slice(split+1);
    check(opaque(value) && !values.has(name));
    values.set(name,value);
  }
  const host = values.get(hostCookie), ticket = values.get(ticketCookie);
  check(host && ticket && host !== ticket);
  return {sessionHash:sha(host),ticket};
}

async function readSmall(message, limit) {
  // Fetch exposes decoded bytes. A compressed wire length is not a decoded length.
  const encoding = message.headers.get('content-encoding');
  const length = !encoding || encoding === 'identity' ? message.headers.get('content-length') : null;
  check(length === null || (/^[1-9][0-9]*$/.test(length) && Number(length) <= limit));
  const reader = message.body.getReader();
  let size = 0;
  const chunks = [];
  try {
    while (true) {
      const {value,done} = await reader.read();
      if (done) break;
      size += value.byteLength;
      check(size <= limit);
      chunks.push(value);
    }
    check(length === null || Number(length) === size);
    return new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(Buffer.concat(chunks));
  } finally {
    await reader.cancel();
  }
}

// The private host owns authentication. A trusted, revocation-aware session store
// supplies a verified Supabase subject and that same user's short-lived runner bearer.
// No browser field can mint a session, supply an operator identity or select a role.
function active(record, sessionHash, now, previewCommit, margin) {
  check(opaque(sessionHash) && record?.sessionHash === sessionHash && record.active === true &&
    record.supervised === true && record.role === 'runner' && uuid(record.subject) &&
    uuid(record.checkout) && uuid(record.exchangeId) &&
    new Set([record.subject,record.checkout,record.exchangeId]).size === 3 && record.release === release &&
    record.origin === origin && record.project === project && record.merchant === merchant &&
    record.testMode === true && record.purpose === 'gp-acceptance-once-v1' &&
    record.currency === 'USD' && record.code === '1211' && record.amountMinor === '500' &&
    record.checkoutOpen === false && record.controlRevision === 1 &&
    same(record.disabled,['8494014','8494076','8494077','8494089']));
  const {fromMs,untilMs,observedMs,expiresMs} = record;
  check([now,fromMs,untilMs,observedMs,expiresMs].every(Number.isSafeInteger) &&
    observedMs <= fromMs && fromMs <= now && untilMs - fromMs <= 60000 &&
    Math.min(untilMs, observedMs + 60000, expiresMs) - now > margin);
  check((record.ticketHash === null && record.ticketUntilMs === null) ||
    (opaque(record.ticketHash) && record.ticketHash !== sessionHash &&
      Number.isSafeInteger(record.ticketUntilMs) && record.ticketUntilMs <= untilMs &&
      record.ticketUntilMs - now > margin));
  check(typeof record.accessToken === 'string' && /^[A-Za-z0-9._-]{1,8192}$/.test(record.accessToken));
  // No request, URL, client-side preference or build variable can enable this.
  // The host supplies this record only after independent supervision is current.
  const online = record.online != null;
  if (online) check(record.ticketHash && /^[0-9a-f]{40}$/.test(previewCommit) && same(record.online,{
    previewCommit,
    subject:record.subject, checkout:record.checkout, exchangeId:record.exchangeId,
    ticketHash:record.ticketHash, untilMs:record.ticketUntilMs, processor:'8494014',
    supervised:true, dispatch:true, singleUse:true, stopReady:true,
  }));
  // Deliberately project only the fields needed for the private transport and recheck.
  return {online,subject:record.subject,checkout:record.checkout,exchangeId:record.exchangeId,fromMs,untilMs,observedMs,expiresMs,
    ticketHash:record.ticketHash,ticketUntilMs:record.ticketUntilMs,accessToken:record.accessToken};
}

function operation(raw) {
  const body=JSON.parse(raw);
  check(JSON.stringify(body)===raw);
  if (same(body,{action:'availability'}) || same(body,reserve)) return body;
  check(uuid(body.order));
  if (same(body,{action:'status',order:body.order})) return body;
  const token=body.payment_token;
  check(typeof token==='string' && /^[A-Za-z0-9_-]{8,256}$/.test(token) &&
    !/^\d{13,19}$/.test(token) && same(body,{action:'submit',order:body.order,payment_token:token}));
  return body;
}

// Keep the browser response small and never relay arbitrary runner output.
function projectReply(op, result, online) {
  if (op.action==='availability') {
    check(same(result,expected));
    return online ? expected : {...expected,reviewOnly:true};
  }
  if (op.action==='reserve') {
    const {order,publicKey}=result;
    check(uuid(order) && typeof publicKey==='string' && /^[A-Za-z0-9]{6}(-[A-Za-z0-9]{6}){3}$/.test(publicKey) &&
      same(result,{order,publicKey}));
    return {order,publicKey};
  }
  const status=result.lines?.[0]?.status;
  check(['ready','review','declined','captured','settled'].includes(status));
  const checked={order:op.order,status:status==='ready'?'review':status,lines:[{...line,currency:'USD',status}]};
  check(same(result,checked));
  return checked;
}

export function createCheckoutBridge({sessions, transport, now = Date.now, previewCommit}) {
  check(origin === 'https://deploy-preview-237--championlifechurch.netlify.app' &&
    project === 'https://rypmibgtfdynbxcrdtvc.supabase.co' && merchant === '1370202');
  check(typeof sessions?.read === 'function' && typeof sessions?.bindOnce === 'function' &&
    typeof transport === 'function' && typeof now === 'function');

  const current = async (hash, margin=30000) => {
    check(opaque(hash));
    const row = await sessions.read(hash);
    return active(row, hash, now(), previewCommit, margin);
  };

  // Internal callback for a confirmed issuer response. Never expose this as a route.
  // A 204 contains no case identity. The trusted host correlates its own issuer
  // exchange with this operator before passing the original fetch Response.
  // bindOnce must enforce global uniqueness of exchange, checkout and ticket hash.
  async function acceptIssuedTicket(delivery) {
    try {
      const {sessionHash,subject,checkout,exchangeId,issuedAtMs,response} = delivery;
      const before = await current(sessionHash);
      check(before.subject === subject && before.checkout === checkout && before.exchangeId === exchangeId &&
        before.ticketHash === null &&
        Number.isSafeInteger(issuedAtMs) && before.fromMs <= issuedAtMs && issuedAtMs <= now());
      check(response.status === 204 && !response.redirected && response.body === null &&
        response.url === project + '/functions/v1/gp-1370202-acceptance-issuer');
      const cookies = response.headers.getSetCookie();
      check(cookies.length === 1);
      const match = /^__Host-gp-split=([a-f0-9]{64}); Path=\/; Max-Age=([1-9][0-9]?); Secure; HttpOnly; SameSite=Strict$/.exec(cookies[0]);
      check(match && Number(match[2]) <= 60);
      const ticketHash = sha(match[1]);
      const end = Math.min(issuedAtMs + 1000 * Number(match[2]), before.untilMs,
        before.observedMs + 60000, before.expiresMs);
      check(ticketHash !== sessionHash && end - now() > 30000);
      check(await sessions.bindOnce({sessionHash,checkout,subject,exchangeId,
        fromMs:before.fromMs,untilMs:before.untilMs,ticketHash,ticketUntilMs:end}) === true);
      const after = await current(sessionHash);
      check(same({...before,ticketHash,ticketUntilMs:end},after));
      const age = Math.floor((end - now()) / 1000);
      check(age > 30 && age <= 60);
      return new Response(null,{status:204,headers:{...headers,
        'Set-Cookie':ticketCookie+'='+match[1]+'; Path=/; Max-Age='+age+'; Secure; HttpOnly; SameSite=Strict'}});
    } catch { return deny(); }
  }

  async function bound(request, margin) {
    const {sessionHash,ticket}=readCookies(request.headers.get('cookie'));
    const row=await current(sessionHash,margin);
    check(row.ticketHash===sha(ticket) && !request.signal.aborted);
    if (row.online) check(typeof sessions.claimOnce==='function' && typeof sessions.bindOrder==='function');
    return {sessionHash,ticket,row};
  }

  async function supervisedView(request) {
    try {
      check(request.method==='GET' && new URL(request.url).origin===origin &&
        !request.headers.has('authorization') && !request.headers.has('apikey'));
      return (await bound(request)).row.online;
    } catch { return false; }
  }

  async function handle(request) {
    try {
      const h = request.headers;
      check(request.method === 'POST' && request.url === origin + '/gp-split/checkout' &&
        h.get('origin') === origin && h.get('sec-fetch-site') === 'same-origin' &&
        h.get('content-type') === 'application/json' &&
        !h.has('content-encoding') && !h.has('authorization') && !h.has('apikey') &&
        !h.has('x-http-method-override') && !request.signal.aborted);
      const op=operation(await readSmall(request,512));
      const {sessionHash,ticket,row:before}=await bound(request,op.action==='status'?0:30000);
      check(op.action==='availability' || before.online);
      if (op.action==='reserve' || op.action==='submit') {
        // Host must claim durably by checkout and action, across replicas.
        // A lost acknowledgment consumes the attempt. Never retry it here.
        check(await sessions.claimOnce({sessionHash,checkout:before.checkout,
          ticketHash:before.ticketHash,exchangeId:before.exchangeId,action:op.action,
          order:op.order??null,untilMs:before.ticketUntilMs})===true);
        check(same(before,await current(sessionHash)) && !request.signal.aborted);
      }
      const signal = AbortSignal.any([request.signal,AbortSignal.timeout(op.action==='submit'?60000:4000)]);
      const response = await transport(destination,{
        method:'POST',redirect:'error',cache:'no-store',credentials:'omit',signal,
        headers:{origin,'content-type':'application/json','accept-encoding':'identity',authorization:'Bearer '+before.accessToken,
          cookie:ticketCookie+'='+ticket},
        body:JSON.stringify(op),
      });
      check(response.status === 200 && !response.redirected && response.url === destination &&
        !response.headers.has('set-cookie') && /^application\/json(?:;\s*charset=(?:utf-8|"utf-8"))?$/i.test(response.headers.get('content-type')));
      const raw = await readSmall(response,512);
      const result = JSON.parse(raw);
      check(JSON.stringify(result) === raw);
      const reply=projectReply(op,result,before.online);
      // Reading an outcome needs a still-current grant, not another dispatch window.
      const margin=op.action==='submit'||op.action==='status' ? 0 : 30000;
      check(same(before,await current(sessionHash,margin)) && !signal.aborted);
      if (op.action==='reserve') {
        check(await sessions.bindOrder({sessionHash,checkout:before.checkout,exchangeId:before.exchangeId,
          ticketHash:before.ticketHash,order:reply.order,untilMs:before.ticketUntilMs})===true);
        check(same(before,await current(sessionHash)) && !signal.aborted);
      }
      return Response.json(reply,{headers});
    } catch { return deny(); }
  }

  return Object.freeze({handle,acceptIssuedTicket,supervisedView});
}
