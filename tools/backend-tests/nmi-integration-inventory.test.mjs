// Disposable read overlays exercise fail-closed guards without changing source files.
import assert from 'node:assert/strict';
import {
 diskInventory,verifyIntegrationInventory,compositionPins,outreachPageHashes,outreachSQLHashes,outreachCoordinatorCandidateBlobs,serviceNotesCandidateBlobs,basicsWorksheetCandidateBlobs,sowgoAdvanceCandidateBlobs,
 householdRegistrationBase,householdRegistrationBlobs,registrationStaffMerge,
 mindenBase,mindenCandidateBlobs,staffPortalBase,staffPortalCandidateBlobs,
 peopleRound1Base,peopleRound1CandidateBlobs,selectIntegrationMigrationOrder,tenantPreviewBase,tenantPreviewCandidateBlobs,partnerPlatformBase,partnerPlatformCandidateBlobs,
 guestFlowBase,guestFlowCandidateBlobs,guestIntakeBase,guestIntakeCandidateBlobs,tenantLoginPhaseABase,tenantLoginCandidateBlobs,
 connectionCardBase,connectionCardCandidateBlobs,serveTeamsBase,serveTeamsCandidateBlobs,guestAccessBase,guestAccessCandidateBlobs,
 guestCardFollowupBase,guestCardFollowupCandidateBlobs,peopleStaffMerge,readOutreachCoordinatorCandidate
} from './nmi-integration-inventory.mjs';
import {nmiOrder,nmiMigrationOrder as migrationOrder,currentMainOrder,campaignMigrationOrder,peopleRound1Order,tenantMigrationOrder,partnerPlatformMigrationOrder,guestFlowMigrationOrder,guestIntakeMigrationOrder,classroomCheckinMigrationOrder,serveTeamsMigrationOrder} from './migration-order.mjs';
const root=new URL('../../',import.meta.url),source=diskInventory(root);
const base={...source,nmiOrder,migrationOrder,currentMainOrder,peopleRound1Order,tenantMigrationOrder,partnerPlatformMigrationOrder,guestFlowMigrationOrder,guestIntakeMigrationOrder,classroomCheckinMigrationOrder,serveTeamsMigrationOrder};
export const integrationInventory=verifyIntegrationInventory(base);
assert.deepEqual(selectIntegrationMigrationOrder(base),migrationOrder);
let checks=2;
const reject=(overlays,expected,options={})=>{
 const read=name=>Object.hasOwn(overlays,name)?Buffer.from(overlays[name]):source.read(name);
 assert.throws(()=>verifyIntegrationInventory({...base,...options,read}),expected);checks++;
};
const marker=modules=>({schema:1,production:compositionPins.production,modules,sourceHeads:Object.fromEntries(modules.map(m=>[m,compositionPins[m]]))});
const combined=marker(['nmi','outreach']);
const markerOverlay=x=>({'config/platform/composition.json':JSON.stringify(x)});
for(const value of [null,false,[],{},marker(['outreach']),{...combined,schema:2},{...combined,production:'0'.repeat(40)},{...combined,unexpected:true},{...combined,sourceHeads:{...combined.sourceHeads,outreach:'0'.repeat(40)}}])reject(markerOverlay(value),/composition|Composition/);
reject({'config/platform/composition.json':'{'},SyntaxError);
const pins=JSON.parse(source.read('config/platform/gate0-sources.json'));
reject({...markerOverlay(combined),'config/platform/gate0-sources.json':JSON.stringify({...pins,outreach:'0'.repeat(40)})},/Gate0 source pin: outreach/);
for(const path of ['staff-people.html','supabase/migrations/'+Object.keys(outreachSQLHashes)[0]]){
 const modified=structuredClone(pins);modified.sources.outreach[path]='0'.repeat(64);
 reject({...markerOverlay(combined),'config/platform/gate0-sources.json':JSON.stringify(modified)},/Pinned Outreach source inventory/);
}
reject({},/Exact physical SQL inventory/,{files:()=>[...source.files(),'20990101000000_unreviewed.sql']});
reject({},/Exact selected migration order/,{migrationOrder:[...migrationOrder].reverse()});
reject({'about.html':'changed protected page'},/Protected production file: about.html/);
for(const file of campaignMigrationOrder)reject({},/Exact physical SQL inventory/,{files:()=>source.files().filter(x=>x!==file)});
// Mutate each file at the revision checked by its guard.
const changeSnapshot=(ref,path)=>({
 readRevision:(revision,name)=>revision===ref&&name===path?Buffer.from('changed snapshot'):source.readRevision(revision,name)
});
const staffPortal=currentMainOrder.length&&integrationInventory.mode==='nmi';
const rejectCandidate=(path,parent,expected)=>{
 if(staffPortal&&(path===registrationStaffMerge.path||path===peopleStaffMerge.path))reject({},expected,changeSnapshot(parent,path));
 else reject({[path]:'changed candidate file'},expected);
};
const rejectBeforeStaffPortal=(path,expected)=>{
 if(staffPortal&&Object.hasOwn(staffPortalCandidateBlobs,path))reject({},expected,changeSnapshot(staffPortalBase,path));
 else reject({[path]:'changed candidate file'},expected);
};
const rejectBeforeHouseholdRegistration=(path,expected)=>{
 if(staffPortal&&Object.hasOwn(householdRegistrationBlobs,path))reject({},expected,changeSnapshot(householdRegistrationBase,path));
 else rejectBeforeStaffPortal(path,expected);
};
const rejectBeforeMinden=(path,expected)=>{
 if(Object.hasOwn(mindenCandidateBlobs,path))reject({},expected,changeSnapshot(mindenBase,path));
 else rejectBeforeHouseholdRegistration(path,expected);
};
if(staffPortal){
 reject({[registrationStaffMerge.path]:'changed merged editor'},/Merged registration staff file/);
 rejectBeforeStaffPortal(registrationStaffMerge.path,/Registration staff before staff portal/);
 reject({[peopleStaffMerge.path]:'changed merged People script'},/Merged People file/);
 rejectBeforeStaffPortal(peopleStaffMerge.path,/Guest access before staff portal/);
 for(const path of Object.keys(staffPortalCandidateBlobs)){
  const parent=path===peopleStaffMerge.path?peopleStaffMerge.staffPortal:registrationStaffMerge.staffPortal;
  rejectCandidate(path,parent,new RegExp('Staff portal candidate file: '+path));
  if(!Object.hasOwn(serveTeamsCandidateBlobs,path)&&!Object.hasOwn(sowgoAdvanceCandidateBlobs,path)){
   rejectBeforeStaffPortal(path,new RegExp('Protected production file: '+path));
  }
 }
 for(const path of Object.keys(householdRegistrationBlobs)){
  rejectCandidate(path,registrationStaffMerge.householdRegistration,new RegExp('Household registration file: '+path));
  if(!Object.hasOwn(sowgoAdvanceCandidateBlobs,path)){
   rejectBeforeHouseholdRegistration(path,new RegExp('Protected production file: '+path));
  }
 }
 console.log('PASS staff portal and household registration files, both staff editor parents and the merged editor');
}
if(currentMainOrder.length){
 const currentMain=JSON.parse(source.read('tools/backend-tests/fixtures/nmi-current-main-protected.json'));
 for(const path of Object.keys(mindenCandidateBlobs)){
  if(integrationInventory.mode==='nmi+outreach'&&Object.hasOwn(sowgoAdvanceCandidateBlobs,path))continue;
  rejectBeforeHouseholdRegistration(path,new RegExp('Minden candidate file: '+path));
 }
 reject({},/Protected production file: discipleship-login.html/,changeSnapshot(mindenBase,'discipleship-login.html'));
 for(const path of Object.keys(outreachCoordinatorCandidateBlobs)){
  const label=Object.hasOwn(guestCardFollowupCandidateBlobs,path)?'Guest card follow-up candidate file: '
   :Object.hasOwn(guestAccessCandidateBlobs,path)?'Guest access candidate file: '
   :Object.hasOwn(serveTeamsCandidateBlobs,path)?'Serve Teams candidate file: '
   :Object.hasOwn(tenantPreviewCandidateBlobs,path)?'Tenant preview candidate file: ':'Outreach coordinator candidate file: ';
  rejectCandidate(path,peopleStaffMerge.guestCardFollowup,new RegExp(label+path));
  reject({},new RegExp('Protected production file: '+path),changeSnapshot(currentMain.mainCommit,path));
 }
 console.log('PASS historical Outreach pins and both reviewed coordinator candidate pins');
 for(const path of Object.keys(serviceNotesCandidateBlobs)){
  reject({[path]:'changed candidate file'},new RegExp('Service notes candidate file: '+path));
  reject({},new RegExp('Protected production file: '+path),{
   readRevision:(revision,name)=>name===path?Buffer.from('changed historical file'):source.readRevision(revision,name)
  });
 }
 console.log('PASS historical service notes pin and exact December 2 candidate pin');
 const watchLiveDetector='netlify/functions/youtube-live.js';
 reject({[watchLiveDetector]:'changed candidate file'},/Watch live detector candidate file/);
 reject({},/Protected production file: netlify\/functions\/youtube-live\.js/,{
  readRevision:(revision,name)=>name===watchLiveDetector?Buffer.from('changed historical file'):source.readRevision(revision,name)
 });
 console.log('PASS historical Watch live detector pin and exact candidate pin');
 for(const path of Object.keys(basicsWorksheetCandidateBlobs)){
  if(Object.hasOwn(partnerPlatformCandidateBlobs,path)){
   reject({},new RegExp('Basics worksheet candidate file: '+path),{
    readRevision:(revision,name)=>revision===partnerPlatformBase&&name===path?Buffer.from('changed worksheet snapshot'):source.readRevision(revision,name)
   });
  }else{
   reject({[path]:'changed candidate file'},new RegExp('Basics worksheet candidate file: '+path));
  }
  reject({},new RegExp('Protected production file: '+path),{
   readRevision:(revision,name)=>revision!==partnerPlatformBase&&name===path?Buffer.from('changed historical file'):source.readRevision(revision,name)
  });
 }
 console.log('PASS historical Basics pins and exact worksheet candidate pins');
 if(integrationInventory.mode==='nmi'){
  for(const path of Object.keys(sowgoAdvanceCandidateBlobs)){
   rejectBeforeMinden(path,new RegExp('SowGo Advance candidate file: '+path));
   reject({},new RegExp('Protected production file: '+path),changeSnapshot(currentMain.mainCommit,path));
  }
  console.log('PASS historical Outreach, SowGo Advance, Minden and household registration files');
 }
}
for(const path of Object.keys(peopleRound1CandidateBlobs)){
 const coordinator=Object.hasOwn(outreachCoordinatorCandidateBlobs,path);
 if(!coordinator)rejectBeforeMinden(path,/Round 1 candidate file/);
 reject({},coordinator?/Outreach coordinator candidate file/:/Protected production file/,{
  readRevision:(revision,name)=>revision===peopleRound1Base&&name===path?Buffer.from('changed Round 1 base'):source.readRevision(revision,name)
 });
}
reject({},/Exact physical SQL inventory/,{files:()=>source.files().filter(x=>x!==peopleRound1Order[0])});
for(const path of Object.keys(tenantPreviewCandidateBlobs)){
 if(!Object.hasOwn(guestFlowCandidateBlobs,path)&&!Object.hasOwn(serveTeamsCandidateBlobs,path))
  reject({[path]:'changed Tenant 2 file'},new RegExp('Tenant preview candidate file: '+path));
}
reject({},/Outreach coordinator candidate file: assets\/js\/outreach-people.js/,{
 readRevision:(revision,name)=>revision===tenantPreviewBase&&name==='assets/js/outreach-people.js'?Buffer.from('changed Round 1 snapshot'):source.readRevision(revision,name)
});
for(const file of tenantMigrationOrder)reject({},/Exact physical SQL inventory/,{files:()=>source.files().filter(x=>x!==file)});
for(const file of partnerPlatformMigrationOrder)reject({},/Exact physical SQL inventory/,{files:()=>source.files().filter(x=>x!==file)});
for(const file of guestFlowMigrationOrder)reject({},/Exact physical SQL inventory/,{files:()=>source.files().filter(x=>x!==file)});
for(const path of Object.keys(tenantLoginCandidateBlobs)){
 if(!Object.hasOwn(connectionCardCandidateBlobs,path))
  rejectBeforeMinden(path,new RegExp('Tenant login candidate file: '+path));
 const label=Object.hasOwn(guestIntakeCandidateBlobs,path)?'Guest intake candidate file: ':'Protected production file: ';
 reject({},new RegExp(label+path),{
  readRevision:(revision,name)=>revision===tenantLoginPhaseABase&&name===path?Buffer.from('changed Phase A file'):source.readRevision(revision,name)
 });
}
for(const path of Object.keys(guestIntakeCandidateBlobs)){
 if(!Object.hasOwn(tenantLoginCandidateBlobs,path)&&!Object.hasOwn(connectionCardCandidateBlobs,path))
  reject({[path]:'changed guest intake link'},new RegExp('Guest intake candidate file: '+path));
 if(!Object.hasOwn(guestFlowCandidateBlobs,path))reject({},new RegExp('Protected production file: '+path),{
  readRevision:(revision,name)=>revision===guestIntakeBase&&name===path?Buffer.from('changed pre-guest intake file'):source.readRevision(revision,name)
 });
}
for(const path of Object.keys(connectionCardCandidateBlobs)){
 reject({[path]:'changed Connection Card route'},new RegExp('Connection Card candidate file: '+path));
 const label=Object.hasOwn(tenantLoginCandidateBlobs,path)?'Tenant login candidate file: ':'Guest intake candidate file: ';
 reject({},new RegExp(label+path),{
  readRevision:(revision,name)=>revision===connectionCardBase&&name===path?Buffer.from('changed pre-Connection Card file'):source.readRevision(revision,name)
 });
}
for(const file of guestIntakeMigrationOrder)reject({},/Exact physical SQL inventory/,{files:()=>source.files().filter(x=>x!==file)});
for(const file of [...classroomCheckinMigrationOrder,...serveTeamsMigrationOrder])reject({},/Exact physical SQL inventory/,{files:()=>source.files().filter(x=>x!==file)});
for(const path of Object.keys(serveTeamsCandidateBlobs)){
 const serveLabel=new RegExp('Serve Teams candidate file: '+path);
 if(Object.hasOwn(guestAccessCandidateBlobs,path)){
  const accessLabel=new RegExp('Guest access candidate file: '+path);
  if(Object.hasOwn(guestCardFollowupCandidateBlobs,path)){
   reject({},accessLabel,changeSnapshot(guestCardFollowupBase,path));
   // Neither parent nor the shared Guest Team Access revision can replace the merge.
   const merged=staffPortal&&path===peopleStaffMerge.path;
   const revisions=merged?[guestCardFollowupBase,peopleStaffMerge.staffPortal,peopleStaffMerge.guestCardFollowup]:[guestCardFollowupBase];
   for(const revision of revisions){
    const prior=source.readRevision(revision,path);
    reject({[path]:prior},new RegExp((merged?'Merged People file: ':'Guest card follow-up candidate file: ')+path));
    const staleRead=name=>name===path?prior:source.read(name);
    assert.throws(()=>readOutreachCoordinatorCandidate(staleRead,{tenantPreview:true,serveTeams:true}),new RegExp('Outreach coordinator candidate file: '+path));
    checks++;
   }
  }else rejectBeforeStaffPortal(path,accessLabel);
  reject({},serveLabel,changeSnapshot(guestAccessBase,path));
 }else rejectBeforeStaffPortal(path,serveLabel);
 const previousLabel=Object.hasOwn(guestFlowCandidateBlobs,path)?'Guest flow candidate file: ':'Tenant preview candidate file: ';
 reject({},new RegExp(previousLabel+path),{
  readRevision:(revision,name)=>revision===serveTeamsBase&&name===path?Buffer.from('changed pre-Serve Teams file'):source.readRevision(revision,name)
 });
}
for(const path of Object.keys(guestFlowCandidateBlobs)){
 const label=new RegExp('Guest flow candidate file: '+path);
 if(path==='food.html'&&guestIntakeMigrationOrder.includes('20261213183406_guest_card_delivery.sql')){
  reject({[path]:'changed food schedule'},/Dec 26 food pickup schedule/);
  reject({},/Published guest links after #233/,changeSnapshot('50dbecfe4bc9fee288876adf218cb4bc33d94b12',path));
  reject({},/Guest links before #233/,{
   readRevision:(revision,name)=>revision==='fdcf6a78d77af565a7a844f8ae2ada846f556bb5'&&name===path?Buffer.from('changed prior guest links'):source.readRevision(revision,name)
  });
 }else if(Object.hasOwn(guestIntakeCandidateBlobs,path)){
  reject({},label,{
   readRevision:(revision,name)=>revision===guestIntakeBase&&name===path?Buffer.from('changed pre-guest intake file'):source.readRevision(revision,name)
  });
 }else if(!Object.hasOwn(serveTeamsCandidateBlobs,path)){
  reject({[path]:'changed guest flow file'},label);
 }
 const historicalLabel=Object.hasOwn(tenantPreviewCandidateBlobs,path)?'Tenant preview candidate file: ':'Protected production file: ';
 reject({},new RegExp(historicalLabel+path),{
  readRevision:(revision,name)=>revision===guestFlowBase&&name===path?Buffer.from('changed pre-guest flow file'):source.readRevision(revision,name)
 });
}
for(const path of Object.keys(partnerPlatformCandidateBlobs)){
 reject({[path]:'changed Partner Platform file'},new RegExp('Partner Platform candidate file: '+path));
 if(!Object.hasOwn(basicsWorksheetCandidateBlobs,path)){
  reject({},new RegExp('Protected production file: '+path),{
   readRevision:(revision,name)=>revision===partnerPlatformBase&&name===path?Buffer.from('changed pre-Partner Platform file'):source.readRevision(revision,name)
  });
 }
}
if(integrationInventory.mode==='nmi+outreach'){
 for(const path of Object.keys(outreachPageHashes)){reject({[path]:'changed sibling page'},new RegExp('Frozen Outreach staff file: '+path));assert.throws(()=>selectIntegrationMigrationOrder({...base,read:name=>name===path?Buffer.from('changed'):source.read(name)}),/Frozen Outreach staff file/);checks++;}
 for(const path of Object.keys(outreachSQLHashes)){const file='supabase/migrations/'+path;reject({[file]:'changed sibling SQL'},new RegExp('Frozen Outreach SQL: '+path));assert.throws(()=>selectIntegrationMigrationOrder({...base,read:name=>name===file?Buffer.from('changed'):source.read(name)}),/Frozen Outreach SQL/);checks++;}
 reject({},/Exact physical SQL inventory/,{files:()=>source.files().filter(x=>x!==Object.keys(outreachSQLHashes)[0])});
}else{
 // Removing the marker never admits sibling inventory, even with correct source pins.
 reject({},/Exact physical SQL inventory/,{files:()=>[...source.files(),...Object.keys(outreachSQLHashes)]});
}
console.log(`PASS NMI inventory guards: ${checks} checks; ${integrationInventory.mode}; ${integrationInventory.protectedCount} protected paths; ${integrationInventory.migrationCount} exact SQL; malformed/wrong pins, changed files and extra SQL rejected`);
