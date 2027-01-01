(() => {
  'use strict';

  const routes = window.ChampionLifeTenantAccount;
  const auth = window.ChampionLifeAuth;
  const api = auth?.client?.auth;
  const config = window.CHAMPION_LIFE_SUPABASE;
  const status = document.getElementById('account-home-status');
  const retry = document.getElementById('account-home-retry');
  const signOut = document.getElementById('account-sign-out');
  const logo = document.getElementById('account-home-logo');
  const switcher = document.getElementById('account-view-switcher');
  const dashboard = document.getElementById('account-dashboard');
  const title = document.getElementById('account-home-title');
  const content = document.getElementById('account-dashboard-content');
  const contact = document.getElementById('account-contact');
  const slug = config?.tenantAccountSlug || 'champion-life';
  const labels = {
    kids: 'Kids',
    church: 'Church',
    'serve-teams': 'Serve Teams',
    'family-hub': 'Family Hub',
    'connect-follow-up': 'Connect & Follow-Up',
    groups: 'Groups',
    'my-account': 'My Account',
  };
  const orgId = /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i;
  let revision = 0;
  let activeUser;
  let access;
  let signingOut = false;
  let partnerOnly = false;

  function node(tag, text) {
    const element = document.createElement(tag);
    if (text) element.textContent = text;
    return element;
  }

  function showStatus(message, canRetry = false) {
    status.textContent = message;
    status.hidden = !message;
    retry.hidden = !canRetry;
  }

  async function cityLinks(client, userId, campaignIds, canRegister, canReadCourse) {
    if (!userId) return [];
    // These IDs map the chooser to published pages. The chooser and the
    // signed-in user's own registrations determine which cities are visible.
    const cities = [
      { name: 'Bessemer', id: '1294a1c6-afeb-4d5f-b149-70f4467fd615', source: 'bessemer_al_2026',
        decision: '/bessemer/#register', book: 'bessemer' },
      { name: 'Huntsville', id: '338d0b6c-596e-43ea-9878-5b9baeb8aa24', source: 'huntsville_al_2026',
        decision: '/huntsville/#register', book: 'huntsville', slug: 'huntsville-2026' },
      { name: 'Minden', id: 'd26b8337-d215-42d3-ac3b-c771f7f07db7', source: 'minden_la_2026',
        decision: '/minden/#mindenDecisionFormCard', book: 'minden', slug: 'minden-2026' },
      { name: 'St Lucia', source: 'st_lucia_2026', decision: '/stlucia/#register' },
      { name: 'St Thomas', id: '8949c6a5-437f-4aee-937c-7d9207e49b89', mission: '/st-thomas/#signup' },
    ];
    async function read(request) {
      try {
        const { data, error } = await request();
        return error ? null : data;
      } catch {
        return null;
      }
    }

    const own = await read(() => client.from('outreach_registrations').select('source').eq('user_id', userId));
    const sources = new Set(Array.isArray(own) ? own.map(row => row?.source) : []);
    const authorized = new Set(Array.isArray(campaignIds) ? campaignIds : []);
    const visible = cities.filter(city => (city.id && authorized.has(city.id)) || (city.source && sources.has(city.source)));
    // The same private book is shared by three cities. Check access once without downloading it.
    const book = visible.some(city => city.book) &&
      read(() => client.storage.from('king-kind-books').exists('king-kind/king-kind-english.pdf'));
    return Promise.all(visible.map(async city => {
      const links = [];
      const add = (label, href) => links.push({ label, href });
      if (city.slug) {
        const config = await read(() => client.rpc('outreach_registration_config', { p_slug: city.slug }));
        if (config?.slug === city.slug) add('Household registration', '/outreach-register.html?campaign=' + city.slug);
      }
      if (city.mission) add('Mission signup', city.mission);
      if (city.decision) add('Decision form', city.decision);
      if (city.book && await book === true) add('Read The King Kind', '/king-kind-reader.html?source=' + city.book);
      if (city.decision && canReadCourse === true) add('Get A Grip on the Basics', '/getting-a-grip-1.html');
      if (canRegister === true && city.id && authorized.has(city.id)) {
        const page = '/staff-outreach-registration.html?campaign=' + city.id;
        if (city.mission) add('Mission signups', page + '#mission-signups');
        else add('Decisions and discipleship', page + '#decisions-discipleship');
      }
      return { name: city.name, links };
    }));
  }

  const ui = window.StaffSections;
  let panels = [];

  function removeMenu() {
    for (const panel of panels) panel.remove();
    panels = [];
    switcher.hidden = true;
    switcher.replaceChildren();
  }

  function closeDashboard() {
    revision++;
    access = null;
    removeMenu();
    dashboard.hidden = true;
    delete dashboard.dataset.dashboard;
    delete document.body.dataset.portalBrand;
    logo.hidden = false;
    title.textContent = 'Home';
    content.replaceChildren();
    contact.replaceChildren();
  }

  async function read(name, params) {
    try {
      const { data, error } = await auth.client.rpc(name, params);
      return error ? null : data;
    } catch {
      return null;
    }
  }

  // Family Hub checks the linked people by ID. The member page never guesses
  // relationships from names, email addresses or the next visible shift.
  async function familyAccess(org) {
    const families = await read('family_hub', { p_organization: org });
    if (!Array.isArray(families)) return {};
    const own = families.filter(h => h?.organization_id === org && Array.isArray(h.members) &&
      h.members.some(m => m.is_viewer === true));
    const schedules = new Map();
    for (const home of own) {
      const viewer = home.members.find(m => m.is_viewer === true);
      for (const entry of viewer.serving || []) {
        if (entry.id && Number.isFinite(Date.parse(entry.starts_at))) schedules.set(entry.id, entry);
      }
    }
    const shifts = [...schedules.values()].sort((a, b) => Date.parse(a.starts_at) - Date.parse(b.starts_at));
    const kids = own.some(home => home.is_family_manager === true &&
      (home.family_hub_eligible === true || home.family_hub_eligible === undefined) &&
      home.members.some(member => member.is_viewer === false && member.relationship === 'child'));
    // A manager's visible child also works on earlier versions of Family Hub.
    const eligible = kids || own.some(home => home.family_hub_eligible === true);
    return { eligible, kids, shifts };
  }

  // The reports page is only published in builds that include the finance module.
  async function hasOverview(data, ids) {
    if (!ids.includes('my-account') || data.finance?.staff !== true || data.features?.finance_overview !== true) return false;
    try {
      const response = await fetch('/staff-giving-overview.html', { method: 'HEAD', credentials: 'omit' });
      return response.ok && response.headers.get('content-type')?.startsWith('text/html');
    } catch {
      return false;
    }
  }

  // Build one allowed list for the drawer, section cards and bottom row.
  function sectionsFor({ data, ids, staff, family, cities, personalSchedule, overview }) {
    const result = [];
    const org = data.organization_id;
    const f = data.features || {};
    const finance = data.finance || {};
    const granted = id => ids.includes(id);
    const scoped = id => staff.find(item => item.id === id && item.organizationIds?.includes(org));
    function section(id, label, icon, brand = 'church') {
      const actions = [];
      result.push({ id, label, icon, brand, actions });
      return (label, href, icon, short, financial) => actions.push({ id: href, label, href, icon, short, financial });
    }
    const member = granted('church') || (granted('my-account') && finance.personal === true);
    const personal = section('church', 'My Champion Life', 'home');
    if (member || granted('my-account')) personal('Profile', '#profile', 'people');
    if (member) {
      if (finance.personal === true) personal('My Giving', '/giving-dashboard.html', 'financial', 'My Giving', 'personal');
      else personal('My Giving', '#my-giving', 'financial');
      personal('My Discipleship', '/my-discipleship.html', 'dream', 'Discipleship');
    }
    if (member || granted('serve-teams')) personal('My Dream Team', personalSchedule && !family.shifts?.length
      ? '/my-serving.html?org=' + org : '#my-schedule', 'serve', 'Dream Team');

    if (granted('family-hub') && family.eligible) {
      const hub = section('family-hub', 'Family Hub', 'people');
      hub('Household', '/family-hub.html#household', 'people');
      hub('Family calendar', '/family-hub.html#calendar', 'serve', 'Calendar');
      hub('Dream Team calendar', '/family-hub.html#dream-team', 'serve', 'Dream Team');
      if (finance.household === true) hub('Household giving', '/family-hub.html', 'financial', 'Giving', 'household');
    }
    const classroom = scoped('classroom');
    const role = granted('kids') && f.classroom_role;
    const station = classroom?.stationIds?.includes(org) || ['admin', 'station', 'allergy_roster'].includes(role);
    const teacher = classroom?.teacherIds?.includes(org);
    if (family.kids || granted('kids') || classroom) {
      const kids = section('kids', 'Kids', 'classroom', 'kids');
      if (family.kids) kids('Family check-in', '/classroom-check-in.html?organization=' + org, 'classroom', 'Check-In');
      kids('Champion Kids information', '/kids.html', 'dream', 'Kids');
    }

    // This grant covers the Youth schedule only. Team names, interests and
    // personal serving entries do not grant access to the team workspace.
    if (staff.some(item => item.id === 'serve' && item.youthOrganizationIds?.includes(org))) {
      const youth = section('youth', 'Youth', 'serve', 'youth');
      youth('Champion Youth schedule', '/staff-team-serving.html?org=' + org + '&team=youth', 'serve', 'Schedule');
    }

    const connect = granted('connect-follow-up');
    const outreach = section('outreach', 'Outreach', 'partners', 'sowgo');
    if (connect && f.sowgo_partner === true) outreach('SowGo Partner Platform', '/partner-platform.html?organization=' + org, 'partners', 'Partners');
    if (cities.length) outreach('City pages', '#cities', 'registration', 'Cities');
    if (connect && f.outreach_registration === true) outreach('Registration & Check-In', '/staff-outreach-registration.html', 'registration', 'Registration');
    if (connect && f.outreach_team_travel === true) outreach('Team & Travel', '/staff-outreach-team-travel.html?choose=campaign', 'people', 'Travel');
    if (connect && f.outreach_volunteers === true) outreach('Volunteer Applications', '/staff-outreach-volunteers.html', 'volunteers', 'Volunteers');
    if (connect) {
      const team = section('connect-follow-up', 'Connect Team', 'guests');
      if (f.follow_up === true) team('People & Follow-Up', '/staff-people.html?org=' + org, 'people', 'Follow-Up');
      if (f.guest_team === true) team('Guest Follow-Up', '/staff-guests.html?org=' + org, 'guests', 'Guests');
    }
    if (scoped('partners')) {
      const care = section('partner-care', 'Partner Care', 'partners');
      care('Outreach Partner Review', '/staff-outreach-partners.html', 'partners', 'Partner Review');
    }
    const reports = section('finance', 'Giving and Finance', 'financial');
    if (overview) {
      reports('Giving Overview', '/staff-giving-overview.html', 'financial', 'Overview', 'staff');
    }
    if ((connect && f.outreach_finance === true) || scoped('financial')) {
      reports('SowGo Financial Review', '/staff-outreach-partners.html?view=financial', 'financial', 'Outreach', 'outreach');
    }
    const work = section('classrooms', 'Kids Check-In and Classrooms', 'classroom', 'kids');
    const checkin = '/staff-classroom-check-in.html?org=' + org;
    if (station) work('Classroom Check-In', checkin, 'classroom', 'Check-In');
    if (classroom?.adminIds?.includes(org) || role === 'admin') work('Manage classrooms', checkin + '&view=manage', 'classroom', 'Classrooms');
    if (teacher) work('Teacher Hub', checkin + '&teacher=1', 'dream', 'Teachers');
    if (scoped('people')) {
      const people = section('people', 'People', 'people');
      people('People & Follow-Up', '/staff-people.html?org=' + org, 'people', 'People');
    }
    if (!result.some(group => group.actions.length) && granted('groups') && data.groups?.length) {
      const groups = section('groups', 'My groups', 'people');
      groups('My groups', '#my-groups', 'people', 'Groups');
    }
    return result.filter(group => group.actions.length);
  }

  function showDetail(id, heading, lines) {
    const panel = node('section');
    panel.id = id;
    panel.tabIndex = -1;
    panel.append(node('h2', heading));
    for (const line of lines) panel.append(node('p', line));
    content.append(panel);
    return panel;
  }

  function renderDetails(active) {
    const { data, family, cities, personalSchedule, email } = access;
    if (active.id === 'groups') showDetail('my-groups', 'My groups', data.groups);
    if (active.id === 'church') {
      if (active.actions.some(item => item.href === '#profile')) {
        const profile = showDetail('profile', 'Profile', ['Signed in as ' + email]);
        profile.append(window.MyContact.button(activeUser, slug));
        if (access.ids.includes('my-account') && access.ids.includes('church')) {
          profile.append(ui.node('a', 'Review my information', { href: '/member-intake.html' }));
        }
      }
      if (active.actions.some(item => item.href === '#my-giving')) {
        showDetail('my-giving', 'My Giving', ['Giving history is unavailable here. Ask the church office to check your account link.']);
      }
      if (active.actions.some(item => item.href === '#my-schedule')) {
        const date = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeStyle: 'short' });
        const lines = (family.shifts || []).map(entry =>
          [date.format(new Date(entry.starts_at)), entry.area_name, entry.role].filter(Boolean).join(' · '));
        if (!lines.length && access.ids.includes('serve-teams')) lines.push(...(data.serving_teams || []));
        if (!family.shifts?.length) lines.push('No schedule is available here. Check with your team leader for your next shift.');
        const schedule = showDetail('my-schedule', 'My Dream Team', lines);
        if (personalSchedule) {
          schedule.append(ui.node('a', 'Open My Serving', { href: '/my-serving.html?org=' + data.organization_id }));
        }
      }
    }
    if (active.id === 'outreach' && cities.length) {
      const section = showDetail('cities', 'City pages', []);
      for (const city of cities) {
        section.append(node('h3', city.name));
        const links = node('ul');
        for (const item of city.links) {
          const row = node('li');
          row.append(ui.node('a', item.label, { href: item.href }));
          links.append(row);
        }
        section.append(links);
      }
    }
  }

  function renderDashboard(active) {
    removeMenu();
    document.body.dataset.portalBrand = active.brand;
    title.textContent = active.label;
    const brandName = { sowgo: 'SowGo', youth: 'Champion Youth' };
    document.title = active.label + ' | ' + (brandName[active.brand] || 'Champion Life');
    dashboard.dataset.dashboard = active.id;
    const nav = ui.navigation({ groups: access.groups, active, actions: active.actions, prefix: 'member', current: location.hash });
    switcher.append(nav.menu, ui.brandImages(active.brand));
    switcher.hidden = false;
    logo.hidden = true;
    panels = nav.panels;
    document.body.append(...panels);
    for (const [index, link] of [...nav.links.children].entries()) {
      const group = access.groups[index];
      link.dataset.dashboard = group.id;
      link.addEventListener('click', event => {
        if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        if (!access?.groups.includes(group)) return;
        if (location.pathname + location.search + location.hash !== group.href) history.pushState(null, '', group.href);
        renderDashboard(group);
        title.focus();
      });
    }
    const other = node('div');
    other.className = 'member-other';
    if (access.ids.includes('church')) other.append(ui.node('a', 'Watch Live', { href: '/watch.html' }));
    if (active.id !== 'groups' && access.ids.includes('groups') && access.data.groups?.length) {
      const groups = node('details');
      groups.append(node('summary', 'My groups'));
      for (const name of access.data.groups) groups.append(node('p', name));
      other.append(groups);
    }
    if (access.staff.length) other.append(ui.node('a', 'Staff Home', { href: ui.home }));
    if (access.staff.some(item => item.id === 'serve' && item.teamOrganizationIds?.includes(access.data.organization_id))) {
      other.append(ui.node('a', 'Team Schedules', { href: '/staff-team-serving.html?org=' + access.data.organization_id }));
    }
    if (other.childElementCount) nav.drawer.append(other);
    const tiles = node('div');
    tiles.className = 'account-tiles';
    for (const item of active.actions) {
      const tile = ui.node('a', '', { href: item.href, class: 'staff-tile' });
      tile.append(ui.icon(item.icon), node('strong', item.label));
      if (item.financial) tile.dataset.finance = item.financial;
      if (item.financial === 'personal') tile.append(node('span', 'Giving history in GiveHub. Sign in separately.'));
      tiles.append(tile);
    }
    content.replaceChildren(tiles);
    renderDetails(active);
    dashboard.hidden = false;
  }

  function restoreDashboard() {
    if (!access?.groups.length) return;
    const requested = new URLSearchParams(location.search).getAll('view');
    const alias = { 'my-account': 'church', 'serve-teams': 'church' };
    const key = requested.length === 1 ? requested[0] : '';
    const group = access.groups.find(item => item.id === (alias[key] || key)) || access.initial;
    const fragment = group.actions.some(action => action.href === location.hash) ? location.hash : '';
    if (location.pathname + location.search + location.hash !== group.href + fragment) {
      history.replaceState(null, '', group.href + fragment);
    }
    renderDashboard(group);
    if (key === 'groups' && group.id !== 'groups') {
      const groups = document.querySelector('#member-drawer .member-other details');
      if (groups) {
        groups.open = true;
        groups.closest('dialog').showModal();
        groups.querySelector('summary').focus();
      }
    }
    if (fragment) document.getElementById(fragment.slice(1))?.scrollIntoView?.();
  }

  async function openDashboard(data, ids, email) {
    const request = revision;
    const userId = activeUser;
    const org = data.organization_id;
    const [staff, family, calendars, overview] = await Promise.all([
      ui.available(org).then(items => items.filter(item => {
        if (item.id === 'registration') return ids.includes('connect-follow-up') && data.features?.outreach_registration === true;
        if (item.id === 'volunteers') return ids.includes('connect-follow-up') && data.features?.outreach_volunteers === true;
        return true;
      })).catch(() => []),
      ids.includes('family-hub') ? familyAccess(org) : {},
      ids.includes('serve-teams') || ids.includes('church') ? read('serve_member_context', {}) : null,
      hasOverview(data, ids)
    ]);
    if (request !== revision) return;
    const canRegister = ids.includes('connect-follow-up') && data.features?.outreach_registration === true;
    const campaignIds = canRegister ? staff.find(item => item.id === 'registration')?.campaignIds : [];
    const cities = await cityLinks(auth.client, userId, campaignIds, canRegister, ids.includes('church'));
    const current = await auth.getSession();
    if (request !== revision || current?.user?.id !== userId) return;
    const personalSchedule = Array.isArray(calendars) && calendars.some(row => row?.id === org);
    const context = { data, ids, email, staff, family, cities, personalSchedule, overview };
    const groups = sectionsFor(context);
    if (!groups.some(group => group.actions.some(action => action.href === '#profile'))) {
      contact.append(window.MyContact.button(activeUser, slug));
    }
    if (!groups.length) return showStatus('No sections are available for this account.');
    partnerOnly = groups.length === 1 && groups[0].id === 'outreach';
    const initial = groups.find(group => group.id === data.initial_dashboard_id) || groups[0];
    for (const group of groups) group.href = group === initial ? routes.homePath : routes.homePath + '?view=' + group.id;
    access = { ...context, groups, initial };
    showStatus('');
    restoreDashboard();
  }

  function goToSignIn() {
    const query = partnerOnly ? '?brand=sowgo' : '';
    location.replace(routes.signInPath + query);
  }

  async function showHome() {
    closeDashboard();
    partnerOnly = false;
    signOut.hidden = true;
    const request = revision;
    showStatus('Checking your account…');
    try {
      if (!api) throw new Error('Account configuration unavailable');
      const session = await auth.getSession();
      if (request !== revision) return;
      if (!session?.access_token || !session.user?.id) return goToSignIn();
      activeUser = session.user.id;
      const { data: verification, error: verificationError } = await api.getUser(session.access_token);
      if (request !== revision) return;
      const user = verification?.user;
      if (verificationError && verificationError.status !== 401 && verificationError.status !== 403) throw verificationError;
      if (user?.id !== activeUser || !user.email_confirmed_at || user.is_anonymous === true) {
        await api.signOut({ scope: 'local' });
        if (request === revision) goToSignIn();
        return;
      }
      signOut.hidden = false;
      // The separate loopback tenant-provisioning fixture uses its existing staff entry.
      if (config?.tenantPreview) return location.replace('/staff-people.html');

      const { data, error } = await auth.client.rpc('tenant_account_home_access', { p_slug: slug });
      if (request !== revision) return;
      const current = await auth.getSession();
      if (request !== revision || current?.user?.id !== user.id) return;
      if (error && !['42501', 'PGRST202'].includes(error.code)) throw error;
      const ids = Array.isArray(data?.dashboard_ids) ? Object.keys(labels).filter(id => data.dashboard_ids.includes(id)) : [];
      if (error || ids.length === 0) {
        // A linked guest can edit their own contact without any module grants.
        contact.append(window.MyContact.button(activeUser, slug));
        showStatus(error?.code === 'PGRST202' ? 'The dashboard is unavailable. You can still check your contact information.' :
          'This account does not have any dashboard access.');
        return;
      }
      if (!orgId.test(data.organization_id || '')) throw new Error('Missing tenant context');
      await openDashboard(data, ids, user.email);
    } catch {
      if (request === revision) showStatus('Account access could not be checked. Please try again.', true);
    }
  }

  signOut.addEventListener('click', async () => {
    if (signingOut) return;
    signingOut = true;
    signOut.disabled = true;
    closeDashboard();
    showStatus('Signing out…');
    try {
      const { error } = await api.signOut({ scope: 'local' });
      if (error) throw error;
      goToSignIn();
    } catch {
      showStatus('Could not sign out. Please try again.');
      signOut.disabled = false;
      signingOut = false;
    }
  });
  retry.addEventListener('click', showHome);
  window.addEventListener('popstate', restoreDashboard);
  window.addEventListener('pagehide', closeDashboard);
  window.addEventListener('pageshow', event => { if (event.persisted) void showHome(); });
  api?.onAuthStateChange((event, session) => {
    if (signingOut) return;
    if (event === 'SIGNED_OUT') {
      closeDashboard();
      signOut.hidden = true;
      goToSignIn();
    } else if ((event === 'SIGNED_IN' && activeUser && session?.user?.id !== activeUser) || event === 'USER_UPDATED') {
      closeDashboard();
      signOut.hidden = true;
      setTimeout(showHome, 0);
    }
  });
  void showHome();
})();
