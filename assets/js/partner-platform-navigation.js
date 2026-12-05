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
      const link = document.createElement('a');
      link.href = access.url();
      link.textContent = 'Partner Platform';
      link.className = 'family-action';
      nav.append(link);
      nav.hidden = false;
    } catch {
      // Leave the participant menu empty until access can be verified.
    }
  }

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
