// Run from the repository root. Browser traffic stays local unless PREVIEW_ORIGIN
// specifies a Champion Life Netlify PR. Only static files can reach that preview.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {readFile, writeFile, mkdir} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {join, resolve, extname} from 'node:path';
const {chromium}=createRequire(resolve('tools/backend-tests/package.json'))('playwright');
const {SOURCE_REV:rev,PREVIEW_ORIGIN:preview,EVIDENCE_DIR:dir,SUPABASE_SDK_PATH:sdkPath,CHROMIUM_PATH:executablePath}=process.env;
assert.ok(dir&&sdkPath,'Set EVIDENCE_DIR and SUPABASE_SDK_PATH');
assert.ok(!rev||!preview,'Choose a revision or a preview, not both');
if(rev)assert.match(rev,/^[a-f0-9]{7,40}$/);
if(preview)assert.match(preview,/^https:\/\/(?:deploy-preview-\d+|[a-f0-9]{24})--championlifechurch\.netlify\.app$/);
const origin=preview||'https://course-review.invalid',api='https://synthetic-auth.supabase.co';
const sha=b=>createHash('sha256').update(b).digest('hex');
const sdk=await readFile(sdkPath);
assert.equal(sha(sdk),'7e292638db9d08dad58ec85c3f00f7162bf6457f5c31ff3cbbedabf80721bc8d');
await mkdir(dir,{recursive:true});
const source=path=>rev ? execFileSync('git',['show',rev+':'+path],{maxBuffer:32*1024*1024}):readFile(path);
const titles=['Dream Track Intro','God’s Dream','New Birth','Holy Spirit','Healing','Abundant Life','Church Government'];
const user={id:'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',email:'jordan@example.invalid',role:'authenticated',aud:'authenticated',email_confirmed_at:'2026-12-01T00:00:00Z'};
const exp=Math.floor(Date.now()/1000)+3600;
const part=value=>Buffer.from(JSON.stringify(value)).toString('base64url');
const session={user,expires_at:exp,token_type:'bearer',refresh_token:'fixture',access_token:part({alg:'HS256',typ:'JWT'})+'.'+part({sub:user.id,exp})+'.fixture'};
const profile={email:user.email,first_name:'Jordan',last_name:'Example'};
const course={id:'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',title:'Getting a Grip on the Basics',slug:'getting-a-grip-on-the-basics',total_lessons:13};
const progress=[1,2,3].map(n=>({lesson_number:n,status:n===3?'in_progress':'completed'}));
const dream={enrolled:true,status:'In progress',lessons:titles.map((title,i)=>({
  title,number:i+1,unlocked:i<3,status:i<2?'completed':i===2?'in_progress':'locked',mastered:[18,17][i]||0,
  watched_percent:[100,99,31][i]||0,resume_seconds:0,duration:2000,video_id:'G2g3MhR7z2w'
}))};
const questions=JSON.parse(await source('tools/backend-tests/fixtures/dream-track-bank.json')).filter(q=>q.lesson===3)
 .map(({number,prompt,scripture,review_start,review_end})=>({number,prompt,scripture,review_start,review_end,answer:'',mastered:false,attempted:false}));
