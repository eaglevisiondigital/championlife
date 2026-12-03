// Disposable local database only. Synthetic Auth subjects are fixture identities,
// not issued sessions or hosted account acceptance. No remote URL is accepted.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {randomUUID as uuid} from 'node:crypto';
import {PGlite} from '@electric-sql/pglite';
import {localPostgres} from './local-postgres.mjs';

const read=p=>readFileSync(new URL('../../'+p,import.meta.url),'utf8');
const sql=read('supabase/release/outreach-staff-access-v1-forward-candidate.sql');
import {outreachOperationalOrder as baseline} from './outreach-operational-fixture-order.mjs';
const native=process.env.TEST_NATIVE_PG==='1',db=native?await localPostgres():new PGlite();
const q=(s,p=[])=>db.query(s,p);let checks=0,org,otherOrg,minden,owner;
const ok=(value,message)=>{assert.ok(value,message);checks++;console.log('PASS '+message)};
const denied=async(fn,message)=>{await assert.rejects(fn,e=>e.code==='42501');ok(true,message)};
const rejected=async(fn,message,code)=>{await assert.rejects(fn,code?e=>e.code===code:undefined);ok(true,message)};
async function as(user,role='authenticated',client=db){
 await client.query('reset role');await client.query("select set_config('request.jwt.claim.sub',$1,false)",[user||'']);await client.query('set role '+role);
}
const admin=async(s,p=[])=>{await db.exec('reset role');return q(s,p)};
const access=(action,payload={},organization=org,client=db)=>client.query('select public.outreach_coordinator_access($1,$2,$3) v',[organization,action,payload]).then(r=>r.rows[0].v);
const team=(action,payload={},campaign=minden,client=db)=>client.query('select public.outreach_team_workspace($1,$2,$3) v',[action,campaign,payload]).then(r=>r.rows[0].v);
const volunteer=(action,payload={},client=db)=>client.query('select public.outreach_volunteer_workspace($1,$2) v',[action,payload]).then(r=>r.rows[0].v);
const registration=(action,payload={},campaign=minden,client=db)=>client.query('select public.outreach_registration_workspace($1,$2,$3) v',[action,campaign,payload]).then(r=>r.rows[0].v);
const people=(action,payload)=>q('select public.people_workspace($1,$2,$3) v',[org,action,payload]).then(r=>r.rows[0].v);
const activation=(user,revision=0,extra={})=>({user_id:user,active:true,revision,reason:'Synthetic reviewed outreach coordinator authorization',effective_at:null,expires_at:null,...extra});
async function createStaff(keys=['people.read','outreach.view','outreach.manage','people.export']){
 const user=uuid(),email=user+'@example.test';await admin('insert into auth.users(id,email,email_confirmed_at)values($1,$2,clock_timestamp())',[user,email]);
 await as(owner);
 const person=(await q("insert into public.organization_people(organization_id,first_name,last_name,email,phone)values($1,'Synthetic','Coordinator',$2,null)returning id",[org,email])).rows[0].id;
 await q('select public.set_portal_account_link($1,$2,$3,true,$4,0)',[org,person,email,'Synthetic independently reviewed account identity']);
 await people('assignment',{person_id:person,revision:0,active:true,reason:'Synthetic reviewed staff assignment'});
 for(const permission of keys){const d=await people('detail',{person_id:person});await people('grant',{person_id:person,revision:d.assignment.revision,permission,reason:'Synthetic capability review'});}
 return {user,person,email};
}
async function setGrant(subject,permission,revoke){await as(owner);const d=await people('detail',{person_id:subject.person});await people('grant',{person_id:subject.person,revision:d.assignment.revision,permission,revoke,reason:'Synthetic permission change review'});}
async function optIn(subject,extra={}){await as(owner);const state=await access('get',{user_id:subject.user});return access('set',activation(subject.user,state.revision,extra));}
async function revoke(subject){await as(owner);const state=await access('get',{user_id:subject.user});return access('set',{user_id:subject.user,revision:state.revision,active:false,reason:'Synthetic independent coordinator revocation'});}
const auditCount=()=>admin("select count(*)::int n from public.organization_admin_events where after_state->>'operation'='outreach_coordinator_access'").then(r=>r.rows[0].n);
try{
 await db.exec(read('tools/backend-tests/fixtures/supabase-test-bootstrap.sql'));
 // The production Auth columns are exercised, rather than omitting ban/delete tests.
 await db.exec('alter table auth.users add column banned_until timestamptz,add column deleted_at timestamptz');
 await db.exec(read('supabase/bootstrap/automatic-rls.sql'));
 for(const file of baseline)await db.exec(read('supabase/migrations/'+file));
 await db.exec(read('supabase/release/dream-track-v1-forward-candidate.sql'));
 await db.exec(read('supabase/migrations/20261117190320_outreach_volunteer_applications_v1.sql'));
 await db.exec(read('supabase/migrations/20261117191223_outreach_volunteer_review_list_fix.sql'));
 await db.exec(read('supabase/release/outreach-team-travel-v1-forward-candidate.sql'));
 const existing=(await q("select p.oid,n.nspname||'.'||p.proname signature,pg_get_functiondef(p.oid) definition,p.proacl::text acl,p.proowner from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname in('public','private') and p.prokind='f'")).rows;
 const original=existing.find(x=>x.signature==='private.outreach_verified').definition;
 await db.exec("create or replace function private.outreach_verified(p_user uuid) returns boolean language sql stable security definer set search_path='' as $$select true$$");
 await rejected(()=>db.exec(sql),'drifted prerequisite refuses the complete migration');await db.exec('rollback');await db.exec(original);
 ok(!(await q("select to_regclass('private.outreach_coordinator_grants') v")).rows[0].v,'drift failure leaves no partial coordinator table');
 await db.exec('grant execute on function private.outreach_team_can(uuid,text) to authenticated');
 await rejected(()=>db.exec(sql),'unexpected helper ACL refuses migration');await db.exec('rollback');await db.exec('revoke execute on function private.outreach_team_can(uuid,text) from authenticated');
 await db.exec(sql);
 ok((await q('select count(*)::int n from private.outreach_coordinator_grants')).rows[0].n===0,'migration opts in no account');
 ok((await q('select count(*)::int n from organization_staff_permissions')).rows[0].n===0,'migration creates no staff grants');
 const changed=new Set(['private.outreach_volunteer_can','private.outreach_team_can','private.outreach_team_workspace','private.outreach_admin','private.outreach_registration_can']);
 for(const f of existing){const after=(await q('select pg_get_functiondef(oid) definition,proacl::text acl,proowner from pg_proc where oid=$1',[f.oid])).rows[0];assert.equal(after.acl,f.acl);assert.equal(after.proowner,f.proowner);if(!changed.has(f.signature))assert.equal(after.definition,f.definition);}
 ok(true,'all existing function owners/ACLs and all unrelated function bodies preserved');
 const c=(await q("select id,organization_id from outreach_campaigns where code='minden_la_2026'")).rows[0];minden=c.id;org=c.organization_id;
 otherOrg=(await q('select id from organizations where id<>$1 limit 1',[org])).rows[0].id;owner=uuid();
 await q("insert into auth.users(id,email,email_confirmed_at)values($1,'synthetic-authorizer@example.test',clock_timestamp())",[owner]);
 await q("insert into organization_staff_directory(organization_id,user_id,display_name)values($1,$2,'Synthetic existing owner')",[org,owner]);
 for(const permission of ['staff.manage','people.read','people.create','people.update','people.export','tags.read','tags.manage','portal.manage','outreach.view','outreach.manage'])await q('insert into organization_staff_permissions(organization_id,user_id,permission)values($1,$2,$3)',[org,owner,permission]);
 const coordinator=await createStaff(),unopted=await createStaff(),noExport=await createStaff(['people.read','outreach.view','outreach.manage']);
 await as(coordinator.user);await denied(()=>volunteer('list'),'ordinary paired outreach grants do not acquire volunteer authority without opt-in');await denied(()=>team('members'),'ordinary paired outreach grants do not acquire Team authority without opt-in');
 await denied(()=>access('get',{user_id:unopted.user}),'nonadministrator cannot enumerate opt-in subjects');
 await denied(()=>access('set',activation(unopted.user)),'nonadministrator cannot authorize another subject');
 await rejected(()=>access('context',{user_id:unopted.user}),'self context cannot inspect a supplied target','22023');
 await as(owner);const before=await access('get',{user_id:coordinator.user});
 assert.deepEqual({revision:before.revision,grant:before.grant},{revision:0,grant:null});ok(before.account?.email===coordinator.email&&before.account.person_id===coordinator.person&&before.account.available,'admin lookup exposes only exact reviewed same-org linked account');
 const unlinked=uuid();await admin('insert into auth.users(id,email,email_confirmed_at)values($1,$2,clock_timestamp())',[unlinked,unlinked+'@example.test']);await as(owner);
 ok((await access('get',{user_id:unlinked})).account===null,'unlinked Auth identities have no account metadata in admin lookup');
 await denied(()=>access('set',activation(unlinked)),'verified email alone cannot substitute for reviewed link and staff assignment');
 await denied(()=>access('set',activation(owner)),'administrator cannot change their own coordinator authority');
 let n=await auditCount();await as(owner);
 await rejected(()=>access(null,activation(coordinator.user)),'null action cannot fall through to activation','22023');
 await rejected(()=>access('set',activation(coordinator.user,0,{active:'yes'})),'string active value cannot activate a subject','22023');
 await rejected(()=>access('set',activation(coordinator.user,0,{actor_user_id:owner})),'caller cannot supply an audit actor','22023');
 ok(await auditCount()===n,'invalid requests create no success audit');
 const grant=await optIn(coordinator);ok(grant.revision===1&&grant.grant.active,'reviewed authenticated opt-in succeeds');
 const event=(await admin("select actor_user_id,subject_id,after_state from organization_admin_events where after_state->>'operation'='outreach_coordinator_access' order by created_at desc limit 1")).rows[0];
 ok(event.actor_user_id===owner&&event.subject_id===coordinator.person&&event.after_state.updated_by===owner,'authorization audit is attributed to actual fixture actor and canonical person');
 await as(owner);await rejected(()=>access('set',activation(coordinator.user,0)),'stale activation revision cannot overwrite reviewed authorization','40001');
 await optIn(noExport);
 await as(coordinator.user);ok((await access('context')).can_volunteer_review,'self context reports effective reviewed volunteer access');
 ok((await volunteer('list')).received===0,'coordinator opens actual P0 volunteer RPC without staff.manage');
 const ctx=await team('context');ok(ctx.application_review_allowed&&ctx.capabilities.length===6,'Minden Team context exposes application review and full explicitly exportable capabilities');
 const leg=(await team('leg_save',{label:'Synthetic outbound',itinerary_confirmed:false})).id;
 const vehicle=(await team('vehicle_save',{label:'Synthetic van',vehicle_type:'Van',total_capacity:3,passenger_capacity:2})).id;ok(!!vehicle,'coordinator can make an audited travel management change');
 ok((await team('csv',{leg_id:leg})).csv.startsWith('Name,'),'coordinator with people.export can export the scoped manifest');
 const history=(await admin('select actor_user_id from outreach_team_history where subject_id=$1',[vehicle])).rows[0];ok(history.actor_user_id===coordinator.user,'operational history retains the actual coordinator actor');
 await as(noExport.user);ok((await team('context')).capabilities.includes('travel.manage'),'manager without export still manages travel');
 await denied(()=>team('csv',{leg_id:leg}),'people.export remains separately required for organization coordinator export');
 await as(unopted.user);await denied(()=>volunteer('list'),'another existing broad-grant account remains unaffected after someone else opts in');
 await as(coordinator.user);await denied(()=>q("select public.set_staff_access($1,$2,null,'Synthetic',array['staff.manage'],0)",[org,unopted.user]),'coordinator cannot change staff permissions');
 await denied(()=>q("select public.outreach_registration_workspace('assignments',$1,'{}')",[minden]),'coordinator gets no campaign permission administration');
 await denied(()=>q("select public.outreach_partner_workspace($1,'list','{}')",[org]),'actual financial outreach intake remains denied to the nonfinancial coordinator');
 ok(!(await q('select public.staff_workspace_context() v')).rows[0].v.grants.some(g=>g.permission.startsWith('finance.')||g.permission==='staff.manage'),'opt-in projects no finance or permission-administration grants');
 const future=uuid(),foreign=uuid();await admin("insert into outreach_campaigns(id,organization_id,code,name,city,country,timezone,status)values($1,$2,'synthetic_future_access','Synthetic future','Synthetic','US','America/Chicago','approved'),($3,$4,'synthetic_foreign_access','Synthetic foreign','Synthetic','US','America/Chicago','approved')",[future,org,foreign,otherOrg]);
 await as(coordinator.user);ok(Array.isArray(await team('members',{},future)),'opt-in applies to future campaigns of the exact organization');await denied(()=>team('members',{},foreign),'same account cannot cross into another organization');
 ok((await team('context',{},future)).application_review_allowed===false,'baseline Minden-only application adapter excludes the future campaign');
 await admin('insert into outreach_volunteer_settings(campaign_id,event_date) values($1,current_date),($2,current_date)',[future,foreign]);
 const futureApplication=uuid(),foreignApplication=uuid();
 for(const [campaign,organization,id] of [[future,org,futureApplication],[foreign,otherOrg,foreignApplication]]){
  await admin("insert into outreach_volunteer_applications(id,campaign_id,organization_id,request_key,request_snapshot,first_name,last_name,email) values($1,$2,$3,$4,'{}','Synthetic','Applicant',$5)",[id,campaign,organization,uuid(),id+'@example.test']);
  await admin("insert into private.outreach_volunteer_mail(application_id,payload) values($1,'{}')",[id]);
 }
 await db.exec(read('supabase/release/outreach-volunteer-campaign-scope-forward-candidate.sql'));
 await as(coordinator.user);
 assert.deepEqual(new Set((await volunteer('campaigns')).map(c=>c.id)),new Set([minden,future]));
 ok(true,'volunteer picker lists only configured campaigns in the reviewed organization');
 ok((await volunteer('list')).campaign_id===minden,'legacy volunteer links retain Minden scope');
 const futureList=await volunteer('list',{campaign_id:future});
 ok(futureList.received===1&&futureList.applications[0].id===futureApplication&&!futureList.intake_control_available,'explicit campaign selects only its own volunteer applications and controls');
 ok((await team('context',{},future)).application_review_allowed===true,'Team context enables review for a configured same-organization campaign');
 await denied(()=>volunteer('list',{campaign_id:foreign}),'foreign configured volunteer campaign remains out of scope');
 await denied(()=>volunteer('detail',{campaign_id:future,id:foreignApplication}),'foreign applicant ID cannot cross the selected campaign');
 await denied(()=>volunteer('review',{campaign_id:minden,id:futureApplication,status:'under_review',revision:1}),'same-organization application cannot be reviewed from the wrong campaign');
 await denied(()=>volunteer('settings',{campaign_id:future,enabled:true,revision:1}),'an unpublished public volunteer route cannot be enabled');
 await denied(()=>volunteer('mail_authorize',{campaign_id:future,id:futureApplication}),'Minden confirmation sender cannot be used on a different campaign');
 ok((await volunteer('review',{campaign_id:future,id:futureApplication,status:'under_review',revision:1})).status==='under_review','review updates only the selected campaign application');
 await as(unopted.user);
 ok((await volunteer('campaigns')).length===0,'unopted staff see no volunteer campaign metadata');
 await as(coordinator.user);
 const regContext=await registration('context',{},future);ok(regContext.admin===true&&regContext.can_manage_access===false,'coordinator can configure campaigns while permission administration stays unavailable');
 ok(regContext.capabilities.includes('registration.export'),'registration export reflects the separate people.export grant');
 ok((await registration('configure',{revision:0,public_slug:'synthetic-coordinator-future',enabled:false,address_required:false,waiver_required:false,household_limit:6,instructions:'Synthetic reviewed operational configuration'},future)).saved,'coordinator can save actual campaign settings without creating campaign-admin or staff.manage grants');
 await as(noExport.user);await denied(()=>registration('csv',{},future),'new coordinator administration cannot bypass registration export permission');
 await as(unopted.user);await denied(()=>registration('context',{},future),'unopted broad-grant subject gains no campaign configuration authority');
 await as(coordinator.user);await denied(()=>registration('context',{},foreign),'coordinator campaign configuration stays in the exact organization');
 await setGrant(coordinator,'outreach.manage',true);await as(coordinator.user);
 ok((await team('context')).capabilities.join(',')==='team.view,travel.view','outreach.view retains only Team/Travel viewing when manage is removed');
 await denied(()=>volunteer('list'),'volunteer combined read/write workspace still requires manage');await denied(()=>team('vehicle_save',{label:'Denied',vehicle_type:'Van',total_capacity:2,passenger_capacity:1}),'view permission cannot mutate travel');await denied(()=>team('csv',{leg_id:leg}),'export cannot bypass removed management permission');
 ok((await registration('context',{},future)).admin===false,'revoked outreach.manage removes campaign configuration authority');await denied(()=>registration('configure',{revision:1},future),'outreach viewer cannot configure a campaign');
 await setGrant(coordinator,'outreach.manage',false);await setGrant(coordinator,'outreach.view',true);await as(coordinator.user);await denied(()=>team('members'),'manage alone cannot bypass missing view dependency');await setGrant(coordinator,'outreach.view',false);
 const stateCases=[
  ['inactive staff',"update organization_staff_directory set active=false where organization_id=$1 and user_id=$2","update organization_staff_directory set active=true where organization_id=$1 and user_id=$2"],
  ['future staff',"update organization_staff_directory set effective_at=clock_timestamp()+interval '1 day' where organization_id=$1 and user_id=$2","update organization_staff_directory set effective_at=clock_timestamp()-interval '1 minute' where organization_id=$1 and user_id=$2"],
  ['expired staff',"update organization_staff_directory set expires_at=clock_timestamp()-interval '1 second',effective_at=clock_timestamp()-interval '1 minute' where organization_id=$1 and user_id=$2","update organization_staff_directory set expires_at=null where organization_id=$1 and user_id=$2"],
  ['revoked portal link',"update portal_account_links set active=false where organization_id=$1 and user_id=$2","update portal_account_links set active=true where organization_id=$1 and user_id=$2"],
  ['missing canonical staff link',"update organization_staff_directory set person_id=null where organization_id=$1 and user_id=$2","update organization_staff_directory set person_id=(select person_id from private.outreach_coordinator_grants where organization_id=$1 and user_id=$2) where organization_id=$1 and user_id=$2"],
  ['banned account',"update auth.users set banned_until=clock_timestamp()+interval '1 day' where id=$2 and $1::uuid is not null","update auth.users set banned_until=null where id=$2 and $1::uuid is not null"],
  ['deleted account',"update auth.users set deleted_at=clock_timestamp() where id=$2 and $1::uuid is not null","update auth.users set deleted_at=null where id=$2 and $1::uuid is not null"],
  ['unverified account',"update auth.users set email_confirmed_at=null where id=$2 and $1::uuid is not null","update auth.users set email_confirmed_at=clock_timestamp() where id=$2 and $1::uuid is not null"],
  ['anonymous account',"update auth.users set is_anonymous=true where id=$2 and $1::uuid is not null","update auth.users set is_anonymous=false where id=$2 and $1::uuid is not null"],
  ['future opt-in',"update private.outreach_coordinator_grants set effective_at=clock_timestamp()+interval '1 day' where organization_id=$1 and user_id=$2","update private.outreach_coordinator_grants set effective_at=clock_timestamp()-interval '1 minute' where organization_id=$1 and user_id=$2"],
  ['expired opt-in',"update private.outreach_coordinator_grants set expires_at=clock_timestamp()-interval '1 second' where organization_id=$1 and user_id=$2","update private.outreach_coordinator_grants set expires_at=null where organization_id=$1 and user_id=$2"],
  ['future view grant',"update organization_staff_permissions set effective_at=clock_timestamp()+interval '1 day' where organization_id=$1 and user_id=$2 and permission='outreach.view'","update organization_staff_permissions set effective_at=clock_timestamp()-interval '1 minute' where organization_id=$1 and user_id=$2 and permission='outreach.view'"],
  ['expired manage grant',"update organization_staff_permissions set expires_at=clock_timestamp()-interval '1 second',effective_at=clock_timestamp()-interval '1 minute' where organization_id=$1 and user_id=$2 and permission='outreach.manage'","update organization_staff_permissions set expires_at=null where organization_id=$1 and user_id=$2 and permission='outreach.manage'"]
 ];
 for(const [label,disable,restore]of stateCases){await admin(disable,[org,coordinator.user]);await as(coordinator.user);await denied(()=>volunteer('list'),label+' immediately denies P0 review in unchanged fixture identity');await denied(()=>team('vehicle_save',{label:'Denied state',vehicle_type:'Van',total_capacity:2,passenger_capacity:1}),label+' denies Team/Travel mutation');await admin(restore,[org,coordinator.user]);}
 await as(owner);const department=(await q("insert into organization_departments(organization_id,name)values($1,'Synthetic department') returning id",[org])).rows[0].id;await admin("update organization_staff_permissions set department_ids=array[$3::uuid] where organization_id=$1 and user_id=$2 and permission='outreach.view'",[org,coordinator.user,department]);await as(coordinator.user);await denied(()=>volunteer('list'),'department grant cannot become organization-wide coordinator scope');await denied(()=>team('members'),'department grant does not expose all-city Team data');await admin("update organization_staff_permissions set department_ids=null where organization_id=$1 and user_id=$2 and permission='outreach.view'",[org,coordinator.user]);
 await admin('update portal_account_links set active=false where organization_id=$1 and user_id=$2',[org,coordinator.user]);const revoked=await revoke(coordinator);ok(revoked.grant.active===false,'administrator can revoke after target portal link is gone');await admin('update portal_account_links set active=true where organization_id=$1 and user_id=$2',[org,coordinator.user]);await optIn(coordinator);
 await as(owner);ok((await team('context')).capabilities.length===6&&(await volunteer('list')).received===0,'existing owner access remains intact without coordinator opt-in');
 // Preserve explicit per-campaign rights, including the prior export contract.
 await admin("insert into outreach_campaign_assignments(campaign_id,user_id,role_key,capabilities,reason)values($1,$2,'internal_team',array['view','travel.view','travel.export'],'Synthetic independent campaign grant')",[minden,unopted.user]);await as(unopted.user);ok((await team('csv',{leg_id:leg})).csv.startsWith('Name,'),'existing explicit per-campaign export path is retained');await denied(()=>team('members'),'per-campaign travel rights do not become Team rights');
 await setGrant(unopted,'people.export',true);await admin("insert into outreach_campaign_admins(organization_id,user_id,capability,reason)values($1,$2,'manage','Synthetic existing explicit campaign administrator')",[org,unopted.user]);await as(unopted.user);ok(typeof(await registration('csv',{},future)).csv==='string','existing explicit campaign administrator export contract is preserved without coordinator opt-in or people.export');
 for(const role of ['authenticated','anon','service_role']){await as(coordinator.user,role);await denied(()=>q('select * from private.outreach_coordinator_grants'),'no raw coordinator-table access for '+role);await denied(()=>q('select private.outreach_coordinator_now($1,$2)',[org,coordinator.user]),'private coordinator helper is not callable by '+role);}
 await as(null,'anon');await denied(()=>access('context'),'anonymous clients cannot call coordinator RPC');
 await admin('select 1');ok((await q("select relrowsecurity from pg_class where oid='private.outreach_coordinator_grants'::regclass")).rows[0].relrowsecurity,'new private authority table has RLS');
 if(native){
  async function waitBlocked(client){for(let i=0;i<150;i++){if((await q("select wait_event_type='Lock' blocked from pg_stat_activity where pid=$1",[client.processID])).rows[0]?.blocked)return;await new Promise(r=>setTimeout(r,10));}assert.fail('independent request never reached a lock');}
  async function blockedOperation(label,kind,change){
   await optIn(coordinator);await admin('select 1');
   const holder=await db.connect(),waiter=await db.connect();let released=false;
   try{
    const settings=(await q('select revision,enabled from outreach_volunteer_settings where campaign_id=$1',[minden])).rows[0];
    const before=(await q('select (select count(*) from outreach_team_history)::int team,(select count(*) from outreach_campaign_audit)::int campaign,(select count(*) from outreach_registration_settings)::int registration_settings')).rows[0];
    await holder.query('begin');await holder.query(kind==='volunteer'?'select campaign_id from outreach_volunteer_settings where campaign_id=$1 for update':'select id from outreach_campaigns where id=$1 for update',[minden]);
    await as(coordinator.user,'authenticated',waiter);
    const attempt=(kind==='volunteer'?volunteer('settings',{revision:settings.revision,enabled:!settings.enabled},waiter):kind==='registration'?registration('configure',{revision:0,public_slug:'synthetic-denied-config',enabled:false,household_limit:6},minden,waiter):team('vehicle_save',{label,vehicle_type:'Van',total_capacity:2,passenger_capacity:1},minden,waiter)).then(v=>({v}),e=>({e}));
    await waitBlocked(waiter);ok(true,label+': authorized independent RPC observed waiting');
    await change();await admin('select 1');await holder.query('commit');released=true;
    const result=await attempt;ok(result.e?.code==='42501',label+': post-lock current authorization rejects request');
    assert.deepEqual((await q('select revision,enabled from outreach_volunteer_settings where campaign_id=$1',[minden])).rows[0],settings);
    assert.deepEqual((await q('select (select count(*) from outreach_team_history)::int team,(select count(*) from outreach_campaign_audit)::int campaign,(select count(*) from outreach_registration_settings)::int registration_settings')).rows[0],before);
    ok((await q('select count(*)::int n from outreach_team_vehicles where label=$1',[label])).rows[0].n===0,label+': denied request changes no settings, vehicle or success history');
   }finally{if(!released)await holder.query('rollback').catch(()=>{});await holder.end();await waiter.end();}
  }
  await blockedOperation('Synthetic opt-in revoke','volunteer',()=>revoke(coordinator));
  await blockedOperation('Synthetic campaign configuration revoke','registration',()=>revoke(coordinator));
  await blockedOperation('Synthetic linked-account revoke','volunteer',()=>admin('update portal_account_links set active=false where organization_id=$1 and user_id=$2',[org,coordinator.user]));await admin('update portal_account_links set active=true where organization_id=$1 and user_id=$2',[org,coordinator.user]);
  await blockedOperation('Synthetic outreach grant revoke','team',()=>setGrant(coordinator,'outreach.manage',true));await setGrant(coordinator,'outreach.manage',false);
  await blockedOperation('Synthetic wall-clock opt-in expiry','team',async()=>{await admin("update private.outreach_coordinator_grants set expires_at=clock_timestamp()+interval '200 milliseconds' where organization_id=$1 and user_id=$2",[org,coordinator.user]);for(let i=0;i<100;i++){if((await q('select clock_timestamp()>expires_at expired from private.outreach_coordinator_grants where organization_id=$1 and user_id=$2',[org,coordinator.user])).rows[0].expired)return;await new Promise(r=>setTimeout(r,10));}assert.fail('fixture did not expire');});
  await admin('update private.outreach_coordinator_grants set expires_at=null where organization_id=$1 and user_id=$2',[org,coordinator.user]);
  const concurrent=await createStaff(),clients=await Promise.all([db.connect(),db.connect()]);
  try{for(const client of clients)await as(owner,'authenticated',client);const attempts=await Promise.all(clients.map(client=>access('set',activation(concurrent.user),org,client).then(v=>({v}),e=>({e}))));ok(attempts.filter(x=>x.v?.revision===1).length===1&&attempts.filter(x=>x.e?.code==='40001').length===1,'two concurrent first activations produce one authorization and one stale-revision refusal');}finally{for(const client of clients)await client.end();}
  const actorWait=await createStaff(),holder=await db.connect(),waiter=await db.connect();let released=false;
  try{await admin('select 1');await holder.query('begin');await holder.query('select pg_advisory_xact_lock(hashtextextended($1::text,0))',[org]);await as(owner,'authenticated',waiter);const attempt=access('set',activation(actorWait.user),org,waiter).then(v=>({v}),e=>({e}));await waitBlocked(waiter);await admin("update organization_staff_permissions set revoked_at=clock_timestamp() where organization_id=$1 and user_id=$2 and permission='staff.manage'",[org,owner]);await holder.query('commit');released=true;ok((await attempt).e?.code==='42501','revoked authorizer cannot activate a coordinator after the organization lock');ok((await q('select count(*)::int n from private.outreach_coordinator_grants where user_id=$1',[actorWait.user])).rows[0].n===0,'revoked authorizer leaves no opt-in record');}finally{if(!released)await holder.query('rollback').catch(()=>{});await holder.end();await waiter.end();}
  await admin("update organization_staff_permissions set revoked_at=null where organization_id=$1 and user_id=$2 and permission='staff.manage'",[org,owner]);
 }
 await admin('select 1');await rejected(()=>db.exec(sql),'already-installed candidate refuses replay');await db.exec('rollback');
 console.log(`${checks} outreach coordinator authorization checks passed (${native?'native PostgreSQL including independent-session races':'PGlite; concurrency not run'}).`);
}finally{await db.close();}
