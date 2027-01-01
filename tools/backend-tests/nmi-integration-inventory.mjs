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
export const peopleRound1Base='22f23f4e00520a81ed276c16d01d2cde09edc4b7';
export const peopleRound1CandidateBlobs=Object.freeze({
 'assets/js/outreach-people.js':'36acd268bc251428be526e02212ef249b0e85f87',
 'my-discipleship.html':'d96e484ff70be431707514fcb275b15ba054b823'
});
// Retain the prior course and staff workspace pins under the contact editor.
export const contactBase='db094706402cda8ff2a8ccdd202c956172b4ee37';
export const contactBlobs=Object.freeze({
 'assets/js/outreach-people.js':'2000885809619dcd4269bd365cc456ae67e32186',
 'staff-people.html':'a6dfd60a10131bf6b8f1ccc11770e5086bec82f0',
 'my-discipleship.html':'d6e7bb12abfa8054972008705193111301d38b72'
});
// Preserve the Round 1 and prior release pins beneath the reviewed Tenant 2 files.
export const tenantPreviewBase='3513bf732a6cb32584fc2c0ec3d7f44435e5bdd8';
export const tenantPreviewCandidateBlobs=Object.freeze({
 'assets/js/outreach-people.js':'bcd4e0f839fdd31a5c4f18107045f5892e314a16',
 'staff-people.html':'cdac09333f0ba79492103710451aea35aee96051'
});
// Preserve the exact shared component revisions from main beneath the reviewed Partner Platform edits.
export const partnerPlatformBase='3ea5865a6e18c9f0d256102076d02526e0faac39';
export const partnerPlatformCandidateBlobs=Object.freeze({
 'assets/js/grip-course.js':'a71a7631a54f7f84c1316a635db5f0f9653d159d',
 'watch.html':'67c7813cc819bb58ca3420f645f9b03cd25bdc23'
});
export const guestFlowBase='59805ee5570d2561d938465b34a1a65c42cc16bf';
export const guestFlowCandidateBlobs=Object.freeze({
 'README-DECISION-CARD.txt':'a1a298add6468bcf8c8243a1d2b1151701244961',
 'decision-card.html':'2471f7bfaf784664f8416589704cea792e8ab5fe',
 'dot.html':'c12b300bf0affd4086231ec56726c331cd3a823d',
 'food.html':'7c4ea84e0aa83ff7b3c1e582b33b1b3dd5b2a6fb',
 'index.html':'7db1af01d78db10cd268fde3c732444d6b3e3415',
 'next-steps.html':'76629b0db04450aca9d20ee2d5ff0c05cecff93f',
 'plan-your-visit.html':'393a9c533b60a25a7572d15207e29bdba3e3a85b',
 'prayer.html':'0269a08622df753a1fcc5aa4f4b2c154738fc75f',
 'staff-people.html':'bec2f5ba12b9d314376da9e9bb5bfb722d5319da',
 'tap/index.html':'bf2a060e0b3d36545395a81ff214ad266d09b3c0',
});
// Keep the guest-flow source pins beneath the reviewed intake link changes.
export const guestIntakeBase='ccd00d2a3cb0baff2bd49c826a3b6c6e83a391cb';
export const guestIntakeCandidateBlobs=Object.freeze({
 'README-DECISION-CARD.txt':'07f490c1aeaab0d7a8fc4ce56cfc4d40fe0864bf',
 '_redirects':'08d6404f3cae920a9449e9e283b71f76a24d54eb',
 'dot.html':'c72b73f80e0cbfa34ee63fb59839faaa22f1df8f',
 'index.html':'7fb0a90bbe41daf5e335c5fa6ea41fc2c5e4c5e9',
 'next-steps.html':'44e5c005775af8d6aeb5cc032e45b2f3146a4eed',
 'plan-your-visit.html':'7f98f075dda1914a2c83ea7493c470c7f9e772b1',
 'tap/index.html':'f50bfea3c5cc7b20df9f1978ec8c7efbebe8dab3'
});
// Keep the published source and guest-intake pins beneath the reviewed account routing.
export const tenantLoginPhaseABase='f6ee762ef461abc44f00448e25d6ad180ed66e67';
export const tenantLoginCandidateBlobs=Object.freeze({
 '_redirects':'3a6bd61e326bb1adf2cf880037f71b15e3dccf99',
 'assets/js/champion-life-auth.js':'a43ecf25f3a53efd38697b4eb314588c9fda4243',
 'index.html':'80453cd5689e13fefab9edd6d5aa9bb7abfa592e',
 'netlify.toml':'4299a9f6ce88d929de591644e5b4781fc7fff6d1'
});
// Preserve the reviewed login and guest-intake pins beneath the Connection Card routes.
export const connectionCardBase='c86d64f4ba65990a5f921975558e51335f497fb5';
export const connectionCardCandidateBlobs=Object.freeze({
 '_redirects':'a11acae1f64da6199d3ba421edbacacb3d2a20d3',
 'dot.html':'b683b227349a6212b6e677581a05d42cd32ddc03',
 'next-steps.html':'550d5c5cce130a0ffe5ed22a9e9705323ef305e5',
 'tap/index.html':'3328b29398831da37abb68212c31997ce10a4a8b'
});
// Serve Teams adds a Person link and profile context to the existing People workspace.
export const serveTeamsBase='923d74906e073cb91ab113ffe792f3d6504c3563';
export const serveTeamsCandidateBlobs=Object.freeze({
 'assets/js/outreach-people.js':'f61567acdc8066dbf419bf8ac215a954039978c6',
 'staff-people.html':'b0df805ca6a18cf2a900edfb6e6d14c413b428ab'
});
// Guest Team Access extends the reviewed Serve Teams version of People.
export const guestAccessBase='56fbec3b3decae196dbbb51c237ced44e527c363';
export const guestAccessCandidateBlobs=Object.freeze({
 'assets/js/outreach-people.js':'78d85b2416fea16404387c69c378502e10e3e50a'
});
// The December 19 decision flow and address flag followed the Guest Team Access merge.
export const mindenBase='559539b40d2d80bec8ca1f120d4717b7bf658009';
export const mindenCandidateBlobs=Object.freeze({
 'assets/js/champion-life-auth.js':'dc27017c203b17763a10512ff24997f8942feb2d',
 'assets/js/outreach-registration-form.js':'1127638429d952d7f7208371422d45378a51d668',
 'discipleship-login.html':'3100ab11665dcec1f2dc162c92af458355effdd0',
 'my-discipleship.html':'39a55e04c65fd598e5f5cbb6ee23a36e12d29033',
 'staff-outreach-registration.html':'6d171f2db4a023aed8c567b7ceb7c1b44e85242e'
});
// Retain the exact Guest Access, Serve Teams, Minden and Outreach layers under the staff UI.
export const staffPortalBase='e38d4a50c44a23e094b68b954d45d2f92139a237';
export const staffPortalCandidateBlobs=Object.freeze({
 'assets/js/outreach-people.js':'302fdd231006349a6513460aa2a90c18ac68cc37',
 'assets/js/outreach-registration-staff.js':'d73cb12f8378b4122eab4f043912942a5c448a99',
 'assets/js/staff-outreach-partners.js':'25caddc4f81704f429a39f61814d2d6e40e02648',
 'staff-outreach-partners.html':'02a8e805c84c7e40fd31c309ed04c912bb57e504',
 'staff-outreach-registration.html':'44dbadcf3b2162732b21115eb3134d69c8c6b29b',
 'staff-people.html':'265950a8630f196a987722e144f119bbf067fbdc'
});
// Exact owner-requested December 2 notes rollover; historical production pins remain immutable.
export const serviceNotesCandidateBlobs=Object.freeze({
 'sermon-notes.html':'9ea4bc86bb247371f28f5bb23b26bab675fe8319'
});
const december6ServiceNotesBlob='6d867a6d6c4fbb999e3efc7b806830e6529a5a84';
const december9ServiceNotesBlob='befe0d4acb2629e38248e4d97e097d8c61655bd4';
const december13ServiceNotesBlob='0eda6b270ee68293c859fa4479f67d65400e602b';
const december16ServiceNotesBlob='3490186c845300ae12c34659e6445ce5d8748d7f';
// Check the member course presentation separately from the original enrollment and worksheet pages.
export const memberCourseBase='da9d46a18a078ca7eddf20774f3431be972ef322';
export const memberCourseBlobs=Object.freeze({
 'my-discipleship.html':'9bcfccda237368e95978096b02686bf73cf53c62',
 'getting-a-grip.html':'a9ad7fe9cad8aa9a661e16bab751ce8cc5ea33a4',
 'assets/js/grip-course.js':'6c0b260de29fbd73cd2837f905da09d437933326',
 'getting-a-grip-8.html':'abae12159a5fe4f437f14d64ac83a8951a688372',
 'getting-a-grip-9.html':'ce981e9f2c1b2c6d849799f2f6ca5bc4c00beac4',
 'getting-a-grip-12.html':'daef827870b18a6d5c2d6d1ef0683596f515f609',
 'getting-a-grip-13.html':'e2622eddee3754d3d52aaa30fc98cd942a44151e',
 'netlify-forms.html':'9b520992b45ac51a4b825ec7d175a9d909688a4c',
 'dream-track.html':'2ec90997d6110fb0216a0b2b94a5049dcf56bd06',
 'dream-track-access.html':'c2eb686dd9d0b3b16cc7a527b92c011b7716f4fb',
 'dream-track-1.html':'32f09cc35ee01b1697697613cb8a8df5ebed9c1d',
 'dream-track-2.html':'b04683558cd6e435f69695bb8071a62e9c91e532',
 'dream-track-3.html':'7ceaf4cb63e2f92afc258a0cd11b4e529688843b',
 'dream-track-4.html':'0c382a7df3dea0ba5d41b6b4a987fe27fab3849b',
 'dream-track-5.html':'9e779e3344d7613ecb135d154c00a7c6d755687a',
 'dream-track-6.html':'11155a49769e51672e5f5940616d34189a597532',
 'dream-track-7.html':'fcab2d9ad6a1a38fdb7c1ce4379b2d8a39ed4136'
});
const dreamTrackEntryBlobs=Object.freeze({
 'dream-track.html':'0cb8b76c936b0e6644211c006b0c5827126deaaf',
 'dream-track-access.html':'113133abe2a808ba45f6daa8bc1098175d74f0e7',
 'my-discipleship.html':'47d47fd6d55c58ef93e6645b16b94b18050478d5'
});
// The Watch live detector candidate keeps its historical production pin.
const watchLiveDetector='netlify/functions/youtube-live.js';
const watchLiveDetectorCandidateBlob='eed9f11c2cf11dcfc24c38afea57d16f661ccc80';
// Exact owner-requested Basics worksheet integration; historical production pins remain immutable.
export const basicsWorksheetCandidateBlobs=Object.freeze({
 'assets/css/grip-course.css':'64d04e9553ca928820146d9fee64fde0a0283f3d',
 'assets/js/grip-course.js':'fad1b1da66d29c1128de9b1791c4da7eb16d9134',
 'getting-a-grip-10.html':'150434e2ccae52f79728301643f9cc002d777ba5',
 'getting-a-grip-11.html':'a1d8231fa30ba1a421aedf961d1ca15f0f3bbb0d',
 'getting-a-grip-5.html':'81b528ec55f2c916863a1ddc829a597c60f1acb2',
 'getting-a-grip-6.html':'faa7bc9c374738deded20aed4decc06b24587418',
 'getting-a-grip-7.html':'7e32d6200faea18a72ee35aea27d1008ab325002',
 'getting-a-grip-8.html':'8f55aac57e343898933b3a011d712b1dd3ca5bdd',
 'getting-a-grip-9.html':'c65b62bccc07f99ff31703aeeea755585412e98c',
 'getting-a-grip.html':'13ba95d691ab69e40850ce5338ce8fa6bf6f9435',
 'netlify-forms.html':'cb8234112b672f9b85789f3f783052fb4b273e98'
});
// Exact SowGo Advance Round candidate assets. Historical production pins remain checked.
export const sowgoAdvanceCandidateBlobs=Object.freeze({
 'assets/css/outreach-registration.css':'7c7242bfe2894984d521f33437991c9a522e9d27',
 'assets/js/outreach-registration-form.js':'a4d432861d9e86c7f811c58b898f019a163be02a',
 'assets/js/outreach-registration-public.js':'ee871720292eaf331835f708395fabd6e48e69f1',
 'assets/js/outreach-registration-staff.js':'dc8a1a9601357bbef28c4fd2c46438d0713a6e16',
 'outreach-register.html':'cc8461f2d4ff0427e4dfe44dbab4bcc0a4032d8f',
 'staff-outreach-registration.html':'c2dfe4b2a3f8844cf863980aba9606d2023bf491',
 'supabase/functions/outreach-registration-submit/gateway.mjs':'f521aa3292c591dbc8280c401b94f518b48756ee',
 'supabase/functions/outreach-registration-submit/index.ts':'3dacbbb0572b749d4865e3fbbf6168f15ac5be9f'
});
// The household editor follows the Minden address flag. Check the prior files at main before #248.
export const householdRegistrationBase='a09a052ecbcce314a6c6b3539131b00cd2e94717';
export const householdRegistrationBlobs=Object.freeze({
 'assets/js/outreach-registration-form.js':'eec9b5675644579be9c7d2f2ba70d209ca321558',
 'assets/js/outreach-registration-staff.js':'bc288faa81c78925f817431732319967fc7fbed2',
 'config/outreach/huntsville-2026.json':'08cef0df0eb1d3591e60fa57a4dee4bb8694cf7a'
});
// Both branches changed the staff editor. Check each parent and the integrated file.
export const registrationStaffMerge=Object.freeze({
 path:'assets/js/outreach-registration-staff.js',
 staffPortal:'a500c726a195be4b4cab9b439be15266518eb94a',
 householdRegistration:'f96c67ec1b0201cd0162d54f701cece078b1e331',
 blob:'02077adbc1ac488c3f7a3b7ace53f4140f9852a6'
});
// Keep the historical pins while allowing the reviewed registration takedown.
const retiredChristmasDinnerPaths=[
 'christmas-dinner-2026.html', 'assets/css/christmas-dinner-2026.css', 'assets/js/christmas-dinner-2026.js'
];
const christmasDinnerEventsBlob='a573fdf587aa6458e1f0397013160ba47b90b0fa';
const sha256=b=>createHash('sha256').update(b).digest('hex');
const blob=b=>createHash('sha1').update(Buffer.from('blob '+b.length+'\0')).update(b).digest('hex');
export function diskInventory(root){
 return {
  read:name=>readFileSync(new URL(name,root)),
  readRevision:(revision,name)=>execFileSync('git',['show',revision+':'+name],{cwd:root}),
  files:()=>readdirSync(new URL('supabase/migrations/',root)).filter(x=>x.endsWith('.sql'))
 };
}
export function readPreUnificationPublicManifest(root){
 return JSON.parse(diskInventory(root).readRevision(tenantLoginPhaseABase,'tools/site-build/public-files.json'));
}
export function readOutreachCoordinatorCandidate(read,{round1=true,tenantPreview=false,serveTeams=false}={}){
 return Object.fromEntries(Object.entries(outreachCoordinatorCandidateBlobs).map(([name,hash])=>{
  const content=read(name);
  const expected=(serveTeams?(contactBlobs[name]??staffPortalCandidateBlobs[name]??guestAccessCandidateBlobs[name]??serveTeamsCandidateBlobs[name]):null)??(tenantPreview?tenantPreviewCandidateBlobs[name]:null)??(round1?peopleRound1CandidateBlobs[name]:null)??hash;
  assert.equal(blob(content),expected,'Outreach coordinator candidate file: '+name);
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
export function selectIntegrationMigrationOrder({read,readRevision,files,nmiOrder,currentMainOrder=[],peopleRound1Order=[],tenantMigrationOrder=[],partnerPlatformMigrationOrder=[],guestFlowMigrationOrder=[],guestIntakeMigrationOrder=[],classroomCheckinMigrationOrder=[],serveTeamsMigrationOrder=[]}){
 const combined=combinedComposition(read);
 const migrationOrder=[...nmiOrder,...currentMainOrder,...peopleRound1Order,...tenantMigrationOrder,...partnerPlatformMigrationOrder,...guestFlowMigrationOrder,...guestIntakeMigrationOrder,...classroomCheckinMigrationOrder,...serveTeamsMigrationOrder,...(combined?Object.keys(outreachSQLHashes):[])].sort();
 // Validate all physical files and hashes before any fixture receives the order.
 verifyIntegrationInventory({read,readRevision,files,nmiOrder,migrationOrder,currentMainOrder,peopleRound1Order,tenantMigrationOrder,partnerPlatformMigrationOrder,guestFlowMigrationOrder,guestIntakeMigrationOrder,classroomCheckinMigrationOrder,serveTeamsMigrationOrder});
 return Object.freeze(migrationOrder);
}
export function verifyIntegrationInventory({read,readRevision,files,nmiOrder,migrationOrder,currentMainOrder=[],peopleRound1Order=[],tenantMigrationOrder=[],partnerPlatformMigrationOrder=[],guestFlowMigrationOrder=[],guestIntakeMigrationOrder=[],classroomCheckinMigrationOrder=[],serveTeamsMigrationOrder=[]}){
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
 const expected=[...nmiOrder,...currentMainOrder,...peopleRound1Order,...tenantMigrationOrder,...partnerPlatformMigrationOrder,...guestFlowMigrationOrder,...guestIntakeMigrationOrder,...classroomCheckinMigrationOrder,...serveTeamsMigrationOrder,...(combined?Object.keys(outreachSQLHashes):[])].sort();
 assert.deepEqual(migrationOrder,expected,'Exact selected migration order');
 assert.deepEqual(files().sort(),expected,'Exact physical SQL inventory');
 // Combined compositions keep their own frozen Outreach pages and registration files.
 const staffPortal=currentMain&&!combined;
 if(staffPortal)for(const [name,hash] of Object.entries(contactBlobs)){
  assert.equal(blob(read(name)),hash,'Contact editor file: '+name);
 }
 const beforeContact=name=>staffPortal&&Object.hasOwn(contactBlobs,name)?readRevision(contactBase,name):read(name);
 if(currentMain)for(const [name,hash] of Object.entries(memberCourseBlobs)){
  assert(Object.hasOwn(protectedFiles.files,name),'Member course page must retain a historical pin: '+name);
  assert.equal(blob(beforeContact(name)),hash,'Member course page: '+name);
 }
 const beforeCourses=name=>currentMain&&Object.hasOwn(memberCourseBlobs,name)?readRevision(memberCourseBase,name):read(name);
 const beforeStaffPortal=name=>staffPortal&&Object.hasOwn(staffPortalCandidateBlobs,name)
  ? readRevision(staffPortalBase,name)
  : beforeCourses(name);
 const beforeHouseholdRegistration=name=>currentMain&&!combined&&Object.hasOwn(householdRegistrationBlobs,name)
  ? readRevision(householdRegistrationBase,name)
  : beforeStaffPortal(name);
 const isMindenFile=name=>currentMain&&Object.hasOwn(mindenCandidateBlobs,name)
  &&!(combined&&Object.hasOwn(sowgoAdvanceCandidateBlobs,name));
 const beforeMinden=name=>isMindenFile(name)?readRevision(mindenBase,name):beforeHouseholdRegistration(name);
 const beforeServeTeams=name=>serveTeamsMigrationOrder.length&&Object.hasOwn(serveTeamsCandidateBlobs,name)
  ? readRevision(serveTeamsBase,name)
  : beforeMinden(name);
 const beforeConnectionCard=name=>guestIntakeMigrationOrder.length&&Object.hasOwn(connectionCardCandidateBlobs,name)
  ? readRevision(connectionCardBase,name)
  : beforeServeTeams(name);
 const beforeTenantLogin=name=>guestIntakeMigrationOrder.length&&Object.hasOwn(tenantLoginCandidateBlobs,name)
  ? readRevision(tenantLoginPhaseABase,name)
  : beforeConnectionCard(name);
 const beforeGuestIntake=name=>guestIntakeMigrationOrder.length&&Object.hasOwn(guestIntakeCandidateBlobs,name)
  ? readRevision(guestIntakeBase,name)
  : beforeTenantLogin(name);
 const beforeGuestFlow=name=>guestFlowMigrationOrder.length&&Object.hasOwn(guestFlowCandidateBlobs,name)
  ? readRevision(guestFlowBase,name)
  : beforeGuestIntake(name);
 const beforePartnerPlatform=name=>partnerPlatformMigrationOrder.length&&Object.hasOwn(partnerPlatformCandidateBlobs,name)
  ? readRevision(partnerPlatformBase,name)
  : beforeGuestFlow(name);
 const beforeTenantPreview=name=>tenantMigrationOrder.length&&Object.hasOwn(tenantPreviewCandidateBlobs,name)
  ? readRevision(tenantPreviewBase,name)
  : beforePartnerPlatform(name);
 const beforeRound1=name=>peopleRound1Order.length&&Object.hasOwn(peopleRound1CandidateBlobs,name)
  ? readRevision(peopleRound1Base,name)
  : beforeTenantPreview(name);
 if(staffPortal){
  const {path,blob:mergedBlob}=registrationStaffMerge;
  const candidate=(name,parent)=>name===path?readRevision(parent,name):beforeContact(name);
  assert.equal(blob(read(path)),mergedBlob,'Merged registration staff file: '+path);
  // Both edits started from the SowGo editor. The SowGo loop checks householdRegistrationBase.
  assert.equal(blob(beforeStaffPortal(path)),sowgoAdvanceCandidateBlobs[path],'Registration staff before staff portal');
  for(const [name,hash]of Object.entries(staffPortalCandidateBlobs)){
   assert(Object.hasOwn(protectedFiles.files,name),'Staff portal candidate must retain a historical pin: '+name);
   assert.equal(blob(candidate(name,registrationStaffMerge.staffPortal)),hash,'Staff portal candidate file: '+name);
  }
  for(const [name,hash]of Object.entries(householdRegistrationBlobs)){
   assert(Object.hasOwn(protectedFiles.files,name),'Household registration must retain a historical pin: '+name);
   assert.equal(blob(candidate(name,registrationStaffMerge.householdRegistration)),hash,'Household registration file: '+name);
  }
 }
 if(currentMain){
  for(const [name,hash]of Object.entries(mindenCandidateBlobs)){
   assert(Object.hasOwn(protectedFiles.files,name),'Minden candidate must retain a historical pin: '+name);
   if(isMindenFile(name))assert.equal(blob(beforeHouseholdRegistration(name)),hash,'Minden candidate file: '+name);
  }
  readOutreachCoordinatorCandidate(beforeRound1,{round1:false});
  for(const [name,hash]of Object.entries(serviceNotesCandidateBlobs)){
   assert([hash,december6ServiceNotesBlob,december9ServiceNotesBlob,december13ServiceNotesBlob,december16ServiceNotesBlob].includes(blob(beforeGuestFlow(name))),'Service notes candidate file: '+name);
  }
  assert.equal(blob(read(watchLiveDetector)),watchLiveDetectorCandidateBlob,'Watch live detector candidate file: '+watchLiveDetector);
  for(const [name,hash]of Object.entries(basicsWorksheetCandidateBlobs))assert.equal(blob(beforePartnerPlatform(name)),hash,'Basics worksheet candidate file: '+name);
  if(!combined)for(const [name,hash]of Object.entries(sowgoAdvanceCandidateBlobs)){
   assert(Object.hasOwn(protectedFiles.files,name),'SowGo candidate must retain a historical pin: '+name);
   assert.equal(blob(beforeGuestFlow(name)),hash,'SowGo Advance candidate file: '+name);
  }
  assert.equal(blob(read('events.html')),christmasDinnerEventsBlob,'Events page after Christmas Dinner registration cleanup');
  for(const name of retiredChristmasDinnerPaths)assert.throws(()=>read(name),{code:'ENOENT'},'Retired Christmas Dinner file: '+name);
 }
 if(peopleRound1Order.length)for(const [name,hash]of Object.entries(peopleRound1CandidateBlobs)){
  const label=Object.hasOwn(outreachCoordinatorCandidateBlobs,name)?'Outreach coordinator candidate file: ':'Round 1 candidate file: ';
  const contentHash=blob(beforeTenantPreview(name));
  assert(contentHash===hash||(currentMain&&contentHash===dreamTrackEntryBlobs[name]),label+name);
 }
 if(tenantMigrationOrder.length)for(const [name,hash]of Object.entries(tenantPreviewCandidateBlobs)){
  assert.equal(blob(beforeGuestFlow(name)),hash,'Tenant preview candidate file: '+name);
 }
 if(partnerPlatformMigrationOrder.length)for(const [name,hash]of Object.entries(partnerPlatformCandidateBlobs)){
  assert(Object.hasOwn(protectedFiles.files,name),'Partner Platform candidate must retain a historical pin: '+name);
  assert.equal(blob(beforeGuestFlow(name)),hash,'Partner Platform candidate file: '+name);
 }
 if(guestFlowMigrationOrder.length)for(const [name,hash]of Object.entries(guestFlowCandidateBlobs)){
  assert(Object.hasOwn(protectedFiles.files,name),'Guest flow candidate must retain a historical pin: '+name);
  // Preserve the guest links, Dec 12 override and Dec 26 schedule beneath the alert form changes.
  if(name==='food.html' && guestIntakeMigrationOrder.includes('20261213183406_guest_card_delivery.sql')){
   assert.equal(blob(readRevision('fdcf6a78d77af565a7a844f8ae2ada846f556bb5',name)),hash,'Guest links before #233');
   assert.equal(blob(readRevision('50dbecfe4bc9fee288876adf218cb4bc33d94b12',name)),'3a789ec3bf0ab7085b8a13f1f605a0ecc3e3bc8a','Published guest links after #233');
   assert.equal(blob(readRevision('d65d81ca7b743e042bc9a20f082888ac336329a9',name)),'9f7bb6117f8ba514300b30621cee46320ffa4a45','Dec 26 food pickup schedule');
   assert.equal(blob(beforeGuestIntake(name)),'abd0a6a3e405da083dbc7068be0899bae5692bbf','Dec 26 food alert form');
   continue;
  }
  assert.equal(blob(beforeGuestIntake(name)),hash,'Guest flow candidate file: '+name);
 }
 if(guestIntakeMigrationOrder.length)for(const [name,hash]of Object.entries(guestIntakeCandidateBlobs)){
  assert(Object.hasOwn(protectedFiles.files,name),'Guest intake candidate must retain a historical pin: '+name);
  assert.equal(blob(beforeTenantLogin(name)),hash,'Guest intake candidate file: '+name);
 }
 if(guestIntakeMigrationOrder.length)for(const [name,hash]of Object.entries(tenantLoginCandidateBlobs)){
  assert(Object.hasOwn(protectedFiles.files,name),'Tenant login candidate must retain a historical pin: '+name);
  assert.equal(blob(beforeConnectionCard(name)),hash,'Tenant login candidate file: '+name);
 }
 if(guestIntakeMigrationOrder.length)for(const [name,hash]of Object.entries(connectionCardCandidateBlobs)){
  assert(Object.hasOwn(protectedFiles.files,name),'Connection Card candidate must retain a historical pin: '+name);
  assert.equal(blob(beforeServeTeams(name)),hash,'Connection Card candidate file: '+name);
 }
 if(serveTeamsMigrationOrder.length)for(const [name,hash]of Object.entries(serveTeamsCandidateBlobs)){
  assert(Object.hasOwn(protectedFiles.files,name),'Serve Teams candidate must retain a historical pin: '+name);
  const beforeGuestAccess=Object.hasOwn(guestAccessCandidateBlobs,name)?readRevision(guestAccessBase,name):beforeStaffPortal(name);
  assert.equal(blob(beforeGuestAccess),hash,'Serve Teams candidate file: '+name);
 }
 if(serveTeamsMigrationOrder.length)for(const [name,hash]of Object.entries(guestAccessCandidateBlobs)){
  assert(Object.hasOwn(serveTeamsCandidateBlobs,name),'Guest access candidate must retain a Serve Teams pin: '+name);
  assert.equal(blob(beforeStaffPortal(name)),hash,'Guest access candidate file: '+name);
 }
 for(const [name,hash]of Object.entries(protectedFiles.files)){
  // The historical fixture and the reviewed candidate both have pins for these paths.
  const content=currentMain&&(Object.hasOwn(outreachCoordinatorCandidateBlobs,name)||Object.hasOwn(serviceNotesCandidateBlobs,name)
   ||Object.hasOwn(basicsWorksheetCandidateBlobs,name)||(!combined&&Object.hasOwn(sowgoAdvanceCandidateBlobs,name))
   ||name===watchLiveDetector||name==='events.html'||retiredChristmasDinnerPaths.includes(name))
   ? readRevision(currentMain.mainCommit,name)
   : beforeRound1(name);
  if(combined&&Object.hasOwn(outreachPageHashes,name))assert.equal(sha256(content),outreachPageHashes[name],'Frozen Outreach staff file: '+name);
  else {
   const contentHash=blob(content);
   assert(contentHash===(currentMain?.files[name]??hash)||(currentMain&&contentHash===dreamTrackEntryBlobs[name]),'Protected production file: '+name);
  }
 }
 if(combined)for(const [name,hash]of Object.entries(outreachSQLHashes))assert.equal(sha256(read('supabase/migrations/'+name)),hash,'Frozen Outreach SQL: '+name);
 return {mode:combined?'nmi+outreach':'nmi',protectedCount:449,migrationCount:expected.length};
}
