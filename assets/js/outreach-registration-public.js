(async () => {
 'use strict';
 const root = document.getElementById('outreach-registration-app');
 const el = window.OutreachUI.el;
 const cfg = window.CHAMPION_LIFE_SUPABASE;
 const slugs = new URLSearchParams(location.search).getAll('campaign');
 const [slug] = slugs;
 const minden = slugs.length === 1 && slug === 'minden-2026';
 const huntsville = slugs.length === 1 && slug === 'huntsville-2026';
 const title = document.getElementById('registration-title');
 const logo = document.getElementById('registration-logo');
 const brand = document.getElementById('registration-brand-name');
 const hosted = document.getElementById('registration-hosted-by');
 let token = '', widget;
 if (minden || huntsville) {
  title.textContent = minden ? 'Minden Family Fun Day Registration' : 'Event Registration';
  document.title = title.textContent + ' · Champion Life';
  brand.textContent = 'FREE FAMILY FUN';
  brand.hidden = false;
  logo.src = 'assets/images/logo-gold.png';
  logo.alt = 'Champion Life Church';
  logo.hidden = false;
  hosted.textContent = minden
   ? 'Hosted by Champion Life + Living Word Minden'
   : 'Hosted by Champion Life Church + Cornerstone Word of Life Church';
  hosted.hidden = false;
 }
 if (huntsville) {
  const description = document.getElementById('registration-description');
  description.textContent = 'Bring the whole family for a fun day with music, games, inflatables, giveaways, free bicycles, and free tablets.';
  description.hidden = false;
 }

 try {
  if (!cfg || slugs.length !== 1 || !/^[a-z0-9][a-z0-9-]{2,79}$/.test(slug || '')) throw Error('Registration is not open.');
  const client = window.supabase.createClient(cfg.url, cfg.publishableKey, {
   auth: {persistSession: false, autoRefreshToken: false, detectSessionInUrl: false}
  });
  const {data, error} = await client.rpc('outreach_registration_config', {p_slug: slug});
  if (error || !data || ((minden || huntsville) && data.slug !== slug)) throw Error('Registration is not open.');
  root.replaceChildren();
  if (!minden && !huntsville) {
   const family = !!data.event_profile?.public_name;
   const organization = data.organization_name || data.name;
   title.textContent = family ? 'Event Registration' : data.name;
   brand.textContent = family ? 'FREE FAMILY FUN' : organization + ' · OUTREACH';
   brand.hidden = false;
   if (family || data.logo_asset) {
    logo.src = family ? 'assets/images/logo-gold.png' : data.logo_asset;
    logo.alt = family ? 'Champion Life Church' : organization;
    logo.hidden = false;
   }
   if (family) {
    hosted.textContent = 'Hosted by Champion Life Church + ' + (data.venue?.name || 'our local host church');
    hosted.hidden = false;
   }
  }
 const hero=document.getElementById('registration-event-details');if(hero){hero.replaceChildren();window.OutreachRegistrationForm.eventDetails(hero,data);if(data.event_profile?.highlights)hero.append(el('p',data.event_profile.highlights,{class:'registration-highlights'}));hero.append(el('p',data.instructions||''));}
 const challenge=el('div',null,{class:'campaign-panel'}),status=el('p','Complete the security check before submitting.');challenge.append(status);root.append(challenge);
 const start=()=>{if(!window.turnstile)return;clearInterval(timer);if(!cfg.outreachSiteKey){status.textContent='Registration security verification is not configured.';return;}widget=window.turnstile.render(challenge,{sitekey:cfg.outreachSiteKey,size:'compact',action:'outreach-registration',callback:t=>{token=t},'expired-callback':()=>{token=''},'error-callback':()=>{token=''}})};const timer=setInterval(start,200);start();setTimeout(()=>clearInterval(timer),10000);
 const householdConsent=minden||(slug==='huntsville-2026'&&data.slug===slug);
 const uncertain='We could not confirm whether your registration was saved. Keep this page open and your information unchanged, complete a fresh security check, and submit again to safely check the same registration.';
 const rejection=status=>status===429?'Too many attempts were received. Keep this page open, wait at least one minute, then complete a fresh security check and retry.':status===400?'Registration was not accepted. Complete a fresh security check, then review your contact details, each attendee’s age and guardian relationship, and the signer relationship, waiver coverage, acknowledgments and initials. Prize preference is optional.':status===403?'This page could not submit securely. Open the registration link from sowgo.org/register and complete its security check.':status>=500?uncertain:'Registration could not be accepted from this page. Keep your information here and contact the event team for help.';
 window.OutreachRegistrationForm.mount(root,data,async payload=>{if(!token)throw Object.assign(Error('Complete the security check first.'),{definitive:true});let response;try{
  try{response=await fetch(cfg.url+'/functions/v1/outreach-registration-submit',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({slug,payload,turnstile_token:token}),signal:AbortSignal.timeout(20000)});}catch(e){if(householdConsent)throw Error(uncertain);throw e;}
  let result;try{result=await response.json();}catch(e){if(householdConsent)throw Error(uncertain);throw e;}
  if(!response.ok||result?.accepted!==true)throw Object.assign(Error(householdConsent?rejection(response.status):result?.message||'Unable to register. Review the household and retry.'),{definitive:result?.accepted===false&&response.status<500&&(!householdConsent||response.status>=400)});
  if(householdConsent&&(!/^R-[A-F0-9]{16}$/.test(result.reference)||!Number.isInteger(result.attendee_count)||result.attendee_count!==payload.attendees.length))throw Error(uncertain);
  if(widget!==undefined){window.turnstile.remove(widget);widget=undefined;}window.OutreachRegistrationForm.confirmation(root,data,result,payload);
 }finally{token='';if(widget!==undefined)window.turnstile.reset(widget)}});
 }catch(e){root.replaceChildren(el('p',e.message,{role:'alert',class:'registration-message'}))}
})();
