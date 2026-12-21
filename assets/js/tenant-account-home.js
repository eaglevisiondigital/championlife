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
  const title = document.getElementById('account-dashboard-title');
  const content = document.getElementById('account-dashboard-content');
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

  function setBrand(sowgo) {
    partnerOnly = sowgo;
    document.body.dataset.accountBrand = sowgo ? 'sowgo' : 'champion-life';
    logo.src = sowgo ? '/assets/images/sowgo-logo.png' : '/assets/images/logo-gold.png';
    logo.alt = sowgo ? 'SowGo' : 'Champion Life';
  }

  function closeDashboard() {
    revision++;
    access = null;
    switcher.hidden = true;
    switcher.replaceChildren();
    dashboard.hidden = true;
    delete dashboard.dataset.dashboard;
    title.textContent = '';
    content.replaceChildren();
  }

  function addLinks(entries, target = content) {
    if (!entries.length) return;
    const list = node('ul');
    list.className = 'account-dashboard-links';
    for (const [label, href, finance] of entries) {
      const item = node('li');
      const link = node('a', label);
      link.href = href;
      if (finance) link.dataset.finance = finance;
      item.append(link);
      list.append(item);
    }
    target.append(list);
  }

  async function addTeamScheduleLink(target, currentAccess) {
    try {
      const { data, error } = await auth.client.rpc('team_serving_workspace', { p_action: 'context' });
      if (error || access !== currentAccess || !target.isConnected || !Array.isArray(data?.teams) ||
          !data.teams.some(team => team.organization_id === currentAccess.data.organization_id)) return;
      addLinks([['Open Team Schedules', '/staff-team-serving.html?' +
        new URLSearchParams({ org: currentAccess.data.organization_id })]], target);
    } catch {
      // Existing personal assignments remain usable when the scoped workspace is unavailable.
    }
  }

  function addList(value) {
    const items = Array.isArray(value) ? value.filter(item => typeof item === 'string' && item.trim()) : [];
    if (!items.length) return false;
    const list = node('ul');
    list.className = 'account-dashboard-list';
    for (const item of items) list.append(node('li', item));
    content.append(list);
    return true;
  }

  function renderDashboard(id) {
    const { email, data } = access;
    const features = data.features || {};
    const finance = data.finance || {};
    dashboard.dataset.dashboard = id;
    title.textContent = partnerOnly ? 'SowGo Outreach' : labels[id];
    content.replaceChildren();

    if (id === 'kids') {
      const role = { admin: 'Classroom administrator', station: 'Check-in station volunteer' }[features.classroom_role];
      content.append(node('p', role || 'Your account has access to Champion Kids.'));
      const links = [['Champion Kids information', '/kids.html']];
      if (access.classroom || ['admin', 'station', 'allergy_roster'].includes(features.classroom_role)) {
        const params = new URLSearchParams({ org: data.organization_id });
        if (access.classroom?.teacherOnlyIds?.includes(data.organization_id)) params.set('teacher', '1');
        links.unshift(['Classroom Check-In', '/staff-classroom-check-in.html?' + params]);
      }
      addLinks(links);
    } else if (id === 'church') {
      addLinks([
        ['My Discipleship', '/my-discipleship.html'],
        ['Watch Live', '/watch.html'],
      ]);
    } else if (id === 'serve-teams') {
      if (!addList(data.serving_teams)) content.append(node('p', 'No personal team assignments to display.'));
      const scheduleLink = node('div');
      content.append(scheduleLink);
      void addTeamScheduleLink(scheduleLink, access);
    } else if (id === 'family-hub') {
      addLinks([['Open Family Hub', '/family-hub.html']]);
    } else if (id === 'connect-follow-up') {
      const links = [];
      if (features.follow_up === true) links.push(['People & Follow-Up', '/staff-people.html']);
      if (features.guest_team === true) links.push(['Guest Follow-Up', '/staff-guests.html']);
      if (features.outreach_registration === true) links.push(['SowGo Registration & Check-In', '/staff-outreach-registration.html']);
      if (features.outreach_team_travel === true) links.push(['SowGo Team & Travel', '/staff-outreach-team-travel.html?choose=campaign']);
      if (features.outreach_volunteers === true) links.push(['SowGo Volunteer Applications', '/staff-outreach-volunteers.html']);
      if (features.outreach_finance === true) links.push(['SowGo Financial Review', '/staff-outreach-partners.html?view=financial', 'outreach']);
      if (features.sowgo_partner === true) links.push([
        'Open SowGo Partner Platform',
        '/partner-platform.html?' + new URLSearchParams({ organization: data.organization_id }),
      ]);
      if (links.length) addLinks(links);
      else content.append(node('p', 'Your account has access to this dashboard.'));
    } else if (id === 'groups') {
      if (!addList(data.groups)) content.append(node('p', 'No active groups to display.'));
    } else if (id === 'my-account') {
      content.append(node('p', email));
      const links = [];
      if (finance.personal === true) links.push(['Open GiveHub (separate sign-in)', '/giving-dashboard.html', 'personal']);
      if (finance.household === true) links.push(['Household giving', '/family-hub.html', 'household']);
      if (finance.staff === true && features.finance_overview === true) {
        links.push(['Giving Overview', '/staff-giving-overview.html', 'staff']);
      }
      addLinks(links);
    }
    for (const button of switcher.children) {
      if (button.dataset.dashboard === id) button.setAttribute('aria-current', 'true');
      else button.removeAttribute('aria-current');
    }
    dashboard.hidden = false;
  }

  function dashboardPath(id) {
    return id === access.initial ? routes.homePath : routes.homePath + '?' + new URLSearchParams({ view: id });
  }

  function restoreDashboard() {
    if (!access) return;
    const requested = new URLSearchParams(location.search).getAll('view');
    const id = requested.length === 1 && access.ids.includes(requested[0]) ? requested[0] : access.initial;
    const path = dashboardPath(id);
    if (location.pathname + location.search + location.hash !== path) history.replaceState(null, '', path);
    renderDashboard(id);
  }

  function dashboardButton(id) {
    const button = node('button', labels[id]);
    button.type = 'button';
    button.dataset.dashboard = id;
    button.setAttribute('aria-controls', dashboard.id);
    button.addEventListener('click', () => {
      if (!access?.ids.includes(id)) return;
      const path = dashboardPath(id);
      if (location.pathname + location.search !== path) history.pushState(null, '', path);
      renderDashboard(id);
    });
    return button;
  }

  async function openDashboard(data, ids, email) {
    const initial = ids.includes(data.initial_dashboard_id) ? data.initial_dashboard_id : ids[0];
    const currentAccess = { data, ids, initial, email };
    access = currentAccess;
    setBrand(initial === 'connect-follow-up' && ids.length === 1 && data.initial_dashboard_id === initial);
    for (const id of ids) switcher.append(dashboardButton(id));
    showStatus('');
    switcher.hidden = false;
    // Keep an explicit Kids bookmark until teacher and reporting access has been checked.
    const requested = new URLSearchParams(location.search).getAll('view');
    if (ids.includes('kids') || requested.length !== 1 || requested[0] !== 'kids') restoreDashboard();
    try {
      const items = await window.StaffSections?.available();
      if (access !== currentAccess || !items?.length) return;
      const session = await auth.getSession();
      if (access !== currentAccess || session?.user?.id !== activeUser) return;
      const classroom = items.find(section => section.id === 'classroom');
      if (Array.isArray(classroom?.organizationIds) && classroom.organizationIds.includes(data.organization_id)) {
        access.classroom = classroom;
        if (!ids.includes('kids')) {
          ids.unshift('kids');
          switcher.prepend(dashboardButton('kids'));
          if (partnerOnly) {
            setBrand(false);
            title.textContent = labels[initial];
          }
        } else if (dashboard.dataset.dashboard === 'kids') renderDashboard('kids');
      }
      const home = node('a', 'Staff Home');
      home.href = window.StaffSections.home;
      home.className = 'account-staff-home';
      switcher.append(home);
    } catch {
      // Existing member dashboards stay available if staff discovery is offline.
    } finally {
      if (access === currentAccess && dashboard.hidden) restoreDashboard();
    }
  }

  function goToSignIn() {
    const query = partnerOnly ? '?brand=sowgo' : '';
    location.replace(routes.signInPath + query);
  }

  async function showHome() {
    closeDashboard();
    setBrand(false);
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

      const slug = config?.tenantAccountSlug || 'champion-life';
      const { data, error } = await auth.client.rpc('tenant_account_home_access', { p_slug: slug });
      if (request !== revision) return;
      const current = await auth.getSession();
      if (request !== revision || current?.user?.id !== user.id) return;
      if (error && error.code !== '42501') throw error;
      const ids = Array.isArray(data?.dashboard_ids) ? Object.keys(labels).filter(id => data.dashboard_ids.includes(id)) : [];
      if (error || ids.length === 0) {
        showStatus('This account does not have any dashboard access.');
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
