// Native PostgreSQL, independent connections, synthetic records, no external IO.
import assert from 'node:assert/strict';
import {randomUUID as uuid,webcrypto} from 'node:crypto';
import {coordinatorFixture} from './outreach-volunteer-coordinator.fixture.mjs';
import {sha256} from '../../supabase/functions/outreach-volunteer-coordinator-worker/worker.mjs';
if(!globalThis.crypto)globalThis.crypto=webcrypto;
const f=await coordinatorFixture(true),{db,q,payload,submit,route,rpc,row,due}=f;
let checks=0;const ok=(value,message)=>{assert.ok(value,message);checks++;console.log('PASS '+message)};
const worker=async()=>{const client=await db.connect();await client.query('set role service_role');return client};
const call=async(client,action,id=null,lease=null,data={})=>(await client.query('select outreach_volunteer_coordinator_delivery($1,$2,$3,$4) value',[action,id,lease,data])).rows[0].value;
const waitForLock=async client=>{
 for(let i=0;i<100;i++){
  if((await q('select wait_event_type from pg_stat_activity where pid=$1',[client.processID])).rows[0]?.wait_event_type==='Lock')return;
  await new Promise(resolve=>setTimeout(resolve,20));
 }
 throw Error('Synthetic worker did not reach expected row lock');
};
try{
 const routing=await route();
 await q("update private.outreach_volunteer_coordinator_runtime set enabled=true,invoke_digest=$1,project_url='https://abcdefghijklmnopqrst.supabase.co'",[await sha256('a'.repeat(64))]);
 const clients=await Promise.all(Array.from({length:8},worker)),duplicate=payload({email:'concurrent@example.test'});
 const responses=await Promise.all(clients.map(async client=>(await client.query('select outreach_volunteer_gateway($1,$2) value',[duplicate,'d'.repeat(64)])).rows[0].value));
 const accepted=responses.filter(response=>response.accepted),applicationId=accepted[0].application_id;
 ok(accepted.length>0&&new Set(accepted.map(value=>value.application_id)).size===1,'eight simultaneous duplicate submissions converge on one accepted application');
 ok((await q('select count(*)::int n from private.outreach_volunteer_coordinator_outbox where application_id=$1',[applicationId])).rows[0].n===1,'duplicate race creates exactly one atomic coordinator outbox row');
 const claims=await Promise.all(clients.map(client=>call(client,'claim',null,null,{application_id:applicationId}))),leases=claims.filter(value=>value.state==='leased');
 ok(leases.length===1&&claims.filter(value=>value.state==='empty').length===7,'SKIP LOCKED permits exactly one claimant across eight connections');
 const claim=leases[0],starts=await Promise.allSettled(clients.slice(0,2).map(client=>call(client,'start',claim.id,claim.lease,{})));
 ok(starts.filter(value=>value.status==='fulfilled').length===1&&starts.filter(value=>value.status==='rejected').length===1,'concurrent starts with same lease commit only one provider attempt');
 const started=starts.find(value=>value.status==='fulfilled').value;
 await call(clients[0],'result',claim.id,claim.lease,{attempt_id:started.attempt_id,state:'accepted',provider_id:uuid()});
 ok((await q('select count(*)::int n from private.outreach_volunteer_coordinator_attempts where outbox_id=$1',[claim.id])).rows[0].n===1,'one durable attempt exists after the start race');

 // Revoke while start waits on a route lock; current state must be re-evaluated.
 const revoked=await submit(payload()),revokeClaim=await rpc('claim',null,null,{application_id:revoked.application_id});
 const locker=await db.connect(),blocked=await worker();
 await locker.query('begin');
 await locker.query('select id from private.outreach_volunteer_coordinator_routes where id=$1 for update',[routing.id]);
 const pending=call(blocked,'start',revokeClaim.id,revokeClaim.lease,{});
 await waitForLock(blocked);
 await locker.query('update private.outreach_volunteer_coordinator_routes set enabled=false where id=$1',[routing.id]);
 await locker.query('commit');
 ok((await pending).state==='cancelled','route revocation committed while start waits blocks the send');
 await q('update private.outreach_volunteer_coordinator_routes set enabled=true where id=$1',[routing.id]);

 // Time boundary after a blocking route lock, using synthetic clock advancement.
 const expiring=await submit(payload()),expiringRow=await row(expiring.application_id);
 let lease=await rpc('claim',null,null,{application_id:expiring.application_id});
 let begun=await rpc('start',lease.id,lease.lease,{});
 await rpc('result',lease.id,lease.lease,{attempt_id:begun.attempt_id,state:'retry',code:'provider_response_unconfirmed'});
 await due(expiringRow.id);lease=await rpc('claim',null,null,{application_id:expiring.application_id});
 await db.exec('alter table private.outreach_volunteer_coordinator_outbox disable trigger outreach_volunteer_coordinator_frozen');
 await q("update private.outreach_volunteer_coordinator_outbox set first_attempt_at=clock_timestamp()-interval '23 hours'+interval '500 milliseconds' where id=$1",[lease.id]);
 await db.exec('alter table private.outreach_volunteer_coordinator_outbox enable trigger outreach_volunteer_coordinator_frozen');
 await locker.query('begin');
 await locker.query('select id from private.outreach_volunteer_coordinator_routes where id=$1 for update',[routing.id]);
 const deadlineStart=call(blocked,'start',lease.id,lease.lease,{});
 await waitForLock(blocked);await new Promise(resolve=>setTimeout(resolve,650));await locker.query('commit');
 ok((await deadlineStart).state==='held','fresh post-lock clock prevents send after 23-hour idempotency cutoff');
 ok((await row(expiring.application_id)).attempts===1,'expired cutoff never commits another provider attempt');

 const leaseExpiry=await submit(payload()),shortLease=await rpc('claim',null,null,{application_id:leaseExpiry.application_id});
 await q("update private.outreach_volunteer_coordinator_outbox set leased_until=clock_timestamp()+interval '500 milliseconds' where id=$1",[shortLease.id]);
 await locker.query('begin');
 await locker.query('select id from private.outreach_volunteer_coordinator_routes where id=$1 for update',[routing.id]);
 const leaseStart=call(blocked,'start',shortLease.id,shortLease.lease,{}).then(value=>({value}),error=>({error}));
 await waitForLock(blocked);await new Promise(resolve=>setTimeout(resolve,650));await locker.query('commit');
 ok(!!(await leaseStart).error&&(await row(leaseExpiry.application_id)).attempts===0,'lease expiring during route-lock wait cannot start a provider request');

 const stopping=await submit(payload()),stopClaim=await rpc('claim',null,null,{application_id:stopping.application_id});
 await locker.query('begin');
 await locker.query('select id from private.outreach_volunteer_coordinator_routes where id=$1 for update',[routing.id]);
 const stopStart=call(blocked,'start',stopClaim.id,stopClaim.lease,{});
 await waitForLock(blocked);
 await q('update private.outreach_volunteer_coordinator_runtime set enabled=false');
 await locker.query('commit');
 ok((await stopStart).state==='disabled'&&(await row(stopping.application_id)).attempts===0,'runtime stopped while start waits is rechecked before any provider attempt');
 console.log(checks+' native coordinator concurrency and expiry checks passed');
}finally{await db.close()}
