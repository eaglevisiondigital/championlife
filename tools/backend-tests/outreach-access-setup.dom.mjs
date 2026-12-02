import {JSDOM} from 'jsdom';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const html=readFileSync(new URL('../../staff-outreach-access.html',import.meta.url),'utf8');
const script=readFileSync(new URL('../../assets/js/staff-outreach-access.js',import.meta.url),'utf8');
const keys=['people.read','people.create','people.update','people.export','households.read','households.manage','followup.read','followup.manage','registrations.view','registrations.manage','outreach.view','outreach.manage'];
const ownerKeys=[...new Set(['staff.manage','tags.read','portal.manage',...keys])];
let checks=0;
const ok=(value,label)=>{assert.ok(value,label);checks++;console.log('PASS '+label)};
const tick=()=>new Promise(resolve=>setTimeout(resolve,0));
async function settle(){for(let i=0;i<5;i++)await tick()}
function fixture({administrator=true,existing=false,wrongAccount=false,failGrant=false,deferSearch=false,stalePerson=false,futureGrant=false}={}){
 const dom=new JSDOM(html,{runScripts:'outside-only',url:'https://championlifefwb.com/staff-outreach-access.html'}),w=dom.window,d=w.document;
 let user={id:'synthetic-admin'},authChanged,link=existing?{id:'link',person_id:'person',user_id:'synthetic-target',active:true,revision:1}:null,assignment=null,grant=null,pendingSearch;
 let targetGrants=futureGrant?[{permission:'outreach.manage',revoked_at:null,department_ids:['synthetic-department'],effective_at:'2099-01-01T00:00:00Z',expires_at:null}]:[];const calls=[],writes=[];const person={id:'person',first_name:'Synthetic',last_name:'Coordinator',email:'coordinator@example.test'};
 const result=data=>({data,error:null,status:200});
 const client={
  auth:{onAuthStateChange(fn){authChanged=fn}},
  async rpc(name,args){
   calls.push({name,args});
   if(name==='staff_workspace_context')return result({organizations:[{id:'org',name:'Synthetic Outreach'}],grants:(administrator?ownerKeys:[]).map(permission=>({organization_id:'org',permission,department_ids:null}))});
   if(name==='people_workspace'){
    if(args.p_action==='list'){
     if(deferSearch){deferSearch=false;return new Promise(resolve=>{pendingSearch=resolve})}
     return result(existing?[person]:[]);
    }
    if(args.p_action==='detail')return result({person:stalePerson?{...person,email:'changed@example.test',first_name:'Changed'}:person,can_manage_staff:true,assignment,grants:targetGrants});
    writes.push({name,action:args.p_action,payload:args.p_payload});
    if(args.p_action==='assignment')assignment={user_id:'synthetic-target',person_id:'person',active:true,revision:1,effective_at:'2026-01-01T00:00:00Z',expires_at:null};
    if(args.p_action==='grant'){
     if(failGrant)return {data:null,error:{code:'503'},status:503};
     targetGrants.push({permission:args.p_payload.permission,revoked_at:null,department_ids:null,effective_at:'2026-01-01T00:00:00Z',expires_at:null});assignment={...assignment,revision:assignment.revision+1};
    }
    return result({saved:true});
   }
   if(name==='set_portal_account_link'){writes.push({name,args});link={id:'link',person_id:'person',user_id:'synthetic-target',active:true,revision:1};return result({id:'link',active:true,revision:1})}
   if(name==='outreach_coordinator_access'){
    if(args.p_action==='set'){writes.push({name,args});grant={active:true,revision:1,effective_at:'2026-01-01T00:00:00Z',expires_at:null}}
    return result({user_id:'synthetic-target',revision:grant?.revision||0,grant,account:link?{person_id:'person',email:wrongAccount?'wrong@example.test':person.email,available:true,verified:true}:null});
   }
   throw Error('Unexpected RPC '+name);
  },
  from(table){
   if(table==='portal_account_links'){const query={select(){return query},eq(){return query},async maybeSingle(){calls.push({table});return result(link)}};return query}
   if(table==='organization_people')return {insert(payload){writes.push({table,payload});return {select(){return {async single(){return result(person)}}}}}};
   throw Error('Unexpected table '+table);
  }
 };
 w.ChampionLifeAuth={getUser:async()=>user,getSession:async()=>user?{user,access_token:'synthetic'}:null,client};
 w.eval(script);
 return {dom,w,d,calls,writes,root:()=>d.getElementById('staff-outreach-access'),getGrant:()=>grant,getTargetGrants:()=>targetGrants,signOut(){user=null;authChanged('SIGNED_OUT',null)},resolveSearch(data){pendingSearch(result(data))}};
}
async function search(f){
 for(const[name,value]of[['first_name','Synthetic'],['last_name','Coordinator'],['email','coordinator@example.test']]){const input=f.d.querySelector(`[name="${name}"]`);input.value=value;input.dispatchEvent(new f.w.Event('input',{bubbles:true}))}
 f.d.querySelector('form').dispatchEvent(new f.w.Event('submit',{bubbles:true,cancelable:true}));await settle();
}
const findButton=(f,label)=>[...f.root().querySelectorAll('button')].find(n=>n.textContent===label);
function approve(f){f.d.querySelector('[name="identity-reviewed"]').checked=true;f.d.querySelector('[name="verification-note"]').value='Synthetic identity reviewed for outreach operations.';findButton(f,'Activate Reviewed Outreach Access').click()}

