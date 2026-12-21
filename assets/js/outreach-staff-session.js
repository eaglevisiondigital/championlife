/* Staff-only session presentation. Uses the existing Supabase client. */
(() => {
 'use strict';
 const account=document.getElementById('staff-session');
 const email=document.getElementById('staff-session-email');
 const logout=document.getElementById('staff-logout');
 const message=document.getElementById('staff-session-message');
 const main=document.getElementById('staff-main');
 const auth=window.ChampionLifeAuth;
 if(!account||!email||!logout||!message||!main||!auth?.client?.auth)return;
 const login='outreach-login.html?next='+encodeURIComponent(location.pathname+location.search);
 let currentId=null,revision=0,leaving=false,signingOut=false;
 // Detach module mounts, so pending responses can only update detached elements.
 function clearWorkspace(){
  main.replaceChildren();
  const financial=document.getElementById('financial-outreach-link');
  if(financial)financial.hidden=true;
  const volunteer=document.getElementById('volunteer-staff-link');
  if(volunteer)volunteer.hidden=true;
  const dream=document.getElementById('dream-track-staff-link');
  if(dream)dream.hidden=true;
 }
 function clearReturnHint(){try{sessionStorage.removeItem('championlife-outreach-auth-next')}catch{}}
 function leave(){
  if(leaving)return;
  leaving=true;revision++;clearWorkspace();email.textContent='';account.hidden=true;
  clearReturnHint();
  // A deliberate logout starts a fresh sign-in. An expired session keeps its bookmark.
  if(window.StaffSections&&!window.CHAMPION_LIFE_SUPABASE?.tenantPreview){
   const next=signingOut?'':'?'+new URLSearchParams({next:location.pathname+location.search+location.hash});
   location.replace('/account/champion-life/sign-in'+next);
  }else location.replace(login);
 }
 function display(user){
  currentId=user?.id||null;
  email.textContent=user?.email||'';
  account.hidden=!currentId;
 }
 const initial=++revision;
 auth.getUser().then(user=>{if(initial===revision&&!signingOut&&!leaving)display(user)}).catch(()=>{if(initial===revision)display(null)});
 auth.client.auth.onAuthStateChange((event,session)=>{
  revision++;
  if(signingOut||leaving)return;
  if(event==='SIGNED_OUT'||(currentId&&session?.user?.id!==currentId)){
   clearWorkspace();email.textContent='';account.hidden=true;
   // Never call another Supabase auth method inside its auth-state callback.
   setTimeout(leave,0);return;
  }
  display(session?.user);
 });
 logout.addEventListener('click',async()=>{
  if(signingOut||leaving)return;
  signingOut=true;revision++;logout.disabled=true;logout.textContent='Logging out…';
  clearWorkspace();message.textContent='Logging out of this browser session…';
  try{
   const {error}=await auth.client.auth.signOut({scope:'local'});
   if(error)throw error;
   // Do not claim success if the client still holds an active session.
   if(await auth.getSession())throw Error('Session remains active');
   leave();
  }catch{
   message.textContent='Log out could not be completed. Your workspace is hidden. Check your connection and try Log Out again.';
   logout.disabled=false;logout.textContent='Log Out';signingOut=false;
  }
 });
 // Clear before the browser can retain a back/forward-cache snapshot.
 window.addEventListener('pagehide',()=>{
  revision++;clearWorkspace();email.textContent='';account.hidden=true;main.hidden=true;
 });
 window.addEventListener('pageshow',event=>{
  if(event.persisted){clearWorkspace();main.hidden=true;location.reload()}
 });
})();