const viewport={width:1440,height:1024};
const report={source:preview||rev||'local working tree',syntheticMember:user.email,viewport,assets:{},calls:[],captures:[],omitted:[],errors:[]};
const browser=await chromium.launch({executablePath});
report.browser=browser.version();
const context=await browser.newContext({viewport,locale:'en-US',timezoneId:'America/Chicago',serviceWorkers:'block',deviceScaleFactor:1});
await context.addInitScript(({origin,session})=>{
  if(window===window.top&&location.origin===origin&&!sessionStorage.getItem('fixture')){
    localStorage.setItem('sb-synthetic-auth-auth-token',JSON.stringify(session));
    sessionStorage.setItem('fixture','yes');
  }
},{origin,session});
const mime={'.js':'text/javascript','.css':'text/css','.png':'image/png','.jpg':'image/jpeg','.svg':'image/svg+xml','.webp':'image/webp','.html':'text/html','.woff2':'font/woff2'};
// Netlify may remove .html or append a slash to page links. Compare the
// actual member content while ignoring only those href changes.
const {parseFragment,serialize}=await import('parse5');
function main(body){
  const content=body.toString().match(/<main\b[^>]*>[\s\S]*?<\/main>/)?.[0];
  assert.ok(content,'Member content missing');
  const fragment=parseFragment(content);
  // Netlify can move the href after class. Retain every attribute value.
  function normalize(node){
    node.attrs?.sort((a,b)=>a.name.localeCompare(b.name));
    node.childNodes?.forEach(normalize);
  }
  normalize(fragment);
  return serialize(fragment).replace(/href="\/?([a-zA-Z0-9_-]+)(?:\.html)?\/?"/g,'href="$1"');
}
await context.route('**/*',async route=>{
  const req=route.request(), url=new URL(req.url()),path=url.pathname,method=req.method();
  try{
    if(url.origin===api){
      assert.equal(req.headers().authorization,'Bearer '+session.access_token);
      const action=req.postDataJSON()?.p_action;
      report.calls.push([method,path,action].filter(Boolean).join(' '));
      if(method==='GET'){
        if(path==='/auth/v1/user')return route.fulfill({json:user});
        if(path==='/rest/v1/courses')return route.fulfill({json:course});
        assert.equal(url.searchParams.get('user_id'),'eq.'+user.id);
        if(path==='/rest/v1/lesson_progress')return route.fulfill({json:progress});
        if(path==='/rest/v1/outreach_registrations')return route.fulfill({json:[]});
        if(path==='/rest/v1/profiles')return route.fulfill({json:req.headers().accept.includes('object')?profile:[profile]});
      }
      if(method==='POST'&&path.startsWith('/rest/v1/rpc/')){
        if(['/rest/v1/rpc/claim_st_lucia_registration','/rest/v1/rpc/claim_minden_registration','/rest/v1/rpc/own_dream_track_badge'].includes(path))return route.fulfill({json:false});
        if(path==='/rest/v1/rpc/dream_track'){
          if(['claim_pending','dashboard'].includes(action))return route.fulfill({json:dream});
          if(action==='lesson'&&req.postDataJSON().p_data.lesson===3)return route.fulfill({json:{...dream,questions,notes:''}});
        }
      }
      throw Error('Unexpected API request');
    }
    assert.equal(method,'GET');
    if(url.href==='https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2')return route.fulfill({contentType:'text/javascript',body:sdk});
    if(url.origin==='https://www.youtube.com'||(url.origin===origin&&path==='/.netlify/scripts/cdp')){
      report.omitted.push(url.origin+path);
      return route.fulfill({contentType:req.resourceType()==='script'?'text/javascript':'text/html',body:''});
    }
    assert.equal(url.origin,origin);
    if(path==='/assets/js/supabase-config.js')return route.fulfill({contentType:'text/javascript',body:'window.CHAMPION_LIFE_SUPABASE='+JSON.stringify({url:api,publishableKey:'fixture'})});
    assert.match(path,/^\/(?:assets\/[\w.\/-]+|(?:my-discipleship|getting-a-grip|dream-track(?:-3)?)(?:\.html)?\/?|favicon\.ico)$/);
    const file=path.slice(1).replace(/\/$/,'').replace(/^(my-discipleship|getting-a-grip|dream-track(?:-3)?)$/,'$1.html');
    const expected=await source(file);
    if(preview){
      const response=await route.fetch({maxRedirects:0,timeout:25000,maxRetries:1});
      if(response.headers().location){
        assert.equal(new URL(response.headers().location,url).origin,origin);
        return route.fulfill({response});
      }
      assert.equal(response.status(),200);
      const payload=await response.body();
      const match=sha(payload)===sha(expected);
      report.assets[path]={sha256:sha(payload),matchesCheckout:match};
      if(/\.(css|js)$/.test(file))assert.ok(match,'Asset differs from checkout');
      if(file.endsWith('.html')){
        const served=main(payload), local=main(expected);
        report.assets[path].mainMatches=served===local;
        if(served!==local){
          let i=0;
          while(i<served.length && served[i]===local[i])i++;
          console.error('Main mismatch',path,i,JSON.stringify([served.slice(i-18,i+85),local.slice(i-18,i+85)]));
          report.errors.push('Page main differs from checkout '+path);
        }
      }
      return route.fulfill({response});
    }
    report.assets[path]={sha256:sha(expected)};
    return route.fulfill({contentType:mime[extname(file)]||'application/octet-stream',body:expected});
  }catch(error){
    report.errors.push(method+' '+url.origin+path+' '+error.message);
    console.error(report.errors.at(-1));
    return route.abort();
  }
});
const page=await context.newPage();
page.setDefaultTimeout(12000);
page.on('pageerror',error=>{console.error(error.message);report.errors.push(error.message)});
async function load(route,selector,count){
  const response=await page.goto(origin+'/'+route+(preview?'':'.html'),{waitUntil:'load',timeout:45000});
  assert.equal(response.status(),200);
  await page.waitForFunction(({selector,count})=>document.querySelectorAll(selector).length===count,{selector,count});
  await page.evaluate(()=>document.fonts.ready);
  if(route!=='getting-a-grip')assert.equal(await page.evaluate(async()=> (await window.ChampionLifeAuth.getSession()).user.email),user.email);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),viewport.width);
  await page.waitForFunction(()=>document.querySelector('.brand img')?.naturalWidth>0);
}
async function snap(name,anchor,mode='section'){
  const box=anchor&&await page.locator(anchor).first().boundingBox();
  const height=await page.evaluate(()=>document.documentElement.scrollHeight);
  const start=box?Math.floor(box.y):0,end=box?Math.ceil(box.y+box.height):height;
  const y=mode==='section'?Math.max(0,start-16):0;
  const clip={x:0,y,width:viewport.width,height:Math.min(height,mode==='viewport'?viewport.height:end+16)-y};
  const file=name+'.png';
  const bytes=await page.screenshot({path:join(dir,file),fullPage:true,clip,animations:'disabled'});
  assert.equal(bytes.readUInt32BE(16),viewport.width);
  report.captures.push({file,url:page.url(),clip,sha256:sha(bytes)});
  console.log(file,clip.width,clip.height);
}
async function metrics(selector){
  report[selector]=await page.locator(selector).evaluateAll(els=>els.map(el=>{
    const {width,height,x,y}=el.getBoundingClientRect();
    const css=getComputedStyle(el);
    return {text:el.textContent.trim().slice(0,65),x,y,width,height,background:css.backgroundColor,color:css.color};
  }));
}
try{
  await load('my-discipleship','#dashLessons .dash-lesson',13);
  await page.locator('#dream-dashboard .dream-card').nth(6).waitFor();
  assert.equal(await page.locator('#dashName').innerText(),'Jordan Example');
  assert.match(await page.locator('#dashProgressText').innerText(),/2 of 13 complete/i);
  await snap('discipleship','.dash-course[aria-labelledby="dream-title"]','top');
  await snap('course-list','.dash-course:has(#dashLessons)');
  await snap('discipleship-full');
  await metrics('.dash-status, .dash-side .btn, #dream-dashboard .dream-card, #dream-dashboard .btn');
  const top=await page.locator('.dash-course:has(#dashLessons)').evaluate(el=>el.getBoundingClientRect().top);
  await page.evaluate(top=>window.scrollTo({top:top-110,behavior:'instant'}),top);
  const view=await page.screenshot({path:join(dir,'course-first.png'),animations:'disabled'});
  report.captures.push({file:'course-first.png',url:page.url(),viewport,sha256:sha(view)});
  await load('getting-a-grip','.grip-course-list .grip-row',13);
  await snap('overview','.section.light');
  await snap('overview-top','.page-hero','top');
  await metrics('.grip-row > span:last-child, .page-hero .btn');
  await load('dream-track','#dream-app .dream-card',7);
  await snap('dream-track');
  await metrics('#dream-app .dream-card, #dream-app .btn');
  await load('dream-track-3','.grip-question',20);
  await snap('dream-track-lesson',null,'viewport');
  await snap('dream-track-lesson-full');
  await metrics('.grip-video-tools .btn, .grip-submit-zone .btn');
  assert.deepEqual(report.errors,[]);
}finally{
  await browser.close();
  await writeFile(join(dir,'report.json'),JSON.stringify(report,null,2)+'\n');
}
