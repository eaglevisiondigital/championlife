(() => {
  'use strict';

  const root = document.getElementById('ministry-workspace');
  const client = window.ChampionLifeAuth?.client;
  const { el } = window.OutreachUI;
  let version = 0;
  let userId;

  function show(message) {
    root.replaceChildren(el('p', message, { role: 'status' }));
  }

  async function load() {
    const request = ++version;
    try {
      const [staff, schedules] = await Promise.all([
        client.rpc('staff_workspace_context', {}),
        client.rpc('team_serving_workspace', { p_action: 'context' })
      ]);
      if (request !== version) return;
      if (staff.error) throw staff.error;

      const organizations = staff.data.organizations;
      const teams = schedules.error ? [] : schedules.data.teams;
      const giving = await Promise.all(organizations.map(organization =>
        client.rpc('staff_youth_giving_access', { p_org: organization.id })
      ));
      if (request !== version) return;

      const sections = organizations.flatMap((organization, index) => {
        const links = el('ul');
        const params = new URLSearchParams({ org: organization.id });
        if (teams.some(team => team.organization_id === organization.id)) {
          const item = el('li');
          item.append(el('a', 'Team Schedules', { href: `staff-team-serving.html?${params}` }));
          links.append(item);
        }
        if (!giving[index].error && giving[index].data === true) {
          const item = el('li');
          item.append(el('a', 'Youth Giving', { href: `staff-youth-giving.html?${params}` }));
          links.append(item);
        }
        if (!links.childElementCount) return [];
        const section = el('section', null, { class: 'campaign-panel' });
        section.append(el('h2', organization.name), links);
        return [section];
      });
      if (sections.length) root.replaceChildren(...sections);
      else show('No ministry access is available for your account.');
    } catch {
      if (request === version) show('Your ministry access could not be loaded. Refresh to try again.');
    }
  }

  if (!client) {
    show('The ministry workspace is unavailable.');
    return;
  }

  client.auth.onAuthStateChange((_event, session) => {
    const next = session?.user?.id ?? null;
    if (next === userId) return;
    userId = next;
    version++;
    if (!userId) {
      show('Sign in to open your ministry workspace.');
      root.append(el('a', 'Sign In', { href: 'discipleship-login.html?next=%2Fstaff-ministry.html' }));
      return;
    }
    show('Checking your access…');
    setTimeout(() => { if (userId === next) load(); }, 0);
  });

  window.addEventListener('pagehide', () => {
    version++;
    show('Checking your access…');
  });
  window.addEventListener('pageshow', event => { if (event.persisted) location.reload(); });
})();
