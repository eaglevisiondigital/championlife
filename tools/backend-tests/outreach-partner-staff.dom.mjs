import{JSDOM}from'jsdom';import{readFileSync}from'node:fs';import assert from'node:assert/strict';
const read=p=>readFileSync(new URL('../../assets/js/'+p,import.meta.url),'utf8');
const shell='<main class="partner-workspace"><div class="partner-workspace-intro"><h1>Outreach Partner Review</h1></div><div id="outreach-intakes"></div></main>';
const dom=new JSDOM(shell,{url:'https://preview.example/staff-outreach-partners.html',runScripts:'outside-only'}),w=dom.window;
let user={id:'staff'},callback,linked=false,task=false,revision=1;const calls=[];
w.confirm=()=>true;w.ChampionLifeAuth={getUser:async()=>user,getSession:async()=>user?{user}:null,client:{auth:{onAuthStateChange:f=>callback=f},rpc:async(name,p)=>{calls.push({name,p});if(name==='staff_workspace_context')return{data:{organizations:[{id:'org',name:'SowGo'}],grants:['finance.read','outreach.view','outreach.manage','people.read','people.create','people.update','followup.read','followup.manage'].map(permission=>({organization_id:'org',permission}))}};
if(name==='people_workspace')return{data:[{id:'person',first_name:'Reviewed',last_name:'Contact',email:'test@example.test'}]};
if(p.p_action==='list')return{data:[{id:'intake',first_name:'<script>bad</script>',last_name:'Synthetic',email:'test@example.test',phone:'5555551234',source_site:'sowgo',submitted_at:new Date().toISOString(),status:linked?'linked':'new',commitment_amount:25,commitment_frequency:'Monthly'}]};
if(p.p_action==='detail')return{data:{id:'intake',revision,status:linked?'linked':'new',raw_submission:{'first-name':'Synthetic',email:'test@example.test'},source_site:'sowgo',source_path:'/outreach-partner.html',person_id:linked?'person':null,followup_task_id:task?'task':null,history:[]}};
if(p.p_action==='create_contact')return{status:400,data:null,error:{code:'P0001',message:'Possible existing contact; search and review before linking'}};
if(p.p_action==='link')linked=true;if(p.p_action==='followup')task=true;revision++;return{data:{saved:true}}}}};
w.eval(read('outreach-staff-common.js'));w.eval(read('staff-outreach-partners.js'));const tick=()=>new Promise(r=>setTimeout(r,10)),click=async t=>{const b=[...w.document.querySelectorAll('button')].find(b=>b.textContent===t);assert(b,'button '+t);b.click();await tick()};await tick();assert(!w.document.querySelector('.partner-workspace').classList.contains('is-denied'));assert(w.document.querySelector('.partner-workspace-intro'));assert(!w.document.querySelector('script'));assert(w.document.body.textContent.includes('<script>bad</script>'));await click('Review Intake');await click('Create Contact After Review');assert.equal(calls.filter(x=>x.p?.p_action==='create_contact').length,1);assert.equal(linked,false);assert(w.document.body.textContent.includes('Possible existing contact found.'));assert(w.document.body.textContent.includes('Review the matching person and link this intake to the correct existing contact instead of creating a duplicate.'));assert(!w.document.body.textContent.includes('Unable to load Outreach Partner Intakes.'));assert(w.document.querySelector('.partner-workspace-notice[role="alert"]'));assert([...w.document.querySelectorAll('button')].some(b=>b.textContent==='Search People'));await click('Search People');await click('Link Reviewed Contact');assert(linked);await click('Create Follow-Up Task');assert(task);assert(calls.some(x=>x.p?.p_action==='link'&&x.p.p_data.person_id==='person'));assert(w.document.querySelector('a[href="staff-people.html?person=person&org=org"]'));user=null;callback('SIGNED_OUT',null);await tick();assert(!w.document.body.textContent.includes('test@example.test'));assert(w.document.body.textContent.includes('Sign In'));assert(!w.document.querySelector('.partner-workspace').classList.contains('is-denied'));dom.window.close();console.log('PASS possible-match guidance, no duplicate creation, reviewed linking, unchanged authorized shell and sign-out clearing');

