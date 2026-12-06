import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { JSDOM } from 'jsdom';
import * as bridge from '../../netlify/functions/submission-created.mjs';
import { nmiMigrationOrder as migrations } from './migration-order.mjs';
import { localPostgres } from './local-postgres.mjs';

const read=path=>readFileSync(new URL('../../'+path,import.meta.url),'utf8');
const id=n=>`ad200000-0000-4000-8000-${String(n).padStart(12,'0')}`;
const person=id(1),spouse=id(2),foreign=id(3),manager=id(11),reader=id(12),peopleOnly=id(13);
const baseFields={
 'first-name':'Applicant','last-name':'Fixture',email:' Applicant@Example.test ',phone:'(850) 555-0101',
 'serve-area':'Champion Kids',comments:'Application comment','dream-track-understanding':'on'
};
let sqlCount=0,eventCount=0,uiCount=0;

const db=process.env.TEST_NATIVE_PG==='1'?await localPostgres():new PGlite();
try{
 await db.exec(read('tools/backend-tests/fixtures/supabase-test-bootstrap.sql'));
 await db.exec(read('supabase/bootstrap/automatic-rls.sql'));
 for(const name of migrations)await db.exec(read('supabase/migrations/'+name));

 const q=(sql,args=[])=>db.query(sql,args);
 const [{id:org},{id:other}]=(await q("select id from public.organizations where slug in ('champion-life','sowgo') order by slug")).rows;
 const as=async(role,user='')=>{
  await db.exec('reset role');
  await q("select set_config('request.jwt.claim.sub',$1,false)",[user]);
  await db.exec('set role '+role);
 };
 const record=(key,fields=baseFields)=>q('select public.record_dream_team_application($1,$2)',[key,JSON.stringify(fields)]);
 const app=async(action,payload={},tenant=org)=>(await q('select public.dream_team_applications_workspace($1,$2,$3) as value',[tenant,action,JSON.stringify(payload)])).rows[0].value;
 const check=(actual,expected,message)=>{assert.deepEqual(actual,expected,message);sqlCount++};
 const deny=async(fn,code,message)=>{await assert.rejects(fn,{code},message);sqlCount++};

 await db.exec('alter table public.organization_people disable trigger user');
 for(const [pid,tenant,name,email,phone] of [
  [person,org,'Applicant','applicant@example.test','850-555-0101'],
  [spouse,org,'Spouse','spouse@example.test','850-555-0102'],
  [foreign,other,'Foreign','applicant@example.test','850-555-0101']
 ]){
  await q('insert into private.people(id) values($1)',[pid]);
  await q("insert into public.organization_people(id,human_id,organization_id,first_name,last_name,email,phone) values($1,$1,$2,$3,'Fixture',$4,$5)",[pid,tenant,name,email,phone]);
 }
 for(const [staff,pid] of [[manager,id(21)],[reader,id(22)],[peopleOnly,id(23)]]){
  await q('insert into auth.users(id,email,email_confirmed_at) values($1,$2,now())',[staff,staff+'@example.test']);
  await q('insert into private.people(id) values($1)',[pid]);
  await q("insert into public.organization_people(id,human_id,organization_id,first_name,last_name,user_id) values($1,$1,$2,'Staff','Fixture',$3)",[pid,org,staff]);
  await q("insert into public.portal_account_links(organization_id,person_id,user_id,verification_note) values($1,$2,$3,'Fixture verified')",[org,pid,staff]);
  await q("insert into public.organization_staff_directory(organization_id,person_id,user_id,display_name) values($1,$2,$3,'Staff fixture')",[org,pid,staff]);
  for(const key of [
   'people.read',...(staff!==peopleOnly?['dream_team.application.read']:[]),
   ...(staff===manager?['dream_team.application.manage','dream_team.application.restricted']:[])
  ])await q('insert into public.organization_staff_permissions(organization_id,user_id,permission) values($1,$2,$3)',[org,staff,key]);
 }
 await db.exec('alter table public.organization_people enable trigger user');

 await as('anon');
 await deny(()=>record('anonymous'),'42501','only the event writer can submit');
 await deny(()=>app('list',{person_id:person}),'42501','anonymous access denied');
 await as('authenticated',manager);
 await deny(()=>record('browser'),'42501','even application managers cannot impersonate the event writer');
 await deny(()=>q('select * from private.dream_team_applications'),'42501','raw table access denied');

 await as('service_role');
 await record('linked', {...baseFields,organization_id:other,person_id:foreign});
 await record('linked', {...baseFields,'serve-area':'Ushers'});
 await record('conflict', {...baseFields,phone:'850-555-0102'});
 await record('unmatched', {...baseFields,email:'new@example.test',phone:'850-555-0103'});
 await deny(()=>record('unacknowledged',{...baseFields,'dream-track-understanding':'no'}),'22023','acknowledgement required');
 await deny(()=>record('bad-area',{...baseFields,'serve-area':'unknown'}),'23514','area must be a form choice');

 await as('authenticated',manager);
 const [linked]=await app('list',{person_id:person});
 check(linked.status,'submitted','linked application starts with Submitted status');
 check(linked.serving_area,'Champion Kids','verified event retries retain original choice');
 check((await app('list',{person_id:person})).length,1,'verified event retry is idempotent');
 check(linked.comments,'Application comment','restricted comments visible to explicit reviewer');
 check(await app('list',{person_id:spouse}),[],'one spouse application never appears under the other spouse');
 await deny(()=>app('list',{person_id:foreign},other),'42501','cross-tenant list denied');
 await deny(()=>app('list',{person_id:foreign}),'42501','cross-tenant person lookup denied');
 const pending=await app('pending');
 check(pending.length,2,'conflicting and unfamiliar contacts need staff review');
 const conflict=pending.find(row=>row.email==='applicant@example.test');
 check(Boolean(conflict),true,'conflicting identifiers do not auto-attach to either spouse');
 await deny(()=>app('link',{person_id:foreign,application_id:conflict.id,revision:1}),'42501','cannot link a pending application to a foreign tenant');
 const reviewed=await app('link',{person_id:spouse,application_id:conflict.id,revision:1});
 check(reviewed.person_id,spouse,'authorized staff can attach a reviewed application');
 await deny(()=>app('link',{person_id:person,application_id:conflict.id,revision:2}),'40001','a linked application cannot be reassigned through review');
 check((await app('list',{person_id:spouse})).length,1,'reviewed application visible under chosen person');
 const save={person_id:person,application_id:linked.id,revision:linked.revision,status:'accepted'};
 check((await app('status',save)).status,'accepted','authorized manager can save status');
 await deny(()=>app('status',save),'40001','outdated writes are denied');
 await deny(()=>app('status',{...save,person_id:spouse,revision:2}),'40001','application update is bound to its individual person');

 await as('authenticated',reader);
 const [readOnly]=await app('list',{person_id:person});
 check([readOnly.status,readOnly.comments],['accepted',null],'read permission projects status while restricting comments');
 await deny(()=>app('status',{...save,revision:2}),'42501','application read permission cannot write status');
 await deny(()=>app('pending'),'42501','unlinked intake contact data requires application management');
 await as('authenticated',peopleOnly);
 await deny(()=>app('list',{person_id:person}),'42501','people read alone cannot see applications');

 await db.exec('reset role');
 const stored=(await q('select linked_by,status_changed_by from private.dream_team_applications where id=$1',[linked.id])).rows[0];
 check(stored,{linked_by:null,status_changed_by:manager},'status change stores the authenticated staff actor');
 check((await q('select linked_by from private.dream_team_applications where id=$1',[conflict.id])).rows[0].linked_by,manager,'manual link stores actor');
 await q('update public.portal_account_links set active=false where organization_id=$1 and user_id=$2',[org,manager]);
 await as('authenticated',manager);
 await deny(()=>app('list',{person_id:person}),'42501','revoked portal chain denies applications despite active grants');
}finally{await db.close()}

