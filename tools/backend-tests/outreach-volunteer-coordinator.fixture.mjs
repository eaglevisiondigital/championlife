// Entirely local synthetic fixtures. No provider requests or hosted credentials.
import {PGlite} from '@electric-sql/pglite';
import {readFileSync} from 'node:fs';
import {randomUUID as uuid} from 'node:crypto';
import {localPostgres} from './local-postgres.mjs';
import {outreachOperationalOrder as migrationOrder} from './outreach-operational-fixture-order.mjs';
const read=path=>readFileSync(new URL('../../'+path,import.meta.url),'utf8');
export const coordinatorSql=read('supabase/release/outreach-volunteer-coordinator-v1-forward-candidate.sql');
export async function coordinatorFixture(native=process.env.TEST_NATIVE_PG==='1'){
 const db=native?await localPostgres():new PGlite(),q=(sql,args=[])=>db.query(sql,args);
 try{
  await db.exec(read('tools/backend-tests/fixtures/supabase-test-bootstrap.sql'));
  await db.exec(read('supabase/bootstrap/automatic-rls.sql'));
  for(const migration of migrationOrder)await db.exec(read('supabase/migrations/'+migration));
  await db.exec(read('supabase/release/dream-track-v1-forward-candidate.sql'));
  await db.exec(read('supabase/migrations/20261117190320_outreach_volunteer_applications_v1.sql'));
  await db.exec(read('supabase/migrations/20261117191223_outreach_volunteer_review_list_fix.sql'));
  await db.exec('alter table auth.users add column banned_until timestamptz, add column deleted_at timestamptz');
  const campaign=(await q("select id,organization_id from outreach_campaigns where code='minden_la_2026'")).rows[0];
  await q('update outreach_volunteer_settings set enabled=true where campaign_id=$1',[campaign.id]);
  const as=async(role='postgres')=>db.exec('reset role;set role '+role);
  const payload=extra=>({request_key:uuid(),first_name:'Synthetic',last_name:'Volunteer',email:uuid()+'@example.test',phone:'555-555-0123',attendance:'Yes',rv_experience:'No',travel_choice:'drive_self',passenger_names:'Synthetic passenger',additional_information:'Synthetic private application details',...extra});
  const submit=async p=>{await as('service_role');try{return(await q('select outreach_volunteer_gateway($1,$2) value',[p,'c'.repeat(64)])).rows[0].value}finally{await as()}};
  const historical=await submit(payload({email:'historical@example.test'}));
  const oldFunctions=(await q("select p.oid,pg_get_functiondef(p.oid) definition from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname in ('private','public') and p.proname like 'outreach_volunteer_%'")).rows;
  await db.exec(coordinatorSql);
  const user=uuid(),unverified=uuid();
  await q("insert into auth.users(id,email,email_confirmed_at) values($1,'coordinator@example.test',now()),($2,'unverified@example.test',null)",[user,unverified]);
  const route=async(extra={})=>(await q('insert into private.outreach_volunteer_coordinator_routes(organization_id,recipient_user_id,recipient_email,approval_reference,enabled) values($1,$2,$3,$4,$5) returning *',[
   extra.organization_id??campaign.organization_id,extra.user??user,extra.email??'coordinator@example.test',extra.reference??'Synthetic owner instruction, local test only',extra.enabled??true
  ])).rows[0];
  const rpc=async(action,id=null,lease=null,data={})=>{await as('service_role');try{return(await q('select outreach_volunteer_coordinator_delivery($1,$2,$3,$4) value',[action,id,lease,action==='authorize'?{project_url:'https://abcdefghijklmnopqrst.supabase.co',...data}:data])).rows[0].value}finally{await as()}};
  const row=async application=>(await q('select * from private.outreach_volunteer_coordinator_outbox where application_id=$1',[application])).rows[0];
  const due=async id=>q("update private.outreach_volunteer_coordinator_outbox set next_attempt_at=clock_timestamp()-interval '1 minute',leased_until=null where id=$1",[id]);
  return {db,q,as,campaign,payload,submit,historical,oldFunctions,user,unverified,route,rpc,row,due};
 }catch(error){await db.close();throw error}
}
