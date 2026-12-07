(()=>{'use strict';const root=document.getElementById('outreach-registration-staff'),auth=window.ChampionLifeAuth,el=window.OutreachUI.el,forms=window.OutreachRegistrationForm,workbooks=window.OutreachRegistrationWorkbooks;root.className='registration-app';let generation=0,user=null,context=null,selected=null,view='list',search='';
 const campaign = new URLSearchParams(location.search).get('campaign')?.toLowerCase() || null;
 const registrationPage = 'staff-outreach-registration.html';
 const loginPage = 'outreach-login.html?next='+encodeURIComponent(location.pathname+location.search);
 const campaignLink = (page, id) => page+'?campaign='+encodeURIComponent(id);
 let decisionOffset = 0;
 const available = g => g === generation && root.isConnected;
 const stateLabel=value=>String(value??'').replace(/[_.]/g,' ').replace(/\b[a-z]/g,c=>c.toUpperCase());
 const can=cap=>context?.capabilities?.includes(cap),button=(text,fn,gold=false)=>{const b=el('button',text,{type:'button',class:gold?'campaign-gold':''});b.onclick=async()=>{if(!b.isConnected)return;b.disabled=true;try{await fn()}catch(e){report(e)}finally{b.disabled=false}};return b};
 function notice(message){let p=root.querySelector('[data-error]');if(!p){p=el('p','',{role:'alert',class:'registration-message','data-error':''});root.prepend(p)}p.textContent=message}
 function report(error) {
  if (error.stale || !root.isConnected) return;
  if (error.denied) deny(error.status);
  else notice(error.message);
 }
 function clear() {
  generation++;
  context = null;
  selected = null;
  view = 'list';
  search = '';
  decisionOffset = 0;
  root.replaceChildren();
 }
 function deny(status) {
  clear();
  const signedOut = status === 401;
  const panel = el('section',null,{class:'campaign-denied'});
  panel.append(
   el('img',null,{src:'assets/images/logo-gold.png',alt:'Champion Life'}),
   el('span','STAFF ACCESS',{class:'eyebrow'}),
   el('h1',signedOut?'Sign In to Continue':'Registration Access Unavailable'),
   el('p',signedOut?'Sign in with your authorized Outreach staff account.':'You do not have access to this campaign registration workspace.'),
   el('a',signedOut?'Sign In':'Return to Staff Dashboard',{class:'campaign-button campaign-gold',href:signedOut?loginPage:'staff-people.html'})
  );
  if (!signedOut && campaign) panel.append(el('a','Choose a Campaign',{class:'campaign-button',href:registrationPage}));
  root.append(panel);
 }
 function rpc(action,p={},target=campaign) {
  return request('outreach_registration_workspace',{p_action:action,p_campaign:target,p_payload:p});
 }
 async function request(name,params,{allowMissing=false}={}) {
  const g = generation;
  if (!auth?.client) throw Error('Workspace unavailable.');
  let response;
  try {
   response = await auth.client.rpc(name,params);
  } catch (error) {
   if (!available(g)) throw Object.assign(Error('Workspace changed'),{stale:true});
   throw error;
  }
  if (!available(g)) throw Object.assign(Error('Workspace changed'),{stale:true});
  const {data,error,status} = response;
  if (error) {
   if (allowMissing && (error.code === 'PGRST202' || error.code === '42883')) return null;
   const code = status || error.status;
   if (error.code === '42501' || code === 401 || code === 403) {
    throw Object.assign(Error('Access denied'),{denied:true,status:code===401?401:403});
   }
   throw Object.assign(Error(error.message || 'Unable to save. Reload and retry.'),{code:error.code});
  }
  return data;
 }
 async function registrationCampaigns() {
  let scope;
  try {
   scope = await request('outreach_city_scope',{});
  } catch (error) {
   // A site and its database can be deployed independently.
   if (['PGRST202','42883'].includes(error.code)) return rpc('campaigns',{},null);
   throw error;
  }
  if (!Array.isArray(scope?.campaigns)) throw Error('Campaign access could not be loaded. Reload and retry.');
  return scope.campaigns.filter(row => row.modules?.includes('registration'));
 }
 function panel(title){const p=el('section',null,{class:'campaign-panel'});p.append(el('h2',title));root.append(p);return p}
 function header(g, decisionRoster = false) {
  root.replaceChildren();
  const heading = el('div',null,{class:'campaign-heading'});
  const title = el('div');
  const actions = el('div',null,{class:'registration-actions no-print'});
  title.append(el('span','OUTREACH REGISTRATION',{class:'eyebrow'}),el('h1',context.name));
  actions.append(
   el('a','Choose a Campaign',{class:'campaign-button',href:registrationPage}),
   button('Registrations',showList)
  );
  if (!decisionRoster) {
   if (can('registration.manage')) actions.append(button('Add Walk-Up',walkup,true));
   if (can('registration.export')) actions.append(button('Export CSV',exportCSV),button('Print Backup Roster',printRoster));
   if (context.admin) actions.append(button('Configuration',setup));
  }
  if (workbooks && can('registration.export')) actions.append(
   button('Export Pre-Registration List',()=>exportWorkbook('households')),
   button('Export Follow-Up List',()=>exportWorkbook('individuals'))
  );
  if (context.can_manage_access) actions.append(button('Access',access));
  heading.append(title,actions);
  root.append(heading);
  void addCampaignLinks(actions,g);
 }
 function showDecisionRegistrations(p, data) {
  p.append(el('p',`${data.count} ${data.count === 1 ? 'registration' : 'registrations'}`));
  const filter = el('form',null,{class:'campaign-filter'});
  const input = forms.field(filter,'Name, Email or Phone','search',search,false);
  filter.append(el('button','Search',{type:'submit',class:'campaign-gold'}));
  filter.onsubmit = event => {
   event.preventDefault();
   search = input.value;
   decisionOffset = 0;
   void showList();
  };
  p.append(filter);
  for (const registration of data.registrations) {
   const row = el('article',null,{class:'registration-member'});
   const date = new Date(registration.registered_at).toLocaleDateString('en-US',{timeZone:'America/Chicago'});
   row.append(
    el('h3',`${registration.first_name} ${registration.last_name}`),
    el('p',`${stateLabel(registration.decision)} · ${date}`),
    el('p',[registration.email,registration.phone].filter(Boolean).join(' · ')),
    el('p',registration.consent?'Follow-up consent recorded':'Follow-up consent unavailable')
   );
   if (registration.prayer_request) {
    const prayer = el('details');
    prayer.append(el('summary','Prayer Request'),el('p',registration.prayer_request));
    row.append(prayer);
   }
   p.append(row);
  }
  if (!data.registrations.length) p.append(el('p','No decision registrations match this search.'));
  const move = offset => {
   decisionOffset = offset;
   return showList();
  };
  if (data.offset > 0) p.append(button('Previous',()=>move(Math.max(0,data.offset-data.page_size))));
  if (data.offset+data.page_size < data.count) p.append(button('Next',()=>move(data.offset+data.page_size)));
 }
 async function addCampaignLinks(actions,g) {
  let result;
  try {
   result = await auth.client.rpc('outreach_team_workspace',{p_action:'context',p_campaign:campaign,p_payload:{}});
  } catch {
   return;
  }
  if (!available(g) || !actions.isConnected || result?.error || result?.data?.campaign_id !== campaign) return;
  const info = result.data;
  if (Array.isArray(info.capabilities) && info.capabilities.some(capability => capability === 'team.view' || capability === 'travel.view')) {
   actions.append(el('a','Team & Travel',{class:'campaign-button',href:campaignLink('staff-outreach-team-travel.html',campaign)}));
  }
  if (info.application_review_allowed === true) {
   actions.append(el('a','Volunteer Applications',{class:'campaign-button',href:campaignLink('staff-outreach-volunteers.html',campaign)}));
  }
 }
 async function refresh(action,fn){const g=++generation;root.replaceChildren(el('p','Loading registration workspace…',{role:'status'}));try{context=await rpc('context');if(!available(g))return;if(action!=='list'||context.config!==null)header(g);await fn(g)}catch(e){if(!available(g))return;root.replaceChildren();report(e)}}
 async function showList(){view='list';selected=null;await refresh('list',async g=>{
  if (context.config === null) {
   const roster = await request('outreach_decision_registration_roster',{
    p_campaign:campaign,p_search:search,p_offset:decisionOffset
   },{allowMissing:true});
   if (!available(g)) return;
   header(g,Boolean(roster));
   if (roster) {
    showDecisionRegistrations(panel('Decision Registrations'),roster);
    return;
   }
  }
  const data=await rpc('list',{search});if(g!==generation)return;const summary=el('section',null,{class:'registration-summary','aria-label':'Campaign Attendance Totals'});summary.append(el('h2','Campaign Totals'),el('p','All active campaign registrations. These totals stay fixed when you search.'));
 const cards=(items,kind)=>{const row=el('div',null,{class:kind});for(const[key,label]of items){const card=el('div',null,{class:'campaign-stat','data-metric':key});card.append(el('span',label),el('strong',String(data.summary[key]??0)));row.append(card);}return row;};
 summary.append(cards([['households','Registrations'],['adults','Adults'],['minors','Kids'],['attendees','Total Attending']],'registration-summary-cards'));
 const checked=el('details',null,{class:'registration-checkin-summary'});checked.append(el('summary','Event-Day Check-In Totals (Separate)'),cards([['checked_in_adults','Checked In Adults'],['checked_in_minors','Checked In Kids'],['checked_in','Total Checked In']],'registration-checkin-cards'));summary.append(checked);root.append(summary);
 const p=panel('Household Lookup'),f=el('form',null,{class:'campaign-filter'}),q=forms.field(f,'Name, Phone, Email or Reference','search',search,false),submit=el('button','Search',{type:'submit',class:'campaign-gold'});f.append(submit);f.onsubmit=e=>{e.preventDefault();search=q.value;showList()};p.append(f);for(const r of data.registrations){const row=el('article',null,{class:'registration-row'}),text=el('div');text.append(el('h3',r.name),el('p',r.reference+' · '+r.attendees+' attendee(s)'),el('p',r.phone+' · '+stateLabel(r.source)+' · '+stateLabel(r.status)));row.append(text,button('Open Household',()=>detail(r.id),true));p.append(row)}if(!data.registrations.length)p.append(el('p','No households match this search.'))})}
 async function detail(id){selected=id;view='detail';await refresh('detail',async g=>{const r=await rpc('detail',{registration_id:id});if(g!==generation)return;const p=panel(r.first_name+' '+r.last_name);p.append(el('p',r.reference,{class:'registration-reference'}),el('p',r.phone+' · '+r.email),el('p','Source: '+stateLabel(r.source)+' · '+stateLabel(r.status)));if(r.address)p.append(el('p',r.address));if(r.emergency_phone)p.append(el('p','Emergency Phone: '+r.emergency_phone));if(r.submitted_at)p.append(el('p','Registered: '+new Date(r.submitted_at).toLocaleString('en-US',{timeZone:context.config?.timezone||'UTC'})+' · '+(context.config?.timezone||'UTC')));if(r.consents)p.append(el('p','Media Consent: '+(r.consents.media?'Yes':'No')));if(r.notes)p.append(el('p',r.notes));if(can('registration.manage')){const edit=el('details',null,{class:'no-print'});edit.append(el('summary','Edit Household'));const f=el('div',null,{class:'campaign-form'}),inputs={};for(const[k,label,type]of[['first_name','First Name','text'],['last_name','Last Name','text'],['email','Email','email'],['phone','Phone','tel'],...(!context.config?.structured_address?[['address','Address','textarea']]:[]),['emergency_phone','Emergency Phone','tel'],['notes','Private Operational Notes','textarea']])inputs[k]=forms.field(f,label,type,r[k]||'',!['address','notes','emergency_phone'].includes(k));const addressInputs={};if(context.config?.structured_address)for(const[k,label]of[['street','Street Address'],['line2','Address Line 2'],['city','City'],['state','State / Province'],['postal','Postal / ZIP Code']])addressInputs[k]=forms.field(f,label,'text',r.address_details?.[k]||'',k!=='line2');const state=forms.select(f,'Registration Status',['submitted','confirmed','checked_in','cancelled','no_show','closed'].map(v=>[v,stateLabel(v)]));state.value=r.status;edit.append(f,button('Save Household',async()=>{await rpc('update',{registration_id:id,revision:r.revision,...Object.fromEntries(Object.entries(inputs).map(([k,i])=>[k,i.value])),status:state.value,...(context.config?.structured_address?{address_details:Object.fromEntries(Object.entries(addressInputs).map(([k,i])=>[k,i.value]))}:{})});await detail(id)},true));p.append(edit)}
  const members=panel('Attendees & Check-In');for(const a of r.attendees.filter(a=>a.active)){const card=el('article',null,{class:'registration-member'});card.append(el('h3',a.first_name+' '+a.last_name),el('p','Age '+a.age+' · '+stateLabel(a.relationship)+(a.age<18?' · Guardian: '+a.guardian_relationship:'')),el('p',a.waiver_covered?'Waiver Covered':'Waiver Missing',{class:'registration-status'}),el('p',a.checked_in_at?'Checked In · '+new Date(a.checked_in_at).toLocaleString():'Not Checked In'),el('p','Prize: '+(a.prize_participation?(a.prize_choice||'Participating'):'Not Participating')+' · '+(a.present_to_win?'Present and Eligible':a.prize_participation?'Event-Day Check-In Required':'No Prize Participation')));if(a.wristband)card.append(el('p','Wristband/Reference: '+a.wristband));if(a.notes)card.append(el('p',a.notes));const actions=el('div',null,{class:'registration-actions no-print'});
   if(can('checkin.manage')){if(!a.checked_in_at){const wrist=forms.field(card,'Wristband/Reference (Optional)','text',a.wristband,false),b=button('Check In Attendee',async()=>{await rpc('checkin',{registration_id:id,attendee_id:a.id,wristband:wrist.value});await detail(id)},true);b.disabled=!a.attending||context.config?.waiver_required&&!a.waiver_covered;actions.append(b)}else{const reason=forms.field(card,'Reason for Check-In Correction','text','',true);actions.append(button('Reverse Check-In',async()=>{await rpc('reverse',{registration_id:id,attendee_id:a.id,reason:reason.value});await detail(id)}))}}
   if(can('registration.manage')&&!a.checked_in_at){const edit=el('details');edit.append(el('summary','Update Attendee'));const f=el('div',null,{class:'campaign-form'}),first=forms.field(f,'First Name','text',a.first_name),last=forms.field(f,'Last Name','text',a.last_name),age=forms.field(f,'Age','number',a.age),guardian=forms.field(f,'Guardian Relationship','text',a.guardian_relationship,a.age<18),notes=forms.field(f,'Operational Notes','textarea',a.notes,false),attending=forms.check(f,'Attending',a.attending),preferences=preferenceFields(f,a);edit.append(f,button('Save Attendee',async()=>{await rpc('attendee_update',{registration_id:id,attendee_id:a.id,revision:a.revision,first_name:first.value,last_name:last.value,age:Number(age.value),guardian_relationship:guardian.value,notes:notes.value,attending:attending.checked,...preferences()});await detail(id)}),button('Remove Attendee',async()=>{await rpc('attendee_update',{registration_id:id,attendee_id:a.id,revision:a.revision,active:false});await detail(id)}));card.append(edit)}card.append(actions);members.append(card)}
  const waivers=panel('Waiver Signatures');for(const w of r.signatures){const record=el('details',null,{class:'registration-signature'});record.append(el('summary',w.signer_name+' · '+stateLabel(w.signer_relationship)+' · Version '+w.version+(w.corrected?' · Corrected':'')+' · '+new Date(w.signed_at).toLocaleString()),el('div',w.text_snapshot,{class:'registration-waiver'}));if(w.media_text_snapshot)record.append(el('h3','Signed Media Release'),el('div',w.media_text_snapshot,{class:'registration-waiver'}),el('p','Media Consent: '+(w.media_consent?'Yes':'No')+' · Initials: '+(w.media_initials||'None')));for(const a of w.coverage_snapshot)record.append(el('p','Covers: '+a.first_name+' '+a.last_name+' · Age '+a.age));if(can('registration.manage')&&!w.corrected){const reason=forms.field(record,'Reason for Waiver Correction','text','',true);record.append(button('Invalidate Signature with Correction',async()=>{await rpc('waiver_correct',{registration_id:id,signature_id:w.id,reason:reason.value});await detail(id)}))}waivers.append(record)}
  if(can('registration.manage')){addEditor(members,r);signEditor(waivers,r)}
 })}
 function preferenceFields(f,a={}){const prize=forms.check(f,'Prize Participation',!!a.prize_participation),bike=forms.check(f,'Bike Interest',!!a.bike_interest),tablet=forms.check(f,'Tablet Only',!!a.tablet_only),choice=forms.select(f,'Prize Preference',[['','No Preference'],...(context.config?.prize_choices||[]).map(c=>[c.id,c.label])]);choice.value=a.prize_choice||'';const extras={};for(const x of context.config?.extra_fields||[]){const input=x.type==='boolean'?forms.select(f,x.label,[['','Choose'],['true','Yes'],['false','No']]):x.type==='choice'?forms.select(f,x.label,[['','Choose'],...(x.options||[]).map(o=>[o,o])]):forms.field(f,x.label,'text','',x.required);input.required=!!x.required;const v=a.answers?.[x.id];input.value=v===undefined?'':String(v);extras[x.id]={input,type:x.type}}return()=>({prize_participation:prize.checked,bike_interest:bike.checked,tablet_only:tablet.checked,prize_choice:choice.value||null,answers:Object.fromEntries(Object.entries(extras).map(([k,{input,type}])=>[k,type==='boolean'?(input.value===''?null:input.value==='true'):input.value]))})}
 function addEditor(panel,r){const d=el('details');d.append(el('summary','Add Household Attendee'));const f=el('form',null,{class:'campaign-form'}),key=crypto.randomUUID(),first=forms.field(f,'First Name'),last=forms.field(f,'Last Name'),age=forms.field(f,'Age','number'),relation=forms.select(f,'Relationship',[['spouse','Spouse'],['child','Child'],['dependent','Dependent'],['other','Other']]),guardian=forms.field(f,'Guardian Relationship','text','',false),preferences=preferenceFields(f);f.append(el('button','Add Attendee',{type:'submit',class:'campaign-gold'}));f.onsubmit=async e=>{e.preventDefault();try{await rpc('attendee_add',{registration_id:r.id,client_key:key,first_name:first.value,last_name:last.value,age:Number(age.value),relationship:relation.value,guardian_relationship:guardian.value,...preferences()});await detail(r.id)}catch(e){report(e)}};d.append(f);panel.append(d)}
 function signEditor(panel,r){if(!context.config?.waiver)return;const d=el('details');d.append(el('summary','Record a New Household Signature'),el('div',context.config.waiver.text,{class:'registration-waiver'}));const f=el('form'),key=crypto.randomUUID(),name=forms.field(f,'Signer Typed Legal Name'),relation=forms.select(f,'Signer Relationship',[['self','Self'],['parent','Parent'],['legal_guardian','Legal Guardian'],['authorized_adult','Authorized Adult']]),coverage=r.attendees.filter(a=>a.active).map(a=>[a.client_key,forms.check(f,'Cover '+a.first_name+' '+a.last_name)]),ack=forms.check(f,'I have read and acknowledge this waiver.'),authority=forms.check(f,'I am an adult authorized to sign for each selected attendee.');ack.required=true;authority.required=true;let mediaInitials;if(context.config.waiver.media_text){f.append(el('div',context.config.waiver.media_text,{class:'registration-waiver'}),el('p','Recorded Household Media Choice: '+(r.consents?.media?'Yes':'No')));if(r.consents?.media)mediaInitials=forms.field(f,'Media Release Initials','text','',context.config.waiver.media_initials_required);}f.append(el('button','Record Signature',{type:'submit',class:'campaign-gold'}));f.onsubmit=async e=>{e.preventDefault();try{await rpc('sign',{registration_id:r.id,request_key:key,version_id:context.config.waiver.id,signer_name:name.value,signer_relationship:relation.value,acknowledged:ack.checked,authority_acknowledged:authority.checked,covered_keys:coverage.filter(([,i])=>i.checked).map(([k])=>k),media_consent:!!r.consents?.media,media_initials:mediaInitials?.value||''});await detail(r.id)}catch(e){report(e)}};d.append(f);panel.append(d)}
 async function walkup(){view='walkup';selected=null;await refresh('walkup',async()=>{if(!context.config){notice('Configure registration and approved waiver before recording a walk-up.');return}root.append(el('h2','Walk-Up Household'));forms.mount(root,context.config,async payload=>{const result=await rpc('walkup',payload);const rows=await rpc('list',{search:result.reference}),id=rows.registrations[0]?.id;if(id)await detail(id);else forms.confirmation(root,context.config,result,payload)})})}
 async function exportCSV(){const r=await rpc('csv');forms.download(r.csv,'text/csv;charset=utf-8',r.filename)}
 async function exportWorkbook(kind) {
  const data = await request('outreach_registration_exports',{p_campaign:campaign,p_kind:kind},{allowMissing:true});
  if (data?.campaign_id !== campaign) throw Error('This workbook could not be loaded. Reload and try again.');
  const workbook = workbooks.build(kind,data);
  forms.download(workbook.bytes,workbooks.mime,workbook.filename);
 }
 async function printRoster(){await refresh('print',async g=>{await rpc('csv');const rows=await rpc('list'),p=panel('Private Campaign Backup Roster'),scroll=el('div',null,{class:'registration-scroll'}),table=el('table',null,{class:'registration-print'}),head=el('tr');for(const t of['Reference / Primary','Attendee / Age','Guardian / Phone','Waiver','Check-In','Prize'])head.append(el('th',t));table.append(head);for(const r of rows.registrations.filter(r=>['submitted','confirmed','checked_in'].includes(r.status))){const full=await rpc('detail',{registration_id:r.id});if(g!==generation)return;for(const a of full.attendees.filter(a=>a.active&&a.attending)){const tr=el('tr');for(const v of[r.reference+' / '+r.name,a.first_name+' '+a.last_name+' / '+a.age,a.guardian_relationship+' / '+r.phone,a.waiver_covered?'Covered':'Missing',a.checked_in_at?'Checked In':'Not Checked In',a.prize_choice||''])tr.append(el('td',v));table.append(tr)}}scroll.append(table);p.append(scroll,button('Print Private Roster',()=>window.print(),true))})}
 async function setup(){await refresh('setup',async()=>{const p=panel('Registration Configuration'),s=context.settings||{},f=el('form',null,{class:'campaign-form'}),slug=forms.field(f,'Public Campaign Slug','text',s.public_slug||''),enabled=forms.check(f,'Enable Public Registration',s.enabled),address=forms.check(f,'Require Address',s.address_required),required=forms.check(f,'Require Waiver for All Attending Members',s.waiver_required!==false),limit=forms.field(f,'Household Limit (Blank = Unlimited)','number',s.household_limit||'',false),opens=forms.field(f,'Opens At','datetime-local','',false),closes=forms.field(f,'Closes At','datetime-local','',false),instructions=forms.field(f,'Event-Day Instructions','textarea',s.instructions||'',false),prizes=forms.field(f,'Prize Choices JSON','textarea',JSON.stringify(s.prize_choices||[],null,2),false),extra=forms.field(f,'Exact Mapped Fields JSON','textarea',JSON.stringify(s.extra_fields||[],null,2),false);for(const[input,value]of[[opens,s.opens_at],[closes,s.closes_at]])if(value){const d=new Date(value);input.value=new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,16)}f.append(el('button','Save Registration Configuration',{type:'submit',class:'campaign-gold'}));f.onsubmit=async e=>{e.preventDefault();try{await rpc('configure',{revision:s.revision||0,public_slug:slug.value,enabled:enabled.checked,address_required:address.checked,waiver_required:required.checked,household_limit:limit.value?Number(limit.value):null,opens_at:opens.value?new Date(opens.value).toISOString():null,closes_at:closes.value?new Date(closes.value).toISOString():null,instructions:instructions.value,prize_choices:JSON.parse(prizes.value),extra_fields:JSON.parse(extra.value)});await setup()}catch(e){report(e)}};p.append(f);const w=panel('Publish Approved Waiver Version');w.append(el('p','Publish only reviewed campaign wording. Signed snapshots are immutable.'));const wf=el('form',null,{class:'campaign-form'}),key=forms.field(wf,'Reusable Template Key'),version=forms.field(wf,'Version','number'),effective=forms.field(wf,'Effective Date/Time','datetime-local'),text=forms.field(wf,'Exact Approved Waiver Text','textarea'),media=forms.field(wf,'Exact Approved Media Release Text','textarea','',false),mediaRequired=forms.check(wf,'Media Consent Required by Reviewed Source'),initialsRequired=forms.check(wf,'Media Initials Required by Reviewed Source');wf.append(el('button','Publish Immutable Version',{type:'submit'}));wf.onsubmit=async e=>{e.preventDefault();try{await rpc('waiver_publish',{template_key:key.value,version:Number(version.value),effective_at:new Date(effective.value).toISOString(),text:text.value,media_text:media.value,media_required:mediaRequired.checked,media_initials_required:initialsRequired.checked});await setup()}catch(e){report(e)}};w.append(wf)})}
 async function access(){await refresh('access',async g=>{const data=await rpc('assignments');if(g!==generation)return;const p=panel('Explicit Registration Access');p.append(el('p','Only registration capabilities are managed here. Configure an existing verified campaign assignment first.'));for(const a of data){const card=el('article',null,{class:'registration-member'});card.append(el('h3',a.email));const inputs={};for(const k of['registration.view','registration.manage','registration.export','checkin.manage'])inputs[k]=forms.check(card,k,a.capabilities.includes(k));const reason=forms.field(card,'Access Review Reason');card.append(button('Save Registration Capabilities',async()=>{await rpc('access',{user_id:a.user_id,revision:a.revision,capabilities:Object.keys(inputs).filter(k=>inputs[k].checked),reason:reason.value});await access()}));p.append(card)}})}
 async function boot() {
  const g = ++generation;
  context = null;
  root.replaceChildren(el('p','Loading registration workspace…',{role:'status'}));
  try {
   const current = await auth?.getUser();
   if (!available(g)) return;
   user = current;
   if (!user || user.is_anonymous) { deny(401); return; }
   if (campaign === null) {
    const rows = await registrationCampaigns();
    if (!available(g)) return;
    root.replaceChildren(el('h1','Choose an Outreach Campaign'));
    if (rows.length === 0) {
     root.append(el('p','No campaigns are available to this account. Contact your Outreach administrator for access.'));
     return;
    }
    const choices = el('nav',null,{class:'registration-actions','aria-label':'Authorized Outreach Campaigns'});
    for (const row of [...rows].sort((a,b)=>a.name.localeCompare(b.name))) {
     choices.append(el('a',row.name,{href:campaignLink(registrationPage,row.id),class:'campaign-button'}));
    }
    root.append(choices);
    return;
   }
   if (!/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(campaign)) { deny(403); return; }
   if (selected) await detail(selected);
   else if (view === 'walkup') await walkup();
   else await showList();
  } catch (error) {
   if (!available(g)) return;
   root.replaceChildren();
   report(error);
  }
 }
 auth?.client?.auth.onAuthStateChange((event,session)=>{
  if(event === 'SIGNED_OUT' || session?.user?.id!==user?.id){clear();user=null;setTimeout(boot,0)}
 });
 window.addEventListener('pagehide',clear);
 window.addEventListener('focus',boot);
 boot();
})();
