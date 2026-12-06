// Test-artifact inventory only. Never used to authorize a deployment or payment.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFileSync,readdirSync} from 'node:fs';
import {createHash} from 'node:crypto';
export const compositionPins=Object.freeze({
 production:'e3157f0afa3f563ab6560ca64c9049448f02c806',
 nmi:'d82ed7fdb049389ae43d50a2ceb1ac300665a7cc',
 outreach:'bff9612ac9385cf963c5e7e41f9091da7af86cf0'
});
export const outreachPageHashes=Object.freeze({
 'staff-outreach-registration.html':'f7184d91c934bdd5d3b6fceed38354a658b01ffaedc7571e845d123b72e0343c',
 'staff-people.html':'ab681be65a6898af1c8b1a96c26caa372200b50ec5077f7d70aa56ec20041098'
});
export const outreachSQLHashes=Object.freeze({
 '20261019004611_unified_outreach_staff_partner.sql':'418862e6e22a5c3280958253ade398a7f9e362f039c312a971d9d063e692749f',
 '20261019004612_unified_outreach_workflow_foundation.sql':'3ba064f7900624ca32faa95befa1d1de702ce3e428cc74131aac737581bff0f2',
 '20261019004613_unified_outreach_operations.sql':'e6ebf423e395f65cac1d0e60913c6877c78bfdbbd193b714e7d9d56dc870ddfb',
 '20261019004614_unified_outreach_security.sql':'a361cff97ec94cad6994d23529d89990f71d772dc2341caa64f63673f9d92030'
});
export const outreachCoordinatorCandidateBlobs=Object.freeze({
 'assets/js/outreach-people.js':'c107a6ba149811a70caee19cd56a43dfe4109a60',
 'assets/js/outreach-staff-common.js':'ac5ab82d40bd20aac4181acdc72167a7dc0eafff'
});
// Exact December 6 notes from the published release base.
export const serviceNotesCandidateBlobs=Object.freeze({
 'sermon-notes.html':'6d867a6d6c4fbb999e3efc7b806830e6529a5a84'
});
// The Watch live detector candidate keeps its historical production pin.
const watchLiveDetector='netlify/functions/youtube-live.js';
const watchLiveDetectorCandidateBlob='eed9f11c2cf11dcfc24c38afea57d16f661ccc80';
// Exact owner-requested Lesson 11 video update; historical production pins remain immutable.
export const basicsVideoCandidateBlobs=Object.freeze({
 'getting-a-grip-11.html':'acd3036c5ba1c0eda19d715cef377c9be3986d17',
 'getting-a-grip.html':'37bb874b8f99ce41dea084e1d63477c6ad5b2957'
});
// Keep the historical pins while allowing the reviewed registration takedown.
const christmasDinnerRegistrationPage='christmas-dinner-2026.html';
const christmasDinnerEventsBlob='0b2f621add409ee0cd628186617599d5980a2a60';
export const gpReleaseBase='e42a00ee47702eb63d697aef84b2d77952d910fe';
export const gpReleaseCandidateBlobs=Object.freeze({
 'README-DECISION-CARD.txt':'7679101c3f5668083a1171e6325c0c372def1d9b',
 '_redirects':'d72cab2d37fdff757eb28e04fbf996dda360859a',
 'assets/js/grip-course.js':'eb02e8c439ff62181dfa26dc66e977b7dfd0f0f2',
 'dot.html':'b7ec752f0c00b9f06a3e65107b68111b404efee3',
 'index.html':'2ccf307bd3e142f8c02279f13fae6b90bcb45c73',
 'my-discipleship.html':'23f713b6cc320955ff1f57ce29ad4074f2ecbe77',
 'next-steps.html':'550d5c5cce130a0ffe5ed22a9e9705323ef305e5',
 'plan-your-visit.html':'7f98f075dda1914a2c83ea7493c470c7f9e772b1',
 'tap/index.html':'c32307eb55ba09074d041385a745a296e90bc0d2'
});
const sha256=b=>createHash('sha256').update(b).digest('hex');
const blob=b=>createHash('sha1').update(Buffer.from('blob '+b.length+'\0')).update(b).digest('hex');
export function diskInventory(root){
 return {
  read:name=>readFileSync(new URL(name,root)),
  readRevision:(revision,name)=>execFileSync('git',['show',revision+':'+name],{cwd:root}),
  files:()=>readdirSync(new URL('supabase/migrations/',root)).filter(x=>x.endsWith('.sql'))
 };
}
export function readOutreachCoordinatorCandidate(read){
 return Object.fromEntries(Object.entries(outreachCoordinatorCandidateBlobs).map(([name,hash])=>{
  const content=read(name);
  assert.equal(blob(content),hash,'Outreach coordinator candidate file: '+name);
  return [name,content];
 }));
}
function combinedComposition(read){
 let marker,hasMarker=false;
 try{marker=JSON.parse(read('config/platform/composition.json'));hasMarker=true;}
 catch(error){if(error.code!=='ENOENT')throw error;}
 let combined=false;
 if(hasMarker){
  assert(marker&&typeof marker==='object'&&!Array.isArray(marker),'Invalid composition identity');
  const modules=marker.modules;
  assert(modules?.join(',')==='nmi'||modules?.join(',')==='nmi,outreach','Only explicit NMI or NMI+Outreach composition');
  assert.deepEqual(marker,{schema:1,production:compositionPins.production,modules,sourceHeads:Object.fromEntries(modules.map(m=>[m,compositionPins[m]]))},'Exact composition identity');
  const pins=JSON.parse(read('config/platform/gate0-sources.json'));
  for(const [key,value]of Object.entries(compositionPins))assert.equal(pins[key],value,'Gate0 source pin: '+key);
  combined=modules.length===2;
  if(combined)for(const [name,hash]of Object.entries({...outreachPageHashes,...Object.fromEntries(Object.entries(outreachSQLHashes).map(([n,h])=>['supabase/migrations/'+n,h]))})){
   assert.equal(pins.sources?.outreach?.[name],hash,'Pinned Outreach source inventory: '+name);
  }
 }
 return combined;
}
export function selectIntegrationMigrationOrder({read,readRevision,files,nmiOrder,currentMainOrder=[],gpReleaseMigrationOrder=[]}){
 const combined=combinedComposition(read);
 const migrationOrder=[...nmiOrder,...currentMainOrder,...gpReleaseMigrationOrder,...(combined?Object.keys(outreachSQLHashes):[])].sort();
 // Validate all physical files and hashes before any fixture receives the order.
 verifyIntegrationInventory({read,readRevision,files,nmiOrder,migrationOrder,currentMainOrder,gpReleaseMigrationOrder});
 return Object.freeze(migrationOrder);
}
export function verifyIntegrationInventory({read,readRevision,files,nmiOrder,migrationOrder,currentMainOrder=[],gpReleaseMigrationOrder=[]}){
 const protectedFiles=JSON.parse(read('docs/NMI-CUTOVER-PROTECTED-FILES.json'));
 assert.equal(protectedFiles.production_commit,compositionPins.production,'Protected production base');
 assert.equal(Object.keys(protectedFiles.files).length,449,'All 449 protected paths remain checked');
 assert.equal(nmiOrder.length,39,'Dedicated NMI inventory includes the checkout follow-up');
 const currentMain=currentMainOrder.length
  ? JSON.parse(read('tools/backend-tests/fixtures/nmi-current-main-protected.json'))
  : null;
 if(currentMain)assert.equal(currentMain.mainCommit,'c50b2eafa66a0de36b643efdb0c263828c6d60e1','Resolved current main pin');
 const combined=combinedComposition(read);
 // A malformed/present identity must fail; only ENOENT selects standalone mode.
 const expected=[...nmiOrder,...currentMainOrder,...gpReleaseMigrationOrder,...(combined?Object.keys(outreachSQLHashes):[])].sort();
 assert.deepEqual(migrationOrder,expected,'Exact selected migration order');
 assert.deepEqual(files().sort(),expected,'Exact physical SQL inventory');
 if(currentMain){
  readOutreachCoordinatorCandidate(read);
  for(const [name,hash]of Object.entries(serviceNotesCandidateBlobs))assert.equal(blob(read(name)),hash,'Service notes candidate file: '+name);
  assert.equal(blob(read(watchLiveDetector)),watchLiveDetectorCandidateBlob,'Watch live detector candidate file: '+watchLiveDetector);
  for(const [name,hash]of Object.entries(basicsVideoCandidateBlobs))assert.equal(blob(read(name)),hash,'Basics video candidate file: '+name);
  assert.equal(blob(read('events.html')),christmasDinnerEventsBlob,'Events page with Christmas Dinner registration link removed');
  assert.throws(()=>read(christmasDinnerRegistrationPage),{code:'ENOENT'},'Christmas Dinner registration page was removed');
 }
 const releaseChanges=gpReleaseMigrationOrder.length?gpReleaseCandidateBlobs:{};
 for(const [name,hash]of Object.entries(releaseChanges)){
  assert(Object.hasOwn(protectedFiles.files,name),'The GP release retains the historical pin: '+name);
  assert.equal(blob(read(name)),hash,'GP release candidate file: '+name);
 }
 for(const [name,hash]of Object.entries(protectedFiles.files)){
  // The historical fixture and the reviewed candidate both have pins for these paths.
  const content=currentMain&&(Object.hasOwn(outreachCoordinatorCandidateBlobs,name)||Object.hasOwn(serviceNotesCandidateBlobs,name)
   ||Object.hasOwn(basicsVideoCandidateBlobs,name)||name===watchLiveDetector||name==='events.html'||name===christmasDinnerRegistrationPage)
   ? readRevision(currentMain.mainCommit,name)
   : Object.hasOwn(releaseChanges,name)?readRevision(gpReleaseBase,name):read(name);
  if(combined&&Object.hasOwn(outreachPageHashes,name))assert.equal(sha256(content),outreachPageHashes[name],'Frozen Outreach staff file: '+name);
  else assert.equal(blob(content),currentMain?.files[name]??hash,'Protected production file: '+name);
 }
 if(combined)for(const [name,hash]of Object.entries(outreachSQLHashes))assert.equal(sha256(read('supabase/migrations/'+name)),hash,'Frozen Outreach SQL: '+name);
 return {mode:combined?'nmi+outreach':'nmi',protectedCount:449,migrationCount:expected.length};
}
