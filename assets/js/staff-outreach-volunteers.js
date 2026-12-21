(() => {
 'use strict';const root=document.getElementById('staff-volunteers'),auth=window.ChampionLifeAuth,cfg=window.CHAMPION_LIFE_SUPABASE;if(!root)return;
 const el=(tag,text,attrs={})=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;for(const[k,v]of Object.entries(attrs))n.setAttribute(k,v);return n};let generation=0,user,status,content,offset=0,campaign=null,canControlIntake=false;
 function matchesSelection(data,id){
  if(campaign && data?.campaign_id===campaign && (id===undefined || data.id===id))return true;
  status.textContent='The results do not match the selected campaign. Refresh and try again.';
  return false;
 }
 const summary=document.querySelector('.staff-page-heading h1 + p');
 const defaultSummary=summary?.textContent;
 function campaignSummary(mission){
  if(summary)summary.textContent=mission?'Review signup types and deposit acknowledgments for St Thomas Mission Outreach.':defaultSummary;
 }
 const missionFields=a=>[
  ['Signup type',a.signup_type],
  ['$200 non-refundable deposit acknowledged',a.deposit_acknowledged===true?'Yes':'No']
 ];
 function fieldList(fields){
  const dl=el('dl');
  for(const[label,value]of fields)dl.append(el('dt',label),el('dd',value||'Not provided'));
  return dl;
 }
 const signIn=()=>el('a','Sign In to Volunteer Review',{href:'outreach-login.html?next='+encodeURIComponent(location.pathname+location.search)});
 const stateLabel=value=>String(value??'').replace(/[_.]/g,' ').replace(/\b[a-z]/g,c=>c.toUpperCase());
 const date=value=>new Date(value).toLocaleString('en-US',{dateStyle:'medium',timeStyle:'short'});
 let decisionsAvailable=false;
 function clear(message){generation++;campaignSummary(false);root.replaceChildren(el('p',message,{role:'alert'}),el('a','Return to Staff Home',{href:window.StaffSections?.home || 'staff-people.html'}))}
 async function request(name,args,edge=false){const g=generation;try{const session=await auth?.getSession();if(g!==generation)throw Error('Account changed.');if(!session||session.user.id!==user?.id){clear('Your session has expired. Sign in to continue.');throw Error('Sign in required.')}
 const r=await fetch(cfg.url+(edge?'/functions/v1/':'/rest/v1/rpc/')+name,{method:'POST',headers:{apikey:cfg.publishableKey,Authorization:'Bearer '+session.access_token,'Content-Type':'application/json'},body:JSON.stringify(args),signal:AbortSignal.timeout(35000)}),data=await r.json();if(g!==generation)throw Error('Account changed.');if(!r.ok){if(r.status===401||r.status===403||data.code==='42501')clear('Your session or volunteer review access is no longer available.');throw Error(r.status===401||r.status===403?'Access unavailable.':'Could not complete this request. Refresh before retrying.')}return data}catch(e){e.requestGeneration=g;e.stale=g!==generation;throw e}}
 function showError(error,fallbackGeneration){if(error.stale||(error.requestGeneration??fallbackGeneration)!==generation)return;if(status?.isConnected)status.textContent=error.message;else root.replaceChildren(el('p','Workspace unavailable. Refresh and sign in again.',{role:'alert'}))}
 const rpc=(action,data={})=>request('outreach_volunteer_workspace',{p_action:action,p_data:action==='campaigns'?{}:{...data,campaign_id:campaign}});
 function button(label,run){const b=el('button',label,{type:'button',class:'staff-action'}),g=generation;b.onclick=async()=>{if(g!==generation)return;b.disabled=true;try{await run()}catch(e){showError(e,g)}finally{b.disabled=false}};return b}
 function applicationRow(a,mission){
  const g=generation,name=(a.first_name+' '+a.last_name).trim();
  const card=el('article',null,{class:'staff-person-card'});
  const actions=el('div',null,{class:'volunteer-actions',role:'group','aria-label':'Review '+name});
  card.append(el('h3',name),el('p',a.reference+' · '+stateLabel(a.status)+' · '+date(a.submitted_at)));
  if(mission)card.append(fieldList(missionFields(a)));
  else card.append(el('p','Confirmation: '+stateLabel(a.confirmation_state)+(a.provider_status?' / '+stateLabel(a.provider_status):'')));
  async function decide(next){
   if(!card.isConnected||!decisionsAvailable)return;
   for(const b of actions.children)b.disabled=true;
   status.textContent='Saving decision…';
   try{
    const saved=await rpc('decision',{id:a.id,revision:a.revision,status:next});
    if(g!==generation||!matchesSelection(saved,a.id))return;
    if(saved.status!==next||saved.revision!==a.revision+1)throw Error('Could not confirm the decision. Refresh before retrying.');
    const updated=applicationRow({...a,status:saved.status,revision:saved.revision},mission);
    card.replaceWith(updated);
    updated.querySelector('button:last-child').focus({preventScroll:true});
    status.textContent=name+' · '+stateLabel(saved.status);
   }finally{
    for(const b of actions.children)b.disabled=false;
   }
  }
  if(decisionsAvailable&&a.status!=='cancelled'){
   if(a.status!=='application_approved'){
    const approve=button('Approve',()=>decide('application_approved'));
    approve.classList.add('campaign-gold');
    actions.append(approve);
   }
   if(a.status!=='not_selected')actions.append(button('Decline',()=>decide('not_selected')));
  }
  actions.append(button('Review Application',()=>detail(a.id)));
  card.append(actions);
  return card;
 }
 async function list(){
  const g=++generation;
  content.replaceChildren();status.textContent='Loading…';
  const data=await rpc('list',{offset});
  if(g!==generation || !matchesSelection(data))return;
  status.textContent='';
  const mission=data.campaign_code==='st_thomas_2027';
  campaignSummary(mission);
  const count=data.received+' '+(data.received===1?'application':'applications')+' received';
  content.append(el('h2',data.name),el('p',mission?count:count+' · Team approval and vehicle assignments require separate review.'));
  canControlIntake=data.intake_control_available===true;
  if(canControlIntake){
   content.append(el('p',data.settings.enabled?'Public intake is enabled.':'Public intake is disabled.'),
    button(data.settings.enabled?'Pause Public Intake':'Enable Public Intake',async()=>{
     await rpc('settings',{revision:data.settings.revision,enabled:!data.settings.enabled});
     if(g===generation)await list();
    }));
  }
  decisionsAvailable=data.application_decisions===true;
  if(!decisionsAvailable&&data.applications.length)content.append(el('p','List decisions are unavailable until the volunteer workspace is updated. You can still review individual applications.'));
  for(const a of data.applications)content.append(applicationRow(a,mission));
  if(!data.applications.length)content.append(el('p','No applications received.'));
  if(offset>0)content.append(button('Previous Applications',async()=>{offset=Math.max(0,offset-100);await list()}));
  if(offset+100<data.received)content.append(button('Next Applications',async()=>{offset+=100;await list()}));
 }
 async function detail(id){
  const g=++generation;
  content.replaceChildren();status.textContent='Loading…';
  const a=await rpc('detail',{id});
  if(g!==generation || !matchesSelection(a,id))return;
  status.textContent='';
  const mission=a.campaign_code==='st_thomas_2027';
  campaignSummary(mission);
  content.append(button('Back to Applications',list),el('h2',(a.first_name+' '+a.last_name).trim()),el('p',a.reference+' · '+stateLabel(a.status)));
  const fields=[['Email',a.email],['Phone Number',a.phone]];
  if(mission){
   fields.push(...missionFields(a));
   if(a.submitted_at)fields.push(['Submitted',date(a.submitted_at)]);
  }else{
   fields.push(['I would like to attend the outreach',a.attendance],
    ['Do you have experience driving an RV or Big Rig?',a.rv_experience],
    ['Pick One',a.travel_choice==='ride_with_team'?'I would like to ride with the team':a.travel_choice==='drive_self'?'I will be driving myself':null],
    ['If driving yourself please list all who will be riding with you.',a.passenger_names],
    ['Any Additional Information?',a.additional_information]);
  }
  content.append(fieldList(fields));
  if(!mission)content.append(el('p','Companion names are unverified application text. No Person, household, account, approval or vehicle assignment is created from this form.'));
  const label=el('label','Review Status'),select=el('select',null,{name:'review_status'});
  const statuses=['pending','under_review','waitlisted','not_selected','cancelled'];
  if(decisionsAvailable||a.status==='application_approved')statuses.push('application_approved');
  for(const v of statuses){
   const o=el('option',stateLabel(v),{value:v});o.selected=a.status===v;select.append(o);
  }
  label.append(select);
  const notes=el('label','Private Review Note'),note=el('textarea',null,{maxlength:'2000',rows:'4'});
  note.value=a.review_note||'';notes.append(note);
  content.append(label,notes,button('Save Review',async()=>{
   await rpc('review',{id,revision:a.revision,status:select.value,note:note.value});
   if(g===generation)await detail(id);
  }));
  if(!mission){
   content.append(el('h3','Confirmation Delivery'),el('p',stateLabel(a.confirmation.state)+' · '+a.confirmation.attempts+' attempts · '+(a.confirmation.provider_status?stateLabel(a.confirmation.provider_status):'Delivery Not Yet Confirmed')));
   if(a.confirmation.last_error)content.append(el('p',a.confirmation.last_error));
   if(a.confirmation.provider_id)content.append(el('a','Review Delivery in Resend',{href:'https://resend.com/emails/'+a.confirmation.provider_id,target:'_blank',rel:'noopener noreferrer'}));
   if(canControlIntake&&['pending','sending'].includes(a.confirmation.state)&&a.confirmation.attempts<3)content.append(button('Retry Pending Confirmation',async()=>{
    await request('outreach-volunteer-submit',{action:'retry_confirmation',id},true);
    if(g===generation)await detail(id);
   }));
  }
  content.append(el('h3','Application History'));
  for(const h of a.history){
   const fields=Object.entries(h.metadata||{}).filter(([,value])=>value!=null&&value!=='')
    .map(([key,value])=>stateLabel(key)+': '+(['before','after','status','state'].includes(key)?stateLabel(value):value));
   content.append(el('p',[date(h.created_at),stateLabel(h.kind),...fields].join(' · ')));
  }
 }
 async function boot(){
  const g=++generation;root.replaceChildren();campaignSummary(false);campaign=null;offset=0;
  try{
   user=await auth?.getUser();if(g!==generation)return;
   if(!user){root.append(signIn());return}
   status=el('p','Loading…',{role:'status'});content=el('div');root.append(status,content);
   const campaigns=await rpc('campaigns');if(g!==generation)return;
   if(campaigns.length===0){status.textContent='No volunteer campaigns are available for your access.';return}
   const label=el('label','Volunteer Campaign'),picker=el('select');
   picker.append(el('option','Choose a Campaign',{value:''}));
   for(const item of campaigns)picker.append(el('option',item.name,{value:item.id}));
   label.append(picker);root.prepend(label);
   async function selectCampaign(id){
    campaign=id;offset=0;picker.value=id;campaignSummary(false);
    if(id){try{await list()}catch(error){showError(error,generation)}return}
    generation++;content.replaceChildren();status.textContent='Choose a campaign to review applications.';
   }
   picker.addEventListener('change',()=>{
    const url=new URL(location.href);
    if(picker.value)url.searchParams.set('campaign',picker.value);
    else url.searchParams.delete('campaign');
    history.replaceState(history.state,'',url);
    selectCampaign(picker.value);
   });
   const selectedCampaign=new URLSearchParams(location.search).get('campaign');
   if(selectedCampaign!==null&&!campaigns.some(item=>item.id===selectedCampaign)){
    status.textContent='The requested volunteer campaign is unavailable for your access.';return;
   }
   await selectCampaign(selectedCampaign??(campaigns.length===1?campaigns[0].id:''));
  }catch(e){showError(e,g)}
 }
 auth?.client.auth.onAuthStateChange((_event,session)=>{if(session?.user?.id!==user?.id){generation++;root.replaceChildren();setTimeout(boot,0)}});window.addEventListener('pagehide',()=>{generation++;root.replaceChildren()});window.addEventListener('pageshow',event=>{if(event.persisted){root.replaceChildren();location.reload()}});boot();
})();