// Exercise real navigation with Supabase-shaped HTTP responses, not permission changes.
async function denialHarness({initial, noGrant=false,query=''}={}) {
 const dom=new JSDOM(shell,{url:'https://preview.example/staff-outreach-partners.html'+query,runScripts:'outside-only'}),w=dom.window;
 let session={user:{id:'synthetic-staff'}},authChanged;
 const calls=[],responses=new Map(Object.entries(initial||{}));
 const record={id:'synthetic-intake',first_name:'Protected',last_name:'Applicant',email:'protected@example.test',phone:'5555550100',submitted_at:'2026-10-04T12:00:00Z',source_site:'sowgo',status:'new',commitment_amount:25,commitment_frequency:'Monthly'};
 const detail={...record,revision:1,raw_submission:{'first-name':'Protected',email:record.email,'address-line-1':'Private test address'},source_path:'/outreach-partner.html',person_id:'synthetic-person',history:[{action:'reviewed',occurred_at:record.submitted_at}]};
 w.ChampionLifeAuth={getUser:async()=>session?.user,getSession:async()=>session,client:{auth:{onAuthStateChange:fn=>authChanged=fn},rpc:async(name,args)=>{
  const action=name==='staff_workspace_context'?'context':args.p_action;calls.push(action);
  if(responses.has(action))return await responses.get(action)(args.p_data);
  if(action==='context')return {status:200,data:{organizations:[{id:'org',name:'SowGo'}],grants:noGrant?[]:['finance.read','outreach.view','outreach.manage','people.read'].map(permission=>({organization_id:'org',permission}))}};
  return {status:200,data:action==='list'?[record]:detail};
 }}};
 w.eval(read('outreach-staff-common.js'));w.eval(read('staff-outreach-partners.js'));await tick();
 const root=w.document.querySelector('#outreach-intakes');
 function button(label){const result=[...root.querySelectorAll('button')].find(b=>b.textContent===label);assert(result,label);return result}
 async function click(label){button(label).click();await tick()}
 const deny=code=>({status:code,data:null,error:{code:code===403?'42501':'PGRST301',message:'PRIVATE backend RPC outreach_partner_workspace outreach.view synthetic-intake',details:'private response body',hint:'internal permission details'}});
 function assertDenied(code){
  const text=root.textContent;
  assert(!text.includes('Loading'),text);
  for(const secret of ['protected@example.test','Private test address','Protected Applicant','PRIVATE','outreach_partner_workspace','outreach.view','synthetic-intake','42501','PGRST301'])assert(!text.includes(secret),secret+' leaked');
  assert.equal(root.querySelectorAll('button,select,input,article').length,0,'protected controls/state cleared');
  assert(root.querySelector('[role="alert"]'));
  if(code===403){const panel=root.querySelector('.partner-access-denied'),cta=panel?.querySelector('.partner-access-denied__cta');assert(panel,'branded denied panel');assert(root.closest('.partner-workspace').classList.contains('is-denied'));assert.equal(panel.querySelector('img').getAttribute('src'),'assets/images/logo-gold.png');assert.equal(panel.querySelector('img').getAttribute('alt'),'Champion Life');assert.equal(panel.querySelector('.partner-access-denied__eyebrow').textContent,'Staff Access');assert.equal(panel.querySelector('h2').textContent,'Outreach Partner Access Removed');assert(text.includes('Your access to Outreach Partner Intakes is no longer available.'));assert(text.includes('If you believe you should still have access, contact an administrator.'));assert.equal(cta.textContent,'Return to Staff Home');assert.equal(cta.getAttribute('href'),'staff-people.html');}
  else{assert(!root.closest('.partner-workspace').classList.contains('is-denied'));assert(!root.querySelector('.partner-access-denied'));assert(text.includes('Your session has expired. Sign in to continue.'));assert.equal(root.querySelector('a').getAttribute('href'),'discipleship-login.html?next=%2Fstaff-outreach-partners.html');}
 }
 return {dom,w,root,calls,responses,record,detail,button,click,deny,assertDenied,expire:()=>session=null,signOut:()=>{session=null;authChanged('SIGNED_OUT',null)}};
}
let scenarios=0;
for(const code of [401,403]) {
 // Initial load and a fresh reload both remain denied, without retry loops.
 for(let reload=0;reload<2;reload++){
  const h=await denialHarness({initial:{list:()=>({status:code,data:null,error:{message:'PRIVATE raw response'}})}});
  h.assertDenied(code);assert.deepEqual(h.calls,['context','list']);h.dom.window.close();scenarios++;
 }
 const h=await denialHarness();h.responses.set('detail',()=>h.deny(code));await h.click('Review Intake');h.assertDenied(code);h.dom.window.close();scenarios++;
 const back=await denialHarness();await back.click('Review Intake');assert(back.root.textContent.includes('Private test address'));
 const oldDetail=back.button('Mark Reviewed');back.responses.set('list',()=>back.deny(code));await back.click('Back to Intakes');back.assertDenied(code);
 const count=back.calls.length;oldDetail.click();await tick();assert.equal(back.calls.length,count,'detached protected actions cannot reuse revoked state');back.assertDenied(code);back.dom.window.close();scenarios++;
}
// No session uses the existing sign-in route without sending an intake request.
{
 const h=await denialHarness();await h.click('Review Intake');h.expire();const count=h.calls.length;await h.click('Back to Intakes');h.assertDenied(401);assert.equal(h.calls.length,count);h.dom.window.close();scenarios++;
}
// A context refreshed after revocation has no usable grants: same access-removed UX.
{
 const h=await denialHarness({noGrant:true});h.assertDenied(403);assert.deepEqual(h.calls,['context']);h.dom.window.close();scenarios++;
}
// Revocation during another pending request cannot repopulate cleared detail/state.
{
 const h=await denialHarness();await h.click('Review Intake');let finish;
 h.responses.set('review',()=>new Promise(resolve=>finish=resolve));h.button('Mark Reviewed').click();await tick();
 h.responses.set('list',()=>h.deny(403));await h.click('Back to Intakes');h.assertDenied(403);
 const count=h.calls.length;finish({status:200,data:{saved:true}});await tick();assert.equal(h.calls.length,count,'late action cannot trigger a detail reload');h.assertDenied(403);h.dom.window.close();scenarios++;
}
// A late denied response from an obsolete view must not replace a newer authorized view.
{
 const h=await denialHarness();await h.click('Review Intake');let finish;
 h.responses.set('review',()=>new Promise(resolve=>finish=resolve));h.button('Mark Reviewed').click();await tick();await h.click('Back to Intakes');
 finish(h.deny(403));await tick();assert(h.root.textContent.includes('Protected Applicant'));assert(!h.root.textContent.includes('no longer available'));h.dom.window.close();scenarios++;
}
// Non-auth failures also stop loading without displaying raw backend response details.
{
 const h=await denialHarness();h.responses.set('detail',()=>h.deny(500));await h.click('Review Intake');assert(h.root.textContent.includes('Unable to load Outreach Partner Intakes. Please try again.'));assert(!h.root.textContent.includes('PRIVATE'));assert(!h.root.textContent.includes('Loading'));h.dom.window.close();scenarios++;
}
// The possible-match signature is mapped only for create_contact, never another action.
{
 const h=await denialHarness();h.responses.set('detail',()=>({status:400,data:null,error:{code:'P0001',message:'Possible existing contact; search and review before linking'}}));await h.click('Review Intake');assert(h.root.textContent.includes('Unable to load Outreach Partner Intakes. Please try again.'));assert(!h.root.textContent.includes('Possible existing contact found.'));assert(!h.root.textContent.includes('P0001'));h.dom.window.close();scenarios++;
}
console.log(`PASS ${scenarios} staff denial scenarios: initial/reload list, detail, revoked Back, stale controls/requests, expired session, missing grants and safe errors`);

