/* Reviewed outreach onboarding. All authority remains in authenticated server RPCs. */
(() => {
 'use strict';
 const root=document.getElementById('staff-outreach-access'),auth=window.ChampionLifeAuth;
 if(!root)return;
 const permissions=['people.read','people.create','people.update','people.export','households.read','households.manage','followup.read','followup.manage','registrations.view','registrations.manage','outreach.view','outreach.manage'];
 const administratorKeys=['staff.manage','people.read','people.create','tags.read','portal.manage',...permissions];
 const normalize=value=>String(value||'').trim().toLowerCase();
 const el=(tag,text,attrs={})=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;for(const[k,v]of Object.entries(attrs))n.setAttribute(k,v);return n};
 let generation=0,user,organizations=[],grants=[],org,status,results,form,busy=false;
 const signIn=()=>el('a','Sign In as an Administrator',{href:'discipleship-login.html?next=%2Fstaff-outreach-access.html'});
 const owns=(id,key)=>grants.some(g=>g.organization_id===id&&g.permission===key&&!g.department_ids);
 const canAdmin=id=>administratorKeys.every(key=>owns(id,key));
 function stop(message){generation++;busy=false;root.replaceChildren(el('p',message,{role:'alert'}),signIn())}
 async function request(run,stamp=generation){
  const session=await auth?.getSession();
  if(stamp!==generation)throw Object.assign(Error('Account changed.'),{stale:true});
  if(!session||session.user.id!==user?.id){stop('Your administrator session has ended. Sign in again before making changes.');throw Object.assign(Error('Sign in required.'),{stale:true})}
  const response=await run();
  if(stamp!==generation)throw Object.assign(Error('Account changed.'),{stale:true});
  if(response.error){
   if(response.status===401||response.status===403||response.error.code==='42501'){
    stop('Your administrator access is no longer available. Any completed steps remain saved; review the current state before continuing.');
    throw Object.assign(Error('Access denied.'),{stale:true});
   }
   throw Error(response.error.code==='40001'?'This record changed. Search again and review its current state.':'The request did not complete. Some steps may already be saved. Search again before retrying.');
  }
  return response.data;
 }
 const rpc=(name,args,stamp)=>request(()=>auth.client.rpc(name,args),stamp);
 const people=(action,payload,stamp)=>rpc('people_workspace',{p_org:org,p_action:action,p_payload:payload},stamp);
 const coordinator=(action,payload,stamp)=>rpc('outreach_coordinator_access',{p_org:org,p_action:action,p_payload:payload},stamp);
 async function refresh(stamp){const ctx=await rpc('staff_workspace_context',{},stamp);grants=ctx.grants||[];if(!canAdmin(org)){stop('This setup requires an administrator who can manage staff, review account links and delegate the listed outreach permissions.');throw Object.assign(Error('Administrator access required.'),{stale:true})}}
 function field(label,type,name,attrs={}){const l=el('label',label),input=el(type==='textarea'?'textarea':'input',null,{name,...(type==='textarea'?{rows:'3'}:{type}),...attrs});l.append(input);return{label:l,input}}
 function button(label,run){const b=el('button',label,{type:'button',class:'staff-action'});b.onclick=async()=>{if(busy)return;busy=true;b.disabled=true;const stamp=generation;try{await run(stamp)}catch(error){if(!error.stale&&stamp===generation&&status?.isConnected)status.textContent=error.message}finally{if(stamp===generation){busy=false;b.disabled=false}}};return b}
 function lockForm(locked){for(const input of form.querySelectorAll('input,select'))input.disabled=locked}
 async function linkFor(personId,stamp){return request(()=>auth.client.from('portal_account_links').select('id,person_id,user_id,active,revision').eq('organization_id',org).eq('person_id',personId).maybeSingle(),stamp)}
 function activeGrant(g){const at=Date.now();return !g.revoked_at&&new Date(g.effective_at).getTime()<=at&&(!g.expires_at||new Date(g.expires_at).getTime()>at)}
 async function activate(review,person,reason,stamp){
  lockForm(true);results.replaceChildren();status.textContent='Saving the reviewed outreach setup…';
  try{
   await refresh(stamp);
   let selected=person;
   if(!selected){
    // A fresh server search prevents a stale empty search from creating a duplicate.
    const matches=await people('list',{search:review.email,page:0},stamp);
    if(matches.length)throw Error('A possible existing person was found. Search again and select the reviewed record.');
    selected=await request(()=>auth.client.from('organization_people').insert({organization_id:org,first_name:review.firstName,last_name:review.lastName,email:review.email,phone:null}).select('id,first_name,last_name,email').single(),stamp);
   }
   if(!selected?.id||normalize(selected.email)!==review.email)throw Error('The selected person no longer matches the reviewed email. Search again.');
   const currentPerson=(await people('detail',{person_id:selected.id},stamp)).person;
   if(!currentPerson||currentPerson.id!==selected.id||normalize(currentPerson.email)!==review.email||currentPerson.first_name!==selected.first_name||currentPerson.last_name!==selected.last_name)throw Error('The person’s name or email changed after review. Search again before linking or granting access.');
   selected=currentPerson;
   let link=await linkFor(selected.id,stamp);
   if(!link){
    await rpc('set_portal_account_link',{p_org:org,p_person:selected.id,p_email:review.email,p_active:true,p_note:reason,p_revision:0},stamp);
    link=await linkFor(selected.id,stamp);
   }
   if(!link?.active||!link.user_id)throw Error('An active reviewed account link is required. An existing inactive link needs administrator review before continuing.');
   const current=await coordinator('get',{user_id:link.user_id},stamp);
   if(!current?.account?.available||!current.account.verified||current.account.person_id!==selected.id||normalize(current.account.email)!==review.email)throw Error('The linked verified account does not match the reviewed person and email. No outreach access was activated.');
   if(link.user_id===user.id)throw Error('You cannot change your own access through this setup.');
   let detail=await people('detail',{person_id:selected.id},stamp);
   if(!detail.can_manage_staff)throw Error('The selected account is not eligible for this staff setup.');
   if((detail.grants||[]).some(g=>!g.revoked_at&&(g.permission==='staff.manage'||g.permission.startsWith('finance.'))))throw Error('This account already has separately managed administrator or financial permissions. Review its existing access before using this setup.');
   if(detail.assignment?.expires_at||(detail.assignment&&new Date(detail.assignment.effective_at)>new Date()))throw Error('This staff assignment has scheduled dates. Preserve those dates through its existing administrator workflow.');
   if((detail.grants||[]).some(g=>permissions.includes(g.permission)&&!g.revoked_at&&(g.department_ids||g.expires_at||g.template_id||new Date(g.effective_at)>new Date())))throw Error('An existing outreach permission has a department, date or role-template scope. Review its scope before broadening access.');
   if(current.grant?.expires_at||(current.grant&&new Date(current.grant.effective_at)>new Date()))throw Error('The coordinator assignment has scheduled dates. Review them before changing access.');
   if(!detail.assignment?.active){
    await people('assignment',{person_id:selected.id,active:true,revision:detail.assignment?.revision||0,reason},stamp);
    detail=await people('detail',{person_id:selected.id},stamp);
   }
   for(const permission of permissions){
    const existing=(detail.grants||[]).find(g=>g.permission===permission&&!g.revoked_at);
    if(existing&&(existing.department_ids||existing.expires_at||existing.template_id||new Date(existing.effective_at)>new Date()))throw Error('An existing outreach permission has a department, date or role-template scope. Review its scope before broadening access.');
    if(existing&&activeGrant(existing))continue;
    await people('grant',{person_id:selected.id,permission,revision:detail.assignment.revision,reason},stamp);
    detail=await people('detail',{person_id:selected.id},stamp);
   }
   const before=await coordinator('get',{user_id:link.user_id},stamp);
   if(before.grant?.expires_at||(before.grant&&new Date(before.grant.effective_at)>new Date()))throw Error('The coordinator assignment has scheduled dates. Review them before changing access.');
   if(!before.grant?.active)await coordinator('set',{user_id:link.user_id,active:true,revision:before.revision,reason,effective_at:null,expires_at:null},stamp);
   const after=await coordinator('get',{user_id:link.user_id},stamp);
   detail=await people('detail',{person_id:selected.id},stamp);
   if(!after.grant?.active||!after.account?.available||normalize(after.account.email)!==review.email||!detail.assignment?.active||!permissions.every(key=>(detail.grants||[]).some(g=>g.permission===key&&activeGrant(g)&&!g.department_ids)))throw Error('The final access check did not pass. Review the saved steps before continuing.');
   status.textContent='Outreach access is configured. The staff member can now sign in to verify their workspace.';
   results.append(el('h2',`${selected.first_name} ${selected.last_name}`),el('p',review.email),el('p','Access covers outreach operations for the selected organization, including its current and future campaigns. Application email routing is verified separately.'),el('a','Open Volunteer Applications',{href:'staff-outreach-volunteers.html'}));
  }finally{if(stamp===generation)lockForm(false)}
 }
 function reviewPerson(review,person){
  results.replaceChildren();
  const panel=el('section',null,{class:'outreach-access-review'});
  panel.append(el('h2','Review Outreach Access'),el('p',`${review.firstName} ${review.lastName} · ${review.email}`),el('p',`Organization: ${organizations.find(o=>o.id===org)?.name||''}`));
  if(person)panel.append(el('p',`Selected person: ${person.first_name} ${person.last_name} · ${person.email}`));
  else panel.append(el('p','A new person record will be created and linked to the existing verified sign-in account.'));
  const ul=el('ul');for(const label of['Volunteer applications and review','Event registration, check-in and exports','Outreach team and travel coordination','Outreach contacts, households and follow-up'])ul.append(el('li',label));panel.append(ul,el('p','This setup grants no giving, financial-record or permission-administration access. Access continues until an administrator revokes it.'));
  const check=field('I have reviewed this person and verified that this email belongs to them.','checkbox','identity-reviewed');check.label.className='outreach-access-check';check.label.prepend(check.input);
  const note=field('Identity Review and Access Reason','textarea','verification-note',{minlength:'10',maxlength:'500',required:''});
  panel.append(check.label,note.label);
  const actions=el('div',null,{class:'outreach-access-actions'});actions.append(button('Activate Reviewed Outreach Access',async stamp=>{if(!check.input.checked||note.input.value.trim().length<10){status.textContent='Confirm the reviewed identity and enter a reason of at least 10 characters.';return}await activate(review,person,note.input.value.trim(),stamp)}),button('Back to Search',async()=>{results.replaceChildren();status.textContent='Review the name and email, then search again.'}));panel.append(actions);results.append(panel);
 }
 async function boot(){
  const stamp=++generation;busy=false;root.replaceChildren();
  try{
   user=await auth?.getUser();if(stamp!==generation)return;
   if(!user){root.append(signIn());return}
   status=el('p','Checking your administrator access…',{role:'status'});results=el('div');root.append(status);
   const ctx=await rpc('staff_workspace_context',{},stamp);grants=ctx.grants||[];organizations=(ctx.organizations||[]).filter(o=>canAdmin(o.id));
   if(!organizations.length){stop('This setup requires an administrator who can manage staff, review account links and delegate the listed outreach permissions.');return}
   form=el('form',null,{class:'outreach-access-form'});const orgLabel=el('label','Organization'),select=el('select',null,{name:'organization'});for(const o of organizations)select.append(el('option',o.name,{value:o.id}));org=select.value;orgLabel.append(select);
   const first=field('First Name','text','first_name',{maxlength:'100',autocomplete:'off',required:''}),last=field('Last Name','text','last_name',{maxlength:'100',autocomplete:'off',required:''}),email=field('Verified Sign-In Email','email','email',{maxlength:'254',autocomplete:'off',required:''});
   const names=el('div',null,{class:'outreach-access-fields'});names.append(first.label,last.label);form.append(orgLabel,names,email.label);
   const search=el('button','Search Existing People',{type:'submit',class:'staff-action'});form.append(search);
   const changed=()=>{generation++;busy=false;search.disabled=false;results.replaceChildren();status.textContent='Search again after changing the reviewed identity.'};select.onchange=()=>{org=select.value;changed()};for(const input of[first.input,last.input,email.input])input.addEventListener('input',changed);
   form.onsubmit=async event=>{
    event.preventDefault();if(busy||!form.reportValidity())return;busy=true;search.disabled=true;const at=generation;results.replaceChildren();
    try{await refresh(at);const review={firstName:first.input.value.trim(),lastName:last.input.value.trim(),email:normalize(email.input.value)};
     if(!review.firstName||!review.lastName)throw Error('Enter the reviewed first and last name.');
     status.textContent='Checking for existing people…';const rows=await people('list',{search:review.email,page:0},at);if(at!==generation)return;
     if(!rows.length){status.textContent='No matching people were found. Review the identity before creating a linked staff record.';reviewPerson(review,null)}
     else{status.textContent='Select the existing person only after reviewing the name and exact email. No records are merged automatically.';for(const person of rows){const card=el('section',null,{class:'outreach-access-review'});card.append(el('h2',`${person.first_name} ${person.last_name}`),el('p',person.email||'No Email'));if(normalize(person.email)===review.email)card.append(button('Review This Person',async()=>reviewPerson(review,person)));else card.append(el('p','The email does not match exactly.'));results.append(card)}}
    }catch(error){if(!error.stale&&at===generation)status.textContent=error.message}finally{if(at===generation){busy=false;search.disabled=false}}
   };
   root.append(form,results);status.textContent='Choose the outreach organization and enter the staff member’s reviewed name and verified email.';
  }catch(error){if(!error.stale&&stamp===generation)root.replaceChildren(el('p','Administrator setup is unavailable. Refresh and sign in again.',{role:'alert'}),signIn())}
 }
 auth?.client?.auth?.onAuthStateChange((_event,session)=>{if(session?.user?.id!==user?.id){generation++;root.replaceChildren();setTimeout(boot,0)}});
 window.addEventListener('pagehide',()=>{generation++;root.replaceChildren()});
 window.addEventListener('pageshow',event=>{if(event.persisted){root.replaceChildren();location.reload()}});
 boot();
})();