const noAdmin=fixture({administrator:false});await settle();ok(noAdmin.root().textContent.includes('requires an administrator')&&!noAdmin.d.querySelector('form'),'ordinary account cannot see setup form');ok(noAdmin.writes.length===0&&noAdmin.calls.length===1,'unauthorized presentation performs no contact/link/grant operations');noAdmin.dom.window.close();

const happy=fixture();await settle();await search(happy);ok(happy.writes.length===0,'identity search and review do not mutate access');ok(happy.root().textContent.includes('Review Outreach Access'),'review shown before activation');findButton(happy,'Activate Reviewed Outreach Access').click();await settle();ok(happy.writes.length===0&&happy.root().textContent.includes('Confirm the reviewed identity'),'activation requires explicit identity check and reason');approve(happy);await settle();
ok(happy.root().textContent.includes('Outreach access is configured.'),'successful setup reports only after final reread');
const writes=happy.writes;ok(writes[0].table==='organization_people'&&writes[1].name==='set_portal_account_link'&&writes[2].action==='assignment','contact then reviewed link precede staff assignment');
assert.deepEqual(writes.filter(x=>x.action==='grant').map(x=>x.payload.permission),keys);ok(true,'only twelve enumerated nonfinancial permissions are granted');
ok(writes.at(-1).name==='outreach_coordinator_access'&&writes.at(-1).args.p_action==='set','per-subject coordinator activation is last');
ok(!JSON.stringify(writes).includes('finance.')&&!writes.some(x=>x.payload?.permission==='staff.manage'),'no finance or permission-manager grant');
ok(happy.calls.filter(x=>x.name==='people_workspace'&&x.args.p_action==='list').length===2,'new contact requires fresh duplicate search at activation');
ok(happy.calls.some(x=>x.name==='set_portal_account_link'&&x.args.p_email==='coordinator@example.test'&&x.args.p_revision===0),'verified exact email is linked through guarded RPC');
happy.signOut();await settle();ok(!happy.root().textContent.includes('coordinator@example.test'),'sign out clears reviewed personal data');happy.dom.window.close();

const wrong=fixture({existing:true,wrongAccount:true});await settle();await search(wrong);findButton(wrong,'Review This Person').click();await settle();approve(wrong);await settle();ok(wrong.root().textContent.includes('does not match')&&wrong.writes.length===0,'mismatched existing account cannot receive grants');wrong.dom.window.close();

const stale=fixture({existing:true,stalePerson:true});await settle();await search(stale);findButton(stale,'Review This Person').click();await settle();approve(stale);await settle();ok(stale.root().textContent.includes('changed after review')&&stale.writes.length===0,'changed contact name or email stops linking and grants');stale.dom.window.close();

const future=fixture({existing:true,futureGrant:true});await settle();await search(future);findButton(future,'Review This Person').click();await settle();approve(future);await settle();ok(future.root().textContent.includes('Review its scope')&&future.writes.length===0&&!future.getGrant(),'future department grant is preflighted before any assignment or grant');future.dom.window.close();

const failed=fixture({failGrant:true});await settle();await search(failed);approve(failed);await settle();ok(!failed.getGrant()&&!failed.root().textContent.includes('Outreach access is configured.'),'partial failure never activates coordinator or reports completion');ok(failed.root().textContent.includes('Some steps may already be saved'),'partial failure explains saved state and requires re-review');failed.dom.window.close();

const late=fixture({deferSearch:true});await settle();await search(late);late.signOut();late.resolveSearch([{id:'private',first_name:'STALE PRIVATE',last_name:'PERSON',email:'private@example.test'}]);await settle();ok(!late.root().textContent.includes('STALE PRIVATE')&&!late.root().textContent.includes('private@example.test'),'late search cannot reveal personal data after sign-out');late.dom.window.close();

const changed=fixture({deferSearch:true});await settle();await search(changed);const changedEmail=changed.d.querySelector('[name="email"]');changedEmail.value='changed@example.test';changedEmail.dispatchEvent(new changed.w.Event('input',{bubbles:true}));changed.resolveSearch([{id:'private',first_name:'STALE REVIEW',last_name:'PERSON',email:'coordinator@example.test'}]);await settle();ok(!changed.root().textContent.includes('STALE REVIEW')&&!findButton(changed,'Review This Person'),'identity edit invalidates prior search response and review');changed.dom.window.close();
console.log(`${checks} outreach setup DOM/security checks passed`);
