// Shared presentation hint only. Never use a shell marker for access or tenant selection.
(() => {
  'use strict';
  const app = new URLSearchParams(location.search).get('app');
  // A non-pilot Family Hub destination uses the shared sign-in without
  // presenting another church's identity while access is being checked.
  const here = new URL(location.href);
  const next = here.searchParams.get('next');
  const target = next?.startsWith('/family-hub.html?') ? new URL(next, here) : here;
  const slug = target.searchParams.get('organization');
  if (target.pathname === '/family-hub.html' && slug && slug !== 'champion-life') {
    document.documentElement.dataset.familyTenant = 'scoped';
    document.addEventListener('DOMContentLoaded', () => {
      document.title = here.pathname === '/family-hub.html' ? 'Family Hub' : 'Sign in';
      document.querySelector('link[rel="icon"]')?.remove();
    }, {once: true});
  }
  const key = 'gp.goodbarber';
  let inShell = app === 'goodbarber';

  // A shell can launch with ?app=goodbarber even when its WebView sends a normal
  // browser UA. Carry that hint through same-tab login redirects without modifying
  // return URLs or sharing state across installations.
  try {
    if (inShell) sessionStorage.setItem(key, '1');
    else if (app === 'web') sessionStorage.removeItem(key);
    else inShell = sessionStorage.getItem(key) === '1';
  } catch { /* Storage is optional in embedded browsers. */ }

  function detect() {
    if (inShell || /\bGoodBarber\b/i.test(navigator.userAgent) || window.GoodBarber || window.goodbarber) {
      document.documentElement.dataset.appShell = 'goodbarber';
    }
  }
  detect();
  // Some wrappers inject their bridge later in the navigation.
  document.addEventListener('DOMContentLoaded', detect, { once: true });
  window.addEventListener('pageshow', detect);
})();
