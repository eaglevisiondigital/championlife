(() => {
  'use strict';

  const auth = window.ChampionLifeAuth;
  const session = document.getElementById('staff-session');
  const main = document.getElementById('staff-main');
  if (!auth?.client?.rpc || !session || !main) return;

  const sections = {
    registration: 'staff-outreach-registration',
    prechecklist: 'staff-outreach-prechecklist',
    team: 'staff-outreach-team-travel',
    volunteers: 'staff-outreach-volunteers'
  };
  const pathKey = path => path.split('/').filter(Boolean).at(-1)?.replace(/\.html$/, '');
  const moduleFor = path => Object.keys(sections).find(key => sections[key] === pathKey(path));
  const activeModule = moduleFor(location.pathname);
  if (!activeModule) return;

  const activeCampaign = () => new URLSearchParams(location.search).get('campaign')?.toLowerCase();
  const campaignUrl = (module, id) => `/${sections[module]}.html?${new URLSearchParams({ campaign: id })}`;
  const uuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
  const container = document.createElement('div');
  container.className = 'staff-outreach-city';
  container.hidden = true;
  session.before(container);

  const scopedLinks = new Map();
  let generation = 0;
  let accountId;
  let stopped = false;

  function clear() {
    generation++;
    container.hidden = true;
    container.replaceChildren();
    for (const [link, href] of scopedLinks) link.setAttribute('href', href);
    scopedLinks.clear();
  }

  function stop() {
    stopped = true;
    clear();
  }

  function sectionFor(row) {
    if (row.modules.includes(activeModule)) return activeModule;
    return Object.keys(sections).find(section => row.modules.includes(section));
  }

  function render(data, version) {
    if (!Array.isArray(data?.campaigns)) return;
    const options = data.campaigns.filter(row => uuid.test(row?.id) &&
      typeof row.name === 'string' && Array.isArray(row.modules) && sectionFor(row));
    const requested = activeCampaign();
    const current = options.find(row => row.id === requested && row.modules.includes(activeModule));
    if (current) {
      for (const link of document.querySelectorAll('.campaign-sidebar nav a[href]')) {
        const url = new URL(link.href);
        const section = moduleFor(url.pathname);
        if (url.origin !== location.origin || url.search || !current.modules.includes(section)) continue;
        scopedLinks.set(link, link.getAttribute('href'));
        link.setAttribute('href', campaignUrl(section, current.id));
      }
    }

    const cityName = row => typeof row.city === 'string' && row.city.trim() ? row.city : row.name;
    if (data.can_switch === true && options.length > 1) {
      const label = document.createElement('label');
      label.textContent = 'Outreach city';
      const picker = document.createElement('select');
      const placeholder = new Option('Choose a city', '', !current, !current);
      placeholder.disabled = true;
      picker.append(placeholder);
      for (const row of options) {
        const city = cityName(row);
        const repeatedCity = options.some(other => other !== row && cityName(other) === city);
        picker.append(new Option(repeatedCity ? row.name : city, row.id, false, row === current));
      }
      picker.addEventListener('change', () => {
        if (stopped || version !== generation) return;
        const target = options.find(row => row.id === picker.value);
        if (!target || target === current) return;
        const destination = campaignUrl(sectionFor(target), target.id);
        main.replaceChildren();
        stop();
        location.assign(destination);
      });
      label.append(picker);
      container.append(label);
    } else {
      const row = current || (!requested && options.length === 1 ? options[0] : null);
      if (!row) return;
      container.textContent = `Outreach city: ${cityName(row)}`;
    }
    container.hidden = false;
  }

  async function refresh() {
    if (stopped) return;
    clear();
    const version = generation;
    try {
      const user = await auth.getUser();
      if (version !== generation || !user?.id || user.is_anonymous) return;
      accountId = user.id;
      const { data, error } = await auth.client.rpc('outreach_city_scope', {});
      if (!error && version === generation) render(data, version);
    } catch {
      // Existing campaign workspaces still enforce their own access checks.
    }
  }

  auth.client.auth.onAuthStateChange((event, currentSession) => {
    if (event === 'SIGNED_OUT' || (accountId && currentSession?.user?.id !== accountId)) {
      stop();
    } else if (currentSession?.user && ['SIGNED_IN', 'INITIAL_SESSION', 'TOKEN_REFRESHED'].includes(event)) {
      clear();
      const version = generation;
      setTimeout(() => { if (version === generation) refresh(); }, 0);
    }
  });
  document.getElementById('staff-logout')?.addEventListener('click', stop, { capture: true });
  window.addEventListener('outreach-campaign-resolved', ({ detail }) => {
    if (stopped || activeCampaign() || typeof detail !== 'string' || !uuid.test(detail)) return;
    const url = new URL(location.href);
    url.searchParams.set('campaign', detail);
    window.history.replaceState(window.history.state, '', url);
    refresh();
  });
  window.addEventListener('focus', refresh);
  window.addEventListener('pagehide', stop);
  refresh();
})();
