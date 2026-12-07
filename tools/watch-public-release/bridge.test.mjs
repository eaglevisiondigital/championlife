import test from 'node:test';
import assert from 'node:assert/strict';
import {publicConfig,publicSchedule,serviceKind,inFallbackWindow,discoveryReceipt,bookletFor,loadBookletCatalog} from '../../worship/public-bridge.mjs';
import {catalog} from './sermon-catalog.fixture.mjs';
const at=s=>Date.parse(s);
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
test('public catalog supplies same-origin current and archive booklets without credentials',async()=>{
 const result=await loadBookletCatalog(async(url,options)=>{
  assert.equal(url,'/api/sermon-notes/catalog');
  assert.equal(options.cache,'no-store');
  assert.equal(options.credentials,'omit');
  assert.equal(options.redirect,'error');
  return Response.json(catalog);
 });
 assert.deepEqual(result.current,{...catalog.current,current:true});
 assert.deepEqual(result.archive,catalog.archive.map(entry=>({...entry,current:false})));
 await assert.rejects(loadBookletCatalog(async()=>new Response(null,{status:503})),/unavailable/);
 for(const href of ['javascript:alert(1)','//external.invalid/booklet','/booklets/another-booklet/']){
  await assert.rejects(loadBookletCatalog(async()=>Response.json({...catalog,current:{...catalog.current,href}})),/Invalid sermon booklet/);
 }
});
test('worship selects the latest booklet of each kind and prayer never inherits a booklet',async()=>{
 const result=await loadBookletCatalog(async()=>Response.json(catalog));
 const booklets=[result.current,...result.archive];
 const prayer=serviceKind(at('2026-11-22T13:00:00Z'));
 assert.equal(prayer,'sunday-prayer');assert.equal(bookletFor(prayer,'light-be-part-two',booklets),null);
 assert.equal(bookletFor(serviceKind(at('2026-11-24T12:30:00Z')),result.current.slug,booklets),null);
 assert.equal(bookletFor(serviceKind(at('2026-11-22T16:30:00Z'),'?gathering=prayer'),null,booklets),null);
 assert.equal(bookletFor('sunday-worship',null,booklets),result.archive[0]);
 assert.equal(bookletFor('wednesday-worship',null,booklets),result.current);
 assert.equal(bookletFor('sunday-worship',result.archive[1].slug,booklets),result.archive[1]);
 assert.equal(bookletFor('sunday-worship',result.archive[2].slug,booklets),result.archive[2]);
 assert.equal(bookletFor('sunday-worship','invalid',booklets),null);
 assert.equal(bookletFor('sunday-worship',null,[result.current]),null);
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
