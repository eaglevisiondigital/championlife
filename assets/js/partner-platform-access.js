(() => {
  const path = '/partner-platform.html';

  function url(view = '', organizationId = '') {
    const params = new URLSearchParams();
    if (view) params.set('view', view);
    if (organizationId) params.set('organization', organizationId);
    return params.size ? `${path}?${params}` : path;
  }

  async function context(auth) {
    const session = await auth?.getSession();
    if (!session?.user || session.user.is_anonymous) return null;
    const { data, error } = await auth.client.rpc('partner_platform_context');
    if (error || !Array.isArray(data) || data.length === 0) return null;
    if ((await auth.getSession())?.user?.id !== session.user.id) return null;
    return { userId: session.user.id, organizations: data };
  }

  window.PartnerPlatformAccess = { context, url };
})();
