import {JSDOM} from 'jsdom';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const read=p=>readFileSync(new URL('../../'+p,import.meta.url),'utf8');
const tick=()=>new Promise(r=>setTimeout(r,10));
for(const mode of ['manage','read-only','revoked','signed-out','wrong-org','course-manager']){
 const dom=new JSDOM('<a id="dream-track-staff-link" hidden>Dream Track</a><main id="outreach-people"></main>',{url:'https://preview.example/staff-people.html?org=org-a&person=11111111-1111-4111-8111-111111111111',runScripts:'outside-only'}),w=dom.window;
 let permissions=['people.read','followup.read',...(mode==='read-only'?[]:['followup.manage']),...(mode==='course-manager'?['courses.manage']:[])],writes=[],filters=[],callback;
 const context=()=>({organizations:[{id:'org-a',name:'Synthetic organization'}],grants:permissions.map(permission=>({organization_id:mode==='wrong-org'?'org-b':'org-a',permission,department_ids:null}))});
 let queryResult=[{id:'task-a',title:'Synthetic follow-up',status:'open',due_on:null,revision:2}];
 const client={auth:{onAuthStateChange(fn){callback=fn}},rpc:async(name,p)=>({data:name==='staff_workspace_context'?context():{person:{id:p.p_payload.person_id,first_name:'Synthetic',last_name:'Partner',email:'synthetic@example.test'},relationships:[{relationship:'partner',active:true}]}}),from(table){assert.equal(table,'followup_tasks');const q={select(){return q},eq(k,v){filters.push([k,v]);return q},order(){return q},limit(){return Promise.resolve({data:queryResult})},update(value){writes.push(value);return q},maybeSingle(){return Promise.resolve({data:{id:'task-a'}})}};return q}};
 w.ChampionLifeAuth={client,getUser:async()=>mode==='signed-out'?null:{id:'user-a'},getSession:async()=>({user:{id:'user-a'}})};
 w.eval(read('assets/js/outreach-staff-common.js'));w.eval(read('assets/js/outreach-people.js'));await tick();await tick();
 assert.equal(w.document.querySelector('#dream-track-staff-link').hidden,mode!=='course-manager','DreamTrack navigation follows current organization-wide course authority');
 const button=[...w.document.querySelectorAll('button')].find(b=>b.textContent==='Save Task Status');
 if(['signed-out','wrong-org'].includes(mode)){assert(!w.document.body.textContent.includes('synthetic@example.test'));assert(!button)}
 else {assert(w.document.body.textContent.includes('Synthetic follow-up'));if(mode==='read-only')assert(!button);else{
  if(mode==='revoked')permissions=[];button.click();await tick();await tick();
  assert.equal(writes.length,mode==='revoked'?0:1);if(mode==='revoked'){assert(!w.document.body.textContent.includes('synthetic@example.test'));assert(w.document.querySelector('[role=alert]'))}
  else {assert(filters.some(([k,v])=>k==='organization_id'&&v==='org-a'));assert(filters.some(([k,v])=>k==='revision'&&v===2))}
 }}
 callback?.('SIGNED_OUT',null);assert(!w.document.body.textContent.includes('synthetic@example.test'));assert(w.document.querySelector('#dream-track-staff-link').hidden,'signout removes course navigation authority');w.close();console.log('PASS People/follow-up DOM '+mode);
}

for(const mode of ['card','denied','other-person','other-org','missing-grant','tenant','different-site','late']){
 const person='11111111-1111-4111-8111-111111111111';
 const dom=new JSDOM('<main id="outreach-people"></main>',{
  url:'https://preview.example/staff-people.html?org=org-a&person='+person,runScripts:'outside-only'
 });
 const w=dom.window;
 w.CHAMPION_LIFE_SUPABASE={tenantPreview:mode==='tenant'};
 const context={
  organizations:[{id:'org-a',slug:mode==='different-site'?'sowgo':'champion-life',name:'Synthetic'}],
  grants:(mode==='missing-grant'?['people.read']:['people.read','followup.read'])
   .map(permission=>({organization_id:'org-a',permission,department_ids:null}))
 };
 const submission={
  organization_id:mode==='other-org'?'org-b':'org-a',person_id:mode==='other-person'?'different':person,
  task_id:'task-a',submitted_at:'2026-12-20T13:42:41Z',notes:'DTTEST notes',
  prayer_requested:true,prayer_text:'DTTEST prayer <img src=x>'
 };
 const calls=[];
 let resolveCards;
 const client={
  auth:{onAuthStateChange(){}},
  async rpc(name,args){
   if(name==='staff_workspace_context')return {data:context};
   if(name==='people_workspace')return {data:{person:{id:person,first_name:'DTTEST',last_name:'Guest'}}};
   if(name==='serve_member')return {data:null};
   if(name==='guest_person_cards'){
    calls.push([args.p_org,args.p_person]);
    if(mode==='late')await new Promise(resolve=>{resolveCards=resolve});
    return {data:mode==='denied'?[]:[submission,{...submission,task_id:null,submitted_at:'2026-12-18T15:00:00Z',
     prayer_requested:false,prayer_text:null,notes:'Earlier note'}]};
   }
   throw Error(name);
  },
  from(table){
   assert.equal(table,'followup_tasks');
   return {select(){return this},eq(){return this},order(){return this},limit(){return {data:[
    {id:'task-a',title:'Follow up on a Connection Card',status:'open'},
    {id:'task-b',title:'Unrelated task',status:'open'}
   ]}}};
  }
 };
 w.ChampionLifeAuth={client,getUser:async()=>({id:'user-a'}),getSession:async()=>({user:{id:'user-a'}})};
 w.eval(read('assets/js/outreach-staff-common.js'));
 w.eval(read('assets/js/outreach-people.js'));
 await tick();
 assert.deepEqual(calls,['missing-grant','tenant','different-site'].includes(mode)?[]:[['org-a',person]]);
 if(mode==='late'){
  w.dispatchEvent(new w.Event('pagehide'));
  resolveCards();
  await tick();
 }
 const tasks=[...w.document.querySelectorAll('h4')].map(h=>h.closest('article').textContent);
 if(!['late','missing-grant'].includes(mode))assert.equal(tasks.length,2);
 if(mode==='card'){
  const section=w.document.querySelector('section:not([hidden])');
  for(const value of [section.textContent,tasks[0]]){
   assert.match(value,/Connection Card · Submitted Dec 20, 2026/);
   assert.match(value,/7:42:41/);
   assert(value.includes('DTTEST prayer <img src=x>'));
   assert(value.includes('DTTEST notes'));
  }
  assert(section.textContent.includes('Earlier note'));
  assert(!tasks[0].includes('Earlier note'));
  assert(!tasks[1].includes('DTTEST'));
  assert(!w.document.querySelector('img'));
 }else{
  assert(!w.document.body.textContent.includes('DTTEST prayer'));
  assert(!w.document.body.textContent.includes('DTTEST notes'));
 }
 w.dispatchEvent(new w.Event('pagehide'));
 assert(!w.document.body.textContent.includes('DTTEST prayer'));
 w.close();
 console.log('PASS Connection Card in People '+mode);
}
