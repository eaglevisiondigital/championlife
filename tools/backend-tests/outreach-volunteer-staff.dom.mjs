import {JSDOM} from 'jsdom';import {readFileSync} from 'node:fs';import assert from 'node:assert/strict';
const html=readFileSync(new URL('../../staff-outreach-volunteers.html',import.meta.url),'utf8'),script=readFileSync(new URL('../../assets/js/staff-outreach-volunteers.js',import.meta.url),'utf8');let count=0;const ok=(v,m)=>{assert.ok(v,m);count++;console.log('PASS '+m)};
const minden='00000000-0000-4000-8000-000000000011',other='00000000-0000-4000-8000-000000000012';
const campaigns=[{id:minden,name:'Synthetic Minden'}];
const dom=new JSDOM(html,{runScripts:'outside-only',url:'https://championlifefwb.com/staff-outreach-volunteers.html'}),w=dom.window,d=w.document;let handler,mode='list',late,user={id:'synthetic-owner'},requests=[];
w.CHAMPION_LIFE_SUPABASE={url:'https://synthetic.example.test',publishableKey:'synthetic'};w.ChampionLifeAuth={getUser:async()=>user,getSession:async()=>({user,access_token:'synthetic-token'}),client:{auth:{onAuthStateChange:fn=>{handler=fn}}}};w.AbortSignal=AbortSignal;
w.fetch=async(url,options)=>{const p=JSON.parse(options.body);requests.push(p);if(mode==='late')return new Promise(resolve=>{late=resolve});if(mode==='denied')return Response.json({code:'42501'},{status:403});if(p.p_action==='campaigns')return Response.json(campaigns);if(p.p_action==='list')return Response.json({campaign_id:p.p_data.campaign_id,name:'Synthetic Minden',intake_control_available:true,received:1,settings:{enabled:false,revision:1},applications:[{id:'synthetic-app',reference:'V-0123456789ABCDEF',first_name:'<script>Unsafe</script>',last_name:'Fixture',status:'pending',submitted_at:'2026-11-17',confirmation_state:'accepted',provider_status:null,revision:1}]});return Response.json({campaign_id:p.p_data.campaign_id,id:'synthetic-app',reference:'V-0123456789ABCDEF',first_name:'<script>Unsafe</script>',last_name:'Fixture',email:'synthetic@example.test',phone:'',attendance:null,rv_experience:'Yes',travel_choice:'ride_with_team',passenger_names:'Unverified Companion',additional_information:'<img src=x onerror=alert(1)>',status:'pending',review_note:'',revision:1,confirmation:{state:'accepted',attempts:1,provider_id:'00000000-0000-4000-8000-000000000001'},history:[]})};
const tick=()=>new Promise(r=>setTimeout(r,0));w.eval(script);await tick();await tick();const root=d.getElementById('staff-volunteers');ok(root.textContent.includes('1 application received')&&root.textContent.includes('Pending'),'received and pending shown separately from approval and assignment');ok(!root.querySelector('script'),'untrusted applicant name rendered as text');ok(requests[0].p_action==='campaigns'&&requests[1].p_data.campaign_id===minden,'workspace lists authorized campaigns and loads the selected ID');[...root.querySelectorAll('button')].find(x=>x.textContent==='Review Application').click();await tick();ok(root.textContent.includes('Unverified Companion')&&!root.querySelector('img'),'all submitted fields safely render as text');ok(root.textContent.includes('No Person, household, account, approval or vehicle assignment'),'companion snapshot not presented as verified identity');assert.deepEqual([...root.querySelector('select[name="review_status"]').options].map(x=>x.value),['pending','under_review','waitlisted','not_selected','cancelled']);ok(true,'P0 review cannot select approved or vehicle assigned');assert.deepEqual([...root.querySelector('select[name="review_status"]').options].map(x=>x.textContent),['Pending','Under Review','Waitlisted','Not Selected','Cancelled']);ok(true,'title case labels retain exact P0 option values');root.querySelector('select[name="review_status"]').value='under_review';[...root.querySelectorAll('button')].find(x=>x.textContent==='Save Review').click();await tick();ok(requests.some(p=>p.p_action==='review'&&p.p_data.status==='under_review'),'title case label submits original underscored API status');ok(root.querySelector('a[href^="https://resend.com/emails/"]')?.rel==='noopener noreferrer','provider log accessible only as owner workspace link');
mode='denied';[...root.querySelectorAll('button')].find(x=>x.textContent==='Back to Applications').click();await tick();ok(!root.textContent.includes('synthetic@example.test')&&root.textContent.includes('no longer available'),'authorization failure clears private application data');
mode='list';handler('SIGNED_IN',{user:{id:'different'}});user={id:'different'};await tick();await tick();mode='late';[...root.querySelectorAll('button')].find(x=>x.textContent==='Review Application').click();await tick();ok(!!late,'late detail response pending');handler('SIGNED_OUT',null);user=null;late(Response.json({first_name:'STALE PRIVATE DATA'}));await tick();await tick();ok(!root.textContent.includes('STALE PRIVATE DATA')&&!root.textContent.includes('synthetic@example.test'),'sign out and late network response cannot restore private data');w.dispatchEvent(new w.Event('pagehide'));ok(!root.textContent,'pagehide clears application workspace');const switchDom=new JSDOM(html,{runScripts:'outside-only',url:'https://championlifefwb.com/staff-outreach-volunteers.html'}),w2=switchDom.window;let account2={id:'initial-owner'},authEvent2,oldResponse,calls2=0;
w2.CHAMPION_LIFE_SUPABASE=w.CHAMPION_LIFE_SUPABASE;w2.AbortSignal=AbortSignal;w2.ChampionLifeAuth={getUser:async()=>account2,getSession:async()=>({user:account2,access_token:'synthetic'}),client:{auth:{onAuthStateChange:fn=>{authEvent2=fn}}}};w2.fetch=async(_url,options)=>{calls2++;if(calls2===1)return new Promise(resolve=>{oldResponse=resolve});if(JSON.parse(options.body).p_action==='campaigns')return Response.json(campaigns);return Response.json({campaign_id:JSON.parse(options.body).p_data.campaign_id,name:'Current workspace',received:0,settings:{enabled:false,revision:1},applications:[]})};w2.eval(script);await tick();await tick();ok(!!oldResponse,'initial bootstrap RPC pending before Auth account event');account2={id:'current-owner'};authEvent2('SIGNED_IN',{user:account2});await tick();await tick();const root2=w2.document.getElementById('staff-volunteers');ok(root2.textContent.includes('Current workspace'),'current account workspace replaces pending old bootstrap');oldResponse(Response.json({name:'STALE OWNER WORKSPACE',received:0,settings:{enabled:false,revision:1},applications:[]}));await tick();await tick();ok(!root2.textContent.includes('Account changed')&&!root2.textContent.includes('STALE OWNER WORKSPACE'),'old bootstrap error cannot overwrite current account status');switchDom.window.close();
const multiDom=new JSDOM(html,{runScripts:'outside-only',url:'https://championlifefwb.com/staff-outreach-volunteers.html?campaign='+other});
const w3=multiDom.window,root3=w3.document.getElementById('staff-volunteers');
w3.CHAMPION_LIFE_SUPABASE=w.CHAMPION_LIFE_SUPABASE;w3.ChampionLifeAuth=w2.ChampionLifeAuth;w3.AbortSignal=AbortSignal;
let multiCalls=[],oldList;
w3.fetch=async(_url,options)=>{
 const request=JSON.parse(options.body);multiCalls.push(request);
 if(request.p_action==='campaigns')return Response.json([...campaigns,{id:other,name:'Synthetic Other'}]);
 if(request.p_data.campaign_id===other)return new Promise(resolve=>{oldList=resolve});
 return Response.json({campaign_id:request.p_data.campaign_id,name:'Current Minden list',received:0,settings:{enabled:false},applications:[]});
};
w3.eval(script);await tick();await tick();
const picker=root3.querySelector('select');
ok(picker.value===other&&multiCalls.at(-1).p_data.campaign_id===other,'scoped link chooses its matching authorized campaign');
picker.value=minden;picker.dispatchEvent(new w3.Event('change'));await tick();
oldList(Response.json({name:'Stale other campaign',received:0,settings:{enabled:false},applications:[]}));await tick();
ok(root3.textContent.includes('Current Minden list')&&!root3.textContent.includes('Stale other campaign'),'switching campaigns ignores late data from the previous selection');
multiDom.window.close();

