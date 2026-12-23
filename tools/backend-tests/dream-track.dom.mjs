import {JSDOM} from 'jsdom';import{readFileSync}from'node:fs';import assert from'node:assert/strict';import vm from'node:vm';
const read=f=>readFileSync(new URL('../../'+f,import.meta.url),'utf8'),bank=JSON.parse(read('tools/backend-tests/fixtures/dream-track-bank.json'));let checks=0;
const check=(v,m)=>{assert.ok(v,m);checks++;console.log('PASS '+m)},wait=async()=>{for(let i=0;i<5;i++)await new Promise(r=>setTimeout(r,5))};
for (const name of ['dream-track', 'dream-track-access']) {
 const entry = new JSDOM(read(name + '.html'), {url: 'https://preview.example/' + name + '/'});
 const document = entry.window.document;
 const script = document.querySelector('script[src$="dream-track.js"]');
 check(script?.src === 'https://preview.example/assets/js/dream-track.js', name + ' trailing slash loads root course script');
 check(new URL('dream-track-1.html', document.baseURI).pathname === '/dream-track-1.html', name + ' trailing slash resolves generated lesson links');
 entry.window.close();
}
const snapshot=()=>({enrolled:true,status:'In progress',completion:{revision:1},lessons:Array.from({length:7},(_,i)=>({number:i+1,title:'Lesson '+(i+1),unlocked:i===0,status:'in_progress',watched_percent:0,resume_seconds:13,mastered:0,duration:2000,video_id:'G2g3MhR7z2w'})),questions:bank.filter(q=>q.lesson===1).map(q=>({number:q.number,prompt:q.prompt,answer:'',mastered:false,attempted:false,review_start:q.review_start,review_end:q.review_end,scripture:q.scripture})),notes:'Saved note'});
let state=snapshot(),user={id:'A'},callback,calls=[],seek=null,resolveSave,failSave=false,holdSave=false;
const dom=new JSDOM(read('dream-track-1.html'),{url:'https://preview.example/dream-track-1.html',runScripts:'outside-only'}),w=dom.window;
w.ChampionLifeAuth={getUser:async()=>user,getSession:async()=>user?{user,access_token:user.id}:null,client:{auth:{onAuthStateChange:fn=>callback=fn}}};w.CHAMPION_LIFE_SUPABASE={url:'https://database.example',publishableKey:'public-test-key'};
w.fetch=async(url,options)=>{const body=JSON.parse(options.body);calls.push({url,body,authorization:options.headers.Authorization});if(body.p_action==='save'){if(failSave)return{ok:false,status:503,json:async()=>({message:'Synthetic temporary save failure'})};for(const q of state.questions)if(body.p_data.answers?.[q.number]!=null)q.answer=body.p_data.answers[q.number];state.notes=body.p_data.notes;if(holdSave)return await new Promise(resolve=>resolveSave=()=>resolve({ok:true,json:async()=>structuredClone(state)}));}if(body.p_action==='submit'){state.questions[0].mastered=true;state.questions[1].attempted=true;state.lessons[0].mastered=16;state.lessons[0].status='completed';state.lessons[1].unlocked=true;}return{ok:true,json:async()=>structuredClone(state)}};
w.YT={Player:class{constructor(id,opts){this.opts=opts;this.position=13;setTimeout(()=>opts.events.onReady(),0)}getCurrentTime(){return this.position}getPlayerState(){return 2}seekTo(x){seek=x}playVideo(){}destroy(){}}};
for(const f of['dream-track-common.js','dream-track.js'])w.eval(read('assets/js/'+f));await wait();
check(w.document.querySelectorAll('.grip-question').length===20,'20 questions render in shared Grip layout');check(w.document.querySelector('.grip-video-panel')&&w.document.querySelector('.grip-form-card'),'left video and right worksheet');check(w.document.getElementById('dream-notes').value==='Saved note','cloud notes restored');
const input=w.document.getElementById('dream-q-1');input.value='Champion';input.dispatchEvent(new w.Event('input',{bubbles:true}));[...w.document.querySelectorAll('button')].find(b=>b.textContent==='Save Now').click();await wait();check(calls.some(x=>x.body.p_action==='save'&&x.body.p_data.answers['1']==='Champion'),'answer autosave RPC uses signed-in account');w.dispatchEvent(new w.Event('resize'));check(input.value==='Champion','viewport change retains draft');
w.document.querySelector('[data-submit]').click();await wait();check(input.disabled&&w.document.getElementById('dream-q-2').disabled===false,'mastered answers locked, only misses editable');check(w.document.querySelector('.dream-feedback').textContent.includes('Mastered'),'mastery feedback');check(w.document.body.textContent.includes('Not quite. Review'),'incorrect response has remediation');[...w.document.querySelectorAll('button')].find(b=>b.textContent==='Review This Section').click();check(seek===bank[1].review_start,'review button seeks approved timestamp');check(w.document.querySelector('a[href="dream-track-2.html"]'),'next lesson renders when server unlocks');
const retryInput=w.document.getElementById('dream-q-2');retryInput.value='Retained retry draft';retryInput.dispatchEvent(new w.Event('input',{bubbles:true}));failSave=true;[...w.document.querySelectorAll('button')].find(b=>b.textContent==='Save Now').click();await wait();
check(retryInput.value==='Retained retry draft'&&w.document.body.textContent.includes('Synthetic temporary save failure'),'failed save preserves draft and reports failure');
failSave=false;[...w.document.querySelectorAll('button')].find(b=>b.textContent==='Save Now').click();await wait();check(state.questions[1].answer==='Retained retry draft'&&w.document.body.textContent.includes('Saved to your account.'),'explicit unchanged retry saves the retained draft');
holdSave=true;[...w.document.querySelectorAll('button')].find(b=>b.textContent==='Save Now').click();await wait();check(typeof resolveSave==='function','late-save response is pending during account departure');
user=null;callback('SIGNED_OUT',null);await wait();check(!w.document.getElementById('dream-q-1')&&!w.document.body.textContent.includes('Saved note'),'sign-out clears answers and notes');resolveSave();await wait();check(!w.document.getElementById('dream-q-2')&&!w.document.body.textContent.includes('Retained retry draft'),'late save response cannot restore departed-account data');check(calls.every(c=>c.authorization==='Bearer A'),'requests pin verified session token');w.close();
// Keep the newer production callback/sanitizer contract; do not restore September's older login.
const login=read('discipleship-login.html'),fn=login.slice(login.indexOf('  function sanitizeNext(value)'),login.indexOf('  const params ='));
const ctx={URL,location:{origin:'https://preview.example'}};vm.createContext(ctx);vm.runInContext(fn,ctx);
for(const n of [1,2,3,4,5,6,7])assert.equal(ctx.sanitizeNext('/dream-track-'+n+'.html'),'/dream-track-'+n+'.html');
check(true,'all seven course return paths accepted by unchanged production sanitizer');
for(const s of ['https://evil.example/dream-track.html','//evil.example/dream-track.html','/%2f%2fevil.example','/%5cevil.example'])assert.equal(ctx.sanitizeNext(s),'/my-discipleship.html');
check(true,'production callback sanitizer still rejects external and encoded redirect escapes');
check(login.includes('[6,8].includes(token.length)'),'6/8-digit OTP retained');
check(read('my-discipleship.html').includes('dream-dashboard')&&read('my-discipleship.html').includes('Getting A Grip'),'dashboard includes both courses');check(read('assets/css/dream-track.css').includes('minmax(0,1fr)')&&read('assets/css/grip-course.css').includes('position:sticky'),'responsive and sticky rules');check(read('assets/js/staff-dream-track.js').includes('Mark final meeting completed')&&read('assets/js/staff-dream-track.js').includes('Send Dream Track invite'),'staff invitation and final meeting controls');

