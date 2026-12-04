(() => {
  const nav = document.querySelector('[data-account-navigation]');
  const auth = window.ChampionLifeAuth;
  if (!nav || !auth) return;

  const destinations = [
    { label: 'Children’s Ministry', access: window.ChildrensMinistryAccess },
  ];
  if (nav.hasAttribute('data-partner-navigation')) {
    destinations.unshift({ label: 'Partner Platform', access: window.PartnerPlatformAccess });
  }

  let revision = 0;
  function clear() {
    nav.hidden = true;
    nav.replaceChildren();
    return ++revision;
  }
  async function addLink({ label, access }, request) {
    try {
      const context = await access?.context(auth);
      if (request !== revision || !context) return;
      const link = document.createElement('a');
      link.href = access.url();
      link.textContent = label;
      link.className = nav.dataset.linkClass;
      nav.append(link);
      nav.hidden = false;
    } catch {
      // Each destination requires its own successful access check.
    }
  }
  function update(request = clear()) {
    if (request !== revision) return;
    for (const destination of destinations) void addLink(destination, request);
  }

  window.addEventListener('pagehide', clear);
  window.addEventListener('pageshow', event => {
    if (event.persisted) update();
  });
  auth.client.auth.onAuthStateChange(event => {
    if (event === 'INITIAL_SESSION') return;
    const request = clear();
    if (event !== 'SIGNED_OUT') setTimeout(() => update(request), 0);
  });
  update();
})();
