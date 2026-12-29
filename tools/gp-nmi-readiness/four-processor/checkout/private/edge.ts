// Private TEST service. One fixed operation per deployment. No role selection,
// credentials, approvals, keys or control claims come from donor input.
import postgres from 'npm:postgres@3.4.7';
import { createPublicKey, verify } from 'node:crypto';
import { Buffer } from 'node:buffer';
import { createRunner } from './runner.mjs';
import { createIssuer, held, assertPrivateScope as check } from './authority.mjs';
import { merchant, origin, project, verifyMap } from '../../plan.mjs';
import { privateName, publicName } from '../../stage.mjs';
import { routing, scope, release } from './pins.mjs';

const ref = 'rypmibgtfdynbxcrdtvc';
const config = {
  issuer: ['gp-1370202-acceptance-issuer','gp_split_test_1370202_issuer',
    'select gp_split_private.issue($1::jsonb,$2,$3,$4::jsonb) as issued','issue(jsonb,text,text,jsonb)'],
  runner: ['gp-1370202-acceptance-checkout','gp_split_test_1370202_runner',
    'select gp_split_private.step($1,$2,$3,$4::jsonb) as result','step(text,text,text,jsonb)'],
  stop: ['gp-1370202-acceptance-stop','gp_split_test_1370202_stop',
    'select gp_split_private.revoke_ticket($1::uuid) as stopped','revoke_ticket(uuid)'],
} as const;
const [slug, role, statement, operation] = config[scope as keyof typeof config];
const noCache = {'cache-control':'no-store','x-content-type-options':'nosniff'};
const pin = (suffix:string) => Deno.env.get('GP_GIVING_1370202_TEST_' + suffix);
// The same connection policy as the TEST receiver. Transaction-local role,
// pinned statement, no arbitrary caller SQL. Acknowledgments follow commit.
async function database(sql?:string, values?:string[], mark:(s:string)=>void=()=>{}) {
  mark("connection_scope");
  const addr = Deno.env.get('SUPABASE_DB_URL');
  check(addr && Deno.env.get('SUPABASE_URL')===project);
  mark("scoped_dsn");
  const dst=new URL(addr!);
  mark("target");
  const direct=dst.hostname==='db.'+ref+'.supabase.co';
  const pool=dst.hostname.endsWith('.pooler.supabase.com');
  check(direct || pool);
  mark("db_role");
  check(direct && dst.username==='postgres' || pool && dst.username==='postgres.'+ref);
  mark("db_path");
  check(['postgres:','postgresql:'].includes(dst.protocol) && dst.pathname==='/postgres');
  mark("db_port");
  check(['', '5432','6543'].includes(dst.port));
  mark("db_options");
  check(!dst.hash && dst.password);
  // Pooler DSNs can include client-specific query options. Pass only the pinned
  // destination and server-provided credentials. TLS and timeouts are fixed here.
  if(sql!==undefined)check(sql===statement && Array.isArray(values) &&
    values.length===(scope==='stop'?1:4) && values.every(x=>typeof x==='string'));
  mark("connect");
  const client=postgres({host:dst.hostname,port:Number(dst.port||5432),database:'postgres',
    username:decodeURIComponent(dst.username),password:decodeURIComponent(dst.password),
    max:1,ssl:'require',prepare:false,connect_timeout:4,
    idle_timeout:3,debug:false,onnotice:()=>{}});
  try {
    return await client.begin(async tx=>{
      mark("role");
      if(sql===undefined) await tx.unsafe('set transaction read only');
      await tx.unsafe('set local role '+role);
      await tx.unsafe('set local search_path=pg_catalog,pg_temp');
      await tx.unsafe("set local statement_timeout='4s'");
      mark("permissions");
      const [r]=await tx.unsafe(`select current_user as actor,
        has_schema_privilege(current_user,'gp_split_private','USAGE') and
        not has_schema_privilege(current_user,'gp_split_test','USAGE') and
        has_function_privilege(current_user,$1::text,'EXECUTE') and
        (select count(*)=1 from pg_proc p where p.pronamespace='gp_split_private'::regnamespace
          and has_function_privilege(current_user,p.oid,'EXECUTE')) as isolated`,
        ['gp_split_private.'+operation]);
      mark("isolation");
      check(r.actor===role && r.isolated===true);
      if(sql===undefined) return [{verified:true}];
      return Array.from(await tx.unsafe(statement,values!), row=>({...row}));
    });
  } finally {await client.end({timeout:1})}
}

