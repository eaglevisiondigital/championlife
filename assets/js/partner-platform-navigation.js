(() => {
  const nav = document.querySelector('[data-partner-navigation]');
  const auth = window.ChampionLifeAuth;
  const access = window.PartnerPlatformAccess;
  if (!nav || !auth || !access) return;

  let revision = 0;
  function clear() {
    revision++;
    nav.hidden = true;
    nav.replaceChildren();
  }
  async function update() {
    clear();
    const request = revision;
    try {
      const context = await access.context(auth);
      if (request !== revision || !context) return;
      // A Family Hub opened for a specific tenant must not advertise a
      // different tenant's membership, even when the same user belongs to both.
      const scopes = new URLSearchParams(location.search).getAll('organization');
      if (scopes.length > 1) return;
      const scope = scopes[0] ?? window.CHAMPION_LIFE_SUPABASE?.tenantAccountSlug;
      const { organizations } = context;
      const organization = scope == null
        ? (organizations.length === 1 ? organizations[0] : null)
        : organizations.find(org => org.id === scope || org.slug === scope);
      if (scope != null && !organization) return;
      const link = document.createElement('a');
      link.href = access.url('', organization?.id);
      link.textContent = 'Partner Platform';
      link.className = 'family-action';
      nav.append(link);
      nav.hidden = false;
    } catch {
      // Leave the participant menu empty until access can be verified.
    }
  }

  document.addEventListener('visibilitychange', () => { if (!document.hidden) void update(); });
  document.getElementById('family-refresh')?.addEventListener('click', update);
  window.addEventListener('pagehide', clear);
  window.addEventListener('pageshow', event => {
    if (event.persisted) void update();
  });
  auth.client.auth.onAuthStateChange(event => {
    if (event === 'SIGNED_OUT') clear();
    else if (event !== 'INITIAL_SESSION') setTimeout(update, 0);
  });
  void update();
})();