{
 const h=await denialHarness({query:'?view=financial'});
 assert.equal(h.w.document.querySelector('h1').textContent,'Financial Outreach Review');
 assert.equal(h.root.querySelector('h2').textContent,'Intended commitment: $25 · Monthly');
 assert.equal(h.root.querySelector('h2 + p').textContent,'Protected Applicant');
 await h.click('Review Intake');
 assert.match(h.root.textContent,/Private test address/);
 assert.deepEqual(h.calls,['context','list','detail']);
 h.dom.window.close();
 const denied=await denialHarness({query:'?view=financial',noGrant:true});
 denied.assertDenied(403);
 assert.deepEqual(denied.calls,['context']);
 denied.dom.window.close();
 console.log('PASS financial presentation uses the same intake detail and rejects missing grants');
}

for(const count of [0,1,50,51,100]){
 const rows=Array.from({length:count},(_,i)=>({
  id:String(i+1), first_name:'Applicant',last_name:String(i+1),email:'synthetic@example.test',phone:'5555550100',
  submitted_at:'2026-12-20T18:00:00Z',source_site:'champion_life',status:'new',followup_status:'in_progress',
  commitment_amount:25,commitment_frequency:'Monthly'
 }));
 const h=await denialHarness({initial:{list:({offset})=>({data:rows.slice(offset,offset+50)})}});
 const pager=()=>[...h.root.querySelectorAll('button')].map(el=>el.textContent).filter(text=>['Previous','Next'].includes(text));
 assert.equal(h.root.querySelectorAll('article').length,Math.min(count,50));
 assert.deepEqual(pager(),count>50?['Next']:[]);
 if(count===0){
  assert.match(h.root.querySelector('[role=status].staff-empty').textContent,/No outreach partner intakes/);
  assert.equal(h.root.querySelectorAll('button').length,0);
 }else{
  assert.match(h.root.textContent,/Champion Life · Dec 20, 2026/);
  assert.match(h.root.textContent,/In progress/);
  assert.doesNotMatch(h.root.textContent,/in_progress|champion_life|2026-12-20T/);
 }
 if(count>50){
  await h.click('Next');
  assert.equal(h.root.querySelector('h2').textContent,'Applicant 51');
  assert.deepEqual(pager(),['Previous']);
  await h.click('Previous');
  assert.equal(h.root.querySelector('h2').textContent,'Applicant 1');
 }
 h.dom.window.close();
 console.log('PASS partner review pagination for '+count+' intakes');
}
