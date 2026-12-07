(() => {
  'use strict';

  const auth = window.ChampionLifeAuth;
  const peopleLink = document.getElementById('people-workspace-link');
  if (!peopleLink || !auth?.client || window.CHAMPION_LIFE_SUPABASE?.tenantPreview) return;

  let revision = 0;
  let guestLink;

  function clear() {
    revision++;
    guestLink?.remove();
    guestLink = undefined;
  }

  async function showForCurrentUser() {
    const current = revision;
    try {
      if (!(await auth.getUser()) || current !== revision) return;
      const { data, error } = await auth.client.rpc('guest_team_context');
      if (current !== revision || error || !Array.isArray(data) || !data.length) return;
      guestLink = document.createElement('a');
      guestLink.href = 'staff-guests.html';
      guestLink.textContent = 'Guest Team';
      peopleLink.after(guestLink);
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