// Only these literal reasons may leave the outer readiness check. Do not
// serialize exceptions, verifier values, packets, signatures or clock values.
const handoffReasons = new Set([
  'supervisor_read', 'observer_read', 'verifiers_absent', 'supervisor_absent',
  'observer_absent', 'verifiers_identical',
  'supervisor_format', 'supervisor_encoding', 'supervisor_import',
  'observer_format', 'observer_encoding', 'observer_import',
  'handoff_read', 'handoff_absent', 'packet_json', 'packet_object',
  'payload_type', 'payload_size', 'signature_format', 'signature_verify_error',
  'signature_invalid', 'payload_json', 'payload_object', 'payload_noncanonical',
  'release_mismatch', 'role_mismatch', 'project_mismatch', 'merchant_mismatch',
  'until_invalid', 'from_invalid', 'window_order', 'window_too_long',
  'handoff_expired', 'handoff_not_current',
]);
type Mark = (reason:string)=>void;
function handoffReadiness(validate:(mark:Mark)=>unknown) {
  let stage='handoff_unclassified';
  try {
    validate(code=>{stage=handoffReasons.has(code) ? code : 'handoff_unclassified';});
    return {signed_handoff:true,stage:'handoff_current'};
  } catch {
    return {signed_handoff:false,stage};
  }
}

function pubkey(encoded:string, source:'supervisor'|'observer', mark:Mark) {
  mark(source+'_format');
  check(/^[a-zA-Z0-9_-]{43}$/.test(encoded));
  mark(source+'_encoding');
  const raw=Buffer.from(encoded,'base64url');
  check(raw.length===32 && raw.toString('base64url')===encoded);
  mark(source+'_import');
  return createPublicKey({key:Buffer.concat([Buffer.from('302a300506032b6570032100','hex'),raw]),type:'spki',format:'der'});
}

// Signed off-request handoff from the independent supervisor and observer.
// The two verification keys are public. Neither signing key belongs on this host.
// The marker is request-local and has no effect on authorization.
function handoff(mark:Mark=()=>{}) {
  mark('supervisor_read');
  const supervisor=pin('SUPERVISOR_VERIFY');
  mark('observer_read');
  const observer=pin('OBSERVER_VERIFY');
  mark('verifiers_absent');
  check(supervisor || observer);
  mark('supervisor_absent');
  check(supervisor);
  mark('observer_absent');
  check(observer);
  mark('verifiers_identical');
  check(supervisor!==observer);
  const verifier=pubkey(supervisor!, 'supervisor', mark);
  const other=pubkey(observer!, 'observer', mark);

  mark('handoff_read');
  const raw=pin(scope.toUpperCase()+'_HANDOFF');
  mark('handoff_absent');
  check(raw);
  mark('packet_json');
  const packet=JSON.parse(raw!);
  mark('packet_object');
  check(packet && typeof packet==='object' && !Array.isArray(packet));
  mark('payload_type');
  check(typeof packet.payload==='string');
  mark('payload_size');
  check(packet.payload.length<=16384);
  mark('signature_format');
  check(typeof packet.signature==='string' && /^[A-Za-z0-9_-]{86}$/.test(packet.signature));
  mark('signature_verify_error');
  const valid=verify(null,Buffer.from(packet.payload),other,Buffer.from(packet.signature,'base64url'));
  mark('signature_invalid');
  check(valid);

  mark('payload_json');
  const h=JSON.parse(packet.payload);
  mark('payload_object');
  check(h && typeof h==='object' && !Array.isArray(h));
  mark('payload_noncanonical');
  check(JSON.stringify(h)===packet.payload);
  mark('release_mismatch');
  check(h.release===release);
  mark('role_mismatch');
  check(h.role===scope);
  mark('project_mismatch');
  check(h.project===project);
  mark('merchant_mismatch');
  check(h.merchant===merchant);

  mark('until_invalid');
  check(Number.isSafeInteger(h.untilMs));
  mark('from_invalid');
  check(Number.isSafeInteger(h.fromMs));
  mark('window_order');
  check(h.fromMs<h.untilMs);
  mark('window_too_long');
  check(h.untilMs-h.fromMs<=60000);
  const now=Date.now();
  mark('handoff_expired');
  check(h.untilMs>now);
  mark('handoff_not_current');
  check(h.fromMs<=now);
  return {verifier,h};
}

async function operator(req:Request,expected:string) {
  check(/^[0-9a-f-]{36}$/.test(expected));
  const auth=req.headers.get('authorization'), anon=Deno.env.get('SUPABASE_ANON_KEY');
  check(auth && anon);
  const r=await fetch(project+'/auth/v1/user',{headers:{Authorization:auth!,apikey:anon!},
    cache:'no-store',redirect:'error',signal:AbortSignal.timeout(4000)});
  check(r.ok && (await r.json())?.id===expected);
}

