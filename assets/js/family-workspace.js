(() => {
  const nav = document.querySelector('[data-family-workspace]');
  const auth = window.ChampionLifeAuth;
  if (!nav || !auth) return;

  let revision = 0;

  function clear() {
    revision += 1;
    nav.hidden = true;
    nav.replaceChildren();
  }

  async function refresh() {
    clear();
    const request = revision;
    try {
      const { user } = await auth.getSession() || {};
      if (!user || user.is_anonymous || request !== revision) return;
      const { data, error } = await auth.client.rpc('family_hub_access', { p_organization: 'champion-life' });
      const current = await auth.getSession();
      if (error || data !== true || current?.user?.id !== user.id || request !== revision) return;

      const views = [['my-discipleship.html', 'Individual account'], ['family-hub.html', 'Family Hub']];
      for (const [path, label] of views) {
        const link = document.createElement('a');
        link.href = '/' + path;
        link.textContent = label;
        if (location.pathname === '/' + path) link.setAttribute('aria-current', 'page');
        nav.append(link);
      }
      nav.hidden = false;
    } catch {
      // The switcher stays hidden if eligibility cannot be verified.
    }
  }

  window.addEventListener('pagehide', clear);
  window.addEventListener('pageshow', event => {
    if (event.persisted) void refresh();
  });
  auth.client.auth.onAuthStateChange(event => {
    if (event === 'SIGNED_OUT') clear();
    else if (event !== 'INITIAL_SESSION') {
      clear();
      setTimeout(refresh, 0);
    }
  });
  void refresh();
})();