const savedFetch=globalThis.fetch;
const savedNetlify=globalThis.Netlify;
const calls=[];
const event=(payload,method='POST')=>({httpMethod:method,body:JSON.stringify({payload})});
try{
 globalThis.Netlify={env:{get:key=>({SUPABASE_URL:'https://database.example.test',SUPABASE_SERVICE_ROLE_KEY:'synthetic-key'})[key]}};
 globalThis.fetch=async (url,options)=>{calls.push({url:url.href,options});return {ok:true}};
 assert.deepEqual(Object.keys(bridge),['handler'],'bridge is only the named Netlify submission-created event function');eventCount++;
 assert.equal((await bridge.handler(event({},'GET'))).statusCode,405);eventCount++;
 assert.equal((await bridge.handler(event({form_name:'another-form',data:{'form-name':'dream-team-signup'}}))).statusCode,204);eventCount++;
 assert.equal((await bridge.handler(event({form_name:'dream-team-signup',id:'invalid id',data:{}}))).statusCode,400);eventCount++;
 assert.equal(calls.length,0,'unrelated and malformed events do not reach the database');eventCount++;
 assert.equal((await bridge.handler(event({form_name:'dream-team-signup',id:'verified-netlify-id',data:{...baseFields,organization_id:'foreign',person_id:'other'}}))).statusCode,204);eventCount++;
 assert.equal(calls[0].url,'https://database.example.test/rest/v1/rpc/record_dream_team_application');eventCount++;
 assert.deepEqual(JSON.parse(calls[0].options.body),{p_submission:'verified-netlify-id',p_fields:baseFields});eventCount++;
 globalThis.fetch=async()=>({ok:false,status:503});
 await assert.rejects(()=>bridge.handler(event({form_name:'dream-team-signup',id:'verified-netlify-id',data:baseFields})),/write failed \(503\)/);eventCount++;
}finally{
 globalThis.fetch=savedFetch;
 if(savedNetlify===undefined)delete globalThis.Netlify;else globalThis.Netlify=savedNetlify;
}

