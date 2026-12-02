(() => {
  'use strict';

  const auth = window.ChampionLifeAuth;
  const registration = document.querySelector('.campaign-sidebar nav a[href="staff-outreach-registration.html"]');
  if (!auth?.client?.auth || !registration) return;

  const campaignId = new URLSearchParams(location.search).get('campaign')?.toLowerCase();
  const link = document.createElement('a');
  link.textContent = 'Pre-Checklist Submissions';
  let generation = 0;
  let signingOut = false;

  function clear() {
    generation++;
    link.remove();
  }

  async function refresh() {
    if (signingOut) return;
    clear();
    const version = generation;
    try {
      const user = await auth.getUser();
      if (version !== generation || !user || user.is_anonymous) return;
      const {data, error} = await auth.client.rpc('outreach_prechecklist_workspace', {p_action:'campaigns'});
      if (version !== generation || error || !Array.isArray(data?.campaigns)) return;
      const matches = data.campaigns.filter(campaign => !campaignId || campaign.id === campaignId);
      if (!matches.length) return;
      const query = matches.length === 1 ? '?campaign=' + encodeURIComponent(matches[0].id) : '';
      link.href = '/staff-outreach-prechecklist.html' + query;
      registration.after(link);
    } catch {
      // Older backends may lack the RPC. Registration still loads independently.
    }
  }

  auth.client.auth.onAuthStateChange((event, session) => {
    if (event === 'SIGNED_OUT' || !session?.user) clear();
    else if (event === 'SIGNED_IN' || event === 'INITIAL_SESSION') {
      clear();
      setTimeout(refresh, 0);
    }
  });
  document.getElementById('staff-logout')?.addEventListener('click', () => {
    signingOut = true;
    clear();
  });
  window.addEventListener('focus', refresh);
  window.addEventListener('pagehide', clear);
  refresh();
})();
