import test from 'node:test';
import assert from 'node:assert/strict';
import {publicConfig,publicSchedule,serviceKind,inFallbackWindow,discoveryReceipt,bookletFor} from '../../worship/public-bridge.mjs';
import {conversationPlan,publicChatEnvironment} from '../../worship/engagement.mjs';
const at=s=>Date.parse(s);
test('public Watch separates desktop Safari, iPad desktop mode, and phone handoff',()=>{
 const safari='Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/18.0 Safari/605.1.15';
 assert.deepEqual(publicChatEnvironment({userAgent:safari,platform:'MacIntel',maxTouchPoints:0}),{device:'desktop',delivery:'popout'});
 assert.deepEqual(publicChatEnvironment({userAgent:safari,platform:'MacIntel',maxTouchPoints:5}),{device:'tablet',delivery:'app'});
 assert.deepEqual(publicChatEnvironment({userAgent:'Mozilla/5.0 (iPhone) AppleWebKit/605.1.15 Mobile Safari/605.1.15'}),{device:'phone',delivery:'app'});
 assert.deepEqual(publicChatEnvironment({userAgent:'Mozilla/5.0 (Linux; Android 14) Chrome/130.0 Safari/537.36'}),{device:'tablet',delivery:'app'});
 assert.deepEqual(publicChatEnvironment({userAgent:'Mozilla/5.0 (Macintosh) AppleWebKit/537.36 Chrome/130.0 Safari/537.36'}),{device:'desktop',delivery:'embed'});
});
test('YouTube chat delivery stays on the exact broadcast or its official channel',()=>{
 const videoId='abcdefghijk',now=1234;
 const options={provider:'youtube',receipt:{state:'live',videoId,checkedAt:now},host:'championlifefwb.com',desktop:true,viewerMode:'participate',config:publicConfig,now};
 const embed=conversationPlan({...options,youtubeChat:'embed'});
 assert.equal(embed.iframeURL,'https://www.youtube.com/live_chat?v='+videoId+'&embed_domain=championlifefwb.com');
 const popout=conversationPlan({...options,youtubeChat:'popout'});
 assert.equal(popout.iframeURL,null);
 assert.equal(popout.popoutURL,'https://www.youtube.com/live_chat?v='+videoId+'&is_popout=1');
 const app=conversationPlan({...options,youtubeChat:'app'});
 assert.equal(app.iframeURL,null);
 assert.equal(app.chatURL,'https://www.youtube.com/watch?v='+videoId);
 assert.equal(app.likeURL,app.chatURL);
 assert.equal(app.subscribeURL,'https://www.youtube.com/channel/'+publicConfig.channelId+'?sub_confirmation=1');
 const offline=conversationPlan({...options,youtubeChat:'app',receipt:null});
 assert.equal(offline.chatURL,'https://www.youtube.com/channel/'+publicConfig.channelId);
 assert.equal(offline.likeURL,null);
 for(const youtubeChat of ['embed','popout','app']){
  const watching=conversationPlan({...options,youtubeChat,viewerMode:'watch-only'});
  assert.equal(watching.iframeURL,null);
  assert.equal(watching.popoutURL,undefined);
  assert.equal(watching.chatURL,undefined);
 }
});
test('Facebook overlay uses the official Page with a direct broadcast fallback',()=>{
 const options={provider:'facebook',viewerMode:'participate',config:publicConfig,facebookEmbed:true};
 const page=conversationPlan(options);
 const pageEmbed=new URL(page.iframeURL);
 assert.equal(pageEmbed.origin,'https://www.facebook.com');
 assert.equal(pageEmbed.pathname,'/plugins/page.php');
 assert.equal(pageEmbed.searchParams.get('href'),publicConfig.facebook);
 assert.equal(page.href,publicConfig.facebook);
 const postURL=publicConfig.facebook+'/videos/123456789012345/';
 const post=conversationPlan({...options,receipt:{url:postURL}});
 assert.equal(post.iframeURL,page.iframeURL);
 assert.equal(post.href,postURL);
 assert.equal(conversationPlan({...options,facebookEmbed:false}).iframeURL,null);
 assert.equal(conversationPlan({...options,viewerMode:'watch-only'}).iframeURL,null);
});
test('production worship remains Central, with current gathering after its start',()=>{
 assert.equal(publicConfig.organization,null);assert.equal(publicConfig.personalNotes,false);
 assert.equal(publicSchedule(publicConfig,at('2026-11-22T16:10:00Z')).state,'pre-live');
 assert.equal(publicSchedule(publicConfig,at('2026-11-22T16:30:00Z')).gathering.key,'sunday-worship');
 assert.equal(publicSchedule(publicConfig,at('2026-11-22T18:00:00Z')).gathering.key,'sunday-worship');
 assert.equal(publicSchedule(publicConfig,at('2026-11-19T00:30:00Z')).gathering.key,'wednesday-worship');
 assert.equal(publicConfig.schedule.some(s=>s.key==='morning-prayer'&&s.days.includes(1)),true);
 assert.equal(publicConfig.schedule.some(s=>s.key==='sunday-prayer'&&s.hour===7&&s.days.includes(0)),true);
});
test('channel fallback is confined to original production service windows',()=>{
 for(const value of ['2026-11-22T16:30:00Z','2026-11-22T19:00:00Z','2026-11-19T00:30:00Z','2026-11-19T03:00:00Z'])assert.equal(inFallbackWindow(at(value)),true,value);
 for(const value of ['2026-11-22T16:29:00Z','2026-11-22T19:01:00Z','2026-11-19T00:29:00Z','2026-11-19T03:01:00Z','2026-11-21T16:30:00Z'])assert.equal(inFallbackWindow(at(value)),false,value);
});
test('prayer cannot inherit Sunday or manually selected worship booklet',()=>{
 const prayer=serviceKind(at('2026-11-22T13:00:00Z'));
 assert.equal(prayer,'sunday-prayer');assert.equal(bookletFor(prayer,'sunday-worship'),null);
 assert.equal(bookletFor(serviceKind(at('2026-11-24T12:30:00Z')),'wednesday-worship'),null);
 assert.equal(bookletFor(serviceKind(at('2026-11-22T16:30:00Z'),'?gathering=prayer'),'sunday-worship'),null);
 assert.equal(bookletFor('sunday-worship').date,'2026-11-22');assert.equal(bookletFor('sunday-worship').title,'Light Be — Part Two');
 assert.equal(bookletFor('wednesday-worship').date,'2026-12-09');
 assert.equal(bookletFor('wednesday-worship').title,'Rich, Refreshed, Blessed — Part Four');assert.equal(bookletFor('wednesday-worship').current,true);
 assert.equal(bookletFor('wednesday-worship','wednesday-2026-12-02').current,false);
 assert.equal(bookletFor('sunday-worship','sunday-2026-11-15').date,'2026-11-15');
 assert.equal(bookletFor('sunday-worship','wednesday-2026-11-18').date,'2026-11-18');
 assert.equal(bookletFor('sunday-worship','invalid'),null);
});
test('bounded existing discovery data never becomes arbitrary embed authority',()=>{
 const r=discoveryReceipt({live:true,videoId:'abcdefghijk'},123);
 assert.equal(r.checkedAt,123);assert.equal(r.identity,'abcdefghijk');assert.equal(r.url,'https://www.youtube.com/watch?v=abcdefghijk');
 assert.equal(discoveryReceipt({live:false,videoId:null}).identity,null);
 const candidate=discoveryReceipt({live:false,videoId:null,candidateVideoId:'abcdefghijk'},123);
 assert.equal(candidate.state,'candidate');
 assert.equal(candidate.identity,'abcdefghijk');
 assert.equal(candidate.url,'https://www.youtube.com/watch?v=abcdefghijk');
 assert.equal(candidate.provenance,'youtube-unverified-candidate');
 const service={live:false,videoId:null,candidateVideoId:'RMSPr30f6W8',source:'church-selected-service-video',expiresAt:at('2026-11-22T19:00:00Z')};
 assert.equal(discoveryReceipt(service,at('2026-11-22T17:30:00Z')).provenance,'church-selected-broadcast');
 assert.throws(()=>discoveryReceipt(service,at('2026-11-22T19:00:00Z')),/Expired/);
 for(const malformed of [
  {live:true,videoId:'abcdefghijk',candidateVideoId:'abcdefghijk'},
  {live:false,videoId:null,candidateVideoId:'https://evil.example'},
  {live:false,videoId:'abcdefghijk',candidateVideoId:'abcdefghijk'}
 ])assert.throws(()=>discoveryReceipt(malformed),/Untrusted|Unexpected/);
 for(const d of [null,{}, {live:true,videoId:'https://evil.example'}, {live:'true',videoId:'abcdefghijk'},{live:false,videoId:'abcdefghijk'},{live:false,videoId:null,error:'status-check-failed'}])assert.throws(()=>discoveryReceipt(d));
});
