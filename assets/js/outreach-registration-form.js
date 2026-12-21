/* Shared native registration editor. No contact data is persisted in browser storage. */
window.OutreachRegistrationForm=(()=>{
 'use strict';const el=window.OutreachUI.el,uid=()=>crypto.randomUUID();
 const field=(form,label,type='text',value='',required=true)=>{const wrap=el('label',label),input=el(type==='textarea'?'textarea':'input',null,type==='textarea'?{}:{type});input.value=value;input.required=required;wrap.append(input);form.append(wrap);return input};
 const check=(form,label,value=false)=>{const wrap=el('label',label,{class:'registration-checkbox'}),input=el('input',null,{type:'checkbox'});input.checked=value;wrap.prepend(input);form.append(wrap);return input};
 const select=(form,label,options)=>{const wrap=el('label',label),input=el('select');for(const[v,t]of options)input.append(el('option',t,{value:v}));wrap.append(input);form.append(wrap);return input};
 function mount(root,config,onSubmit){
  // Public slug is unique and comes from the existing campaign-config RPC.
  const huntsville=config.slug==='huntsville-2026';
  const minden=config.slug==='minden-2026';
  const householdConsent=huntsville||minden;
  const storageKey='outreach-registration-keys:'+config.slug;let keys;try{keys=JSON.parse(sessionStorage.getItem(storageKey)||'null')}catch{}if(!keys||!Array.isArray(keys.members)){keys={request:uid(),signature:uid(),members:[]}}const saveKeys=()=>{try{sessionStorage.setItem(storageKey,JSON.stringify(keys))}catch{}};saveKeys();const rich=!!config.structured_address;const form=el('form'),requestKey=keys.request,signatureKey=keys.signature,rows=[],p=el('section',null,{class:'campaign-panel'});p.append(el('h2',rich?'1. Your Information':'Your Household'),el('p','Register everyone who plans to attend. Include the household head once as an attendee if attending. No account is required.'),el('p','Required fields are marked with an asterisk.'));
  const primary=el('div',null,{class:'campaign-form'}),first=field(primary,'Primary Adult First Name'),last=field(primary,'Primary Adult Last Name'),email=field(primary,'Email','email'),phone=field(primary,'Mobile Phone','tel');let address,addressInputs={};
  p.append(el('p','Your home address is optional.'));
  if(rich){for(const[k,label]of[['street','Street Address'],['line2','Address Line 2 (Optional)'],['city','City'],['state','State / Province'],['postal','Postal / ZIP Code']]){addressInputs[k]=field(primary,label,'text','',false);addressInputs[k].maxLength=150;}}else{address=field(primary,'Address','textarea','',false);address.maxLength=500;}p.append(primary);form.append(p);
  let refreshContact=()=>{};
  const members=el('section',null,{class:'campaign-panel'});members.append(el('h2',rich?'2. Who is attending?':'Who is attending?'));const list=el('div'),add=el('button','Add Attendee',{type:'button'});const counts=el('p','',{class:'registration-counts',role:'status'}),addChild=el('button','Add Child',{type:'button'});if(rich){add.textContent='Add Adult';members.append(counts,el('p',householdConsent?'List each person once. Ages 0–17 are children; ages 18 and older are adults. Enter 0 for a child under one year old.':'List each person once. Ages 18 and older count as adults; ages 17 and under count as kids.'));}members.append(list,add);if(rich)members.append(addChild);form.append(members);if(rich){const minors=el('section',null,{class:'campaign-panel'});minors.append(el('h2','3. Minors / Household'),el('p','ONE WAIVER PER FAMILY. For every child, enter the parent/legal guardian relationship. One adult with authority signs for the selected household attendees.'));form.append(minors);}function updateCounts(){const attending=rows.filter(r=>r.attending.checked&&r.age.value!==''),adults=attending.filter(r=>Number(r.age.value)>=18).length;counts.textContent=adults+' adults · '+(attending.length-adults)+' kids · '+attending.length+' total attending';}
  const waiver=el('section',null,{class:'campaign-panel'}),coverage=el('fieldset');waiver.append(el('h2',rich?'4. Release & Waiver':'Household Waiver & Signature'));const signature=rich?el('section',null,{class:'campaign-panel'}):waiver;if(rich)signature.append(el('h2','7. Signature'),el('p','Your typed legal name fills the First Name / Last Name blanks in the release. Selected attendees identify the covered household and minors. The signed date is recorded automatically.'));let signer,relation,ack,authority,optionalWaiver;
  if(config.waiver&&!config.waiver_required)optionalWaiver=check(waiver,'Complete the Optional Event Waiver');
  if(config.waiver){waiver.append(el('p','Version '+config.waiver.version),el('div',config.waiver.text,{class:'registration-waiver',tabindex:'0'}));signer=field(signature,'Typed Legal Name');relation=select(signature,'Signer Relationship',[['self','Self'],['parent','Parent'],['legal_guardian','Legal Guardian'],['authorized_adult','Authorized Adult']]);coverage.append(el('legend','Explicitly select the attendees this signature covers'));signature.append(coverage);ack=check(signature,'I have read and acknowledge this waiver.');authority=check(signature,'I am an adult with authority to sign for each selected attendee.');ack.required=true;authority.required=true;form.append(waiver);}
  if(optionalWaiver){const toggle=()=>{for(const input of new Set([...waiver.querySelectorAll('input,select'),...signature.querySelectorAll('input,select')]))if(input!==optionalWaiver)input.disabled=!optionalWaiver.checked};optionalWaiver.onchange=toggle;toggle();}
  function redrawCoverage(){coverage.replaceChildren(el('legend','Explicitly select the attendees this signature covers'));for(const row of rows){row.cover=check(coverage,(row.first.value+' '+row.last.value).trim()||'Attendee '+(rows.indexOf(row)+1),row.cover?.checked||false);if(optionalWaiver)row.cover.disabled=!optionalWaiver.checked}}
  function addMember(kind){const card=el('fieldset',null,{class:'registration-member'}),heading=el('h3','Attendee '+(rows.length+1)),remove=el('button','Remove',{type:'button'});heading.append(remove);card.append(heading);const grid=el('div',null,{class:'campaign-form'}),row={key:keys.members[rows.length]||uid(),card,first:field(grid,'Attendee First Name'),last:field(grid,'Attendee Last Name'),age:field(grid,'Age','number'),relationship:select(grid,'Relationship to Primary',[['self','Self'],['spouse','Spouse'],['child','Child'],['dependent','Dependent'],['other','Other']]),guardian:field(grid,'Guardian Relationship (Required for Minors)','text','',false)};row.age.min='0';row.age.max='120';row.age.step='1';card.append(grid);row.attending=check(card,'Attending',true);if(householdConsent){const choices=[['bicycle','Bicycle']];if(huntsville)choices.push(['tablet','Tablet']);choices.push(['','No Preference']);row.choice=select(card,'Prize Preference',choices);row.choice.value='';card.append(el('p','A prize preference does not guarantee receiving a prize. Children of any age may register; prize eligibility is checked separately.'));}else{row.prize=check(card,'Participate in Eligible Prizes');row.bike=check(card,'Interested in a Bike');row.tablet=check(card,'Tablet Only');row.tablet.onchange=()=>{if(row.tablet.checked)row.bike.checked=false};row.bike.onchange=()=>{if(row.bike.checked)row.tablet.checked=false};row.choice=select(card,'Prize Preference',[['','No Preference'],...(config.prize_choices||[]).map(c=>[c.id,c.label+(c.guidance?' — '+c.guidance:'')])]);}row.extra={};for(const f of config.extra_fields||[]){let input;if(f.type==='boolean')input=select(card,f.label,[['','Choose'],['true','Yes'],['false','No']]);else if(f.type==='choice')input=select(card,f.label,[['','Choose'],...(f.options||[]).map(v=>[v,v])]);else input=field(card,f.label,'text','',f.required);input.required=!!f.required;row.extra[f.id]={input,type:f.type}}
   keys.members[rows.length]=row.key;saveKeys();rows.push(row);list.append(card);if(kind==='child'){row.relationship.value='child';if(!householdConsent)row.age.max='17';row.guardian.required=true;}else if(kind==='adult'){if(!householdConsent)row.age.min='18';row.relationship.value=rows.length===1?'self':'other';}row.age.addEventListener('input',updateCounts);row.attending.addEventListener('change',updateCounts);updateCounts();for(const input of[row.first,row.last])input.addEventListener('input',redrawCoverage);row.age.oninput=()=>{row.guardian.required=row.age.value!==''&&Number(row.age.value)<18;markRequired(card)};remove.onclick=()=>{if(rows.length===1)return;keys.members.splice(rows.indexOf(row),1);saveKeys();rows.splice(rows.indexOf(row),1);card.remove();redrawCoverage();updateCounts();refreshContact()};redrawCoverage();markRequired(card);return row;
  }
  add.onclick=()=>{if(rows.length<30)addMember(rich?'adult':undefined)};addChild.onclick=()=>{if(rows.length<30)addMember('child')};addMember(rich?'adult':undefined);
  let mediaInitials,mediaChoice;const media=el('section',null,{class:'campaign-panel'});if(config.waiver?.media_text){media.append(el('h2',rich?'5. Media Release':'Media Release'),el('div',config.waiver.media_text,{class:'registration-waiver',tabindex:'0'}));mediaChoice=check(media,'I give permission under the media release above.');mediaChoice.required=!!config.waiver.media_required;if(config.waiver.media_initials_required){mediaInitials=field(media,'Media Release Initials','text','',!!config.waiver.media_required);mediaInitials.maxLength=20;mediaChoice.addEventListener('change',()=>{mediaInitials.required=mediaChoice.checked;if(!mediaChoice.checked)mediaInitials.value='';});}form.append(media);}
  let emergency,emergencyName,emergencyRelationship;
  if(config.emergency_phone_required){
   const section=el('section',null,{class:'campaign-panel'});
   section.append(el('h2',rich?'6. Emergency Contact':'Emergency Contact'));
   const reuse=check(section,'Use my information from above');
   section.append(el('p','This copies the primary adult’s name, mobile phone and the first guardian relationship you entered. You can edit each one.'));
   const fields=el('div',null,{class:'campaign-form'});
   emergencyName=field(fields,'Emergency Contact Name','text','',false);
   emergencyName.maxLength=201;
   emergency=field(fields,'Emergency Telephone Number','tel');
   emergency.maxLength=40;
   emergencyRelationship=field(fields,'Emergency Contact Relationship','text','',false);
   emergencyRelationship.maxLength=100;
   section.append(fields);
   form.append(section);

   // Track each copied value separately. Hand edits and earlier entries belong to the user.
   const sources=new Map([
    [emergencyName,()=>[first.value.trim(),last.value.trim()].filter(Boolean).join(' ')],
    [emergency,()=>phone.value.trim()],
    [emergencyRelationship,()=>rows.find(row=>row.guardian.value.trim())?.guardian.value.trim()||'']
   ]);
   const copied=new Map();
   refreshContact=()=>{
    for(const [input,entry] of copied){
     if(input.value!==entry.last){copied.delete(input);continue;}
     entry.last=sources.get(input)()||entry.previous;
     input.value=entry.last;
    }
   };
   reuse.addEventListener('change',()=>{
    if(reuse.checked){
     for(const input of sources.keys())copied.set(input,{previous:input.value,last:input.value});
     refreshContact();
    }else{
     for(const [input,entry] of copied)if(input.value===entry.last)input.value=entry.previous;
     copied.clear();
    }
   });
   function onEdit(event){
    if(sources.has(event.target))copied.delete(event.target);
    else if(event.target!==reuse)refreshContact();
   }
   form.addEventListener('input',onEdit);
   form.addEventListener('change',onEdit);
  }
  if(rich&&config.waiver)form.append(signature);
  const consents={};if(mediaChoice)consents.media=mediaChoice;if(!householdConsent){const consent=el('section',null,{class:'campaign-panel'});consent.append(el('h2','Optional Consent'),el('p','These choices are separate from the event waiver.'));for(const[k,label]of [['ministry_followup','Ministry Follow-Up'],['communications','Event Communications'],['marketing','Marketing Communications'],['media','Photo/Media Release']])if(k!=='media'||!mediaChoice)consents[k]=check(consent,label);form.append(consent);}if(rich){const review=el('section',null,{class:'campaign-panel'});review.append(el('h2','8. Review & Submit'),el('p',householdConsent?'Review your contact information, attendees, guardian authorization and waiver coverage before submitting. No payment is required.':'Review your contact information, attending members, waiver coverage and separate consent choices before submitting. No payment is required.'));form.append(review);}
  const error=el('p','',{role:'alert',class:'registration-message'});error.hidden=true;const submit=el('button','Submit Household Registration',{type:'submit',class:'campaign-gold'});form.append(error,submit);function markRequired(section){if(!rich)return;for(const label of section.querySelectorAll('label')){label.querySelector('.registration-required')?.remove();const input=label.querySelector('input,select,textarea');if(input?.required){const marker=el('span',' *',{class:'registration-required','aria-hidden':'true'});if(input.type==='checkbox')label.append(marker);else label.insertBefore(marker,input);}}}markRequired(form);root.append(form);let pending=false,frozen=null;
  const signerSummary=minden?el('p','',{class:'registration-message',hidden:''}):null;
  if(signerSummary)submit.before(signerSummary);
  let invalidField=null,previousDescription=null;
  function clearFieldError(){
   if(!invalidField)return;
   invalidField.removeAttribute('aria-invalid');
   if(previousDescription===null)invalidField.removeAttribute('aria-describedby');
   else invalidField.setAttribute('aria-describedby',previousDescription);
   invalidField=null;
   error.hidden=true;
   signerSummary.hidden=true;
   submit.before(error);
  }
  function rejectField(input,message,focus=true){
   if(!minden){
    error.hidden=false;
    error.textContent=message;
    if(focus)input.focus();
    return false;
   }
   clearFieldError();
   invalidField=input;
   previousDescription=input.getAttribute('aria-describedby');
   input.setAttribute('aria-invalid','true');
   input.setAttribute('aria-describedby',[previousDescription,error.id].filter(Boolean).join(' '));
   (input.closest('label')||input).after(error);
   error.textContent=message;
   error.hidden=false;
   if(input===relation){signerSummary.textContent=message;signerSummary.hidden=false;}
   input.focus({preventScroll:true});
   input.scrollIntoView?.({block:'center'});
   return false;
  }
  if(minden){
   error.id='registration-error-'+uid();
   form.noValidate=true;
   form.classList.add('registration-inline-errors');
   const clearOnCorrection=event=>{if(event.target===invalidField)clearFieldError();};
   form.addEventListener('input',clearOnCorrection);
   form.addEventListener('change',clearOnCorrection);
  }
  function validHouseholdFields(){
   // Mirror existing SQL input constraints; do not add eligibility or consent rules.
   const bounded=(input,min,max,message)=>{const n=Array.from(input.value.trim()).length;return n>=min&&n<=max||rejectField(input,message);};
   for(const input of[first,last,...rows.flatMap(r=>[r.first,r.last])])if(!bounded(input,1,100,'Enter each first and last name using 1–100 characters.'))return false;
   const emailValue=email.value.trim();
   if(Array.from(emailValue).length>254||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailValue))return rejectField(email,'Enter a complete email address, such as name@example.com.');
   for(const input of[phone,emergency].filter(Boolean)){const value=input.value.trim(),digits=value.replace(/[^0-9]/g,'').length;if(!/^[+0-9(). -]+$/.test(value)||value.length>40||digits<7||digits>15)return rejectField(input,'Enter a phone number with 7–15 digits. Spaces, +, parentheses, periods and hyphens are allowed; omit extensions.');}
   for(const input of Object.values(addressInputs))if(!bounded(input,0,150,'Use up to 150 characters in each address field.'))return false;
   if(rich&&Array.from(Object.values(addressInputs).map(i=>i.value.trim()).filter(Boolean).join(', ')).length>500)return rejectField(addressInputs.street,'Use no more than 500 characters for the complete address.');
   for(const row of rows)if(!bounded(row.guardian,0,100,'Describe the guardian relationship using no more than 100 characters.'))return false;
   if(config.waiver&&(!optionalWaiver||optionalWaiver.checked)){
    if(!bounded(signer,3,200,'Enter the signing adult’s full legal name using 3–200 characters.'))return false;
    if(mediaChoice?.checked&&mediaInitials&&!bounded(mediaInitials,1,20,'Enter your initials for the approved media release.'))return false;
   }
   return true;
  }
  form.onsubmit=async event=>{event.preventDefault();if(pending||!minden&&!form.reportValidity())return;error.hidden=true;
   if(minden){
    clearFieldError();
    const nativeInvalid=form.querySelector('input:invalid,select:invalid,textarea:invalid');
    if(nativeInvalid){rejectField(nativeInvalid,nativeInvalid.validationMessage);return;}
   }
   refreshContact();
   if(householdConsent&&!validHouseholdFields())return;
   const attendees=rows.map(row=>({client_key:row.key,first_name:row.first.value.trim(),last_name:row.last.value.trim(),age:Number(row.age.value),relationship:row.relationship.value,guardian_relationship:row.guardian.value.trim(),attending:row.attending.checked,prize_participation:householdConsent?!!row.choice.value:row.prize.checked,bike_interest:householdConsent?row.choice.value==='bicycle':row.bike.checked,tablet_only:householdConsent?row.choice.value==='tablet':row.tablet.checked,prize_choice:householdConsent?null:row.choice.value||null,answers:Object.fromEntries(Object.entries(row.extra).map(([id,{input,type}])=>[id,type==='boolean'?(input.value===''?null:input.value==='true'):input.value]))}));
   const invalidMinor=attendees.findIndex(a=>a.age<18&&(!a.guardian_relationship||!['child','dependent'].includes(a.relationship)));
   if(invalidMinor!==-1){
    const row=rows[invalidMinor];
    const input=['child','dependent'].includes(row.relationship.value)?row.guardian:row.relationship;
    rejectField(input,'For each minor, choose Child or Dependent and describe your guardian relationship.',false);return;
   }
   const covered=rows.filter(r=>r.cover?.checked).map(r=>r.key);const signing=!!config.waiver&&(!optionalWaiver||optionalWaiver.checked);
   const uncovered=rows.find(r=>r.attending.checked&&!r.cover?.checked);
   if(signing&&(covered.length===0||config.waiver_required&&uncovered)){
    rejectField((uncovered||rows[0]).cover,'Explicitly select waiver coverage for every attending member.',false);return;
   }
   if(householdConsent&&signing&&attendees.some(a=>covered.includes(a.client_key)&&a.age<18)&&!['parent','legal_guardian'].includes(relation.value)){
    rejectField(relation,'For a waiver covering children, choose Parent or Legal guardian as the signer relationship. An adult with that authority must sign.');return;
   }
   if(householdConsent&&signing&&relation.value==='self'&&(covered.length!==1||signer.value.trim().toLowerCase()!==attendees.filter(a=>covered.includes(a.client_key)).map(a=>a.first_name+' '+a.last_name)[0]?.toLowerCase())){
    rejectField(relation,'Self can cover only the person signing. For a household, choose your actual authorized signer relationship and confirm your authority.');return;
   }
   const payload={...(rich?{address_details:Object.fromEntries(Object.entries(addressInputs).map(([k,i])=>[k,i.value.trim()]))}:{}),...(emergency?{
    emergency_phone:emergency.value.trim(),
    ...(emergencyName.value.trim()?{emergency_name:emergencyName.value.trim()}:{}),
    ...(emergencyRelationship.value.trim()?{emergency_relationship:emergencyRelationship.value.trim()}:{})
   }:{}),request_key:requestKey,first_name:first.value.trim(),last_name:last.value.trim(),email:email.value.trim(),phone:phone.value.trim(),address:address?.value.trim()||'',attendees,consents:{...(householdConsent?{ministry_followup:false,communications:false,marketing:false}:{}),...Object.fromEntries(Object.entries(consents).map(([k,v])=>[k,v.checked]))},waiver:signing?{request_key:signatureKey,version_id:config.waiver.id,signer_name:signer.value.trim(),signer_relationship:relation.value,acknowledged:ack.checked,authority_acknowledged:authority.checked,covered_keys:covered,...(mediaChoice?{media_consent:mediaChoice.checked,media_initials:mediaInitials?.value.trim()||''}:{})}:null};
   // After an ambiguous network result retry EXACT bytes, with the same identity keys.
   if(frozen&&JSON.stringify(payload)!==JSON.stringify(frozen)){error.hidden=false;error.textContent='A submission is pending confirmation. Restore the submitted values and retry before starting a different household.';return;}const retrying=!!frozen;frozen=payload;pending=true;submit.disabled=true;
   try{await onSubmit(payload);try{sessionStorage.removeItem(storageKey)}catch{}}catch(e){if(e.definitive===true&&!retrying)frozen=null;error.hidden=false;error.textContent=e.message||'Unable to submit. Please retry.'}finally{pending=false;submit.disabled=false}
  };return{form,rows,addMember,requestKey};
 }
 function eventDetails(root,config){
  const zone=config.timezone||'America/Chicago',time=value=>new Intl.DateTimeFormat('en-US',{hour:'numeric',minute:'2-digit',timeZone:zone}).format(new Date(value));
  if(config.event_start){root.append(el('p',new Intl.DateTimeFormat('en-US',{weekday:'long',month:'long',day:'numeric',year:'numeric',timeZone:zone}).format(new Date(config.event_start)),{class:'registration-event-date'}));if(config.event_profile?.on_site_registration_at)root.append(el('p','Registration opens: '+time(config.event_profile.on_site_registration_at)));root.append(el('p','Event: '+time(config.event_start)+(config.event_end?' – '+time(config.event_end):'')+' · '+zone));}
  if(config.venue?.name)root.append(el('p',config.venue.name,{class:'registration-venue'}));if(config.venue?.address)root.append(el('p',config.venue.address));
 }
 function calendar(config){
  if(!config.event_start||!config.event_end)return null;
  const stamp=value=>new Date(value).toISOString().replace(/[-:]/g,'').replace(/\.\d{3}/,''),start=stamp(config.event_start),end=stamp(config.event_end);
  const title=config.event_profile?.public_name||config.name,location=[config.venue?.name,config.venue?.address].filter(Boolean).join(', '),description=(config.event_profile?.on_site_registration_at?'Registration opens at '+new Intl.DateTimeFormat('en-US',{hour:'numeric',minute:'2-digit',timeZone:config.timezone}).format(new Date(config.event_profile.on_site_registration_at))+'. ':'')+(config.instructions||'');
  const google=new URL('https://calendar.google.com/calendar/render');for(const[k,v]of Object.entries({action:'TEMPLATE',text:title,dates:start+'/'+end,ctz:config.timezone,location,details:description}))google.searchParams.set(k,v);
  const escape=value=>String(value).replace(/\\/g,'\\\\').replace(/\r?\n/g,'\\n').replace(/,/g,'\\,').replace(/;/g,'\\;');
  const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Champion Life//Outreach Registration//EN','CALSCALE:GREGORIAN','BEGIN:VEVENT','UID:'+config.slug+'@championlifefwb.com','DTSTAMP:'+stamp(new Date()),'DTSTART:'+start,'DTEND:'+end,'SUMMARY:'+escape(title),'LOCATION:'+escape(location),'DESCRIPTION:'+escape(description),'END:VEVENT','END:VCALENDAR'];
  // Fold at 75 UTF-8 octets, preserving code points (RFC 5545).
  const fold=line=>{let result='',part='';for(const c of line){if(new TextEncoder().encode(part+c).length>75){result+=part+'\r\n';part=' ';}part+=c;}return result+part;};
  return{google:google.href,ics:lines.map(fold).join('\r\n')+'\r\n'};
 }
 function download(content,type,filename){const url=URL.createObjectURL(new Blob([content],{type})),a=el('a',null,{href:url,download:filename});document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);}
 function confirmation(root,config,result,payload){
  root.replaceChildren();const p=el('section',null,{class:'campaign-panel registration-confirmation',tabindex:'-1'}),rich=!!config.event_profile?.public_name;
  p.append(el('span',rich?config.event_profile.public_name:'REGISTRATION RECEIVED',{class:'eyebrow'}),el('h1',rich?"YOU’RE REGISTERED!":config.name),el('p',config.event_profile?.confirmation_message||'Your household registration has been received.'),el('p',result.reference,{class:'registration-reference'}),el('p',payload.first_name+' '+payload.last_name+' · '+result.attendee_count+' attendee(s)'));
  for(const a of payload.attendees)p.append(el('p',a.first_name+' '+a.last_name+' · '+(a.age<18?'Child':'Adult')));
  eventDetails(p,config);p.append(el('p',config.instructions||'Bring this reference to the event registration table.'),el('p','Preregistration does not mean you are present. Event-day check-in is required for present-to-win eligibility.'));
  if(config.slug==='minden-2026')p.append(el('p','Save this registration reference for check-in.'));
  else p.append(el('p','No email or text confirmation has been sent.'));
  const dates=calendar(config);if(dates){const actions=el('div',null,{class:'registration-actions'}),apple=el('button','Add to Apple Calendar',{type:'button'});apple.onclick=()=>download(dates.ics,'text/calendar;charset=utf-8',config.slug+'.ics');actions.append(el('a','Add to Google Calendar',{href:dates.google,target:'_blank',rel:'noopener noreferrer',class:'campaign-button campaign-gold'}),apple);p.append(actions);}root.append(p);p.focus();
 }
 return{mount,confirmation,eventDetails,calendar,download,field,check,select};
})();
