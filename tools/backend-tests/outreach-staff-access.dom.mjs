import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
import {diskInventory,readOutreachCoordinatorCandidate} from './nmi-integration-inventory.mjs';
const candidate=readOutreachCoordinatorCandidate(diskInventory(new URL('../../',import.meta.url)).read,{tenantPreview:true,memberRenewal:true});
const tick=()=>new Promise(resolve=>setTimeout(resolve,10));let checks=0;
const ok=(v,m)=>{assert.ok(v,m);checks++;console.log('PASS '+m)};
async function fixture({keys=['people.read','outreach.view','outreach.manage'],opted=true,scope=null,responseOrg=null,delay=false,error=false}={}){
 const dom=new JSDOM('<a id="financial-outreach-link" hidden>Financial</a><a id="dream-track-staff-link" hidden>Dream Track</a><a id="volunteer-staff-link" hidden>Volunteer Applications</a><main id="outreach-people"></main>',{url:'https://preview.example/staff-people.html?org=org-a',runScripts:'outside-only'});
 const w=dom.window,state={user:{id:'synthetic-user'},keys:[...keys],opted,callback:null,calls:[],release:null};
 const context=()=>({organizations:[{id:'org-a',name:'Synthetic A'},{id:'org-b',name:'Synthetic B'}],grants:['org-a','org-b'].flatMap(organization_id=>state.keys.map(permission=>({organization_id,permission,department_ids:permission.startsWith('outreach.')?scope:null})))});
 const client={auth:{onAuthStateChange(fn){state.callback=fn}},async rpc(name,args){
  state.calls.push({name,args});
  if(name==='staff_workspace_context')return{data:context()};
  if(name==='outreach_coordinator_access'){
   assert.deepEqual(JSON.parse(JSON.stringify(args.p_payload)),{});assert.equal(args.p_action,'context');
   if(delay&&args.p_org==='org-a')await new Promise(resolve=>state.release=resolve);
   if(error)return{error:{code:'PGRST202'},status:404};
   return{data:{organization_id:responseOrg||args.p_org,coordinator_active:state.opted&&args.p_org==='org-a',can_volunteer_review:state.opted&&args.p_org==='org-a'}};
  }
  if(name==='people_workspace')return{data:[]};
  throw Error('Unexpected fixture RPC '+name);
 }};
 w.ChampionLifeAuth={client,getUser:async()=>state.user,getSession:async()=>state.user?{user:state.user}:null};
 w.eval(candidate['assets/js/outreach-staff-common.js'].toString('utf8'));w.eval(candidate['assets/js/outreach-people.js'].toString('utf8'));await tick();await tick();
 const link=w.document.getElementById('volunteer-staff-link');
 return{w,state,link,close:()=>w.close()};
}
for(const [label,options,visible]of [
 ['reviewed coordinator',{opted:true},true],
 ['paired grants without explicit opt-in',{opted:false},false],
 ['view-only role',{keys:['people.read','outreach.view']},false],
 ['manage-only role',{keys:['people.read','outreach.manage']},false],
 ['department-scoped role',{scope:['synthetic-department']},false],
 ['different-organization response',{responseOrg:'org-b'},false],
 ['unavailable optional authorization RPC',{error:true},false],
 ['existing owner',{keys:['people.read','staff.manage'],opted:false},true]
]){
 const f=await fixture(options);try{
  ok(f.link.hidden===!visible,label+' has correct Volunteer Applications navigation');
  ok(f.w.document.getElementById('financial-outreach-link').hidden&&f.w.document.getElementById('dream-track-staff-link').hidden,label+' acquires no financial or course navigation');
  if(label==='existing owner')ok(!f.state.calls.some(x=>x.name==='outreach_coordinator_access'),'existing owner navigation needs no new opt-in');
 }finally{f.close()}
}
{
 const f=await fixture();try{
  const select=f.w.document.querySelector('select[aria-label="Organization"]');select.value='org-b';select.dispatchEvent(new f.w.Event('change'));
  ok(f.link.hidden,'organization switch clears prior opt-in before asynchronous checks');await tick();await tick();ok(f.link.hidden,'different organization does not inherit coordinator navigation');
 }finally{f.close()}
}
{
 const f=await fixture({delay:true});try{
  ok(f.link.hidden&&typeof f.state.release==='function','pending opt-in lookup does not display coordinator navigation');
  const select=f.w.document.querySelector('select[aria-label="Organization"]');select.value='org-b';select.dispatchEvent(new f.w.Event('change'));await tick();f.state.release();await tick();await tick();
  ok(f.link.hidden,'late prior-organization response cannot restore coordinator navigation');
 }finally{f.close()}
}
{
 const f=await fixture({delay:true});try{
  f.state.user=null;f.state.callback('SIGNED_OUT',null);ok(f.link.hidden,'sign-out immediately clears pending coordinator navigation');f.state.release();await tick();await tick();ok(f.link.hidden,'late response cannot restore navigation after sign-out');
 }finally{f.close()}
}
{
 const f=await fixture();try{
  f.state.opted=false;const search=[...f.w.document.querySelectorAll('button')].find(x=>x.textContent==='Search');search.click();await tick();await tick();ok(f.link.hidden,'permission refresh removes a revoked coordinator link');
 }finally{f.close()}
}
console.log(`${checks} outreach coordinator navigation DOM checks passed (synthetic contexts, no hosted session).`);
