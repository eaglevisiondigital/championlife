// Separate from applicant confirmation and future team-status notices.
const uuid=value=>typeof value==='string'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(value);
const hex=bytes=>Array.from(new Uint8Array(bytes),n=>n.toString(16).padStart(2,'0')).join('');
export const sha256=async value=>hex(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value)));
const configured=config=>/^https:\/\/[a-z0-9]{20}\.supabase\.co$/.test(config.url||'')&&!!config.serviceKey&&!!config.resendKey;

export function coordinatorRpc(config,fetcher=fetch){
 return async(action,id=null,lease=null,data={})=>{
  const response=await fetcher(config.url+'/rest/v1/rpc/outreach_volunteer_coordinator_delivery',{
   method:'POST',headers:{apikey:config.serviceKey,Authorization:'Bearer '+config.serviceKey,'Content-Type':'application/json'},
   body:JSON.stringify({p_action:action,p_id:id,p_lease:lease,p_data:data}),signal:AbortSignal.timeout(10000)
  });
  if(!response.ok)throw Error('Coordinator persistence unavailable');
  return response.json();
 };
}

export function coordinatorSender(config,fetcher=fetch){
 return async(body,key)=>{
  const response=await fetcher('https://api.resend.com/emails',{
   method:'POST',headers:{Authorization:'Bearer '+config.resendKey,'Content-Type':'application/json','Idempotency-Key':key},
   body,signal:AbortSignal.timeout(10000)
  });
  const result=await response.json().catch(()=>null);
  if(response.ok&&uuid(result?.id))return {state:'accepted',provider_id:result.id};
  const transient=response.ok||response.status===408||response.status===429||response.status>=500||
   (response.status===409&&result?.name==='concurrent_idempotent_requests');
  const retryAfter=response.headers.get('retry-after');
  return {state:transient?'retry':response.status===409?'held':'failed',
   code:response.ok?'provider_response_unconfirmed':'provider_http_'+response.status,
   ...(transient&&/^\d{1,6}$/.test(retryAfter||'')?{retry_after:Math.max(60,Math.min(3600,Number(retryAfter)))}:{})};
 };
}

export async function runCoordinatorNotification({rpc,send,applicationId}){
 if(applicationId!==undefined&&!uuid(applicationId))throw Error('Invalid application scope');
 const claim=await rpc('claim',null,null,applicationId?{application_id:applicationId}:{});
 if(claim.state!=='leased')return {state:claim.state};
 if(!uuid(claim.id)||!uuid(claim.lease)||claim.key!=='outreach-volunteer-coordinator-v1/'+claim.id||!/^[a-f0-9]{64}$/.test(claim.digest||''))throw Error('Invalid coordinator claim');
 const started=await rpc('start',claim.id,claim.lease,{});
 if(started.state!=='sending')return {state:started.state};
 if(!uuid(started.attempt_id))throw Error('Invalid coordinator attempt');
 let result;
 if(typeof started.payload_json!=='string'||started.payload_json.length>50000||started.digest!==claim.digest||
  started.key!==claim.key||await sha256(started.payload_json)!==claim.digest){
  result={state:'held',code:'payload_integrity'};
 }else{
  try{result=await send(started.payload_json,claim.key)}catch{result={state:'retry',code:'provider_response_unconfirmed'}}
 }
 try{return await rpc('result',claim.id,claim.lease,{...result,attempt_id:started.attempt_id})}
 catch{
  // Durable sending attempt survives a lost receipt. Scheduled recovery uses the
  // same bytes/key within the DB's 23-hour cutoff, never a fresh key.
  return {state:'unconfirmed'};
 }
}

async function boundedInput(request){
 const reader=request.body?.getReader();if(!reader)throw Error('Missing body');
 let size=0,parts=[],expired=false;
 const timer=setTimeout(()=>{expired=true;reader.cancel().catch(()=>{})},5000);
 try{
  for(;;){const {done,value}=await reader.read();if(expired)throw Error('Body timeout');if(done)break;size+=value.length;if(size>1024)throw Error('Body too large');parts.push(value)}
 }finally{clearTimeout(timer);await reader.cancel().catch(()=>{});reader.releaseLock()}
 const bytes=new Uint8Array(size);let offset=0;for(const part of parts){bytes.set(part,offset);offset+=part.length}
 const input=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
 if(!input||Array.isArray(input)||typeof input!=='object'||Object.keys(input).length!==0)throw Error('Worker accepts no caller targets');
}
const reply=(status,state)=>new Response(JSON.stringify(state),{status,headers:{'Content-Type':'application/json','Cache-Control':'no-store'}});

export function createCoordinatorWorkerHandler(config,{fetcher=fetch,rpc,send}={}){
 const ready=configured(config);
 return async request=>{
  if(request.method!=='POST')return reply(405,{state:'unavailable'});
  if(!ready)return reply(503,{state:'disabled'});
  const token=request.headers.get('authorization')||'';
  if(!/^Bearer [a-f0-9]{64}$/.test(token))return reply(403,{state:'unavailable'});
  if(!/^application\/json(?:\s*;\s*charset=utf-8)?$/i.test(request.headers.get('content-type')||''))return reply(415,{state:'unavailable'});
  try{await boundedInput(request)}catch{return reply(400,{state:'unavailable'})}
  const db=rpc||coordinatorRpc(config,fetcher),sender=send||coordinatorSender(config,fetcher),counts={};
  // A small batch plus the next minute's invocation handles backlog without a
  // long-running request. The database, never the caller, chooses due recipients.
  try{
   // Only a digest crosses the service-only DB API. The scoped raw invocation
   // token lives in Vault/cron, never in code, environment or database responses.
   const authorization=await db('authorize',null,null,{digest:await sha256(token.slice(7)),project_url:config.url});
   if(authorization.authorized!==true)return reply(403,{state:'unavailable'});
   for(let i=0;i<3;i++){
    const result=await runCoordinatorNotification({rpc:db,send:sender});
    counts[result.state]=(counts[result.state]||0)+1;
    if(['empty','disabled','unconfirmed','retry'].includes(result.state))break;
   }
   return reply(200,{state:'processed',counts});
  }catch{return reply(503,{state:'unconfirmed'})}
 };
}