const tick=()=>new Promise(resolve=>setTimeout(resolve,15));
const signup=new JSDOM(read('dream-team-signup.html'));
assert.equal(signup.window.document.querySelector('form[name="dream-team-signup"]').getAttribute('data-netlify'),'true','existing Netlify form still used');uiCount++;
signup.window.close();
const staff=new JSDOM(read('staff-people.html'),{url:`https://fixture.example.test/staff-people.html?org=${id(9)}&person=${person}`,runScripts:'outside-only'});
const w=staff.window;
const rpcCalls=[];
const changeUser={};
let status='submitted';
w.ChampionLifeAuth={getUser:async()=>({id:manager}),getSession:async()=>({user:{id:manager}}),client:{
 auth:{onAuthStateChange(callback){changeUser.callback=callback}},
 async rpc(name,params){
  if(name==='staff_workspace_context')return{data:{
   organizations:[{id:id(9),name:'Fixture Church'}],grants:['people.read','dream_team.application.read','dream_team.application.manage'].map(permission=>({organization_id:id(9),permission}))
  }};
  if(name==='people_workspace')return{data:{person:{id:person,first_name:'Applicant',last_name:'Fixture'},relationships:[]}};
  rpcCalls.push([name,structuredClone(params)]);
  if(params.p_action==='status'){status=params.p_payload.status;return{data:{status}}}
  return{data:[{id:id(77),serving_area:'Champion Kids',status,revision:1}]};
 }
}};
w.eval(read('assets/js/outreach-staff-common.js'));
w.eval(read('assets/js/outreach-people.js'));
await tick();
assert.match(w.document.body.textContent,/Dream Team Applications.*Champion Kids.*Submitted/s,'person detail displays application status');uiCount++;
const statusSelect=[...w.document.querySelectorAll('label')].find(label=>label.textContent.startsWith('Application Status')).querySelector('select');
statusSelect.value='in_review';
[...w.document.querySelectorAll('button')].find(b=>b.textContent==='Save Application Status').click();
await tick();
assert.deepEqual(rpcCalls.find(([,params])=>params.p_action==='status'),['dream_team_applications_workspace',{
 p_org:id(9),p_action:'status',p_payload:{person_id:person,application_id:id(77),revision:1,status:'in_review'}
}]);uiCount++;
assert.match(w.document.body.textContent,/Champion Kids.*In review/s,'person detail reflects saved application status');uiCount++;
changeUser.callback('SIGNED_OUT',null);
assert.doesNotMatch(w.document.body.textContent,/Champion Kids/,'sign-out clears application data');uiCount++;
w.close();

console.log(`${sqlCount+eventCount+uiCount} Dream Team application checks passed (${sqlCount} database, ${eventCount} event adapter, ${uiCount} form and staff UI)`);
