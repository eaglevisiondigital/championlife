// Mechanically derived canonical Auth with bounded context, registration and
// SDK implicit-callback differences. Canonical files stay intact.
import {readFile,writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import assert from 'node:assert/strict';
export const root=fileURLToPath(new URL('../../',import.meta.url));
export const context=Object.freeze({callback:'/outreach-login.html',fallback:'/outreach.html',storage:'championlife-outreach-auth-next'});
export const preMindenHashes=Object.freeze({
 'discipleship-login.html':'7e783b81c580aad730c0ddceed5ef045d56e958d0192bffa2c58b0fb9b0d994b',
 'assets/js/champion-life-auth.js':'e45f743b9c746b2aa2ea1e2d967a7343bd4664850ab8d3860621f474dda192d6'
});
export const preservedHashes=Object.freeze({
 'discipleship-login.html':'c623b197c0e628868528af1cc847d87150673d148b5e31f1e5e64aae79e84390',
 'assets/js/champion-life-auth.js':'3f1d80e331ff8f447956c37e143b16bc342b2a69c72232b4acd0ea2abfe0db83',
 'assets/js/staff-session.js':'f9a1b7300f3841eed3fb2a62ae33a06b1e05eeef04c53678dbde99b29cb248ec',
 'assets/images/sowgo-logo.png':'3cddfc935317290967f98e7697cee625756141706e7b46c72d96fba3af4d219c'
});
function replaceExact(source,from,to,count){assert.equal(source.split(from).length-1,count,'review changed canonical context occurrence: '+from);return source.replaceAll(from,to)}
export function inline(html){const matches=[...html.matchAll(/<script>\n([\s\S]*?)<\/script>/g)];assert.equal(matches.length,1,'exactly one canonical inline script');return matches[0][1]}
export function adaptScript(source){
 let result=replaceExact(source,"const fallback = '/my-discipleship.html';",`const fallback = '${context.fallback}';`,1);
 result=replaceExact(result,"new URL('/discipleship-login.html', location.origin)",`new URL('${context.callback}', location.origin)`,1);
 result=replaceExact(result,'championlife-auth-next',context.storage,3);
 // The Minden claim added in 752466a belongs only to Discipleship sign-in.
 // Preserve Outreach's synchronous redirect and reject any other claim shape.
 result=replaceExact(result,'  async function goNext(){\n','  function goNext(){\n',1);
 result=replaceExact(result,"        try { await window.ChampionLifeAuth.getOutreachRegistration('minden_la_2026'); } catch (_e) {}\n",'',1);
 // A first-confirmation ConfirmationURL legitimately returns type=signup.
 // Only the SDK implicit fragment accepts it; direct TokenHash types stay intact.
 // Reject duplicate fragment types and query/fragment type mixing before restore.
 return replaceExact(result,
  "(fragment.has('type') && !['magiclink','email'].includes(fragment.get('type')))",
  "(params.has('type') || (fragment.has('type') && (fragment.getAll('type').length!==1 || !['magiclink','email','signup'].includes(fragment.get('type')))))",1);
}
export function adaptSuite(source){
 let result=replaceExact(source,'discipleship-login.html','outreach-login.html',5);
 result=replaceExact(result,"const fallback = '/my-discipleship.html';",`const fallback = '${context.fallback}';`,1);
 result=replaceExact(result,'championlife-auth-next',context.storage,2);
 result=replaceExact(result,'focused login scenarios','focused Outreach login scenarios',1);
 return '// Generated from login.dom.mjs by ../outreach-login/generate.mjs; synthetic Auth only.\n'+result;
}
export function adaptStaffSession(source){
 let result=replaceExact(source,"const login='discipleship-login.html?next=%2Fstaff-people.html';","const login='outreach-login.html?next='+encodeURIComponent(location.pathname+location.search);",1);
 return replaceExact(result,'championlife-auth-next',context.storage,1);
}
export function adaptStaffSuite(source){
 let result=replaceExact(source,'assets/js/staff-session.js','assets/js/outreach-staff-session.js',1);
 result=replaceExact(result,"['staff-people.html','staff-outreach-partners.html']","['staff-outreach-team-travel.html','staff-outreach-registration.html']",1);
 result=replaceExact(result,'championlife-auth-next',context.storage,2);
 result=replaceExact(result,"location:{replace:","location:{pathname:'/'+page,search:'',replace:",1);
 result=replaceExact(result,"'discipleship-login.html?next=%2Fstaff-people.html'","'outreach-login.html?next='+encodeURIComponent('/'+page)",1);
 result=replaceExact(result,'staff session and account-switch assertions','Outreach staff session and account-switch assertions',1);
 return '// Generated from staff-session.dom.mjs by ../outreach-login/generate.mjs; synthetic Auth only.\n'+result;
}
export async function verifyGenerated({write=false}={}){
 const canonical=await readFile(path.join(root,'discipleship-login.html'),'utf8'),targetPath=path.join(root,'outreach-login.html');
 const target=await readFile(targetPath,'utf8'),script=adaptScript(inline(canonical));
 const suite=adaptSuite(await readFile(path.join(root,'tools/backend-tests/login.dom.mjs'),'utf8')),suitePath=path.join(root,'tools/backend-tests/outreach-login.dom.mjs');
 const staff=adaptStaffSession(await readFile(path.join(root,'assets/js/staff-session.js'),'utf8')),staffPath=path.join(root,'assets/js/outreach-staff-session.js');
 const staffSuite=adaptStaffSuite(await readFile(path.join(root,'tools/backend-tests/staff-session.dom.mjs'),'utf8')),staffSuitePath=path.join(root,'tools/backend-tests/outreach-staff-session.dom.mjs');
 if(write){inline(target);await writeFile(targetPath,target.replace(/<script>\n[\s\S]*?<\/script>/,()=>'<script>\n'+script+'</script>'));await writeFile(suitePath,suite);await writeFile(staffPath,staff);await writeFile(staffSuitePath,staffSuite)}
 else{assert.equal(inline(target),script,'Outreach inline Auth may differ only in reviewed context, Minden claim and implicit-callback type policy');assert.equal(await readFile(suitePath,'utf8'),suite,'Outreach security matrix must remain equivalent to canonical login tests')}
 if(!write){assert.equal(await readFile(staffPath,'utf8'),staff,'P1 staff session must retain canonical clearing behavior');assert.equal(await readFile(staffSuitePath,'utf8'),staffSuite,'P1 staff session security matrix must remain equivalent')}
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 await verifyGenerated({write:process.argv.includes('--write')});
 console.log('Outreach login '+(process.argv.includes('--write')?'generated':'verified')+' from canonical source with Outreach routing, no Minden claim and explicit implicit-callback type policy');
}
