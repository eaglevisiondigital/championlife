(() => {
  const path = '/childrens-ministry';

  function url(organizationId = '', weekId = '') {
    const query = organizationId ? `?${new URLSearchParams({ organization: organizationId })}` : '';
    const hash = weekId ? `#week-${encodeURIComponent(weekId)}` : '';
    return `${path}${query}${hash}`;
  }

  async function context(auth) {
    const { user } = await auth?.getSession() || {};
    if (!user?.id || user.is_anonymous) return null;
    const { data, error } = await auth.client.rpc('childrens_ministry_context');
    if (error || !Array.isArray(data) || !data.length) return null;
    const current = (await auth.getSession())?.user;
    if (current?.id !== user.id || current.is_anonymous) return null;
    return { userId: user.id, organizations: data };
  }

  window.ChildrensMinistryAccess = { context, url };
})();
