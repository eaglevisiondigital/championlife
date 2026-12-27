// Run against the complete migration chain in an isolated, synthetic database.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { nmiMigrationOrder } from './migration-order.mjs';

const read = path => readFileSync(new URL('../../' + path, import.meta.url), 'utf8');
const db = new PGlite();
const query = (sql,args) => db.query(sql,args);
const value = async (sql,args) => (await query(sql,args)).rows[0]?.v;
const deny = action => assert.rejects(action, {code:'42501'});
const as = async (id='',role='authenticated') => {
  await db.exec('reset role');
  await query("select set_config('request.jwt.claim.sub',$1,false)", [id]);
  if (id || role !== 'authenticated') await db.exec('set role ' + role);
};
try {
  await db.exec(read('tools/backend-tests/fixtures/supabase-test-bootstrap.sql'));
  await db.exec(read('supabase/bootstrap/automatic-rls.sql'));
  for (const file of nmiMigrationOrder) await db.exec(read('supabase/migrations/'+file));
  const org = await value("select id v from public.organizations where slug='champion-life'");
  const other = await value("select id v from public.organizations where slug='sowgo'");
  const user = async name => {
    const id=randomUUID();
    await query('insert into auth.users(id,email,email_confirmed_at) values ($1,$2,now())',[id,name+'@example.test']);
    return id;
  };
  const staff = async (name,keys) => {
    const id=await user(name);
    await query('insert into public.organization_staff_directory(organization_id,user_id,display_name) values($1,$2,$3)',[org,id,name]);
    await query('insert into public.organization_staff_permissions(organization_id,user_id,permission) select $1,$2,unnest($3::text[])',[org,id,keys]);
    return id;
  };
  const operator=await staff('operator',await value('select private.staff_permission_keys() v'));
  const admin=await staff('administrator',['staff.manage']);
  const editor=await staff('editor',['people.read','people.update']);
  const reader=await staff('reader',['people.read']);
  const owner=await user('owner-fixture');
  const team=await user('team-fixture');
  const scoped=await staff('scoped',['people.read','people.update','staff.manage']);
  const department=await value("select id v from public.organization_departments where organization_id=$1 and name='Connect'",[org]);
  await query('update public.organization_staff_permissions set department_ids=array[$1::uuid] where user_id=$2',[department,scoped]);
  const accessTag=await value("select tag_id v from private.guest_staff_access_tags where organization_id=$1 and access_key='guest_team'",[org]);
  await as('', 'service_role');
  for (const [profile,name] of [['david-fowler','owner-fixture'],['lynn-breyfogle','team-fixture']]) {
    await query("select public.guest_staff_access($1,'champion-life',$2,$3,null,true)",[profile,name+'@example.test',operator]);
  }
  const first=await value('select public.record_guest_intake($1) v',[{
    requestId:randomUUID(),visitNumber:1,firstName:'Phone',lastName:'Guest',phone:'8505550123',
    street:'12 Test Street',interests:[],wantsPrayer:false,newReturnTokenHash:'a'.repeat(64)
  }]);
  const guest=first.personId;
  await as();
  const staffId=await value('select id v from public.organization_people where organization_id=$1 and user_id=$2',[org,owner]);
  // Reproduce the missing guest tag without modifying any real account.
  await query('delete from public.organization_person_tags where organization_id=$1 and person_id=$2 and tag_id=$3',[org,staffId,accessTag]);
  await query('insert into public.person_department_affiliations(organization_id,person_id,department_id) values($1,$2,$3)',[org,guest,department]);
  const contact=(person=guest,tenant=org)=>value('select public.staff_contact_record($1,$2) v',[tenant,person]);
  const save=(data,changes)=>value('select public.staff_contact_save($1,$2,$3,$4) v',[org,data.id,changes,data.version]);
  const action=(data,kind,request=randomUUID())=>value('select public.staff_guest_action($1,$2,$3,$4,$5) v',[org,data.id,kind,request,data.version]);
  const board=()=>value('select public.guest_flow_dashboard($1) v',[org]);
  const people=(operation,payload)=>value('select public.people_workspace($1,$2,$3) v',[org,operation,payload]);

  await as('', 'anon');
  await deny(()=>contact());
  await as(owner);
  assert.equal((await board()).guests[0].person_id,guest);
  const prior=await contact();
  assert.equal(prior.street,'12 Test Street');
  assert.equal(prior.email,null);
  assert.equal(prior.workflow.can_email,false);
  assert.ok(prior.can_edit_tags && prior.can_edit_notes && prior.can_edit);
  assert.ok(!prior.tag_options.some(tag=>tag.id===accessTag));
  await assert.rejects(()=>action(prior,'resend'),{code:'22023'});
  await deny(()=>contact(guest,other));
  await deny(()=>save(prior,{tag_ids:[accessTag]}));
  for (const invalid of [{organization_id:other},{user_id:operator},{first_name:' '},{last_name:null},
    {phone:'123'},{birthday:'2026-02-31'},{birthday:'2900-01-01'},{email:'invalid'},{street:{}},{notes:'a'.repeat(4001)}]) {
    await assert.rejects(()=>save(prior,invalid),{code:'22023'});
  }
  const tag=prior.tag_options[0];
  const changes={first_name:'New',last_name:'Contact',email:'guest@example.test',phone:'8505550192',
    street:'42 Test Road',city:'Destin',state:'FL',zip:'32541',birthday:'1980-12-10',notes:'Offer a call.',tag_ids:[tag.id]};
  const saved=await save(prior,changes);
  assert.equal(saved.id,guest);
  assert.deepEqual(saved.tags,[tag]);
  for (const [field,expected] of Object.entries(changes)) if(field!=='tag_ids') assert.equal(saved[field],expected);
  assert.deepEqual(await contact(),saved);
  assert.equal((await board()).guests[0].email,changes.email);
  assert.ok(saved.workflow.task?.id);
  assert.ok(saved.workflow.history.some(x=>x.recipient==='guest'&&x.destination===changes.email&&x.state==='pending'));
  await assert.rejects(()=>save(prior,{notes:'Stale'}),{code:'40001'});
  await assert.rejects(()=>action(prior,'resend'),{code:'40001'});
  assert.deepEqual((await save(saved,{tag_ids:[]})).tags,[]);
  const next=await save(await contact(),{tag_ids:[tag.id]});
  assert.deepEqual(next.tags,[tag]);
  const request=randomUUID();
  await action(next,'restart',request);
  await action(next,'restart',request);
  await assert.rejects(()=>action(next,'resend',request),{code:'22023'});
  console.log('PASS full-platform owner fixture without guest tag, both views, validations, tag scope, stale versions and replay');

  await as(admin);
  assert.equal((await board()).guests.length,1);
  assert.equal((await people('list',{search:'New Contact'}))[0].id,guest);
  assert.equal((await people('detail',{person_id:guest})).person.id,guest);
  const edited=await save(await contact(staffId),{phone:'8505550155',notes:'Test note',tag_ids:[tag.id]});
  assert.equal(edited.phone,'8505550155');
  assert.deepEqual(edited.tags,[tag]);
  await deny(()=>action(edited,'restart'));
  await as(reader);
  const readOnly=await contact();
  assert.equal(readOnly.can_edit,false);
  assert.equal(readOnly.workflow,null);
  assert.equal(readOnly.notes,null);
  await deny(()=>save(readOnly,{first_name:'Changed'}));
  await deny(()=>board());
  await deny(()=>action(readOnly,'restart'));
  await as(editor);
  const ordinary=await contact(staffId);
  assert.equal(ordinary.notes,null);
  assert.equal(ordinary.can_edit,true);
  await deny(()=>save(ordinary,{tag_ids:[]}));
  await deny(()=>save(ordinary,{notes:'test'}));
  assert.equal((await save(ordinary,{phone:''})).phone,null);
  await as(scoped);
  await deny(()=>board());
  await deny(()=>contact(staffId));
  assert.equal((await save(await contact(),{city:'Navarre'})).city,'Navarre');
  await as(team);
  assert.equal((await contact()).can_edit,true);
  assert.equal((await contact(staffId)).can_edit,false);
  await as();
  assert.equal(await value('select count(*)::int v from private.contact_write_scope'),0);
  assert.equal(await value('select count(*)::int v from private.guest_flow_staff_actions where id=$1',[request]),1);
  assert.equal(await value("select count(*)::int v from public.organization_people where organization_id=$1 and email='guest@example.test'",[org]),1);
  await query("update auth.users set banned_until=now()+interval '1 hour' where id=$1",[owner]);
  await as(owner);
  await deny(()=>contact());
  await deny(()=>board());
  console.log('PASS untagged manager, read-only staff, scoped edits, guest team, notes privacy, banned account and tenant isolation');
} finally { await db.close(); }
