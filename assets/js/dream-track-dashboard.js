(() => {
 const root=document.getElementById('dream-dashboard'),T=window.DreamTrack,auth=window.ChampionLifeAuth;if(!root||!T)return;let generation=0,userId=null;
 async function boot() {
  const currentGeneration = ++generation;
  root.replaceChildren();
  try {
   const user = await auth?.getUser();
   if (currentGeneration !== generation) return;
   userId = user?.id;
   if (!user) return;
   const state = await T.rpc('dream_track', {p_action: 'claim_pending', p_data: {}}, user.id);
   if (currentGeneration !== generation) return;
   T.courses(root, state);
   void T.showBadge(root, user.id, () => currentGeneration === generation);
   if (!state.enrolled) {
    root.append(T.el('a', 'Join Dream Track', {href: 'dream-track-access.html', class: 'btn gold'}));
   }
  } catch (_) {
   if (currentGeneration === generation) root.textContent = 'Dream Track is unavailable. Refresh to try again.';
  }
 }
 auth?.client.auth.onAuthStateChange((_e,s)=>{if(s?.user?.id!==userId){generation++;root.replaceChildren();setTimeout(boot,0)}});boot();
})();
