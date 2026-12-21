import assert from 'node:assert/strict';import{JSDOM,VirtualConsole}from'jsdom';import{readFileSync}from'node:fs';import{config,campaign,user,response}from'./fixtures/outreach-registration-ui.mjs';let count=0;const ok=(v,m)=>{assert.ok(v,m);count++;console.log('PASS '+m)},tick=()=>new Promise(r=>setTimeout(r,30));
function base(){const errors=[],vc=new VirtualConsole();vc.on('jsdomError',e=>errors.push(e.message));const d=new JSDOM('<div id="outreach-registration-staff"></div>',{url:'https://preview.example.test/staff-outreach-registration.html?campaign='+campaign,runScripts:'outside-only',virtualConsole:vc}),w=d.window;for(const s of['outreach-staff-common.js','outreach-registration-form.js'])w.eval(readFileSync(new URL('../../assets/js/'+s,import.meta.url),'utf8'));return{dom:d,w,d:w.document,errors}}
function set(t,label,value,root=t.d){
 const wrapper=[...root.querySelectorAll('label')].find(element=>
  [...element.childNodes].filter(node=>node.nodeType===t.w.Node.TEXT_NODE).map(node=>node.textContent).join('').trim()===label);
 assert(wrapper,label);
 const input=wrapper.querySelector('input,select,textarea');
 if(input.type==='checkbox')input.checked=value;else input.value=value;
 return input;
}
async function click(t,text){const b=[...t.d.querySelectorAll('button')].find(b=>b.textContent===text);assert(b,text);b.click();await tick()}
const p=base(),root=p.d.getElementById('outreach-registration-staff'),sent=[];const editor=p.w.OutreachRegistrationForm.mount(root,config,async body=>{sent.push(body);throw Error('Synthetic connection interruption')});editor.addMember();ok(editor.rows.length===2,'family editor supports multiple attendees');const fields=editor.form.querySelectorAll('input');set(p,'Primary Adult First Name','Morgan');set(p,'Primary Adult Last Name','Fixture');set(p,'Email','synthetic@example.test');set(p,'Mobile Phone','+15555550100');set(p,'Address','Synthetic address');for(const [i,r]of editor.rows.entries()){r.first.value=i?'Alex':'Morgan';r.last.value='Fixture';r.age.value=i?'9':'38';r.relationship.value=i?'child':'self';r.guardian.value=i?'Parent':'';r.cover.checked=true}set(p,'Typed Legal Name','Morgan Fixture');set(p,'Signer Relationship','parent');set(p,'I have read and acknowledge this waiver.',true);set(p,'I am an adult with authority to sign for each selected attendee.',true);
editor.form.dispatchEvent(new p.w.Event('submit',{bubbles:true,cancelable:true}));await tick();ok(sent.length===1&&sent[0].attendees.length===2,'public editor sends individual adult/minor payload');ok(sent[0].consents.marketing===false,'marketing is not inferred');ok(sent[0].waiver.covered_keys.length===2,'explicit coverage keys sent');ok(p.d.body.textContent.includes('Synthetic connection interruption'),'network failure visible and no false confirmation');editor.form.dispatchEvent(new p.w.Event('submit',{bubbles:true,cancelable:true}));await tick();ok(JSON.stringify(sent[0])===JSON.stringify(sent[1]),'ambiguous failure retry preserves exact payload/keys');const stored=p.w.sessionStorage.getItem('outreach-registration-keys:'+config.slug);ok(!stored.includes('Morgan')&&!stored.includes('synthetic@example'),'browser stores keys only no PII');root.replaceChildren();const refreshed=p.w.OutreachRegistrationForm.mount(root,config,async()=>{});refreshed.addMember();ok(refreshed.requestKey===editor.requestKey&&refreshed.rows[1].key===editor.rows[1].key,'refresh maintains submission and attendee identity keys');p.w.OutreachRegistrationForm.confirmation(root,config,{reference:'R-ABCDEF0123456789',attendee_count:2},sent[0]);ok(p.d.body.textContent.includes('REGISTRATION RECEIVED')&&p.d.body.textContent.includes('R-ABCDEF0123456789'),'confirmation reference and household summary');ok(p.d.body.textContent.includes('Event-day check-in is required'),'confirmation preserves present-to-win rule');ok(p.d.body.textContent.includes('No email or text confirmation has been sent.'),'no false messaging claim');ok(p.errors.length===0,'public form no console error');p.dom.window.close();
const t=base(),calls=[];let blocked=false,signed=true,listener;t.w.URL.createObjectURL=()=> 'blob:fixture';t.w.URL.revokeObjectURL=()=>{};t.w.HTMLAnchorElement.prototype.click=function(){calls.push({download:this.download})};t.w.print=()=>calls.push({print:true});t.w.ChampionLifeAuth={getUser:async()=>signed?{id:user}:null,client:{auth:{onAuthStateChange:fn=>listener=fn},rpc:async(name,p)=>{calls.push({name,p});return blocked?{error:{code:'42501'}}:{data:response(name,p)}}}};t.w.eval(readFileSync(new URL('../../assets/js/outreach-registration-staff.js',import.meta.url),'utf8'));await tick();ok(t.d.body.textContent.includes('Household Lookup'),'staff registration list');ok(!t.d.querySelector('[role=status]'),'loading state cleared');await click(t,'Open Household');ok(t.d.body.textContent.includes('Alex Fixture')&&t.d.body.textContent.includes('Guardian: Parent'),'household detail attendee and guardian');ok(t.d.body.textContent.includes('Waiver Covered'),'check-in coverage shown');await click(t,'Check In Attendee');ok(calls.some(c=>c.p?.p_action==='checkin'&&c.p.p_payload.attendee_id),'per-attendee check-in request');await click(t,'Export CSV');ok(calls.some(c=>c.p?.p_action==='csv')&&calls.some(c=>c.download),'authorized scoped CSV download');await click(t,'Print Backup Roster');ok(t.d.querySelector('table')&&t.d.body.textContent.includes('Guardian / Phone'),'private printable fallback');await click(t,'Add Walk-Up');ok(t.d.body.textContent.includes('Walk-Up Household')&&t.d.querySelector('form'),'walkup uses native shared family editor');await click(t,'Configuration');ok(t.d.body.textContent.includes('Publish Approved Waiver Version')&&t.d.body.textContent.includes('Prize Choices JSON'),'campaign configurable waiver/prize catalog');await click(t,'Registrations');blocked=true;await click(t,'Open Household');ok(t.d.body.textContent.includes('Registration Access Unavailable')&&!t.d.body.textContent.includes('Alex Fixture')&&!t.d.querySelector('input'),'403 clears protected content');ok(t.d.querySelector('a[href="staff-people.html"]'),'denial returns to existing production Staff Home');blocked=false;await t.w.dispatchEvent(new t.w.Event('focus'));await tick();signed=false;listener('SIGNED_OUT',null);await tick();ok(t.d.body.textContent.includes('Sign In to Continue')&&!t.d.body.textContent.includes('Fixture'),'session expiry clears household');ok(t.errors.length===0,'staff UI no console error');t.dom.window.close();

