// Verification only. Real preview documents, fictional identities and intercepted form responses.
import assert from 'node:assert/strict';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { chromium } from 'playwright';
import { staffWalk, staffReply } from './pickup-staff.mjs';
import { familyWalk } from './pickup-family.mjs';
const origin = process.env.LOCAL_CHECK === '1' ? 'http://127.0.0.1:3176' : 'https://deploy-preview-263--championlifechurch.netlify.app';
const api = 'https://synthetic-auth.supabase.co';
const dir = process.env.EVIDENCE_DIR;
await mkdir(dir,{recursive:true});
const sdk = await readFile(process.env.SUPABASE_SDK_PATH);
const sha = b => createHash('sha256').update(b).digest('hex');
assert.equal(sha(sdk),'7e292638db9d08dad58ec85c3f00f7162bf6457f5c31ff3cbbedabf80721bc8d');
const config = '/assets/js/supabase-config.js';
const home = '/account/champion-life/home';
const org = { id:'0922ef4d-aaad-45cf-821f-d109264e05e9',slug:'champion-life',name:'Champion Life' };
const viewer = {id:'viewer',first_name:'Jordan',last_name:'Example',email:'jordan@example.invalid',is_viewer:true,relationship:'adult',serving:[],events:[]};
const child = {id:'child',first_name:'Riley',last_name:'Example',is_viewer:false,relationship:'child',serving:[],events:[]};
const member = {
  tenant_account_home_access: {dashboard_ids:['church','my-account','family-hub'],organization_id:org.id,finance:{personal:true},features:{},groups:[],serving_teams:[]},
  family_hub:[{id:'family',name:'Example family',organization_id:org.id,family_hub_eligible:true,is_family_manager:true,giving_totals:[],members:[viewer,child],upcoming_serving:[]}],
  classroom_checkin_family:{households:[]},partner_platform_context:[],serve_member_context:[],serve_teams_context:[],
  team_serving_workspace:{teams:[]},outreach_volunteer_workspace:[],staff_workspace_context:{organizations:[org],grants:[]},
  guest_team_context:[],outreach_registration_workspace:[],classroom_checkin_context:[],classroom_teacher_resources:[]
};
function identity(staff) {
  const user={id:staff?'22222222-2222-4222-8222-222222222222':'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    email:staff?'staff@example.invalid':viewer.email,role:'authenticated',aud:'authenticated',email_confirmed_at:'2026-12-01T00:00:00Z'};
  const exp=Date.parse('2026-12-27T18:00:00Z')/1000;
  const part=v=>Buffer.from(JSON.stringify(v)).toString('base64url');
  return {user,expires_at:exp,token_type:'bearer',refresh_token:'fixture',
    access_token:part({alg:'HS256',typ:'JWT'})+'.'+part({sub:user.id,exp})+'.fixture'};
}
const captures=[], results=[], files={}, stats={origin, date:'2026-12-26',timezone:'America/Chicago',previewHead:'2ab2e4acc537cf4fccf97fd477fa03a9469322fe',files,results,captures};
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
stats.browser=browser.version();
const probe = await browser.newContext();
if (!process.env.LOCAL_CHECK) {
  const match=body=>body.match(/<script>\s*([\s\S]*?renderSchedule\(\)[\s\S]*?)<\/script>/)?.[1]?.trim();
  const code=match(await readFile('food.html','utf-8'));
  assert.ok(code);
  for(let tries=0;tries<36;tries++){
    const check=await probe.request.get(origin+'/food',{maxRedirects:0,timeout:12000});
    if(check.status()===200 && match(await check.text())===code)break;
    if(tries===35)throw Error('New preview script unavailable');
    await new Promise(res=>setTimeout(res,5000));
  }
}
const response=await probe.request.get(origin+config,{maxRedirects:0});
assert.equal(response.status(),200);
assert.match(await response.text(),/window\.CHAMPION_LIFE_SUPABASE = null;/);
stats.previewConfig='No active Supabase backend';
await probe.close();
const key = 'sb-synthetic-auth-auth-token';
async function run(width,staff) {
  const session=identity(staff);
  const profile=staff?'staff':'family';
  const viewport={width,height:width===390?844:960};
  const context=await browser.newContext({viewport,isMobile:width===390,hasTouch:width===390,locale:'en-US',timezoneId:stats.timezone});
  const report={profile,viewport,reads:[],errors:[],blocked:[],forms:{posts:[],status:200}};
  results.push(report);
  const forms=report.forms;
  await context.addInitScript(({origin,session,key})=>{
    if (window!==window.top || location.origin!==origin) return;
    if (navigator.serviceWorker) navigator.serviceWorker.register=async()=>{throw Error('No workers allowed')};
    if (!sessionStorage.getItem('fixture-started')) {
      localStorage.setItem(key,JSON.stringify(session));
      sessionStorage.setItem('fixture-started','yes');
    }
  },{origin,session,key});
  await context.route('**/*',async route=>{
    const req=route.request(),url=new URL(req.url()),method=req.method(),path=url.pathname;
    try {
      if(url.origin===api && req.headers().authorization==='Bearer '+session.access_token){
        if(method==='GET' && path==='/auth/v1/user')return route.fulfill({json:session.user});
        if(!staff && method==='GET' && path==='/rest/v1/outreach_registrations' && url.searchParams.get('user_id')==='eq.'+session.user.id)return route.fulfill({json:[]});
        if(method==='POST' && (path.startsWith('/rest/v1/rpc/')||path==='/functions/v1/outreach-campaign-email')){
          const name=path.split('/').at(-1),body=req.postDataJSON()||{};
          const action=body.p_action||body.action||'';
          if(name==='outreach-campaign-email' && !['campaigns','audience','history'].includes(action))throw Error('Blocked email action');
          report.reads.push((name+' '+action).trim());
          const json=staff?staffReply(name,body):member[name];
          if(json===undefined)throw Error('Unrecognized read '+name);
          return route.fulfill({json});
        }
      }
      if(url.origin===origin&&method==='POST'&&path==='/'&&!staff){
        const fields=[...new URLSearchParams(req.postData()).entries()];
        forms.posts.push({status:forms.status,fields,type:req.headers()['content-type']});
        if(forms.status===503) await new Promise(resolve=>setTimeout(resolve,1700));
        return route.fulfill({status:forms.status,contentType:'text/plain',body:'Intercepted fixture response'});
      }
      if(method==='GET' && url.href==='https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2') return route.fulfill({contentType:'text/javascript',body:sdk});
      if(url.origin!==origin || method!=='GET'){
        report.blocked.push(method+' '+url.origin+path);
        return route.abort();
      }
      // Netlify injects the review toolbar into preview documents. Isolate it from the app.
      if(path==='/.netlify/scripts/cdp'){
        report.blocked.push('Omitted review toolbar GET '+path);
        return route.fulfill({status:200,contentType:'text/javascript',body:''});
      }
      if(path===config)return route.fulfill({contentType:'text/javascript',body:'window.CHAMPION_LIFE_SUPABASE='+JSON.stringify({url:api,publishableKey:'fictional'})});
      if(!/^\/(?:assets\/|brand-assets\/|food(?:\/|$|\.html)|staff-[a-z-]+(?:\.html)?\/?$|account\/champion-life\/home\/?$|favicon\.ico$)/.test(path))throw Error('Blocked path '+path);
      const response=await route.fetch({maxRedirects:0,timeout:18000,maxRetries:1});
      const location=response.headers().location;
      if(location && new URL(location,url).origin!==origin)throw Error('Off-preview redirect');
      const body=await response.body();
      const entry=files[path]={status:response.status(),type:response.headers()['content-type'],location,sha256:sha(body)};
      if(path==='/staff-outreach-registration.html'){
        entry.deliveredNav=body.toString().match(/<nav[^>]*aria-label="Registration"[^>]*>[\s\S]*?<\/nav>/)?.[0];
        entry.sourceNav=(await readFile('staff-outreach-registration.html','utf-8')).match(/<nav[^>]*aria-label="Registration"[^>]*>[\s\S]*?<\/nav>/)?.[0];
        entry.expectedSelector=(await readFile('assets/js/outreach-prechecklist-navigation.js','utf-8')).split('\n').find(line=>line.includes('const registration =')).trim();
      }
      if(path==='/food'||path==='/food/'||path==='/food.html'){
        const code=t=>[...t.matchAll(/<script>\s*([\s\S]*?renderSchedule\(\)[\s\S]*?)<\/script>/g)].at(-1)?.[1]?.trim();
        const inline=code(body.toString()),ref=code(await readFile('food.html','utf-8'));
        entry.scriptMatches=!!inline&&inline===ref;
      }else if(path.startsWith('/assets/') && /\.(css|js)$/.test(path)){
        entry.matchesSource=body.equals(await readFile('.'+path));
      }
      return route.fulfill({response,body});
    }catch(e){report.errors.push(e.message);console.log('Blocked',method,path,e.message.slice(0,180));return route.abort();}
  });
  const page=await context.newPage();
  page.setDefaultTimeout(9000);
  page.on('pageerror',e=>report.errors.push(e.message));
  await page.clock.setFixedTime(new Date('2026-12-26T13:30:00-06:00'));
  async function snap(name,fullPage=false){
    const filename=name+'-'+width+'.png';
    await page.evaluate(async()=>{
      await document.fonts.ready;
      await Promise.allSettled(Array.from(document.images,img=>img.decode()));
    });
    await page.waitForTimeout(160);
    const state=await page.evaluate(key=>({
      route:location.pathname+location.search+location.hash,at:new Date().toISOString(),
      identity:JSON.parse(localStorage.getItem(key)||'null')?.user?.email,
      viewport:[innerWidth,innerHeight],scroll:[scrollX,scrollY],pageWidth:document.documentElement.scrollWidth,
      title:document.title
    }),key);
    const bytes=await page.screenshot({path:join(dir,filename),animations:'disabled',fullPage:fullPage===true});
    captures.push({...state,profile,filename,sha256:sha(bytes)});
    console.log(filename,state.route,state.identity);
  }
  async function step(label,work){
    try {await work()} catch(e){
      report.errors.push(label+': '+e.message);
      console.log(label, String(e).slice(0,700));
      await snap('diagnostic-'+label).catch(()=>{});
    }
  }
  if(staff){
    await step('staff',()=>staffWalk({page,origin,snap,report}));
    await step('staff-public',async()=>{
      // The page schedules its own refresh on the hour. Leave a tab open through both boundaries.
      await page.clock.install({time:new Date('2026-12-26T12:57:00-06:00')});
      await page.clock.pauseAt(new Date('2026-12-26T12:59:59-06:00'));
      await page.goto(origin+'/food');
      report.openTab=[];
      for(const milliseconds of [0,1000,7199000,1000]){
        if(milliseconds)await page.clock.fastForward(milliseconds);
        report.openTab.push(await page.evaluate(()=>({
          time:new Date().toISOString(),banner:document.querySelector('#foodStatus')?.innerText,
          title:document.querySelector('#foodInfoTitle')?.innerText,hours:document.querySelector('#foodTimeDetail')?.innerText,
          today:!!document.querySelector('.food-calendar-badge')
        })));
      }
      await page.clock.resume();
      await page.clock.setFixedTime(new Date('2026-12-26T13:30:00-06:00'));
      await page.reload();
      await page.locator('#foodStatus:not(.off)').waitFor();
      report.publicSchedule=await page.locator('.food-info-card').innerText();
      await page.locator('.food-info-card').evaluate(el=>window.scrollTo({top:el.getBoundingClientRect().top+scrollY-95,behavior:'instant'}));
      await snap('staff-public');
    });
  }else{
    await step('member',async()=>{
      await page.goto(origin+home);
      await page.getByRole('button',{name:'Menu',exact:true}).click();
      await page.locator('#member-links').waitFor();
      report.menu=await page.locator('#member-links a').allInnerTexts();
      await snap('family-menu');
      await page.locator('#member-links').getByRole('link',{name:'Family Hub',exact:true}).click();
      await page.locator('#account-home-title').getByText('Family Hub',{exact:true}).waitFor();
      report.familyLinks=await page.locator('#account-dashboard a').allInnerTexts();
      await snap('family-home');
    });
    await step('family',()=>familyWalk({page,origin,snap,report,forms}));
  }
  await context.close();
  console.log(profile,width,JSON.stringify(report).slice(0,700));
  await writeFile(join(dir,'walk.json'),JSON.stringify(stats,null,2));
}
try {
  for(const width of [390,1440])for(const staff of [true,false]) await run(width,staff);
} finally {
  await browser.close();
  await writeFile(join(dir,'walk.json'),JSON.stringify(stats,null,2));
}
console.log('Captures',captures.length,'Preview /food',files['/food']);
assert.equal(files['/food']?.scriptMatches,true);
for(const file of ['/assets/js/outreach-prechecklist-navigation.js','/assets/js/staff-portal.js'])assert.equal(files[file]?.matchesSource,true);
assert.ok(captures.every(c=>c.pageWidth===c.viewport[0]));
assert.ok(captures.every(c=>c.identity===identity(c.profile==='staff').user.email));
assert.deepEqual(results.flatMap(r=>r.errors),[]);
for(const r of results){
  if(r.profile==='staff'){
    assert.ok(r.staff.checklist.ready && r.staff.checklist.matchesReplay);
    assert.equal(r.staff.email.navigation,'clicked');
    assert.equal(r.staff.checklist.navigation,'clicked');
    assert.deepEqual(r.staff.registration.renderedLinks.filter(l=>!l.hidden).map(l=>l.label),['Pre-Checklist Submissions','Campaign Email']);
    assert.ok(r.staff.home.ready && r.staff.registration.ready && r.staff.email.ready);
    assert.ok(r.staff.registration.matchesReplay && r.staff.email.matchesReplay);
    assert.deepEqual(r.openTab.map(t=>t.today),[false,true,true,false]);
  } else {
    assert.ok(r.menu.includes('Family Hub'));
    assert.equal(r.family.main.status,200);
    assert.equal(r.family.main.brokenImages.length,0);
    const v=r.family.submissions;
    assert.ok(r.family.cta.heading.top-r.family.cta.header.bottom>0);
    assert.ok(r.family.cta.card.top>=r.family.cta.header.bottom);
    assert.match(v.none.status,/Please choose/);
    assert.equal(r.family.afterChoice.status,'');
    assert.equal(r.family.afterChoice.statusVisible,false);
    assert.equal(r.family.working.disabled,true);
    for (const key of ['badPhone','shortPhone','mixedPhone']) {
      assert.equal(v[key].posts.length,0);
      assert.equal(v[key].success,null);
      assert.equal(v[key].invalid[0]?.[0],'phone');
      assert.match(v[key].phoneError,/10 to 15 digits/);
    }
    assert.equal(r.family.corrected.phoneError,'');
    assert.equal(r.family.corrected.invalid.length,0);
    assert.ok(v.corrected.success);
    assert.equal(v.corrected.posts.length,1);
    assert.match(v.unavailable.status,/try again/);

    for(const key of ['none','textWithoutEmail','emailWithoutPhone'])assert.equal(v[key].posts.length,0);
    for(const key of ['text','email','unavailable','retry']){
      const [post]=v[key].posts;
      assert.equal(post.fields.find(([n])=>n==='form-name')?.[1],'food-outreach-alerts');
      assert.deepEqual(post.fields.filter(([n])=>n==='notify-by').map(([,v])=>v),v[key].selected);
      assert.equal(!!v[key].success,key!=='unavailable');
    }
  }
}
console.log('PASS staff tools, mobile validation, choice warning, alert anchor and pickup walk at both widths.');
