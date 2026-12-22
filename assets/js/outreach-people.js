(() => {
 'use strict';
 const root=document.getElementById('outreach-people'),auth=window.ChampionLifeAuth,{el}=window.OutreachUI;
 let generation=0,user,org,grants=[],coordinatorContext=null,content,status,page=0;
 const tenantPreview=window.CHAMPION_LIFE_SUPABASE?.tenantPreview===true;
 const financialLink=document.getElementById('financial-outreach-link'),dreamLink=document.getElementById('dream-track-staff-link'),volunteerLink=document.getElementById('volunteer-staff-link');
 const serveTeamsLink=document.getElementById('serve-teams-staff-link');
 const settingsLink=document.getElementById('tenant-settings-link');
 const registrationLink=document.getElementById('people-outreach-link');
 const brand=document.getElementById('people-workspace-brand');
 const legacyOrganization=organization=>['champion-life','sowgo'].includes(organization?.slug);
 const updateNavigation=()=>{
  if(financialLink)financialLink.hidden=tenantPreview||!(can('outreach.view')&&can('finance.read'));
  if(dreamLink)dreamLink.hidden=tenantPreview||!can('courses.manage');
  if(volunteerLink)volunteerLink.hidden=tenantPreview||!(can('staff.manage')||(can('outreach.view')&&can('outreach.manage')&&coordinatorContext?.organization_id===org&&coordinatorContext.can_volunteer_review===true));
  if(serveTeamsLink){
   serveTeamsLink.hidden=!can('staff.manage');
   serveTeamsLink.href=serveTeamsLink.hidden?'serve-teams.html':`serve-teams.html?${new URLSearchParams({org})}`;
  }
 };
 const can=k=>grants.some(g=>g.organization_id===org&&g.permission===k&&!g.department_ids);
 const login=()=>el('a','Sign In to Your Workspace',{href:'discipleship-login.html?next=%2Fstaff-people.html'});
 function renderOrganization(organization,configuration=null){
  if(!brand)return;
  const legacy=legacyOrganization(organization),name=configuration?.name||organization?.name||'Staff Workspace';
  const route='staff-people.html'+(organization?'?'+new URLSearchParams({org:organization.id}):'');
  const color=configuration?.brand_color;
  const showLegacyNavigation=legacy&&!tenantPreview;
  const logo=document.getElementById('people-workspace-logo');
  const brandName=document.getElementById('people-workspace-name');
  brand.href=showLegacyNavigation?'/':route;
  logo.hidden=!legacy;
  brandName.hidden=legacy;
  brandName.textContent=name;
  document.getElementById('people-workspace-link').href=route;
  document.getElementById('people-workspace-topbar').textContent=name;
  document.getElementById('people-workspace-footer').textContent=showLegacyNavigation?'Champion Life · Raise. Reign. Reach.':name;
  document.title='People & Follow-Up · '+name;
  document.querySelectorAll('[data-legacy-people-brand]').forEach(node=>{node.hidden=!showLegacyNavigation;});
  registrationLink.hidden=!showLegacyNavigation;
  settingsLink.hidden=!(tenantPreview&&configuration&&can('staff.manage'));
  settingsLink.href=settingsLink.hidden?'tenant-owner-invite.html':'tenant-owner-invite.html?'+new URLSearchParams({organization:organization.id});
  if(/^#[0-9a-f]{6}$/i.test(color||''))brand.style.setProperty('--tenant-brand-color',color);
  else brand.style.removeProperty('--tenant-brand-color');
 }
 function fail(code){
  generation++;grants=[];coordinatorContext=null;org=null;content?.replaceChildren();content=null;
  updateNavigation();renderOrganization(null);root.replaceChildren(el('p',code===401?'Your session has expired. Sign in to continue.':'Your access is no longer available. Contact an administrator if you believe you should still have access.',{role:'alert'}));
  if(code===401)root.append(login());
 }
 async function request(run,featureOnly=false){
  const g=generation;
  try{const session=await auth.getSession();if(g!==generation)throw Error();if(!session||session.user.id!==user?.id){fail(401);throw Error()}
   const r=await run();if(g!==generation)throw Error();if(r.error||r.status===401||r.status===403){if(r.status===401)fail(401);else if(!featureOnly&&(r.status===403||r.error?.code==='42501'))fail(403);throw Error()}return r.data;
  }catch(e){if(g===generation&&status&&!featureOnly)status.textContent='Unable to complete this request. Please refresh and try again.';throw e}
 }
 const people=(action,payload)=>request(()=>auth.client.rpc('people_workspace',{p_org:org,p_action:action,p_payload:payload}));
 const applications=(action,payload)=>request(()=>auth.client.rpc('dream_team_applications_workspace',{
  p_org:org,p_action:action,p_payload:payload
 }),true);
 const canIntake=()=>!tenantPreview&&['people.read','households.read','households.manage'].every(can)
  && (can('people.create')||can('people.update'));
 const canReviewApplications=()=>!tenantPreview&&can('dream_team.application.read')&&can('dream_team.application.manage');
 const canReviewGuestAccess=organization=>!tenantPreview&&organization?.id===org&&
  organization.slug==='champion-life'&&['staff.manage','people.read','tags.read','tags.manage','portal.manage'].every(can);
 // Managers can assign access without being allowed to read guest or prayer data.
 // Only the roster decides who is eligible. People never writes a tag.
 async function showGuestAccess(organization,personId=null){
  if(!canReviewGuestAccess(organization))return;
  const current=generation;
  const panel=el('article',null,{hidden:'', 'aria-label':'Guest Team Access'});
  content.append(panel);
  try{
   const rows=await request(()=>auth.client.rpc('guest_team_access_roster'),true);
   if(current!==generation||!panel.isConnected||!canReviewGuestAccess(organization))return;
   if(!Array.isArray(rows)||!rows.length||!rows.every(row=>row?.organization_id===org&&
    row.person_id&&row.tag_id&&row.tag_id===rows[0].tag_id&&typeof row.active==='boolean'))return;
   if(new Set(rows.map(row=>row.person_id)).size!==rows.length)return;
   if(personId!==null){
    const matches=rows.filter(row=>row.person_id===personId);
    if(matches.length!==1)return;
    panel.append(el('h3','Guest Team Access'),el('p',matches[0].active?'Assigned':'Not assigned'));
   }else{
    panel.append(el('h2','Guest Team Access'),el('p','Review who can see guest details and prayer requests.'));
   }
   panel.append(el('a','Manage Guest Team Access',{
    href:'staff-guests.html?'+new URLSearchParams({org})+'#guest-team-access',class:'campaign-button'
   }));
   panel.hidden=false;
  }catch{ /* A failed roster read must leave ordinary People work available. */ }
  finally{if(panel.hidden)panel.remove()}
 }
 const personLink=(path,label,id)=>{
  const params=new URLSearchParams({org});
  if(id)params.set('person',id);
  return el('a',label,{href:path+'?'+params.toString(),class:'staff-action'});
 };
 function button(label,action){const g=generation,b=el('button',label,{type:'button',class:'staff-action'});b.onclick=async()=>{if(g!==generation)return;b.disabled=true;try{await action()}catch{}finally{b.disabled=false}};return b}
 async function refreshPermissions(){
  const currentGeneration=generation,currentOrganization=org;
  const ctx=await request(()=>auth.client.rpc('staff_workspace_context',{}));if(currentGeneration!==generation||currentOrganization!==org)return;
  grants=ctx.grants;coordinatorContext=null;updateNavigation();if(!can('people.read')){fail(403);throw Error()}
  const organization=ctx.organizations.find(o=>o.id===org);
  if(!canReviewGuestAccess(organization))content?.querySelector('article[aria-label="Guest Team Access"]')?.remove();
  renderOrganization(organization);
  if(brand&&organization&&!legacyOrganization(organization)){
   try{
    const {data,error}=await auth.client.rpc('tenant_configuration',{p_org:currentOrganization});
    if(currentGeneration!==generation||currentOrganization!==org)return;
    if(!error&&data?.organization_id===currentOrganization)renderOrganization(organization,data);
   }catch{ /* People access can still be valid when branding is unavailable. */ }
  }
  if(!can('staff.manage')&&can('outreach.view')&&can('outreach.manage')){
   const g=generation,currentOrg=org;
   try{const access=await request(()=>auth.client.rpc('outreach_coordinator_access',{p_org:currentOrg,p_action:'context',p_payload:{}}));if(g===generation&&org===currentOrg)coordinatorContext=access}catch{}
   updateNavigation();
  }
  return organization;
 }
 async function list(search=''){
  const g=++generation;content.replaceChildren();status.textContent='Loading…';const organization=await refreshPermissions();if(g!==generation)return;
  const rows=await people('list',{search,page});if(g!==generation)return;status.textContent=rows.length?'':'No matching contacts.\nTry a different name or check the selected organization.';status.className=rows.length?'staff-status':'staff-status staff-empty';
  const filter=el('div',null,{class:'staff-search'}),label=el('label','Search Contacts'),input=el('input',null,{type:'search',maxlength:'100',placeholder:'Search by Name, Email or Phone'});input.value=search;label.append(input);filter.append(label,button('Search',()=>{page=0;return list(input.value)}));content.append(filter);
  if(canIntake())content.append(personLink('staff-member-intake.html','Member Intake'));
  if(canReviewApplications())content.append(button('Review Unlinked Dream Team Applications',pendingApplications));
  void showGuestAccess(organization);
  const visible=rows.slice(0,25);
  const review=p=>button('Review Person & Follow-Up',()=>detail(p.id));
  if(visible.length&&window.StaffContactRows){
   // Only read visible contacts' latest task statuses, under the same session and RLS as detail.
   const loadTasks=can('followup.read')?async()=>{
    const tasks=await request(async()=>{
     const result=await auth.client.from('followup_tasks').select('person_id,status',{count:'exact'})
      .eq('organization_id',org).in('person_id',visible.map(p=>p.id)).order('created_at',{ascending:false});
     // A truncated page cannot establish that someone has no follow-up.
     if(result.count>result.data?.length)throw Error('Incomplete task list');
     return result;
    },true);
    if(g!==generation)return;
    await refreshPermissions();
    if(g===generation&&can('followup.read'))return tasks;
   }:null;
   content.append(window.StaffContactRows.people(visible,review,loadTasks));
  }else for(const p of visible){
   // Keep contact review available if the optional presentation script did not load.
   const card=el('article',null,{class:'staff-person-card'});
   card.append(el('h2',p.first_name+' '+p.last_name),el('p',[p.email,p.phone].filter(Boolean).join(' · ')),review(p));
   content.append(card);
  }
  if(page>0)content.append(button('Previous',()=>{page--;return list(search)}));if(rows.length>25)content.append(button('Next',()=>{page++;return list(search)}));
 }
 async function pendingApplications(){
  const g=++generation;
  content.replaceChildren();status.textContent='Loading…';
  await refreshPermissions();
  if(g!==generation)return;
  content.append(button('Back to People',()=>list()),el('h2','Unlinked Dream Team Applications'));
  try{
   const rows=await applications('pending',{});
   if(g!==generation)return;
   status.textContent='';
   if(!rows.length)content.append(el('p','No applications need a person link.'));
   if(rows.length&&canIntake())content.append(personLink('staff-member-intake.html','Open Member Intake'));
   for(const row of rows){
    const card=el('article',null,{class:'staff-person-card'});
    const search=el('input',null,{type:'search',maxlength:'100'}),label=el('label','Find a person to link');
    const candidates=el('div');search.value=row.email;label.append(search);
    card.append(el('h3',row.first_name+' '+row.last_name),el('p',row.email+' · '+row.phone),el('p',row.serving_area),label,
     button('Find Person',async()=>{
      candidates.replaceChildren();
      const matches=await people('list',{search:search.value});
      if(g!==generation)return;
      if(!matches.length)candidates.append(el('p','No matching people.'));
      for(const match of matches){
       const candidate=el('div');
       const name=match.first_name+' '+match.last_name;
       candidate.append(el('p',[name,match.email,match.phone].filter(Boolean).join(' · ')),button('Link Application to '+name,async()=>{
        try{
         await applications('link',{person_id:match.id,application_id:row.id,revision:row.revision});
         if(g===generation)await detail(match.id);
        }catch{if(g===generation){candidates.replaceChildren();status.textContent='Unable to link this application. Refresh before retrying.'}}
       }));
       candidates.append(candidate);
      }
     }),candidates);
    content.append(card);
   }
  }catch{if(g===generation)status.textContent='Dream Team applications are unavailable.'}
 }
 async function personApplications(g,id){
  const section=el('section');
  section.append(el('h3','Dream Team Applications'));
  content.append(section);
  const statuses={submitted:'Submitted',in_review:'In review',accepted:'Accepted',declined:'Declined'};
  try{
   const rows=await applications('list',{person_id:id});
   if(g!==generation)return;
   if(!rows.length)section.append(el('p','No applications.'));
   for(const row of rows){
    const card=el('article',null,{class:'staff-person-card'});
    card.append(el('h4',row.serving_area),el('p',statuses[row.status]));
    if(row.comments)card.append(el('p',row.comments));
    if(can('dream_team.application.manage')){
     const label=el('label','Application Status'),select=el('select');
     for(const [value,text] of Object.entries(statuses)){
      const option=el('option',text,{value});option.selected=value===row.status;select.append(option);
     }
     label.append(select);
     card.append(label,button('Save Application Status',async()=>{
      try{
       await applications('status',{person_id:id,application_id:row.id,revision:row.revision,status:select.value});
       if(g===generation)await detail(id);
      }catch{if(g===generation){section.replaceChildren(el('p','Unable to update this application. Refresh before retrying.'))}}
     }));
    }
    section.append(card);
   }
  }catch{if(g===generation)section.append(el('p','Dream Team applications are unavailable.'))}
 }
 async function personServing(g,id){
  try{
   const data=await request(()=>auth.client.rpc('serve_member',{p_org:org,p_person:id}),true);
   if(g!==generation||!Array.isArray(data?.teams))return;
   const section=el('section',null,{class:'staff-person-card'});
   section.append(el('h3',data.label));
   if(!data.teams.length)section.append(el('p','No team assignments.'));
   for(const team of data.teams){
    const card=el('div');
    card.append(el('h4',team.name),el('p',team.positions.map(position=>position.name).join(', ')));
    if(team.requirement_note){
     card.append(el('p',`${team.requirement_met?'Requirement met':'Requirement to complete'} · ${team.requirement_note}`));
     if(data.can_set_requirement){
      card.append(button(team.requirement_met?'Mark requirement as unmet':'Mark requirement as met',async()=>{
       try{
        await request(()=>auth.client.rpc('serve_teams',{
         p_org:org,p_action:'set_requirement',p_payload:{team_id:team.id,person_id:id,requirement_met:!team.requirement_met}
        }),true);
        if(g===generation)await detail(id);
       }catch{if(g===generation)status.textContent='Unable to update the serving requirement. Refresh and try again.';}
      }));
     }
    }
    section.append(card);
   }
   section.append(el('h4','Upcoming assignments'));
   if(!data.assignments.length)section.append(el('p','No upcoming assignments.'));
   for(const assignment of data.assignments){
    const starts=new Intl.DateTimeFormat(undefined,{dateStyle:'medium',timeStyle:'short',timeZone:assignment.time_zone})
     .format(new Date(assignment.starts_at));
    const state=assignment.state==='confirmed'?'Confirmed':'Pending';
    section.append(el('p',`${assignment.team_name} · ${assignment.position_name} · ${assignment.service_name} · ${starts} · ${state}`));
   }
   section.append(el('h4','Blockout dates'));
   if(!data.blockouts.length)section.append(el('p','No blockout dates.'));
   const day=new Intl.DateTimeFormat(undefined,{dateStyle:'medium',timeZone:'UTC'});
   for(const blockout of data.blockouts){
    const start=day.format(new Date(`${blockout.start_date}T00:00:00Z`));
    const end=day.format(new Date(`${blockout.end_date}T00:00:00Z`));
    section.append(el('p',start===end?start:`${start} to ${end}`));
   }
   content.append(section);
  }catch{ /* Existing Person details remain available if Serve Teams access is absent. */ }
 }
 // The guest RPC checks Guest Team access separately from ordinary People access.
 async function showGuestCards(organization,id,section,taskCards){
  if(tenantPreview||organization?.id!==org||organization.slug!=='champion-life'||
   !can('people.read')||!can('followup.read'))return;
  const g=generation;
  const date=new Intl.DateTimeFormat('en-US',{
   timeZone:'America/Chicago',month:'short',day:'numeric',year:'numeric',
   hour:'numeric',minute:'2-digit',second:'2-digit',timeZoneName:'short'
  });
  try{
   const rows=await request(()=>auth.client.rpc('guest_person_cards',{p_org:org,p_person:id}),true);
   if(g!==generation||!section.isConnected||!Array.isArray(rows)||!rows.length)return;
   if(!rows.every(r=>r?.organization_id===org&&r.person_id===id&&
    typeof r.submitted_at==='string'&&Number.isFinite(Date.parse(r.submitted_at))))return;
   section.append(el('h3','Connection Cards'));
   for(const row of rows){
    const card=el('article',null,{class:'staff-person-card'});
    const details=el('div');
    details.append(el('p','Connection Card · Submitted '+date.format(new Date(row.submitted_at))));
    const prayer=row.prayer_text?.trim();
    const notes=row.notes?.trim();
    if(prayer||row.prayer_requested)details.append(el('p',prayer?'Prayer request · '+prayer:'Prayer requested'));
    if(notes&&notes!==prayer)details.append(el('p','Notes · '+notes));
    card.append(details);
    section.append(card);
    if(row.task_id)taskCards.get(row.task_id)?.append(details.cloneNode(true));
   }
   section.hidden=false;
  }catch{
   if(g!==generation||!section.isConnected)return;
   section.replaceChildren(el('p','Connection cards are unavailable. Refresh to try again.'));
   section.hidden=false;
  }
 }
 async function detail(id){
  const g=++generation;content.replaceChildren();status.textContent='Loading…';const organization=await refreshPermissions();if(g!==generation)return;
  const data=await people('detail',{person_id:id});if(g!==generation)return;status.textContent='';const p=data.person;
  content.append(button('Back to People',()=>list()),el('h2',p.first_name+' '+p.last_name),el('p',p.email||''),el('p',p.phone||''),el('h3','Organization Relationships'));
  for(const r of data.relationships||[])content.append(el('p',r.relationship+(r.active?'':' (inactive)')));
  if(!tenantPreview)content.append(personLink('staff-serving.html','Serving Schedule',id));
  if(canIntake()&&can('people.update'))content.append(personLink('staff-member-intake.html','Refresh Member Information',id));
  if(p.id===id)void showGuestAccess(organization,id);
  const submissions=el('section',null,{hidden:''});
  content.append(submissions);
  await personServing(g,id);
  if(g!==generation)return;
  if(!tenantPreview&&can('dream_team.application.read'))await personApplications(g,id);
  if(g!==generation)return;
  if(!can('followup.read'))return;
  const tasks=await request(()=>auth.client.from('followup_tasks').select('id,title,status,due_on,revision').eq('organization_id',org).eq('person_id',id).order('created_at',{ascending:false}).limit(100));if(g!==generation)return;
  // RLS-filtered empty data is not proof of continuing authority.
  const currentOrganization=await refreshPermissions();if(g!==generation)return;if(!can('followup.read')){fail(403);return}
  const taskCards=new Map();
  content.append(el('h3','Follow-Up Tasks'));if(!tasks.length)content.append(el('p','No follow-up tasks.'));
  for(const task of tasks){const card=el('article');taskCards.set(task.id,card);card.append(el('h4',task.title),el('p',task.status+' · '+(task.due_on||'No Due Date')));
   if(can('followup.manage')){const label=el('label','Status'),select=el('select');for(const value of ['open','completed','canceled']){const option=el('option',value,{value});option.selected=task.status===value;select.append(option)}label.append(select);card.append(label,button('Save Task Status',async()=>{
    await refreshPermissions();if(g!==generation)return;if(!can('followup.manage')){fail(403);return}
    const saved=await request(()=>auth.client.from('followup_tasks').update({status:select.value}).eq('organization_id',org).eq('person_id',id).eq('id',task.id).eq('revision',task.revision).select('id').maybeSingle());
    if(g!==generation)return;if(!saved){await refreshPermissions();status.textContent='Task changed or access was removed. Refresh before retrying.';content.replaceChildren();return}await detail(id);
   }))}content.append(card);
  }
  if(p.id===id)await showGuestCards(currentOrganization,id,submissions,taskCards);
 }
 async function boot(){const g=++generation;grants=[];coordinatorContext=null;org=null;updateNavigation();renderOrganization(null);content?.replaceChildren();root.replaceChildren();try{user=await auth?.getUser();if(g!==generation)return;if(!user){root.append(login());return}
  status=el('p','Loading…',{role:'status',class:'staff-status'});content=el('div',null,{class:'staff-content'});root.append(status);const ctx=await request(()=>auth.client.rpc('staff_workspace_context',{}));if(g!==generation)return;grants=ctx.grants;updateNavigation();
  const choices=ctx.organizations.filter(o=>grants.some(x=>x.organization_id===o.id&&x.permission==='people.read'&&!x.department_ids));if(!choices.length){fail(403);return}
  const select=el('select',null,{'aria-label':'Organization'}),params=new URLSearchParams(location.search);for(const o of choices)select.append(el('option',o.name,{value:o.id}));if(choices.some(o=>o.id===params.get('org')))select.value=params.get('org');org=select.value;updateNavigation();
  select.onchange=()=>{org=select.value;coordinatorContext=null;renderOrganization(null);updateNavigation();page=0;list().catch(()=>{})};const organizationField=el('label','Organization',{class:'staff-organization'});organizationField.append(select);root.append(organizationField,content);const person=params.get('person');if(person&&(!params.has('org')||params.get('org')===org)&&/^[a-f0-9-]{36}$/i.test(person))await detail(person);else await list();
 }catch{if(g===generation)root.replaceChildren(el('p','Workspace unavailable. Please refresh and try again.',{role:'alert'}))}}
 function clearScope(){generation++;root.replaceChildren();grants=[];coordinatorContext=null;org=null;updateNavigation();renderOrganization(null);}
 window.addEventListener('pagehide',clearScope);
 auth?.client.auth.onAuthStateChange((_event,session)=>{if(session?.user?.id!==user?.id){clearScope();setTimeout(boot,0)}});boot();
})();