// Exercise the real guest entrypoint with disconnected RPC/challenge mocks.
const publicSource=readFileSync(new URL('../../assets/js/outreach-registration-public.js',import.meta.url),'utf8');
const publicPage=readFileSync(new URL('../../outreach-register.html',import.meta.url),'utf8');
const campaignConfig=(slug,settings={})=>({...config,...settings,slug});
async function guest(slug='synthetic-outreach',data=config){
 const t=base();t.dom.reconfigure({url:'https://preview.example.test/outreach-register.html?campaign='+slug});
 t.d.body.innerHTML=new t.w.DOMParser().parseFromString(publicPage,'text/html').body.innerHTML;
 const calls=[];let challenge,resets=0,removes=0,removedBeforeConfirmation=false;
 t.w.CHAMPION_LIFE_SUPABASE={url:'https://acceptance.example.test',publishableKey:'SYNTHETIC_PUBLIC',outreachSiteKey:'SYNTHETIC_SITE'};
 t.w.supabase={createClient:(url,key,opts)=>{calls.push({url,key,opts});return{rpc:async(name,p)=>{calls.push({name,p});return{data}}}}};
 t.w.turnstile={render:(el,opts)=>{challenge=opts;return 1},reset:()=>resets++,remove:()=>{removes++;removedBeforeConfirmation=!!t.d.querySelector('form')}};
 t.w.AbortSignal.timeout=()=>new t.w.AbortController().signal;
 t.w.fetch=async(url,init)=>{calls.push({url,init});return{ok:true,status:200,json:async()=>({accepted:true,reference:'R-ABCDEF0123456789',attendee_count:JSON.parse(init.body).payload.attendees.length})}};
 t.w.eval(publicSource);await tick();return{...t,calls,get challenge(){return challenge},get resets(){return resets},get removes(){return removes},get removedBeforeConfirmation(){return removedBeforeConfirmation}};
}
const g=await guest('synthetic-outreach',{...config,organization_name:'SowGo',logo_asset:'assets/images/sowgo-logo-light.png',waiver_required:false});
ok(g.calls[0].opts.auth.persistSession===false&&g.calls[0].opts.auth.detectSessionInUrl===false,'guest client does not require or persist an account session');
ok(g.d.getElementById('registration-logo').getAttribute('src')==='assets/images/sowgo-logo-light.png'&&g.d.getElementById('registration-brand-name').textContent==='SowGo · OUTREACH','generic outreach preserves campaign organization branding');
const family=await guest('synthetic-family',campaignConfig('synthetic-family',{organization_name:'SowGo',logo_asset:'assets/images/sowgo-logo-light.png',event_profile:{public_name:'Synthetic Family Event'}}));
ok(family.d.getElementById('registration-logo').getAttribute('src')==='assets/images/sowgo-logo-light.png'&&family.d.getElementById('registration-title').textContent==='Synthetic Family Event Registration','a new family event uses its own published name and organization branding');
ok(family.d.getElementById('registration-hosted-by').hidden&&!family.d.body.textContent.includes('Cornerstone Word of Life Church'),'unconfigured family event does not inherit the Huntsville host');family.dom.window.close();
const minden=await guest('minden-2026',{
 ...config,slug:'minden-2026',event_profile:{public_name:'FAMILY FUN DAY'},venue:{name:'Victory Park'},structured_address:true,emergency_phone_required:true,
 waiver:{...config.waiver,id:'2402b492-ba03-48b2-ac34-ca45e6a9530e',media_text:'Synthetic media release',media_required:true,media_initials_required:true},
});
ok(minden.d.getElementById('registration-hosted-by').textContent==='Hosted by Champion Life Church + Living Word Minden'&&minden.d.getElementById('registration-event-details').textContent.includes('Victory Park'),'Minden form separates its host from the event venue');
ok(!minden.d.body.textContent.includes('Optional Consent')&&minden.d.body.textContent.includes('Synthetic media release')&&minden.d.body.textContent.includes('Media Release Initials'),'Minden uses the published waiver and separate media release without optional contact consent');
ok([...minden.d.querySelectorAll('select option')].some(option=>option.value==='bicycle')&&![...minden.d.querySelectorAll('select option')].some(option=>option.value==='tablet'),'Minden shows its bicycle preference without adding a tablet option');
ok(!minden.d.body.textContent.includes('free tablets')&&minden.d.getElementById('registration-logo').getAttribute('src')==='assets/images/logo-gold.png','Minden retains approved host branding without claiming a Huntsville giveaway');
const mindenForm=minden.d.querySelector('form'),scrolled=[];
minden.w.HTMLElement.prototype.scrollIntoView=function(options){scrolled.push({element:this,block:options.block})};
const submitMinden=async()=>{mindenForm.requestSubmit();await tick()};
await submitMinden();
const firstName=set(minden,'Primary Adult First Name','Morgan');
ok(firstName.getAttribute('aria-invalid')==='true'&&minden.d.activeElement===firstName&&scrolled.at(-1).element===firstName,'Minden highlights, focuses and scrolls to the first missing required field');
firstName.dispatchEvent(new minden.w.Event('input',{bubbles:true}));
ok(!firstName.hasAttribute('aria-invalid')&&!firstName.hasAttribute('aria-describedby'),'Correcting the required field clears its error state');
for(const [label,value] of [
 ['Primary Adult Last Name','Fixture'],['Email','synthetic@example.test'],['Mobile Phone','+12025550100'],
 ['Street Address','100 Synthetic Avenue'],['City','Minden'],['State / Province','LA'],['Postal / ZIP Code','71055'],
 ['Emergency Telephone Number','+12025550101'],['Typed Legal Name','Morgan Fixture'],
 ['I have read and acknowledge this waiver.',true],['I am an adult with authority to sign for each selected attendee.',true],
 ['I give permission under the media release above.',true],['Media Release Initials','MF'],
])set(minden,label,value);
[...mindenForm.querySelectorAll('button')].find(button=>button.textContent==='Add Child').click();
const [mindenAdult,mindenChild]=mindenForm.querySelectorAll('.registration-member');
for(const [member,name,age] of [[mindenAdult,'Morgan','38'],[mindenChild,'Alex','9']]){
 set(minden,'Attendee First Name',name,member).dispatchEvent(new minden.w.Event('input',{bubbles:true}));
 set(minden,'Attendee Last Name','Fixture',member).dispatchEvent(new minden.w.Event('input',{bubbles:true}));
 set(minden,'Age',age,member).dispatchEvent(new minden.w.Event('input',{bubbles:true}));
}
set(minden,'Guardian Relationship (Required for Minors)','Parent',mindenChild);
set(minden,'Morgan Fixture',true);
const childCoverage=set(minden,'Alex Fixture',false);
await submitMinden();
ok(childCoverage.getAttribute('aria-invalid')==='true'&&minden.d.activeElement===childCoverage&&scrolled.at(-1).element===childCoverage,'Minden highlights the missing attendee coverage control');
childCoverage.checked=true;
childCoverage.dispatchEvent(new minden.w.Event('change',{bubbles:true}));
const signerRelationship=set(minden,'Signer Relationship','self');
signerRelationship.setAttribute('aria-describedby','registration-title');
minden.challenge.callback('synthetic-challenge');
await submitMinden();
const signerAlert=signerRelationship.closest('label').nextElementSibling;
ok(signerRelationship.getAttribute('aria-invalid')==='true'&&signerRelationship.getAttribute('aria-describedby')===`registration-title ${signerAlert.id}`&&signerAlert.getAttribute('role')==='alert'&&!signerAlert.hidden,'Minden attaches an accessible inline error to Signer Relationship');
ok(signerAlert.closest('section').querySelector('h2').textContent==='7. Signature'&&signerAlert.textContent.includes('choose Parent or Legal guardian'),'Minden displays the signer guidance in Section 7');
const signerSummary=mindenForm.querySelector('button[type=submit]').previousElementSibling;
ok(!signerSummary.hidden&&signerSummary.textContent===signerAlert.textContent,'Minden retains the submit-area signer guidance with the inline error');
ok(minden.d.activeElement===signerRelationship&&scrolled.at(-1).element===signerRelationship&&scrolled.at(-1).block==='center','Minden focuses and scrolls to the failing Section 7 field');
ok(firstName.value==='Morgan'&&childCoverage.checked&&!minden.calls.some(call=>call.init),'Minden keeps the partially entered household and makes no invalid submission');
signerRelationship.value='parent';
signerRelationship.dispatchEvent(new minden.w.Event('change',{bubbles:true}));
ok(!signerRelationship.hasAttribute('aria-invalid')&&signerRelationship.getAttribute('aria-describedby')==='registration-title'&&signerSummary.hidden,'Correcting the signer clears the error and restores the previous description');
await submitMinden();
const mindenSubmission=JSON.parse(minden.calls.find(call=>call.init).init.body);
ok(mindenSubmission.payload.waiver.signer_relationship==='parent'&&mindenSubmission.payload.attendees.length===2&&minden.d.body.textContent.includes('YOU’RE REGISTERED!'),'Minden Parent correction submits the same two attendees and renders the receipt');
ok(minden.d.body.textContent.includes('Save this registration reference for check-in.')&&!minden.d.body.textContent.includes('No email or text confirmation has been sent.'),'Minden receipt preserves the reference without assuming email delivery state');
minden.dom.window.close();
ok(g.challenge.action==='outreach-registration','guest challenge uses dedicated action');
ok(g.challenge.size==='compact','security widget fits the 320px public form without weakening verification');
set(g,'Primary Adult First Name','Morgan');set(g,'Primary Adult Last Name','Fixture');set(g,'Email','synthetic@example.test');set(g,'Mobile Phone','+15555550100');set(g,'Address','Synthetic address');set(g,'Attendee First Name','Morgan');set(g,'Attendee Last Name','Fixture');set(g,'Age','38');
const submitGuest=async()=>{g.d.querySelector('form').dispatchEvent(new g.w.Event('submit',{bubbles:true,cancelable:true}));await tick()};
await submitGuest();ok(g.d.body.textContent.includes('Complete the security check first.')&&!g.calls.some(c=>c.init),'missing challenge prevents gateway call');
set(g,'Primary Adult First Name','Changed');g.challenge.callback('synthetic-challenge');await submitGuest();
const sentGuest=JSON.parse(g.calls.find(c=>c.init).init.body);
ok(sentGuest.payload.waiver===null,'optional published waiver can be declined without signature');
ok(sentGuest.payload.first_name==='Changed','definite local rejection permits correction before retry');
ok(g.calls.find(c=>c.init).url==='https://acceptance.example.test/functions/v1/outreach-registration-submit'&&sentGuest.slug==='synthetic-outreach','guest submits through dedicated gateway with campaign slug');
ok(g.removes===1&&g.removedBeforeConfirmation&&g.resets===0&&g.d.body.textContent.includes('REGISTRATION RECEIVED'),'successful guest removes the live widget before confirmation without resetting a detached widget');
ok(g.errors.length===0,'guest entrypoint no console exception');g.dom.window.close();
const rejected=await guest('synthetic-rejection',campaignConfig('synthetic-rejection',{waiver_required:false}));
for(const [label,value]of Object.entries({'Primary Adult First Name':'Morgan','Primary Adult Last Name':'Fixture','Email':'synthetic@example.test','Mobile Phone':'+15555550100','Address':'Synthetic address','Attendee First Name':'Morgan','Attendee Last Name':'Fixture','Age':'38'}))set(rejected,label,value);
rejected.w.fetch=async()=>({ok:false,status:400,json:async()=>({accepted:false,message:'Synthetic validation rejection'})});rejected.challenge.callback('synthetic-challenge');rejected.d.querySelector('form').dispatchEvent(new rejected.w.Event('submit',{bubbles:true,cancelable:true}));await tick();
ok(rejected.resets===1&&rejected.removes===0&&rejected.d.querySelector('form')&&rejected.d.body.textContent.includes('Registration was not accepted.')&&!rejected.d.body.textContent.includes('Synthetic validation rejection'),'rejected submission preserves the form and resets the live challenge for a safe retry');rejected.dom.window.close();
// Incident regression: actual guest handler, no real network or Cloudflare execution.
for(const failure of ['expired','error','network','timeout']){
 const x=await guest('synthetic-retry',campaignConfig('synthetic-retry',{waiver_required:false}));
 for(const [label,value]of Object.entries({'Primary Adult First Name':'Morgan','Primary Adult Last Name':'Fixture','Email':'synthetic@example.test','Mobile Phone':'+15555550100','Address':'Synthetic address','Attendee First Name':'Morgan','Attendee Last Name':'Fixture','Age':'38'}))set(x,label,value);
 const payloads=[];x.w.fetch=async(url,init)=>{payloads.push(JSON.parse(init.body));if(payloads.length===1&&['network','timeout'].includes(failure))throw new x.w.DOMException('Synthetic interrupted request',failure==='timeout'?'TimeoutError':'NetworkError');return{ok:true,status:200,json:async()=>({accepted:true,reference:'R-ABCDEF0123456789',attendee_count:1})}};
 x.challenge.callback('synthetic-token-before-failure');if(failure==='expired')x.challenge['expired-callback']();if(failure==='error')x.challenge['error-callback']();
 const send=async()=>{x.d.querySelector('form').dispatchEvent(new x.w.Event('submit',{bubbles:true,cancelable:true}));await tick()};await send();
 ok(!!x.d.querySelector('form')&&!x.d.body.textContent.includes('REGISTRATION RECEIVED'),'no false confirmation after '+failure);
 ok(!x.d.querySelector('button[type=submit]').disabled,'submit button recovers after '+failure);
 if(['expired','error'].includes(failure)){ok(payloads.length===0&&x.d.body.textContent.includes('Complete the security check first.'),failure+' challenge prevents gateway call and explains recovery');}
 else{ok(payloads.length===1&&x.resets===1,'ambiguous '+failure+' preserves form and resets challenge');set(x,'Primary Adult First Name','Changed');x.challenge.callback('synthetic-second-token');await send();ok(payloads.length===1&&x.d.body.textContent.includes('pending confirmation'),'changed payload blocked after ambiguous '+failure);set(x,'Primary Adult First Name','Morgan');}
 x.challenge.callback('synthetic-fresh-token');await send();ok(x.d.body.textContent.includes('REGISTRATION RECEIVED'),'fresh challenge allows safe '+failure+' recovery');
 if(payloads.length===2)ok(JSON.stringify(payloads[0].payload)===JSON.stringify(payloads[1].payload),'exact idempotent payload survives '+failure);
 ok(x.errors.length===0,'guest '+failure+' no console exception');x.dom.window.close();
}
// Every public campaign uses locally owned error messages and verifies the receipt.
for(const [failure,expected,definitive] of [[400,'review your contact details',true],[429,'wait at least one minute',true],[403,'registration link from the event page',true],[503,'information unchanged',false],['network','information unchanged',false],['json','information unchanged',false],['bad-reference','information unchanged',false],['bad-count','information unchanged',false]]){
 const x=await guest('synthetic-family',campaignConfig('synthetic-family',{waiver_required:false}));
 for(const [label,value]of Object.entries({'Primary Adult First Name':'Morgan','Primary Adult Last Name':'Fixture','Email':'synthetic@example.test','Mobile Phone':'+15555550100','Address':'Synthetic address','Attendee First Name':'Morgan','Attendee Last Name':'Fixture','Age':'38'}))set(x,label,value);
 const sent=[];x.w.fetch=async(url,init)=>{sent.push(JSON.parse(init.body));if(sent.length>1)return{ok:true,status:200,json:async()=>({accepted:true,reference:'R-ABCDEF0123456789',attendee_count:1})};if(failure==='network')throw Error('PRIVATE_NETWORK_DETAIL');return{ok:['json','bad-reference','bad-count'].includes(failure),status:typeof failure==='number'?failure:200,json:async()=>{if(failure==='json')throw Error('PRIVATE_RESPONSE_BODY');return failure==='bad-reference'?{accepted:true,reference:'PRIVATE_BAD_REFERENCE',attendee_count:1}:failure==='bad-count'?{accepted:true,reference:'R-ABCDEF0123456789',attendee_count:99}:{accepted:false,message:'PRIVATE_SERVER_DETAIL'};}};};
 const send=async()=>{x.challenge.callback('SYNTHETIC');x.d.querySelector('form').dispatchEvent(new x.w.Event('submit',{bubbles:true,cancelable:true}));await tick();};await send();
 const alert=x.d.querySelector('[role=alert]');ok(alert.textContent.includes(expected)&&!x.d.body.textContent.includes('PRIVATE_'),'safe actionable guest rejection '+failure);
 ok(x.resets===1&&x.removes===0&&!x.d.querySelector('button[type=submit]').disabled&&!x.d.querySelector('.registration-confirmation'),'no false success and retry controls recover '+failure);
 set(x,'Primary Adult First Name','Corrected');await send();
 if(!definitive){ok(sent.length===1&&x.d.body.textContent.includes('pending confirmation'),'ambiguous '+failure+' freezes original submission');set(x,'Primary Adult First Name','Morgan');await send();assert.equal(JSON.stringify(sent[0].payload),JSON.stringify(sent[1].payload));}
 ok(sent.length===2&&!!x.d.querySelector('.registration-confirmation'),(definitive?'definitive rejection permits correction ':'same-payload recovery ')+failure);assert.deepEqual(x.errors,[]);x.dom.window.close();
}
const recovering=await guest('synthetic-recovery',campaignConfig('synthetic-recovery',{waiver_required:false}));
for(const [label,value]of Object.entries({'Primary Adult First Name':'Morgan','Primary Adult Last Name':'Fixture','Email':'synthetic@example.test','Mobile Phone':'+15555550100','Address':'Synthetic address','Attendee First Name':'Morgan','Attendee Last Name':'Fixture','Age':'38'}))set(recovering,label,value);
const recoveryPayloads=[];
recovering.w.fetch=async(url,init)=>{
 recoveryPayloads.push(JSON.parse(init.body).payload);
 if(recoveryPayloads.length===1)throw Error('Synthetic lost response');
 if(recoveryPayloads.length===2)return {ok:false,status:429,json:async()=>({accepted:false})};
 return {ok:true,status:200,json:async()=>({accepted:true,reference:'R-ABCDEF0123456789',attendee_count:1})};
};
const sendRecovery=async()=>{
 recovering.challenge.callback('SYNTHETIC');
 recovering.d.querySelector('form').dispatchEvent(new recovering.w.Event('submit',{bubbles:true,cancelable:true}));
 await tick();
};
await sendRecovery();
await sendRecovery();
set(recovering,'Primary Adult First Name','Changed');
await sendRecovery();
ok(recoveryPayloads.length===2&&recovering.d.body.textContent.includes('pending confirmation'),'a rejected retry cannot unlock a household after an earlier uncertain attempt');
set(recovering,'Primary Adult First Name','Morgan');
await sendRecovery();
ok(recoveryPayloads.length===3&&recoveryPayloads.every(item=>JSON.stringify(item)===JSON.stringify(recoveryPayloads[0]))&&recovering.d.querySelector('.registration-confirmation'),'later confirmation resolves the same household identity after a rate-limited retry');
recovering.dom.window.close();

