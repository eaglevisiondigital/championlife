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
  const { node, icon } = sections;
  const query = new URLSearchParams(location.search);
  const groups = [
    { id: 'church', icon: 'home', label: 'Church', title: 'Staff Home', href: sections.home,
      brand: 'church', ids: ['people', 'dream', 'serve', 'guests'] },
    { id: 'outreach', icon: 'partners', label: 'Outreach', title: 'Outreach', href: sections.home + '?section=outreach',
      brand: 'sowgo', ids: ['registration', 'volunteers', 'financial', 'partners'] },
    { id: 'kids', icon: 'classroom', label: 'Kids', title: 'Champion Kids', href: sections.home + '?section=kids',
      brand: 'kids', ids: ['classroom', 'manage', 'teachers'] },
  ];
  const shorts = {
    people: 'People', registration: 'Registration', volunteers: 'Volunteers', financial: 'Financial',
    partners: 'Partners', classroom: 'Check-In', manage: 'Classrooms', teachers: 'Teachers', guests: 'Guest Team'
  };

  function destinations(links) {
    const items = links.filter(item => item.id !== 'classroom');
    const rooms = links.find(item => item.id === 'classroom');
    if (rooms) {
      if (rooms.stationIds.length) items.push(rooms);
      if (rooms.adminIds.length) items.push({
        id: 'manage', icon: 'classroom', label: 'Manage classrooms',
        href: rooms.href + '?' + new URLSearchParams({ view: 'manage', organization: rooms.adminIds[0] }),
        description: 'Manage campuses, rooms, stations and sessions.'
      });
      if (rooms.teacherIds.length) items.push({
        id: 'teachers', icon: 'dream', label: 'My classrooms', href: rooms.href + '?teacher=1',
        description: 'Open your assigned rosters, lessons and activities.'
      });
    }
    return items.map(item => ({ ...item, short: shorts[item.id] }));
  }

  // Keep page-local mounts for the existing organization and campaign controllers.
  const legacy = shell.querySelector('aside');
  if (legacy) legacy.hidden = true;
  if (page === 'staff-outreach-registration') {
    const tools = legacy.querySelector('nav');
    for (const link of tools.querySelectorAll('a')) {
      if (link.hasAttribute('aria-current') || /^\/staff-people(?:\.html)?\/?$/.test(link.pathname)) link.hidden = true;
    }
    tools.className = 'staff-campaign-tools';
    tools.setAttribute('aria-label', 'Campaign tools');
    shell.querySelector('main').before(tools);
  }

  const header = shell.querySelector('.staff-topbar') || node('header', '', { class: 'staff-topbar' });
  if (!header.isConnected) shell.querySelector('.staff-body').prepend(header);
  const identity = node('div', '', { class: 'portal-identity' });
  header.prepend(identity);
  shell.classList.add('portal-shell');
  const tiles = document.getElementById('staff-tiles');
  const form = document.getElementById('staff-preference');
  const status = document.getElementById('staff-home-status');
  const picker = document.getElementById('staff-start');
  const saved = document.getElementById('staff-save-status');
  let revision = 0;
  let account;
  let panels = [];
  let stopBranding;
  // The page controllers can mount their fields before or after the shell.
  // Observe only the workspace root. Contact rows never choose the brand.
  function followWorkspaceBrand(links, brand) {
    const people = document.getElementById('outreach-people');
    const root = people || document.getElementById('outreach-registration-staff');
    if (!root) return;
    const sowgoId = links.find(item => item.id === 'people')?.sowgoId;
    function sync() {
      if (people) {
        const selected = people.querySelector('.staff-organization select')?.value;
        const owner = sowgoId && selected === sowgoId ? 'sowgo' : 'church';
        if (document.body.dataset.portalBrand !== owner) {
          document.body.dataset.portalBrand = owner;
          brand.replaceChildren(sections.brandImages(owner));
        }
      } else {
        const logo = root.querySelector('.campaign-denied img');
        if (logo) logo.replaceWith(sections.brandImages('sowgo').firstElementChild);
      }
    }
    const observer = new MutationObserver(sync);
    observer.observe(root, { childList: true });
    people?.addEventListener('change', sync);
    sync();
    return () => {
      observer.disconnect();
      people?.removeEventListener('change', sync);
    };
  }

  function clear() {
    stopBranding?.();
    stopBranding = null;
    revision++;
    account = null;
    identity.replaceChildren();
    for (const panel of panels) panel.remove();
    panels = [];
    tiles?.replaceChildren();
    if (form) {
      picker.replaceChildren();
      form.hidden = true;
    }
  }

  function show(user, links) {
    const items = destinations(links);
    const allowed = groups.filter(group => group.id === 'church' || items.some(item => group.ids.includes(item.id)));
    const area = page.startsWith('staff-outreach-') ? 'outreach' : page.startsWith('staff-classroom-') ? 'kids' : 'church';
    const active = tiles ? allowed.find(group => group.id === query.get('section')) || groups[0]
      : groups.find(group => group.id === area);
    document.body.dataset.portalBrand = active.brand;
    const shortcuts = active.ids.map(id => items.find(item => item.id === id)).filter(Boolean);
    const home = { id: 'home', label: 'Staff Home', href: sections.home };
    const actions = allowed.includes(active) ? [{ ...home, label: 'Home', href: active.href }, ...shortcuts] : [home];
    let current = tiles ? 'home' : parents[page] || links.find(item => item.href.split('?')[0] === '/' + page + '.html')?.id;
    if (page === 'staff-guests' && !links.some(item => item.id === 'guests')) current = 'people';
    if (area === 'kids' && !tiles) {
      if (page === 'staff-classroom-import' || query.get('view') === 'manage') current = 'manage';
      else if (query.has('teacher') || !shortcuts.some(item => item.id === 'classroom')) current = 'teachers';
    }
    const nav = sections.navigation({ groups: allowed, active, actions, current, prefix: 'staff' });
    panels = nav.panels;
    const brand = node('a', '', { href: actions[0].href, 'aria-label': active.label + ' home' });
    brand.append(sections.brandImages(active.brand));
    identity.append(nav.menu, brand);
    stopBranding = followWorkspaceBrand(links, brand);
    const footer = node('div', '', { class: 'staff-sidebar-footer' });
    const credit = node('a', '', { class: 'staff-propel-credit', href: 'https://kingdompropel.com/',
      target: '_blank', rel: 'noopener noreferrer', 'aria-label': 'Powered by Kingdom Propel (opens in new tab)' });
    credit.append(node('span', 'Powered by'), node('img', '', { src: '/assets/images/propel-logo-header-transparent.png', alt: 'Propel by Eagle Vision' }));
    footer.append(node('a', 'Member Home', { href: '/account/champion-life/home' }), credit);
    nav.drawer.append(footer);
    if (page === 'staff-outreach-team-travel' && !allowed.includes(active)) {
      nav.links.append(node('strong', 'Team & Travel', { 'aria-current': 'page' }));
    }
    shell.append(...panels);
    if (!tiles) return;
    document.title = active.title + ' · Staff Portal';
    document.querySelector('.staff-home h1').textContent = active.title;
    status.textContent = shortcuts.length ? 'Choose a task.' : links.length ? 'Open Menu to choose a section.' : 'No staff sections are available for this account.';
    for (const item of shortcuts) {
      const tile = node('a', '', { href: item.href, class: 'staff-tile' });
      tile.append(icon(item.icon || item.id), node('strong', item.label), node('span', item.description));
      tiles.append(tile);
    }
    if (!links.length) {
      tiles.append(node('a', 'Open Member Home', { href: '/account/champion-life/home' }));
      return;
    }
    for (const item of [home, ...links]) picker.add(new Option(item.label, item.id));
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
