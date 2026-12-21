(() => {
  'use strict';
  const sections = window.StaffSections;
  const auth = window.ChampionLifeAuth;
  const shell = document.querySelector('.campaign-shell');
  if (!sections || !shell || window.CHAMPION_LIFE_SUPABASE?.tenantPreview) return;

  const page = location.pathname.replace(/^\//, '').replace(/\/$/, '').replace(/\.html$/, '');
  const parents = {
    'staff-classroom-import': 'classroom',
    'staff-member-intake': 'people',
    'staff-serving': 'people',
    'staff-team-serving': 'serve',
    'staff-outreach-campaign-email': 'registration',
    'staff-outreach-prechecklist': 'registration',
    'staff-outreach-team-travel': 'registration',
    'staff-outreach-access': 'volunteers',
    'staff-outreach-partners': new URLSearchParams(location.search).get('view') === 'financial' ? 'financial' : 'partners',
  };
  const icons = {
    home: 'M3 10 12 3l9 7v11h-6v-7H9v7H3Z',
    people: 'M3 20v-2a5 5 0 0 1 5-5h2a5 5 0 0 1 5 5v2M9 10a4 4 0 1 0 0-8 4 4 0 0 0 0 8M16 3a4 4 0 0 1 0 7m1 4a5 5 0 0 1 4 5',
    classroom: 'M8 5H4v16h16V5h-4M8 3h8v4H8zM8 14l3 3 5-6',
    registration: 'M4 5h16v5a2 2 0 0 0 0 4v5H4v-5a2 2 0 0 0 0-4zM14 5v2m0 4v2m0 4v2',
    volunteers: 'M12 21 4 13C-2 6 7 0 12 7c5-7 14-1 8 6Z',
    dream: 'M12 6Q8 3 2 5v14q6-2 10 1 4-3 10-1V5q-6-2-10 1v14',
    serve: 'M3 5h18v16H3zM3 10h18M8 3v4m8-4v4M7 15h2m4 0h4',
    financial: 'M3 3v18h18M8 16v-5m5 5V5m5 11V8',
    partners: 'M10 14a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-2 2m3 4a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l2-2',
    guests: 'M3 20a7 7 0 0 1 14 0M10 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8m9-4v6m-3-3h6',
  };

  function node(tag, text, attrs = {}) {
    const item = document.createElement(tag);
    if (text) item.textContent = text;
    for (const [name, value] of Object.entries(attrs)) item.setAttribute(name, value);
    return item;
  }
  function icon(id) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    const path = document.createElementNS(svg.namespaceURI, 'path');
    path.setAttribute('d', icons[id]);
    svg.append(path);
    return svg;
  }

  // Keep page-local mounts for the existing organization and campaign controllers.
  const legacy = shell.querySelector('aside');
  if (legacy) legacy.hidden = true;
  if (page === 'staff-outreach-registration') {
    const tools = legacy.querySelector('nav');
    for (const link of tools.querySelectorAll('a[href="staff-people.html"],[aria-current]')) link.hidden = true;
    tools.className = 'staff-campaign-tools';
    tools.setAttribute('aria-label', 'Campaign tools');
    shell.querySelector('main').before(tools);
  }
  const sidebar = node('aside', null, { class: 'campaign-sidebar staff-sections', 'aria-label': 'Staff navigation' });
  const brand = node('a', null, { class: 'campaign-brand', href: sections.home });
  brand.append(node('img', null, { src: '/assets/images/logo-gold.png', alt: 'Champion Life' }));
  const toggle = node('button', 'Menu', { type: 'button', 'aria-controls': 'staff-links', 'aria-expanded': 'false' });
  const head = node('div', null, { class: 'staff-sections-head' });
  head.append(brand, toggle);
  const nav = node('nav', null, { id: 'staff-links', 'aria-label': 'Staff Workspace' });
  const footer = node('div', null, { class: 'staff-sidebar-footer' });
  const credit = node('a', null, { class: 'staff-propel-credit', href: 'https://kingdompropel.com/',
    target: '_blank', rel: 'noopener noreferrer', 'aria-label': 'Powered by Kingdom Propel (opens in new tab)' });
  credit.append(node('span', 'Powered by'), node('img', null, { src: '/assets/images/propel-logo-header-transparent.png', alt: 'Propel by Eagle Vision' }));
  footer.append(node('a', 'Member Home', { href: '/account/champion-life/home' }), credit);
  sidebar.append(head, nav, footer);
  shell.prepend(sidebar);
  function expand(open) {
    sidebar.classList.toggle('is-open', open);
    toggle.setAttribute('aria-expanded', String(open));
  }
  toggle.onclick = () => expand(!sidebar.classList.contains('is-open'));
  sidebar.addEventListener('keydown', event => {
    if (event.key === 'Escape' && sidebar.classList.contains('is-open')) {
      expand(false);
      toggle.focus();
    }
  });

  const tiles = document.getElementById('staff-tiles');
  const form = document.getElementById('staff-preference');
  const status = document.getElementById('staff-home-status');
  const picker = document.getElementById('staff-start');
  const saved = document.getElementById('staff-save-status');
  let revision = 0;
  let account;
  function clear() {
    revision++;
    account = null;
    nav.replaceChildren();
    tiles?.replaceChildren();
    if (form) {
      picker.replaceChildren();
      form.hidden = true;
    }
  }

  function show(user, links) {
    const home = { id: 'home', label: 'Staff Home', href: sections.home };
    const has = id => links.some(item => item.id === id);
    const parent = page === 'staff-guests' && !has('guests') ? 'people' : parents[page];
    for (const item of [home, ...links]) {
      const link = node('a', null, { href: item.href });
      link.append(icon(item.id), node('span', item.label));
      const current = parent ? item.id === parent : item.href.split('?')[0] === '/' + page + '.html';
      if (current) link.setAttribute('aria-current', 'page');
      nav.append(link);
    }
    // A bookmarked campaign can allow travel without registration. Identify
    // the current page without adding a link to an inaccessible section.
    if (page === 'staff-outreach-team-travel' && !has('registration')) {
      nav.append(node('strong', 'Team & Travel', { 'aria-current': 'page' }));
    }
    if (!tiles) return;
    status.textContent = links.length ? 'Choose a section to get started.' : 'No staff sections are available for this account.';
    if (!links.length) {
      tiles.append(node('a', 'Open Member Home', { href: '/account/champion-life/home' }));
      return;
    }
    picker.add(new Option(home.label, home.id));
    for (const item of links) {
      const tile = node('a', null, { href: item.href, class: 'staff-tile' });
      tile.append(icon(item.id), node('strong', item.label), node('span', item.description));
      tiles.append(tile);
      picker.add(new Option(item.label, item.id));
    }
    const start = user.user_metadata?.[sections.preference];
    picker.value = links.some(item => item.id === start) ? start : home.id;
    form.hidden = false;
  }

  form?.addEventListener('submit', async event => {
    event.preventDefault();
    const version = revision;
    const submit = form.querySelector('button');
    if (!account || submit.disabled) return;
    submit.disabled = picker.disabled = true;
    saved.textContent = 'Saving…';
    try {
      const session = await auth.getSession();
      if (version !== revision || session?.user?.id !== account) return;
      const { data, error } = await auth.client.auth.updateUser({ data: { [sections.preference]: picker.value } });
      if (version !== revision) return;
      if (error || data?.user?.id !== account || data.user.user_metadata?.[sections.preference] !== picker.value) {
        throw Error('Preference was not saved');
      }
      saved.textContent = 'Saved. Your next sign-in will open ' + picker.selectedOptions[0].text + '.';
    } catch {
      if (version === revision) saved.textContent = 'Could not save your start section. Try again.';
    } finally {
      submit.disabled = picker.disabled = false;
    }
  });

  async function load() {
    clear();
    const version = revision;
    try {
      const user = await auth.getUser();
      if (version !== revision) return;
      if (!user) {
        if (document.querySelector('#classroom-sign-in[href="staff-finish-signup.html"]')) return;
        const next = location.pathname + location.search + location.hash;
        location.replace('/account/champion-life/sign-in?' + new URLSearchParams({ next }));
        return;
      }
      if (user.is_anonymous) return;
      account = user.id;
      const links = await sections.available();
      if (version !== revision) return;
      const session = await auth.getSession();
      if (version === revision && session?.user?.id === account) show(user, links);
    } catch {
      if (version === revision && status) status.textContent = 'Staff access could not be checked. Refresh to try again.';
    }
  }

  auth?.client.auth.onAuthStateChange((event, session) => {
    if (event === 'SIGNED_OUT' || (account && session?.user?.id !== account)) clear();
  });
  document.getElementById('staff-logout')?.addEventListener('click', clear);
  window.addEventListener('pagehide', clear);
  window.addEventListener('pageshow', event => { if (event.persisted) void load(); });
  void load();
})();
