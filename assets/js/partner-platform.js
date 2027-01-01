const main = document.querySelector('#account-workspace');
const auth = window.ChampionLifeAuth;
const access = window.PartnerPlatformAccess;
const views = { courses: 'Courses', watch: 'Watch Live', giving: 'Give' };
let activeRequest;
let activeUser;

function element(tag, text = '', attributes = {}) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value);
  return node;
}

function unavailable() {
  document.title = 'Page unavailable';
  main.style.removeProperty('--tenant-accent');
  main.replaceChildren(element('h1', 'Page unavailable'));
}

function chooseOrganization(organizations, view) {
  document.title = 'Partner Platform';
  const list = element('ul', '', { class: 'partner-organizations' });
  for (const organization of organizations) {
    const item = element('li');
    item.append(element('a', organization.name, { href: access.url(view, organization.id) }));
    list.append(item);
  }
  main.replaceChildren(element('h1', 'Partner Platform'), element('p', 'Choose your organization.'), list);
}

function renderWorkspace(organization, view, multiple) {
  document.title = `${organization.name} · Partner Platform`;
  if (/^#[0-9a-f]{6}$/i.test(organization.accent || '')) {
    main.style.setProperty('--tenant-accent', organization.accent);
  }
  const nav = element('nav', '', { 'aria-label': 'Partner Platform' });
  const orgId = multiple ? organization.id : '';
  for (const [key, label] of Object.entries(views)) {
    const linkLabel = key === 'giving' ? organization.giving?.label || label : label;
    const link = element('a', linkLabel, { href: access.url(key, orgId) });
    if (view === key) link.setAttribute('aria-current', 'page');
    nav.append(link);
  }
  const header = element('header', '', { class: 'partner-header' });
  const account = element('div', '', { class: 'partner-account' });
  account.append(element('p', organization.name, { class: 'partner-tenant' }));
  const signOut = element('button', 'Sign out', { type: 'button' });
  signOut.addEventListener('click', async () => {
    activeRequest?.abort();
    unavailable();
    try { await auth.signOut(); } catch { /* Keep the workspace closed. */ }
  });
  if (multiple) account.append(element('a', 'Switch organization', { href: access.url(view) }));
  account.append(window.MyContact.button(activeUser, organization.slug), signOut);
  header.append(account, element('h1', 'Partner Platform'), nav);
  const section = element('section', '', { class: 'partner-section', 'aria-label': views[view] });
  main.replaceChildren(header, section);
  return section;
}

function renderGiving(section, giving) {
  section.append(element('h2', giving?.label || 'Give'));
  if (giving?.href === '/giving-portal.html' || /^https:\/\/www\.community\.givehub\.com\/(give\/\d+|forms\/[A-Za-z0-9_-]+)$/.test(giving?.href || '')) {
    section.append(element('a', 'Continue to giving', { class: 'partner-action', href: giving.href }));
  } else {
    section.append(element('p', 'Online giving is unavailable for this organization.'));
  }
}

async function update() {
  activeRequest?.abort();
  const controller = new AbortController();
  activeRequest = controller;
  const { signal } = controller;
  const params = new URLSearchParams(location.search);
  const view = params.get('view') || 'courses';
  const orgId = params.get('organization');
  if (!Object.hasOwn(views, view) || params.getAll('view').length > 1 || params.getAll('organization').length > 1) {
    unavailable();
    return;
  }
  let section;
  try {
    const context = await access?.context(auth);
    if (signal.aborted) return;
    if (!context) return unavailable();
    const { organizations, userId } = context;
    activeUser = userId;
    main.style.removeProperty('--tenant-accent');
    if (orgId === null && organizations.length > 1) return chooseOrganization(organizations, view);
    const organization = orgId === null ? organizations[0] : organizations.find(org => org.id === orgId);
    if (!organization) return unavailable();
    section = renderWorkspace(organization, view, organizations.length > 1);
    if (view === 'giving') {
      renderGiving(section, organization.giving);
    } else if (view === 'watch') {
      const { mountPartnerWatch } = await import('/worship/watch.mjs');
      if (!signal.aborted) await mountPartnerWatch(section, organization, {
        shareURL: access.url('watch', orgId), givingURL: organization.giving ? access.url('giving', orgId) : '', signal
      });
    } else {
      const { mountPartnerCourses } = await import('/assets/js/partner-courses.js');
      if (!signal.aborted) await mountPartnerCourses(section, { client: auth.client, organization, userId, signal });
    }
  } catch {
    if (signal.aborted) return;
    if (!section) return unavailable();
    section.replaceChildren(element('p', `${views[view]} is temporarily unavailable.`, { role: 'status' }));
  }
}

auth?.client.auth.onAuthStateChange((event, session) => {
  if (event === 'SIGNED_OUT') {
    activeUser = null;
    activeRequest?.abort();
    unavailable();
  } else if (event === 'SIGNED_IN' && activeUser !== session?.user?.id) {
    activeUser = session?.user?.id;
    activeRequest?.abort();
    main.replaceChildren(element('p', 'Checking access…', { role: 'status' }));
    setTimeout(update, 0);
  } else if (event === 'USER_UPDATED') {
    setTimeout(update, 0);
  }
});
window.addEventListener('pagehide', () => {
  activeRequest?.abort();
  unavailable();
});
window.addEventListener('pageshow', event => { if (event.persisted) void update(); });
void update();
