(() => {
 'use strict';
 const root=document.getElementById('outreach-intakes'),workspace=document.querySelector('.partner-workspace'),auth=window.ChampionLifeAuth,{el}=window.OutreachUI;
 let user,org,context,generation=0,offset=0,status,content;
 const financial=new URLSearchParams(location.search).get('view')==='financial';
 if(financial){
  document.title='Financial Outreach Review';
  const intro=workspace?.querySelector('.partner-workspace-intro');
  const heading=intro?.querySelector('h1'),summary=intro?.querySelector('p:not(.eyebrow)');
  if(heading)heading.textContent=document.title;
  if(summary)summary.textContent='Review intended partner commitments. Open an intake for contact details and follow-up.';
 }
 const can=key=>context?.grants.some(g=>g.organization_id===org&&g.permission===key&&!g.department_ids);
 const signIn=()=>el('a','Sign In to Your Workspace',{href:'discipleship-login.html?next='+encodeURIComponent('/staff-outreach-partners.html'+(financial?'?view=financial':''))});
 function failure(code,reason){
  if(code!==401&&code!==403){
   status.className=reason==='possible_contact_match'?'partner-workspace-notice':'';
   status.setAttribute('role','alert');
   status.textContent=reason==='possible_contact_match'?'Possible existing contact found. Review the matching person and link this intake to the correct existing contact instead of creating a duplicate.':'Unable to load Outreach Partner Intakes. Please try again.';
   return;
  }
  // Drop protected UI/closures and invalidate every pending request after access is denied.
  generation++;context=null;org=null;offset=0;content?.replaceChildren();content=null;
  workspace?.classList.toggle('is-denied',code===403);
  status=el('p',code===403?'Your access to Outreach Partner Intakes is no longer available.':'Your session has expired. Sign in to continue.',{role:'alert'});
  if(code===403){
   status.className='partner-access-denied__message';
   const panel=el('section',null,{class:'partner-access-denied','aria-labelledby':'partner-access-denied-title'}),brand=el('div',null,{class:'partner-access-denied__brand'});
   brand.append(el('img',null,{src:'assets/images/logo-gold.png',alt:'Champion Life'}));
   panel.append(brand,el('p','Staff Access',{class:'partner-access-denied__eyebrow'}),el('h2','Outreach Partner Access Removed',{id:'partner-access-denied-title'}),status,el('p','If you believe you should still have access, contact an administrator.',{class:'partner-access-denied__help'}),el('a','Return to Staff Home',{href:window.StaffSections?.home || 'staff-people.html',class:'partner-access-denied__cta'}));
   root.replaceChildren(panel);
  } else root.replaceChildren(status,signIn());
 }
 async function rpc(name,args){const g=generation;try{
  const session=await auth.getSession();if(g!==generation)throw Error('Workspace changed.');
  if(!session||session.user.id!==user?.id)throw Object.assign(Error('Session expired.'),{status:401});
  const {data,error,status:code}=await auth.client.rpc(name,args);
  if(g!==generation)throw Error('Workspace changed.');
  if(error||code===401||code===403){
   const reason=name==='outreach_partner_workspace'&&args?.p_action==='create_contact'&&error?.code==='P0001'&&error?.message==='Possible existing contact; search and review before linking'?'possible_contact_match':null;
   throw Object.assign(Error('Request failed.'),{status:code,reason});
  }
  return data;
 }catch(error){if(g===generation)failure(error.status,error.reason);throw error;}}
 const intake=(action,data={})=>rpc('outreach_partner_workspace',{p_org:org,p_action:action,p_data:data});
 function button(label,action){const g=generation,b=el('button',label,{type:'button'});b.onclick=async()=>{if(g!==generation)return;b.disabled=true;try{await action()}catch{/* rpc displays errors for the active request, including navigation to a new generation. */}finally{b.disabled=false}};return b;}
 function field(label){const l=el('label',label),i=el('input',null,{type:'search',maxlength:'100'});l.append(i);return {l,i};}
 const label=value=>String(value??'').replaceAll('_',' ').replace(/^./,c=>c.toUpperCase());
 const site=value=>value==='sowgo'?'SowGo':value==='champion_life'?'Champion Life':label(value);
 const date=value=>new Date(value).toLocaleString('en-US',{dateStyle:'medium',timeStyle:'short'});
 const pageSize=50;
 async function list(){
  const g=++generation;
  content.replaceChildren();status.className='';status.setAttribute('role','status');status.textContent='Loading…';
  const rows=await intake('list',{offset});
  if(g!==generation)return;
  if(!rows.length){
   if(offset){offset=0;return list()}
   status.className='staff-empty';
   status.textContent='No outreach partner intakes.\nNew submissions will appear here.';
   return;
  }
  // The RPC caps each page at 50 with no total. Check only full pages for a real next page.
  const hasNext=rows.length===pageSize&&offset<100000&&(await intake('list',{offset:offset+pageSize})).length>0;
  if(g!==generation)return;
  status.textContent='';
  for(const r of rows){
   const card=el('article');
   const person=r.first_name+' '+r.last_name;
   const commitment=`Intended commitment: $${r.commitment_amount} · ${r.commitment_frequency}`;
   const contact=el('p',r.email+' · '+r.phone);
   const source=el('p',`${site(r.source_site)} · ${date(r.submitted_at)} · ${label(r.status)}`);
   if(financial)card.append(el('h2',commitment),el('p',person),contact,source);
   else card.append(el('h2',person),contact,source,el('p',commitment));
   card.append(el('p','Follow-Up: '+(label(r.followup_status)||'Not created or not accessible')),button('Review Intake',()=>detail(r.id)));
   content.append(card);
  }
  if(offset>0)content.append(button('Previous',()=>{offset-=pageSize;return list()}));
  if(hasNext)content.append(button('Next',()=>{offset+=pageSize;return list()}));
 }
 async function detail(id){const g=++generation;content.replaceChildren();status.className='';status.setAttribute('role','status');status.textContent='Loading…';const r=await intake('detail',{id});if(g!==generation)return;status.textContent='';content.append(button('Back to Intakes',list),el('h2','Partner Intake · '+label(r.status)));
 const labels={'first-name':'First Name','last-name':'Last Name',email:'Email Address','address-line-1':'Street Address','address-line-2':'Street Address Line 2',city:'City','state-province':'State / Province','postal-code':'Postal / ZIP Code',phone:'Phone Number','commitment-amount':'Commitment Amount','commitment-frequency':'Commitment Frequency'};
 for(const[k,label]of Object.entries(labels))content.append(el('p',label+': '+(r.raw_submission[k]||'—')));
 content.append(el('p',`Source: ${site(r.source_site)} · ${r.source_path}`),el('p','This commitment is not payment authorization, verified account ownership or marketing consent.'));
 const act=async(action,data={})=>{await intake(action,{id,revision:r.revision,...data});await detail(id)};
 if(can('outreach.manage'))content.append(button('Mark Reviewed',()=>act('review')));
 if(r.person_id){if(can('people.read'))content.append(el('a','Open Person / Follow-Up Tasks',{href:'staff-people.html?person='+encodeURIComponent(r.person_id)+'&org='+encodeURIComponent(org)}));if(can('outreach.manage')&&can('followup.manage')&&can('followup.read')&&can('people.read')&&!r.followup_task_id)content.append(button('Create Follow-Up Task',()=>act('followup')));}
 else if(can('outreach.manage')&&can('people.read')&&can('people.update')){
  content.append(el('h3','Review Contact Identity'),el('p','Search and verify the contact before linking. Linking establishes a SowGo partner relationship only.'));
  const find=field('Search Existing Contacts'),results=el('div');find.i.value=r.raw_submission.email;
  content.append(find.l,button('Search People',async()=>{const g=generation,rows=await rpc('people_workspace',{p_org:org,p_action:'list',p_payload:{search:find.i.value,offset:0}});if(g!==generation)return;results.replaceChildren();for(const p of rows)results.append(el('p',`${p.first_name} ${p.last_name} · ${p.email||''} · ${p.phone||''}`),button('Link Reviewed Contact',async()=>{if(confirm('Confirm you reviewed this identity and want to establish the SowGo partner relationship?'))await act('link',{person_id:p.id})}));if(!rows.length)results.append(el('p','No matching contacts.'));}),results);
  if(can('people.create'))content.append(button('Create Contact After Review',async()=>{if(confirm('Confirm you checked for an existing contact. Create a new SowGo contact and partner relationship?'))await act('create_contact')}));
 }
 content.append(el('h3','Review History'));for(const h of r.history)content.append(el('p',`${label(h.action)} · ${date(h.occurred_at)}`));
 }
 async function boot(){const g=++generation;workspace?.classList.remove('is-denied');root.replaceChildren();content?.replaceChildren();content=null;context=null;org=null;offset=0;const nextUser=await auth?.getUser();if(g!==generation)return;user=nextUser;if(!user){root.append(signIn());return;}
 status=el('p',null,{role:'status'});content=el('div');root.append(status);
 try{const nextContext=await rpc('staff_workspace_context',{});if(g!==generation)return;context=nextContext;const orgs=context.organizations.filter(o=>['outreach.view','finance.read'].every(key=>context.grants.some(g=>g.organization_id===o.id&&g.permission===key&&!g.department_ids)));if(!orgs.length){failure(403);return;}const select=el('select',null,{'aria-label':'Organization'});for(const o of orgs)select.append(el('option',o.name,{value:o.id}));org=select.value;select.onchange=()=>{org=select.value;offset=0;list().catch(()=>{/* rpc handles the active failure. */})};root.append(select,content);await list();}catch{/* rpc handles the active failure. */}}
 auth?.client.auth.onAuthStateChange((_e,s)=>{if(s?.user?.id!==user?.id){generation++;root.replaceChildren();setTimeout(boot,0)}});boot();
})();
