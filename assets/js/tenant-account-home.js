(() => {
  const routes = window.ChampionLifeTenantAccount;
  const auth = window.ChampionLifeAuth;
  const status = document.getElementById('account-home-status');
  const signOut = document.getElementById('account-sign-out');

  async function showHome() {
    if (!auth) throw new Error();
    const session = await auth.getSession();
    if (!session?.access_token) return location.replace(routes.signInPath);
    const verification = await auth.client.auth.getUser(session.access_token);
    if (verification.error || verification.data?.user?.id !== session.user?.id ||
        verification.data.user.is_anonymous) {
      await auth.client.auth.signOut({ scope: 'local' });
      return location.replace(routes.signInPath);
    }
    signOut.hidden = false;
    if (window.CHAMPION_LIFE_SUPABASE?.tenantPreview) {
      return location.replace('/staff-people.html');
    }
    const slug = window.CHAMPION_LIFE_SUPABASE?.tenantAccountSlug || 'champion-life';
    const result = await auth.client.rpc('tenant_account_home_access', { p_slug: slug });
    if (result.error || !result.data?.dashboard_ids?.length) {
      status.textContent = 'This account does not have access to Champion Life.';
      return;
    }
    const { initial_dashboard_id: initial, organization_id: organization } = result.data;
    if (initial === 'connect-follow-up' && /^[\da-f-]{36}$/i.test(organization)) {
      return location.replace('/partner-platform.html?' + new URLSearchParams({ organization }));
    }
    status.textContent = 'You’re signed in to Champion Life.';
  }

  signOut.addEventListener('click', async () => {
    signOut.disabled = true;
    try {
      const { error } = await auth.client.auth.signOut({ scope: 'local' });
      if (error) throw error;
      location.replace(routes.signInPath);
    } catch {
      status.textContent = 'Could not sign out. Please try again.';
      signOut.disabled = false;
    }
  });

  showHome().catch(() => { status.textContent = 'Account access could not be checked. Please try again.'; });
})();