// The member dashboard and Course Overview must agree on the 13 lesson links and titles.
{
 const dashboard = new JSDOM(read('my-discipleship.html'), {runScripts: 'outside-only'}).window;
 const overview = new JSDOM(read('getting-a-grip.html')).window;
 dashboard.ChampionLifeAuth = {
  getSession: async () => ({user: {id: 'member'}}),
  getDashboard: async () => ({
   user: {email: 'member@example.invalid'}, profile: {first_name: 'Jo', last_name: 'de Silva'},
   progress: [{lesson_number: 1, status: 'completed'}, {lesson_number: 2, status: 'in_progress'}],
  }),
 };
 const doc = dashboard.document;
 await dashboard.eval(doc.querySelector('script:not([src])').textContent);
 const rows = [...doc.querySelectorAll('.dash-lesson')];
 const catalog = [...overview.document.querySelectorAll('.grip-course-list .course-row')];
 check(rows.length === 13 && catalog.length === 13 && rows.every((row, i) =>
  row.getAttribute('href') === catalog[i].getAttribute('href') &&
  catalog[i].querySelector('strong').textContent === 'Lesson ' + (i + 1) + ': ' + row.querySelector('strong').textContent),
  'all 13 dashboard titles and links match Course Overview');
 check(overview.document.querySelector('h1').textContent === 'Getting A Grip On The Basics' &&
  rows[6].querySelector('strong').textContent === "How To Experience God's Love And Forgiveness" &&
  doc.querySelector('#dashProgressText').textContent === '1 Of 13 Complete',
  'title case includes short words and preserves apostrophes');
 check(doc.querySelector('#dashName').textContent === 'Jo de Silva' &&
  doc.querySelector('.dash-hero .lead').textContent.startsWith('See where you left off,'),
  'member names and sentences keep their original case');
 dashboard.eval(read('assets/js/dream-track-common.js'));
 const root = doc.getElementById('dream-dashboard');
 const course = snapshot();
 course.lessons[0].status = 'completed';
 course.lessons[1].unlocked = true;
 dashboard.DreamTrack.courses(root, course);
 check(root.querySelector('.dream-state').textContent === 'In Progress' &&
  [...root.querySelectorAll('.dream-card a')].map(link => link.textContent).join('|') === 'Review Lesson|Continue Lesson' &&
  root.querySelectorAll('.dream-card').length === 7,
  'Dream Track only offers actions for unlocked lessons');
 dashboard.close();
 overview.close();
}

