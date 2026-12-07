(() => {
  'use strict';

  const auth = window.ChampionLifeAuth;
  const peopleLink = document.getElementById('people-workspace-link');
  if (!peopleLink || !auth?.client || window.CHAMPION_LIFE_SUPABASE?.tenantPreview) return;

  let revision = 0;
  const links = new Set();
  const destinations = [
    ['guest_team_context', 'staff-guests.html', 'Guest Team'],
    ['classroom_checkin_context', 'staff-classroom-check-in.html', 'Classroom Check-In']
  ];

  function clear() {
    revision++;
    for (const link of links) link.remove();
    links.clear();
  }

  async function showForCurrentUser() {
    const current = revision;
    try {
      if (!(await auth.getUser()) || current !== revision) return;
      const access = await Promise.allSettled(destinations.map(([rpc]) => auth.client.rpc(rpc)));
      if (current !== revision || links.size) return;
      const allowed = destinations.flatMap(([, href, label], index) => {
        const result = access[index];
        if (result.status !== 'fulfilled' || result.value.error ||
            !Array.isArray(result.value.data) || !result.value.data.length) return [];
        const link = document.createElement('a');
        link.href = href;
        link.textContent = label;
        links.add(link);
        return [link];
      });
      peopleLink.after(...allowed);
    } catch { /* The server must confirm access before the link is displayed. */ }
  }

  auth.client.auth.onAuthStateChange((_event, session) => {
    clear();
    const current = revision;
    if (session?.user) setTimeout(() => {
      if (current === revision) void showForCurrentUser();
    }, 0);
  });
  document.getElementById('staff-logout')?.addEventListener('click', clear);
  window.addEventListener('pagehide', clear);
  void showForCurrentUser();
})();
