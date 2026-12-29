// Only emitted on the isolated intake preview and loopback tenant builds.
// Resolve the path against the signed-in user's grants, never a default tenant.
const workspace = document.querySelector('#account-workspace');
const auth = window.ChampionLifeAuth;
const access = window.PartnerPlatformAccess;

async function enter() {
  const match = /^\/tenants\/([a-z0-9-]+)\/partner-platform(?:\.html)?\/?$/.exec(location.pathname);
  const params = new URLSearchParams(location.search);
  const view = params.get('view') ?? 'courses';
  if (!match || !auth || !access || !['courses', 'watch', 'giving'].includes(view) ||
      [...params.keys()].some(key => !['view', 'organization'].includes(key) || params.getAll(key).length !== 1)) {
    throw Error();
  }
  if (!await auth.getSession()) {
    const next = location.pathname + location.search;
    location.replace('/account/champion-life/sign-in?' + new URLSearchParams({ next }));
    return;
  }
  const context = await access.context(auth);
  const matches = context?.organizations.filter(org => org.slug === match[1]);
  if (matches?.length !== 1 || !matches[0].id ||
      (params.has('organization') && params.get('organization') !== matches[0].id)) throw Error();

  // The destination rechecks authorization on load and on session changes.
  location.replace(access.url(view, matches[0].id));
}

enter().catch(() => {
  document.title = 'Page unavailable';
  const heading = document.createElement('h1');
  heading.textContent = document.title;
  workspace.replaceChildren(heading);
});