for (const [page, script] of [
 ['dream-track.html', 'dream-track.js'],
 ['my-discipleship.html', 'dream-track-dashboard.js'],
]) {
 const dashboard = new JSDOM(read(page), {url: 'https://preview.example/' + page, runScripts: 'outside-only'});
 const view = dashboard.window;
 let signedIn = {id: 'recognition-recipient'};
 let onAuthChange;
 let pauseRecognition = false;
 let finishRecognition;
 view.ChampionLifeAuth = {
  getUser: async () => signedIn,
  getSession: async () => signedIn ? {user: signedIn, access_token: signedIn.id} : null,
  client: {auth: {onAuthStateChange: callback => { onAuthChange = callback; }}},
 };
 view.CHAMPION_LIFE_SUPABASE = {url: 'https://database.example', publishableKey: 'public-test-key'};
 view.fetch = async (url, request) => {
  if (!url.endsWith('/own_dream_track_badge')) {
   return {ok: true, json: async () => ({enrolled: false, status: 'Access code or invitation required', lessons: []})};
  }
  if (request.headers.Authorization === 'Bearer recognition-recipient') {
   if (pauseRecognition) {
    await new Promise(resolve => { finishRecognition = resolve; });
   }
   return {ok: true, json: async () => true};
  }
  return {ok: false, status: 404, json: async () => ({message: 'Function not found'})};
 };
 for (const source of ['dream-track-common.js', script]) view.eval(read('assets/js/' + source));
 await wait();
 check(view.document.querySelector('[data-dream-track-badge]')?.textContent.includes('Awarded By Ministry Leadership'),
  page + ' shows the leadership badge separately from enrollment');
 check(view.document.body.textContent.includes('Access Code Or Invitation Required'),
  page + ' preserves existing course status');
 signedIn = {id: 'other-user'};
 onAuthChange('SIGNED_IN', {user: signedIn});
 await wait();
 check(!view.document.querySelector('[data-dream-track-badge]'), page + ' clears recognition on account change');
 check(view.document.body.textContent.includes('Access Code Or Invitation Required'),
  page + ' remains usable before the recognition RPC is available');
 pauseRecognition = true;
 signedIn = {id: 'recognition-recipient'};
 onAuthChange('SIGNED_IN', {user: signedIn});
 await wait();
 check(typeof finishRecognition === 'function', page + ' holds the old account badge response');
 signedIn = null;
 onAuthChange('SIGNED_OUT', null);
 finishRecognition();
 await wait();
 check(!view.document.querySelector('[data-dream-track-badge]'), page + ' ignores an old badge response after sign-out');
 view.close();
}
console.log(`${checks} Dream Track DOM/auth checks passed`);
