/* Local P1 candidate. Existing Auth, scoped RPCs and protected canonical record APIs. */
(() => {
 'use strict';
 const root=document.getElementById('outreach-team-travel'),auth=window.ChampionLifeAuth;
 if(!root)return;
 let epoch=0,controlId=0,user=null,context=null,campaign=new URLSearchParams(location.search).get('campaign'),members=[],roster=null,applications=null,offset=0,view='team';
 const el=(tag,text,attrs={})=>{const n=document.createElement(tag);if(text!=null)n.textContent=String(text);for(const[k,v]of Object.entries(attrs))n.setAttribute(k,String(v));return n;};
 const name=m=>m.first_name+' '+m.last_name,can=k=>context?.capabilities?.includes(k),full=n=>(n.classList.add('team-full'),n);
 const stateLabel=value=>String(value??'').replace(/[_.]/g,' ').replace(/\b[a-z]/g,c=>c.toUpperCase());
 const reason=f=>field(f,'Review Reason (at Least 10 Characters)','reason','text','',true,{minlength:10,maxlength:500});
 const message=t=>{let n=root.querySelector('[data-message]');if(!n){n=el('p','',{class:'team-error',role:'alert','data-message':''});root.prepend(n)}n.textContent=t;};
 function clear(){epoch++;context=null;members=[];roster=null;applications=null;root.replaceChildren();}
 function denied(){clear();root.append(el('h1','Outreach Access Unavailable'),el('p','Sign in with your authorized staff account, or ask the owner to review your current event access.'),el('a','Sign In',{href:'outreach-login.html?next='+encodeURIComponent(location.pathname+location.search)}));}
 function showError(e){if(e.stale||e.denied)return;message(e.code==='40001'?'This record changed. Refresh and review the current information.':e.code==='23505'?'This participant already has a seat for that travel leg, or the driver seat is occupied. Refresh before changing the assignment.':e.message||'Unable to complete this action. Refresh and try again.');}
 async function request(rpc,args,stamp=epoch){
  if(!auth?.client)throw Error('Workspace unavailable.');
  const{data,error}=await auth.client.rpc(rpc,args);
  if(stamp!==epoch||!root.isConnected)throw Object.assign(Error('Workspace changed'),{stale:true});
  if(error){if(error.code==='42501'||[401,403].includes(error.status)){denied();throw Object.assign(Error('Access denied'),{denied:true})}throw Object.assign(Error(error.code==='P0001'?error.message:'Unable to complete this action. Refresh and try again.'),{code:error.code});}
  return data;
 }
 const rpc=(action,p={})=>request('outreach_team_workspace',{p_action:action,p_campaign:campaign,p_payload:p});
 const p0=(action,p={},stamp=epoch)=>request('outreach_volunteer_workspace',{p_action:action,p_data:campaign?{...p,campaign_id:campaign}:p},stamp);
 function button(text,fn,attrs={}){const n=el('button',text,{type:'button',...attrs});n.onclick=async()=>{n.disabled=true;try{await fn()}catch(e){showError(e)}finally{n.disabled=false}};return n;}
 function panel(title,parent=root){const n=el('section',null,{class:'team-card'});n.append(el('h2',title));parent.append(n);return n;}
 function field(f,label,key,type='text',value='',required=true,attrs={}){const id='team-control-'+(++controlId),wrap=el('div',null,{class:'team-field'}),l=el('label',label,{for:id}),i=el(type==='textarea'?'textarea':'input',null,{...(type==='textarea'?{}:{type}),id,name:key,...attrs});i.value=value??'';i.required=required;wrap.append(l,i);f.append(wrap);return i;}
 function select(f,label,key,options,value='',required=true){const id='team-control-'+(++controlId),wrap=el('div',null,{class:'team-field'}),l=el('label',label,{for:id}),i=el('select',null,{id,name:key});i.required=required;i.append(el('option','Choose…',{value:''}));for(const[v,t]of options)i.append(el('option',t,{value:v}));i.value=value??'';wrap.append(l,i);f.append(wrap);return i;}
 function form(parent,save,submitText='Save Review'){
  const f=el('form',null,{class:'team-form'}),saveButton=el('button',submitText,{type:'submit'});let busy=false;parent.append(f);
  f.onsubmit=async e=>{e.preventDefault();if(busy||!f.reportValidity())return;busy=true;saveButton.disabled=true;try{await save(new FormData(f))}catch(error){showError(error)}finally{busy=false;saveButton.disabled=false}};
  f.finish=()=>f.append(full(saveButton));return f;
 }
 function table(parent,caption,headers,rows){const scroll=el('div',null,{class:'team-scroll'}),t=el('table',null,{class:'team-table'}),h=el('tr');t.append(el('caption',caption));for(const x of headers)h.append(el('th',x,{scope:'col'}));const head=el('thead');head.append(h);t.append(head);const body=el('tbody');for(const row of rows){const tr=el('tr');for(const value of row){const td=el('td');td.append(value instanceof window.Node?value:document.createTextNode(String(value??'')));tr.append(td)}body.append(tr)}t.append(body);scroll.append(t);parent.append(scroll);return t;}
 const personOptions=()=>members.map(m=>[m.id,name(m)]),legOptions=()=>roster.legs.map(l=>[l.id,l.label]),vehicleOptions=()=>roster.vehicles.filter(v=>v.active).map(v=>[v.id,v.label]);
 function header(){root.replaceChildren();root.append(el('p','OUTREACH OPERATIONS',{class:'eyebrow'}),el('h1',context.name),el('p','Application Received → Individual Approval → Vehicle Assignment → Confirmed Itinerary → Check-In → Attended',{class:'team-note'}));const tabs=el('nav',null,{class:'team-tabs','aria-label':'Team and Travel Views'});for(const[k,t]of[['team','Team Review'],['travel','Vehicles & Travel'],['manifest','Manifests']]){if(k==='team'&&!can('team.view')||k!=='team'&&!can('travel.view'))continue;tabs.append(button(t,()=>load(k),{'aria-current':view===k?'page':'false'}))}tabs.append(button('Refresh',()=>load(view)));root.append(tabs);}
 async function load(next=view){
  const stamp=++epoch;view=next;root.replaceChildren(el('p','Loading current event records…',{role:'status'}));
  try{
   context=await rpc('context');members=await rpc(can('team.view')?'members':'travelers');
   if(view==='team'&&!can('team.view'))view='travel';if(view!=='team'&&!can('travel.view'))view='team';
   if(can('travel.view'))roster=await rpc('roster');
   if(stamp!==epoch)return;header();
   if(view==='team'&&can('team.view'))await showTeam();else if(view==='travel'&&can('travel.view'))showTravel();else if(can('travel.view'))showManifests();
  }catch(e){showError(e)}
 }
 async function showTeam(){
  const totals=panel('Team Decisions');totals.append(el('p',Object.entries(context.summary||{}).map(([k,v])=>stateLabel(k)+': '+v).join(' · ')||'No reviewed team members yet.'));
  table(totals,'Individual Participants',['Participant','Team Decision','Travel Eligibility','Attendance','Review'],members.map(m=>[name(m),stateLabel(m.status),m.travel_ready?'Reviewed for Travel':'Review Required',m.attended_at?'Attended':m.checked_in_at?'Checked In':'Not Checked In',can('team.manage')?button('Review '+name(m),()=>reviewMember(m)):'' ]));
  if(can('team.manage')&&context.application_review_allowed){
   const intake=panel('Volunteer Applications');intake.append(el('p','Link an application only after verifying the correct canonical Person. Submitted companion names remain unverified text.'),el('a','Review Volunteer Applications',{href:'staff-outreach-volunteers.html?campaign='+encodeURIComponent(campaign)}));
   try{applications=await p0('list',{offset});}catch(e){if(e.denied)throw e;intake.append(el('p','Application review is unavailable. Use the authorized volunteer review workspace.'));return;}
   const linked=new Set(members.map(m=>m.application_id));
   table(intake,'Applications · '+applications.received+' received',['Applicant','Source Status','Confirmation','Review'],applications.applications.map(a=>[name(a)+' · '+a.reference,stateLabel(a.status),stateLabel(a.confirmation_state),button(linked.has(a.id)?'View Application':'Review and Link',()=>reviewApplication(a.id,linked.has(a.id)))]));
   const pages=el('div',null,{class:'team-actions'});if(offset>0)pages.append(button('Previous Applications',()=>{offset=Math.max(0,offset-100);return load('team')}));if(offset+100<applications.received)pages.append(button('More Applications',()=>{offset+=100;return load('team')}));intake.append(pages);
  }
 }
 async function reviewApplication(id,linked){
  const stamp=++epoch,actor=user?.id,org=context.organization_id;
  const a=await p0('detail',{id},stamp);header();const p=panel(name(a)+' · '+a.reference);
  for(const[label,value]of[['Source Status',stateLabel(a.status)],['Email',a.email],['Phone',a.phone||'Not Supplied'],['Attendance Answer',a.attendance??'Not Answered'],['RV / Big Rig Experience (Self-Report)',a.rv_experience??'Not Answered'],['Ride Preference',a.travel_choice==='ride_with_team'?'Ride with Team':a.travel_choice==='drive_self'?'Drive Self':'Not Answered'],['Prospective Passenger Names — Unverified',a.passenger_names||'None Supplied'],['Additional Information',a.additional_information||'None Supplied']])p.append(el('p',label+': '+value));
  p.append(el('p','Application receipt does not approve this person or confirm travel.',{class:'team-warning'}));
  if(linked){p.append(el('p','This application already has an individually reviewed Team record.'),button('Back to Team',()=>load('team')));return;}
  const searchPanel=panel('Find the Verified Canonical Person');searchPanel.append(el('p','Search for possible matches by name, email or phone. Verify identity independently before linking. If a separate Person is needed, authorized People staff can create a reviewed contact here after checking the matches.'));
  const results=el('div');let search,searchVersion=0,reviewedSearch=null,createPanel=null;
  const active=()=>{if(stamp!==epoch||!searchPanel.isConnected||context?.organization_id!==org||user?.id!==actor)throw Object.assign(Error('Review changed'),{stale:true})};
  const resetSearch=()=>{searchVersion++;reviewedSearch=null;results.replaceChildren();createPanel?.remove();createPanel=null;root.querySelector('[data-link-review]')?.remove()};
  const f=form(searchPanel,async()=>{
   active();resetSearch();const version=searchVersion,query=search.value.trim();
   const activeSearch=()=>{active();if(version!==searchVersion||query!==search.value.trim())throw Object.assign(Error('Search changed'),{stale:true})};
   if(!query||query.length>100)throw Error('Enter a name, email or phone search of up to 100 characters.');
   let people;try{people=await request('people_workspace',{p_org:org,p_action:'list',p_payload:{search:query}},stamp)}catch(e){if(e.stale||e.denied)throw e;throw Error('Possible matches could not be loaded. Search again before creating a Person.');}
   active();if(version!==searchVersion||query!==search.value.trim())return;if(!Array.isArray(people))throw Error('Possible matches could not be loaded. Search again before creating a Person.');
   results.append(el('p',people.length?'Review these possible matches. A shared name or email does not establish identity.':'No matching canonical People found. Review the search before creating a separate Person.'));
   for(const candidate of people)results.append(button(name(candidate)+' · '+(candidate.email||'No Email on Record'),()=>{active();linkReview(a,candidate)},{class:'team-result'}));
   if(people.length>=26){results.append(el('p','More matches may exist. Refine the search before creating a separate Person.'));return;}
   const allowed=await personCreateAccess(stamp,actor,org,searchPanel);active();if(version!==searchVersion||query!==search.value.trim())return;
   if(!allowed){results.append(el('p','Creating a Person is unavailable for your current organization access. Select an independently verified match or ask an authorized People reviewer.'));return;}
   reviewedSearch=query;
   results.append(button('Create a New Person After Match Review',async()=>{
    active();if(reviewedSearch!==query||version!==searchVersion||query!==search.value.trim())throw Object.assign(Error('Search changed'),{stale:true});
    if(!await personCreateAccess(stamp,actor,org,searchPanel)){denied();return;}activeSearch();if(reviewedSearch!==query)return;
    createPanel?.remove();createPanel=panel('Create a Separate Canonical Person');createPanel.setAttribute('data-person-create','');
    createPanel.append(el('p','Enter independently reviewed contact details. This saves a Person only. It does not link this application, create an account or approve participation.',{class:'team-warning'}));
    let first,last,email,phone,checked;const cf=form(createPanel,async()=>{
     active();if(!cf.isConnected||reviewedSearch!==query||version!==searchVersion||query!==search.value.trim())throw Object.assign(Error('Search changed'),{stale:true});
     if(!checked.checked)throw Error('Review the possible matches before creating a separate Person.');
     const bounded=(input,max,label,required=false)=>{const value=input.value.trim();if((required&&!value)||value.length>max||/[\u0000-\u001f\u007f]/.test(value))throw Error('Enter a valid '+label+' of up to '+max+' characters.');return value||null};
     const payload={organization_id:org,first_name:bounded(first,100,'first name',true),last_name:bounded(last,100,'last name',true),email:bounded(email,320,'email'),phone:bounded(phone,40,'phone')};
     if(payload.email&&!email.checkValidity())throw Error('Enter a valid email address or leave it blank.');
     if(!await personCreateAccess(stamp,actor,org,searchPanel)){denied();return;}active();if(!cf.isConnected||reviewedSearch!==query||version!==searchVersion)return;
     // A request may commit even if its response is lost. Require a fresh match
     // search after every attempt; never retry an ambiguous insert automatically.
     reviewedSearch=null;createPanel.remove();createPanel=null;results.replaceChildren(el('p','Saving the reviewed Person…',{role:'status'}));
     const unknown=()=>{results.replaceChildren(el('p','Person creation could not be confirmed. Search People again before creating or linking anything.',{role:'status'}));};
     let response;
     try{response=await auth.client.from('organization_people').insert(payload).select('id,organization_id,first_name,last_name,email,phone').single()}
     catch{activeSearch();unknown();return;}
     activeSearch();const error=response?.error;
     if(error||!response?.data){if(error?.code==='42501'||[401,403].includes(response?.status)){denied();return;}unknown();return;}
     const person=response.data;
     if(person.organization_id!==org||!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(person.id)||typeof person.first_name!=='string'||typeof person.last_name!=='string'){unknown();return;}
     try{if(!await personCreateAccess(stamp,actor,org,searchPanel)){denied();return;}}catch(e){if(!e.stale&&!e.denied){activeSearch();unknown();}throw e;}activeSearch();
     results.replaceChildren(el('p','Person saved. This application is still unlinked. Verify identity separately before linking.',{role:'status'}),el('p',name(person)+' · '+(person.email||'No Email on Record')),button('Review Created Person for Linking',()=>{active();linkReview(a,person)}));
    },'Create Canonical Person');
    first=field(cf,'Reviewed First Name','first_name','text','',true,{maxlength:100,autocomplete:'off'});last=field(cf,'Reviewed Last Name','last_name','text','',true,{maxlength:100,autocomplete:'off'});email=field(cf,'Reviewed Email (Optional)','email','email','',false,{maxlength:320,autocomplete:'off'});phone=field(cf,'Reviewed Phone (Optional)','phone','tel','',false,{maxlength:40,autocomplete:'off'});
    checked=field(cf,'I reviewed possible matches and confirmed a separate Person is needed','matches_reviewed','checkbox','',true);checked.value='reviewed';cf.finish();
   }));
  },'Search People');search=field(f,'Name or Contact Search','search','text','',true,{maxlength:100});search.addEventListener('input',resetSearch);f.finish();searchPanel.append(results);
 }
 async function personCreateAccess(stamp,actor,org,node){
  const active=()=>{if(stamp!==epoch||!node.isConnected||context?.organization_id!==org||user?.id!==actor)throw Object.assign(Error('Review changed'),{stale:true})};active();
  let current;try{current=await auth.getUser()}catch{active();throw Error('Current People access could not be checked. Refresh before continuing.');}active();
  if(!actor||current?.id!==actor){denied();throw Object.assign(Error('Access denied'),{denied:true});}
  let response;try{response=await auth.client.rpc('staff_workspace_context',{})}catch{active();throw Error('Current People access could not be checked. Refresh before continuing.');}active();
  if(response?.error||[401,403].includes(response?.status)){if(response?.error?.code==='42501'||[401,403].includes(response?.status)){denied();throw Object.assign(Error('Access denied'),{denied:true})}throw Error('Current People access could not be checked. Refresh before continuing.');}
  const data=response?.data;
  return Array.isArray(data?.organizations)&&data.organizations.some(o=>o.id===org)&&Array.isArray(data?.grants)&&['people.read','people.create'].every(key=>data.grants.some(g=>g.organization_id===org&&g.permission===key&&g.department_ids==null));
 }
 function linkReview(a,person){const old=root.querySelector('[data-link-review]');if(old)old.remove();const p=panel('Confirm Verified Identity');p.setAttribute('data-link-review','');p.append(el('p','Application: '+name(a)+' · '+a.email),el('p','Canonical Person: '+name(person)+' · '+(person.email||'No Email on Record')),el('p','Shared name/email alone is not verification. Linking creates a pending individual Team record and grants no account or membership access.',{class:'team-warning'}));let confirm,why;const f=form(p,async()=>{if(!confirm.checked)throw Error('Verify the Person independently before linking.');await rpc('enroll',{application_id:a.id,person_id:person.id,reason:why.value});await load('team');},'Link Verified Person');confirm=field(f,'I independently verified this is the correct Person','verified','checkbox','',true);confirm.value='verified';why=reason(f);f.finish();}
 async function reviewMember(m){
  const stamp=++epoch,actor=user?.id,org=context.organization_id;
  header();const p=panel(name(m));p.append(el('p','Team Decision: '+stateLabel(m.status)+' · Source Application: '+stateLabel(m.source_application_status)),el('p','Travel Eligibility: '+(m.travel_ready?'Reviewed':'Review Required')));
  let state,why;const decision=form(p,async()=>{await rpc('status',{member_id:m.id,revision:m.revision,status:state.value,reason:why.value});await load('team');},'Save Individual Decision');state=select(decision,'Individual Team Decision','status',['applied','under_review','approved','waitlisted','declined','cancelled'].map(x=>[x,stateLabel(x)]),m.status);why=reason(decision);decision.finish();
  const eligibility=panel('Availability and Age Review');eligibility.append(el('p','Review each item explicitly. Approval alone does not establish availability, age or guardian authority.'));
  let available,availabilityReason;const af=form(eligibility,async()=>{await rpc('availability_review',{member_id:m.id,revision:m.revision,confirmed:available.value==='true',reason:availabilityReason.value});await load('team');},'Save Availability Review');available=select(af,'Availability Independently Confirmed','availability',[['true','Confirmed'],['false','Unconfirmed / Unavailable']]);availabilityReason=reason(af);af.finish();
  let age,ageReason;const ageForm=form(eligibility,async()=>{await rpc('review_age',{member_id:m.id,revision:m.revision,age:Number(age.value),reason:ageReason.value});await load('team');},'Save Verified Age');age=field(ageForm,'Verified Age for the Outreach Travel Date','age','number',m.age??'',true,{min:0,max:120,step:1});ageReason=reason(ageForm);ageForm.finish();
  if(m.age!==null&&m.age<18){const gpanel=panel('Guardian Authority Review');gpanel.append(el('p','An active shared Household is required. Household labels alone do not prove legal guardian authority.'));const options=await rpc('guardian_options',{member_id:m.id});if(!options.length)gpanel.append(el('p','No approved adult in an active shared canonical Household is available. Review the factual Household and memberships below, then separately verify guardian authority.'));else{let selected,gr;const gf=form(gpanel,async()=>{const o=options[Number(selected.value)];await rpc('guardian_review',{member_id:m.id,revision:m.revision,guardian_member_id:o.guardian_member_id,household_id:o.household_id,reason:gr.value});await load('team');},'Save Verified Guardian Authority');selected=select(gf,'Verified Guardian / Household','guardian',options.map((x,i)=>[String(i),name(x)+' / '+x.household_name]));gr=reason(gf);gf.finish();}
   if(await householdAccess(stamp,actor,org,gpanel))gpanel.append(button('Review Canonical Household Setup',()=>householdSetup(m)));
  }
  const attendance=panel('Event Attendance');let attendanceState,attendanceReason;const at=form(attendance,async()=>{await rpc('attendance',{member_id:m.id,revision:m.revision,state:attendanceState.value,reason:attendanceReason.value});await load('team');},'Record Attendance Review');attendanceState=select(at,'Attendance Action','state',[['checked_in','Check In'],['attended','Mark Attended After Check-In'],['reverse','Reverse Check-In and Attendance']]);attendanceReason=reason(at);at.finish();
  const history=panel('Review History'),events=await rpc('history',{subject_id:m.id});for(const h of events)history.append(el('p',new Date(h.created_at).toLocaleString()+' · '+stateLabel(h.kind)+' · '+(h.actor_label||'Authorized Staff Reviewer')+' · '+(h.metadata.reason||'')));p.append(button('Back to Team',()=>load('team')));
 }
 async function householdAccess(stamp,actor,org,node){
  const active=()=>{if(stamp!==epoch||!node.isConnected||context?.organization_id!==org||user?.id!==actor)throw Object.assign(Error('Review changed'),{stale:true})};active();
  let current;try{current=await auth.getUser()}catch{active();throw Error('Current Household access could not be checked. Refresh before continuing.');}active();
  if(!actor||current?.id!==actor){denied();throw Object.assign(Error('Access denied'),{denied:true});}
  let response;try{response=await auth.client.rpc('staff_workspace_context',{})}catch{active();throw Error('Current Household access could not be checked. Refresh before continuing.');}active();
  if(response?.error||[401,403].includes(response?.status)){if(response?.error?.code==='42501'||[401,403].includes(response?.status)){denied();throw Object.assign(Error('Access denied'),{denied:true})}throw Error('Current Household access could not be checked. Refresh before continuing.');}
  const data=response?.data;return Array.isArray(data?.organizations)&&data.organizations.some(o=>o.id===org)&&Array.isArray(data?.grants)&&['people.read','households.read','households.manage'].every(key=>data.grants.some(g=>g.organization_id===org&&g.permission===key&&g.department_ids==null));
 }
 async function householdSetup(minor){
  const stamp=++epoch,actor=user?.id,org=context.organization_id;header();const setup=panel('Canonical Household Setup for '+name(minor));
  const uuid=v=>typeof v==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(v),validHouse=h=>h&&uuid(h.id)&&h.organization_id===org&&typeof h.name==='string'&&h.name.trim().length>0&&h.name.length<=150&&['active','archived'].includes(h.status)&&Number.isInteger(h.revision)&&h.revision>0;
  let version=0,search;const results=el('div'),detail=el('div');
  const active=turn=>{if(stamp!==epoch||!setup.isConnected||context?.organization_id!==org||user?.id!==actor||(turn!==undefined&&turn!==version))throw Object.assign(Error('Household review changed'),{stale:true})};
  const allowed=async turn=>{active(turn);if(!await householdAccess(stamp,actor,org,setup)){denied();throw Object.assign(Error('Access denied'),{denied:true})}active(turn)};
  const unknown='Household change could not be confirmed. Search and review again before another change.';
  async function query(run,turn,write=false){
   await allowed(turn);let r;try{r=await run()}catch{active(turn);throw Error(write?unknown:'Household records could not be loaded. Search and review again.');}active(turn);
   if(r?.error||[401,403].includes(r?.status)){if(r?.error?.code==='42501'||[401,403].includes(r?.status)){denied();throw Object.assign(Error('Access denied'),{denied:true})}throw Error(write?unknown:'Household records could not be loaded. Search and review again.');}
   await allowed(turn);return r?.data;
  }
  await allowed();if(!uuid(minor.person_id)||!Number.isInteger(minor.age)||minor.age<0||minor.age>=18)throw Error('A reviewed minor Person is required. Return to the team and review the current record.');
  setup.append(el('p','Review canonical facts only. Household names and adult/child/other labels do not establish legal guardian authority, account access or travel approval.',{class:'team-warning'}),el('p','Search and review existing Households first. This screen can add new records only; archived Households and existing active/inactive memberships are never changed.'));
  setup.append(button('Return to Guardian Authority Review',async()=>{active();await load('team');if(user?.id===actor&&context?.organization_id===org&&can('team.manage')){const current=members.find(m=>m.id===minor.id);if(current)await reviewMember(current)}}));
  const sf=form(setup,async()=>{
   active();const turn=++version,term=search.value.trim();results.replaceChildren();detail.replaceChildren();if(!term||term.length>150||/[\u0000-\u001f\u007f]/.test(term))throw Error('Enter a Household name search of up to 150 characters.');
   const rows=await query(()=>auth.client.from('households').select('id,organization_id,name,status,revision').eq('organization_id',org).ilike('name','%'+term+'%').order('name').limit(26),turn);
   if(!Array.isArray(rows)||rows.some(h=>!validHouse(h)))throw Error('Household records could not be confirmed. Search and review again.');
   results.append(el('p',rows.length?'Review possible Household matches. A shared label is not proof of a relationship.':'No matching Households found. Review the search before creating a separate Household.'));
   for(const h of rows)results.append(button('Review Household: '+h.name+' · '+stateLabel(h.status),()=>showHousehold(h.id)));
   if(rows.length>=26){results.append(el('p','More Households may match. Refine the search before creating a separate Household.'));return;}
   results.append(button('Create a Separate Household After Match Review',async()=>{
    active(turn);await allowed(turn);detail.replaceChildren();const p=panel('Create a Separate Household',detail);let label,checked;
    const f=form(p,async()=>{active(turn);if(!f.isConnected||!checked.checked)throw Error('Review possible Household matches before creating a separate record.');const value=label.value.trim();if(!value||value.length>150||/[\u0000-\u001f\u007f]/.test(value))throw Error('Enter a reviewed Household name of up to 150 characters.');await allowed(turn);f.remove();results.replaceChildren(el('p','Saving the reviewed Household…',{role:'status'}));
     try{const saved=await query(()=>auth.client.from('households').insert({organization_id:org,name:value}).select('id,organization_id,name,status,revision').single(),turn,true);if(!validHouse(saved)||saved.status!=='active')throw Error(unknown);results.replaceChildren(el('p','Household saved. No memberships or guardian authority were added.',{role:'status'}),button('Review Created Household',()=>showHousehold(saved.id)));detail.replaceChildren();}
     catch(e){if(!e.stale&&!e.denied){active(turn);results.replaceChildren(el('p',unknown,{role:'status'}));detail.replaceChildren();}throw e;}
    },'Create Reviewed Household');label=field(f,'Reviewed Household Name','household_name','text','',true,{maxlength:150,autocomplete:'off'});checked=field(f,'I reviewed possible matches and confirmed a separate Household is needed','household_matches_reviewed','checkbox','',true);checked.value='reviewed';f.finish();
   }));
  },'Search Canonical Households');search=field(sf,'Household Name Search','household_search','text','',true,{maxlength:150});search.addEventListener('input',()=>{version++;results.replaceChildren();detail.replaceChildren()});sf.finish();setup.append(results,detail);
  async function showHousehold(id,notice=''){
   active();const turn=++version;results.replaceChildren();detail.replaceChildren();const h=await query(()=>auth.client.from('households').select('id,organization_id,name,status,revision').eq('organization_id',org).eq('id',id).maybeSingle(),turn);
   if(!validHouse(h)||h.id!==id)throw Error('Selected Household could not be confirmed. Search and review again.');
   const p=panel('Review Household: '+h.name,detail);p.append(el('p','Status: '+stateLabel(h.status)));if(notice)p.append(el('p',notice,{role:'status'}));
   if(h.status!=='active'){p.append(el('p','This Household is archived. No membership or archive status can be changed here.'));return;}
   const rows=await query(()=>auth.client.from('household_members').select('id,organization_id,household_id,person_id,relationship,active,revision').eq('organization_id',org).eq('household_id',id).limit(101),turn);
   if(!Array.isArray(rows)||rows.length>100||rows.some(r=>r.organization_id!==org||r.household_id!==id||!uuid(r.person_id)||!['adult','child','other'].includes(r.relationship)||typeof r.active!=='boolean')||new Set(rows.map(r=>r.person_id)).size!==rows.length)throw Error('Existing memberships could not be fully reviewed. No membership changes are available here.');
   const ids=rows.map(r=>r.person_id),people=ids.length?await query(()=>auth.client.from('organization_people').select('id,organization_id,first_name,last_name').eq('organization_id',org).in('id',ids).limit(100),turn):[];
   if(!Array.isArray(people)||people.length!==ids.length||new Set(people.map(z=>z.id)).size!==ids.length||people.some(z=>z.organization_id!==org||!ids.includes(z.id)||typeof z.first_name!=='string'||typeof z.last_name!=='string'))throw Error('Canonical membership identities could not be confirmed. Search and review again.');
   table(p,'Existing Factual Memberships',['Person','Household Label','State'],rows.map(r=>[name(people.find(z=>z.id===r.person_id)),stateLabel(r.relationship),r.active?'Active':'Inactive — Retained Unchanged']));
   const choices=[minor,...members.filter(m=>m.id!==minor.id&&m.status==='approved'&&Number.isInteger(m.age)&&m.age>=18&&uuid(m.person_id))].filter((m,i,a)=>uuid(m.person_id)&&a.findIndex(z=>z.person_id===m.person_id)===i&&!rows.some(r=>r.person_id===m.person_id));
   p.append(el('p','Existing memberships, including inactive ones, cannot be relabelled or reactivated here. Select only this reviewed minor or an independently reviewed approved adult Team participant. Labels do not establish legal authority.'));
   if(!choices.length){p.append(el('p','These reviewed participants already have membership records here. Return to separately review guardian authority.'));return;}
   let person,relationship,checked;const mf=form(p,async()=>{
    active(turn);if(!mf.isConnected||!checked.checked)throw Error('Review the Household, selected Person and factual relationship before adding membership.');const target=choices.find(m=>m.person_id===person.value),label=relationship.value;if(!target||!['adult','child','other'].includes(label))throw Error('Choose an explicit reviewed Person and household label.');
    const current=await query(()=>auth.client.from('households').select('id,organization_id,name,status,revision').eq('organization_id',org).eq('id',id).maybeSingle(),turn);
    if(!validHouse(current)||current.id!==id||current.status!=='active'||current.revision!==h.revision)throw Error('The Household changed. Search and review its current state before adding membership.');
    const existing=await query(()=>auth.client.from('household_members').select('person_id,relationship,active').eq('organization_id',org).eq('household_id',id).eq('person_id',target.person_id).maybeSingle(),turn);
    if(existing){if(existing.person_id!==target.person_id||!['adult','child','other'].includes(existing.relationship)||typeof existing.active!=='boolean')throw Error('Existing membership could not be confirmed. Search and review again.');await showHousehold(id,'An existing membership was retained unchanged. Review its current state before continuing.');return;}
    await allowed(turn);mf.remove();p.append(el('p','Saving one reviewed membership…',{role:'status'}));
    try{const saved=await query(()=>auth.client.from('household_members').insert({organization_id:org,household_id:id,person_id:target.person_id,relationship:label}).select('id,organization_id,household_id,person_id,relationship,active,revision').single(),turn,true);if(!saved||saved.organization_id!==org||saved.household_id!==id||saved.person_id!==target.person_id||saved.relationship!==label||saved.active!==true)throw Error(unknown);await showHousehold(id,'One membership saved. Legal guardian authority remains a separate explicit review.');}
    catch(e){if(!e.stale&&!e.denied){active(turn);detail.replaceChildren(el('p',unknown,{role:'status'}));}throw e;}
   },'Add Reviewed Household Membership');person=select(mf,'Reviewed Person for This Membership','household_person',choices.map(m=>[m.person_id,name(m)+(m.id===minor.id?' · reviewed minor':' · approved adult Team participant')]));relationship=select(mf,'Factual Household Label — Not Legal Authority','household_relationship',[['adult','Adult'],['child','Child'],['other','Other']]);checked=field(mf,'I reviewed this Household, selected Person and factual relationship','membership_reviewed','checkbox','',true);checked.value='reviewed';mf.finish();
  }
 }
 const localDate=v=>{if(!v)return'';const d=new Date(v);return new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,16);};
 function showTravel(){
  const capacity=panel('Vehicle Capacity by Travel Leg');if(!roster.capacity.length)capacity.append(el('p','Add a vehicle and a travel leg to plan seats. Unknown times may remain blank.'));else table(capacity,'Seats include the driver',['Travel Leg','Vehicle','Total Seats','Passenger Limit','Occupants','Available Passenger Seats'],roster.capacity.map(x=>[roster.legs.find(l=>l.id===x.leg_id)?.label,roster.vehicles.find(v=>v.id===x.vehicle_id)?.label,x.total_capacity,x.passenger_capacity,x.occupants,x.available_passenger_seats]));
  capacity.append(el('p','Approved participants without an active vehicle assignment: '+roster.unassigned_approved));
  const legs=panel('Travel Legs');for(const l of roster.legs)legs.append(el('p',l.label+' · '+(l.itinerary_confirmed?new Date(l.departure_at).toLocaleString():'Times Unconfirmed')),can('travel.manage')?button('Edit '+l.label,()=>legForm(l)):el('span',''));if(can('travel.manage'))legs.append(button('Add Travel Leg',()=>legForm()));
  const vehicles=panel('Vehicle Roster');for(const v of roster.vehicles)vehicles.append(el('p',v.label+' · '+v.vehicle_type+' · '+v.total_capacity+' total seats / '+v.passenger_capacity+' passenger limit'+(v.active?'':' · inactive')),can('travel.manage')?button('Edit '+v.label,()=>vehicleForm(v)):el('span',''));if(can('travel.manage'))vehicles.append(button('Add Vehicle',()=>vehicleForm()));
  const assignments=panel('Seat Reservations');for(const a of roster.assignments.filter(x=>x.state!=='cancelled')){const row=el('article',null,{class:'team-card'});row.append(el('h3',name(members.find(m=>m.id===a.member_id)||{first_name:'Participant',last_name:''})),el('p',(roster.legs.find(x=>x.id===a.leg_id)?.label||'')+' · '+(roster.vehicles.find(x=>x.id===a.vehicle_id)?.label||'')+' · '+stateLabel(a.seat_role)+' · '+stateLabel(a.state)));if(can('travel.manage')){const actions=el('div',null,{class:'team-actions'});if(a.state==='assigned')actions.append(button('Confirm Itinerary',async()=>{await rpc('assignment_confirm',{assignment_id:a.id,revision:a.revision});await load('travel')}));actions.append(button('Reassign / Cancel',()=>assignmentChange(a)));row.append(actions)}assignments.append(row)}
  if(can('travel.manage')){assignmentForm();driverForm();}
 }
 function legForm(l={}){header();const p=panel(l.id?'Edit Travel Leg':'Add Travel Leg');p.append(el('p','Leave unverified times blank. Editing a leg invalidates all prior itinerary confirmations.',{class:'team-warning'}));let label,departure,arrival,from,to,confirmed;const f=form(p,async()=>{await rpc('leg_save',{...(l.id?{id:l.id,revision:l.revision}:{}),label:label.value,departure_at:departure.value?new Date(departure.value).toISOString():null,arrival_at:arrival.value?new Date(arrival.value).toISOString():null,departure_location:from.value,destination:to.value,itinerary_confirmed:confirmed.value==='true'});await load('travel');},'Save Travel Leg');label=field(f,'Travel Leg Label','label','text',l.label||'');const zone=Intl.DateTimeFormat().resolvedOptions().timeZone;departure=field(f,'Confirmed Departure Time ('+zone+')','departure','datetime-local',localDate(l.departure_at),false);arrival=field(f,'Arrival Time, if Confirmed ('+zone+')','arrival','datetime-local',localDate(l.arrival_at),false);from=field(f,'Departure Location','from','text',l.departure_location||'',false);to=field(f,'Destination','to','text',l.destination||'',false);confirmed=select(f,'Itinerary Confirmation','confirmed',[['false','Details Unconfirmed'],['true','Departure, Locations and Details Verified']],String(l.itinerary_confirmed||false));f.finish();}
 function vehicleForm(v={}){header();const p=panel(v.id?'Edit Vehicle':'Add Vehicle');p.append(el('p','Total seats include the driver. Vehicle edits require releasing occupants and invalidate previous driver qualification reviews.'));let label,type,total,passengers,accessible,carrying,active,notes;const f=form(p,async()=>{await rpc('vehicle_save',{...(v.id?{id:v.id,revision:v.revision}:{}),label:label.value,vehicle_type:type.value,total_capacity:Number(total.value),passenger_capacity:Number(passengers.value),accessible_seats:accessible.value===''?null:Number(accessible.value),passenger_carrying:carrying.value==='true',active:active.value==='true',notes:notes.value});await load('travel');},'Save Vehicle');label=field(f,'Vehicle Label','label','text',v.label||'');type=field(f,'Vehicle Type','type','text',v.vehicle_type||'');total=field(f,'Total Seats Including Driver','total','number',v.total_capacity??'',true,{min:1,max:500,step:1});passengers=field(f,'Passenger Seat Limit','passengers','number',v.passenger_capacity??'',true,{min:0,max:499,step:1});accessible=field(f,'Accessible Passenger Seats, if Verified','accessible','number',v.accessible_seats??'',false,{min:0,max:499,step:1});carrying=select(f,'Passenger Carrying','carrying',[['true','May Carry Passengers'],['false','Equipment Only']],String(v.passenger_carrying??true));active=select(f,'Roster Status','active',[['true','Active'],['false','Inactive']],String(v.active??true));notes=field(f,'Operational Vehicle Notes','notes','textarea',v.notes||'',false,{maxlength:2000});f.finish();}
 function assignmentForm(){const p=panel('Assign an Approved Participant');p.append(el('p','Only individually approved participants with reviewed availability, age and any guardian authority may take a seat. Confirmation is a separate action.'));let participant,leg,vehicle,role;const f=form(p,async()=>{await rpc('assignment_save',{member_id:participant.value,leg_id:leg.value,vehicle_id:vehicle.value,seat_role:role.value});await load('travel');},'Reserve Seat');participant=select(f,'Reviewed Participant','member',members.filter(m=>m.status==='approved'&&m.travel_ready).map(m=>[m.id,name(m)]));leg=select(f,'Travel Leg','leg',legOptions());vehicle=select(f,'Vehicle','vehicle',vehicleOptions());role=select(f,'Seat Role','role',[['passenger','Passenger'],['driver','Responsible Driver'],['co_driver','Co-Driver']]);f.finish();}
 function driverForm(){const p=panel('Driver Qualification Review');p.append(el('p','Review qualifications for the specific vehicle independently. Applicant RV / big rig experience is self-reported.'));for(const r of roster.driver_reviews)p.append(el('p',name(members.find(m=>m.id===r.member_id)||{first_name:'Participant',last_name:''})+' / '+(roster.vehicles.find(v=>v.id===r.vehicle_id)?.label||'')+' · '+(r.qualified?'Qualified by Staff Review':'Not Qualified')));let driver,vehicle,qualified,why;const f=form(p,async()=>{const old=roster.driver_reviews.find(r=>r.member_id===driver.value&&r.vehicle_id===vehicle.value);await rpc('driver_review',{member_id:driver.value,vehicle_id:vehicle.value,qualified:qualified.value==='true',revision:old?.revision||0,reason:why.value});await load('travel');},'Save Driver Qualification');driver=select(f,'Reviewed Adult Participant','driver',members.filter(m=>m.status==='approved'&&m.travel_ready&&(m.age>=18||m.adult_reviewed)).map(m=>[m.id,name(m)]));vehicle=select(f,'Specific Vehicle','vehicle',vehicleOptions());qualified=select(f,'Independent Qualification Decision','qualified',[['true','Qualified for This Vehicle'],['false','Not Qualified / Revoke Qualification']]);why=reason(f);f.finish();}
 function assignmentChange(a){header();const p=panel('Review Assignment Change');p.append(el('p','Reassignment preserves the cancelled original and reserves the replacement atomically. A failed change keeps the original seat.'));let action,vehicle,role,why;const f=form(p,async()=>{await rpc(action.value,{assignment_id:a.id,revision:a.revision,vehicle_id:vehicle.value||null,seat_role:role.value||null,reason:why.value});await load('travel');},'Save Assignment Change');action=select(f,'Action','action',[['assignment_reassign','Reassign on the Same Travel Leg'],['assignment_cancel','Cancel This Seat']]);vehicle=select(f,'Replacement Vehicle (for Reassignment)','vehicle',vehicleOptions(),'',false);role=select(f,'Replacement Seat Role (for Reassignment)','role',[['passenger','Passenger'],['driver','Responsible Driver'],['co_driver','Co-Driver']],'',false);why=reason(f);f.finish();}
 function showManifests(){const p=panel('Private Travel Manifest');p.append(el('p','Choose an explicit travel leg. Names and travel assignments are restricted to this event. Review confirmation validity before using an itinerary.'));let leg,vehicle;const results=el('section',null,{class:'team-card team-print'});const f=form(p,async()=>{const rows=await rpc('manifest',{leg_id:leg.value,...(vehicle.value?{vehicle_id:vehicle.value}:{})});results.replaceChildren(el('h2','Private Travel Manifest'));table(results,'Current Reserved Seats',['Participant','Vehicle','Seat Role','Assignment','Current Itinerary'],rows.map(x=>[x.name,x.vehicle,stateLabel(x.seat_role),stateLabel(x.state),x.confirmation_valid?'Confirmed':x.itinerary_confirmed?'Review Required':'Times Unconfirmed']));},'View Manifest');leg=select(f,'Travel Leg','leg',legOptions());vehicle=select(f,'Vehicle (Optional)','vehicle',vehicleOptions(),'',false);f.finish();p.append(results);if(can('travel.export')){const actions=el('div',null,{class:'team-actions'});const exportData=async()=>{if(!leg.value)throw Error('Choose a travel leg first.');return rpc('csv',{leg_id:leg.value,...(vehicle.value?{vehicle_id:vehicle.value}:{})})};actions.append(button('Download Scoped CSV',async()=>{const data=await exportData(),url=URL.createObjectURL(new Blob([data.csv],{type:'text/csv;charset=utf-8'})),a=el('a',null,{href:url,download:data.filename});a.click();setTimeout(()=>URL.revokeObjectURL(url),0)}),button('Print Scoped Manifest',async()=>{await exportData();const rows=await rpc('manifest',{leg_id:leg.value,...(vehicle.value?{vehicle_id:vehicle.value}:{})});const old=root.querySelector('[data-print-manifest]');if(old)old.remove();const print=el('section',null,{class:'team-card team-print','data-print-manifest':''});print.append(el('h2',context.name+' · Private Travel Manifest'));table(print,'Travel Leg: '+(roster.legs.find(l=>l.id===leg.value)?.label||''),['Participant','Vehicle','Seat Role','Assignment','Current Itinerary'],rows.map(x=>[x.name,x.vehicle,stateLabel(x.seat_role),stateLabel(x.state),x.confirmation_valid?'Confirmed':'Unconfirmed / Review Required']));root.append(print);window.print();}));p.append(actions);}}
 async function chooseCampaign(stamp) {
  root.replaceChildren(el('p','Loading available Team & Travel campaigns…',{role:'status'}));
  const rows = await request('outreach_registration_workspace',{
   p_action:'campaigns',p_campaign:null,p_payload:{}
  },stamp);
  const campaignId = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
  const campaigns = Array.isArray(rows)
   ? rows.filter(row => typeof row?.id === 'string' && campaignId.test(row.id) && typeof row.name === 'string')
   : [];
  const available = await Promise.all(campaigns.map(async row => {
   try {
    const { data, error } = await auth.client.rpc('outreach_team_workspace',{
     p_action:'context',p_campaign:row.id,p_payload:{}
    });
    return !error && data?.campaign_id === row.id && Array.isArray(data.capabilities)
      && data.capabilities.some(capability => capability === 'team.view' || capability === 'travel.view') ? row : null;
   } catch {
    return null;
   }
  }));
  if (stamp !== epoch || !root.isConnected) return;
  const choices = available.filter(Boolean).sort((left,right) => left.name.localeCompare(right.name));
  root.replaceChildren(el('h1','Choose a Team & Travel Campaign'));
  if (!choices.length) {
   root.append(el('p','No Team & Travel campaigns are available to this account.'));
   return;
  }
  const list = el('nav',null,{class:'team-actions','aria-label':'Authorized Team & Travel Campaigns'});
  for (const row of choices) {
   list.append(el('a',row.name,{
    href:'staff-outreach-team-travel.html?' + new URLSearchParams({campaign:row.id}),
    class:'campaign-button'
   }));
  }
  root.append(list);
 }
 async function boot(){
  const stamp=++epoch;
  try{
   user=await auth?.getUser();
   if(stamp!==epoch)return;
   if(!user){denied();return;}
   const chooser = new URLSearchParams(location.search).getAll('choose');
   if(!campaign && chooser.length===1 && chooser[0]==='campaign'){await chooseCampaign(stamp);return;}
   if(!campaign){applications=await p0('list',{offset:0});campaign=applications.campaign_id;}
   await load(view);
  }catch(e){showError(e)}
 }
 auth?.client?.auth.onAuthStateChange((_event,session)=>{if(session?.user?.id!==user?.id){clear();user=null;setTimeout(boot,0)}});
 window.addEventListener('pagehide',clear);
 window.addEventListener('focus',()=>{if(context)rpc('context').catch(showError)});
 boot();
})();
