import {facebookVideo,resourceURL,worshipKind,videoId} from './core.mjs';
import {publicWatchConfig,publicSchedule as scheduled,serviceKind,inFallbackWindow,discoveryReceipt,bookletFor} from './public-bridge.mjs';
import {mountBible} from './bible.mjs';
import {mountSchedule} from './config.mjs';
import {conversationPlan,desktopChatEnvironment,playerWidthLimit,publicChatEnvironment} from './engagement.mjs';
function tenantURL(value, origins) {
  if (typeof value !== 'string' || !value) return null;
  try {
    const url = new URL(value, location.origin);
    if (url.username || url.password) return null;
    if (url.origin === location.origin && value.startsWith('/') && !value.startsWith('//')) return url.href;
    return url.protocol === 'https:' && origins.includes(url.origin) ? url.href : null;
  } catch {
    return null;
  }
}

function tenantWatchConfig(organization) {
  const watch = organization.watch ?? {};
  const resources = (Array.isArray(watch.resources) ? watch.resources : []).filter(origin => {
    try { return new URL(origin).origin === origin && origin.startsWith('https://'); }
    catch { return false; }
  });
  let timezone = 'UTC';
  try {
    if (typeof watch.timezone === 'string') {
      timezone = new Intl.DateTimeFormat('en-US', { timeZone: watch.timezone }).resolvedOptions().timeZone;
    }
  } catch {}
  const schedule = (Array.isArray(watch.schedule) ? watch.schedule : []).filter(row =>
    row && typeof row.key === 'string' && typeof row.name === 'string' && Array.isArray(row.days) &&
    row.days.length > 0 && row.days.every(day => Number.isInteger(day) && day >= 0 && day <= 6) &&
    Number.isInteger(row.hour) && row.hour >= 0 && row.hour <= 23 &&
    Number.isInteger(row.minute) && row.minute >= 0 && row.minute <= 59
  );
  const booklets = (Array.isArray(watch.booklets) ? watch.booklets : []).flatMap(row => {
    if (!row || typeof row.id !== 'string' || typeof row.title !== 'string' ||
        typeof row.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(row.date)) return [];
    const url = tenantURL(row.url, resources);
    return url ? [{ id: row.id, title: row.title, kind: row.kind, date: row.date, current: row.current === true, url }] : [];
  });
  const channelId = typeof watch.channelId === 'string' && /^UC[\w-]{22}$/.test(watch.channelId) ? watch.channelId : null;
  const facebookPage = typeof watch.facebookPage === 'string' && /^[A-Za-z0-9.]+$/.test(watch.facebookPage)
    ? watch.facebookPage : null;
  return {
    organization: organization.id ?? organization.organization_id,
    shareName: organization.name,
    partner: true,
    resources,
    timezone,
    schedule,
    booklets,
    channelId,
    facebookPage,
    facebook: facebookPage ? 'https://www.facebook.com/' + facebookPage : null,
    facebookVideo: facebookPage ? facebookVideo(watch.facebookVideo, { facebookPage }) : null,
    youtubeVideoId: typeof watch.youtubeVideoId === 'string' && videoId(watch.youtubeVideoId) === watch.youtubeVideoId
      ? watch.youtubeVideoId : null,
    legacyYouTubeDiscovery: watch.legacyYouTubeDiscovery === true && channelId === publicWatchConfig.channelId,
    waitingImage: tenantURL(watch.waitingImage, resources),
    sermonNotesUrl: tenantURL(watch.sermonNotesUrl, resources),
    notesFooter: organization.name,
  };
}

export async function mountPartnerWatch(container, organization, { shareURL, givingURL, signal } = {}) {
  const response = await fetch('/watch.html', { credentials: 'same-origin', redirect: 'error', signal });
  if (!response.ok) throw new Error('Watch Live could not be opened.');
  const template = document.createElement('template');
  template.innerHTML = await response.text();
  const workspace = template.content.querySelector('#worship-workspace');
  const gatherings = template.content.querySelector('#gatherings');
  if (!workspace || !gatherings) throw new Error('Watch Live workspace unavailable.');
  signal?.throwIfAborted();
  const config = tenantWatchConfig(organization);
  container.classList.add('worship');
  container.replaceChildren(workspace, gatherings);
  return mountWatch(container, config, { shareURL, givingURL, signal });
}

