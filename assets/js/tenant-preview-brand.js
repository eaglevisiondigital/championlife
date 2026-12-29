// This preview-only label is a sign-in hint. Access is resolved by the Partner RPC.
(() => {
  const routing = window.ChampionLifeTenantAccount;
  if (!routing || routing.forwarding || routing.isSowGo()) return;
  const returns = new URLSearchParams(location.search).getAll('next');
  if (returns.length !== 1) return;
  const next = new URL(routing.sanitizeNext(returns[0]), location.origin);
  const route = /^\/tenants\/(lockliel|remnant-nation)\/partner-platform(?:\.html)?\/?$/.exec(next.pathname);
  const shared = /^\/(?:tenant-intake|staff-people)(?:\.html)?$/.test(next.pathname);
  if (!route && !shared) return;

  const accents = JSON.parse(document.documentElement.dataset.partnerPreview || '{}');
  const accent = shared ? '#007bff' : accents[route[1]];
  if (!accent) return;
  const name = shared ? 'Global Propel' : route[1] === 'lockliel' ? 'LOCKLIEL' : 'Remnant Nation';
  const logo = document.getElementById('sign-in-logo');
  const header = document.querySelector('.sign-in-header');
  const label = document.createElement('strong');
  label.textContent = name;
  if (route?.[1] === 'lockliel') {
    logo.src = '/assets/images/lockliel-powered-logo.webp';
    logo.alt = '';
    logo.width = 48;
    logo.height = 48;
    logo.style.cssText = 'display:inline-block;width:3rem;vertical-align:middle;margin-right:.75rem';
    logo.after(label);
  } else {
    logo.replaceWith(label);
  }
  header.style.backgroundColor = '#fff';
  header.style.color = '#000';
  document.body.style.setProperty('--sign-in-accent', accent);
  document.body.style.setProperty('--sign-in-background', '#f4f7fb');
  document.title = 'Sign in | ' + name;
})();
