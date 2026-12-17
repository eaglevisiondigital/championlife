// Offline contract and geometry checks. No real sign-in, media, chat or API calls.
import assert from 'node:assert/strict';
import {mkdirSync,readFileSync,existsSync} from 'node:fs';
import {resolve,sep} from 'node:path';
import {pathToFileURL} from 'node:url';
const root=resolve(process.env.WATCH_ROOT||'.');
const {chromium,webkit}=await import(pathToFileURL(resolve(process.env.WATCH_PLAYWRIGHT||'tools/backend-tests/node_modules/playwright/index.mjs')));
const engine=process.env.WATCH_ENGINE==='webkit'?webkit:chromium;
const browser=await engine.launch(engine===chromium?{executablePath:process.env.WATCH_CHROMIUM}:{});
const site='https://watch.example.invalid',video='Abc123XYZ_0';
const evidence=process.env.WATCH_EVIDENCE;
if(evidence)mkdirSync(evidence,{recursive:true});
const csp=/Content-Security-Policy\s*=\s*"([^"]*)"/.exec(readFileSync('netlify.toml','utf8'))[1];

async function check(width,height,{touch=width<=980,client=false}={}){
 const context=await browser.newContext({hasTouch:touch,viewport:{width,height}});
 const page=await context.newPage(),errors=[];
 page.setDefaultTimeout(5000);
 const shot=async name=>evidence&&page.screenshot({path:resolve(evidence,width+'-'+name+'.png')});
 let players=0,chats=0,facebook=0,google=0;
 const result={live:true,videoId:video};
 await context.route('**/*',route=>{
  const url=new URL(route.request().url());
  const fixture=message=>route.fulfill({contentType:'text/html; charset=utf-8',body:'<body style="background:#191919;color:#fff;font:16px system-ui;display:grid;place-items:center;text-align:center">'+message+'</body>'});
  if(route.request().method()!=='GET'){errors.push('Unexpected write');return route.abort();}
  if(url.origin===site){
   if(url.pathname==='/.netlify/functions/youtube-live')return route.fulfill({json:result});
   const path=resolve(root,'.'+url.pathname);
   if(url.pathname==='/account/champion-life/sign-in')return fixture('Member sign-in route · test only');
   if(!path.startsWith(root+sep)||!existsSync(path))return route.abort();
   if(url.pathname==='/watch.html'){
    let html=readFileSync(path,'utf8');
    if(client)html=html.replace('data-youtube-client-id=""','data-youtube-client-id="12345-demo.apps.googleusercontent.com"');
    return route.fulfill({body:html,contentType:'text/html',headers:{'Content-Security-Policy':csp}});
   }
   return route.fulfill({path});
  }
  if(url.hostname==='www.youtube.com'){
   if(url.pathname==='/iframe_api')return route.fulfill({contentType:'text/javascript',body:'window.YT={Player:function(){}};window.onYouTubeIframeAPIReady();'});
   if(url.pathname==='/embed/'+video){players++;return fixture('Test player · no live video');}
   if(url.pathname==='/live_chat'){chats++;return fixture('Chat frame · test only');}
   if(url.pathname==='/signin'||url.pathname==='/watch')return fixture('Test window');
  }
  if(url.hostname==='www.facebook.com'&&url.pathname==='/plugins/video.php'){facebook++;return fixture('Facebook frame · test only');}
  if(url.href==='https://accounts.google.com/gsi/client'&&client){
   google++;
   return route.fulfill({contentType:'text/javascript',body:'window.google={accounts:{oauth2:{}}};'});
  }
  errors.push(url.href);return route.abort();
 });
 page.on('pageerror',err=>{console.error(err.message);errors.push(err.message);});
 await page.clock.setFixedTime(new Date('2026-12-17T00:58:00Z'));
 await page.goto(site+'/watch.html');
 const el=id=>page.locator('#'+id);
 const press=async id=>{
  if(width<=980&&(width<height||!touch)&&['provider-facebook','member-open','reload-facebook','watch-only','watch-participate'].includes(id))
   await el(id).evaluate(e=>e.scrollIntoView({block:'center'}));
  if(!touch&&width>=981)await el('worship-workspace').evaluate(e=>window.scrollTo(0,e.getBoundingClientRect().top+scrollY-22));
  await el(id).click();
 };
 const box=id=>el(id).boundingBox();
 await page.getByRole('heading',{name:'John 1',exact:true}).waitFor();
 await el('worship-player').waitFor();
 assert.equal(await el('watch-only').getAttribute('aria-pressed'),'true');
 assert(await el('conversation-panel').isHidden());
 assert.equal(chats+google,0);
 assert.equal(await el('booklet-selection').inputValue(),'wednesday-2026-12-16');
 const player=await el('worship-player').elementHandle();
 await el('guest-notes').fill('Temporary example note');
 await el('bible-chapter').fill('2');
 await el('bible-form').evaluate(form=>form.requestSubmit());
 await page.getByRole('heading',{name:'John 2',exact:true}).waitFor();
 await el('worship-workspace').evaluate(e=>window.scrollTo(0,e.getBoundingClientRect().top + scrollY));
 if(touch){
  await press('floating-chat');
  assert(await el('conversation-frame').isHidden());
  assert.equal(chats,0);
  assert.equal(await el('youtube-composer').isVisible(),client);
  if(client)await page.locator('[data-sign-in]:enabled').waitFor();
  assert.equal(google,Number(client));
  assert.equal(await el('chat-draft').isVisible(),!client);
  if(!client&&width===390){
   await page.evaluate(()=>Object.defineProperty(navigator,'clipboard',{value:{writeText:async value=>window.copied=value}}));
   await el('chat-draft-text').fill('Example draft');
   await press('chat-copy');
   assert.equal(await page.evaluate(()=>window.copied),'Example draft');
   assert.match(await el('chat-help').textContent(),/Paste and send/);
  }
  const panel=await box('conversation-panel');
  assert(Math.abs(panel.y-((await box('player-shell')).y+(await box('player-shell')).height))<2);
  assert(panel.height<=193);
  if(height>width){
   await el('worship-workspace').evaluate(e=>window.scrollTo(0,e.getBoundingClientRect().top+scrollY));
   const anchor=await box('worship-player');
   for(const destination of ['personal','bible']){
    await el(destination).evaluate(e=>e.scrollIntoView({block:'start'}));
    const now=await box('conversation-panel');
    assert(Math.abs(anchor.y-(await box('worship-player')).y)<2,'sticky video');
    assert((await box(destination)).y>=now.y+now.height-1,'workspace clear of strip');
    await shot((client?'configured-':'')+destination+'-fixture');
   }
  }
 }else{
  await press('watch-participate');
  await el('conversation-frame').waitFor();
  assert.equal(await el('conversation-frame').getAttribute('src'),'https://www.youtube.com/live_chat?v='+video+'&embed_domain=watch.example.invalid');
  const p=await box('player-shell'),c=await box('conversation-frame');
  assert(p.width>=356&&(width<981||p.x+p.width<c.x),'desktop chat beside video');
  await shot('beside-fixture');
  await Promise.all([page.waitForResponse('**/live_chat?*'),press('reload-chat')]);
  assert(chats>=2);
 }
 assert.equal(await el('youtube-chat-link').getAttribute('href'),'https://www.youtube.com/watch?v='+video);
 if(!client&&width===1440){
  const opening=context.waitForEvent('page');
  await press('youtube-sign-in');
  const popup=await opening;
  await popup.waitForURL('https://www.youtube.com/signin?*');
  assert.equal(new URL(popup.url()).searchParams.get('next'),'https://www.youtube.com/watch?v='+video);
  assert(await popup.evaluate(()=>window.opener===null));
  await popup.close();
  assert.equal(page.url(),site+'/watch.html');
  await page.evaluate(()=>window.open=()=>null);
  const next=context.waitForEvent('page');
  await press('youtube-sign-in');
  const fallback=await next;
  await fallback.waitForURL('https://www.youtube.com/signin?*');
  await fallback.close();
 }
 await press('close-chat');
 assert.equal(await el('chat-draft-text').inputValue(),'');
 assert(await el('conversation-panel').isHidden());
 assert.equal(await el('watch-only').getAttribute('aria-pressed'),'true');
 await press(touch?'floating-chat':'watch-participate');
 await press('watch-only');
 assert(await el('conversation-panel').isHidden());
 assert(await player.evaluate(frame=>frame===document.getElementById('worship-player')));
 assert.equal(players,1,'no playback remount');
 await press('member-open');
 await page.locator('#member-dialog iframe').waitFor();
 assert.equal(await page.locator('#member-dialog iframe').getAttribute('src'),site+'/account/champion-life/sign-in');
 await press('member-close');
 await page.locator('#member-dialog iframe').waitFor({state:'detached'});
 assert.equal(players,1);
 await press('provider-facebook');
 await el('facebook-player').waitFor();
 const plugin=new URL(await el('facebook-player').getAttribute('src'));
 assert.equal(plugin.origin+plugin.pathname,'https://www.facebook.com/plugins/video.php');
 assert.equal(plugin.searchParams.get('href'),'https://www.facebook.com/ChampionLifeFWB/videos/1689594815838186/');
 await press('watch-participate');
 assert.equal(await el('facebook-chat-link').getAttribute('href'),plugin.searchParams.get('href'));
 assert(await el('youtube-sign-in').isHidden()&&await el('youtube-composer').isHidden());
 await press('watch-only');
 const summary=page.locator('#facebook-recovery summary');
 await summary.press('Enter');
 assert(await el('facebook-recovery').evaluate(e=>e.open));
 await Promise.all([page.waitForResponse(r=>r.url().startsWith('https://www.facebook.com/plugins/video.php?')),el('reload-facebook').press('Enter')]);
 await el('facebook-player').waitFor();
 assert.equal(facebook,2);
 assert.equal(await el('guest-notes').inputValue(),'Temporary example note');
 assert(await page.getByRole('heading',{name:'John 2',exact:true}).isVisible());
 assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'no page overflow');
 assert.deepEqual(errors,[]);
 console.log('PASS',width,height,client?'configured composer':touch?'mobile handoff':'desktop inline');
 await context.close();
}
try{
 for(const [width,height] of [[390,844],[430,932],[768,1024],[844,390],[981,900],[1024,768],[1280,800],[1440,900]])await check(width,height);
 await check(390,844,{client:true});
 await check(960,900,{touch:false});
}finally{await browser.close();}
