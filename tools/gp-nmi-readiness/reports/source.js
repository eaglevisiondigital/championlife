// Isolated finance session for preview 237 only. Permissions are checked by
// the server for every report request. A successful login grants no role.
(() => {
  'use strict';
  const project = 'https://rypmibgtfdynbxcrdtvc.supabase.co';
  const origin = 'https://deploy-preview-237--championlifechurch.netlify.app';
  const cfg = window.CHAMPION_LIFE_SUPABASE;
  const login = '/staff-giving-sign-in.html';
  const storageKey = 'gp-237-finance';
  const byId = id => document.getElementById(id);
  const form = byId('staff-login');
  const status = byId('login-status');
  const logout = byId('staff-logout');
  const link = byId('staff-login-link');
  const unavailable = 'Staff sign-in is unavailable. Check the TEST preview and reload this page.';
  const pinned = () => location.origin === origin && cfg?.url === project &&
    /^sb_publishable_[a-zA-Z0-9_-]+$/.test(cfg.publishableKey);
  let client, leaving = false;
  try {
    if (!pinned()) throw Error();
    client = window.supabase.createClient(project, cfg.publishableKey, {
      auth: {storage: sessionStorage, storageKey, persistSession: true,
        detectSessionInUrl: false, autoRefreshToken: false}
    });
  } catch {
    if (status) status.textContent = unavailable;
    if (link && pinned()) link.hidden = false;
    return;
  }

  const signedIn = async () => {
    if (!pinned() || leaving) return false;
    const {data, error} = await client.auth.getSession();
    const ok = !error && !!data?.session?.user && !leaving;
    logout.hidden = !ok;
    if (link) link.hidden = ok;
    return ok;
  };

  const clearReport = () => {
    const report = byId('report');
    if (report) report.hidden = true;
    const button = byId('export');
    if (button) button.disabled = true;
    byId('grid')?.replaceChildren();
  };
  window.addEventListener('pagehide', clearReport);
  window.addEventListener('pageshow', e => { if (e.persisted) location.reload(); });

  logout.onclick = async () => {
    leaving = true;
    logout.disabled = true;
    clearReport();
    let failed = false;
    try {
      const {error} = await client.auth.signOut({scope:'local'});
      failed = !!error;
    } catch { failed = true; }
    // A failed remote logout must not leave the report accessible in this tab.
    sessionStorage.removeItem(storageKey);
    location.replace(login + (failed ? '?logout=incomplete' : ''));
  };

  window.readGivingReport = async () => {
    if (!await signedIn()) throw Error('Sign in to the TEST staff workspace.');
    const {data, error} = await client.rpc('gp_test_giving_report');
    if (leaving || error || data?.merchant !== '1376550' || data.sandbox !== true)
      throw Error('The TEST finance report is unavailable.');
    return data;
  };

  if (!form) return;
  const password = byId('staff-password');
  const busy = flag => { for (const field of form.elements) field.disabled = flag; };
  form.onsubmit = async event => {
    event.preventDefault();
    if (!pinned() || password.disabled || leaving) return;
    busy(true);
    status.textContent = 'Signing in…';
    try {
      const {data, error} = await client.auth.signInWithPassword({
        email:byId('staff-email').value.trim(), password:password.value
      });
      if (error || !data?.session?.user) throw Error();
      location.replace('/staff-giving-reports.html');
    } catch {
      status.textContent = 'Sign-in failed. Check your TEST staff email and password.';
      busy(false);
      password.focus();
    } finally { password.value = ''; }
  };
  signedIn().then(ok => {
    form.hidden = ok;
    byId('open-report').hidden = !ok;
    status.textContent = ok ? 'You are signed in to this TEST workspace.' :
      location.search === '?logout=incomplete' ? 'This tab was cleared. Server sign-out could not be confirmed.' : '';
    if (!ok) busy(false);
  }).catch(() => { status.textContent = unavailable; });
})();
