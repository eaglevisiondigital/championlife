(() => {
  'use strict';

  const auth = window.ChampionLifeAuth;
  const printer = window.ClassroomCheckinPrint;
  const site = window.CHAMPION_LIFE_SUPABASE;
  const siteSlug = site?.tenantPreview ? null : site?.tenantAccountSlug || 'champion-life';
  const workspace = document.getElementById('classroom-workspace');
  const account = document.getElementById('classroom-account');
  const accountEmail = document.getElementById('classroom-account-email');
  const signOut = document.getElementById('classroom-sign-out');
  const signIn = document.getElementById('classroom-sign-in');
  const status = document.getElementById('classroom-status');
  const workspaceName = document.getElementById('classroom-workspace-name');
  const requested = new URLSearchParams(location.search);
  const time = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });
  const calendar = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeZone: 'UTC' });
  const calendarDay = value => value ? calendar.format(new Date(value)) : 'Date unavailable';
  const roomEligibilityFields = ['min_age', 'max_age', 'min_age_months', 'max_age_months', 'min_grade', 'max_grade'];
  const cardContents = new WeakMap();
  const state = {
    version: 0, user: undefined, organizations: [], organization: null, configuration: null,
    station: null, session: null, rosterSignature: '',
    printing: false, queueSignature: '', offeredPrints: new Set(), contactRequests: new Map(),
    timers: [], cameras: new Set(), scope: 0
  };

  if (!workspace || !printer) return;
  const artwork = siteSlug === 'champion-life' && window.ClassroomCheckinTenantArtwork?.[siteSlug]?.screenLogos;
  const loginBrand = el('div', null, { class: 'portal-brand' });
  if (artwork) {
    document.body.dataset.portalBrand = 'kids';
    // The staff portal mounts the authenticated header only after checking access.
    loginBrand.append(el('img', null, { src: artwork.crown, alt: 'Champion Kids' }));
  }
  const standaloneSignIn = signIn.getAttribute('href') === 'staff-finish-signup.html';
  if (!standaloneSignIn) signIn.href = `discipleship-login.html?${new URLSearchParams({ next: location.pathname + location.search + location.hash })}`;

  function el(tag, value, attributes = {}) {
    const node = document.createElement(tag);
    if (value != null) node.textContent = value;
    for (const [key, val] of Object.entries(attributes)) {
      if (val != null && val !== false) node.setAttribute(key, val === true ? '' : val);
    }
    return node;
  }

  function button(label, action, options = {}) {
    const control = el('button', label, { type: 'button', ...options });
    if (action) control.addEventListener('click', action);
    return control;
  }

  function field(label, control, className) {
    const wrapper = el('label', null, { class: className });
    control.setAttribute('aria-label', label);
    wrapper.append(el('span', label), control);
    return wrapper;
  }

  function select(options, placeholder = '', attributes = {}) {
    const control = el('select', null, attributes);
    if (placeholder) control.append(el('option', placeholder, { value: '' }));
    for (const [value, label, disabled] of options) control.append(el('option', label, { value, disabled }));
    return control;
  }

  function panel(title, className = '') {
    const section = el('section', null, { class: `campaign-panel classroom-panel ${className}` });
    if (title) section.append(el('h2', title));
    return section;
  }

  // Reserve the crown for the top bar. Printed labels follow their own room settings.
  function withRoomLogo(node, name = node.textContent, slug = state.organization?.slug) {
    if (siteSlug !== 'champion-life' || slug !== siteSlug) return node;
    const room = name.trim().replace(/\s+/g, ' ');
    if (!/^(infants?|nursery|toddlers?|preschool|pre-?k|early elementary|k *[-–] *2|upper elementary|3 *[-–] *5|level up)$/i.test(room)) return node;
    const src = window.ClassroomCheckinTenantArtwork?.[slug]?.screenLogos?.lion;
    if (src) {
      const logo = el('img', null, { class: 'classroom-room-logo', src, alt: '' });
      logo.addEventListener('error', () => logo.remove());
      node.prepend(logo);
    }
    return node;
  }

  function details(title) {
    const disclosure = el('details', null);
    disclosure.append(el('summary', title));
    return disclosure;
  }

  function feedback() {
    return el('p', null, { class: 'classroom-feedback', role: 'status', 'aria-atomic': 'true' });
  }

  function errorMessage(error) {
    if (!error?.code && error instanceof Error) return error.message;
    if (['22023', '23514', '42501', 'P0001', 'P0002'].includes(error?.code)) return error.message;
    if (error?.code === '23505' && /^(This (?:participant|person)|A person already matches)/.test(error.message)) return error.message;
    return 'The request could not be completed. Try again.';
  }

  async function run(control, message, operation) {
    if (control?.disabled) return;
    if (control) control.disabled = true;
    const scope = state.scope;
    message.textContent = 'Working…';
    try {
      await operation();
      if (state.scope === scope && message.textContent === 'Working…') message.textContent = '';
    } catch (error) {
      if (state.scope === scope) message.textContent = errorMessage(error);
    } finally {
      if (control?.isConnected) control.disabled = false;
    }
  }

  function bind(form, label, message, operation) {
    const submit = el('button', label, { type: 'submit', class: 'campaign-gold' });
    form.append(submit, message);
    form.addEventListener('submit', event => {
      event.preventDefault();
      void run(submit, message, operation);
    });
    return submit;
  }

  async function rpc(name, args = {}, { stationScoped = true } = {}) {
    const version = state.version;
    const scope = state.scope;
    const organization = state.organization?.id;
    const result = await auth.client.rpc(name, args);
    if (version !== state.version || organization !== state.organization?.id || (stationScoped && scope !== state.scope)) {
      throw new Error('Station selection changed.');
    }
    if (result.error) throw result.error;
    return result.data;
  }

  function walkthrough(action, payload = {}) {
    return rpc('classroom_walkthrough', { p_action: action, p: {
      organization_id: state.organization.id, ...payload
    } });
  }

  function walkthroughForRoom(action, payload) {
    return rpc('classroom_walkthrough', { p_action: action, p: payload });
  }

  function profileForRoom(organization, householdId, personId, name, child) {
    return window.ClassroomCheckinProfile.careEditor(name, (action, fields) =>
      walkthroughForRoom(action, { organization_id: organization, household_id: householdId, person_id: personId, ...fields }), child);
  }

  function careEditor(householdId, personId, name, child = false) {
    return profileForRoom(state.organization.id, householdId, personId, name, child);
  }

  function staffingNames(staff = {}) {
    const names = el('dl', null, { class: 'classroom-staffing' });
    for (const [role, name] of [['Teacher', staff.teacher], ['Helper', staff.helper], ['Check-In', staff.check_in]]) {
      const entry = el('div');
      entry.append(el('dt', role), el('dd', name || (role === 'Check-In' ? 'Not recorded' : 'Unassigned')));
      names.append(entry);
    }
    return names;
  }

  function staff(action, payload = {}) {
    return rpc('classroom_checkin_staff', { p_organization: state.organization.id, p_action: action, p_payload: payload });
  }

  function eventSource(key) {
    if (!key) return '';
    if (key.startsWith('platform:')) return 'platform';
    if (key.startsWith('outreach:')) return 'outreach';
    return 'manual';
  }

  function atStation(fields = {}) {
    return { station_id: state.station.id, session_id: state.session.id, ...fields };
  }

  function stopCameras() {
    for (const stop of state.cameras) stop();
  }

  function stopStation() {
    state.scope++;
    for (const timer of state.timers) clearInterval(timer);
    state.timers = [];
    stopCameras();
    printer.clear();
    state.printing = false;
    state.rosterSignature = '';
    state.queueSignature = '';
    state.offeredPrints.clear();
    state.contactRequests.clear();
  }

  function reset() {
    state.version++;
    stopStation();
    state.organization = null;
    state.configuration = null;
    state.station = null;
    state.session = null;
    if (artwork) account.before(loginBrand);
    workspace.replaceChildren();
    workspaceName.textContent = 'Staff Workspace';
  }

  // Remember identifiers only. Bootstrap still determines which choices are valid.
  const deviceKey = () => `classroom-checkin:${state.user}`;

  function remembered(key) {
    try { return JSON.parse(localStorage.getItem(key)) || {}; }
    catch { return {}; }
  }

  function rememberStation() {
    const org = state.organization.id;
    try {
      localStorage.setItem(deviceKey(), JSON.stringify({ org }));
      localStorage.setItem(`${deviceKey()}:${org}`, JSON.stringify({
        station: state.station?.id, session: state.session?.id
      }));
    } catch { /* Private browsing may disable storage. Check-in still works. */ }
  }

  function stationContext() {
    const campus = state.configuration.campuses.find(item => item.id === state.station.campus_id);
    return { time_zone: campus?.time_zone, starts_at: state.session?.starts_at };
  }

  function stationHeading(title, badge) {
    const header = el('header', null, { class: 'station-heading' });
    const identity = el('div');
    const context = stationContext();
    const service = context.starts_at && new Intl.DateTimeFormat('en-US', {
      timeZone: context.time_zone, hour: 'numeric', minute: '2-digit'
    }).format(new Date(context.starts_at));
    identity.append(el('h2', title), el('small', [service, state.session?.name, state.station.name].filter(Boolean).join(' · ')));
    header.append(identity);
    if (badge) header.append(el('span', badge, { class: 'station-pill' }));
    return header;
  }

  // Browsers cannot report a label printer's status. Remember only this
  // operator's destination hint and the time they checked a real test label.
  function printerCheck(station) {
    const key = `${deviceKey()}:${state.organization.id}:${station.id}:printer`;
    const { time_zone: zone } = state.configuration.campuses.find(c => c.id === station.campus_id);
    const day = new Intl.DateTimeFormat('en-US', { timeZone: zone });
    const clock = new Intl.DateTimeFormat('en-US', { timeZone: zone, hour: 'numeric', minute: '2-digit' });
    const saved = remembered(key);
    const section = el('section', null, { class: 'station-printer', 'aria-label': 'Label printer' });
    const heading = el('div');
    const readiness = el('strong', '', { role: 'status' });
    const message = feedback();
    const destination = input('text', { maxlength: 80, placeholder: 'Choose in the print dialog' });
    destination.value = typeof saved.name === 'string' ? saved.name : '';
    const check = el('div', null, { class: 'classroom-actions', hidden: true });
    const actions = el('div', null, { class: 'classroom-actions' });
    let checked = saved.checked;
    function update() {
      const ready = Number.isFinite(checked) && checked <= Date.now() && day.format(checked) === day.format(Date.now());
      readiness.textContent = ready ? 'Printer Ready · Staff checked at ' + clock.format(checked) : 'Printer Not Checked';
      readiness.dataset.ready = String(ready);
    }
    function store(time) {
      checked = time;
      update();
      try { localStorage.setItem(key, JSON.stringify({ name: destination.value.trim(), checked })); }
      catch { message.textContent = 'This browser could not save the printer check.'; }
    }
    function resetCheck() {
      check.hidden = true;
      message.textContent = '';
      store(null);
    }
    destination.addEventListener('input', resetCheck);
    destination.addEventListener('keydown', event => {
      // In station settings, Enter must not also save the organization's policy.
      if (event.key === 'Enter') event.preventDefault();
    });
    const test = button('Print Test Label', () => void run(test, message, async () => {
      resetCheck();
      const name = destination.value;
      const sample = printer.labels({
        created_at: new Date().toISOString(),
        participants: [{ name: 'TEST LABEL', room_name: station.name }]
      }, state.organization.slug, false, { time_zone: zone });
      sample.classList.add('station-test-label');
      sample.querySelector('.classroom-participant-label').append(
        el('p', 'Check that all four edges are visible.', { class: 'classroom-print-notes' }));
      await printer.print(sample);
      if (!section.isConnected || destination.value !== name) return;
      check.hidden = false;
      message.textContent = 'Did one clear label come out of the right printer?';
      confirm.focus({ preventScroll: true });
    }));
    const confirm = button('Yes, Label Printed', () => {
      check.hidden = true;
      message.textContent = 'Check the destination again if you change printers.';
      store(Date.now());
    });
    const retry = button('No Label or Poor Print', () => {
      resetCheck();
      message.textContent = 'Check the label roll and the selected printer, then print another test.';
    }, { class: 'classroom-secondary-action' });
    check.append(confirm, retry);
    actions.append(test, button('Reset Check', resetCheck, { class: 'classroom-secondary-action' }));
    heading.append(el('h3', 'Label Printer'), readiness);
    section.append(heading, field('Printer name on this device', destination),
      el('small', '4 × 2.25 in · Select this printer in the browser print dialog each time.'),
      actions, message, check);
    update();
    const timer = setInterval(() => {
      if (section.isConnected) update();
      else clearInterval(timer);
    }, 60000);
    state.timers.push(timer);
    return section;
  }

  function servicePicker(start) {
    const section = panel(null, 'station-panel station-service');
    const campus = state.station.campus_id;
    const brand = artwork && state.organization.slug === siteSlug;
    const { time_zone: timeZone } = stationContext();
    const date = new Intl.DateTimeFormat('en-US', { timeZone, weekday: 'long', month: 'long', day: 'numeric' });
    const clock = new Intl.DateTimeFormat('en-US', { timeZone, hour: 'numeric', minute: '2-digit' });
    const sessions = state.configuration.sessions.filter(item => item.campus_id === campus)
      .sort((a, b) => Date.parse(a.starts_at) - Date.parse(b.starts_at));
    const roomCount = state.configuration.rooms.filter(room => room.campus_id === campus && room.active !== false).length;
    const title = brand ? 'Champion Kids' : state.organization.name;
    const header = stationHeading(title + ' Check-In', 'Station Open');
    const subtitle = el('p');
    const choices = el('div', null, { class: 'station-options', role: 'group', 'aria-label': 'Choose a service' });
    const info = el('div', null, { class: 'classroom-actions' });
    info.append(el('span', 'Active Classrooms · ' + roomCount, { class: 'station-pill' }),
      el('span', 'Staff Signed In', { class: 'station-pill' }));
    let selection;
    function opens(service) { return Date.parse(service.starts_at) - service.opens_minutes_before * 60_000; }
    function available(service, now) { return now >= opens(service) && now < Date.parse(service.ends_at); }
    const launch = button('Start Check-In', () => {
      if (selection && available(selection, Date.now())) start(selection.id);
      else render();
    }, { class: 'campaign-gold classroom-primary-action' });
    function choose(service) {
      selection = service;
      for (const option of choices.children) {
        const selected = option.value === service?.id;
        option.setAttribute('aria-pressed', String(selected));
        option.lastChild.textContent = option.disabled ? 'Not Yet Open' : selected ? '✓ Selected' : 'Tap to Select';
      }
      launch.disabled = !selection;
    }
    function render() {
      const now = Date.now();
      const upcoming = sessions.filter(item => Date.parse(item.ends_at) > now);
      const options = upcoming.filter(item => available(item, now) || date.format(Date.parse(item.starts_at)) === date.format(Date.parse(upcoming[0].starts_at)));
      subtitle.textContent = options.length ? date.format(Date.parse(options[0].starts_at)) + ' · Choose the service for check-in.' :
        'No upcoming services are scheduled at this campus.';
      const focused = document.activeElement?.value;
      choices.replaceChildren();
      for (const item of options) {
        const open = available(item, now);
        const option = button(null, () => choose(item), { value: item.id, disabled: !open });
        option.append(el('small', item.name), el('strong', clock.format(Date.parse(item.starts_at))),
          el('span', open ? 'Check-In Is Open' : 'Opens at ' + clock.format(opens(item))),
          el('span', null, { class: 'station-pill' }));
        choices.append(option);
        if (focused === item.id) option.focus({ preventScroll: true });
      }
      const active = options.filter(item => available(item, now));
      choose(active.includes(selection) ? selection : active[0]);
    }
    section.append(header, el('h3', 'Welcome to ' + title), subtitle, choices, info, printerCheck(state.station), launch);
    render();
    state.timers.push(setInterval(render, 30_000));
    return section;
  }

  function renderShell() {
    const configuration = state.configuration;
    const org = state.organization.id;
    const organization = select(state.organizations.map(item => [item.id, item.name]), '', { required: true });
    organization.value = org;
    organization.addEventListener('change', () => void chooseOrganization(organization.value));
    const organizationField = field('Organization', organization);
    const administrator = configuration.role === 'admin';
    function dailyLink() {
      const params = new URLSearchParams({ organization: org });
      if (state.station) params.set('station', state.station.id);
      if (state.session) params.set('session', state.session.id);
      return 'staff-classroom-check-in.html?' + params;
    }
    if (administrator && requested.get('view') === 'manage') {
      const actions = el('div', null, { class: 'classroom-actions' });
      actions.append(el('a', 'Back to daily check-in', { class: 'campaign-button', href: dailyLink() }),
        el('a', 'Planning Center import', {
          href: `staff-classroom-import.html?${new URLSearchParams({ org })}`, id: 'classroom-import-link'
        }));
      if (state.organizations.length > 1) actions.append(organizationField);
      workspace.replaceChildren(actions, adminPanel(configuration));
      return;
    }

    const controls = panel(null, 'classroom-daily');
    const selectors = el('div', null, { class: 'classroom-controls' });
    if (state.organizations.length > 1) selectors.append(organizationField);
    const stations = select([], 'Choose a station');
    for (const campus of configuration.campuses) {
      const group = el('optgroup', null, { label: campus.name });
      for (const station of configuration.stations.filter(item => item.campus_id === campus.id)) {
        group.append(el('option', station.name, { value: station.id }));
      }
      if (group.childElementCount) stations.append(group);
    }
    stations.value = state.station?.id || '';
    const sessions = select([], 'Choose a session');
    const operation = el('div', null, { class: 'classroom-roster-layout' });
    selectors.append(field('Station', stations), field('Session', sessions));
    const manage = el('a', 'Manage', { class: 'campaign-button' });
    if (administrator) selectors.append(manage);
    const hint = el('p', null, { class: 'classroom-muted', role: 'status' });
    controls.append(selectors, hint);
    const resources = el('div', null, { class: 'classroom-resources', hidden: true });
    workspace.replaceChildren(controls, resources, operation);
    let assigned = [];
    void rpc('classroom_teacher_resources', { p_action: 'classes', p_payload: {} }, { stationScoped: false })
      .then(classes => {
        if (!controls.isConnected) return;
        assigned = classes.filter(room => room.organization_id === org);
        showResources();
      }).catch(() => {
        if (controls.isConnected) controls.append(el('a', 'My classrooms', { href: 'staff-classroom-check-in.html?teacher=1' }));
      });

    function showResources() {
      resources.replaceChildren();
      resources.hidden = !assigned.length;
      for (const room of assigned) {
        const section = details(`Teacher resources · ${room.name}`);
        withRoomLogo(section.querySelector('summary'), room.name);
        section.className = 'classroom-teacher';
        section.addEventListener('toggle', () => {
          if (!section.open || section.querySelector('.classroom-panel')) return;
          const session = state.session;
          const now = Date.now();
          const active = session && room.id === state.station.room_id &&
            now >= Date.parse(session.starts_at) - session.opens_minutes_before * 60_000 &&
            now <= Date.parse(session.ends_at);
          // Fixed-session resources are available only for Sunday and Wednesday services.
          const weekday = active && new Intl.DateTimeFormat('en-US', { weekday: 'short', timeZone: room.time_zone })
            .format(new Date(session.starts_at));
          section.append(classResourceTabs(room, { session: ['Sun', 'Wed'].includes(weekday) ? session : null }));
        });
        resources.append(section);
      }
      if (assigned.length) resources.append(el('a', 'My classrooms', { href: 'staff-classroom-check-in.html?teacher=1' }));
    }

    function chooseSession() {
      stopStation();
      state.session = configuration.sessions.find(item => item.id === sessions.value && item.campus_id === state.station?.campus_id) || null;
      operation.replaceChildren();
      const selected = sessions.selectedOptions[0];
      hint.textContent = state.session
        ? `${stations.selectedOptions[0].parentElement.label} · ${selected.parentElement.label}`
        : 'Choose a station and a session to open the roster. This device remembers your choices.';
      hint.hidden = !configuration.stations.length || (state.station && sessions.options.length === 1);
      if (administrator) manage.href = dailyLink() + '&view=manage';
      showResources();
      if (state.session) renderStation(operation);
      else if (state.station?.mode === 'volunteer' && configuration.role !== 'allergy_roster') {
        operation.append(servicePicker(id => {
          sessions.value = id;
          chooseSession();
          rememberStation();
          operation.querySelector('input[type="search"]')?.focus();
        }));
      } else if (state.station && sessions.options.length === 1) {
        operation.append(el('p', 'No sessions are scheduled for this station.', { class: 'classroom-muted' }));
      }
    }

    function chooseStation(preferred) {
      state.station = configuration.stations.find(item => item.id === stations.value) || null;
      const allowed = configuration.sessions.filter(item => item.campus_id === state.station?.campus_id);
      sessions.replaceChildren(el('option', 'Choose a session', { value: '' }));
      const campus = configuration.campuses.find(item => item.id === state.station?.campus_id);
      const when = new Intl.DateTimeFormat('en-US', {
        timeZone: campus?.time_zone, month: 'short', day: 'numeric', year: 'numeric',
        hour: 'numeric', minute: '2-digit', timeZoneName: 'short'
      });
      for (const item of allowed) {
        const group = el('optgroup', null, { label: when.format(new Date(item.starts_at)) });
        group.append(el('option', item.name, { value: item.id }));
        sessions.append(group);
      }
      sessions.disabled = !state.station;
      sessions.value = allowed.some(item => item.id === preferred) ? preferred : '';
      chooseSession();
    }

    if (!configuration.stations.length) controls.append(el('p', 'No stations are configured for this organization.'));
    stations.addEventListener('change', () => {
      chooseStation(state.session?.id);
      rememberStation();
    });
    sessions.addEventListener('change', () => {
      chooseSession();
      rememberStation();
    });
    chooseStation(state.session?.id);
  }

  async function chooseOrganization(id, preserve = false) {
    const saved = remembered(`${deviceKey()}:${id}`);
    const bookmark = !state.organization && (requested.has('station') || requested.has('session'));
    const priorStation = preserve ? state.station?.id : bookmark ? requested.get('station') : saved.station;
    const priorSession = preserve ? state.session?.id : bookmark ? requested.get('session') : saved.session;
    stopStation();
    state.organization = state.organizations.find(item => item.id === id);
    if (!state.organization) return;
    state.station = null;
    state.session = null;
    const scope = state.scope;
    workspace.replaceChildren();
    status.textContent = 'Loading Classroom Check-In…';
    try {
      const configuration = await staff('bootstrap');
      state.configuration = configuration;
      state.station = configuration.stations.find(item => item.id === priorStation) ||
        (!priorStation && configuration.stations.length === 1 ? configuration.stations[0] : null);
      state.session = configuration.sessions.find(item => item.id === priorSession &&
        item.campus_id === state.station?.campus_id && (bookmark || Date.parse(item.ends_at) >= Date.now())) || null;
      workspaceName.textContent = state.organization.name;
      status.textContent = '';
      renderShell();
      return true;
    } catch (error) {
      if (scope === state.scope) status.textContent = errorMessage(error);
    }
  }

  async function boot() {
    reset();
    const version = state.version;
    signIn.hidden = true;
    account.hidden = true;
    accountEmail.textContent = '';
    status.textContent = 'Checking staff access…';
    try {
      if (!auth?.client) throw new Error('The account service is unavailable.');
      const user = await auth.getUser();
      if (version !== state.version) return;
      state.user = user?.id || null;
      if (!state.user) {
        status.textContent = 'Sign in with an account that has Classroom Check-In access.';
        signIn.hidden = false;
        return;
      }
      loginBrand.remove();
      accountEmail.textContent = user.email || '';
      account.hidden = false;
      const organizations = await rpc('classroom_checkin_context');
      if (requested.has('teacher') || !organizations.length) {
        const org = requested.get('org');
        const assigned = await resourceCall('classes');
        const classes = assigned.filter(room => !org || room.organization_id === org);
        if (version !== state.version) return;
        if (classes.length) {
          // Teachers without a station grant receive organization IDs only.
          // Use the site branding only if all their assignments share one organization.
          const slugs = new Map(organizations.map(item => [item.id, item.slug]));
          const firstOrg = assigned[0].organization_id;
          if (!organizations.length && firstOrg && assigned.every(room => room.organization_id === firstOrg)) {
            slugs.set(firstOrg, siteSlug);
          }
          renderTeacherClasses(classes, slugs);
          status.textContent = '';
          return;
        }
        if (requested.has('teacher')) {
          status.textContent = 'No classrooms are assigned to this account.';
          workspace.append(el('a', 'Back to stations', { href: 'staff-classroom-check-in.html' }));
          return;
        }
      }
      state.organizations = organizations;
      if (!organizations.length) {
        status.textContent = 'This account has no Classroom Check-In access.';
        return;
      }
      const wanted = requested.get('organization') || requested.get('org') || remembered(deviceKey()).org;
      const first = organizations.find(item => item.id === wanted || item.slug === wanted) || organizations[0];
      await chooseOrganization(first.id);
    } catch (error) {
      if (version === state.version) status.textContent = errorMessage(error);
    }
  }

  function statusName(participant) {
    return {
      prechecked: participant.print_mode === 'immediate' && participant.printed_at ? 'Expected · labels waiting' : 'Expected · pre-checked',
      checked_in: 'Present', checked_out: 'Checked out', no_show: 'No-show'
    }[participant.status] || participant.status?.replaceAll('_', ' ');
  }

  function kioskPairing() {
    const section = details('Tablet Kiosk');
    const message = feedback();
    const code = el('strong', null, { id: 'classroom-kiosk-code' });
    const actions = el('div', null, { class: 'classroom-actions' });
    let expiry;

    async function pair(revoke) {
      issue.disabled = disconnect.disabled = true;
      code.textContent = '';
      clearTimeout(expiry);
      try {
        const result = await rpc('classroom_kiosk_pair', {
          p_organization: state.organization.id, p_station: state.station.id,
          p_session: state.session.id, p_revoke: revoke
        });
        if (revoke) {
          message.textContent = 'The tablet and any unused code for this session are disconnected.';
          return;
        }
        code.textContent = result.code;
        message.textContent = 'Enter this code once on the tablet within five minutes.';
        expiry = setTimeout(() => {
          code.textContent = '';
          message.textContent = 'This code has expired.';
        }, Math.max(0, Date.parse(result.expires_at) - Date.now()));
      } finally {
        issue.disabled = disconnect.disabled = false;
      }
    }

    const issue = button('Get Station Code', () => void run(issue, message, () => pair(false)));
    const disconnect = button('Disconnect Tablet', () => void run(disconnect, message, () => pair(true)));
    actions.append(issue, disconnect, code, message);
    section.append(el('p', 'Open /classroom-kiosk.html on the tablet. A new code disconnects the previous tablet for this station.'), actions);
    return section;
  }

  function renderStation(container) {
    const allergyAccess = state.configuration.role === 'allergy_roster';
    const volunteer = state.station.mode === 'volunteer';
    const roster = panel(volunteer && !allergyAccess ? 'Attendance & Security' : 'Classroom Roster');
    roster.id = 'classroom-roster';
    if (state.station.room_id) {
      const room = state.configuration.rooms.find(item => item.id === state.station.room_id);
      if (room) withRoomLogo(roster.querySelector('h2'), room.name);
    }
    const reportActions = el('div', null, { class: 'classroom-actions' });
    const reportStatus = feedback();
    const list = el('div', null, { 'aria-label': 'Live roster' });
    const title = `${state.session.name} · ${state.station.name}`;
    const scope = state.scope;
    const allergies = allergyRosterPanel(title, loseAccess);
    let roomStaff = {};
    const rosterStaff = el('div');
    roster.append(rosterStaff);
    const printRoster = button('Print Classroom Roster', () => void run(printRoster, reportStatus, async () => {
      const rows = await readRoster();
      const staff = allergyAccess ? {} : await walkthrough('room_staff', atStation());
      await printer.print(printer.roster(title, rows, statusName, staff, stationContext()));
    }));
    reportActions.append(printRoster);
    roster.append(reportActions, reportStatus, allergies.section);

    if (allergyAccess) {
      container.append(roster);
      void allergies.refresh();
      state.timers.push(setInterval(allergies.refresh, 4000));
      return;
    }

    const setup = details('Label Printer · ' + state.station.name);
    setup.className = 'station-printer-daily';
    setup.append(printerCheck(state.station));
    container.append(kioskPairing(), setup);
    const manual = button('Refresh Roster', () => void run(manual, reportStatus, refresh));
    reportActions.append(manual);
    const clock = new Intl.DateTimeFormat('en-US', {
      timeZone: stationContext().time_zone, weekday: 'long', hour: 'numeric', minute: '2-digit'
    });
    const rosterTime = el('time', clock.format(new Date(state.session.starts_at)), {
      datetime: state.session.starts_at, class: 'roster-service'
    });
    roster.querySelector('h2').after(rosterTime);
    roster.append(el('h3', 'All Participants'), el('p',
      'At pickup, choose Verify checkout. Match the family tag and confirm who is taking the child home.',
      { class: 'classroom-muted' }), list);
    const work = stationWorkspace(volunteer, () => roomStaff);
    if (volunteer) {
      const [search, ...arrivalPanels] = work.panels;
      container.append(search, familyCheckout(refresh), ...arrivalPanels, roster);
    }
    else {
      const add = button('Add Walk-In', () => {
        const search = work.panels[0];
        search.scrollIntoView({ block: 'start' });
        search.querySelector('input[type=search]').focus({ preventScroll: true });
      });
      reportActions.append(add);
      container.append(roster, ...work.panels);
    }
    const roomCount = el('div', null, { role: 'status', class: 'classroom-room-totals' });
    const board = panel('Attendance Board');
    const report = panel('Sunday at a Glance');
    if (!volunteer) {
      board.id = 'attendance-board';
      report.id = 'sunday-report';
      const sections = [roster, board, report];
      const navigation = el('nav', null, { class: 'classroom-actions', 'aria-label': 'Classroom views' });
      navigation.append(...sections.map(section => el('a', section.querySelector('h2').textContent,
        { href: '#' + section.id })));
      roster.insertBefore(roomCount, rosterStaff);
      container.prepend(navigation);
      container.append(board, report);
      sections.find(section => '#' + section.id === location.hash)?.scrollIntoView();
    }
    let active = false;

    async function readRoster() {
      return staff(allergyAccess ? 'classroom_roster' : 'roster', atStation());
    }

    function loseAccess() {
      if (scope !== state.scope) return;
      stopStation();
      container.replaceChildren();
      status.textContent = 'This account no longer has access to the station.';
    }

    function refresh() {
      void allergies.refresh();
      return refreshRoster();
    }

    async function refreshRoster() {
      if (active || scope !== state.scope || document.hidden) return;
      active = true;
      try {
        const rows = await readRoster();
        if (scope !== state.scope) return;
        const signature = JSON.stringify(rows);
        if (signature !== state.rosterSignature) {
          state.rosterSignature = signature;
          renderRoster(list, rows, refresh, volunteer ? work.openArrival : null);
          work.updateArrivalNotices(rows);
        }
        if (volunteer) await work.refreshQueue();
        if (scope !== state.scope) return;
        const assignments = await walkthrough('room_staff', atStation());
        if (scope !== state.scope) return;
        if (volunteer) {
          for (const group of list.querySelectorAll('[data-room-id]')) {
            const room = group.dataset.roomId;
            const staff = group.querySelector('.classroom-staffing');
            if (!staff) group.querySelector('h3').after(staffingNames(assignments[room]));
            else if (JSON.stringify(assignments[room]) !== JSON.stringify(roomStaff[room])) staff.replaceWith(staffingNames(assignments[room]));
          }
        } else {
          if (!rosterStaff.childElementCount || JSON.stringify(assignments) !== JSON.stringify(roomStaff)) {
            rosterStaff.replaceChildren(staffingNames(assignments[state.station.room_id]));
          }
          const summary = await rpc('classroom_attendance_summary', {
            p_organization: state.organization.id, p_station: state.station.id, p_session: state.session.id
          });
          if (scope === state.scope) renderAttendanceSummary(roomCount, board, report, summary, assignments);
        }
        roomStaff = assignments;
      } catch (error) {
        if (scope === state.scope) {
          reportStatus.textContent = errorMessage(error);
          if (error?.code === '42501') loseAccess();
        }
      } finally {
        active = false;
      }
    }

    work.setRefresh(refresh);
    if (state.session.event_key) work.loadRegistrations();
    void refresh();
    state.timers.push(setInterval(refresh, 4000));
  }

  function renderAttendanceSummary(roomCount, board, report, summary, roomStaff = {}) {
    const signature = JSON.stringify([summary, roomStaff]);
    if (board.dataset.summary === signature) return;
    board.dataset.summary = signature;
    roomCount.replaceChildren(summary.room ? roomOverview(summary.room) : el('p', 'Room totals unavailable.'));
    const roomRows = summary.rooms.map(room => [
      roomChip(room.name), room.checked_in, room.picked_up, room.expected,
      roomCapacity(room), staffingNames(roomStaff[room.id])
    ]);
    const boardHeader = el('header', null, { class: 'kids-report-header' });
    const service = el('div');
    const serviceTime = new Intl.DateTimeFormat('en-US', {
      dateStyle: 'medium', timeStyle: 'short', timeZone: stationContext().time_zone
    });
    service.append(el('h2', 'Attendance Board'), el('span', state.session.name + ' · ' + serviceTime.format(new Date(state.session.starts_at))));
    boardHeader.append(service, el('strong', `${summary.checked_in} ${summary.checked_in === 1 ? 'child' : 'kids'} checked in`, { role: 'status' }));
    board.replaceChildren(boardHeader,
      attendanceTable(['Classroom', 'Checked In', 'Picked Up', 'Expected', 'Capacity', 'Staff'], roomRows),
      el('p', sundayComparison(summary.service_check_ins, summary.prior_service_check_ins, summary.prior_sunday, ' for this service time'),
        {class: 'kids-comparison'}));

    const daily = summary.report;
    const percentage = daily.check_ins ? Math.round(100 * daily.prechecked / daily.check_ins) : 0;
    const serviceRows = daily.services.map(service => [service.name, service.check_ins]);
    const dailyRooms = daily.rooms.map(room => [room.name, room.check_ins, room.allergies ?? '', room.peak ?? '', room.capacity ?? '']);
    const exportButton = button('Export CSV', () => {
      const csv = [
        ['Date', 'Type', 'Name', 'Check-ins', 'Allergies', 'Peak', 'Capacity', 'Families', 'First-Time Families', 'App Pre-Check (%)'],
        [summary.date,'Day','All Services',daily.check_ins,'','','',daily.families,daily.first_time_families ?? '',percentage],
        ...serviceRows.map(([name, count]) => [summary.date, 'Service', name, count, '', '', '', '', '', '']),
        ...dailyRooms.map(row => [summary.date, 'Classroom', ...row, '', '', ''])
      ].map(row => row.map(value => {
        const field = String(value);
        const safe = /^[=+@\-\t\r]/.test(field) ? "'" + field : field;
        return '"' + safe.replaceAll('"', '""') + '"';
      }).join(',')).join('\r\n');
      const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
      const link = el('a', '', { href: url, download: `attendance-${summary.date}.csv` });
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    });
    const header = el('header', null, { class: 'kids-report-header' });
    const title = el('div');
    title.append(el('h2','Sunday at a Glance'),el('span',calendarDay(summary.date)));
    header.append(title, exportButton);
    const totals = el('dl', null, { class: 'kids-report-totals' });
    for (const [label, value] of [['Check-Ins', daily.check_ins], ['Families', daily.families],
      ['First-Time Families', daily.first_time_families], ['Pre-Checked in on App', percentage + '%']]) {
      const metric = el('div');
      metric.append(el('dt', label), el('dd', value ?? 'Unavailable'));
      totals.append(metric);
    }
    const services = el('div', null, { class: 'kids-service-bars' });
    const max = Math.max(1, ...daily.services.map(service => service.check_ins));
    for (const [name, count] of serviceRows) {
      const row = el('div');
      row.append(el('span', name), el('strong', count), el('progress', null, {max, value:count, 'aria-label':name}));
      services.append(row);
    }
    const peaks = daily.rooms.filter(room => room.capacity && room.peak >= room.capacity).map(room => room.name);
    report.replaceChildren(header, totals, el('h3', 'Check-Ins by Service'), services,
      attendanceTable(['Classroom', 'Check-Ins', 'Allergies', 'Peak'], dailyRooms.map(([name, count, allergies, peak, capacity]) =>
        [withRoomLogo(el('span', name)), count, allergies || '0', capacity ? peak + '/' + capacity + (peak >= capacity ? ' full' : '') : peak])),
      el('p', sundayComparison(daily.check_ins, daily.prior_sunday_check_ins, summary.prior_sunday), {class:'kids-comparison'}),
      el('a', 'View pickup counts by classroom · ' + state.session.name, { href: '#attendance-board' }));
    if (peaks.length) report.append(el('p', 'Rooms that reached capacity today include ' + peaks.join(', ') + '. Review staffing before the next service.'));
  }

  function sundayComparison(current, previous, date, scope = '') {
    if (!date || current == null) return 'Prior Sunday comparison unavailable.';
    date = calendarDay(date);
    if (previous == null) return `No matching service${scope} on Sunday, ${date}.`;
    const delta = current - previous;
    return `${current} ${current === 1 ? 'check-in' : 'check-ins'}${scope} vs. ${previous} on Sunday, ${date} (${delta > 0 ? '+' : ''}${delta}).`;
  }

  function roomOverview(room) {
    const totals = el('div', null, { class: 'classroom-overview' });
    const counts = [room.checked_in + ' checked in'];
    if (room.picked_up != null) counts.push(room.picked_up + ' picked up');
    if (room.expected != null) counts.push(room.expected + ' expected');
    totals.append(el('strong', room.name), el('span', counts.join(' · ')), el('strong', 'Capacity'),
      roomCapacity(room, false), el('p', sundayComparison(room.service_check_ins, room.prior_service_check_ins,
        room.prior_sunday, ' for this service time')));
    return totals;
  }

  function roomCapacity(room, compare = true) {
    const capacity = el('div', null, { class: 'classroom-capacity' });
    capacity.style.setProperty('--capacity-color', roomColor(room.name || ''));
    if (room.capacity == null) capacity.append('Capacity not configured');
    else {
      const open = room.capacity - room.checked_in;
      const availability = open > 0 ? `${open} open` : open === 0 ? 'Full' : `${-open} over capacity`;
      capacity.append(el('progress', null, { max: room.capacity, value: Math.min(room.capacity, room.checked_in),
        'aria-label': `Occupancy for ${room.name}` }),
        el('span', `${room.checked_in}/${room.capacity} · ${availability}`));
    }
    if (room.allergies != null) capacity.append(el('small', room.allergies === 1 ? '1 allergy' : room.allergies + ' allergies',
      {class: room.allergies ? 'kids-allergy-count' : ''}));
    if (compare) capacity.append(el('p', sundayComparison(room.service_check_ins, room.prior_service_check_ins, room.prior_sunday)));
    return capacity;
  }

  function attendanceTable(headers, rows) {
    const table = el('table');
    const heading = el('tr');
    heading.append(...headers.map(header => el('th', header, { scope: 'col' })));
    const head = el('thead');
    head.append(heading);
    const body = el('tbody');
    for (const values of rows) {
      const row = el('tr');
      for (const [column, value] of values.entries()) {
        const cell = el('td', null, { 'data-label': headers[column] });
        cell.append(value instanceof Element ? value : String(value));
        row.append(cell);
      }
      body.append(row);
    }
    table.append(head, body);
    return table;
  }

  function careTabs(section, id, render) {
    const tabs = el('div', null, { role: 'tablist', 'aria-label': 'Care Lists', class: 'classroom-care-tabs' });
    const pane = el('div', null, { id, role: 'tabpanel', tabindex: '0' });
    const keys = Object.keys(printer.careMeaning);
    function activate(index) {
      const selected = tabs.children[index];
      for (const tab of tabs.children) {
        tab.tabIndex = tab === selected ? 0 : -1;
        tab.setAttribute('aria-selected', String(tab === selected));
      }
      pane.setAttribute('aria-labelledby', selected.id);
      render(keys[index], pane);
    }
    keys.forEach((key, index) => {
      const name = key[0].toUpperCase() + key.slice(1);
      const tab = button(name, () => activate(index), {
        role: 'tab', id: id + '-' + key, 'aria-controls': id, 'data-color': key
      });
      tab.append(el('span', printer.careMeaning[key]));
      tab.addEventListener('keydown', event => {
        const next = { ArrowRight: (index + 1) % keys.length, ArrowLeft: (index + keys.length - 1) % keys.length,
          Home: 0, End: keys.length - 1 }[event.key];
        if (next == null) return;
        event.preventDefault();
        activate(next);
        tabs.children[next].focus();
      });
      tabs.append(tab);
    });
    section.append(tabs, pane);
    activate(0);
    return pane;
  }

  function allergyRosterPanel(title, loseAccess) {
    const section = el('section', null, { class: 'classroom-care', 'aria-label': 'Allergy Roster' });
    section.append(el('h3', 'Care Lists'));
    const actions = el('div', null, { class: 'classroom-actions' });
    const message = feedback();
    const list = el('div', null, { class: 'classroom-allergy-roster' });
    const filter = input('checkbox');
    const scope = state.scope;
    const pending = new Map();
    let active = false;
    let revision = 0;
    let rows = [];
    let signature;

    let color = 'red';
    const read = () => state.configuration.role === 'allergy_roster'
      ? staff('allergy_roster', atStation()) : walkthrough('roster_colors', atStation());
    const print = button('Print Selected Care List', () => void run(print, message, async () => {
      const current = state.configuration.role === 'allergy_roster' ? await staff('classroom_roster', atStation()) : await read();
      const staffing = state.configuration.role === 'allergy_roster' ? {} : await walkthrough('room_staff', atStation());
      await printer.print(printer.allergyRoster(title, current, color, staffing, stationContext()));
    }));
    actions.append(print, field('Only Participants With Own Treats', filter, 'classroom-inline'));
    const pane = careTabs(section, 'classroom-care-list', key => { color = key; render(); });
    pane.append(actions, message, list);
    filter.addEventListener('change', render);

    function render() {
      const rooms = printer.groupByRoom(rows.filter(participant =>
        participant.is_child !== false && printer.careColors(participant).includes(color) && (!filter.checked || participant.own_treats)));
      const sections = rooms.map(room => {
        const group = el('section', null, { class: 'classroom-roster-room', 'data-room-id': room.id });
        group.append(withRoomLogo(el('h3', room.name)));
        for (const participant of room.participants) {
          const card = el('article', null, { class: 'classroom-card', 'data-allergy-attendance-id': participant.id });
          const details = color === 'blue' ? participant.medical_notes : participant.allergies?.join(', ');
          card.append(el('h4', participant.name), el('p', details || printer.careMeaning[color], { class: 'classroom-alert' }));
          if (participant.emergency_note) card.append(el('p', `Emergency note: ${participant.emergency_note}`));
          const treats = input('checkbox');
          treats.checked = pending.get(participant.id) ?? participant.own_treats;
          treats.disabled = pending.has(participant.id);
          const control = field(participant.own_treats ? 'Own Treats' : 'Mark Own Treats', treats, 'classroom-inline');
          treats.setAttribute('aria-label', `Own treats from home for ${participant.name}`);
          treats.addEventListener('change', () => void run(treats, message, async () => {
            pending.set(participant.id, treats.checked);
            revision++;
            try {
              const updated = await staff('set_own_treats', atStation({ attendance_id: participant.id, own_treats: treats.checked }));
              rows = rows.map(entry => entry.id === updated.id ? { ...entry, own_treats: updated.own_treats } : entry);
              signature = JSON.stringify(rows);
              message.textContent = updated.own_treats ? `Own treats marked for ${participant.name}.` : `Own treats cleared for ${participant.name}.`;
            } finally {
              pending.delete(participant.id);
              if (scope === state.scope) render();
            }
          }));
          card.append(control);
          group.append(card);
        }
        return group;
      });
      list.replaceChildren(...sections);
      if (!sections.length) list.append(el('p', filter.checked ? 'No one on this list has treats from home.' :
        'No children on this list are checked in.', { class: 'classroom-muted' }));
    }

    async function refresh() {
      if (active || pending.size || scope !== state.scope || document.hidden) return;
      active = true;
      const currentRevision = revision;
      try {
        const current = await read();
        if (currentRevision !== revision || scope !== state.scope) return;
        const next = JSON.stringify(current);
        if (next !== signature) {
          signature = next;
          rows = current;
          render();
        }
      } catch (error) {
        if (scope === state.scope) {
          message.textContent = errorMessage(error);
          if (error?.code === '42501') loseAccess();
        }
      } finally {
        active = false;
      }
    }

    return { section, refresh };
  }

  function rosterColumns() {
    const titles = el('div', null, { class: 'roster-line roster-columns', 'aria-hidden': 'true' });
    for (const title of ['Participant', 'Checked In', 'Care', 'Status']) titles.append(el('span', title));
    return titles;
  }

  function rosterLine(person, timeZone) {
    const row = el('div', null, { class: 'roster-line' });
    const identity = el('div', null, { class: 'roster-identity' });
    identity.append(initial(person.name, person.room_name), el('h4', person.name));
    if (person.age != null) identity.append(el('small', 'Age ' + person.age));
    const clock = new Intl.DateTimeFormat('en-US', { timeZone, hour: 'numeric', minute: '2-digit' });
    const time = person.checked_in_at ? el('time', clock.format(new Date(person.checked_in_at)), {
      datetime: person.checked_in_at, title: 'Checked In'
    }) : el('span', person.status === 'prechecked' ? 'Pending' : 'Not Shown');
    const care = el('div', null, { class: 'roster-markers' });
    for (const color of printer.careColors(person)) {
      care.append(el('span', printer.careMeaning[color], { 'data-care': color }));
    }
    if (!care.childElementCount) care.append(Array.isArray(person.colors) ? 'No Markers' : 'Not Shown');
    if (person.service && person.starts_at) {
      identity.append(el('small', person.service + ' · ' + clock.format(new Date(person.starts_at))));
    }
    const pickup = person.checked_out_at ? ' · ' + clock.format(new Date(person.checked_out_at)) : '';
    const status = el('span', statusName(person) + pickup, { class: 'classroom-status-chip', 'data-state': person.status });
    row.append(identity, time, care, status);
    if (person.teacher_note) {
      const note = details('Note for this service');
      note.className = 'roster-service-note';
      note.append(el('p', person.teacher_note));
      row.append(note);
    }
    return row;
  }

  function renderRoster(target, rows, refresh, openArrival) {
    if (!rows.length) {
      target.replaceChildren(el('p', 'No participants on the roster yet.', { class: 'classroom-muted' }));
      return;
    }
    const oldRooms = new Map([...target.querySelectorAll('[data-room-id]')].map(section => [section.dataset.roomId, section]));
    const cards = new Map([...target.querySelectorAll('[data-attendance-id]')].map(card => [card.dataset.attendanceId, card]));
    const liveRooms = new Set();
    for (const participant of rows) {
      let section = oldRooms.get(participant.room_id);
      if (!section) {
        section = el('section', null, { class: 'classroom-roster-room', 'data-room-id': participant.room_id });
        const heading = el('h3');
        heading.append(roomChip(participant.room_name));
        section.append(heading, rosterColumns());
        oldRooms.set(participant.room_id, section);
        target.append(section);
      }
      liveRooms.add(participant.room_id);
      const old = cards.get(participant.id);
      const signature = JSON.stringify(participant);
      if (!old || cardContents.get(old) !== signature) {
        const card = rosterParticipant(participant, refresh, openArrival);
        cardContents.set(card, signature);
        if (old?.parentElement === section) old.replaceWith(card);
        else section.append(card);
      }
      cards.delete(participant.id);
    }
    for (const card of cards.values()) card.remove();
    for (const [id, section] of oldRooms) if (!liveRooms.has(id)) section.remove();
    target.querySelector(':scope > p')?.remove();
  }

  function rosterParticipant(participant, refresh, openArrival) {
    const card = el('article', null, { class: 'classroom-card', 'data-attendance-id': participant.id });
    const context = stationContext();
    card.append(rosterLine(participant, context.time_zone), printer.safetyDetails(participant, false, false));
    const controls = el('div', null, { class: 'roster-tools' });
    const profiles = details('Photos and Care');
    profiles.append(careEditor(participant.household_id, participant.participant_id, participant.name, participant.relationship === 'child'));
    for (const person of participant.pickup_people || []) {
      if (person.status === 'household_adult') profiles.append(careEditor(participant.household_id, person.id, person.name));
    }
    controls.append(profiles);
    const arrived = printer.formatAction(participant.checked_in_at, participant.checked_in_by_name || participant.checked_in_by, context);
    const released = printer.formatAction(participant.checked_out_at, participant.checked_out_by_name || participant.checked_out_by, context);
    if (arrived || released) card.append(el('p', [arrived && 'Checked in: ' + arrived, released && 'Checked out: ' + released]
      .filter(Boolean).join(' · '), { class: 'classroom-muted' }));
    if (participant.status === 'checked_in') {
      controls.append(checkoutForm(participant, refresh));
      if (state.station.mode === 'classroom') controls.append(contactControl(participant));
    }
    if (participant.status === 'prechecked' && openArrival) {
      controls.append(button('Open arrival desk', () => openArrival()));
    }
    card.append(controls);
    return card;
  }

  function pickupLabel(person) {
    const label = { trusted: 'Trusted pickup', not_authorized: 'Not authorized', household_adult: 'Household adult' };
    return `${person.name} · ${label[person.status] || person.status?.replaceAll('_', ' ')}`;
  }

  function checkoutForm(participant, refresh) {
    const section = details('Verify checkout');
    const people = participant.pickup_people || [];
    const list = el('ul', null, { 'aria-label': 'Checkout contacts' });
    for (const person of people) list.append(el('li', pickupLabel(person), {
      class: person.status === 'not_authorized' ? 'classroom-alert' : 'classroom-muted'
    }));
    if (people.length) section.append(list);
    const form = el('form', null, { class: 'campaign-form' });
    const person = select(people.map(entry => [entry.id, pickupLabel(entry)]), 'Choose a checkout contact', { required: true });
    if (participant.relationship === 'adult' && people.some(entry => entry.id === participant.participant_id && entry.status !== 'not_authorized')) {
      person.value = participant.participant_id;
    }
    // A shared classroom screen must never display a scanned or typed pickup credential.
    const credential = el('input', null, { type: 'password', autocomplete: 'off', spellcheck: 'false', required: true, maxlength: '128' });
    section.addEventListener('toggle', () => { if (!section.open) credential.value = ''; });
    const message = feedback();
    const warning = el('p', '', { role: 'alert', class: 'classroom-alert full' });
    form.append(field('Checkout contact', person), field('Security code or QR scan', credential), warning);
    const scanner = cameraControl(credential);
    if (scanner) form.append(scanner);
    const submit = bind(form, 'Complete checkout', message, async () => {
      const value = credential.value.trim();
      credential.value = '';
      person.disabled = true;
      try {
        const result = await staff('checkout', atStation({ attendance_id: participant.id, pickup_person_id: person.value, credential: value }));
        section.open = false;
        status.textContent = `${result?.name || participant.name} checked out.`;
        await refresh();
      } finally {
        person.disabled = false;
      }
    });
    function checkContact() {
      const contact = people.find(entry => entry.id === person.value);
      const denied = contact?.status === 'not_authorized';
      submit.disabled = !contact || denied;
      warning.hidden = !denied;
      warning.textContent = denied ? `Do not release this child to ${contact.name}. Choose an authorized pickup contact.` : '';
    }
    person.addEventListener('change', checkContact);
    checkContact();
    section.append(form);
    return section;
  }

  function contactControl(participant) {
    const actions = el('div', null, { class: 'classroom-actions' });
    const message = feedback();
    const initial = state.contactRequests.get(participant.id);
    const control = button(initial?.text ? 'Contact household again' : 'Contact household', () => void run(control, message, async () => {
      const previous = state.contactRequests.get(participant.id);
      const id = previous?.id && !previous.text ? previous.id : crypto.randomUUID();
      state.contactRequests.set(participant.id, { id });
      const result = await rpc('classroom_contact_household', {
        p_organization: state.organization.id, p_station: state.station.id,
        p_session: state.session.id, p_attendance: participant.id, p_request: id
      });
      const email = { queued: 'Email queued.', accepted: 'Email accepted for delivery.', failed: 'Email delivery failed.', unavailable: 'Email unavailable.' };
      const text = `${result.notice_created ? 'Account notice created.' : 'Account notice unavailable.'} ${email[result.email_status] || ''}`;
      state.contactRequests.set(participant.id, { id, text });
      control.textContent = 'Contact household again';
      message.textContent = text;
    }));
    message.textContent = initial?.text || '';
    actions.append(control, message);
    return actions;
  }

  function cameraControl(target, { onScan, capturedMessage = 'QR code captured. Verify the checkout contact before submitting.' } = {}) {
    if (!window.BarcodeDetector || !navigator.mediaDevices?.getUserMedia) return null;
    const wrapper = el('div', null, { class: 'classroom-scan full' });
    const video = el('video', null, { muted: true, playsinline: true, hidden: true });
    const message = feedback();
    let timer;
    let stream;
    let revision = 0;
    let reading = false;

    function stop() {
      revision++;
      state.cameras.delete(stop);
      clearInterval(timer);
      for (const track of stream?.getTracks() || []) track.stop();
      stream = null;
      video.srcObject = null;
      video.hidden = true;
      control.textContent = 'Scan with camera';
    }

    const control = button('Scan with camera', async () => {
      if (state.cameras.has(stop)) return stop();
      stopCameras();
      state.cameras.add(stop);
      control.textContent = 'Stop camera';
      const current = ++revision;
      try {
        const supported = await window.BarcodeDetector.getSupportedFormats?.();
        const formats = supported ? ['qr_code', 'code_128', 'code_39'].filter(format => supported.includes(format)) : ['qr_code'];
        if (revision !== current) return;
        if (!wrapper.isConnected) return stop();
        if (!formats.length) throw new Error('No compatible camera barcode format.');
        const detector = new window.BarcodeDetector({ formats });
        const result = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false });
        if (revision !== current || !wrapper.isConnected) {
          for (const track of result.getTracks()) track.stop();
          return;
        }
        stream = result;
        video.srcObject = stream;
        video.hidden = false;
        await video.play();
        timer = setInterval(async () => {
          if (!wrapper.isConnected || document.hidden) return stop();
          if (reading) return;
          reading = true;
          try {
            const [scan] = await detector.detect(video);
            const credential = scan?.rawValue?.trim();
            if (!credential || credential.length > 128 || current !== revision) return;
            stop();
            target.value = credential;
            target.dispatchEvent(new Event('input', { bubbles: true }));
            target.focus();
            message.textContent = capturedMessage;
            onScan?.(credential);
          } catch {
            stop();
            message.textContent = 'Camera scan failed. Enter the security code or use a handheld scanner.';
          } finally {
            reading = false;
          }
        }, 200);
      } catch {
        if (revision !== current) return;
        stop();
        message.textContent = 'Camera unavailable. Enter the security code or use a handheld scanner.';
      }
    });
    wrapper.append(control, video, message);
    return wrapper;
  }

  function familyCheckout(refresh) {
    const section = panel(null, 'station-panel station-checkout');
    section.append(stationHeading('Pickup · Scan Parent Tag', 'Checkout Mode'));
    section.setAttribute('aria-label', 'Family checkout');
    const form = el('form', null, { class: 'campaign-form' });
    const credential = input('text', { spellcheck: 'false', autocapitalize: 'off', enterkeyhint: 'go', required: true,
      maxlength: '128' });
    const message = feedback();
    const results = el('ul', null, { class: 'classroom-family-checkout-results', 'aria-label': 'Family checkout results', hidden: true });
    const review = el('dialog', null, { 'aria-label': 'Review family pickup', class: 'classroom-pickup' });
    const scanner = cameraControl(credential, { onScan: () => form.requestSubmit(), capturedMessage: 'Receipt scanned.' });
    const directions = el('div', null, { class: 'full' });
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('viewBox', '0 0 24 24');
    const code = document.createElementNS(svg.namespaceURI, 'path');
    code.setAttribute('d', 'M2 2h7v7H2z M15 2h7v7h-7z M2 15h7v7H2z M14 14h3v3h-3z M21 13v5 M14 20v2 M18 21h4');
    svg.append(code);
    directions.append(svg, el('h3', scanner ? 'Point the Tablet at the Parent’s Tag' : 'Scan the Parent’s Tag'),
      el('p', 'Scan the barcode on the security tag or type the code below.'));
    form.append(directions);
    if (scanner) form.append(scanner);
    form.append(field('Family security code or QR scan', credential));
    credential.addEventListener('keydown', event => {
      if (event.key !== 'Enter' || event.isComposing) return;
      event.preventDefault();
      form.requestSubmit();
    });
    bind(form, 'Review pickup', message, async () => {
      const value = credential.value.trim();
      if (!value) throw new Error('Scan a receipt or enter its security code.');
      credential.value = '';
      credential.disabled = true;
      results.hidden = true;
      results.replaceChildren();
      try {
        const preview = await walkthrough('pickup_review', atStation({ credential: value }));
        const proceed = await new Promise(resolve => {
          let selected = null;
          review.replaceChildren(el('h3', 'Verify Family Pickup'));
          const photos = el('div', null, { class: 'classroom-pickup-photos' });
          const options = [];
          for (const person of preview.people) {
            const item = el('div', null, { class: !person.participant && !person.authorized ? 'classroom-blocked' : null });
            if (person.photo) item.append(el('img', null, { src: 'data:image/jpeg;base64,' + person.photo,
              alt: person.name + ' profile photo', class: 'classroom-pickup-photo' }));
            else item.append(el('span', 'No Photo', { class: 'classroom-pickup-photo' }));
            item.append(el('strong', person.name));
            if (person.participant) item.append(el('span', 'Checking Out'));
            else if (!person.authorized) item.append(el('strong', 'Not Authorized', { class: 'classroom-alert' }));
            photos.append(item);
            if (!person.participant) options.push([person.id, person.name + (person.authorized ? '' : ' · NOT AUTHORIZED')]);
          }
          const picker = select(options, 'Choose the adult picking up');
          const warning = el('p', '', { role: 'alert', class: 'classroom-alert' });
          const confirm = button('Confirm Checkout', () => {
            selected = picker.value;
            review.close();
          }, { disabled: true, class: 'campaign-gold' });
          picker.addEventListener('change', () => {
            const person = preview.people.find(entry => entry.id === picker.value);
            confirm.disabled = !person?.authorized;
            warning.textContent = person && !person.authorized ? `${person.name} is NOT AUTHORIZED to check out these children.` : '';
          });
          const blocked = preview.people.filter(person => !person.participant && !person.authorized);
          if (blocked.length) review.append(el('p', 'Do not release these children to ' +
            blocked.map(person => person.name).join(', ') + '.', { role: 'alert', class: 'classroom-alert' }));
          review.append(photos, field('Pickup Contact', picker), warning, confirm, button('Cancel', () => review.close()));
          review.addEventListener('close', () => resolve(selected), { once: true });
          review.showModal();
        });
        if (!proceed) return;
        const result = await staff('checkout_family', atStation({ credential: value, pickup_person_id: proceed }));
        for (const participant of result.participants) {
          const row = el('li', null);
          row.append(el('strong', participant.name), el('span', participant.room_name));
          results.append(row);
        }
        results.hidden = !results.children.length;
        if (result.state === 'manual_required') {
          message.textContent = result.reason === 'pickup_not_authorized' ?
            'Family checkout stopped. Verify each participant’s current pickup authorization using individual checkout.' :
            'Family checkout stopped. Use individual checkout for participants currently in the room.';
        } else if (result.state === 'already_checked_out') {
          message.textContent = 'This family has already checked out.';
        } else {
          const count = result.released_count;
          message.textContent = `${count} ${count === 1 ? 'participant' : 'participants'} checked out.`;
          await refresh();
        }
      } finally {
        review.replaceChildren();
        credential.disabled = false;
        if (credential.isConnected && (document.activeElement === document.body || form.contains(document.activeElement))) {
          credential.focus();
        }
      }
    });
    section.append(form, results, el('p', 'Verify the pickup contact’s identity and authorization before releasing any children.'), review);
    return section;
  }

  function stationWorkspace(volunteer, staffing) {
    const search = panel(null, 'station-panel station-search');
    search.append(stationHeading('Find a Family'));
    search.setAttribute('aria-label', 'Find a household');
    const arrival = panel('Pre-Check-In Arrivals', 'station-panel');
    const queue = panel('App Labels Awaiting Staff Review', 'station-panel');
    const receipts = panel('Check-In Labels', 'station-panel station-receipts');
    receipts.hidden = true;
    const results = el('div', null, { 'aria-label': 'Family search results' });
    const form = el('form', null, { class: volunteer ? 'classroom-household-search' : 'classroom-controls' });
    const query = el('input', null, { type: 'search', autocomplete: 'off', maxlength: '320', required: true, enterkeyhint: 'search',
      placeholder: 'Type a last name, email, or phone…' });
    const searchStatus = feedback();
    const arrivalCredential = el('input', null, { type: 'text', autocomplete: 'off', spellcheck: 'false', required: true, maxlength: '128' });
    const arrivalResults = el('div', null);
    const arrivalMessage = feedback();
    const queueMessage = feedback();
    const queueList = el('div', null);
    const claimToken = volunteer ? crypto.randomUUID() : null;
    let refresh = async () => {};
    let searchRevision = 0;
    let searchTimer;
    const arrivals = new Map();
    let arrivalRevision = 0;
    let lookupCredential;
    let reviewedArrival;

    async function loadSearch(value) {
      clearTimeout(searchTimer);
      const revision = ++searchRevision;
      results.inert = true;
      results.setAttribute('aria-busy', 'true');
      try {
        const households = await staff('search', atStation({ query: value }));
        if (revision !== searchRevision) return;
        showFamilies(households, value ? 'No matching households.' : 'No participants are registered for this session.');
      } finally {
        if (revision === searchRevision) {
          results.inert = false;
          results.removeAttribute('aria-busy');
        }
      }
    }

    function labelCards(participants) {
      const list = el('ul', null, { class: 'station-labels', 'aria-label': 'Participant labels' });
      for (const person of participants) {
        const label = el('li');
        const child = person.is_child ?? (person.relationship === 'child');
        label.append(el('small', child ? 'Child Label' : 'Participant Label'),
          el('strong', person.name), roomChip(person.room_name));
        for (const color of printer.careColors(person)) {
          label.append(el('span', color.toUpperCase() + ' · ' + printer.careMeaning[color], { 'data-care': color }));
        }
        if (person.allergies?.length) label.append(el('span', person.allergies.join(', '), { class: 'classroom-alert' }));
        list.append(label);
      }
      return list;
    }

    async function checkIn(household, participants) {
      if (!participants.length) throw new Error('Choose at least one participant.');
      if (!household.checkin_contact_id) throw new Error('Choose an authorized check-in contact.');
      // Search omits explicit care colors. Review the latest saved profile for
      // each selected child, including changes made just before printing.
      const revision = searchRevision;
      const labels = await Promise.all(participants.map(async entry => {
        const person = household.participants.find(person => person.id === entry.participant_id);
        const room = state.configuration.rooms.find(room => room.id === entry.room_id);
        const child = person.relationship === 'child';
        const { colors } = child ? await walkthrough('profile', {
          household_id: household.household_id, person_id: person.id
        }) : {};
        return { ...person, is_child: child, colors, room_name: room.name };
      }));
      if (revision !== searchRevision) return;
      receipts.hidden = false;
      const message = feedback();
      const edit = button('Edit', () => {
        receipts.hidden = true;
        const card = [...results.children].find(entry => entry.dataset.householdId === household.household_id);
        card?.querySelector('form')?.scrollIntoView();
        card?.querySelector('form input')?.focus();
      });
      const confirm = button('Check In and Print', () => void run(confirm, message, async () => {
        const receipt = await staff('check_in', atStation({
          household_id: household.household_id, checkin_contact_id: household.checkin_contact_id, participants
        }));
        // Stamp walk-in labels with the age from the same authorized station lookup.
        for (const participant of receipt.participants) {
          const match = household.participants.find(person => person.id === participant.participant_id);
          if (match?.relationship === 'child') participant.age = match.age;
        }
        showReceipt(receipt, message);
        await refresh();
        await print(receipt);
        message.textContent = '';
      }), { class: 'campaign-gold classroom-primary-action' });
      const actions = el('div', null, { class: 'classroom-actions' });
      actions.append(edit, confirm);
      receipts.replaceChildren(el('h2', 'Review Labels'), labelCards(labels),
        el('p', 'Confirm the names, rooms and care notes. Choose Edit to change a room or remove a child.'), actions, message);
      receipts.scrollIntoView({ block: 'center' });
      confirm.focus({ preventScroll: true });
    }

    // Use only the current station's authorized roster. Search results alone
    // don't establish that anyone has checked in or that a label is ready.
    function showArrivalNotice(card) {
      const records = arrivals.get(card.dataset.householdId) || [];
      const expected = records.filter(row => row.status === 'prechecked');
      const badge = card.querySelector('.station-match-state');
      const notice = card.querySelector('.station-arrival-note');
      badge.hidden = !records.length;
      notice.hidden = !expected.length;
      if (!records.length) return;
      if (!expected.length) {
        badge.textContent = 'Checked In';
        return;
      }
      const times = expected.map(row => Date.parse(row.prechecked_at)).filter(Number.isFinite);
      const time = times.length ? new Intl.DateTimeFormat('en-US', {
        hour: 'numeric', minute: '2-digit', timeZone: stationContext().time_zone
      }).format(Math.min(...times)) : '';
      badge.textContent = ['Pre-Checked In', time].filter(Boolean).join(' · ');
      notice.firstChild.textContent = expected.every(row => row.printed_at)
        ? 'Labels have already been printed. Confirm collection at arrivals. Reprint only if a tag is missing.'
        : 'Review the pre-check-in at arrivals before printing tags.';
    }

    function updateArrivalNotices(rows) {
      arrivals.clear();
      for (const row of rows) {
        if (!row.household_id || !['prechecked', 'checked_in'].includes(row.status)) continue;
        if (!arrivals.has(row.household_id)) arrivals.set(row.household_id, []);
        arrivals.get(row.household_id).push({
          status: row.status, prechecked_at: row.prechecked_at, printed_at: row.printed_at
        });
      }
      for (const card of results.querySelectorAll('article[data-household-id]')) showArrivalNotice(card);
    }

    function showFamilies(households, empty, setupRooms) {
      results.replaceChildren();
      if (!households.length) results.append(el('p', empty, { class: 'classroom-muted' }));
      const options = {
        checkIn, compact: households.length > 1, setupRooms,
        openArrival: volunteer ? () => {
          arrival.scrollIntoView({ block: 'center' });
          arrivalCredential.focus({ preventScroll: true });
        } : null,
        reprintFamily: async household => {
          const receipt = await walkthrough('reprint_family', atStation({ household_id: household.household_id }));
          if (!receipt) throw new Error('This household has no labels for the selected session.');
          await print(receipt);
        },
        refreshFamilies: household => {
          if (household && !query.value.trim()) query.value = household.checkin_contact_phone || household.household_name;
          return loadSearch(query.value.trim());
        }
      };
      for (const household of households) {
        const card = familyCard(household, options);
        showArrivalNotice(card);
        results.append(card);
      }
    }

    async function print(receipt, { queued = false } = {}) {
      if (state.printing) throw new Error('Finish the open print dialog first.');
      const scope = state.scope;
      const needsClaim = queued || (receipt.print_mode === 'immediate' && !receipt.printed_at);
      const claim = { receipt_id: receipt.id, claim_token: claimToken };
      const alreadyOffered = state.offeredPrints.has(receipt.id);
      let acquired = false;
      state.printing = true;
      try {
        const labels = needsClaim ? await staff('print_claim', atStation(claim)) : receipt;
        if (!labels) throw new Error('Another station is handling these labels.');
        acquired = needsClaim;
        const settings = await walkthrough('settings');
        await printer.print(printer.labels(labels, state.organization.slug, settings.print_enabled,
          { ...stationContext(), room_staff: staffing() }));
        if (scope === state.scope && !receipt.printed_at) {
          state.offeredPrints.add(receipt.id);
          for (const region of [queueList, arrivalResults, receipts]) {
            for (const control of region.querySelectorAll('[data-ack-print]')) {
              if (control.dataset.ackPrint === receipt.id) control.disabled = false;
            }
          }
        }
      } catch (error) {
        if (scope === state.scope && acquired && !alreadyOffered) {
          // A failed dialog can release early. An abandoned tab is recovered by lease expiry.
          await staff('print_release', atStation(claim)).catch(() => {});
        }
        throw error;
      } finally {
        if (scope === state.scope) {
          state.printing = false;
        }
      }
    }

    async function acknowledgePrint(receiptId, credential) {
      const updated = await staff('print_ack', atStation({
        receipt_id: receiptId, claim_token: claimToken, credential, staff_confirmed: true
      }));
      state.offeredPrints.delete(receiptId);
      if (reviewedArrival?.id === receiptId) presentArrival(updated, reviewedArrival.credential);
    }

    function showReceipt(receipt, message) {
      receipts.hidden = false;
      const heading = el('h2', 'Check-In Labels');
      const stamp = receipt.created_at && new Intl.DateTimeFormat('en-US', {
        hour: 'numeric', minute: '2-digit', timeZone: stationContext().time_zone
      }).format(new Date(receipt.created_at));
      const confirmed = el('span', ['✓ Checked In', stamp].filter(Boolean).join(' · '), { class: 'station-pill' });
      const summary = [state.station.name, receipt.security_code && 'Security Code ' + receipt.security_code].filter(Boolean);
      message.textContent = 'Opening the print dialog…';
      const actions = el('div', null, { class: 'classroom-actions' });
      const reprint = button('Reprint Tags', () => void run(reprint, message, () => print(receipt)), { class: 'classroom-secondary-action' });
      const done = button('Done / Next Family', () => {
        resetSearch();
        query.value = '';
        query.focus();
      }, { class: 'classroom-primary-action' });
      done.disabled = true;
      const mark = button('Mark labels printed', () => void run(mark, message, async () => {
        await staff('print_ack', atStation({
          receipt_id: receipt.id, credential: receipt.security_code, staff_confirmed: true, walk_in: true
        }));
        state.offeredPrints.delete(receipt.id);
        mark.remove();
        done.disabled = false;
        message.textContent = 'Labels confirmed. Give the family their tags.';
        done.focus({ preventScroll: true });
      }), { disabled: true, 'data-ack-print': receipt.id });
      actions.append(reprint, mark, done);
      receipts.replaceChildren(confirmed, heading, el('p', summary.join(' · ')), labelCards(receipt.participants),
        el('p', 'Check the labels at the printer. Confirm each room with the family and remind them to keep their security tag for pickup.'),
        actions, message);
      receipts.scrollIntoView({ block: 'center' });
      reprint.focus({ preventScroll: true });
    }

    function presentArrival(receipt, credential) {
      reviewedArrival = { id: receipt.id, credential };
      const message = feedback();
      const actions = el('div', null, { class: 'classroom-actions' });
      const printed = Boolean(receipt.printed_at);
      const confirmation = button('Done / Next Family', () => void run(confirmation, message, async () => {
        const revision = arrivalRevision;
        const completed = await staff('arrival_complete', atStation({ receipt_id: receipt.id, credential }));
        if (revision === arrivalRevision) {
          reviewedArrival = null;
          arrivalCredential.value = '';
          arrivalResults.replaceChildren(el('p', `${completed.participants.map(participant => participant.name).join(', ')} now present.`));
        }
        await refresh();
      }), { disabled: !printed, class: 'campaign-gold classroom-primary-action' });
      let acknowledge;
      if (!printed) {
        acknowledge = button('Mark labels printed', () => void run(acknowledge, message, async () => {
          await acknowledgePrint(receipt.id, credential);
          await refresh();
        }), { disabled: !state.offeredPrints.has(receipt.id), 'data-ack-print': receipt.id });
      }
      const reprint = button(printed ? 'Reprint Tags' : 'Print Labels', () => void run(reprint, message, async () => {
        let current = await staff('arrival_lookup', atStation({ credential }));
        if (current.print_mode === 'immediate' && !current.printed_at && !state.offeredPrints.has(current.id)) {
          current = await reviewQueuedLabels(current);
        }
        await print(current);
        if (acknowledge) {
          message.textContent = 'Mark the labels printed after checking the printer.';
        } else {
          confirmation.disabled = false;
          message.textContent = 'Confirm pickup after the adult has collected the labels.';
        }
      }), { class: printed ? 'classroom-secondary-action' : '' });
      let editor;
      if (!printed && !state.offeredPrints.has(receipt.id)) {
        editor = details('Edit Before Printing');
        const editForm = el('form', null, { class: 'campaign-form' });
        const rooms = state.configuration.rooms.filter(room => room.campus_id === state.station.campus_id && room.active !== false);
        for (const person of receipt.participants) {
          const keep = input('checkbox', { name: 'keep', value: person.id, checked: true });
          editForm.append(field('Keep ' + person.name, keep, 'classroom-inline'));
          if (receipt.print_mode === 'immediate') {
            const room = select(rooms.map(entry => [entry.id, entry.name]), '', { name: 'room-' + person.id, required: true });
            room.value = person.room_id;
            keep.addEventListener('change', () => { room.disabled = !keep.checked; });
            editForm.append(field('Room for ' + person.name, room));
          }
        }
        bind(editForm, 'Save Label Changes', message, async () => {
          const fields = new FormData(editForm);
          const keep = fields.getAll('keep');
          if (!keep.length) throw new Error('Keep at least one participant from this receipt.');
          const updated = receipt.print_mode === 'immediate'
            ? await reviewQueuedLabels(receipt, keep.map(id => ({ id, room_id: fields.get('room-' + id) })))
            : await rpc('classroom_edit_unprinted_arrival', {
            p_org: state.organization.id, p_station: state.station.id, p_session: state.session.id,
            p_receipt: receipt.id, p_credential: credential, p_keep: keep
          });
          presentArrival(updated, credential);
        });
        editor.append(editForm);
      }
      actions.append(reprint);
      if (acknowledge) actions.append(acknowledge);
      actions.append(confirmation);
      let instructions = 'Check each printed label before you mark it printed. Confirm collection when the adult has the labels.';
      if (printed) instructions = 'Labels are waiting for pickup. Confirm after the adult collects them.';
      else if (receipt.print_mode === 'immediate') instructions = 'Review the app’s labels before printing. Confirm the print before pickup.';
      arrivalResults.replaceChildren(
        el('h3', receipt.participants.map(participant => participant.name).join(', ')), labelCards(receipt.participants),
        el('p', instructions), actions, message
      );
      if (editor) arrivalResults.insertBefore(editor, actions);
      if (receipt.print_mode === 'arrival' && !printed) {
        // A family tablet can print but cannot acknowledge the print. The
        // staffed desk checks the family's labels without printing another set.
        const tablet = details('Printed on a Tablet');
        const verified = input('checkbox');
        verified.addEventListener('change', () => {
          acknowledge.disabled = !verified.checked && !state.offeredPrints.has(receipt.id);
        });
        tablet.append(field('I checked the tablet labels against these names and rooms.', verified, 'classroom-inline'));
        arrivalResults.insertBefore(tablet, actions);
      }
    }

    function reviewQueuedLabels(receipt, selection) {
      return rpc('classroom_review_queued_labels', {
        p_org: state.organization.id, p_station: state.station.id, p_session: state.session.id,
        p_receipt: receipt.id, ...(selection ? { p_selection: selection } : {})
      });
    }

    async function refreshQueue() {
      const rows = await staff('print_queue', atStation({ claim_token: claimToken }));
      const signature = JSON.stringify(rows.map(row => [row.id, row.participants]));
      if (signature !== state.queueSignature || !queueList.childElementCount) {
        state.queueSignature = signature;
        queueList.replaceChildren();
        if (!rows.length) queueList.append(el('p', 'No labels waiting to print.', { class: 'classroom-muted' }));
        for (const receipt of rows) {
          const row = el('article', null, { class: 'classroom-card', 'data-print-receipt': receipt.id });
          const actions = el('div', null, { class: 'classroom-actions' });
          const confirmPrinted = button('Mark labels printed', () => void run(confirmPrinted, queueMessage, async () => {
            await acknowledgePrint(receipt.id);
            queueMessage.textContent = 'Labels are waiting for pickup.';
            await refresh();
          }), { disabled: !state.offeredPrints.has(receipt.id), 'data-ack-print': receipt.id });
          const review = button('Review Labels', () => void run(review, queueMessage, async () => {
            const latest = await rpc('classroom_read_queued_review', {
              p_org: state.organization.id, p_station: state.station.id, p_session: state.session.id, p_receipt: receipt.id
            });
            presentArrival(latest, latest.scan_token);
            arrival.scrollIntoView({ block: 'nearest' });
          }), { class: 'campaign-gold classroom-primary-action' });
          row.append(el('h3', receipt.participants.map(participant => participant.name).join(', ')));
          actions.append(review, confirmPrinted);
          row.append(actions);
          queueList.append(row);
        }
      }

    }

    const modes = el('div', null, { class: 'station-modes', role: 'group', 'aria-label': 'Search by' });
    // Pasted phone numbers and email addresses work on the initial search.
    // Choosing a tab explicitly switches both the keyboard and validation.
    let chosenMode = '';
    function selectMode(mode) {
      for (const item of modes.children) item.setAttribute('aria-pressed', String(item.value === mode));
      query.inputMode = mode;
    }
    for (const [label, mode, hint] of [['Last Name', 'text', 'Enter a last name'], ['Email', 'email', 'Enter the full email address'],
      ['Phone', 'tel', 'Enter at least three digits']]) {
      const choice = button(label, () => {
        if (query.inputMode !== mode) {
          query.value = '';
          resetSearch();
        }
        chosenMode = mode;
        selectMode(mode);
        query.placeholder = hint;
        query.focus();
        query.select();
      }, { value: mode, 'aria-pressed': String(mode === 'text') });
      modes.append(choice);
    }
    function searchProblem(value) {
      const phone = /^[+()\d.\s-]+$/.test(value);
      const mode = chosenMode || (value.includes('@') ? 'email' : phone ? 'tel' : 'text');
      selectMode(mode);
      if (mode === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) return 'Enter the full email address.';
      if (mode === 'tel' && (!phone || value.replace(/\D/g, '').length < 3)) return 'Enter at least three phone digits.';
      if (mode === 'text' && (value.length < 2 || phone || value.includes('@'))) return 'Enter at least two letters of a name.';
      return '';
    }
    function resetSearch() {
      clearTimeout(searchTimer);
      searchRevision++;
      searchStatus.textContent = '';
      results.replaceChildren();
      results.inert = false;
      results.removeAttribute('aria-busy');
      receipts.hidden = true;
      receipts.replaceChildren();
    }
    query.addEventListener('input', () => {
      resetSearch();
      const value = query.value.trim();
      if (searchProblem(value)) return;
      searchTimer = setTimeout(() => {
        if (query.isConnected) void run(null, searchStatus, () => loadSearch(value));
      }, 400);
    });
    form.append(field('Last name, email, or phone', query));
    bind(form, 'Search', searchStatus, () => {
      const value = query.value.trim();
      const problem = searchProblem(value);
      if (problem) throw new Error(problem);
      return loadSearch(value);
    });
    const creation = volunteer ? familyCreation((household, setupRooms) => {
      resetSearch();
      showFamilies([household], '', setupRooms);
      results.scrollIntoView({ block: 'nearest' });
    }) : null;
    search.append(modes, form);
    results.className = 'station-matches';
    if (creation) {
      creation.control.addEventListener('click', () => { query.value = ''; resetSearch(); });
      search.append(creation.control);
    }
    if (state.session.event_key) {
      const registrations = button('Show registered participants', () => void run(registrations, searchStatus, () => {
        query.value = '';
        return loadSearch('');
      }));
      search.append(registrations);
    }
    if (creation) search.append(creation.section);
    search.append(results);

    async function reviewArrival() {
      const credential = arrivalCredential.value.trim();
      if (!credential || lookupCredential === credential || reviewedArrival?.credential === credential) return;
      const revision = ++arrivalRevision;
      const scope = state.scope;
      lookupCredential = credential;
      reviewedArrival = null;
      arrivalResults.replaceChildren();
      arrivalMessage.textContent = 'Looking up arrival…';
      try {
        const receipt = await staff('arrival_lookup', atStation({ credential }));
        if (revision !== arrivalRevision || scope !== state.scope) return;
        arrivalMessage.textContent = '';
        presentArrival(receipt, credential);
      } catch (error) {
        if (revision === arrivalRevision && scope === state.scope) arrivalMessage.textContent = errorMessage(error);
      } finally {
        if (revision === arrivalRevision) lookupCredential = null;
      }
    }

    const arrivalForm = el('form', null, { class: 'campaign-form' });
    arrivalForm.append(field('Arrival security code or QR scan', arrivalCredential));
    const scanner = cameraControl(arrivalCredential, {
      onScan: () => void reviewArrival(), capturedMessage: 'Security tag scanned.'
    });
    if (scanner) arrivalForm.append(scanner);
    arrivalCredential.addEventListener('input', () => {
      arrivalRevision++;
      lookupCredential = null;
      reviewedArrival = null;
      arrivalResults.replaceChildren();
      arrivalMessage.textContent = '';
      if (/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(arrivalCredential.value.trim())) {
        void reviewArrival();
      }
    });
    arrivalForm.append(el('button', 'Review arrival', { type: 'submit', class: 'campaign-gold' }), arrivalMessage);
    arrivalForm.addEventListener('submit', event => {
      event.preventDefault();
      void reviewArrival();
    });
    arrival.append(arrivalForm, arrivalResults);
    queue.append(queueMessage, queueList);
    return {
      panels: volunteer ? [search, arrival, queue, receipts] : [search, receipts],
      refreshQueue, updateArrivalNotices,
      openArrival() { arrivalCredential.focus(); },
      loadRegistrations() { void run(null, searchStatus, () => loadSearch('')); },
      setRefresh(value) { refresh = value; }
    };
  }

  function gradeName(grade) {
    const value = String(grade).trim().toLowerCase();
    if (['-1', 'pre-k', 'prek', 'pre k', 'preschool', 'pk'].includes(value)) return 'Pre-K';
    if (['0', 'k', 'kg', 'kindergarten'].includes(value)) return 'Kindergarten';
    if (/^\d+$/.test(value)) return `Grade ${value}`;
    return grade;
  }

  function staleAllergies(participant) {
    if (!participant.allergy_confirmed_at) return true;
    const sixMonths = new Date();
    const day = sixMonths.getDate();
    sixMonths.setDate(1);
    sixMonths.setMonth(sixMonths.getMonth() - 6);
    const lastDay = new Date(sixMonths.getFullYear(), sixMonths.getMonth() + 1, 0).getDate();
    sixMonths.setDate(Math.min(day, lastDay));
    return new Date(participant.allergy_confirmed_at) < sixMonths;
  }

  function roomOptions(participant) {
    const eligible = state.configuration.rooms.filter(room => room.active !== false &&
      room.campus_id === state.station.campus_id && participant.eligible_room_ids?.includes(room.id));
    // An assignment-only room is eligible only with a current household assignment.
    // Walk-ins without an assignment keep the server's age and grade placement.
    const assigned = eligible.filter(room => room.assignment_only);
    return (assigned.length ? assigned : eligible)
      .filter(room => !state.station.room_id || room.id === state.station.room_id)
      .map(room => [room.id, room.name]);
  }

  function assignToRoom(household, participant, rooms, refreshFamilies) {
    const container = el('div', null, { class: 'classroom-actions' });
    const room = select(rooms.map(entry => [entry.id, entry.name]), 'Choose an assignment-only room');
    const message = feedback();
    const assign = button(`Assign ${participant.name} to room`, () => void run(assign, message, async () => {
      const chosen = rooms.find(entry => entry.id === room.value);
      if (!chosen) throw new Error('Choose an assignment-only room.');
      await staff('assign_participant_to_room', {
        room_id: chosen.id, household_id: household.household_id, participant_id: participant.id
      });
      await refreshFamilies(household);
      status.textContent = `${participant.name} assigned to ${chosen.name}.`;
    }));
    container.append(field(`Assignment room for ${participant.name}`, room), assign, message);
    return container;
  }

  function checkInContacts(household, participant) {
    if (Array.isArray(participant.pickup_people)) {
      return participant.pickup_people.filter(person => ['trusted', 'household_adult'].includes(person.status))
        .map(person => [person.id, person.status === 'trusted' ? pickupLabel(person) : person.name]);
    }
    if (participant.relationship === 'adult') return [[participant.id, participant.name]];
    return (household.guardians || [{ id: household.checkin_contact_id, name: household.checkin_contact_name }])
      .filter(person => person.id).map(person => [person.id, person.name]);
  }

  function roomColor(name) {
    const palette = [
      [/nursery|infant/i, '#27a776'], [/toddler/i, '#ffb400'], [/preschool|pre[- ]?k/i, '#f37d16'],
      [/k\s*[-–]\s*2|early elementary/i, '#205bd0'], [/3\s*[-–]\s*5|upper elementary|level up/i, '#167040']
    ];
    return palette.find(([pattern]) => pattern.test(name))?.[1] || '#385875';
  }

  function roomChip(name) {
    const chip = el('span', name, { class: 'classroom-room-chip' });
    const color = roomColor(name);
    chip.style.setProperty('--room-chip-color', color);
    if (['#27a776', '#ffb400', '#f37d16'].includes(color)) chip.classList.add('classroom-room-chip-dark');
    return withRoomLogo(chip);
  }

  function initial(name, room) {
    const icon = el('span', name?.trim()[0]?.toUpperCase(), { class: 'station-avatar', 'aria-hidden': 'true' });
    if (room) {
      const color = roomColor(room);
      icon.style.setProperty('--room-chip-color', color);
      if (['#27a776', '#ffb400', '#f37d16'].includes(color)) icon.style.color = '#17140d';
    }
    return icon;
  }

  function familyCard(household, { checkIn, refreshFamilies, reprintFamily, compact, setupRooms, openArrival }) {
    const card = el('article', null, { class: 'classroom-card station-family', 'data-household-id': household.household_id });
    const intro = el('header', null, { class: 'station-heading' });
    const identity = el('div');
    const badge = el('span', null, { class: 'station-pill station-match-state', hidden: true });
    intro.append(initial(household.household_name), identity, badge);
    const notice = el('aside', null, { class: 'station-arrival-note', hidden: true });
    notice.append(el('p'));
    if (openArrival) notice.append(button('Go to Arrivals', openArrival));
    const form = el('form', null, { class: 'classroom-section', hidden: true });
    const message = feedback();
    const preview = el('div', null, { class: 'station-family-preview', hidden: compact });
    const kids = household.participants.filter(person => person.relationship === 'child');
    const people = kids.length ? kids : household.participants;
    const contacts = new Map(household.participants.map(person => [person.id, checkInContacts(household, person)]));
    const guardianNames = (household.guardians || []).filter(guardian =>
      people.some(person => contacts.get(person.id).some(([id]) => id === guardian.id))).map(guardian => guardian.name);
    const guardianSummary = guardianNames.length ? guardianNames.join(' & ') : household.checkin_contact_name;
    const childSummary = kids.map(child => child.name.split(' ')[0] + (child.age == null ? '' : ' (' + child.age + ')'));
    identity.append(el('h3', household.household_name));
    if (childSummary.length) identity.append(el('small', childSummary.join(' · '), { class: 'station-kid-summary' }));
    identity.append(el('small', [guardianSummary, household.checkin_contact_phone].filter(Boolean).join(' · ')));
    const rows = el('div', null, { class: 'station-family-members' });
    rows.append(el('h4', kids.length ? 'Children in This Family' : 'Family Members'));
    for (const person of people) {
      const item = el('div');
      const rooms = roomOptions(person);
      const room = rooms.find(([id]) => id === setupRooms?.get(person.id))?.[1] || (rooms.length === 1 ? rooms[0][1] : '');
      const detail = [person.name, person.age != null ? 'Age ' + person.age : kids.length ? 'Child' : 'Participant', room];
      item.append(initial(person.name, room), el('strong', detail.filter(Boolean).join(' · ')));
      if (person.allergies?.length) item.append(el('span', person.allergies.join(', '), { class: 'classroom-alert' }));
      else if (person.allergy_confirmed_at) item.append(el('small', 'No Known Allergies'));
      rows.append(item);
    }
    const chooseContact = el('div', null, { class: 'station-options station-contacts', role: 'group', 'aria-label': 'Checking In With' });
    const prompt = el('strong', 'Who is checking them in?', { class: 'classroom-parent-prompt' });
    preview.append(rows);
    const toggle = button('Family Details', () => {
      preview.hidden = !preview.hidden;
      card.classList.toggle('station-compact', preview.hidden);
      toggle.textContent = preview.hidden ? 'Family Details' : 'Hide Details';
      toggle.setAttribute('aria-expanded', String(!preview.hidden));
    }, { 'aria-expanded': 'false', class: 'classroom-secondary-action' });
    if (compact) {
      card.classList.add('station-compact');
      intro.append(toggle);
    }
    const proceed = button('Continue', () => {
      card.classList.remove('station-compact');
      form.hidden = false;
      preview.hidden = true;
      actions.hidden = true;
      toggle.hidden = true;
      contact.focus({ preventScroll: true });
      card.scrollIntoView({ block: 'start' });
    }, { class: 'classroom-primary-action' });
    const back = button('← Back', () => {
      form.hidden = true;
      preview.hidden = false;
      actions.hidden = false;
      toggle.hidden = false;
      toggle.textContent = 'Hide Details';
      toggle.setAttribute('aria-expanded', 'true');
      proceed.focus({ preventScroll: true });
      card.scrollIntoView({ block: 'start' });
    }, { class: 'classroom-secondary-action' });
    const reprint = button('Reprint Tags', () => void run(reprint, message, () => reprintFamily(household)),
      { class: 'classroom-secondary-action' });
    const actions = el('div', null, { class: 'classroom-actions' });
    actions.append(proceed, reprint);
    card.append(intro, prompt, chooseContact, preview, notice, actions, message);
    const today = el('section', null, { 'aria-label': 'Classrooms today' });
    const count = el('strong', null, { role: 'status', class: 'station-selection' });
    const grid = el('div', null, { class: 'station-children' });
    const selection = [];
    const assignmentRooms = state.configuration.role === 'admin' ? state.configuration.rooms.filter(room =>
      room.active !== false && room.assignment_only && room.campus_id === state.station.campus_id) : [];
    const allContacts = new Map([...contacts.values()].flat());
    const contact = select([], 'Choose a check-in contact', { required: true });
    const contactStatus = feedback();
    // Keep guardians available for contact and profile updates. Adults only
    // need a row here for eligible rooms, event registration or management.
    const candidates = household.participants.filter(person => person.relationship !== 'adult' ||
      person.registered || state.configuration.role === 'admin' || roomOptions(person).length);
    const title = candidates.every(person => person.relationship === 'child') ?
      'Choose Kids and Classrooms' : 'Choose Participants and Classrooms';
    form.append(back, el('h4', title), field('Check-In Contact', contact), contactStatus, grid, today, count);

    function refreshRooms() {
      const checked = selection.filter(item => item.include.checked);
      const ids = new Set(checked.map(item => item.room.value).filter(Boolean));
      const rooms = state.configuration.rooms.filter(room => ids.has(room.id));
      today.hidden = !rooms.length;
      today.replaceChildren(el('h4', 'Classrooms Today'));
      for (const room of rooms) today.append(roomChip(room.name));
      const kidsOnly = checked.every(item => item.participant.relationship === 'child');
      count.textContent = checked.length + (kidsOnly ? ' kid' : ' participant') + (checked.length === 1 ? '' : 's') + ' selected';
    }

    function markContact() {
      for (const choice of chooseContact.children) {
        const active = choice.value === contact.value;
        choice.setAttribute('aria-pressed', String(active));
        choice.lastChild.textContent = active ? '✓ Selected' : 'Tap to Select';
      }
    }
    contact.addEventListener('change', markContact);

    function refreshContacts() {
      const selected = selection.filter(item => item.include.checked).map(item => item.participant);
      // Initially show contacts authorized for at least one child. Once participants
      // are chosen, only contacts authorized for the entire selection remain.
      const permits = (participant, id) => contacts.get(participant.id).some(([contactId]) => contactId === id);
      const allowed = [...allContacts].filter(([id]) => selected.length ?
        selected.every(person => permits(person, id)) : people.some(person => permits(person, id)));
      const previous = contact.value;
      contact.replaceChildren(el('option', 'Choose a check-in contact', { value: '' }));
      for (const [id, name] of allowed) contact.append(el('option', name, { value: id }));
      const self = selected.length === 1 && selected[0].relationship === 'adult' ? selected[0].id : null;
      contact.value = [previous, self, household.checkin_contact_id].find(id => allowed.some(([option]) => option === id)) ||
        (allowed.length === 1 ? allowed[0][0] : '');
      chooseContact.replaceChildren();
      for (const [id, name] of allowed) {
        const choice = button(null, () => {
          contact.value = id;
          markContact();
        }, { value: id, 'aria-label': name });
        const guardian = household.guardians?.find(person => person.id === id);
        choice.append(el('strong', name));
        if (guardian?.phone) choice.append(el('small', guardian.phone));
        choice.append(el('span', null, { class: 'station-pill' }));
        chooseContact.append(choice);
      }
      prompt.hidden = chooseContact.hidden = !allowed.length;
      markContact();
      contactStatus.textContent = selected.length > 1 && !allowed.length ?
        'These participants have no shared authorized contact. Check them in separately.' : '';
    }

    for (const participant of candidates) {
      const section = el('section', null, { 'data-participant-id': participant.id });
      const row = el('div', null, { class: 'classroom-participant' });
      const include = el('input', null, { type: 'checkbox' });
      const available = roomOptions(participant);
      const room = select(available, 'Choose a room');
      const roomField = field(`Room for ${participant.name}`, room);
      roomField.hidden = true;
      if (available.length === 1) room.value = available[0][0];
      const chosenRoom = setupRooms?.get(participant.id);
      if (chosenRoom && available.some(([id]) => id === chosenRoom)) {
        room.value = chosenRoom;
        roomField.hidden = false;
        include.checked = room.required = true;
      }
      if (!available.length) include.disabled = true;
      include.addEventListener('change', () => {
        room.required = include.checked;
        roomField.hidden = !include.checked;
        refreshContacts();
        refreshRooms();
      });
      room.addEventListener('change', refreshRooms);
      const label = field(participant.name, include, 'classroom-inline');
      label.prepend(initial(participant.name, available.length === 1 ? available[0][1] : null), include);
      row.append(label, roomField);
      section.append(row);
      const description = [participant.age == null ? '' : `Age ${participant.age}`, participant.grade == null ? '' : gradeName(participant.grade), participant.registered ? 'Registered for this event' : ''].filter(Boolean);
      if (description.length) section.append(el('p', description.join(' · '), { class: 'classroom-muted' }));
      if (!available.length) section.append(el('p', 'No eligible rooms for this participant in this session.', { class: 'classroom-alert' }));
      section.append(printer.safetyDetails(participant), careEditor(household.household_id, participant.id, participant.name, participant.relationship === 'child'));
      if (staleAllergies(participant)) section.append(el('p', 'Confirm the allergy information with the participant or household contact.', { class: 'classroom-muted' }));
      if (participant.registered && available.length) {
        const actions = el('div', null, { class: 'classroom-actions' });
        for (const [roomId, roomName] of available) {
          const label = available.length === 1 ? `Check in ${participant.name}` : `Check in ${participant.name} to ${roomName}`;
          const quick = button(label, () => void run(quick, message, () => {
            const allowed = contacts.get(participant.id);
            const preferred = [participant.relationship === 'adult' ? participant.id : null, contact.value, household.checkin_contact_id];
            const guardianId = preferred.find(id => allowed.some(([option]) => option === id)) || allowed[0]?.[0];
            return checkIn({ ...household, checkin_contact_id: guardianId }, [{ participant_id: participant.id, room_id: roomId }]);
          }));
          actions.append(quick);
        }
        section.append(actions);
      }
      if (!participant.registered && state.configuration.role === 'admin' && eventSource(state.session.event_key) === 'manual') {
        const register = button(`Register ${participant.name} for this event`, () => void run(register, message, async () => {
          await staff('register_participant', { session_id: state.session.id, household_id: household.household_id, participant_id: participant.id });
          await refreshFamilies();
        }));
        section.append(register);
      }
      if (assignmentRooms.length) section.append(assignToRoom(household, participant, assignmentRooms, refreshFamilies));
      grid.append(section);
      selection.push({ participant, include, room });
    }
    refreshContacts();
    refreshRooms();
    for (const [personId, name] of allContacts) {
      if (!candidates.some(person => person.id === personId))
        form.append(careEditor(household.household_id, personId, name));
    }
    if (selection.length) bind(form, 'Check in selected participants', message, async () => {
      const participants = selection.filter(item => item.include.checked).map(item => ({ participant_id: item.participant.id, room_id: item.room.value }));
      if (participants.some(participant => !participant.room_id)) throw new Error('Choose a room for each participant checking in.');
      await checkIn({ ...household, checkin_contact_id: contact.value }, participants);
    }).classList.add('classroom-primary-action');
    card.append(form);
    if (state.configuration.role === 'admin') card.append(pickupEditor(household));
    return card;
  }

  function trimmed(value) { return String(value || '').trim(); }

  function pickupEditor(household) {
    const section = details('Manage authorized and blocked checkout contacts');
    const form = el('form', null, { class: 'campaign-form' });
    const participant = select(household.participants.map(item => [item.id, item.name]), 'Choose a participant', { required: true });
    const existing = select([], 'Add a new person');
    const first = el('input', null, { maxlength: '100', required: true, autocomplete: 'off' });
    const last = el('input', null, { maxlength: '100', required: true, autocomplete: 'off' });
    const phone = el('input', null, { type: 'tel', maxlength: '40', autocomplete: 'off' });
    const access = select([['trusted', 'Trusted pickup'], ['not_authorized', 'Not authorized']], 'Choose a status', { required: true });
    const message = feedback();
    let people = [];

    function update() {
      const current = people.find(item => item.id === existing.value);
      first.disabled = Boolean(current);
      last.disabled = Boolean(current);
      phone.disabled = Boolean(current);
      access.value = ['trusted', 'not_authorized'].includes(current?.status) ? current.status : '';
    }

    function options() {
      existing.replaceChildren(el('option', 'Add a new person', { value: '' }));
      const selected = household.participants.find(item => item.id === participant.value);
      people = (selected?.pickup_people || (selected ? [{
        id: household.checkin_contact_id, name: household.checkin_contact_name, status: 'household_adult'
      }] : [])).filter(person => person.id !== selected?.id);
      for (const person of people) existing.append(el('option', pickupLabel(person), { value: person.id }));
      update();
    }

    participant.addEventListener('change', options);
    existing.addEventListener('change', update);
    form.append(field('Participant', participant), field('Existing checkout contact', existing), field('First name', first),
      field('Last name', last), field('Phone', phone), field('Pickup status', access));
    bind(form, 'Save pickup status', message, async () => {
      const choice = household.participants.find(item => item.id === participant.value);
      const saved = await staff('save_pickup', atStation({
        household_id: household.household_id, participant_id: participant.value, pickup_person_id: existing.value || null,
        first_name: trimmed(first.value), last_name: trimmed(last.value), phone: trimmed(phone.value), status: access.value
      }));
      if (Array.isArray(saved)) choice.pickup_people = saved;
      if (saved?.pickup_people) choice.pickup_people = saved.pickup_people;
      form.reset();
      options();
      message.textContent = 'Pickup status updated.';
    });
    section.append(form);
    return section;
  }

  // Room choices here are suggestions only. The saved household's eligible
  // room IDs are authoritative, including the campus and assignment checks.
  function setupRoomOptions(birth, grade) {
    const { starts_at, time_zone } = stationContext();
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: time_zone, year: 'numeric', month: 'numeric', day: 'numeric'
    }).formatToParts(new Date(starts_at));
    const day = Object.fromEntries(parts.map(part => [part.type, Number(part.value)]));
    const [year, month, date] = birth.split('-').map(Number);
    const months = birth ? (day.year - year) * 12 + day.month - month - Number(day.day < date) : null;
    const age = months == null ? null : Math.floor(months / 12);
    const level = grade === '' ? null : Number(grade);
    const within = (value, min, max) => (min == null || (value != null && value >= min)) &&
      (max == null || (value != null && value <= max));
    return state.configuration.rooms.filter(room => room.active !== false && !room.assignment_only &&
      room.campus_id === state.station.campus_id && (!state.station.room_id || room.id === state.station.room_id) &&
      (months == null || months >= 0) && within(age, room.min_age, room.max_age) &&
      within(months, room.min_age_months, room.max_age_months) && within(level, room.min_grade, room.max_grade));
  }

  function familyCreation(onFamily) {
    const section = el('section', null, { id: 'classroom-new-family', class: 'classroom-new-family', hidden: true,
      'aria-labelledby': 'classroom-new-family-heading' });
    const form = el('form', null, { class: 'campaign-form' });
    const household = el('input', null, { maxlength: '150', required: true, autocomplete: 'off' });
    const first = el('input', null, { maxlength: '100', required: true, autocomplete: 'off' });
    const last = el('input', null, { maxlength: '100', required: true, autocomplete: 'off' });
    const phone = el('input', null, { type: 'tel', maxlength: '40', required: true, autocomplete: 'off' });
    const email = el('input', null, { type: 'email', maxlength: '254', autocomplete: 'off' });
    const today = new Date().toISOString().slice(0, 10);
    const contactBirth = input('date', { max: today });
    const contactGrade = input('number', { min: '-1' });
    const contactOnly = input('checkbox');
    const parent = el('div', null, { class: 'full campaign-form' });
    const group = el('div', null, { class: 'full' });
    const children = el('div', null, { class: 'full' });
    const subject = [];
    let step = 1;
    const message = feedback();
    const control = button('+ Set Up a New Family', () => {
      section.hidden = false;
      control.hidden = true;
      control.setAttribute('aria-expanded', 'true');
      showStep(1);
    }, { class: 'campaign-gold station-new', 'aria-label': 'New Family', 'aria-expanded': 'false', 'aria-controls': section.id });
    const cancel = button('Cancel', () => {
      closeForm();
      control.focus();
    });
    const add = button('Add another participant', () => {
      addParticipant();
      subject.at(-1).firstName.focus();
    });
    parent.append(field('Household name', household, 'full'), field('Primary contact first name', first),
      field('Primary contact last name', last), field('Primary contact phone', phone), field('Primary contact email', email),
      field('Primary contact date of birth', contactBirth), field('Primary contact grade', contactGrade),
      field('Only add the primary contact', contactOnly, 'classroom-inline full'));
    children.append(group, add);
    const review = el('div', null, { class: 'full station-setup-review', tabindex: '-1' });
    const title = el('h4', null, { class: 'full station-step', 'aria-live': 'polite' });
    const actions = el('div', null, { class: 'full station-step-actions' });
    const back = button('Back', () => showStep(step === 3 && !contactOnly.checked ? 2 : 1),
      { class: 'classroom-secondary-action' });
    const next = button('Continue', advance, { class: 'campaign-gold classroom-primary-action' });
    form.append(title, parent, children, review, actions);

    function reviewFamily() {
      review.replaceChildren(el('strong', household.value.trim()),
        el('p', [first.value.trim() + ' ' + last.value.trim(), phone.value.trim(), email.value.trim()].filter(Boolean).join(' · ')));
      if (!contactOnly.checked) for (const person of subject) {
        const row = el('section');
        row.append(initial(person.firstName.value), el('strong', person.firstName.value.trim() + ' ' + person.lastName.value.trim()));
        if (person.room.value) row.append(roomChip(person.room.selectedOptions[0].textContent));
        const care = [person.allergy.value.trim(), person.noAllergies.checked && 'No known allergies',
          person.medical.value.trim(), person.emergency.value.trim(), person.ownTreats.checked && 'Own treats from home'].filter(Boolean);
        if (care.length) row.append(el('p', care.join(' · '), { class: 'classroom-alert' }));
        review.append(row);
      }
      review.append(el('p', 'Confirm the names, classrooms and care notes with the guardian. You can add photos after saving.'));
    }

    function showStep(number) {
      step = number;
      title.dataset.step = String(step);
      title.textContent = 'Step ' + step + ' of 3 · ' + ['Parent or Guardian', 'Add Children', 'Review the Family'][step - 1];
      parent.hidden = step !== 1;
      children.hidden = step !== 2;
      review.hidden = save.hidden = step !== 3;
      next.hidden = step === 3;
      back.hidden = step === 1;
      next.textContent = step === 2 || contactOnly.checked ? 'Review Family' : 'Continue';
      message.textContent = '';
      if (step === 3) reviewFamily();
      const focus = step === 1 ? household : step === 2 ? subject[0].firstName : review;
      focus.focus({ preventScroll: true });
      section.scrollIntoView({ block: 'start' });
    }

    function validate(page) {
      for (const control of page.querySelectorAll('input, select, textarea')) {
        if (control.required && control.type !== 'checkbox') {
          control.setCustomValidity(control.value.trim() ? '' : 'Complete this field.');
        }
        if (!control.reportValidity()) return false;
      }
      return true;
    }

    function advance() {
      if (!validate(step === 1 ? parent : children)) return;
      showStep(step === 1 && !contactOnly.checked ? 2 : 3);
    }

    // Native implicit submission (Enter on a tablet keyboard) can only
    // advance one step. The creation request is exclusive to review.
    form.noValidate = true;
    form.addEventListener('submit', event => {
      if (step === 3 && !section.hidden) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      if (!section.hidden) advance();
    });

    function closeForm() {
      form.reset();
      group.replaceChildren();
      subject.length = 0;
      addParticipant();
      review.replaceChildren();
      section.hidden = true;
      control.hidden = false;
      control.setAttribute('aria-expanded', 'false');
      message.textContent = '';
    }

    function addParticipant() {
      const card = el('fieldset', null, { class: 'campaign-form classroom-card' });
      const firstName = el('input', null, { maxlength: '100', required: true, autocomplete: 'off' });
      const lastName = el('input', null, { maxlength: '100', required: true, autocomplete: 'off' });
      const birth = el('input', null, { type: 'date', max: today, autocomplete: 'off' });
      const grade = input('number', { min: '-1' });
      const relationship = select([['child', 'Minor'], ['adult', 'Adult'], ['other', 'Other dependent']], 'Choose a relationship', { required: true });
      const allergy = el('textarea', null, { maxlength: '1200' });
      const noAllergies = input('checkbox');
      const medical = el('textarea', null, { maxlength: '1200' });
      const emergency = el('textarea', null, { maxlength: '1200' });
      const ownTreats = el('input', null, { type: 'checkbox' });
      const room = select([], 'Choose After Saving');
      const classroom = field('Classroom', room);
      const placement = el('small', null, { class: 'full station-placement' });
      function updatePlacement() {
        const child = !relationship.value || relationship.value === 'child';
        classroom.hidden = placement.hidden = !child;
        const previous = room.value;
        const options = child ? setupRoomOptions(birth.value, grade.value) : [];
        room.replaceChildren(el('option', 'Choose After Saving', { value: '' }));
        for (const option of options) room.append(el('option', option.name, { value: option.id }));
        if (options.some(option => option.id === previous)) room.value = previous;
        room.disabled = !options.length;
        placement.textContent = options.length
          ? 'Choose a classroom now or after saving. Confirm the room before printing.'
          : 'Enter the date of birth and grade to see matching classrooms. You can also review placement after saving.';
      }
      for (const input of [birth, grade, relationship]) input.addEventListener('input', updatePlacement);
      updatePlacement();
      const item = { card, firstName, lastName, birth, grade, relationship, room, allergy, noAllergies, medical, emergency, ownTreats };
      card.append(el('legend', `Participant ${subject.length + 1}`), field('Participant first name', firstName), field('Participant last name', lastName),
        field('Household relationship', relationship), field('Date of birth', birth), field('Grade', grade), classroom, placement,
        el('p', 'For minors, record allergy information supplied by a parent or guardian.', { class: 'classroom-muted full' }),
        field('Allergies, one per line', allergy), field('Confirmed no known allergies', noAllergies, 'classroom-inline'), field('Medical notes', medical),
        field('Emergency note', emergency), field('Own treats from home', ownTreats, 'classroom-inline'));
      allergy.addEventListener('input', () => {
        const entries = allergy.value.split(/\r?\n/).map(trimmed).filter(Boolean);
        allergy.setCustomValidity(entries.length > 30 || entries.some(entry => entry.length > 100)
          ? 'Enter up to 30 allergies, each 100 characters or fewer.' : '');
        noAllergies.disabled = Boolean(allergy.value.trim());
        if (noAllergies.disabled) noAllergies.checked = false;
      });
      if (subject.length) card.append(button('Remove this participant', () => {
        subject.splice(subject.indexOf(item), 1);
        card.remove();
        subject.forEach((entry, index) => { entry.card.firstChild.textContent = `Participant ${index + 1}`; });
        add.disabled = false;
      }));
      group.append(card);
      subject.push(item);
      add.disabled = subject.length >= 12;
    }

    contactOnly.addEventListener('change', () => { next.textContent = contactOnly.checked ? 'Review Family' : 'Continue'; });
    addParticipant();
    const save = bind(form, 'Save household', message, async () => {
      cancel.disabled = back.disabled = true;
      try {
        const placements = contactOnly.checked ? [] : subject.filter(item => item.relationship.value === 'child' && item.room.value)
          .map(item => ({ name: [trimmed(item.firstName.value), trimmed(item.lastName.value)].join(' '), room: item.room.value }));
        const created = await staff('create_family', atStation({
          household_name: trimmed(household.value), checkin_contact_first_name: trimmed(first.value), checkin_contact_last_name: trimmed(last.value),
          checkin_contact_phone: trimmed(phone.value), checkin_contact_email: trimmed(email.value),
          checkin_contact_birth_date: contactBirth.value || null, checkin_contact_grade: contactGrade.value === '' ? null : Number(contactGrade.value),
          include_primary_contact: contactOnly.checked,
          participants: contactOnly.checked ? [] : subject.map(entry => {
            const allergies = entry.allergy.value.split(/\r?\n/).map(trimmed).filter(Boolean);
            return {
              first_name: trimmed(entry.firstName.value), last_name: trimmed(entry.lastName.value),
              relationship: entry.relationship.value,
              birth_date: entry.birth.value || null, grade: entry.grade.value === '' ? null : Number(entry.grade.value),
              ...(allergies.length || entry.noAllergies.checked ? { allergies } : {}),
              medical_notes: trimmed(entry.medical.value), emergency_note: trimmed(entry.emergency.value), own_treats: entry.ownTreats.checked
            };
          })
        }));
        // The server sorts the saved participants. Never apply a choice by
        // array position or guess when siblings share a full name.
        const choices = new Map();
        for (const placement of placements) {
          const matches = created.participants.filter(person => person.relationship === 'child' && person.name === placement.name);
          if (matches.length === 1 && roomOptions(matches[0]).some(([id]) => id === placement.room)) {
            choices.set(matches[0].id, placement.room);
          }
        }
        closeForm();
        onFamily(created, choices);
        status.textContent = placements.length && choices.size !== placements.length
          ? 'Household saved. Review the unconfirmed classroom choices before check-in.'
          : 'Household saved. Choose participants and rooms to check in.';
      } finally {
        cancel.disabled = back.disabled = false;
      }
    });
    actions.append(back, next, save);
    const heading = el('header', null, { class: 'station-heading' });
    heading.append(cancel, el('h3', 'Set Up a New Family', { id: 'classroom-new-family-heading' }));
    section.append(heading, form);
    return { control, section };
  }

  function input(type, attributes = {}) {
    return el('input', null, { type, autocomplete: 'off', ...attributes });
  }

  function localDateValue(iso) {
    if (!iso) return '';
    const date = new Date(iso);
    date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
    return date.toISOString().slice(0, 16);
  }

  function roomAssignments(config) {
    const rooms = config.rooms.filter(room => room.assignment_only && room.active !== false);
    if (!rooms.length) return null;
    const section = details('Room assignments');
    section.classList.add('classroom-setup-section');
    const form = el('form', null, { class: 'campaign-form' });
    const room = select(rooms.map(entry => {
      const campus = config.campuses.find(item => item.id === entry.campus_id);
      return [entry.id, campus ? `${entry.name} · ${campus.name}` : entry.name];
    }), 'Choose a room', { required: true });
    const message = feedback();
    const results = el('div', null, { 'aria-label': 'Assigned participants' });
    let revision = 0;

    async function load(id) {
      const version = ++revision;
      const assignments = await staff('list_room_assignments', { room_id: id });
      if (version !== revision) return;
      results.replaceChildren();
      if (!assignments.length) results.append(el('p', 'No participants assigned to this room.', { class: 'classroom-muted' }));
      for (const assignment of assignments) {
        const row = el('article', null, { class: 'classroom-card', 'data-room-assigned-participant': assignment.participant_id });
        const remove = button(`Remove assignment for ${assignment.participant_name}`, () => void run(remove, message, async () => {
          await staff('revoke_participant_from_room', {
            room_id: id, household_id: assignment.household_id, participant_id: assignment.participant_id
          });
          if (version === revision) {
            await load(id);
            if (room.value === id) message.textContent = `${assignment.participant_name} removed from the room.`;
          }
        }));
        row.append(el('h3', assignment.participant_name), el('p', assignment.household_name), remove);
        results.append(row);
      }
    }

    room.addEventListener('change', () => {
      revision++;
      results.replaceChildren();
      message.textContent = '';
    });
    form.append(field('Assignment-only room', room));
    bind(form, 'Load room assignments', message, () => load(room.value));
    section.append(form, results);
    return section;
  }

  function eventRegistrationPicker(key) {
    const source = select([], 'No registration list');
    const manual = input('text', { maxlength: '150' });
    const sourceField = field('Event registration list', source);
    const manualField = field('Manual event identifier', manual);
    const message = feedback();
    let catalog = [];
    let loaded = false;

    function render(value, preserveManual = false) {
      const pendingManual = preserveManual && source.value === 'manual' ? manual.value : null;
      source.replaceChildren(el('option', 'No registration list', { value: '' }),
        el('option', 'Manual event identifier', { value: 'manual' }));
      for (const entry of catalog) {
        const sourceName = entry.source === 'platform' ? 'Platform' : 'Outreach';
        const date = entry.starts_at && new Date(entry.starts_at);
        const when = date && Number.isFinite(date.getTime()) ? ` · ${time.format(date)}` : '';
        source.append(el('option', `${sourceName} · ${entry.name}${when}`, { value: entry.key }));
      }
      const kind = pendingManual != null ? 'manual' : eventSource(value);
      if (kind && kind !== 'manual' && !catalog.some(entry => entry.key === value)) {
        source.append(el('option', 'Saved registration list', { value }));
      }
      source.value = kind === 'manual' ? 'manual' : value;
      manual.value = kind === 'manual' ? pendingManual ?? value : '';
      changeSource();
    }

    function changeSource() {
      manualField.hidden = source.value !== 'manual';
      manual.disabled = manualField.hidden;
      manual.required = !manualField.hidden;
      if (source.value === 'manual') updateManual();
      else key.value = source.value;
    }

    function updateManual() {
      const value = trimmed(manual.value);
      manual.setCustomValidity(['platform', 'outreach'].includes(eventSource(value))
        ? 'Select the linked registration list above.' : '');
      if (source.value === 'manual') key.value = value;
    }

    const refresh = button('Refresh event lists', () => void run(refresh, message, load));
    async function load() {
      catalog = await rpc('classroom_checkin_event_catalog', { p_organization: state.organization.id }, { stationScoped: false });
      loaded = true;
      render(key.value, true);
    }

    source.addEventListener('change', changeSource);
    manual.addEventListener('input', updateManual);
    render('');
    return {
      attach(setup) {
        const submit = setup.form.querySelector('button[type=submit]');
        for (const element of [sourceField, manualField, refresh, message]) setup.form.insertBefore(element, submit);
        setup.disclosure.addEventListener('toggle', () => {
          if (setup.disclosure.open && !loaded) void run(refresh, message, load);
        });
      },
      refresh: () => run(refresh, message, load),
      reset: () => render(key.value)
    };
  }

  function platformEventTools(picker, zone) {
    const section = details('Platform event setup');
    section.classList.add('classroom-setup-section');
    const message = feedback();
    const content = el('div', null);
    section.append(message, content);
    let loaded = false;

    function events(action, payload = {}) {
      return rpc('platform_events', { p_organization: state.organization.id, p_action: action, p_payload: payload }, { stationScoped: false });
    }

    function registrationForm() {
      const form = el('form', null, { class: 'campaign-form' });
      const event = select([], 'Choose an event', { required: true });
      const query = input('search', { minlength: '2', maxlength: '100', required: true });
      const notice = feedback();
      const results = el('div', null, { class: 'full', 'aria-label': 'Matching household members' });
      let revision = 0;
      function clearResults() { revision++; results.replaceChildren(); }

      async function updateEvents() {
        const selection = event.value;
        const rows = await events('list');
        event.replaceChildren(el('option', 'Choose an event', { value: '' }));
        for (const entry of rows.filter(item => item.status === 'scheduled')) {
          event.append(el('option', `${entry.name} · ${time.format(new Date(entry.starts_at))}`, { value: entry.id }));
        }
        if ([...event.options].some(option => option.value === selection)) event.value = selection;
        clearResults();
      }

      event.addEventListener('change', clearResults);
      form.append(field('Scheduled platform event', event), field('Find a household member', query));
      bind(form, 'Find people', notice, async () => {
        clearResults();
        const version = revision;
        const eventId = event.value;
        const rows = await events('find_people', { query: trimmed(query.value) });
        if (version !== revision) return;
        if (!rows.length) results.append(el('p', 'No matching household members.', { class: 'classroom-muted' }));
        for (const entry of rows) {
          const person = el('article', null, { class: 'classroom-card', 'data-platform-person-id': entry.person_id });
          const result = feedback();
          const register = button(`Register ${entry.person_name}`, () => void run(register, result, async () => {
            await events('register_person', {
              event_id: eventId, household_id: entry.household_id, person_id: entry.person_id
            });
            register.hidden = true;
            result.textContent = `${entry.person_name} registered for this event.`;
          }));
          person.append(el('h3', entry.person_name), el('p', entry.household_name), register, result);
          results.append(person);
        }
      });
      form.append(results);
      return { form, updateEvents };
    }

    function creationForm(registration) {
      const form = el('form', null, { class: 'campaign-form' });
      const name = input('text', { maxlength: '100', required: true });
      const starts = input('datetime-local', { required: true });
      const ends = input('datetime-local', { required: true });
      const notice = feedback();
      form.append(field('Platform event name', name), field(`Platform event starts (${zone})`, starts),
        field(`Platform event ends (${zone})`, ends));
      bind(form, 'Create platform event', notice, async () => {
        const saved = await events('save_event', {
          name: trimmed(name.value), starts_at: new Date(starts.value).toISOString(),
          ends_at: new Date(ends.value).toISOString(), status: 'scheduled'
        });
        form.reset();
        notice.textContent = `${saved.name} created.`;
        await picker.refresh();
        if (registration) await registration.updateEvents();
      });
      return form;
    }

    section.addEventListener('toggle', () => {
      if (!section.open || loaded || message.textContent === 'Working…') return;
      void run(null, message, async () => {
        const access = await events('context');
        loaded = true;
        try {
          const registration = access.can_manage_registrations ? registrationForm() : null;
          if (access.can_manage_events) content.append(creationForm(registration));
          if (registration) {
            await registration.updateEvents();
            content.append(registration.form);
          }
          if (!registration && !access.can_manage_events) {
            message.textContent = 'Event creation and registration require Events permissions.';
          }
        } catch (error) {
          loaded = false;
          content.replaceChildren();
          throw error;
        }
      });
    });
    return section;
  }

  function tagPolicySettings() {
    const disclosure = details('Tag Printing Settings');
    disclosure.classList.add('classroom-setup-section');
    const form = el('form', null, { class: 'campaign-form' });
    let mode;
    const message = feedback();
    const organization = state.organization.id;
    function policy(p_mode) {
      const args = { p_organization: organization };
      if (p_mode) args.p_mode = p_mode;
      return rpc('classroom_checkin_tag_policy', args, { stationScoped: false });
    }
    const printTag = input('checkbox', { disabled: true });
    form.classList.add('kids-print-settings');
    const options = el('div', null, { class: 'kids-print-modes', role: 'group', 'aria-label': 'Tag Printing Policy' });
    const explanation = el('p', null, {class:'kids-comparison','aria-live':'polite'});
    for (const [choice, label] of [['arrival','Scan a QR Code on Arrival'],['immediate','Queue Labels at Check-In']]) {
      const control = button(label, () => {
        mode = choice;
        updateMode();
      }, {value:choice,disabled:true});
      options.append(control);
    }
    function updateMode() {
      for (const control of options.children) {
        control.disabled = false;
        control.setAttribute('aria-pressed', String(control.value === mode));
      }
      explanation.textContent = mode === 'arrival' ?
        'Parents show the QR code on their phone. Scan it at the Welcome Desk and print the labels there.' :
        'The app queues labels when a parent pre-checks in. Staff review the names and classrooms before printing.';
    }
    const reset = button('Reset to Defaults', () => {
      mode = 'arrival';
      printTag.checked = false;
      updateMode();
      message.textContent = 'Save the policy to apply these changes.';
    }, {disabled:true});
    const context = el('div', null, { class: 'station-settings-context' });
    const station = select(state.configuration.stations.map(item => [item.id, item.name]), 'Choose a station');
    station.value = state.station?.id || '';
    const summary = el('div', null, { class: 'station-settings-summary' });
    function showPrinter() {
      const selected = state.configuration.stations.find(item => item.id === station.value);
      summary.replaceChildren();
      if (!selected) return;
      const campus = state.configuration.campuses.find(item => item.id === selected.campus_id);
      const room = state.configuration.rooms.find(item => item.id === selected.room_id);
      const service = state.station?.id === selected.id && state.session;
      const edit = button('Edit Station', () => {
        const editor = workspace.querySelector('[aria-label="Saved station"]');
        editor.closest('details').open = true;
        editor.value = selected.id;
        editor.dispatchEvent(new Event('change'));
        editor.focus();
      }, { class: 'classroom-secondary-action' });
      summary.append(el('strong', [campus.name, room?.name || 'Volunteer Desk', service?.name].filter(Boolean).join(' · ')),
        edit, printerCheck(selected));
    }
    station.addEventListener('change', showPrinter);
    context.append(el('h2', 'Station Settings'), field('Check-In Station', station), summary);
    showPrinter();
    form.append(context, el('h3', 'When a Family Pre-Checks In'), options, explanation,
      el('h3', 'Security Tags'), el('strong', 'Eight-Character Security Code'),
      el('p', 'Families keep their digital tag. Turn on a paper receipt to print one extra tag per family.'),
      field('Print a Separate Security Tag', printTag, 'classroom-inline'),
      el('small', 'Printing policy and paper tags apply to all stations at ' + state.organization.name + '.'));
    const save = bind(form, 'Save Tag Printing Policy', message, async () => {
      mode = (await policy(mode)).mode;
      updateMode();
      printTag.checked = (await walkthrough('settings', { print_enabled: printTag.checked })).print_enabled;
      message.textContent = 'Tag printing policy saved.';
    });
    form.append(reset);
    save.disabled = true;
    let loading = false;
    disclosure.addEventListener('toggle', () => {
      if (!disclosure.open || loading || !printTag.disabled) return;
      loading = true;
      void run(null, message, async () => {
        try {
          mode = (await policy()).mode;
          printTag.checked = (await walkthrough('settings')).print_enabled;
          printTag.disabled = false;
          reset.disabled = false;
          updateMode();
          save.disabled = false;
        } finally {
          loading = false;
        }
      });
    });
    disclosure.append(form);
    return disclosure;
  }

  const resourceCategories = [
    ['lesson', 'Lessons'], ['craft', 'Crafts'], ['object_lesson', 'Object Lessons'], ['puppet_skit', 'Puppet Skits']
  ];

  function resourceCall(action, payload = {}) {
    return rpc('classroom_teacher_resources', { p_action: action, p_payload: payload });
  }

  function upcomingResourceDate(zone, weekday) {
    const formatter = new Intl.DateTimeFormat('en-CA', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit' });
    const parts = Object.fromEntries(formatter.formatToParts(new Date()).map(({ type, value }) => [type, value]));
    const date = new Date(Date.UTC(Number(parts.year), Number(parts.month) - 1, Number(parts.day)));
    date.setUTCDate(date.getUTCDate() + (weekday - date.getUTCDay() + 7) % 7);
    return date.toISOString().slice(0, 10);
  }

  function teacherLink(room, tab, service) {
    const params = new URLSearchParams({ teacher: '1', class: room.id, tab, service });
    return 'staff-classroom-check-in.html?' + params;
  }

  function renderTeacherClasses(classes, slugs) {
    const directory = panel('My classrooms');
    const selectedId = requested.get('class');
    const selectedRoom = selectedId ? classes.find(room => room.id === selectedId) : classes[0];
    for (const room of classes) {
      const group = el('section');
      group.append(withRoomLogo(el('h3', room.name), room.name, slugs.get(room.organization_id)), el('p', room.campus));
      for (const [service, title] of [['sunday', 'Sunday morning'], ['wednesday', 'Wednesday night']]) {
        const links = el('div', null, { class: 'classroom-actions', role: 'group', 'aria-label': room.name + ' · ' + title });
        links.append(el('strong', title));
        for (const [tab, label] of [['roster', 'Roster'], ...resourceCategories]) {
          links.append(el('a', label, { href: teacherLink(room, tab, service) }));
        }
        group.append(links);
      }
      directory.append(group);
    }
    workspace.replaceChildren(directory);
    if (selectedRoom) {
      workspace.append(classResourceTabs(selectedRoom, {
        roster: true, tab: requested.get('tab'), service: requested.get('service'), slug: slugs.get(selectedRoom.organization_id)
      }));
    } else workspace.append(el('p', 'This classroom is unavailable to your account.'));
  }

  function classResourceTabs(room, options = {}) {
    const section = panel(room.name);
    if (options.roster) withRoomLogo(section.querySelector('h2'), room.name, options.slug);
    const tabs = el('div', null, { class: 'classroom-actions', role: 'group', 'aria-label': 'Classroom views' });
    const content = el('div');
    const message = feedback();
    const service = select([['0', 'Sunday morning'], ['3', 'Wednesday night']], '');
    const date = input('date', { required: true });
    const fixed = Boolean(options.session);
    const editor = Boolean(options.admin);
    const base = { organization_id: room.organization_id, room_id: room.id };
    let revision = 0;
    let selected = options.roster ? 'roster' : 'lesson';
    const labels = options.roster ? [['roster', 'Roster'], ...resourceCategories] : resourceCategories;
    const controls = new Map(labels.map(([key, label]) => [key, button(label, () => void render(key))]));
    if (controls.has(options.tab)) selected = options.tab;
    for (const control of controls.values()) tabs.append(control);
    service.value = options.service === 'wednesday' ? '3' : '0';
    date.value = upcomingResourceDate(room.time_zone, Number(service.value));
    service.addEventListener('change', () => {
      date.value = upcomingResourceDate(room.time_zone, Number(service.value));
      void render(selected);
    });
    date.addEventListener('change', () => void render(selected));

    section.append(tabs);
    if (!fixed) section.append(field('Service', service), field('Service date', date));
    section.append(message, content);

    async function render(key) {
      selected = key;
      const request = ++revision;
      for (const [name, control] of controls) control.setAttribute('aria-pressed', String(key === name));
      content.replaceChildren();
      message.textContent = '';
      const payload = { ...base, ...(fixed ? { session_id: options.session.id } : { service_date: date.value }) };
      try {
        if (key === 'roster') {
          const [rows, summary] = await Promise.all([resourceCall('roster', payload), resourceCall('roster_summary', payload)]);
          if (request !== revision) return;
          if (summary.services) {
            content.append(staffingNames(summary));
            for (const service of summary.services) content.append(roomOverview(service));
            if (!summary.services.length) content.append(el('p', summary.capacity == null
              ? 'Capacity not configured.' : `Capacity for this room is ${summary.capacity}.`));
          }
          if (rows.length) {
            const roster = el('section', null, { class: 'teacher-roster', 'aria-label': 'Assigned classroom roster' });
            roster.append(rosterColumns());
            for (const row of rows) roster.append(rosterLine({ ...row, room_name: room.name }, room.time_zone));
            content.append(roster);
          } else content.append(el('p', 'No attendance recorded for this date.'));
          const people = rows.length ? await walkthroughForRoom('teacher_profiles', payload) : [];
          if (request !== revision) return;
          careTabs(content, 'teacher-care-list', (color, pane) => {
            const children = people.filter(person => person.is_child && person.colors?.includes(color));
            const list = el('ul');
            for (const child of children) list.append(el('li', child.name));
            pane.replaceChildren(children.length ? list : el('p', 'No children on this list are checked in.'));
          });
          for (const person of people) {
            content.append(profileForRoom(payload.organization_id, person.household_id, person.id, person.name, person.is_child));
          }
          return;
        }
        const result = await resourceCall('read', payload);
        if (request !== revision) return;
        content.append(el('p', calendarDay(result.service_date)), el('h3', controls.get(key).textContent),
          el('h4', 'Class notes'), el('p', result.notes || 'No notes for this service.', { class: 'classroom-resource-notes' }));
        const filename = result.files[key];
        if (filename) content.append(button('Download ' + filename, () => void run(null, message, async () => {
          const file = await resourceCall('download', { ...payload, category: key });
          if (!file) throw new Error('File is unavailable.');
          const bytes = Uint8Array.from(atob(file.contents), char => char.charCodeAt(0));
          const url = URL.createObjectURL(new Blob([bytes], { type: 'application/octet-stream' }));
          el('a', '', { href: url, download: file.filename }).click();
          setTimeout(() => URL.revokeObjectURL(url), 1000);
        })));
        else content.append(el('p', 'No file for this category.'));
        if (!editor) return;
        const notes = el('textarea', null, { maxlength: '10000', rows: '4' });
        notes.value = result.notes;
        const notesForm = el('form');
        notesForm.append(field('Class notes for this date', notes));
        bind(notesForm, 'Save notes', message, async () => {
          await resourceCall('save_notes', { ...payload, notes: notes.value });
          if (request === revision) await render(key);
        });
        const fileInput = input('file', { required: true });
        const fileForm = el('form');
        fileForm.append(field('File up to 5 MiB', fileInput));
        bind(fileForm, 'Upload file', message, async () => {
          const file = fileInput.files[0];
          if (!file || file.size === 0 || file.size > 5 * 1024 * 1024) throw new Error('Choose a file up to 5 MiB.');
          const data = await new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result.split(',')[1]);
            reader.onerror = () => reject(new Error('Could not read the file.'));
            reader.readAsDataURL(file);
          });
          await resourceCall('upload', { ...payload, category: key, filename: file.name, contents: data });
          if (request === revision) await render(key);
        });
        content.append(notesForm, fileForm);
      } catch (error) {
        if (request === revision) message.textContent = errorMessage(error);
      }
    }

    void render(selected);
    return section;
  }

  function teacherResourceAdmin(config) {
    const section = details('Teacher resources and assignments');
    section.classList.add('classroom-setup-section');
    const rooms = config.rooms.filter(room => room.active !== false);
    const picker = select(rooms.map(room => [room.id, room.name]), 'Choose a classroom');
    const content = el('div');
    section.append(field('Classroom', picker), content);
    picker.addEventListener('change', () => {
      content.replaceChildren();
      const room = rooms.find(item => item.id === picker.value);
      if (!room) return;
      const campus = config.campuses.find(item => item.id === room.campus_id);
      const base = { organization_id: state.organization.id, room_id: room.id };
      content.append(classResourceTabs({ ...room, ...base, time_zone: campus.time_zone }, { admin: true }));
      const assignments = details('Teachers and main helpers');
      const search = input('search');
      const list = el('div');
      const message = feedback();
      const form = el('form');
      form.append(field('Find a Person by name', search));
      bind(form, 'Find people', message, load);
      assignments.append(form, message, list);
      assignments.addEventListener('toggle', () => {
        if (assignments.open) void run(null, message, load);
      });
      content.append(assignments);
      let version = 0;
      async function load() {
        const request = ++version;
        const people = await resourceCall('people', { ...base, query: search.value });
        if (request !== version) return;
        list.replaceChildren();
        for (const person of people) {
          const row = el('div', null, { class: 'classroom-actions' });
          const role = select([['teacher', 'Teacher'], ['main_helper', 'Main helper']], '');
          role.value = person.role || 'teacher';
          row.append(el('span', person.name), field('Role for ' + person.name, role),
            button(person.role ? 'Update assignment' : 'Assign', () => void run(null, message, async () => {
              await resourceCall('assign', { ...base, person_id: person.id, role: role.value });
              await load();
            })));
          if (person.role) row.append(button('Remove assignment', () => void run(null, message, async () => {
            await resourceCall('unassign', { ...base, person_id: person.id });
            await load();
          })));
          list.append(row);
        }
      }
    });
    return section;
  }

  // The current classroom context supplies a tenant slug and campus-level zones.
  // Never assume the administrator's browser is in the tenant's time zone.
  function tenantTimeZone(config) {
    const org = state.organization;
    const zones = new Set(config.campuses.map(campus => campus.time_zone));
    const configured = window.ClassroomCheckinTenantTimeZones;
    return org.time_zone || org.timezone || config.time_zone ||
      (configured && Object.hasOwn(configured, org.slug) && configured[org.slug]) ||
      (zones.size === 1 && !zones.has('UTC') ? config.campuses[0].time_zone : '');
  }

  function campusTimeZones(config, zone) {
    const section = el('section', null, { class: 'classroom-time-zones' });
    section.append(el('h3', 'Saved campus time zones'));
    const message = feedback();
    for (const campus of config.campuses) {
      const row = el('div', null, { class: 'classroom-actions' });
      row.append(el('strong', campus.name), el('span', campus.time_zone));
      if (zone) {
        const apply = button(`Set ${zone}`, () => void run(apply, message, async () => {
          // save_campus is a full upsert. Re-read the campus to preserve its other settings.
          const latest = (await staff('bootstrap')).campuses.find(item => item.id === campus.id);
          if (!latest) throw new Error('This campus is no longer available.');
          const { id, name, latitude, longitude, radius_miles } = latest;
          await staff('save_campus', { id, name, latitude, longitude, radius_miles, time_zone: zone });
          if (await chooseOrganization(state.organization.id, true)) status.textContent = `${name} time zone saved.`;
        }), { disabled: campus.time_zone === zone, 'aria-label': `Set ${zone} for ${campus.name}` });
        row.append(apply);
      }
      section.append(row);
    }
    section.append(message);
    return section;
  }

  function adminPanel(config) {
    const container = panel('Manage Classroom Check-In');
    const campuses = config.campuses.map(campus => [campus.id, campus.name]);
    const campusField = () => select(campuses, 'Choose a campus', { required: true });
    const nameField = () => input('text', { required: true, maxlength: '100' });
    const gradeField = () => input('number', { min: '-1' });
    const ageField = () => input('number', { min: '0' });

    const campusZone = tenantTimeZone(config);
    if (config.campuses.length) container.append(campusTimeZones(config, campusZone));
    container.append(tagPolicySettings(), teacherResourceAdmin(config));

    configurationForm(container, 'Campus', 'campus', config.campuses, {
      name: ['Campus name', nameField()],
      time_zone: ['Time zone', input('text', {
        required: true, maxlength: '64', placeholder: 'Region/City', spellcheck: 'false', autocapitalize: 'none'
      }), campusZone],
      latitude: ['Latitude', input('number', { min: '-90', max: '90', step: 'any' })],
      longitude: ['Longitude', input('number', { min: '-180', max: '180', step: 'any' })],
      radius_miles: ['Geofence radius in miles', input('number', { min: '.001', max: '10', step: 'any', required: true }), .5]
    });
    const approvedLogos = new Map(printer.roomLogos(state.organization.slug));
    const logo = select([...approvedLogos.keys()].map(key => [key, key.replaceAll('-', ' ')]), 'No room logo');
    const assignmentOnly = input('checkbox');
    const clearanceRequired = input('checkbox');
    const clearanceArea = select([['kids', "Children's services"], ['youth', 'Youth services']]);
    const roomFields = {
      name: ['Room name', nameField()], campus_id: ['Campus', campusField()],
      assignment_only: ['Assignment-only room', assignmentOnly, false],
      capacity: ['Room capacity', input('number', { min: '1', step: '1' })],
      min_age: ['Minimum age in years', ageField()], max_age: ['Maximum age in years', ageField()],
      min_age_months: ['Minimum age in months', ageField()], max_age_months: ['Maximum age in months', ageField()],
      min_grade: ['Minimum grade', gradeField()], max_grade: ['Maximum grade', gradeField()],
      label_logo: ['Monochrome name label logo', logo],
      requires_background_check: ['Require a cleared background check', clearanceRequired, false],
      background_check_area: ['Background check category', clearanceArea, 'kids'],
      active: ['Active room', input('checkbox'), true]
    };
    function syncEligibility() {
      for (const key of roomEligibilityFields) {
        roomFields[key][1].disabled = assignmentOnly.checked;
      }
    }
    function setRoomLogo(saved) {
      logo.querySelector('[data-unavailable-logo]')?.remove();
      if (saved && !approvedLogos.has(saved)) {
        logo.append(el('option', `Unavailable logo · ${saved}`, { value: saved, disabled: true, 'data-unavailable-logo': '' }));
      }
      logo.value = saved || '';
    }
    assignmentOnly.addEventListener('change', syncEligibility);
    function syncClearance() {
      clearanceArea.disabled = !clearanceRequired.checked;
    }
    clearanceRequired.addEventListener('change', syncClearance);
    configurationForm(container, 'Room', 'room', config.rooms, roomFields, entry => {
      setRoomLogo(entry?.label_logo);
      syncEligibility();
      syncClearance();
    });
    const assignments = roomAssignments(config);
    if (assignments) container.append(assignments);

    const campus = campusField();
    const mode = select([['volunteer', 'Volunteer desk'], ['classroom', 'Classroom']], '', { required: true });
    const room = select([], 'Choose a room');
    const refreshRooms = current => {
      room.replaceChildren(el('option', 'Choose a room', { value: '' }));
      for (const item of config.rooms) {
        if (item.campus_id === campus.value && (item.active !== false || item.id === current)) {
          room.append(el('option', item.name, { value: item.id }));
        }
      }
      if (current) room.value = current;
      room.disabled = mode.value !== 'classroom';
      room.required = !room.disabled;
    };
    campus.addEventListener('change', () => refreshRooms());
    mode.addEventListener('change', () => refreshRooms(room.value));
    configurationForm(container, 'Station', 'station', config.stations, {
      name: ['Station name', nameField()], campus_id: ['Campus', campus],
      mode: ['Station mode', mode, 'volunteer'], room_id: ['Classroom', room]
    }, entry => refreshRooms(entry?.room_id));

    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    const eventKey = input('hidden');
    const picker = eventRegistrationPicker(eventKey);
    const sessionSetup = configurationForm(container, 'Session', 'session', config.sessions, {
      name: ['Session name', nameField()], campus_id: ['Campus', campusField()],
      starts_at: [`Starts (${zone})`, input('datetime-local', { required: true })],
      ends_at: [`Ends (${zone})`, input('datetime-local', { required: true })],
      opens_minutes_before: ['Pre-check-in opens minutes before start', input('number', { min: '0', max: '1440', required: true }), 60],
      event_key: ['', eventKey]
    }, picker.reset);
    picker.attach(sessionSetup);
    container.append(platformEventTools(picker, zone));
    return container;
  }

  function configurationForm(container, title, kind, entries, fields, afterFill) {
    const disclosure = details(`${title} settings`);
    disclosure.classList.add('classroom-setup-section');
    const form = el('form', null, { class: 'campaign-form' });
    const editor = select(entries.map(entry => [entry.id, entry.name]), `Add ${title.toLowerCase()}`);
    const message = feedback();
    form.append(field(`Saved ${title.toLowerCase()}`, editor));
    for (const [label, control] of Object.values(fields)) {
      if (control.type === 'hidden') form.append(control);
      else form.append(field(label, control, control.type === 'checkbox' ? 'classroom-inline' : null));
    }

    function fill() {
      const entry = entries.find(item => item.id === editor.value);
      for (const [key, [, control, fallback]] of Object.entries(fields)) {
        const value = entry?.[key] ?? fallback;
        if (control.type === 'checkbox') control.checked = Boolean(value);
        else if (control.type === 'datetime-local') control.value = localDateValue(value);
        else control.value = value ?? '';
        if (key === 'campus_id') control.disabled = Boolean(entry);
      }
      if (afterFill) afterFill(entry);
    }

    editor.addEventListener('change', fill);
    fill();
    bind(form, `Save ${title.toLowerCase()}`, message, async () => {
      const payload = { id: editor.value || null };
      for (const [key, [, control]] of Object.entries(fields)) {
        if (control.type === 'checkbox') payload[key] = control.checked;
        else if (control.type === 'datetime-local') payload[key] = new Date(control.value).toISOString();
        else if (control.disabled && (key === 'room_id' || roomEligibilityFields.includes(key))) payload[key] = null;
        else payload[key] = trimmed(control.value) || null;
      }
      await staff(`save_${kind}`, payload);
      if (await chooseOrganization(state.organization.id, true)) status.textContent = `${title} saved.`;
    });
    disclosure.append(form);
    container.append(disclosure);
    return { form, disclosure };
  }

  let signingOut = false;
  signOut.addEventListener('click', async () => {
    if (signingOut) return;
    signingOut = true;
    reset();
    signOut.disabled = true;
    status.textContent = 'Signing out…';
    try {
      const result = await auth.client.auth.signOut({ scope: 'local' });
      if (result.error) throw result.error;
      if (standaloneSignIn) await boot();
      else location.replace('/account/champion-life/sign-in');
    } catch {
      status.textContent = 'Sign-out could not be confirmed. Try signing out again.';
    } finally {
      signOut.disabled = false;
      signingOut = false;
    }
  });

  auth?.client.auth.onAuthStateChange((event, session) => {
    if (signingOut || (event !== 'SIGNED_OUT' && (state.user === undefined || state.user === (session?.user?.id || null)))) return;
    reset();
    account.hidden = true;
    accountEmail.textContent = '';
    setTimeout(boot, 0);
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stopCameras();
  });
  window.addEventListener('pagehide', () => reset());
  window.addEventListener('pageshow', event => {
    if (event.persisted) void boot();
  });
  void boot();
})();
