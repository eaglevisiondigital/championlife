(() => {
  'use strict';

  const route = '/tenant-owner-invite.html';
  const tokenStorage = 'global-propel-owner-invitation';
  const tokenPattern = /^[a-f0-9]{64}$/;
  const uuidPattern = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
  const auth = window.CHAMPION_LIFE_SUPABASE?.tenantPreview === true && window.ChampionLifeAuth?.client;
  const element = name => document.getElementById('tenant-' + name);
  const title = element('title');
  const status = element('status');
  const signIn = element('sign-in');
  const invitation = element('invitation');
  const settings = element('settings');
  const accept = element('accept');
  const switchAccount = element('switch');
  const save = element('save');
  const name = element('name');
  const color = element('color');
  const givingLabel = element('giving-label');
  const people = element('people');

  const query = new URLSearchParams(location.search);
  let organization = query.get('organization');
  organization = query.getAll('organization').length === 1 && uuidPattern.test(organization)
    ? organization.toLowerCase() : null;

  let token;
  let tokenCanSurviveSignIn = false;
  if (location.hash) {
    // Capture the fragment before navigating and keep it out of all login URLs.
    const match = /^#token=([a-f0-9]{64})$/.exec(location.hash);
    history.replaceState(null, '', organization ? settingsPath(organization) : route);
    try { sessionStorage.removeItem(tokenStorage); } catch (_) {}
    if (match && !organization) {
      token = match[1];
      try {
        sessionStorage.setItem(tokenStorage, token);
        tokenCanSurviveSignIn = true;
      } catch (_) {}
    }
  } else if (!organization) {
    try {
      const stored = sessionStorage.getItem(tokenStorage);
      if (tokenPattern.test(stored)) {
        token = stored;
        tokenCanSurviveSignIn = true;
      }
    } catch (_) {}
  }

  let userId = null;
  let revision = null;
  let viewVersion = 0;

  function settingsPath(id) {
    return route + '?' + new URLSearchParams({ organization: id });
  }

  function hideSettings() {
    settings.hidden = true;
    settings.reset();
    people.removeAttribute('href');
    revision = null;
    title.textContent = 'Organization setup';
  }

  function renderSettings(data) {
    if (data?.organization_id !== organization || data.payments_enabled !== false || typeof data.can_manage !== 'boolean') {
      throw new Error('Invalid tenant configuration');
    }
    title.textContent = data.name;
    name.value = data.name;
    color.value = data.brand_color;
    givingLabel.value = data.giving_label;
    name.readOnly = !data.can_manage;
    color.disabled = !data.can_manage;
    givingLabel.readOnly = !data.can_manage;
    save.hidden = !data.can_manage;
    people.href = '/staff-people.html?' + new URLSearchParams({ org: organization });
    revision = data.revision;
    settings.hidden = false;
  }

  async function loadSettings() {
    const version = viewVersion;
    const { data, error } = await auth.rpc('tenant_configuration', { p_org: organization });
    if (version !== viewVersion) return;
    if (error) throw error;
    renderSettings(data);
  }

  function showSignIn() {
    invitation.hidden = true;
    hideSettings();
    switchAccount.hidden = true;
    element('email').textContent = '';
    const next = organization ? settingsPath(organization) : route;
    signIn.href = '/discipleship-login.html?' + new URLSearchParams({ next });
    signIn.hidden = false;
    status.textContent = token && !tokenCanSurviveSignIn
      ? 'Open sign-in in a new tab. Return to this tab to accept the invitation.'
      : 'Sign in with your verified email to continue.';
    if (token && !tokenCanSurviveSignIn) {
      signIn.target = '_blank';
      signIn.rel = 'noopener noreferrer';
    } else {
      signIn.removeAttribute('target');
      signIn.removeAttribute('rel');
    }
  }

  async function checkAccess() {
    const version = ++viewVersion;
    try {
      const { data, error } = await auth.auth.getUser();
      if (version !== viewVersion) return;
      if (error && error.name !== 'AuthSessionMissingError') throw error;
      if (!data?.user) {
        showSignIn();
        return;
      }
      userId = data.user.id;
      signIn.hidden = true;
      switchAccount.hidden = false;
      if (organization) {
        await loadSettings();
      } else {
        element('email').textContent = data.user.email || '';
        invitation.hidden = false;
      }
      if (version === viewVersion) status.textContent = '';
    } catch (_) {
      if (version === viewVersion) status.textContent = 'Organization access is unavailable. Check your account and try again.';
    }
  }

  if (!token && !organization) {
    status.textContent = 'Open your owner invitation or the settings link from People.';
    return;
  }
  if (!auth) {
    status.textContent = 'This preview has no sign-in connection.';
    return;
  }

  accept.addEventListener('click', async () => {
    const version = viewVersion;
    accept.disabled = true;
    switchAccount.disabled = true;
    try {
      const { data, error } = await auth.rpc('claim_tenant_owner', { p_token: token });
      if (version !== viewVersion) return;
      if (error || !uuidPattern.test(data?.organization_id)) {
        status.textContent = 'This invitation is unavailable for the signed-in account.';
        return;
      }
      token = null;
      try { sessionStorage.removeItem(tokenStorage); } catch (_) {}
      organization = data.organization_id.toLowerCase();
      history.replaceState(null, '', settingsPath(organization));
      invitation.hidden = true;
      element('email').textContent = '';
      status.textContent = 'Invitation accepted.';
      await loadSettings();
    } catch (_) {
      if (version === viewVersion) status.textContent = organization
        ? 'Invitation accepted. Reload to open organization settings.'
        : 'The invitation could not be checked. Try again.';
    } finally {
      accept.disabled = false;
      switchAccount.disabled = false;
    }
  });

  switchAccount.addEventListener('click', async () => {
    switchAccount.disabled = true;
    accept.disabled = true;
    try {
      const { error } = await auth.auth.signOut({ scope: 'local' });
      if (error) throw error;
      status.textContent = '';
      await checkAccess();
    } catch (_) {
      status.textContent = 'Could not switch accounts. Try again.';
    } finally {
      switchAccount.disabled = false;
      accept.disabled = false;
    }
  });

  settings.addEventListener('submit', async event => {
    event.preventDefault();
    const version = viewVersion;
    if (settings.hidden || revision === null || save.disabled || save.hidden) return;
    save.disabled = true;
    try {
      const { data, error } = await auth.rpc('tenant_configuration', {
        p_org: organization,
        p_changes: { name: name.value.trim(), brand_color: color.value, giving_label: givingLabel.value.trim() },
        p_revision: revision
      });
      if (version !== viewVersion) return;
      if (error) throw error;
      renderSettings(data);
      status.textContent = 'Settings saved.';
    } catch (error) {
      if (version !== viewVersion) return;
      if (error.code === '42501') hideSettings();
      status.textContent = error.code === '40001' ? 'Settings changed. Reload and try again.' : 'Settings could not be saved.';
    } finally {
      save.disabled = false;
    }
  });

  auth.auth.onAuthStateChange((event, session) => {
    const nextId = session?.user?.id || null;
    if (event === 'INITIAL_SESSION' || userId === nextId) return;
    userId = nextId;
    viewVersion++;
    invitation.hidden = true;
    element('email').textContent = '';
    hideSettings();
    switchAccount.hidden = true;
    setTimeout(checkAccess, 0);
  });
  window.addEventListener('pagehide', () => {
    viewVersion++;
    invitation.hidden = true;
    element('email').textContent = '';
    hideSettings();
    switchAccount.hidden = true;
  });
  window.addEventListener('pageshow', event => { if (event.persisted) checkAccess(); });
  checkAccess();
})();
