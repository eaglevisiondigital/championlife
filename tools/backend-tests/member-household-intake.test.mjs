import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {PGlite} from '@electric-sql/pglite';
import {nmiMigrationOrder} from './migration-order.mjs';
import {localPostgres} from './local-postgres.mjs';

const db = process.env.TEST_NATIVE_PG === '1' ? await localPostgres() : new PGlite();
const root = new URL('../../',import.meta.url);
const q = (sql,args=[]) => db.query(sql,args);
const json = value => JSON.stringify(value);
let count = 0;
function ok(condition,label) {
  assert.ok(condition,label);
  count++;
  console.log('PASS '+label);
}
async function deny(run,code,label) {
  await assert.rejects(run,error=>error.code===code);
  ok(true,label);
}
const id = n => 'fc154100-0000-4000-8000-'+String(n).padStart(12,'0');
async function as(n,role='authenticated') {
  await db.exec('reset role');
  await q("select set_config('request.jwt.claim.sub',$1,false)",[n ? id(n) : '']);
  await db.exec('set role '+role);
}

try {
  await db.exec(readFileSync(new URL('fixtures/supabase-test-bootstrap.sql',import.meta.url),'utf8'));
  await db.exec(readFileSync(new URL('supabase/bootstrap/automatic-rls.sql',root),'utf8'));
  for (const migration of nmiMigrationOrder) {
    await db.exec(readFileSync(new URL('supabase/migrations/'+migration,root),'utf8'));
  }
  const org = (await q("select id from organizations where slug='champion-life'")).rows[0].id;
  const other = (await q("select id from organizations where slug='sowgo'")).rows[0].id;
  const call = async (action,payload={},tenant=org) =>
    (await q('select public.member_household_intake($1,$2,$3) as result',[tenant,action,json(payload)])).rows[0].result;
  const email = n => 'intake'+n+'@example.test';
  for (let n=1;n<=10;n++) {
    await q('insert into auth.users(id,email,email_confirmed_at) values($1,$2,$3)',[id(n),email(n),n===10 ? null : new Date()]);
  }
  for (const n of [1,7,8]) {
    await q("insert into public.organization_staff_directory(organization_id,user_id,display_name) values($1,$2,'Intake tester')",[org,id(n)]);
  }
  for (const key of ['people.read','people.create','people.update','households.read','households.manage']) {
    await q('insert into organization_staff_permissions(organization_id,user_id,permission) values($1,$2,$3)',[org,id(1),key]);
    if(key!=='people.create') {
      await q('insert into organization_staff_permissions(organization_id,user_id,permission) values($1,$2,$3)',[org,id(7),key]);
    }
  }
  const adult = (n,first_name,phone) => ({first_name,last_name:'Example',email:email(n),phone});
  const family = {primary:adult(2,'Taylor','(555) 123-4567'),spouse:adult(3,'Sam','(555) 123-4567'),
    household:{name:'Example household',marital_status:'married',anniversary:'2017-09-08',home_address:'42 Family Lane'},
    manager_choice:'primary',children:[
      {first_name:'Alex',last_name:'Example',birth_date:'2018-05-07',age:8,grade:'3'},
      {first_name:'Jay',last_name:'Example',birth_date:'2020-05-07',age:6,grade:'1'}
    ]};
  await as(0,'anon');
  await deny(()=>call('self_context'),'42501','anonymous member intake RPC denied');
  await as(10);
  await deny(()=>call('self_context'),'42501','unverified account denied');
  await as(4);
  await deny(()=>call('staff_save',family),'42501','verified members have no staff intake authority');
  await deny(()=>call('self_context',{},other),'42501','self intake refuses an unconfigured ministry tenant');
  await as(1);
  ok((await call('staff_context',{},null)).organizations.map(x=>x.id).join()===org,'staff selects only authorized tenant');
  await deny(()=>call('staff_save',family,other),'42501','staff intake denies cross-tenant writes');
  await deny(()=>call('staff_save',{...family,spouse:family.primary}),'22023','spouses must use distinct email addresses');
  await call('staff_save',family);
  await call('staff_save',{primary:adult(6,'Separate','5555551234')});
  await deny(()=>call('staff_save',{primary:adult(9,'New','5555551234')}),'23505',
    'single phone match cannot replace a different recorded email without selecting that person');
  await call('staff_save',{...family,primary:{...family.primary,email:'INTAKE2@EXAMPLE.TEST',phone:'5551234567'},
    children:[{...family.children[0],grade:'4'},family.children[1]]});
  await db.exec('reset role');
  ok((await q('select count(*)::int n from public.organization_people where organization_id=$1',[org])).rows[0].n===5,
    'staff intake deduplicates case/format variations, spouses sharing one phone, and individual kids');
  const person = (await q('select id from public.organization_people where organization_id=$1 and email=$2',[org,email(2)])).rows[0].id;
  await as(1);
  let snapshot = await call('staff_context',{person_id:person});
  ok(snapshot?.children.length===2 && snapshot.children[0].grade==='4'
    && snapshot.household.anniversary==='2017-09-08' && snapshot.household.home_address==='42 Family Lane',
  'staff context reads persisted household and child details');
  await call('staff_save',{person_id:person,primary:family.primary,children:[{
    person_id:snapshot.children[0].person_id,first_name:'Alexis',last_name:'Example',birth_date:'2018-05-08'
  }]});
  snapshot = await call('staff_context',{person_id:person});
  ok(snapshot.children.length===2 && snapshot.children[0].first_name==='Alexis'
    && snapshot.children[0].birth_date==='2018-05-08' && snapshot.children[0].grade==='4',
  'scoped child ID preserves contact and omitted grade across name and birth date edits');
  await as(7);
  await call('staff_save',{person_id:person,primary:family.primary});
  await deny(()=>call('staff_save',{primary:adult(9,'New')}),'42501','update-only staff cannot create a new contact');
  await as(2);
  snapshot = await call('self_context');
  ok(snapshot.has_invitation && snapshot.person===null && snapshot.household===null,
    'separate verified account sees only invitation before accepting');
  await deny(()=>call('self_save',{primary:family.primary}),'22023','invitation requires explicit acceptance');
  await call('self_save',{accept_invitation:true});
  snapshot = await call('self_context');
  ok(snapshot.can_manage && !snapshot.spouse_active && snapshot.spouse.first_name==='Sam' && snapshot.children.length===2,
    'family manager can refresh the linked household');
  await deny(()=>call('self_save',{primary:family.primary,manager_choice:'spouse'}),'22023',
    'active roster alone does not authorize a sole manager handoff');
  await as(3);
  await call('self_save',{accept_invitation:true});
  snapshot = await call('self_context');
  ok(!snapshot.can_manage && snapshot.has_household && snapshot.household===null && snapshot.children.length===0,
    'nonmanager spouse context contains only their own contact');
  await deny(()=>call('self_save',{primary:family.spouse,manager_choice:'primary'}),'42501',
    'nonmanager spouse cannot self-designate or write the household');
  await call('self_save',{primary:{...family.spouse,first_name:'Samuel'}});
  await as(2);
  await deny(()=>call('self_save',{primary:family.primary,spouse:{...family.spouse,first_name:'Overwrite'}}),'23505',
    'manager cannot overwrite the independently linked spouse contact');
  await call('self_save',{primary:family.primary,manager_choice:'both'});
  await as(3);
  snapshot = await call('self_context');
  ok(snapshot.can_manage && snapshot.spouse_active && snapshot.person.first_name==='Samuel' && snapshot.spouse.first_name==='Taylor',
    'designation can promote the other verified spouse without combining accounts');
  await db.exec('reset role');
  ok((await q(
    'select count(*)::int n from public.portal_account_links l join public.organization_people p on p.organization_id=l.organization_id and p.id=l.person_id and p.user_id=l.user_id where l.organization_id=$1 and l.active',
    [org])).rows[0].n===2,'portal links agree with each adult’s distinct authenticated person');
  await as(4);
  await deny(()=>call('self_save',{primary:adult(3,'Attempt')}),'42501','verified users cannot use another account email');
  await deny(()=>call('self_save',{primary:adult(4,'Attempt','(555) 123-4567')}),'23505','shared phone does not authorize claiming an existing household');
  await deny(()=>call('self_save',{primary:adult(4,'Fourth'),spouse:family.spouse,
    household:{marital_status:'married'}}),'23505','self intake cannot attach an established person as spouse');
  await deny(()=>call('self_save',{primary:adult(4,'Fourth'),spouse:adult(5,'Fifth'),
    household:{marital_status:'married'},manager_choice:'spouse'}),'22023',
    'sole manager remains assigned until an invited spouse has accepted');
  await call('self_save',{primary:adult(4,'Fourth'),spouse:adult(5,'Fifth'),
    household:{marital_status:'married'},manager_choice:'both'});
  await db.exec('reset role');
  ok((await q('select count(*)::int n from public.household_members m join public.organization_people p on p.id=m.person_id where not m.active and p.email=$1',
    [email(5)])).rows[0].n===1,'new spouse membership stays pending until verified consent');
  await as(5);
  await call('self_save',{decline_invitation:true});
  ok(!(await call('self_context')).has_invitation,'verified invite recipient can decline to join');
  await call('self_save',{primary:adult(5,'Fifth')});
  const own=(await call('self_context')).household;
  ok(own?.name==='Example Household' && !(await call('self_context')).spouse,
    'declined invitée can complete separate intake without sharing household');
  await as(8);
  await deny(()=>call('staff_context'),'42501','legacy directory alone does not authorize intake');
  await deny(()=>q('select * from private.member_intake_write_context'),'42501','transaction write authorization is private');

  // Reproduce the member save against the deployed definition before applying
  // the isolated release. Both people have independent verified accounts.
  await as(1,'postgres');
  for (let n=11;n<=15;n++) {
    await q('insert into auth.users(id,email,email_confirmed_at) values($1,$2,now())',[id(n),email(n)]);
  }
  for (const n of [11,12]) {
    await q(`insert into public.organization_people(id,organization_id,user_id,first_name,last_name,email)
      values ($1,$2,$3,$4,'Private',$5)`,[id(100+n),org,id(n),n===11?'Jamie':'Samuel',email(n)]);
    await q(`insert into public.portal_account_links(organization_id,user_id,person_id,verification_note)
      values ($1,$2,$3,'Synthetic verified member')`,[org,id(n),id(100+n)]);
  }
  const saving={primary:adult(11,'Jamie','555-867-1000'),spouse:adult(12,'Sam'),
    household:{marital_status:'married',name:'Example Family'},manager_choice:'both',
    children:[{first_name:'Taylor',last_name:'Example',birth_date:'2019-01-12',grade:'2'}]};
  await as(11);
  await assert.rejects(()=>call('self_save',saving),{code:'23505',message:'Spouse details require staff reconciliation'});
  ok(!(await call('self_context')).has_household,'existing spouse match reproduces the original failure and rollback');
  await as(1,'postgres');
  await q(`insert into public.organization_people(organization_id,first_name,last_name,email,phone) values
    ($1,'Imported','Owner',upper($2),null),($1,'Shared','Number',null,'5558671000'),
    ($1,'Imported','Partner',upper($3),null),($1,'First','Duplicate',$4,null),
    ($1,'Second','Duplicate',upper($4),null),($1,'Imported','Recipient',$5,null)`,
    [org,email(11),email(12),email(13),email(15)]);
  const untouched=async()=> (await q(`select p.* from public.organization_people p
    where p.organization_id=$1 and (p.user_id=$2 or p.user_id is null) order by p.id`,[org,id(12)])).rows;
  const before=await untouched();
  await db.exec(readFileSync(new URL('supabase/release/member-intake-self-save-forward-candidate.sql',root),'utf8'));
  await as(11);
  await deny(()=>q('select * from private.member_intake_spouse_requests'),'42501','members cannot list private spouse requests');
  await deny(()=>call('self_save',{...saving,primary:adult(12,'Other')}),'42501','a verified owner cannot substitute another email');
  await deny(()=>call('self_save',{...saving,manager_choice:'spouse'}),'22023','pending spouse cannot be sole manager');
  await deny(()=>call('self_save',{...saving,children:[{...saving.children[0],person_id:person}]}),'42501',
    'a foreign child ID still rolls back the entire household save');
  ok(!(await call('self_context')).has_household,'invalid child did not leave partial details');
  await call('self_save',{...saving,person_id:id(112)});
  const refreshed=await call('self_context');
  const requestId=refreshed.spouse_request_id;
  ok(requestId && refreshed.can_manage && refreshed.manager_choice==='both' && !refreshed.spouse_active
    && refreshed.spouse.first_name==='Sam' && refreshed.spouse.last_name==='Example'
    && refreshed.spouse.phone===null && refreshed.children.length===1 && refreshed.children[0].grade==='2',
    'verified member reloads only submitted spouse values and one child despite duplicate contacts');
  const repeat={...saving,spouse_request_id:requestId,children:refreshed.children};
  await call('self_save',repeat);
  assert.deepEqual(await call('self_context'),refreshed);
  await db.exec('reset role');
  assert.deepEqual((await untouched()).filter(p=>p.id!==refreshed.children[0].person_id),before);
  ok((await q(`select m.person_id from public.household_members m where m.household_id=(
    select household_id from public.household_members where person_id=$1) and m.relationship='adult'`,[id(111)])).rows.length===1,
    'save and repeat use the original verified person and leave every match unmodified and unlinked');
  await as(1);
  await deny(()=>call('staff_save',saving),'23505','staff cannot bypass ambiguous contact matching');
  await as(13);
  await deny(()=>call('self_save',{request_id:requestId,accept_invitation:true}),'40001','a different verified email cannot redeem the request');
  await deny(()=>call('self_save',{primary:adult(13,'Pat')}),'PM001','unlinked duplicate profiles require a separate-profile choice');
  await call('self_save',{primary:adult(13,'Pat'),separate_profile:true});
  ok((await call('self_context')).person.first_name==='Pat','explicit choice saves a private profile without claiming an import');
  await as(12);
  const offer=await call('self_context');
  ok(offer.has_invitation && offer.request_id===requestId && !offer.household && !offer.children && !offer.needs_profile,
    'only the addressed verified spouse gets the invitation and no private household data');
  await deny(()=>call('self_save',{request_id:requestId}),'22023','an invitation alone never counts as consent');
  await as(11);
  await call('self_save',{...repeat,manager_choice:'primary'});
  const updated=(await call('self_context')).spouse_request_id;
  assert.notEqual(updated,requestId);
  await as(12);
  await deny(()=>call('self_save',{request_id:requestId,accept_invitation:true}),'40001','old invitation cannot grant superseded manager rights');
  await call('self_save',{request_id:updated,decline_invitation:true});
  ok(!(await call('self_context')).has_household,'declining makes no household link');
  await as(11);
  await call('self_save',{...saving,manager_choice:'primary'});
  const token=(await call('self_context')).spouse_request_id;
  await as(12);
  await call('self_save',{request_id:token,accept_invitation:true});
  const joined=await call('self_context');
  ok(joined.has_household && !joined.can_manage && joined.person.first_name==='Samuel' && !joined.household,
    'acceptance uses the verified spouse identity without replacing their contact or granting manager rights');
  await as(11);
  ok((await call('self_context')).spouse_active,'the couple is linked only after consent');
  await deny(()=>call('self_save',{...repeat,spouse_request_id:token}),'40001','stale edits cannot overwrite an accepted spouse');
  await as(14);
  const ownFamily={...saving,primary:adult(14,'Reese'),spouse:adult(15,'Riley'),children:[]};
  await call('self_save',ownFamily);
  const pending=(await call('self_context')).spouse_request_id;
  await call('self_save',{primary:ownFamily.primary,spouse_request_id:pending});
  ok(!(await call('self_context')).spouse,'manager can withdraw an unaccepted request in the same form');
  await call('self_save',ownFamily);
  await as(15);
  const firstTime=await call('self_context');
  ok(firstTime.needs_profile,'a verified recipient without a link can enter their own name');
  await call('self_save',{request_id:firstTime.request_id,accept_invitation:true,primary:adult(15,'Rae')});
  const recipient=await call('self_context');
  ok(recipient.has_household && recipient.can_manage && recipient.person.first_name==='Rae',
    'first-time spouse can accept directly using their own profile and the agreed manager choice');
  await db.exec('reset role');
  ok((await q('select count(*)::int n from private.member_intake_write_context')).rows[0].n===0,
    'no private write context remains');
  console.log(count+' member household intake assertions passed');
} finally {
  await db.close();
}