const deniedDom=new JSDOM(html,{runScripts:'outside-only',url:'https://championlifefwb.com/staff-outreach-volunteers.html?campaign='+other});
const w4=deniedDom.window;
w4.CHAMPION_LIFE_SUPABASE=w.CHAMPION_LIFE_SUPABASE;w4.ChampionLifeAuth=w2.ChampionLifeAuth;w4.AbortSignal=AbortSignal;
let deniedCalls=0;w4.fetch=async()=>{deniedCalls++;return Response.json(campaigns)};
w4.eval(script);await tick();await tick();
ok(deniedCalls===1&&w4.document.getElementById('staff-volunteers').textContent.includes('requested volunteer campaign is unavailable'),'out-of-scope direct link never falls back to a different campaign list');
deniedDom.window.close();

// The decision RPC saves only the selected application, in place.
{
 const browser=new JSDOM(html,{runScripts:'outside-only',url:'https://example.test/staff-outreach-volunteers.html'});
 const win=browser.window,workspace=win.document.getElementById('staff-volunteers');
 win.CHAMPION_LIFE_SUPABASE=w.CHAMPION_LIFE_SUPABASE;
 win.ChampionLifeAuth=w2.ChampionLifeAuth;
 win.AbortSignal=AbortSignal;
 const record={id:'demo',first_name:'Example',last_name:'Applicant',reference:'DEMO01',
  status:'under_review',submitted_at:'2026-12-20T18:00:00Z',confirmation_state:'not_requested',revision:2};
 const actions=[];
 let finish,available=true;
 win.fetch=async(_url,options)=>{
  const {p_action:action,p_data:data}=JSON.parse(options.body);
  actions.push({action,data});
  if(action==='campaigns')return Response.json([...campaigns,{id:other,name:'Other'}]);
  if(action==='list')return Response.json({name:'Demo',campaign_id:data.campaign_id,received:1,application_decisions:available,applications:[record]});
  if(action==='decision')return new Promise(resolve=>finish=resolve);
  throw Error('No detail or other requests are expected');
 };
 const action=label=>[...workspace.querySelectorAll('article button')].find(b=>b.textContent===label);
 const select=async id=>{
  const picker=workspace.querySelector('select');
  picker.value=id;
  picker.dispatchEvent(new win.Event('change'));
  await tick();
 };
 win.eval(script);await tick();await select(minden);
 action('Approve').click();action('Decline').click();await tick();
 assert.deepEqual(actions.at(-1),{action:'decision',data:{id:'demo',campaign_id:minden,status:'application_approved',revision:2}});
 ok(action('Decline').disabled&&actions.length===3,'row decision locks sibling controls and sends one campaign-scoped revision without a private note');
 finish(Response.json({...actions.at(-1).data,revision:3}));await tick();
 ok(workspace.textContent.includes('Application Approved')&&!action('Approve')&&action('Decline'),'approval updates the row without opening a detail view');
 action('Decline').click();await tick();
 assert.deepEqual(actions.at(-1).data,{id:'demo',campaign_id:minden,status:'not_selected',revision:3});
 finish(Response.json({...actions.at(-1).data,revision:4}));await tick();
 ok(workspace.textContent.includes('Not Selected')&&!action('Decline')&&action('Approve'),'decline uses the current revision and updates the same row');
 action('Approve').click();await tick();
 finish(Response.json({message:'PRIVATE ERROR'},{status:400}));await tick();
 ok(workspace.textContent.includes('Refresh before retrying')&&!workspace.textContent.includes('PRIVATE ERROR')&&!action('Approve').disabled,'failed decisions leave the saved status unchanged and expose no raw error');
 action('Approve').click();await tick();
 const lateDecision=finish;
 available=false;await select(other);
 lateDecision(Response.json({id:'demo',campaign_id:minden,status:'application_approved',revision:5}));await tick();
 ok(!action('Approve')&&!action('Decline')&&action('Review Application')&&workspace.textContent.includes('List decisions are unavailable')&&!workspace.textContent.includes('Application Approved'),'old workspace retains review without unsupported decisions or late results from another campaign');
 ok(!actions.some(({action})=>action==='detail'),'row decisions never open or fetch a private detail record');
 browser.window.close();
}
console.log(count+' volunteer staff DOM/security checks passed');dom.window.close();