Deno.serve(async(req:Request)=>{
  let stage="service";
  try {
    check(Deno.env.get('SUPABASE_URL')===project && merchant==='1370202');
    stage="path";
    const url=new URL(req.url);
    check(!url.search && ['/'+slug,'/functions/v1/'+slug].includes(url.pathname));
    stage="mapping";
    await verifyMap(routing);
    if(req.method==='GET'){
      // Reports only readiness of this restricted role. No payment operation.
      await database(undefined,undefined,s=>{stage=s;});
      const readiness=handoffReadiness(handoff);
      return Response.json({merchant,scope,release,role_verified:true,...readiness,
        retry_automatically:false},{headers:noCache});
    }
    check(req.method==='POST' && req.headers.get('origin')===origin &&
      req.headers.get('content-type')==='application/json');
    stage='handoff';
    const {verifier,h}=handoff();
    stage='operator';
    await operator(req,h.subject);
    stage='authorization';
    check(h.untilMs>Date.now());
    if(scope==='stop'){
      const {payload,signature}=h.envelope;
      check(verify(null,Buffer.from(payload),verifier,Buffer.from(signature,'base64url')));
      const d=JSON.parse(payload);
      check(d.project===project && d.merchant===merchant && d.release===release &&
        d.mode==='test_only' && d.purpose==='gp-revoke-only-v1' && d.untilMs===h.untilMs &&
        d.checkout===h.checkout && /^[a-f0-9-]{36}$/.test(d.checkout));
      const [r]=await database(statement,[d.checkout]);check(r.stopped===true);
      return new Response(null,{status:204,headers:noCache});
    }
    const d=JSON.parse(h.envelope.payload);
    check(d.untilMs===h.untilMs && d.fromMs===h.fromMs && d.checkout===h.checkout);
    const deps={routing,release,verifier,query:database,attest:async()=> {
      check(Date.now()<h.untilMs);return h.attestation;
    }};
    // Reject a case whose worst-case wire wait would exceed its authorization.
    check(Array.isArray(d.lines) && d.lines.length>0 && 30000*d.lines.length<h.untilMs-Date.now());
    if(scope==='issuer') return await createIssuer(deps).issue(h.envelope);
    check(scope==='runner');
    const readSecret=(name:string)=> {
      check(name===publicName || name===privateName);
      return Deno.env.get(name);
    };
    const runner=createRunner({...deps,readSecret,fetcher:async(target:string,opts:RequestInit,recheck:()=>Promise<unknown>)=>{
      // No off-host requests or retries. A merchant recheck immediately precedes every handoff.
      const form=opts.body;
      check(opts.method==='POST' && opts.redirect==='error' && form instanceof URLSearchParams);
      const sale=target==='https://secure.nmi.com/api/transact.php';
      check(sale || target==='https://secure.nmi.com/api/query.php');
      check(!sale || ((form as URLSearchParams).get('type')==='sale' &&
        (form as URLSearchParams).get('customer_receipt')==='false'));
      check(Date.now()+(sale?30000:16000)<h.untilMs);
      const publicKey=readSecret(publicName);check(publicKey);
      const mode=await fetch('https://secure.nmi.com/token/api/create',{
        method:'POST',body:new URLSearchParams({tokenizationKey:publicKey!,source:'14',version:'1.1.1'}),
        redirect:'error',cache:'no-store',credentials:'omit',signal:AbortSignal.timeout(4500)});
      check(mode.ok);
      const info=await mode.json();
      check(info.testMode===true && String(info.merchantId)===merchant && info.token &&
        Array.isArray(info.currencies) && info.currencies.includes(d.currency));
      await recheck();
      check(Date.now()+(sale?25000:12000)<h.untilMs && !opts.signal?.aborted);
      return await fetch(target,opts);
    }});
    const headers=new Headers({origin,'content-type':'application/json',cookie:req.headers.get('cookie')||''});
    return await runner.handle(h.envelope,new Request(origin+'/gp-split/checkout',
      {method:'POST',headers,body:req.body,duplex:'half'} as RequestInit));
  }catch(e){
    if(req.method==="GET")return Response.json({available:false,retry_automatically:false,stage,
      detail: e instanceof Error && /^[0-9A-Z]{5}$/.test((e as any).code) ? (e as any).code : undefined}, {status:403,headers:noCache});
    const denial=held();
    if(stage==='handoff'||stage==='operator')denial.headers.set('X-GP-Held-At',stage);
    return denial;
  }
});