for(const [slug,data] of [['synthetic-outreach',null],['synthetic-outreach',campaignConfig('another-outreach')],['synthetic-outreach&campaign=another-outreach',config]]){
 const missing=await guest(slug,data);
 ok(missing.d.body.textContent.includes('Registration is not open.')&&!missing.d.querySelector('form')&&!missing.challenge,'unavailable or ambiguous campaign cannot mount a registration form');
 ok(missing.d.getElementById('registration-hosted-by').hidden,'unavailable form does not show a different city host');
 missing.dom.window.close();
}
const huntsville=await guest('huntsville-2026',campaignConfig('huntsville-2026',{event_profile:{public_name:'City Hangout'}}));
ok(huntsville.d.body.textContent.includes('free tablets')&&huntsville.d.body.textContent.includes('Cornerstone Word of Life Church'),'Huntsville retains city-specific event information');
huntsville.dom.window.close();
// The city workspace keeps records and operational links within current campaign scope.
const staffSource=readFileSync(new URL('../../assets/js/outreach-registration-staff.js',import.meta.url),'utf8');
const otherCity='031beee0-42a4-4000-8000-000000000003';
const cityRoute='/staff-outreach-registration.html';
async function dashboard(query,handle,account={id:user}) {
 const browser=base();
 browser.dom.reconfigure({url:'https://preview.example.test'+cityRoute+query});
 const requests=[];
 let actor=account, listener;
 browser.w.ChampionLifeAuth={getUser:async()=>actor,client:{auth:{onAuthStateChange:fn=>listener=fn},rpc:async(name,payload)=>{
  requests.push({name,payload});
  return handle(name,payload);
 }}};
 browser.w.eval(staffSource);
 await tick();
 return {...browser,requests,setActor(next){actor=next;listener(next?'SIGNED_IN':'SIGNED_OUT',next?{user:next}:null)}};
}
const allowedCities=[{id:campaign,name:'Minden'},{id:otherCity,name:'Huntsville'}];
const picker=await dashboard('',(name,p)=>{
 assert.equal(name,'outreach_registration_workspace');
 assert.equal(p.p_campaign,null);
 assert.equal(p.p_action,'campaigns');
 return {data:allowedCities};
});
const cityOptions=[...picker.d.querySelectorAll('nav a')];
ok(cityOptions.length===2&&cityOptions[0].textContent==='Huntsville'&&cityOptions[1].getAttribute('href')==='staff-outreach-registration.html?campaign='+campaign,'picker lists only authorized campaigns in a stable order with campaign links');
ok(picker.requests.length===1,'campaign picker does not retrieve records or team data across campaigns');
picker.dom.window.close();
const testCity={id:'031beee0-42a4-4000-8000-000000000004',name:'P1 RELEASE TEST ONLY - no actual outreach'};
const testPicker=await dashboard('',()=>({data:[testCity,...allowedCities,{id:'other-test',name:'PreTest'}]}));
const toggle=testPicker.d.querySelector('input[type="checkbox"]');
const names=()=>[...testPicker.d.querySelectorAll('nav a')].map(a=>a.textContent);
ok(toggle&&!toggle.checked&&toggle.parentElement.textContent==='Show test campaigns','test campaign toggle defaults off');
assert.deepEqual(names(),['Huntsville','Minden']);
toggle.click();
assert.deepEqual(names(),['Huntsville','Minden',testCity.name,'PreTest']);
ok(testPicker.d.querySelector('nav a[href$="'+testCity.id+'"]')&&testPicker.requests.length===1,'test campaigns appear on demand with scoped links and no extra queries');
toggle.click();
assert.deepEqual(names(),['Huntsville','Minden']);
testPicker.dom.window.close();
const testOnly=await dashboard('',()=>({data:[testCity]}));
ok(testOnly.d.body.textContent.includes('Only test campaigns')&&!testOnly.d.querySelector('nav a'),'test-only access explains the filtered empty list');
testOnly.dom.window.close();
const emptyPicker=await dashboard('?campaign=',()=>({data:[]}));
ok(emptyPicker.d.body.textContent.includes('No campaigns are available to this account')&&!emptyPicker.d.querySelector('nav a'),'empty campaign picker explains how to get access');
emptyPicker.dom.window.close();
const deniedCity=await dashboard('?campaign='+otherCity,()=>({error:{code:'42501'}}));
ok(deniedCity.requests.length===1&&deniedCity.requests[0].payload.p_campaign===otherCity&&!deniedCity.d.querySelector('.registration-summary'),'out-of-scope city link fails before any records or other modules are requested');
ok([...deniedCity.d.querySelectorAll('a')].some(a=>a.textContent==='Choose a Campaign'&&a.getAttribute('href')==='staff-outreach-registration.html'),'restricted campaign denial returns to the scoped picker');
deniedCity.dom.window.close();
const signedOutCity=await dashboard('?campaign='+campaign,()=>{throw Error('Signed-out workspace requested data');},null);
ok(signedOutCity.requests.length===0&&signedOutCity.d.querySelector('a').getAttribute('href')==='outreach-login.html?next='+encodeURIComponent(cityRoute+'?campaign='+campaign),'signed-out city returns through Outreach sign-in without listing campaigns');
signedOutCity.dom.window.close();
const invalidCity=await dashboard('?campaign=invalid-city',()=>{throw Error('Invalid city reached a workspace RPC');});
ok(invalidCity.requests.length===0&&invalidCity.d.body.textContent.includes('Registration Access Unavailable'),'invalid campaign link fails closed with a way back to the picker');
invalidCity.dom.window.close();
const syntheticTeam={campaign_id:campaign,capabilities:['team.view'],application_review_allowed:true};
const city=await dashboard('?campaign='+campaign,(name,p)=>name==='outreach_team_workspace'?{data:syntheticTeam}:{data:response(name,p)});
const cityLinks=[...city.d.querySelectorAll('.registration-actions a')];
ok(cityLinks.some(a=>a.textContent==='Choose a Campaign')&&cityLinks.some(a=>a.getAttribute('href')==='staff-outreach-team-travel.html?campaign='+campaign)&&cityLinks.some(a=>a.getAttribute('href')==='staff-outreach-volunteers.html?campaign='+campaign),'city dashboard links the chooser, team and volunteer review with campaign scope');
city.w.dispatchEvent(new city.w.PageTransitionEvent('pagehide',{persisted:true}));
ok(!city.d.querySelector('.registration-summary')&&!city.d.body.textContent.includes('Morgan Fixture'),'city dashboard clears protected content before browser cache');
city.dom.window.close();
const unrelatedTeam=await dashboard('?campaign='+campaign,(name,p)=>name==='outreach_team_workspace'?{data:{...syntheticTeam,campaign_id:otherCity}}:{data:response(name,p)});
ok(unrelatedTeam.d.querySelector('.registration-summary')&&!unrelatedTeam.d.querySelector('[href*="team-travel"], [href*="outreach-volunteers"]'),'different-campaign module context cannot add links to the current dashboard');
unrelatedTeam.dom.window.close();
let finishTeam;
let denied=false;
const delayed=await dashboard('?campaign='+campaign,(name,p)=>{
 if (name==='outreach_team_workspace') return new Promise(resolve=>{finishTeam=resolve});
 return denied?{error:{code:'42501'}}:{data:response(name,p)};
});
assert.equal(typeof finishTeam,'function');
denied=true;
delayed.setActor({id:'another-synthetic-account'});
await tick();
finishTeam({data:syntheticTeam});
await tick();
ok(delayed.d.body.textContent.includes('Registration Access Unavailable')&&!delayed.d.querySelector('[href*="team-travel"], [href*="outreach-volunteers"], .registration-summary'),'late module results do not restore links or totals after changing to an out-of-scope account');
delayed.dom.window.close();

console.log(`${count} Phase C DOM checks passed`);
