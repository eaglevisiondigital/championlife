(() => {
 'use strict';const root=document.getElementById('staff-dream-app'),T=window.DreamTrack,auth=window.ChampionLifeAuth;if(!root||!T)return;
 const{el,button}=T;let user,org,generation=0,search='',offset=0,completed=false,status,content,organization;
 const dateTime = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeStyle: 'long' });
 const words = value => String(value || '—').replaceAll('_', ' ').replace(/^./, c => c.toUpperCase());
 function timestamp(value) {
  const date = value && new Date(value);
  return date && Number.isFinite(date.getTime()) ? el('time', dateTime.format(date), { datetime: value }) : '—';
 }
 function historyEntry(event) {
  const row = el('p');
  row.append(timestamp(event.created_at), ' · ', words(event.action), ' · Actor ', event.actor_user_id || 'Delivery service');
  for (const [key, value] of Object.entries(event.metadata || {})) {
   if (value == null) continue;
   if (key === 'complete') {
    row.append(value ? ' · Meeting marked complete' : ' · Meeting completion reversed');
   } else {
    row.append(' · ', words(key), ' ', key.endsWith('_at') ? timestamp(value) : value);
   }
  }
  return row;
 }
 const rpc=(action,data={})=>T.rpc('dream_track_admin',{p_org:org,p_action:action,p_data:data},user.id);
 function accessDenied(e){if(e.status!==401&&e.status!==403)return false;generation++;root.replaceChildren(el('p',e.status===401?'Your session has expired. Sign in to continue.':'Course management access is no longer available.',{role:'alert'}),el('a','Return to Staff Home',{href:window.StaffSections?.home || 'staff-people.html'}));return true;}
 function wrap(fn){return async()=>{const g=generation;try{await fn()}catch(e){if(g!==generation)return;if(!accessDenied(e))status.textContent=e.message;}}}
 const b=(text,fn)=>{const node=button(text,wrap(fn));node.classList.add('staff-action');return node;};
 function input(label,type='text'){const box=el('label',label),i=el('input',null,{type});box.append(i);return{box,i};}
 async function boot(){const g=++generation;root.replaceChildren();status=el('p',null,{role:'status'});content=el('div');root.append(status);try{user=await auth?.getUser();if(g!==generation)return;if(!user){status.append(el('a','Sign in',{href:'discipleship-login.html?next=/staff-dream-track.html'}));return;}
  const context=await T.rpc('staff_workspace_context',{},user.id);if(g!==generation)return;const orgs=context.organizations.filter(o=>context.grants.some(x=>x.organization_id===o.id&&x.permission==='courses.manage'&&!x.department_ids));if(!orgs.length){status.textContent='Organization-wide course management access is required.';return;}
  organization=el('select',null,{'aria-label':'Organization'});for(const o of orgs)organization.append(el('option',o.name,{value:o.id}));org=organization.value;organization.addEventListener('change',()=>{generation++;org=organization.value;offset=0;content.replaceChildren();wrap(load)()});root.append(organization,content);await load();
 }catch(e){if(g===generation)status.textContent=e.message}}
 async function load(){const g=generation;status.textContent='Loading…';const data=await rpc('list',{search,offset,completed_only:completed});if(g!==generation)return;status.textContent='';content.replaceChildren();
  const toolbar=el('div',null,{class:'dream-toolbar'}),find=input('Find learner','search'),done=input('Dream Track Completed only','checkbox');find.i.value=search;done.i.checked=completed;toolbar.append(find.box,done.box,b('Search',async()=>{search=find.i.value;completed=done.i.checked;offset=0;await load()}),b('Invite learner',inviteForm),b('Manage access code',()=>codeForm(data)));content.append(toolbar);
  const list=el('div',null,{class:'dream-admin-list'});for(const x of data.learners){const card=el('article',null,{class:'dream-admin-item'});card.append(el('h3',x.name||x.email),el('p',`${x.email} · ${x.passed_lessons}/7 lessons passed`),el('p',x.badge_awarded_at&&!x.badge_revoked_at?'Dream Track Completed':x.online_completed_at?'ONLINE COURSEWORK COMPLETE – FINAL MEETING REQUIRED':'In progress'),b('Review progress',()=>detail(x.id)));if(x.person_id)card.append(el('p','Reviewed Person: '+x.person_id));list.append(card);}content.append(list);if(!data.learners.length)list.append(el('p','No learners found.'));
  content.append(b('Previous learners',async()=>{offset=Math.max(0,offset-100);await load()}),b('Next learners',async()=>{offset+=100;await load()}),el('h2','Invitations'));
  for(const i of data.invites){const row=el('article',null,{class:'dream-admin-item'});row.append(el('strong',i.recipient_name||i.recipient_email),el('p',`${i.recipient_email} · ${words(i.status)} · ${words(i.send_status)} · ${i.resend_count} resends`));if(i.status!=='accepted')row.append(b('Resend / replace link',async()=>deliver(await rpc('resend',{invite_id:i.id}))),b('Cancel invitation',async()=>{await rpc('cancel',{invite_id:i.id});await load()}));content.append(row);}
 }
 function codeForm(data){content.replaceChildren(b('Back',load),el('h2','Dream Track access code'),el('p',data.code_exists?'A code is configured. Its value cannot be retrieved.':'No code is configured.'));
  const code=input('Replacement code (12–128 characters)','password');code.i.minLength=12;code.i.maxLength=128;code.i.autocomplete='off';content.append(code.box,b('Replace and activate',async()=>{await rpc('code',{code:code.i.value,active:true});code.i.value='';await load()}),b(data.code_active?'Deactivate code':'Activate current code',async()=>{await rpc('code',{active:!data.code_active});await load()}));
 }
 function inviteForm(){content.replaceChildren(b('Back',load),el('h2','Invite learner'));
  const form=el('form',null,{class:'dream-admin-form'}),name=input('Name'),email=input('Recipient email','email'),person=input('Find an existing Person (optional)','search'),selection=el('select',null,{'aria-label':'Reviewed Person'});email.i.required=true;selection.append(el('option','No Person association',{value:''}));
  const people=new Map();form.append(name.box,email.box,person.box,b('Find People',async()=>{const rows=await rpc('people',{search:person.i.value});selection.replaceChildren(el('option','No Person association',{value:''}));people.clear();for(const p of rows){people.set(p.id,p);selection.append(el('option',`${p.first_name||''} ${p.last_name||''} · ${p.email||'No email'}`,{value:p.id}));}}),selection,el('p','Select a Person only after reviewing the match. Email alone never merges records.',{class:'dream-staff-note'}));selection.addEventListener('change',()=>{const p=people.get(selection.value);if(p){name.i.value=[p.first_name,p.last_name].filter(Boolean).join(' ');email.i.value=p.email||'';}});
  const submit=el('button','Send Dream Track invite',{type:'submit',class:'btn gold staff-action'});form.append(submit);form.addEventListener('submit',async e=>{e.preventDefault();submit.disabled=true;await wrap(async()=>{const inv=await rpc('invite',{name:name.i.value,email:email.i.value,person_id:selection.value||null});await deliver(inv)})();submit.disabled=false;});content.append(form);
 }
 async function deliver(inv){const g=generation;content.replaceChildren(b('Back to invitations',load),el('h2','Invitation created'));
  const link=location.origin+'/dream-track-invite.html?token='+inv.token,linkField=el('input',null,{type:'text',readonly:'','aria-label':'Single-use invitation link'});linkField.value=link;
  content.append(el('p','This link expires in seven days and requires the recipient’s verified email. Copy it now; the stored token cannot be retrieved.'),linkField,b('Copy invite link',async()=>{await navigator.clipboard.writeText(link);status.textContent='Invite link copied.'}));status.textContent='Sending through Champion Life sign-in email…';
  try{const session=await auth.getSession();if(g!==generation||session?.user?.id!==user.id)return;const cfg=window.CHAMPION_LIFE_SUPABASE;
   const response=await fetch(cfg.url+'/functions/v1/dream-track-invite',{method:'POST',headers:{apikey:cfg.publishableKey,Authorization:'Bearer '+session.access_token,'Content-Type':'application/json'},body:JSON.stringify({organization_id:org,invite_id:inv.id,token:inv.token})});const body=await response.json();if(!response.ok){const error=Error(body.error||'Email unavailable');error.status=response.status;throw error;}if(g===generation)status.textContent='Invitation accepted by the email provider. The recipient signs in and finds Dream Track in My Discipleship.';
  }catch(e){if(g!==generation||accessDenied(e))return;status.textContent='Email was not confirmed sent. Use Copy invite link. '+e.message;try{await rpc('send_unavailable',{invite_id:inv.id,token:inv.token})}catch(error){if(!accessDenied(error))status.textContent+=' Refresh invitation status before retrying.'}}
 }
 async function detail(id,attemptOffset=0){const g=generation;const d=await rpc('detail',{enrollment_id:id,attempt_offset:attemptOffset});if(g!==generation)return;content.replaceChildren(b('Back to learners',load),el('h2','Learner progress'),el('p',words(d.status),{class:'dream-state'}));
  for (const lesson of d.lessons) {
   const card = el('article', null, { class: 'dream-admin-item' });
   const activity = el('p');
   activity.append('First submitted ', timestamp(lesson.first_submitted_at), ' · Passed ', timestamp(lesson.passed_at),
    ' · Last activity ', timestamp(lesson.last_activity));
   card.append(el('h3', `${lesson.number}. ${lesson.title}`),
    el('p', `${words(lesson.status)} · Watched ${Math.floor(lesson.watched_percent*10)/10}% · Current ${lesson.mastered*5}% · Best ${lesson.best_score}%`), activity);
   content.append(card);
  }
  const c = d.completion, note = input('Final meeting note (optional)'), completion = el('p');
  note.i.maxLength = 1000;
  if (c.meeting_completed_at) completion.append('Meeting completed ', timestamp(c.meeting_completed_at));
  else completion.append('Meeting required');
  if (c.badge_awarded_at && !c.badge_revoked_at) completion.append(' · Badge awarded ', timestamp(c.badge_awarded_at));
  else completion.append(' · Badge not active');
  content.append(el('h2','Final in-person meeting'), completion, note.box);
  const meeting=b(c.meeting_completed_at?'Reverse final meeting completion':'Mark final meeting completed',async()=>{await rpc('meeting',{enrollment_id:id,revision:c.revision,complete:!c.meeting_completed_at,note:note.i.value});await detail(id)});meeting.disabled=!c.online_completed_at;content.append(meeting,el('h2','Answer attempt history'));
  const attempts = el('ol', null, { class: 'dream-attempts' });
  for (const a of d.attempts) {
   const row = el('li', `Lesson ${a.lesson_number}, Q${a.question_number} · `);
   row.append(timestamp(a.submitted_at), ` · “${a.submitted_value}” · ${a.correct ? 'Correct' : 'Retry'} · ${a.resulting_mastery}/20 mastered`);
   attempts.append(row);
  }
  content.append(attempts, b('Earlier attempts', () => detail(id, attemptOffset + 500)), el('h2','Completion history'));
  for (const event of d.history) content.append(historyEntry(event));
 }
 auth?.client.auth.onAuthStateChange((_e,s)=>{if(s?.user?.id!==user?.id){generation++;root.replaceChildren();setTimeout(boot,0)}});boot();
})();
