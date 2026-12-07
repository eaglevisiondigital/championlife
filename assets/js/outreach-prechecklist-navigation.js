(() => {
  'use strict';

  const auth = window.ChampionLifeAuth;
  const registration = document.querySelector('.campaign-sidebar nav a[href="staff-outreach-registration.html"]');
  if (!auth?.client?.auth || !registration) return;

  const campaignId = new URLSearchParams(location.search).get('campaign')?.toLowerCase();
  const link = document.createElement('a');
  link.textContent = 'Pre-Checklist Submissions';
  const setup = document.createElement('a');
  setup.textContent = 'Configure Pre-Checklist';
  let generation = 0;
  let signingOut = false;

  function clear() {
    generation++;
    link.remove();
    setup.remove();
  }

  async function refresh() {
    if (signingOut) return;
    clear();
    const version = generation;
    try {
      const user = await auth.getUser();
      if (version !== generation || !user || user.is_anonymous) return;
      const workspaceResult = auth.client.rpc('outreach_prechecklist_workspace', {p_action:'campaigns'});
      const setupResult = campaignId && /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/.test(campaignId)
        ? auth.client.rpc('outreach_prechecklist_setup', {p_action:'get',p_campaign:campaignId,p_payload:{}})
        : undefined;
      const [workspace, configuration] = await Promise.allSettled([workspaceResult, setupResult]);
      if (version !== generation) return;
      const result = workspace.value;
      if (!result?.error && Array.isArray(result?.data?.campaigns)) {
        const matches = result.data.campaigns.filter(campaign => !campaignId || campaign.id === campaignId);
        if (matches.length) {
          const query = matches.length === 1 ? '?campaign=' + encodeURIComponent(matches[0].id) : '';
          link.href = '/staff-outreach-prechecklist.html' + query;
          registration.after(link);
        }
      }
      if (!configuration.value?.error && typeof configuration.value?.data?.name === 'string' && Object.hasOwn(configuration.value.data, 'instance')) {
        setup.href = '/staff-outreach-prechecklist.html?' + new URLSearchParams({campaign:campaignId, setup:'1'});
        (link.isConnected ? link : registration).after(setup);
      }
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
