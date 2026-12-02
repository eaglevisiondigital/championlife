import assert from 'node:assert/strict';
import {randomUUID as uuid,webcrypto} from 'node:crypto';
import {coordinatorFixture} from './outreach-volunteer-coordinator.fixture.mjs';
import {runCoordinatorNotification,sha256} from '../../supabase/functions/outreach-volunteer-coordinator-worker/worker.mjs';
if(!globalThis.crypto)globalThis.crypto=webcrypto;
const f=await coordinatorFixture(),{db,q,as,campaign,payload,submit,historical,oldFunctions,user,unverified,route,rpc,row,due}=f;
let checks=0;const ok=(value,message)=>{assert.ok(value,message);checks++;console.log('PASS '+message)};
const denied=async(fn,message)=>{await assert.rejects(fn);ok(true,message)};
const count=async()=>Number((await q('select count(*) total from private.outreach_volunteer_coordinator_outbox')).rows[0].total);
const token='a'.repeat(64),digest=await sha256(token);
const activate=async()=>q("update private.outreach_volunteer_coordinator_runtime set enabled=true,invoke_digest=$1,project_url='https://abcdefghijklmnopqrst.supabase.co'",[digest]);
const app=async(extra={})=>{const application=await submit(payload(extra));assert.equal(application.accepted,true);return application};
const run=async(application,send)=>runCoordinatorNotification({rpc,send,applicationId:application.application_id});
const attempts=async id=>(await q('select * from private.outreach_volunteer_coordinator_attempts where outbox_id=$1 order by attempt_number',[id])).rows;
try{
 ok((await count())===0,'installation does not enqueue existing applications');
 for(const old of oldFunctions)assert.equal((await q('select pg_get_functiondef($1::oid) definition',[old.oid])).rows[0].definition,old.definition);
 ok(true,'all existing volunteer intake, authorization and applicant receipt functions are byte-for-byte unchanged');
 ok((await rpc('claim')).state==='disabled','installation starts disabled');
 for(const role of ['anon','authenticated','service_role']){
  await as(role);
  for(const table of ['routes','runtime','outbox','attempts'])await denied(()=>q('select * from private.outreach_volunteer_coordinator_'+table),'raw coordinator '+table+' denied to '+role);
  if(role!=='service_role')await denied(()=>q("select outreach_volunteer_coordinator_delivery('claim')"),'worker RPC denied to '+role);
  await as();
 }
 await denied(()=>route({user:unverified,email:'unverified@example.test'}),'unverified Auth mailbox cannot activate a route');
 await denied(()=>route({email:'attacker@example.test'}),'caller-chosen email cannot replace exact verified Auth mailbox');
 const routing=await route();
 ok(routing.recorded_by_database_role==='postgres','operator evidence records actual database identity without fabricated Auth actor');
 await denied(()=>q("update private.outreach_volunteer_coordinator_routes set recipient_email='attacker@example.test' where id=$1",[routing.id]),'approved recipient and evidence cannot be rewritten');
 const beforeActivation=await app();
 ok(!(await row(beforeActivation.application_id)),'new application before runtime activation is not queued');
 await activate();
 ok((await rpc('authorize',null,null,{digest})).authorized===true,'correct scoped invocation digest accepted');
 ok((await rpc('authorize',null,null,{digest:'b'.repeat(64)})).authorized===false,'wrong invocation digest denied');
 ok((await rpc('authorize',null,null,{digest,project_url:'https://zyxwvutsrqponmlkjihg.supabase.co'})).authorized===false,'valid token is not authorized for another Supabase project');
 await denied(()=>rpc('authorize',null,null,{digest,recipient:'attacker@example.test'}),'extra authorization fields denied');
 const original=payload({first_name:'Synthetic <script>alert(1)</script>',additional_information:'Private synthetic details\nSecond line: keep this intact.'});
 const accepted=await submit(original),first=await row(accepted.application_id),message=JSON.parse(first.payload_json);
 ok(first.state==='pending'&&first.attempts===0,'new accepted application atomically creates one pending coordinator notice');
 assert.deepEqual(message.to,['coordinator@example.test']);
 ok(message.text.includes(original.first_name)&&message.text.includes(original.email)&&message.text.includes(original.phone)&&message.text.includes(original.passenger_names)&&message.text.includes(original.additional_information),'full contact, passenger and multiline submitted details are in the frozen message');
 ok(message.text.includes('Would like to attend the outreach: Yes')&&message.text.includes('Experience driving an RV or Big Rig: No')&&message.text.includes('Travel choice: I will be driving myself'),'question labels match the actual form and travel choice is human-readable');
 ok(!('html' in message)&&message.text.includes('<script>'),'untrusted application text is plain text, never executable HTML');
 assert.deepEqual(first.application_snapshot.answers,Object.fromEntries(Object.entries(original).filter(([key])=>key!=='request_key')));
 ok(first.payload_digest===await sha256(first.payload_json)&&first.provider_key==='outreach-volunteer-coordinator-v1/'+first.id,'complete provider bytes and stable key frozen before any attempt');
 const repeated=await submit(original),renamedRequest=await submit({...original,request_key:uuid()});
 ok(repeated.application_id===accepted.application_id&&renamedRequest.application_id===accepted.application_id&&(await count())===1,'same and new request keys for duplicate applicant never create a second notice');
 await q("update outreach_volunteer_applications set status='under_review',review_note='Synthetic internal staff note' where id=$1",[accepted.application_id]);
 ok((await count())===1&&(await row(accepted.application_id)).payload_json===first.payload_json,'staff review neither re-enqueues nor changes frozen submitted copy');
 await denied(()=>q("update private.outreach_volunteer_coordinator_outbox set payload_json='{}' where id=$1",[first.id]),'frozen payload mutation rejected');
 await denied(()=>q('delete from private.outreach_volunteer_coordinator_outbox where id=$1',[first.id]),'deduplication tombstone deletion rejected');
 let sends=[];const provider=uuid();
 const sent=await run(accepted,async(body,key)=>{sends.push({body,key});return {state:'accepted',provider_id:provider}});
 ok(sent.state==='accepted'&&sends.length===1,'actual SQL and JavaScript process one future notice to provider acceptance');
 ok(sends[0].body===first.payload_json&&sends[0].key===first.provider_key,'provider receives exact frozen bytes/key');
 ok((await attempts(first.id)).length===1&&(await row(accepted.application_id)).provider_id===provider,'provider acceptance and attempt recorded durably');
 await run(accepted,async()=>{sends.push({})});
 ok(sends.length===1,'accepted coordinator email is never automatically resent');
 const applicantMail=(await q('select * from private.outreach_volunteer_mail where application_id=$1',[accepted.application_id])).rows[0];
 ok(applicantMail.state==='pending'&&applicantMail.attempts===0&&applicantMail.payload.email===original.email,'coordinator send never changes or substitutes applicant receipt');
 await as('service_role');
 await q("select outreach_volunteer_delivery('claim',$1)",[historical.application_id]);await as();
 ok(!(await row(historical.application_id))&&(await count())===1,'historical applicant confirmation retry never creates coordinator notice');

 // A provider may accept a request while the DB receipt is lost. The mock keeps
 // provider idempotency state, so recovery proves one accepted email, two POSTs.
 const uncertain=await app(),uncertainRow=await row(uncertain.application_id),providerKeys=new Map();let posts=0;
 const idempotent=async(body,key)=>{posts++;if(!providerKeys.has(key))providerKeys.set(key,{body,id:uuid()});assert.equal(providerKeys.get(key).body,body);return {state:'accepted',provider_id:providerKeys.get(key).id}};
 const lostReceipt=await runCoordinatorNotification({applicationId:uncertain.application_id,send:idempotent,rpc:async(...args)=>{if(args[0]==='result')throw Error('Synthetic DB receipt loss');return rpc(...args)}});
 ok(lostReceipt.state==='unconfirmed'&&(await row(uncertain.application_id)).state==='sending','accepted provider plus lost DB result remains durable and unconfirmed');
 await due(uncertainRow.id);
 const recovered=await run(uncertain,idempotent);
 ok(recovered.state==='accepted'&&posts===2&&providerKeys.size===1,'expired lease automatically recovers same key/body once inside dedupe window');
 const receipts=await attempts(uncertainRow.id);
 ok(receipts.length===2&&receipts[0].result===null&&receipts[1].result==='accepted','unknown prior attempt remains visible beside confirmed recovery');

 const flaky=await app(),flakyRow=await row(flaky.application_id);let flakyCalls=0;
 ok((await run(flaky,async()=>{flakyCalls++;throw Error('Synthetic network timeout')})).state==='retry','unknown network outcome is durably scheduled for automatic retry');
 ok((await run(flaky,async()=>{flakyCalls++;return {state:'accepted',provider_id:uuid()}})).state==='empty'&&flakyCalls===1,'backoff prevents immediate retry storm');
 await due(flakyRow.id);
 ok((await run(flaky,async()=>({state:'accepted',provider_id:uuid()}))).state==='accepted','next scheduled due attempt automatically recovers transient failure');

 const revoked=await app(),revokedRow=await row(revoked.application_id),claim=await rpc('claim',null,null,{application_id:revoked.application_id});
 ok((await rpc('claim',null,null,{application_id:revoked.application_id})).state==='empty','second claimant cannot acquire an active lease');
 await denied(()=>rpc('start',revokedRow.id,uuid(),{}),'stale lease cannot start a send');
 await q('update private.outreach_volunteer_coordinator_routes set enabled=false where id=$1',[routing.id]);
 ok((await rpc('start',claim.id,claim.lease,{})).state==='cancelled','recipient route revocation between claim and start prevents provider call');
 await q('update private.outreach_volunteer_coordinator_routes set enabled=true where id=$1',[routing.id]);
 const changedEmail=await app();await q("update auth.users set email='changed@example.test' where id=$1",[user]);
 ok((await run(changedEmail,async()=>{throw Error('Must not send')})).state==='cancelled','current Auth mailbox change blocks the old approved address');
 await q("update auth.users set email='coordinator@example.test' where id=$1",[user]);
 const banned=await app();await q("update auth.users set banned_until=clock_timestamp()+interval '1 day' where id=$1",[user]);
 ok((await run(banned,async()=>{throw Error('Must not send')})).state==='cancelled','banned recipient account cannot receive another application');
 await q('update auth.users set banned_until=null where id=$1',[user]);
 const deleted=await app();await q('update auth.users set deleted_at=clock_timestamp() where id=$1',[user]);
 ok((await run(deleted,async()=>{throw Error('Must not send')})).state==='cancelled','deleted recipient account cannot receive another application');
 await q('update auth.users set deleted_at=null where id=$1',[user]);

 const paused=await app(),pauseClaim=await rpc('claim',null,null,{application_id:paused.application_id});
 await q('update private.outreach_volunteer_coordinator_runtime set enabled=false');
 ok((await rpc('authorize',null,null,{digest})).authorized===false,'stop switch rejects previously valid invocation token');
 ok((await rpc('start',pauseClaim.id,pauseClaim.lease,{})).state==='disabled','runtime stop between claim and start prevents provider call');
 await activate();
 await run(paused,async()=>({state:'accepted',provider_id:uuid()}));

 const expired=await app(),expiredRow=await row(expired.application_id);
 await run(expired,async()=>({state:'retry',code:'provider_response_unconfirmed'}));
 await denied(()=>q("update private.outreach_volunteer_coordinator_outbox set first_attempt_at=clock_timestamp()-interval '25 hours' where id=$1",[expiredRow.id]),'idempotency start cannot be reset or moved');
 // Synthetic time travel only: no local/hosted production data uses this step.
 await db.exec('alter table private.outreach_volunteer_coordinator_outbox disable trigger outreach_volunteer_coordinator_frozen');
 await q("update private.outreach_volunteer_coordinator_outbox set first_attempt_at=clock_timestamp()-interval '25 hours',next_attempt_at=clock_timestamp()-interval '1 minute' where id=$1",[expiredRow.id]);
 await db.exec('alter table private.outreach_volunteer_coordinator_outbox enable trigger outreach_volunteer_coordinator_frozen');
 let expiredPosts=0;
 ok((await run(expired,async()=>{expiredPosts++;return {state:'accepted',provider_id:uuid()}})).state==='held'&&expiredPosts===0,'ambiguous attempt beyond dedupe cutoff is held without resending');
 await denied(()=>q("update private.outreach_volunteer_coordinator_outbox set state='pending' where id=$1",[expiredRow.id]),'held item cannot be silently requeued with a fresh dedupe window');

 const capped=await app(),cappedRow=await row(capped.application_id);let cappedPosts=0;
 for(let i=0;i<12;i++){await due(cappedRow.id);await run(capped,async()=>{cappedPosts++;return {state:'retry',code:'provider_http_503'}})}
 await run(capped,async()=>{cappedPosts++;return {state:'accepted',provider_id:uuid()}});
 ok(cappedPosts===12&&(await row(capped.application_id)).state==='held','twelve bounded automatic attempts stop visibly instead of retrying forever');
 const failed=await app();
 ok((await run(failed,async()=>({state:'failed',code:'provider_http_403'}))).state==='failed','permanent provider error remains explicit failure');
 ok((await run(failed,async()=>{throw Error('Must not resend')})).state==='empty','permanent rejection never triggers an unapproved fresh send');

 const otherOrg=(await q('select id from organizations where id<>$1 limit 1',[campaign.organization_id])).rows[0].id,otherCampaign=uuid(),otherApplication=uuid();
 await q("insert into outreach_campaigns(id,organization_id,code,name,city,country,timezone,status) values($1,$2,'synthetic_other_org','Synthetic other organization','Synthetic','US','America/Chicago','approved')",[otherCampaign,otherOrg]);
 await q("insert into outreach_volunteer_applications(id,campaign_id,organization_id,request_key,request_snapshot,first_name,last_name,email) values($1,$2,$3,$1,'{}','Other','Applicant','other-org@example.test')",[otherApplication,otherCampaign,otherOrg]);
 ok(!(await row(otherApplication)),'organization route cannot forward another organization’s application');
 const futureCampaign=uuid(),futureApplication=uuid();
 await q("insert into outreach_campaigns(id,organization_id,code,name,city,country,timezone,status) values($1,$2,'synthetic_future','Synthetic future outreach','Synthetic','US','America/Chicago','approved')",[futureCampaign,campaign.organization_id]);
 await q("insert into outreach_volunteer_applications(id,campaign_id,organization_id,request_key,request_snapshot,first_name,last_name,email) values($1,$2,$3,$1,'{}','Future','Volunteer','future@example.test')",[futureApplication,futureCampaign,campaign.organization_id]);
 const futureRow=await row(futureApplication);
 ok(!!futureRow&&JSON.parse(futureRow.payload_json).text.includes('Synthetic future outreach'),'organization-level route also captures future campaigns without hardcoded Minden event logic');
 const newDigest=await sha256('c'.repeat(64));await q('update private.outreach_volunteer_coordinator_runtime set invoke_digest=$1',[newDigest]);
 ok(!(await rpc('authorize',null,null,{digest})).authorized&&(await rpc('authorize',null,null,{digest:newDigest})).authorized,'dedicated invocation token rotation invalidates the old digest');
 ok((await q("select count(*)::int total from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname in ('public','private') and p.proname like 'outreach_volunteer_coordinator_%' and (has_function_privilege('anon',p.oid,'execute') or has_function_privilege('authenticated',p.oid,'execute'))")).rows[0].total===0,'no coordinator helper is anonymously or staff callable');
 console.log(checks+' coordinator database and mocked-provider integration checks passed');
}finally{await db.close()}
