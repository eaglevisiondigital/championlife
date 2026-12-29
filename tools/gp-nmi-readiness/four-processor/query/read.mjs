// No user inputs select credentials, payment data, processors, report IDs or URLs.
// Only the fixed Classic Query endpoint. The live-capable merchant is in TEST
// per DT. Neither an empty report nor a local label proves the gateway toggle.
import {project, merchant, verifyMap} from '../plan.mjs';

export const slug='gp-test-processor-query';
export const binding='GP_GIVING_1370202_TEST_MODE_PRIVATE_API_KEY';
const tokenization='GP_GIVING_1370202_TEST_MODE_PUBLIC_TOKENIZATION_KEY';
const endpoint='https://secure.nmi.com/api/query.php';
const roles=['Online','SowGo','Kids','Youth'];
const limit=32768;
const headers={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'};
const reject=()=>new Response(null,{status:403,headers});
const scope='POST '+project+'/functions/v1/'+slug+' '+merchant+' test_only query-only';
export async function digest(nonce,from,to){
  const bytes=new TextEncoder().encode([scope,from,to,nonce].join('\n'));
  return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
}

async function bounded(response){
  const reader=response.body?.getReader();
  if(!reader) return '';
  try {
    const decoder=new TextDecoder('utf-8',{fatal:true});
    let n=0,xml='';
    for(;;){
      const chunk=await reader.read();
      if(chunk.done) return (xml+decoder.decode()).trim();
      n+=chunk.value.byteLength;
      if(n>limit) return '';
      xml+=decoder.decode(chunk.value,{stream:true});
    }
  } finally {await reader.cancel().catch(()=>{});}
}

// These are deliberate negative lookups. Only an empty report is expected.
// A gateway reply can be an application-level rejection even at HTTP 200.
export function classify(body,kind){
  if(!body||body.length>limit) return 'unrecognized';
  const xml=body.replace(/^<\?xml\s+version=["']1\.0["'](?:\s+encoding=["'](?:utf-8|UTF-8)["'])?\s*\?>\s*/,'');
  if(/<\?|<!|&#/.test(xml))return 'unrecognized';
  if(/user not found|invalid (?:user|security[ _-]?key|credential|password|authentication)|authentication failed|access denied|unauthori[sz]ed|permission denied|not authorized/i.test(xml))
    return 'access_denied';
  if(/(?:vault|feature|service).{0,40}(?:not enabled|disabled|not available|inactive|not active|not configured)/i.test(xml))
    return 'feature_unavailable';
  if(/<error(?:[_-]\w+)?(?:[\s/>])|<response_code>/i.test(xml))return 'application_error';
  if(/^<nm_response\s*(?:\/>|>\s*<\/nm_response>)$/.test(xml))return 'empty_report';
  if(kind==='vault'&&/^<nm_response>\s*<customer_vault\s*(?:\/>|>\s*<\/customer_vault>)\s*<\/nm_response>$/.test(xml))return 'empty_vault_report';
  if(/<(?:transaction|customer|payment|billing)(?:[\s/>])/i.test(xml))return 'unexpected_data';
  return 'unrecognized';
}

async function lookup(fetcher,key,processor,kind) {
  const ref=crypto.randomUUID();
  const body=new URLSearchParams({security_key:key,processor_id:processor,
    result_limit:'1',page_number:'0'});
  if(kind==='orders') body.set('order_id',ref);
  else if(kind==='vault'){
    body.set('report_type','customer_vault');
    body.set('customer_vault_id',ref.replaceAll('-',''));
  }else throw Error('Invalid report');
  // Only a random, never-submitted lookup reference is retained for provider audit.
  const out={at:new Date().toISOString(),reference:kind==='orders'?ref:body.get('customer_vault_id'),
    http:null,result:'transport_error'};
  const signal=AbortSignal.timeout(6500);
  try{
    const response=await fetcher(endpoint,{method:'POST',headers:{Accept:'application/xml',
      'Content-Type':'application/x-www-form-urlencoded'},redirect:'error',body,signal});
    out.http=response.status;
    if(response.status!==200){
      out.result=[401,403].includes(response.status)?'access_denied':'http_error';
      await response.body?.cancel().catch(()=>{});
    }else out.result=classify(await bounded(response),kind);
  }catch{out.result=signal.aborted?'timeout':'transport_error';}
  return {...out,finished:new Date().toISOString()};
}

export function preflight(env,map,permit,fetcher=fetch,now=Date.now){
  let consumed=false;
  return async req=>{
    try{
      const url=new URL(req.url);
      if(req.method!=='POST'||url.search||!['/'+slug,'/functions/v1/'+slug].includes(url.pathname)||
         req.headers.has('Origin')||req.headers.has('transfer-encoding')||
         ![null,'0'].includes(req.headers.get('content-length'))||
         env.get('SUPABASE_URL')!==project||merchant!=='1370202'||permit.authority!=='DT_TEST_READ_ONLY'||
         !Number.isSafeInteger(permit.from)||!Number.isSafeInteger(permit.to)||
         permit.to<=permit.from||permit.to-permit.from>600000||now()<permit.from||now()>=permit.to)
        return reject();
      const nonce=req.headers.get('x-gp-read-once')||'';
      if(!/^[a-f0-9]{64}$/.test(nonce)||await digest(nonce,permit.from,permit.to)!==permit.digest)
        return reject();
      await verifyMap(map);
      if(consumed||now()>=permit.to)return reject();
      consumed=true;
      const key=env.get(binding);
      if(typeof key!=='string'||!/^[!-~]{12,256}$/.test(key)||!env.has(tokenization))
        return Response.json({error:'bindings_not_ready'},{status:409,headers});
      const routes=await Promise.all(roles.map(async role=>{
        const proc=map.routes[role].processor;
        const query=await lookup(fetcher,key,proc,'orders');
        const vaultRead=query.result==='empty_report' && now()<permit.to
          ? await lookup(fetcher,key,proc,'vault') : {result:'not_attempted'};
        return {role,query,vaultRead,processorGrant:'unverified',vaultCreateReuse:'unverified'};
      }));
      return Response.json({merchant,scope:'TEST_ONLY',modeSource:'DT',independentMode:null,
        paymentEnabled:false,submissions:0,tokenizations:0,vaultWrites:0,routes},{headers});
    }catch{return Response.json({error:'check_held'},{status:500,headers});}
  };
}