function mountWatch(root, config, { shareURL = '/watch.html', givingURL, signal } = {}) {
const workspace=root.querySelector('#worship-workspace'),gatherings=root.querySelector('#gatherings');
const $=id=>workspace.querySelector('#'+id);
const lifetime = new AbortController();
const listen = (target, type, handler) => target?.addEventListener(type, handler, {signal:lifetime.signal});
const bindLink = (element, href) => {
 if(href)element.href=href;
 else element.removeAttribute('href');
 element.hidden=!href;
};
const shareName = config.shareName;
const chatEnvironment=config.partner?null:publicChatEnvironment();
const viewingOptions=workspace.querySelector('.native-conversation');
const conversationPanel=$('conversation-panel');
const overlayNotebook=chatEnvironment&&chatEnvironment.device!=='phone'?workspace.querySelector('.worship-notebook'):null;
const notesBehindOverlay=overlayNotebook?[...overlayNotebook.children]:[];
if(chatEnvironment){
 workspace.classList.add('public-watch-chat');
 workspace.dataset.watchChatDevice=chatEnvironment.device;
}
if(overlayNotebook){
 workspace.dataset.watchChatOverlay='true';
 conversationPanel.classList.add('watch-conversation-overlay');
 conversationPanel.setAttribute('role','dialog');
 conversationPanel.setAttribute('aria-labelledby','conversation-title');
 $('conversation-close').hidden=false;
 $('workspace-title').tabIndex=-1;
 overlayNotebook.append(conversationPanel);
}
const exactFacebook = config.facebookVideo
 ? {provider:'facebook',identity:config.facebookVideo,url:config.facebookVideo,provenance:'church-selected-service-video'}
 : null;
const exactYouTube = config.youtubeVideoId
 ? {provider:'youtube',identity:config.youtubeVideoId,videoId:config.youtubeVideoId,provenance:'church-selected-broadcast'}
 : null;
const selectedFor = provider => provider==='facebook' ? exactFacebook : exactYouTube;
let fallback=false,bookletSelection=null,bookletKey=null;
let admitted={},receipts={},session=null,resource=null,resourceRevision=null,provider=config.channelId||exactYouTube||!config.facebookPage?'youtube':'facebook',viewerMode='watch-only',mountedKey=null,blockedKey=null,mediaGeneration=0,apiPromise=null;
let youtube=$('worship-player'),facebook=$('facebook-player'),boundaryTimer,pollTimer,expiryTimer,request=0,contextKey=null,active=true,blockedMessage='';
let youtubeAPI=null,facebookMount=null,facebookSDKPromise=null,facebookPlayer=null;
const youtubeFrameTemplate=youtube.cloneNode(false);
const dismissed=new Set();
const providerAvailable = provider => provider==='youtube' ? Boolean(config.channelId || exactYouTube) : Boolean(config.facebookPage);
const gatheringKind = () => config.partner
 ? scheduled(config).gathering?.key
 : serviceKind(Date.now(),location.search);
function viewportGeometry(){
 const view=window.visualViewport,height=view?.height||innerHeight,mobile=innerWidth<=980,styleRoot=config.partner?root:document.documentElement;
 if(chatEnvironment)workspace.dataset.watchChatActive=String(viewerMode==='participate'&&provider==='youtube');
 // Only use columns when both the supported player and readable notes fit.
 // A portrait keyboard cannot opt a narrow phone into this layout.
 const split=mobile&&innerWidth>=660&&innerWidth>innerHeight;
 workspace.dataset.compactSplit=String(split);
 styleRoot.style.setProperty('--watch-viewport-height',Math.floor(height)+'px');
 styleRoot.style.setProperty('--watch-player-width',playerWidthLimit(height)+'px');
 styleRoot.style.setProperty('--watch-viewport-offset',(mobile?Math.max(0,view?.offsetTop||0):0)+'px');
 const videoStage=workspace.querySelector('.video-stage');
 const stage=videoStage.getBoundingClientRect().height;
 const pinnedChat=chatEnvironment?.device==='phone'&&getComputedStyle(viewingOptions).position==='sticky';
 const pinnedVideo=mobile&&!split&&getComputedStyle(videoStage).position==='sticky';
 const stickyHeight=pinnedChat?viewingOptions.getBoundingClientRect().height:pinnedVideo?stage:0;
 styleRoot.style.setProperty('--watch-sticky-height',Math.ceil(stickyHeight)+'px');
 workspace.dataset.shortViewport=String(height<stage+96);
 $('viewport-help').hidden=height>=stage+96;
 return pinnedChat;
}

function frameFor(p){return p==='youtube'?youtube:(facebookMount||facebook);}
function loadFacebookSDK(){
 if(window.FB?.XFBML?.parse)return Promise.resolve(window.FB);
 if(facebookSDKPromise)return facebookSDKPromise;
 facebookSDKPromise=new Promise((resolve,reject)=>{
  if(!document.getElementById('fb-root')){const root=document.createElement('div');root.id='fb-root';document.body.prepend(root);}
  const existing=document.getElementById('facebook-jssdk');
  if(existing){existing.addEventListener('load',()=>window.FB?.XFBML?.parse?resolve(window.FB):reject(Error('Facebook SDK did not initialize')), {once:true});existing.addEventListener('error',()=>reject(Error('Facebook SDK failed to load')),{once:true});return;}
  const script=document.createElement('script');script.id='facebook-jssdk';script.async=true;script.defer=true;script.crossOrigin='anonymous';
  script.src='https://connect.facebook.net/en_US/sdk.js#xfbml=1&version=v27.0';
  script.onload=()=>window.FB?.XFBML?.parse?resolve(window.FB):reject(Error('Facebook SDK did not expose XFBML'));
  script.onerror=()=>reject(Error('Facebook SDK failed to load'));document.head.append(script);
 });
 return facebookSDKPromise;
}
function mountFacebookSDK(r,key,g){
 const shell=$('player-shell'),mount=document.createElement('div');mount.id='watch-facebook-video';mount.className='fb-video';
 mount.dataset.href=r.url;mount.dataset.width=String(Math.max(220,Math.min(500,shell.clientWidth)));
 mount.dataset.allowfullscreen='true';mount.dataset.autoplay='false';mount.dataset.showText='false';mount.dataset.lazy='false';
 mount.setAttribute('aria-label','Facebook broadcast');
 const fallback=document.createElement('div');fallback.className='fb-xfbml-parse-ignore';const quote=document.createElement('blockquote');quote.setAttribute('cite',r.url);
 const link=document.createElement('a');link.href=r.url;link.target='_blank';link.rel='noopener noreferrer';link.textContent='Open the broadcast on Facebook';quote.append(link);fallback.append(quote);mount.append(fallback);
 facebookMount=mount;shell.append(mount);mount.hidden=false;
 void loadFacebookSDK().then(FB=>{
  if(!active||provider!=='facebook'||mountedKey!==key||g!==mediaGeneration||facebookMount!==mount)return;
  FB.Event.subscribe('xfbml.ready',msg=>{
   if(msg?.type!=='video'||msg.id!==mount.id)return;
   facebookPlayer=msg.instance;
   try{facebookPlayer.subscribe('startedPlaying',()=>{if(active&&provider==='facebook'&&mountedKey===key)$('broadcast-state').textContent='PLAYING';});}catch{}
   try{facebookPlayer.subscribe('error',()=>{if(active&&provider==='facebook'&&mountedKey===key)$('facebook-recovery-status').textContent='Facebook reported a player error. Use the player controls to retry.';});}catch{}
  });
  FB.XFBML.parse(shell);
 }).catch(()=>{
  if(!active||provider!=='facebook'||mountedKey!==key||g!==mediaGeneration)return;
  mount.textContent='Facebook’s player could not initialize. Refresh the page and try again.';
  const link=document.createElement('a');link.href=r.url;link.target='_blank';link.rel='noopener noreferrer';link.textContent='Open the original Facebook video';mount.append(link);
 });
}
function retireConversation(){const chat=$('conversation-frame');if(chat.getAttribute('src')&&chat.getAttribute('src')!=='about:blank')chat.src='about:blank';chat.dataset.target='';chat.hidden=true;$('conversation-scroll').hidden=true;}
function releaseYouTube({player,frame}){
 const current=frame===youtube,parent=frame.parentNode,next=frame.nextSibling,blank=current?youtubeFrameTemplate.cloneNode(false):null;
 if(blank){blank.removeAttribute('src');blank.hidden=true;}
 // destroy() removes its owned iframe. Never let a stale handle remove a newer one.
 let owned=frame;try{owned=player.getIframe?.()||frame;}catch{}
 if(owned===frame)try{player.destroy?.();}catch{}
 if(current&&frame===youtube){
  if(frame.parentNode)frame.replaceWith(blank);
  else if(parent?.isConnected)parent.insertBefore(blank,next?.parentNode===parent?next:null);
  youtube=blank;
 }
}
function stopPlayback(){retireConversation();mediaGeneration++;const retired=youtubeAPI;youtubeAPI=null;if(retired)releaseYouTube(retired);for(const f of [youtube,facebook]){if(f.getAttribute('src')&&f.getAttribute('src')!=='about:blank')f.src='about:blank';f.hidden=true;}if(facebookMount){facebookMount.remove();facebookMount=null;}facebookPlayer=null;$('facebook-mobile-handoff').hidden=true;mountedKey=null;}
function playerError(p,key,g,code=null){
 if(!active||provider!==p||mountedKey!==key||g!==mediaGeneration)return;
 blockedKey=key;
 blockedMessage=({100:'This video is unavailable or private. Use the original broadcast if available.',101:'The provider does not allow this video to be embedded. Use the original broadcast.',150:'The provider does not allow this video to be embedded. Use the original broadcast.',153:'The provider could not identify this embedded player. Use the original broadcast while this is reviewed.'})[code]||'This video cannot play here. Open the broadcast on its platform.';
 stopPlayback();paint();$('broadcast-message').textContent=blockedMessage;
}
function connectYouTube(frame,key,g){
 if(!apiPromise)apiPromise=new Promise(resolve=>{if(window.YT?.Player)return resolve();const prior=window.onYouTubeIframeAPIReady;window.onYouTubeIframeAPIReady=()=>{prior?.();resolve();};const s=document.createElement('script');s.src='https://www.youtube.com/iframe_api';document.head.append(s);});
 void apiPromise.then(()=>{
  if(!active||provider!=='youtube'||mountedKey!==key||g!==mediaGeneration||frame!==youtube)return;
  let player;try{player=new window.YT.Player(frame,{events:{onError:event=>playerError('youtube',key,g,event.data)}});}catch{playerError('youtube',key,g);return;}
  const registration={player,frame};
  if(!active||provider!=='youtube'||mountedKey!==key||g!==mediaGeneration||frame!==youtube)releaseYouTube(registration);
  else youtubeAPI=registration;
 });
}
function mountMedia(r){
 const p=provider,key=p+':'+r.identity;if(key===mountedKey)return;
 if(p==='facebook')$('facebook-recovery-status').textContent='';
 stopPlayback();const g=mediaGeneration;mountedKey=key;admitted[provider]=Object.freeze({...r});
 if(p==='facebook'&&!desktopChatEnvironment()){facebook.hidden=true;mountFacebookSDK(r,key,g);return;}
 const old=frameFor(provider),frame=old.cloneNode(false);old.replaceWith(frame);if(provider==='youtube')youtube=frame;else facebook=frame;
 frame.title=provider==='youtube'?'YouTube Broadcast Player':'Facebook Broadcast Player';frame.addEventListener('error',()=>playerError(p,key,g));frame.src=provider==='youtube'?(r.channelFallback?`https://www.youtube.com/embed/live_stream?channel=${encodeURIComponent(config.channelId)}&playsinline=1&rel=0`:`https://www.youtube.com/embed/${r.videoId}?playsinline=1&rel=0${config.partner?'':'&enablejsapi=1&origin='+encodeURIComponent(location.origin)}`):'https://www.facebook.com/plugins/video.php?href='+encodeURIComponent(r.url)+'&show_text=false&width='+Math.max(220,Math.min(500,$('player-shell').clientWidth));
 if(!config.partner&&provider==='youtube'&&!r.channelFallback)connectYouTube(frame,key,g);
}
for(const p of ['youtube','facebook'])$('provider-'+p).onclick=()=>{if(provider===p)return;stopPlayback();provider=p;for(const n of ['youtube','facebook'])$('provider-'+n).setAttribute('aria-pressed',String(n===p));paint();};
// User-requested recovery only. A cross-origin frame load cannot prove playback.
$('reload-facebook').onclick=()=>{
 const current=admitted.facebook;
 if(!active||provider!=='facebook'||!current||mountedKey!=='facebook:'+current.identity)return;
 stopPlayback();mountMedia(current);paint();
 $('facebook-recovery-status').textContent='The Facebook player was reloaded. Facebook controls playback and sign-in. Your notes and Bible remain here.';
};
function applyContext(){
 const kind=gatheringKind(),mode=(config.partner&&!kind||worshipKind(kind))?'worship':'prayer';
 workspace.dataset.layout=mode;workspace.dataset.serviceKind=kind||'';workspace.dataset.sessionId=session?.id||'';
 $('pastor').hidden=!config.partner&&mode!=='worship';$('personal-title').textContent=mode==='prayer'?'My Prayer Notes':'My Personal Notes';$('guest-label').textContent=mode==='prayer'?'My Temporary Prayer Notes':'My Temporary Notes';
 $('workspace-eyebrow').textContent=mode==='prayer'?'YOUR PRAYER WORKSPACE':'YOUR SERVICE WORKSPACE';$('workspace-title').textContent=mode==='prayer'?'Pray. Listen. Remember.':'The Word. Your Next Step.';
 const context={organization:config.organization,id:session?.id||null,kind,startsAt:session?.startsAt||null,bookletId:session?.bookletId||null,preview:false,mode};
 renderBooklet(kind);
 const key=JSON.stringify(context);if(key!==contextKey){contextKey=key;workspace.dataset.serviceContext=key;renderResource(resource);if(!config.partner)window.dispatchEvent(new CustomEvent('champion-service-context',{detail:context}));}
}
function renderResource(r){
 const root=$('pastor-content');root.replaceChildren();resourceRevision=r?.revision||null;$('resource-prompt').hidden=true;
 if(!r||workspace.dataset.layout!=='worship')return;
 const heading=document.createElement('h4');heading.textContent=r.title;root.append(heading);
 for(const b of r.blocks||[]){const el=document.createElement(({heading:'h4',text:'p',scripture:'blockquote',blank:'p'})[b.type]||'p');el.textContent=b.text;root.append(el);if(b.type==='blank'){const input=document.createElement('input');input.autocomplete='off';input.maxLength=1000;input.placeholder='Reflect here (temporary)';input.setAttribute('aria-label',b.text);root.append(input);}}
 for(const l of r.links||[]){const href=resourceURL(l.url,config);if(!href)continue;const a=document.createElement('a');a.href=href;a.textContent=l.label+' ↗';a.target='_blank';a.rel='noopener noreferrer';root.append(a);if(new URL(href).pathname.toLowerCase().endsWith('.pdf')){const details=document.createElement('details'),summary=document.createElement('summary'),frame=document.createElement('iframe');summary.textContent='View Resource Here';frame.title='Service Resource: '+l.label;frame.className='booklet-frame';frame.loading='lazy';details.append(summary,frame);details.addEventListener('toggle',()=>{if(details.open&&!frame.src)frame.src=href;});root.append(details);}}
 $('resource-prompt').hidden=!session||dismissed.has(`${session.id}:${r.revision}`);
}
$('dismiss-notes').onclick=()=>{dismissed.add(`${session?.id}:${resourceRevision}`);$('resource-prompt').hidden=true;};
$('open-notes').onclick=()=>{$('pastor-content').scrollIntoView({block:'nearest',behavior:'auto'});$('resource-prompt').hidden=true;};
$('copy-notes').onclick=async()=>{try{await navigator.clipboard.writeText($('guest-notes').value);$('guest-status').textContent='Copied. Keep your notes somewhere private.';}catch{$('guest-status').textContent='Copy is unavailable. Select and copy your notes before leaving.';}};
function conversations(now){
 const selected=selectedFor(provider);
 const receipt=receipts[provider]||(config.partner&&selected?{...selected,state:'candidate'}:null);
 const current=admitted[provider],retained=current&&mountedKey===provider+':'+current.identity?current:null;
 const plan=conversationPlan({provider,receipt,admitted:retained,host:location.hostname,desktop:desktopChatEnvironment(),youtubeChat:chatEnvironment?.delivery,facebookEmbed:Boolean(overlayNotebook&&chatEnvironment.delivery==='embed'),viewerMode,playerSupported:$('player-shell').clientWidth>=356,config,now,selectedState:'selected'});
 const participating=viewerMode==='participate';
 conversationPanel.hidden=!participating;
 for(const section of notesBehindOverlay)section.inert=participating;
 const accountName=config.accountName;
 const firstPartyChat=provider==='youtube'&&chatEnvironment&&chatEnvironment.delivery!=='embed';
 const participationHelp=firstPartyChat?'Continue the conversation on YouTube.':'Your browser may recognize your existing platform sign-in. If it does not, open the original conversation and sign in there.';
 $('viewing-mode-help').textContent=viewerMode==='participate'
  ? participationHelp+(accountName?' '+accountName+' is not needed to comment.':'')
  : 'Watch an eligible public broadcast without joining the conversation.'+(accountName?' No '+accountName+' account is needed to watch.':'');
 $('conversation-title').textContent=plan.title;$('chat-help').textContent=plan.help;
 const y=$('youtube-chat-link'),f=$('facebook-chat-link'),link=provider==='youtube'?y:f;y.hidden=true;f.hidden=true;
 const providerLink=providerAvailable(provider)?plan.href:null;
 bindLink(link,plan.popoutURL||plan.chatURL||providerLink);
 y.toggleAttribute('data-popout',!!plan.popoutURL);
 bindLink($('youtube-like-link'),plan.likeURL);
 bindLink($('youtube-subscribe-link'),plan.subscribeURL);
 link.textContent=provider==='facebook'&&overlayNotebook?'Open on Facebook':plan.popoutURL?'Pop out chat':plan.chatLabel||(plan.exactBroadcast?'Open The Original '+(provider==='youtube'?'YouTube':'Facebook')+' Conversation':'Open The '+(provider==='youtube'?'YouTube Channel':'Facebook Page'))+' (New Tab) ↗';
 bindLink($('open-broadcast'),providerLink);$('open-broadcast').textContent='Open '+(provider==='youtube'?'YouTube':'Facebook')+' '+(plan.exactBroadcast?'Broadcast':provider==='youtube'?'Channel':'Page')+' (New\u00a0Tab)\u00a0↗';
 $('facebook-recovery').hidden=provider!=='facebook'||!providerLink;$('facebook-recovery').open=provider==='facebook'&&!!providerLink;
 bindLink($('facebook-recovery-link'),provider==='facebook'?providerLink:null);
 const chat=$('conversation-frame'),scroll=$('conversation-scroll');chat.dataset.support=plan.mode;chat.title=plan.title;scroll.setAttribute('aria-label',plan.title+' Scroll Area');
 bindLink($('tv-platform-link'),providerLink);$('tv-platform-link').textContent=(plan.exactBroadcast?'Open This Broadcast In ':'Open The Channel On ')+(provider==='youtube'?'YouTube':'Facebook')+' (New Tab)';
 $('tv-provider-help').textContent=!plan.exactBroadcast?'An exact broadcast is not available yet. Open the selected channel to find its current broadcast and available TV options.':provider==='youtube'?'Open the original broadcast to see the viewing and TV controls offered by YouTube on your device. This website does not establish or verify a casting connection.':'Facebook TV options depend on your device. Open the original broadcast to see available controls, or use compatible device screen mirroring. This page cannot confirm a TV connection.';
 if(plan.iframeURL){if(chat.dataset.target!==plan.iframeURL){chat.src=plan.iframeURL;chat.dataset.target=plan.iframeURL;}chat.hidden=false;scroll.hidden=false;}
 else retireConversation();
}
listen($('youtube-chat-link'),'click',event=>{
 const link=event.currentTarget;
 if(!link.hasAttribute('data-popout')||event.defaultPrevented||event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
 const popup=window.open('about:blank','_blank','popup,width=420,height=640');
 if(!popup)return; // Keep the first-party link available to the browser.
 popup.opener=null;
 popup.location.replace(link.href);
 event.preventDefault();
});
// Viewing preference is local memory only; it does not inspect provider identity or remount media/notes.
function setViewingMode(mode){
 if(!active||viewerMode===mode)return false;
 viewerMode=mode;
 $('watch-only').setAttribute('aria-pressed',String(mode==='watch-only'));
 $('watch-participate').setAttribute('aria-pressed',String(mode==='participate'));
 viewportGeometry();
 conversations(Date.now());
 if(viewportGeometry()){
  const distance=viewingOptions.getBoundingClientRect().top-(window.visualViewport?.offsetTop||0);
  if(distance>0)window.scrollBy(0,distance);
 }
 return true;
}
for(const [id,mode]of [['watch-only','watch-only'],['watch-participate','participate']])$(id).onclick=()=>{
 if(setViewingMode(mode)&&overlayNotebook&&mode==='participate')$('conversation-close').focus();
};
if(overlayNotebook){
 const closeConversation=()=>{
  if(setViewingMode('watch-only'))$('workspace-title').focus({preventScroll:true});
 };
 listen($('conversation-close'),'click',closeConversation);
 listen(document,'keydown',event=>{
  if(event.key==='Escape'&&!event.defaultPrevented&&!conversationPanel.hidden){
   event.preventDefault();
   closeConversation();
  }
 });
}
function paint(){
 if(!active)return;viewportGeometry();clearTimeout(boundaryTimer);const now=Date.now(),schedule=scheduled(config,now),r=receipts[provider];let state=schedule.state;
 if(r&&now-r.checkedAt<90000)state=['live','completed'].includes(r.state)?r.state:(schedule.state==='pre-live'?'pre-live':r.state);else if(r)state=schedule.state==='pre-live'?'pre-live':'unavailable';
 const selected=selectedFor(provider);
 const inWindow=provider==='youtube'&&config.legacyYouTubeDiscovery&&inFallbackWindow(now);
 const candidate=inWindow&&r?.state==='candidate'&&now-r.checkedAt>=0&&now-r.checkedAt<90000&&!!r?.identity&&(!r.expiresAt||now<r.expiresAt);
 const churchSelected=candidate&&r.provenance==='church-selected-broadcast';
 const uncertain=inWindow&&(fallback||!r||['scheduled','unavailable'].includes(r.state));
 const identity=candidate?r.identity:selected?.identity||r?.identity;
 const key=identity?provider+':'+identity:null;
 if(selected)state='selected';
 if(candidate)state='candidate-broadcast';
 else if(uncertain)state='channel-fallback';
 else if(r?.state==='candidate')state=schedule.state==='pre-live'?'pre-live':'scheduled';
 if(!providerAvailable(provider)||key&&key===blockedKey)state='unavailable';
 const min=provider==='youtube'?356:220,narrow=$('player-shell').clientWidth<min;
 if(narrow&&mountedKey)stopPlayback();
 $('broadcast-state').textContent=({live:'LIVE','channel-fallback':'CHECK YOUTUBE','candidate-broadcast':churchSelected?'TODAY’S BROADCAST':'CHECK BROADCAST',completed:'COMPLETED','video-ended':'VIDEO ENDED','pre-live':'STARTING SHORTLY',scheduled:'SCHEDULED',unavailable:'BROADCAST UNAVAILABLE',selected:'SELECTED BROADCAST',playing:'PLAYING',paused:'PAUSED'})[state];$('broadcast-state').dataset.state=state;
 $('gathering-name').textContent=session?.title||schedule.gathering?.name||'Gather With Us';
 $('broadcast-message').textContent=narrow?'Open the broadcast on its platform for a player that fits this screen.':state==='live'?'Join us in worship and the Word.':state==='completed'?'This gathering has ended. The recording may be available.':state==='pre-live'?'We’re preparing to gather. Video starts when the broadcast is verified.':state==='unavailable'?'We can’t confirm this platform’s broadcast right now. You can open its page below.':schedule.gathering?new Intl.DateTimeFormat('en-US',{timeZone:config.timezone,weekday:'long',hour:'numeric',minute:'2-digit',timeZoneName:'short'}).format(schedule.gathering.startsAt):'We look forward to gathering with you.';
 if(!providerAvailable(provider))$('broadcast-message').textContent='A broadcast provider has not been configured.';
 if(selected&&provider==='facebook')$('broadcast-message').textContent='The selected Facebook service video is shown here when available. Facebook controls playback and may request its own sign-in.';
 if(selected&&provider==='youtube')$('broadcast-message').textContent='Press play to watch the selected YouTube broadcast. YouTube shows whether it is live or a recording.';
 if(state==='channel-fallback')$('broadcast-message').textContent='We cannot verify the broadcast automatically. Open '+shareName+' Live directly on YouTube below; an old channel-based embed is not a reliable fallback.';
 if(state==='candidate-broadcast')$('broadcast-message').textContent=churchSelected?shareName+' selected this video for today’s service. Press play to watch. The YouTube player shows whether it is live or a recording.':'A possible current broadcast was found on '+shareName+' YouTube. Live status is not verified. Press play or open the original video to confirm.';
 $('waiting-label').textContent=state==='pre-live'?'WE’LL BEGIN SHORTLY':'YOU BELONG HERE';$('waiting-title').textContent=state==='pre-live'?(schedule.gathering?.name||'Let’s Gather.'):'Let’s Gather.';$('waiting-detail').textContent=state==='pre-live'?'Prepare your heart. We’re gathering soon.':'Worship. The Word. A life of faith.';
 const mobileFacebookHandoff=config.partner&&selected&&provider==='facebook'&&!desktopChatEnvironment();
 if(state==='candidate-broadcast'&&!narrow)mountMedia(r);
 else if(selected&&state==='selected'&&!narrow&&!mobileFacebookHandoff)mountMedia(selected);
 else if(r?.identity&&['live','completed'].includes(state)&&!narrow)mountMedia(r);
 else if(mountedKey)stopPlayback();
 const show=!!mountedKey&&mountedKey.startsWith(provider+':')&&!narrow;frameFor(provider).hidden=!show;$('waiting-design').hidden=show||!!mobileFacebookHandoff;$('facebook-mobile-handoff').hidden=!mobileFacebookHandoff;
 applyContext();conversations(now);viewportGeometry();
 const nextBoundary=Math.min(schedule.nextBoundary,r?.state==='live'&&r.checkedAt+90000>now?r.checkedAt+90000:Infinity);
 if(Number.isFinite(nextBoundary))boundaryTimer=setTimeout(paint,Math.max(1,Math.min(2147483647,nextBoundary-now)));
}
async function refresh(){
 if(!active||!config.legacyYouTubeDiscovery)return;
 const g=++request;clearTimeout(pollTimer);
 try{const response=await fetch('/.netlify/functions/youtube-live',{credentials:'omit',redirect:'error',signal:AbortSignal.timeout(8000)});if(!response.ok)throw Error();const text=await response.text();if(text.length>4096)throw Error();const d=JSON.parse(text);if(!active||g!==request)return;
  receipts={youtube:discoveryReceipt(d),facebook:{state:'unavailable',checkedAt:Date.now()}};fallback=false;
 }catch{if(!active||g!==request)return;receipts={youtube:{state:'unavailable',checkedAt:Date.now()},facebook:{state:'unavailable',checkedAt:Date.now()}};fallback=true;}
 paint();clearTimeout(expiryTimer);expiryTimer=setTimeout(paint,90000);pollTimer=setTimeout(refresh,60000);
}
$('fullscreen').onclick=async()=>{try{await $('player-shell').requestFullscreen();}catch{$('broadcast-message').textContent='Use the player’s full-screen control or open the broadcast on its platform.';}};
const tv=$('tv-guidance'),tvButton=$('watch-tv');tvButton.onclick=()=>{tv.open=!tv.open;tvButton.setAttribute('aria-expanded',String(tv.open));if(tv.open){tv.querySelector('summary').focus({preventScroll:true});tv.scrollIntoView({block:'nearest',behavior:'auto'});}};tv.addEventListener('toggle',()=>tvButton.setAttribute('aria-expanded',String(tv.open)));
$('share').onclick=async()=>{
 const url=new URL(shareURL,location.origin);
 try{if(navigator.share)await navigator.share({title:shareName+' — Gather With Us',url:url.href});else await navigator.clipboard.writeText(url.href);}catch{}
};
for(const p of ['youtube','facebook']){
 const button=$('provider-'+p);
 button.disabled=!providerAvailable(p);
 button.setAttribute('aria-pressed',String(p===provider));
}
bindLink($('facebook-mobile-link'),exactFacebook?.url);
const waitingImage=$('waiting-image');
if(config.waitingImage){
 waitingImage.src=config.waitingImage;
 waitingImage.alt=config.waitingAlt||'';
 waitingImage.hidden=false;
}
if(config.notesLabel)$('pastor').querySelector('.eyebrow').textContent=config.notesLabel;
const notebookFooter=root.querySelector('.notebook-footer');
notebookFooter.querySelector('span').textContent=config.notesFooter||'';
bindLink(notebookFooter.querySelector('a'),config.sermonNotesUrl);
notebookFooter.hidden=!(config.notesFooter||config.sermonNotesUrl);
bindLink(root.querySelector('[data-watch-giving]'),givingURL);
if(config.supportLinks){
 const links=root.querySelector('.support-links');
 for(const [href,label] of config.supportLinks){
  const link=document.createElement('a');link.href=href;link.textContent=label+' ↗';links.append(link);
 }
 links.hidden=false;
}
gatherings.hidden=!config.schedule.length;
mountSchedule(gatherings,config);
mountBible($('bible'),{signal:lifetime.signal});
const refreshOnReturn=()=>{paint();void refresh();};
listen(window,'resize',paint);
listen(window.visualViewport,'resize',paint);
listen(window.visualViewport,'scroll',paint);
listen(window,'focus',refreshOnReturn);
listen(document,'visibilitychange',()=>{if(!document.hidden)refreshOnReturn();});
if(!config.partner)window.addEventListener('pageshow',event=>{if(event.persisted)location.reload();});
function dispose(){
 if(!active)return;
 active=false;
 request++;
 lifetime.abort();
 signal?.removeEventListener('abort',dispose);
 clearTimeout(boundaryTimer);
 clearTimeout(pollTimer);
 clearTimeout(expiryTimer);
 $('guest-notes').value='';
 stopPlayback();
 if(config.partner){
  gatherings.remove();
  workspace.remove();
 }
}
listen(window,'pagehide',dispose);
if(config.partner&&!$('player-shell').clientWidth){
 const observer=new ResizeObserver(()=>{
  if(!$('player-shell')?.clientWidth)return;
  observer.disconnect();
  paint();
 });
 observer.observe($('player-shell'));
 lifetime.signal.addEventListener('abort',()=>observer.disconnect(),{once:true});
}
signal?.addEventListener('abort',dispose,{once:true});
paint();
void refresh();
return dispose;

function renderBooklet(kind){
 const booklets=config.booklets;
 const booklet=config.partner
  ? booklets.find(b=>b.id===bookletSelection)||booklets.find(b=>b.kind===kind)||booklets.find(b=>b.current)||booklets[0]
  : bookletFor(kind,bookletSelection);
 const root=$('published-booklet-host'),key=booklet?.url||'empty';
 if(key===bookletKey)return;
 bookletKey=key;root.replaceChildren();
 if(!booklet){
  if(config.partner){
   const message=document.createElement('p');
   message.textContent='No sermon notes have been published.';
   root.append(message);
  }
  return;
 }
 const label=document.createElement('label');label.textContent='Choose sermon booklet';
 const select=document.createElement('select');select.id='booklet-selection';select.setAttribute('aria-label','Published Sermon Booklet');
 for(const b of booklets){
  const option=document.createElement('option');option.value=b.id;
  option.textContent=(b.current?'Current — ':'Archive — ')+b.title+' · '+b.date;
  select.append(option);
 }
 select.value=booklet.id;
 select.onchange=()=>{bookletSelection=select.value;bookletKey=null;renderBooklet(gatheringKind());};
 label.append(select);
 const heading=document.createElement('h4');heading.textContent=booklet.title;
 const notice=document.createElement('p');notice.textContent='Published '+booklet.date+' · '+(booklet.current?'Current sermon booklet.':'Archived sermon booklet.');
 const link=document.createElement('a');link.href=booklet.url;link.target='_blank';link.rel='noopener noreferrer';
 link.textContent=booklet.current?'Open Current Sermon Booklet (New Tab) ↗':'Open Archived Sermon Booklet (New Tab) ↗';
 const frame=document.createElement('iframe');frame.className='publisher-live-frame';frame.title=booklet.title+' — '+booklet.date;
 frame.loading='lazy';frame.referrerPolicy='no-referrer';frame.setAttribute('sandbox','allow-scripts');frame.src=booklet.url;
 root.append(label,heading,notice,link,frame);
}
}

if(document.querySelector('body.worship > main > #worship-workspace')){
  mountWatch(document,publicWatchConfig,{givingURL:'/giving-portal'});
}
