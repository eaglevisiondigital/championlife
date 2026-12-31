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
  const calendarDay = value => value ? calendar.format(new Date(value)) : '—';
  const roomEligibilityFields = ['min_age', 'max_age', 'min_age_months', 'max_age_months', 'min_grade', 'max_grade'];
  const cardContents = new WeakMap();
  const state = {
    version: 0, user: undefined, organizations: [], organization: null, configuration: null,
    station: null, session: null, rosterSignature: '',
    printing: false, queueSignature: '', offeredPrints: new Set(), contactRequests: new Map(),
    timers: [], cameras: new Set(), scope: 0
  };

  if (!workspace || !printer) return;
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

  // Screen artwork follows the room name. Printed tags use the saved room settings.
  function withRoomLogo(node, name = node.textContent, slug = state.organization?.slug) {
    if (siteSlug !== 'champion-life' || slug !== siteSlug) return node;
    const room = name.trim().replace(/\s+/g, ' ');
    const key = /^(infants?|nursery|toddlers?|early elementary|k *[-–] *2)$/i.test(room) ? 'lion'
      : /^(upper elementary|3 *[-–] *5|level up)$/i.test(room) ? 'crown' : null;
    if (!key) return node;
    const src = window.ClassroomCheckinTenantArtwork?.[slug]?.screenLogos?.[key];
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
    if ((error?.code === '42501' && error.message === 'No incoming check-in matches that receipt') ||
        (error?.code === '22023' && error.message === 'No receipt matches this code for the selected session')) {
      return 'No tag found. Check the service and scan again or enter the security code.';
    }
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

  function staffingText(staff = {}) {
    return `Teacher: ${staff.teacher || 'Unassigned'} · Helper: ${staff.helper || 'Unassigned'} · Check-in: ${staff.check_in || 'Unassigned'}`;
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

  function printerKey(station) {
    return deviceKey() + ':printer:' + state.organization.id + ':' + station;
  }

  function selectedPrinter(station) {
    if (!station || !window.kidsPrinter) return null;
    try { return sessionStorage.getItem(printerKey(station)); }
    catch { return null; }
  }

  function printerControls(station) {
    const box = el('div', null, { class: 'full' });
    const status = el('p', 'Browser printing · Printer status unavailable', { role: 'status' });
    box.append(status);
    if (!station || !window.kidsPrinter) return box;
    const key = printerKey(station);
    const choice = select([], 'Use browser dialog');
    const check = button('Check printer', () => void refresh());
    let revision = 0;
    let pendingStatus;
    function poll() {
      if (!box.isConnected || !choice.value) return;
      if (document.hidden || !box.getClientRects().length) pendingStatus = setTimeout(poll, 10000);
      else void refresh(true);
    }
    async function refresh(background = false) {
      clearTimeout(pendingStatus);
      const current = ++revision;
      const name = choice.value;
      if (!name) {
        status.textContent = 'Browser printing · Choose a printer at print time.';
        return;
      }
      if (!background) status.textContent = 'Checking ' + name + '…';
      const ready = await window.kidsPrinter('status', name).catch(() => false);
      if (current !== revision) return;
      pendingStatus = setTimeout(poll, 10000);
      const result = name + (ready
        ? ' · Queue accepting labels directly. Check paper before confirming.'
        : ' · Queue unavailable. Check the printer or select browser printing.');
      if (status.textContent !== result) status.textContent = result;
    }
    choice.onchange = () => {
      try {
        if (choice.value) sessionStorage.setItem(key, choice.value);
        else sessionStorage.removeItem(key);
        void refresh();
      } catch {
        choice.value = selectedPrinter(station) || '';
        status.textContent = 'Printer selection could not be saved.';
      }
    };
    const saved = selectedPrinter(station);
    window.kidsPrinter('list').then(names => {
      for (const name of names) choice.append(el('option', name, { value: name }));
      if (saved && !names.includes(saved)) choice.append(el('option', saved + ' (missing)', { value: saved }));
      choice.value = saved || '';
      box.prepend(field('Label printer for this tab', choice), check);
      return refresh();
    }).catch(() => { status.textContent = 'Cannot read station printers.'; });
    return box;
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
    const start = button('Start check-in', () => {
      operation.querySelector('input[type="search"]')?.focus();
    }, { class: 'campaign-gold classroom-primary-action' });
    const printers = el('div');
    controls.append(selectors, hint, printers, start);
    const opening = session => Date.parse(session.starts_at) - session.opens_minutes_before * 60_000;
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
      const desk = state.station?.mode === 'volunteer' && configuration.role !== 'allergy_roster';
      printers.replaceChildren(...(desk ? [printerControls(state.station.id)] : []));
      start.hidden = !desk || !state.session || Date.parse(state.session.ends_at) <= Date.now();
      if (desk && state.session) {
        const available = configuration.rooms.filter(room => room.campus_id === state.station.campus_id && room.active);
        hint.textContent += start.hidden ? ' · Check-in closed. Pickup is available.' :
          ' · Station open · ' + available.length + ' active classrooms.';
      }
      if (administrator) manage.href = dailyLink() + '&view=manage';
      showResources();
      if (state.session) renderStation(operation);
      else if (state.station && sessions.options.length === 1) {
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
      const desk = state.station?.mode === 'volunteer' && configuration.role !== 'allergy_roster';
      for (const item of allowed) {
        const group = el('optgroup', null, { label: when.format(new Date(item.starts_at)) });
        const disabled = desk && opening(item) > Date.now();
        const option = el('option', item.name, { value: item.id, disabled });
        if (disabled) {
          option.textContent += ' · Opens ' + when.format(new Date(opening(item)));
          const unlock = () => {
            if (!option.isConnected) return;
            const delay = opening(item) - Date.now();
            if (delay > 0) setTimeout(unlock, Math.min(delay, 60_000));
            else { option.disabled = false; option.textContent = item.name; }
          };
          setTimeout(unlock, Math.min(opening(item) - Date.now(), 60_000));
        } else if (desk && Date.parse(item.ends_at) <= Date.now()) option.textContent += ' · Pickup only';
        group.append(option);
        sessions.append(group);
      }
      sessions.disabled = !state.station;
      sessions.value = allowed.some(item => item.id === preferred && (!desk || opening(item) <= Date.now())) ? preferred : '';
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

  function renderStation(container) {
    const allergyAccess = state.configuration.role === 'allergy_roster';
    const volunteer = state.station.mode === 'volunteer';
    const roster = panel(volunteer && !allergyAccess ? 'Attendance & security' : 'Classroom roster');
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
    const rosterStaff = el('p', null, { class: 'classroom-muted' });
    roster.append(rosterStaff);
    const printRoster = button('Print classroom roster', () => void run(printRoster, reportStatus, async () => {
      const rows = await readRoster();
      const staffing = allergyAccess ? {} : await walkthrough('room_staff', atStation());
      await printer.print(printer.roster(title, rows, statusName, staffing));
    }));
    reportActions.append(printRoster);
    roster.append(reportActions, reportStatus);

    if (allergyAccess) {
      container.append(roster, allergies.section);
      void allergies.refresh();
      state.timers.push(setInterval(allergies.refresh, 4000));
      return;
    }

    const manual = button('Refresh roster', () => void run(manual, reportStatus, refresh));
    reportActions.append(manual);
    roster.append(list);
    const work = stationWorkspace(volunteer);
    if (volunteer) {
      const [search, ...arrivalPanels] = work.panels;
      container.append(search, familyCheckout(refresh), ...arrivalPanels, roster, allergies.section);
    }
    else container.append(roster, allergies.section, ...work.panels);
    const presence = button('Sign in to help', () => void run(presence, reportStatus, async () => {
      const present = await walkthrough('room_presence', atStation({ present: !roomStaff[state.station.room_id]?.present }));
      presence.textContent = present ? 'Sign out of this room' : 'Sign in to help';
      await refreshRoster();
    }), { hidden: true });
    const roomCount = el('p', '', { role: 'status' });
    const board = panel('Attendance board');
    const report = panel('Sunday at a glance');
    if (!volunteer) {
      const [search] = work.panels;
      const history = details('Classroom history');
      const room = state.configuration.rooms.find(item => item.id === state.station.room_id);
      const historyRequest = {
        p_organization: state.organization.id, p_room: state.station.room_id,
        p_station: state.station.id, p_session: state.session.id
      };
      history.addEventListener('toggle', () => {
        history.querySelector('section')?.remove();
        if (history.open) history.append(roomHistory(room?.name || state.station.name, historyRequest));
      });
      roster.append(history);
      const contacts = select([], 'Choose a child', { 'aria-label': 'Message parents for', hidden: true });
      contacts.addEventListener('change', () => {
        const selected = list.querySelector('[data-attendance-id="' + contacts.value + '"] [data-contact]');
        selected?.focus();
        contacts.hidden = true;
        contacts.value = '';
      });
      reportActions.append(button('Message parents', () => {
        const choices = [...list.querySelectorAll('[data-contact]')].map(control => {
          const row = control.closest('article');
          return el('option', row.querySelector('h4').textContent, { value: row.dataset.attendanceId });
        });
        contacts.replaceChildren(el('option', choices.length ? 'Choose a child' : 'No children here yet', { value: '' }), ...choices);
        contacts.hidden = false;
        contacts.focus();
      }), contacts, button('Add walk-in', () => {
        search.scrollIntoView({ block: 'center' });
        search.querySelector('input[type=search]').focus();
      }), presence);
      roster.id = 'classroom-roster';
      board.id = 'attendance-board';
      report.id = 'sunday-report';
      const sections = [roster, board, report];
      const navigation = el('nav', null, { class: 'classroom-actions', 'aria-label': 'Classroom views' });
      navigation.append(...sections.map(section => el('a', section.querySelector('h2').textContent,
        { href: '#' + section.id })));
      roster.insertBefore(roomCount, list);
      container.prepend(navigation);
      container.append(board, report);
      sections.find(section => '#' + section.id === location.hash)?.scrollIntoView();
    }
    let active = false;

    async function readRoster() {
      return allergyAccess ? staff('classroom_roster', atStation()) : walkthrough('teacher_roster', atStation());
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
        }
        if (volunteer) await work.refreshQueue();
        else {
          roomStaff = await walkthrough('room_staff', atStation());
          if (scope !== state.scope) return;
          const staffing = roomStaff[state.station.room_id];
          rosterStaff.textContent = staffingText(staffing);
          presence.hidden = !staffing?.can_sign_in;
          presence.textContent = staffing?.present ? 'Sign out of this room' : 'Sign in to help';
          const summary = await rpc('classroom_attendance_summary', {
            p_organization: state.organization.id, p_station: state.station.id, p_session: state.session.id
          });
          if (scope === state.scope) renderAttendanceSummary(roomCount, board, report, summary, roomStaff);
        }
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
    const stamp = 'Live · Updated ' + new Date().toLocaleTimeString();
    if (board.dataset.summary === signature) {
      board.querySelector('time').textContent = stamp;
      return;
    }
    board.dataset.summary = signature;
    roomCount.textContent = `${summary.room?.checked_in ?? 0} checked in · ${summary.room?.picked_up ?? 0} picked up · ${summary.room?.expected ?? 0} expected · ${summary.room?.allergies ?? 0} with allergies here`;
    const assigned = summary.rooms.reduce((n, room) => n + (roomStaff[room.id]?.assigned || 0), 0);
    const serving = summary.rooms.reduce((n, room) => n + (roomStaff[room.id]?.signed_in || 0), 0);
    const roomRows = summary.rooms.map(room => [
      withRoomLogo(el('span', room.name)), room.checked_in, room.picked_up, room.expected,
      roomCapacity(room), staffingText(roomStaff[room.id])
    ]);
    board.replaceChildren(el('h2', 'Attendance board'), el('time', stamp),
      el('p', `First-time families: ${summary.service_first_time_families ?? 'Unavailable'} · Volunteers signed in: ${serving} of ${assigned}`),
      el('p', `${summary.checked_in} kids checked in`, { role: 'status' }),
      el('p', sundayComparison(summary.service_check_ins, summary.prior_service_check_ins, summary.prior_sunday, ' for this service time')),
      attendanceTable(['Classroom', 'Checked in', 'Picked up', 'Expected', 'Capacity', 'Staff'], roomRows));

    const daily = summary.report;
    const percentage = daily.check_ins ? Math.round(100 * daily.prechecked / daily.check_ins) : 0;
    const serviceRows = daily.services.map(service => [service.name, service.check_ins]);
    const reached = daily.rooms.filter(room => room.capacity != null && room.peak >= room.capacity);
    const exportButton = button('Export CSV', () => {
      const csv = [
        ['Date', 'Type', 'Name', 'Check-ins', 'Allergies', 'Peak', 'Capacity', 'Families', 'First-time families', 'Pre-checked in (%)'],
        [summary.date, 'Total', 'All services', daily.check_ins, '', '', '', daily.families, daily.first_time_families, percentage],
        ...serviceRows.map(([name, count]) => [summary.date, 'Service', name, count, '', '', '', '', '', '']),
        ...daily.rooms.map(room => [summary.date, 'Classroom', room.name, room.check_ins,
          room.allergies, room.peak, room.capacity ?? '', '', '', ''])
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
    const totals = el('div', null, { class: 'classroom-totals' });
    for (const [value, label] of [
      [daily.check_ins, daily.check_ins === 1 ? 'check-in' : 'check-ins'],
      [daily.families, daily.families === 1 ? 'family' : 'families'],
      [daily.first_time_families, daily.first_time_families === 1 ? 'first-time family' : 'first-time families'],
      [percentage + '%', 'pre-checked in on the app']
    ]) totals.append(el('strong', value + ' ' + label));
    const highest = Math.max(1, ...daily.services.map(item => item.check_ins));
    report.replaceChildren(el('h2', 'Sunday at a glance'), el('p', calendarDay(summary.date)), totals,
      el('p', sundayComparison(daily.check_ins, daily.prior_sunday_check_ins, summary.prior_sunday)),
      exportButton, attendanceTable(['Service', 'Check-ins'], serviceRows.map(([name, count]) => {
        const bar = el('span', count + ' ');
        bar.append(el('progress', null, { max: highest, value: count, 'aria-label': name + ' check-ins' }));
        return [name, bar];
      })),
      attendanceTable(['Classroom', 'Check-ins', 'Allergies', 'Peak'], daily.rooms.map(room => [
        withRoomLogo(el('span', room.name)), room.check_ins, room.allergies,
        room.capacity ? room.peak + ' / ' + room.capacity : room.peak
      ])));
    if (reached.length) report.append(el('p', reached.map(room => room.name).join(', ') +
      ' reached capacity. Check staffing and space before the next service.', { class: 'classroom-alert' }));
  }

  function sundayComparison(current, previous, date, scope = '') {
    date = calendarDay(date);
    if (previous == null) return `No prior-Sunday service data${scope} (${date}).`;
    const delta = current - previous;
    return `Compared with Sunday ${date}${scope}: ${current} vs. ${previous} check-ins (${delta > 0 ? '+' : ''}${delta}).`;
  }

  function roomCapacity(room) {
    const capacity = el('div', null, { class: 'classroom-capacity' });
    const allergies = el('span', `${room.allergies ?? 0} with allergies`);
    if (room.capacity == null) {
      capacity.append('Capacity not configured', allergies);
      return capacity;
    }
    const palette = [[/nursery|upper elementary|3\s*[-–]\s*5/i, '#27a776'], [/toddler/i, '#ffb400'], [/preschool|pre-k/i, '#f37d16']];
    capacity.style.setProperty('--capacity-color', palette.find(([pattern]) => pattern.test(room.name))?.[1] || '#4285e9');
    const open = room.capacity - room.checked_in;
    const availability = open > 0 ? `${open} spots left` : open === 0 ? 'Full' : `${-open} over capacity`;
    capacity.append(el('progress', null, { max: room.capacity, value: Math.min(room.capacity, room.checked_in),
      'aria-label': `Occupancy for ${room.name}` }),
      el('span', `${room.checked_in}/${room.capacity} · ${availability}`), allergies);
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

  function allergyRosterPanel(title, loseAccess) {
    const section = panel('Allergy Roster');
    section.setAttribute('aria-label', 'Allergy Roster');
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
    const restricted = state.configuration.role === 'allergy_roster';
    const allServices = input('checkbox');
    const colors = el('div', null, { class: 'classroom-actions', role: 'group', 'aria-label': 'Care lists' });
    const tabs = new Map(Object.entries(printer.careMeaning).map(([key, meaning]) => [key,
      button(key.toUpperCase() + ' · ' + meaning, () => { color = key; render(); })]));
    if (restricted) colors.append(tabs.get('red'));
    else colors.append(...tabs.values());
    const read = () => state.configuration.role === 'allergy_roster'
      ? staff('allergy_roster', atStation()) : walkthrough('roster_colors', atStation());
    const print = button('Print selected care list', () => void run(print, message, async () => {
      const selected = color;
      const ownTreats = filter.checked;
      const options = atStation({ all_services: allServices.checked });
      const zone = state.configuration.campuses.find(campus => campus.id === state.station.campus_id)?.time_zone;
      const day = new Date(state.session.starts_at).toLocaleDateString(undefined, { timeZone: zone });
      const heading = allServices.checked ? `All services · ${day} · ${state.station.name}` : title;
      const current = restricted ? await staff('classroom_roster', atStation()) : await walkthrough('roster_colors', options);
      const staffing = restricted ? {} : await walkthrough('room_staff', options);
      await printer.print(printer.allergyRoster(heading, current.filter(person => !ownTreats || person.own_treats), selected, staffing));
    }));
    actions.append(print, field('Only participants with own treats', filter, 'classroom-inline'));
    if (!restricted) actions.append(field('Print all services on this date', allServices, 'classroom-inline'));
    section.append(colors, actions, message, list);
    render();
    filter.addEventListener('change', render);

    function render() {
      for (const [key, tab] of tabs) tab.setAttribute('aria-pressed', String(color === key));
      const rooms = printer.groupByRoom(rows.filter(participant =>
        participant.is_child !== false && printer.careColors(participant).includes(color) && (!filter.checked || participant.own_treats)));
      const sections = rooms.map(room => {
        const group = el('section', null, { class: 'classroom-roster-room', 'data-room-id': room.id });
        group.append(withRoomLogo(el('h3', room.name)));
        for (const participant of room.participants) {
          const card = el('article', null, { class: 'classroom-card', 'data-allergy-attendance-id': participant.id });
          card.append(el('h4', participant.name), el('p', printer.careDetail(participant, color), { class: 'classroom-alert' }));
          if (participant.emergency_note) card.append(el('p', `Emergency note: ${participant.emergency_note}`));
          const treats = input('checkbox');
          treats.checked = pending.get(participant.id) ?? participant.own_treats;
          treats.disabled = pending.has(participant.id);
          const control = field(participant.own_treats ? 'Own treats' : 'Mark own treats', treats, 'classroom-inline');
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
      if (!sections.length) list.append(el('p', filter.checked ? 'No one on this list has their own treats marked.' :
        `No children here are on the ${color} list.`, { class: 'classroom-muted' }));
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
        const heading = el('h3', participant.room_name);
        section.append(state.station.room_id ? heading : withRoomLogo(heading));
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
    const header = el('div', null, { class: 'classroom-row-heading' });
    header.append(el('h4', participant.name), el('span', statusName(participant), { class: 'classroom-status-chip', 'data-state': participant.status }));
    if (participant.code_ending) header.append(el('span',
      `Age ${participant.age ?? 'unknown'} · Code ending ${participant.code_ending}`, { class: 'classroom-muted' }));
    card.append(header, printer.safetyDetails(participant),
      careEditor(participant.household_id, participant.participant_id, participant.name, participant.relationship === 'child'));
    if (participant.teacher_note) card.append(el('p', 'Note for teachers: ' + participant.teacher_note));
    for (const person of participant.pickup_people || []) {
      if (person.status === 'household_adult') card.append(careEditor(participant.household_id, person.id, person.name));
    }
    const arrived = printer.formatAction(participant.checked_in_at, participant.checked_in_by_name || participant.checked_in_by);
    const released = printer.formatAction(participant.checked_out_at, participant.checked_out_by_name || participant.checked_out_by);
    if (arrived) card.append(el('p', `Checked in: ${arrived}`, { class: 'classroom-muted' }));
    if (released) card.append(el('p', `Checked out: ${released}`, { class: 'classroom-muted' }));
    if (participant.status === 'checked_in') {
      card.append(checkoutForm(participant, refresh));
      if (state.station.mode === 'classroom') card.append(contactControl(participant));
    }
    if (participant.status === 'prechecked' && openArrival) {
      card.append(button('Open arrival desk', () => openArrival()));
    }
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
    const credential = el('input', null, { type: 'text', autocomplete: 'off', autocapitalize: 'characters', spellcheck: 'false', required: true, maxlength: '128' });
    const message = feedback();
    form.append(field('Checkout contact', person), field('Security code or QR scan', credential));
    const scanner = cameraControl(credential);
    if (scanner) form.append(scanner);
    bind(form, 'Complete checkout', message, async () => {
      const value = credential.value.trim();
      const result = await staff('checkout', atStation({ attendance_id: participant.id, pickup_person_id: person.value, credential: value }));
      credential.value = '';
      section.open = false;
      status.textContent = `${result?.name || participant.name} checked out.`;
      await refresh();
    });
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
    control.setAttribute('data-contact', '');
    message.textContent = initial?.text || '';
    actions.append(control, message);
    return actions;
  }

  // Decode frames on the device when the browser cannot read QR codes itself.
  async function cameraReader() {
    if (window.BarcodeDetector) {
      try {
        const supported = await window.BarcodeDetector.getSupportedFormats?.();
        if (!supported || supported.includes('qr_code')) {
          const formats = supported ? ['qr_code', 'code_128', 'code_39'].filter(f => supported.includes(f)) : ['qr_code'];
          const detector = new window.BarcodeDetector({ formats });
          return async video => (await detector.detect(video))[0]?.rawValue;
        }
      } catch {
        // Some devices expose the API without an available detector.
      }
    }
    if (!window.jsQR) throw new Error('QR reader unavailable.');
    const frame = document.createElement('canvas');
    const context = frame.getContext('2d', { willReadFrequently: true });
    return video => {
      if (!video.videoWidth || !video.videoHeight) return;
      const scale = Math.min(1, 1280 / Math.max(video.videoWidth, video.videoHeight));
      const width = Math.round(video.videoWidth * scale);
      const height = Math.round(video.videoHeight * scale);
      if (frame.width !== width || frame.height !== height) {
        frame.width = width;
        frame.height = height;
      }
      context.drawImage(video, 0, 0, width, height);
      return window.jsQR(context.getImageData(0, 0, width, height).data, width, height)?.data;
    };
  }

  function cameraControl(target, { onScan, capturedMessage = 'QR code captured. Verify the checkout contact before submitting.' } = {}) {
    if (!(window.BarcodeDetector || window.jsQR) || !navigator.mediaDevices?.getUserMedia) return null;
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
        const readFrame = await cameraReader();
        if (revision !== current) return;
        if (!wrapper.isConnected) return stop();
        const result = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false });
        if (revision !== current || !wrapper.isConnected) {
          for (const track of result.getTracks()) track.stop();
          return;
        }
        stream = result;
        video.srcObject = stream;
        video.hidden = false;
        await video.play();
        if (revision !== current) return;
        timer = setInterval(async () => {
          if (!wrapper.isConnected || document.hidden) return stop();
          if (reading) return;
          reading = true;
          try {
            const credential = (await readFrame(video))?.trim();
            if (!credential || credential.length > 128 || current !== revision) return;
            stop();
            target.value = credential;
            target.dispatchEvent(new Event('input', { bubbles: true }));
            target.focus();
            message.textContent = capturedMessage;
            onScan?.(credential);
          } catch {
            if (revision !== current) return;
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
    const section = panel('Family checkout');
    section.setAttribute('aria-label', 'Family checkout');
    const form = el('form', null, { class: 'campaign-form' });
    const credential = input('text', { spellcheck: 'false', autocapitalize: 'off', enterkeyhint: 'go', required: true,
      maxlength: '128' });
    const message = feedback();
    const results = el('ul', null, { class: 'classroom-family-checkout-results', 'aria-label': 'Family checkout results', hidden: true });
    const review = el('dialog', null, { 'aria-label': 'Review family pickup' });
    const scanner = cameraControl(credential, { onScan: () => form.requestSubmit(), capturedMessage: '' });
    form.append(field('Family security code or QR scan', credential));
    if (scanner) form.append(scanner);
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
        if (preview.state === 'already_checked_out') {
          message.textContent = 'This family has already checked out.';
          return;
        }
        if (preview.state === 'manual_required') {
          message.textContent = 'This group is not all checked in. Review each child at the desk.';
          return;
        }
        const proceed = await new Promise(resolve => {
          let selected = null;
          review.replaceChildren(el('h3', 'Verify family pickup'));
          const photos = el('div', null, { class: 'classroom-pickup-people' });
          const options = [];
          for (const person of preview.people) {
            const item = el('div');
            if (person.photo) item.append(el('img', null, { src: 'data:image/jpeg;base64,' + person.photo,
              alt: person.name + ' profile photo', class: 'classroom-pickup-photo' }));
            const adult = !person.participant && !person.is_child;
            item.append(el('strong', person.name));
            if (person.participant) item.append(el('p', 'Checking out · ' + (person.room_name || 'See roster')));
            else if (person.is_child) item.append(el('p', 'Family member · Not on this tag'));
            if (person.guardian) item.append(el('p', 'Guardian on label'));
            if (person.dropoff) item.append(el('p', 'Checked the children in'));
            if (adult) {
              item.append(el('p', person.authorized ? 'Authorized for pickup' : 'NOT AUTHORIZED', {
                class: person.authorized ? 'classroom-muted' : 'classroom-alert'
              }));
              options.push([person.id, person.name + (person.authorized ? '' : ' · NOT AUTHORIZED')]);
            }
            photos.append(item);
          }
          const picker = select(options, 'Choose the adult picking up');
          const warning = el('p', '', { role: 'alert', class: 'classroom-alert' });
          const confirm = button('Confirm checkout', () => {
            selected = picker.value;
            review.close();
          }, { disabled: true, class: 'campaign-gold' });
          picker.addEventListener('change', () => {
            const person = preview.people.find(entry => entry.id === picker.value);
            confirm.disabled = !person?.authorized || person.is_child || person.participant;
            warning.textContent = person && !person.authorized ? `${person.name} is NOT AUTHORIZED to check out these children.` : '';
          });
          review.append(photos, field('Pickup contact', picker), warning, confirm, button('Cancel', () => review.close()));
          review.addEventListener('close', () => { review.replaceChildren(); resolve(selected); }, { once: true });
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
        credential.disabled = false;
        if (credential.isConnected && (document.activeElement === document.body || form.contains(document.activeElement))) {
          credential.focus();
        }
      }
    });
    section.append(el('p', 'Scan the parent tag or enter the code. Check the photos and pickup permission before releasing anyone.'), form, results, review);
    return section;
  }

  function stationWorkspace(volunteer) {
    const search = panel('Find a household');
    search.setAttribute('aria-label', 'Find a household');
    const arrival = panel('Pre-check-in arrivals');
    const queue = panel('App labels awaiting staff review');
    const receipts = panel('Check-in labels');
    receipts.hidden = true;
    const results = el('div', null, { 'aria-label': 'Family search results' });
    const form = el('form', null, { class: volunteer ? 'classroom-household-search' : 'classroom-controls' });
    const query = el('input', null, { type: 'search', autocomplete: 'off', maxlength: '320', required: true });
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
    let reviewPending = false;
    let arrivalRevision = 0;
    let lookupCredential;
    let reviewedArrival;

    function clearSelection() {
      clearTimeout(searchTimer);
      searchRevision++;
      results.inert = false;
      results.removeAttribute('aria-busy');
      results.replaceChildren();
      searchStatus.textContent = '';
      receipts.replaceChildren();
      receipts.hidden = true;
      reviewPending = false;
    }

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

    async function checkIn(household, participants) {
      if (!participants.length) throw new Error('Choose at least one participant.');
      if (!household.checkin_contact_id) throw new Error('Choose an authorized check-in contact.');
      receipts.hidden = false;
      const message = feedback();
      const edit = button('Edit', () => {
        reviewPending = false;
        receipts.hidden = true;
        receipts.replaceChildren();
        const card = [...results.children].find(entry => entry.dataset.householdId === household.household_id);
        card?.querySelector('form')?.scrollIntoView();
        card?.querySelector('form input')?.focus();
      });
      const confirm = button('Check in and print', () => void run(confirm, message, async () => {
        edit.disabled = true;
        search.inert = true;
        try {
          const receipt = await staff('check_in', atStation({
            household_id: household.household_id, checkin_contact_id: household.checkin_contact_id, participants
          }));
          showReceipt(receipt);
          await refresh();
          await print(receipt);
        } finally {
          edit.disabled = false;
          search.inert = false;
        }
      }), { class: 'campaign-gold classroom-primary-action' });
      const contact = household.participants.flatMap(person => checkInContacts(household, person))
        .find(([id]) => id === household.checkin_contact_id);
      const preview = participants.map(entry => {
        const person = household.participants.find(person => person.id === entry.participant_id);
        const room = state.configuration.rooms.find(room => room.id === entry.room_id);
        return { ...person, room_name: room?.name };
      });
      receipts.replaceChildren(el('h2', 'Review labels'), el('p', 'Checking in with ' + (contact?.[1] || household.checkin_contact_name)),
        labelSummary(preview), edit, confirm, message);
      reviewPending = true;
      confirm.focus();
    }

    function labelSummary(participants) {
      const group = el('div', null, { class: 'classroom-label-summary' });
      for (const person of participants) {
        const summary = el('div');
        summary.append(el('strong', person.name), withRoomLogo(el('p', person.room_name)), printer.safetyDetails(person));
        group.append(summary);
      }
      return group;
    }

    function showFamilies(households, empty) {
      if (reviewPending) receipts.hidden = true;
      reviewPending = false;
      results.replaceChildren();
      if (!households.length) results.append(el('p', empty, { class: 'classroom-muted' }));
      const options = {
        checkIn,
        reprintFamily: async household => {
          const receipt = await walkthrough('reprint_family', atStation({ household_id: household.household_id }));
          if (!receipt) throw new Error('This household has no labels for the selected session.');
          if (receipt.state === 'prechecked' && !receipt.printed_at) {
            throw new Error('Review the arrival tag before printing these labels.');
          }
          if (!['prechecked', 'checked_in'].includes(receipt.state)) {
            throw new Error('There are no active labels for this family.');
          }
          await print(receipt);
        },
        refreshFamilies: household => {
          if (household && !query.value.trim()) query.value = household.checkin_contact_phone || household.household_name;
          return loadSearch(query.value.trim());
        }
      };
      for (const household of households) results.append(familyCard(household, options));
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
        const sheet = printer.labels(labels, state.organization.slug, settings.print_enabled);
        const summary = receipts.querySelector('[data-print-summary]');
        if (summary?.dataset.printSummary === labels.id) {
          const count = sheet.querySelectorAll('.classroom-print-label').length;
          const tag = sheet.querySelector('.classroom-family-label') ? 'Includes a security tag' : 'Security tag on phone';
          summary.textContent = count + (count === 1 ? ' label' : ' labels') + ' · ' + tag + ' · Code ' + labels.security_code;
        }
        await printer.print(sheet, selectedPrinter(state.station.id));
        // Closing the dialog can mean either print or cancel. Only staff can confirm the paper came out.
        if (scope === state.scope && !labels.printed_at && (acquired || reviewedArrival?.id === labels.id)) {
          state.offeredPrints.add(labels.id);
          const control = arrivalResults.querySelector('[data-ack-print]');
          if (control?.dataset.ackPrint === labels.id) control.disabled = false;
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

    async function acknowledgePrint(receipt, credential) {
      const proof = receipt.print_mode === 'immediate' ? { claim_token: claimToken } : { credential };
      const updated = await staff('print_ack', atStation({ receipt_id: receipt.id, ...proof }));
      state.offeredPrints.delete(receipt.id);
      if (reviewedArrival?.id === receipt.id) presentArrival(updated, reviewedArrival.credential);
    }

    function showReceipt(receipt) {
      receipts.hidden = false;
      const heading = el('h2', 'Check-in labels');
      const message = feedback();
      const actions = el('div', null, { class: 'classroom-actions' });
      const reprint = button('Reprint tags', () => void run(reprint, message, () => print(receipt)), { class: 'classroom-secondary-action' });
      const done = button('Done / Next Family', () => {
        clearSelection();
        query.value = '';
        query.focus();
      }, { class: 'campaign-gold classroom-primary-action' });
      actions.append(reprint, done);
      reviewPending = false;
      const directions = receipt.participants.map(person => person.name + ' goes to ' + person.room_name + '.');
      receipts.replaceChildren(heading, el('p', 'Checked in · ' + time.format(new Date(receipt.created_at))),
        el('p', '', { 'data-print-summary': receipt.id }), labelSummary(receipt.participants), el('p', directions.join(' ') + ' Keep your security tag for pickup.'), actions, message);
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
          await acknowledgePrint(receipt, credential);
          await refresh();
        }), { disabled: !state.offeredPrints.has(receipt.id), 'data-ack-print': receipt.id });
      }
      const reprint = button(printed ? 'Reprint tags' : 'Print ticket', () => void run(reprint, message, async () => {
        let current = await staff('arrival_lookup', atStation({ credential }));
        if (current.print_mode === 'immediate' && !current.printed_at && !state.offeredPrints.has(current.id)) {
          current = await reviewQueuedLabels(current);
        }
        if (reviewedArrival?.id !== receipt.id) return;
        if (current.printed_at && !printed) return presentArrival(current, credential);
        await print(current);
        if (acknowledge) {
          editor?.remove();
          message.textContent = 'Mark the labels printed after checking the printer.';
        } else {
          confirmation.disabled = false;
          message.textContent = 'Confirm pickup after the adult has collected the labels.';
        }
      }), { class: 'classroom-secondary-action' });
      let editor;
      if (!printed && !state.offeredPrints.has(receipt.id)) {
        editor = details('Edit before printing');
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
        bind(editForm, 'Save label changes', message, async () => {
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
      let instructions = 'Print the labels, then confirm that the adult has collected them.';
      if (printed) instructions = 'Labels are waiting for pickup. Confirm after the adult collects them.';
      else if (receipt.print_mode === 'immediate') instructions = 'Review the app’s labels before printing. Confirm the print before pickup.';
      arrivalResults.replaceChildren(
        el('h3', receipt.participants.map(participant => participant.name).join(', ')), el('p', instructions), actions, message
      );
      if (!printed) arrivalResults.insertBefore(labelSummary(receipt.participants), actions);
      if (editor) arrivalResults.insertBefore(editor, actions);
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
          const review = button('Review labels', () => void run(review, queueMessage, async () => {
            const revision = ++arrivalRevision;
            lookupCredential = null;
            const latest = await rpc('classroom_read_queued_review', {
              p_org: state.organization.id, p_station: state.station.id, p_session: state.session.id, p_receipt: receipt.id
            });
            if (revision !== arrivalRevision) return;
            arrivalCredential.value = '';
            arrivalMessage.textContent = '';
            presentArrival(latest, latest.scan_token);
            arrival.scrollIntoView({ block: 'nearest' });
          }), { class: 'campaign-gold classroom-primary-action' });
          row.append(el('h3', receipt.participants.map(participant => participant.name).join(', ')));
          actions.append(review);
          row.append(actions);
          queueList.append(row);
        }
      }

    }

    const modes = el('div', null, { class: 'classroom-search-modes', role: 'group', 'aria-label': 'Search by' });
    for (const [title, type] of [['Last name', 'search'], ['Email', 'email'], ['Phone', 'tel']]) {
      const mode = button(title, () => {
        for (const other of modes.children) other.setAttribute('aria-pressed', String(other === mode));
        query.inputMode = type;
        query.placeholder = title === 'Email' ? 'Enter the full email address' : title;
        query.value = '';
        clearSelection();
        query.focus();
      }, { 'aria-pressed': String(type === 'search') });
      modes.append(mode);
    }
    if (volunteer) search.append(modes);
    query.addEventListener('input', () => {
      clearSelection();
      const value = query.value.trim();
      if (!volunteer || value.length < 2 || (/^[+(). 0-9-]+$/.test(value) && value.replace(/\D/g, '').length < 3)) return;
      searchTimer = setTimeout(() => {
        if (query.isConnected) void run(null, searchStatus, () => loadSearch(value));
      }, 300);
    });
    results.addEventListener('change', () => {
      if (reviewPending) {
        receipts.hidden = true;
        receipts.replaceChildren();
        reviewPending = false;
      }
    });
    form.append(field('Last name, email, or phone', query));
    bind(form, 'Search', searchStatus, () => loadSearch(query.value.trim()));
    const creation = volunteer ? familyCreation(household => {
      showFamilies([household]);
      results.scrollIntoView({ block: 'nearest' });
    }) : null;
    if (creation) {
      creation.control.addEventListener('click', () => {
        clearSelection();
        query.value = '';
      });
      form.insertBefore(creation.control, searchStatus);
    }
    search.append(form);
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
        if (revision === arrivalRevision && scope === state.scope) {
          arrivalMessage.textContent = errorMessage(error);
          arrivalCredential.value = '';
          arrivalCredential.focus();
        }
      } finally {
        if (revision === arrivalRevision) lookupCredential = null;
      }
    }

    const arrivalForm = el('form', null, { class: 'campaign-form' });
    arrivalForm.append(field('Arrival security code or QR scan', arrivalCredential));
    const scanner = cameraControl(arrivalCredential, {
      onScan: () => void reviewArrival(), capturedMessage: ''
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
      refreshQueue,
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
    return state.configuration.rooms.filter(room => room.active !== false && room.campus_id === state.station.campus_id &&
        (!state.station.room_id || room.id === state.station.room_id))
      .map(room => {
        const eligible = participant.eligible_room_ids?.includes(room.id);
        const reason = room.assignment_only ? 'Room assignment required' : 'Ineligible for age or grade';
        return [room.id, eligible ? room.name : `${room.name} · ${reason}`, !eligible];
      });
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

  function familyCard(household, { checkIn, refreshFamilies, reprintFamily }) {
    const card = el('article', null, { class: 'classroom-card', 'data-household-id': household.household_id });
    card.append(el('h3', household.household_name), el('p', [household.checkin_contact_name, household.checkin_contact_phone].filter(Boolean).join(' · ')));
    const arrival = household.arrival;
    if (arrival) {
      const status = arrival.status === 'checked_in' ? 'Checked in' : arrival.printed_at ? 'Labels waiting' : 'Pre-checked in';
      card.append(el('p', status + ' · ' + time.format(new Date(arrival.created_at)), { class: 'classroom-status-chip' }));
    } else if (household.new_today) {
      card.append(el('p', 'New family today', { class: 'classroom-status-chip' }));
    }
    const children = household.participants.filter(person => person.relationship === 'child');
    const summary = el('div', null, { class: 'classroom-child-summary' });
    for (const child of children) {
      const eligible = roomOptions(child).filter(option => !option[2]);
      const details = [child.name, child.age == null ? '' : 'Age ' + child.age, eligible.length === 1 ? eligible[0][1] : '',
        child.allergies?.length ? 'Allergies: ' + child.allergies.join(', ') : ''];
      summary.append(el('p', details.filter(Boolean).join(' · ')));
    }
    const form = el('form', null, { class: 'classroom-section' });
    const message = feedback();
    form.hidden = true;
    const proceed = button('Continue', () => {
      form.hidden = false;
      summary.hidden = true;
      proceed.hidden = true;
      reprint.hidden = true;
      form.querySelector('select')?.focus();
    }, { class: 'campaign-gold classroom-primary-action' });
    const reprintStatus = feedback();
    const reprint = button('Reprint Tags', () => void run(reprint, reprintStatus, () => reprintFamily(household)),
      { class: 'classroom-secondary-action' });
    const back = button('Back', () => {
      form.hidden = true;
      summary.hidden = false;
      proceed.hidden = false;
      reprint.hidden = false;
      form.dispatchEvent(new Event('change', { bubbles: true }));
      proceed.focus();
    });
    const actions = el('div', null, { class: 'classroom-actions' });
    actions.append(proceed, reprint);
    card.append(summary, actions, reprintStatus);
    form.append(back);
    const today = el('section', null, { 'aria-label': 'Classrooms today' });
    const selection = [];
    const assignmentRooms = state.configuration.role === 'admin' ? state.configuration.rooms.filter(room =>
      room.active !== false && room.assignment_only && room.campus_id === state.station.campus_id) : [];
    const contacts = new Map(household.participants.map(participant => [participant.id, checkInContacts(household, participant)]));
    const allContacts = new Map([...contacts.values()].flat());
    const contact = select([], 'Choose a check-in contact', { required: true });
    const contactStatus = feedback();
    const choices = el('div', null, { class: 'classroom-contact-choices', role: 'group', 'aria-label': 'Checking in with' });
    const updateChoices = () => {
      for (const choice of choices.children) choice.setAttribute('aria-pressed', String(choice.value === contact.value));
    };
    contact.addEventListener('change', () => {
      contactStatus.textContent = '';
      updateChoices();
    });
    card.insertBefore(el('strong', 'Tap which parent is checking them in', { class: 'classroom-parent-prompt' }), summary);
    card.insertBefore(choices, summary);
    form.append(field('Check-in contact', contact), contactStatus, today);

    function refreshRooms() {
      const ids = new Set(selection.filter(item => item.include.checked && item.room.value).map(item => item.room.value));
      const rooms = state.configuration.rooms.filter(room => ids.has(room.id));
      const palette = [
        [/nursery|infants?/i, '#15764a'], [/toddler/i, '#ffb400'], [/preschool|pre[- ]?k/i, '#c35408'],
        [/k\s*[-–]\s*2|early elementary/i, '#205bd0'], [/3\s*[-–]\s*5|upper elementary/i, '#15764a']
      ];
      const count = selection.filter(item => item.include.checked).length;
      today.replaceChildren(el('h4', 'Classrooms today'), el('span', count + ' selected · ' + count + (count === 1 ? ' name label' : ' name labels')));
      for (const room of rooms) {
        const chip = el('span', room.name, { class: 'classroom-room-chip' });
        const color = palette.find(([pattern]) => pattern.test(room.name))?.[1];
        if (color) chip.style.setProperty('--room-chip-color', color);
        if (/toddler/i.test(room.name)) chip.classList.add('classroom-room-chip-dark');
        today.append(withRoomLogo(chip));
      }
    }

    function refreshContacts() {
      const selected = selection.filter(item => item.include.checked).map(item => item.participant);
      const allowed = [...allContacts].filter(([id]) => selected.every(participant =>
        contacts.get(participant.id).some(([contactId]) => contactId === id)));
      const previous = contact.value;
      contact.replaceChildren(el('option', 'Choose a check-in contact', { value: '' }));
      for (const [id, name] of allowed) contact.append(el('option', name, { value: id }));
      const self = selected.length === 1 && selected[0].relationship === 'adult' ? selected[0].id : null;
      contact.value = [previous, self, household.checkin_contact_id].find(id => allowed.some(([option]) => option === id)) ||
        (allowed.length === 1 ? allowed[0][0] : '');
      choices.replaceChildren();
      for (const [id, name] of allowed) {
        const phone = household.guardians?.find(entry => entry.id === id)?.phone;
        const choice = button([name, phone].filter(Boolean).join(' · '), () => {
          contact.value = id;
          contact.dispatchEvent(new Event('change', { bubbles: true }));
        }, { value: id });
        choices.append(choice);
      }
      updateChoices();
      contactStatus.textContent = selected.length > 1 && !allowed.length ?
        'These participants have no shared authorized contact. Check them in separately.' :
        previous && previous !== contact.value ? 'The previous contact cannot check in this group. Check the selected name.' : '';
    }

    for (const participant of household.participants) {
      const section = el('section', null, { 'data-participant-id': participant.id });
      const row = el('div', null, { class: 'classroom-participant' });
      const include = el('input', null, { type: 'checkbox' });
      const options = roomOptions(participant);
      const available = options.filter(option => !option[2]);
      const room = select(options, 'Choose a room');
      if (available.some(([id]) => id === participant.requestedRoom)) room.value = participant.requestedRoom;
      else if (available.length === 1) room.value = available[0][0];
      if (participant.requestedRoom && participant.requestedRoom !== room.value) {
        section.append(el('p', 'The requested classroom is unavailable. Check the room before continuing.', { class: 'classroom-alert' }));
      }
      if (!available.length) include.disabled = true;
      include.addEventListener('change', () => {
        room.required = include.checked;
        refreshContacts();
        refreshRooms();
      });
      room.addEventListener('change', refreshRooms);
      const label = field(participant.name, include, 'classroom-inline');
      label.prepend(include);
      row.append(label, field(`Room for ${participant.name}`, room));
      section.append(row);
      const description = [participant.age == null ? '' : `Age ${participant.age}`, participant.birthday ? 'Birthday ' + participant.birthday : '', participant.grade == null ? '' : gradeName(participant.grade), participant.registered ? 'Registered for this event' : ''].filter(Boolean);
      if (description.length) section.append(el('p', description.join(' · '), { class: 'classroom-muted' }));
      if (!available.length) section.append(el('p', 'No eligible rooms for this participant in this session.', { class: 'classroom-alert' }));
      const details = el('div');
      details.append(printer.safetyDetails(participant));
      const editor = careEditor(household.household_id, participant.id, participant.name, participant.relationship === 'child');
      editor.addEventListener('care-saved', event => {
        participant.colors = event.detail;
        details.replaceChildren(printer.safetyDetails(participant));
        form.dispatchEvent(new Event('change', { bubbles: true }));
      });
      section.append(details, editor);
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
      form.append(section);
      selection.push({ participant, include, room });
    }
    refreshContacts();
    refreshRooms();
    for (const [personId, name] of allContacts) {
      if (!household.participants.some(person => person.id === personId))
        form.append(careEditor(household.household_id, personId, name));
    }
    if (selection.length) bind(form, 'Check in selected participants', message, async () => {
      const participants = selection.filter(item => item.include.checked).map(item => ({ participant_id: item.participant.id, room_id: item.room.value }));
      if (participants.some(participant => !participant.room_id)) throw new Error('Choose a room for each participant checking in.');
      await checkIn({ ...household, checkin_contact_id: contact.value }, participants);
    });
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

  function familyCreation(onFamily) {
    const section = el('section', null, { id: 'classroom-new-family', class: 'classroom-new-family', hidden: true,
      'aria-labelledby': 'classroom-new-family-heading' });
    const form = el('form', null, { class: 'campaign-form' });
    const household = el('input', null, { maxlength: '150', required: true, autocomplete: 'off' });
    const first = el('input', null, { maxlength: '100', required: true, autocomplete: 'off' });
    const last = el('input', null, { maxlength: '100', required: true, autocomplete: 'off' });
    const phone = el('input', null, { type: 'tel', maxlength: '40', required: true, autocomplete: 'off' });
    const email = el('input', null, { type: 'email', maxlength: '254', autocomplete: 'off' });
    const contactBirth = input('date');
    const contactGrade = input('number', { min: '-1' });
    const contactOnly = input('checkbox');
    const group = el('div', null, { class: 'full' });
    const subject = [];
    const message = feedback();
    const control = button('New Family', () => {
      section.hidden = false;
      control.setAttribute('aria-expanded', 'true');
      household.focus();
    }, { class: 'campaign-gold', 'aria-expanded': 'false', 'aria-controls': section.id });
    const cancel = button('Cancel', () => {
      closeForm();
      control.focus();
    });
    const add = button('Add another participant', () => {
      addParticipant();
      subject.at(-1).firstName.focus();
    });
    const next = button('Next: Participants', () => subject[0].firstName.focus());
    form.append(el('h4', '1. Parent or guardian', { class: 'full' }), field('Household name', household), field('Primary contact first name', first), field('Primary contact last name', last),
      field('Primary contact phone', phone), field('Primary contact email', email),
      field('Primary contact date of birth', contactBirth), field('Primary contact grade', contactGrade),
      field('Only add the primary contact', contactOnly, 'classroom-inline'),
      next, group, add);
    const steps = el('div', null, { class: 'full' });
    const notes = el('ul', null, { 'aria-label': 'Care review' });
    steps.append(el('h4', '3. Check allergies and emergency notes'),
      el('p', 'Confirm each child’s care details with the guardian. You can add profile photos after saving.'),
      notes, button('Back to participants', () => subject.at(-1).firstName.focus()));
    function reviewCare() {
      notes.replaceChildren();
      for (const entry of subject) {
        const child = [entry.firstName.value, entry.lastName.value].join(' ').trim() || 'Participant';
        const room = entry.room.selectedOptions[0].textContent;
        const allergy = entry.noAllergies.checked ? 'No known allergies' : trimmed(entry.allergy.value) || 'Confirm allergies';
        const line = el('li', [child, room, allergy, entry.medical.value, entry.emergency.value,
          entry.ownTreats.checked ? 'Own treats' : ''].filter(Boolean).join(' · '));
        line.append(button('Edit care for ' + child, () => entry.allergy.focus()));
        notes.append(line);
      }
      notes.querySelector('button')?.focus();
    }
    form.addEventListener('input', () => notes.replaceChildren());
    form.append(steps);

    function syncParticipants() {
      steps.hidden = contactOnly.checked;
      next.hidden = contactOnly.checked;
      group.hidden = contactOnly.checked;
      add.hidden = contactOnly.checked;
      for (const participant of subject) participant.card.disabled = contactOnly.checked;
    }

    function closeForm() {
      form.reset();
      group.replaceChildren();
      subject.length = 0;
      notes.replaceChildren();
      addParticipant();
      syncParticipants();
      section.hidden = true;
      control.setAttribute('aria-expanded', 'false');
      message.textContent = '';
    }

    function addParticipant() {
      const card = el('fieldset', null, { class: 'campaign-form classroom-card' });
      const firstName = el('input', null, { maxlength: '100', required: true, autocomplete: 'off' });
      const lastName = el('input', null, { maxlength: '100', required: true, autocomplete: 'off' });
      const birth = el('input', null, { type: 'date', autocomplete: 'off' });
      const grade = input('number', { min: '-1' });
      const relationship = select([['child', 'Minor'], ['adult', 'Adult'], ['other', 'Other dependent']], 'Choose a relationship', { required: true });
      const allergy = el('textarea', null, { maxlength: '1200' });
      const noAllergies = input('checkbox');
      const medical = el('textarea', null, { maxlength: '1200' });
      const emergency = el('textarea', null, { maxlength: '1200' });
      const ownTreats = el('input', null, { type: 'checkbox' });
      const room = select(state.configuration.rooms.filter(entry => entry.active !== false && !entry.assignment_only &&
        entry.campus_id === state.station.campus_id).map(entry => [entry.id, entry.name]), 'Choose after saving');
      const item = { card, firstName, lastName, birth, grade, relationship, allergy, noAllergies, medical, emergency, ownTreats, room };
      card.append(el('legend', `Participant ${subject.length + 1}`), field('Participant first name', firstName), field('Participant last name', lastName),
        field('Household relationship', relationship), field('Date of birth', birth), field('Grade', grade), field('Classroom', room),
        el('p', 'For minors, record allergy information supplied by a parent or guardian.', { class: 'classroom-muted full' }),
        field('Allergies, one per line', allergy), field('Confirmed no known allergies', noAllergies, 'classroom-inline'), field('Medical notes', medical),
        field('Emergency note', emergency), field('Own treats from home', ownTreats, 'classroom-inline'));
      allergy.addEventListener('input', () => {
        noAllergies.disabled = Boolean(allergy.value.trim());
        if (noAllergies.disabled) noAllergies.checked = false;
      });
      if (subject.length) card.append(button('Remove this participant', () => {
        notes.replaceChildren();
        subject.splice(subject.indexOf(item), 1);
        card.remove();
        subject.forEach((entry, index) => { entry.card.firstChild.textContent = `Participant ${index + 1}`; });
        add.disabled = false;
      }));
      if (!subject.length) card.append(button('Back to parent', () => household.focus()));
      card.append(button('Review care', reviewCare));
      notes.replaceChildren();
      if (!subject.length) group.append(el('h4', '2. Participants and classrooms'));
      group.append(card);
      subject.push(item);
      add.disabled = subject.length >= 12;
    }

    contactOnly.addEventListener('change', syncParticipants);
    addParticipant();
    bind(form, 'Save household', message, async () => {
      cancel.disabled = true;
      try {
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
        if (!contactOnly.checked) {
          for (const entry of subject.filter(item => item.room.value)) {
            const name = [trimmed(entry.firstName.value), trimmed(entry.lastName.value)].join(' ');
            const matches = created.participants.filter(person => person.name === name && person.relationship === entry.relationship.value);
            if (matches.length === 1) matches[0].requestedRoom = entry.room.value;
          }
        }
        closeForm();
        onFamily(created);
        status.textContent = 'Household saved. Choose participants and rooms to check in.';
      } finally {
        cancel.disabled = false;
      }
    });
    form.insertBefore(cancel, message);
    section.append(el('h3', 'Create a household', { id: 'classroom-new-family-heading' }), form);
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
    const disclosure = details('Tag printing settings');
    disclosure.classList.add('classroom-setup-section');
    const form = el('form', null, { class: 'campaign-form' });
    const mode = select([
      ['immediate', 'Queue app pre-check-in labels for staff review'],
      ['arrival', 'Review and print after scanning the arrival tag']
    ], '', { required: true, disabled: true });
    const message = feedback();
    const codeLength = select([['8', '8 characters'], ['12', '12 characters']], '', { disabled: true });
    const allergyDot = input('checkbox', { checked: true, disabled: true });
    const printTag = input('checkbox', { disabled: true });
    const description = el('p', '', { class: 'full', 'aria-live': 'polite' });
    const station = select(state.configuration.stations.map(item => [item.id, item.name]), 'Choose at check-in');
    const session = select([], 'Choose at check-in');
    station.value = state.station?.id || '';
    function loadServices() {
      const campus = state.configuration.stations.find(item => item.id === station.value)?.campus_id;
      session.replaceChildren(el('option', 'Choose at check-in', { value: '' }));
      for (const item of state.configuration.sessions.filter(item => item.campus_id === campus && Date.parse(item.ends_at) > Date.now())) {
        session.append(el('option', item.name + ' · ' + time.format(new Date(item.starts_at)), { value: item.id }));
      }
      session.disabled = !campus;
    }
    const printers = el('div');
    function updatePrinter() {
      printers.replaceChildren(printerControls(station.value));
    }
    updatePrinter();
    station.addEventListener('change', updatePrinter);
    station.addEventListener('change', loadServices);
    loadServices();
    if (state.session) session.value = state.session.id;
    function explain() {
      description.textContent = (mode.value === 'arrival'
        ? 'Parents show the app QR at the desk. Staff scan it and review the labels before printing.'
        : 'The desk receives the labels at pre-check-in. Parents collect them after staff review and print them.') +
        (printTag.checked ? ' Print a separate pickup tag with the logo, date and QR only.' : ' Parents keep the pickup tag on their phone.');
    }
    mode.addEventListener('change', explain);
    printTag.addEventListener('change', explain);
    const defaults = button('Reset to defaults', () => {
      mode.value = 'arrival';
      printTag.checked = false;
      codeLength.value = '8';
      if (station.value && window.kidsPrinter) {
        try { sessionStorage.removeItem(printerKey(station.value)); }
        catch { message.textContent = 'Could not reset the printer. Check browser storage.'; return; }
      }
      station.value = '';
      updatePrinter();
      loadServices();
      explain();
      message.textContent = 'Save to apply these defaults.';
    }, { disabled: true });
    function testLabel() {
      const test = el('section', null, { class: 'classroom-print-labels' });
      const tag = el('section', null, { class: 'classroom-print-label classroom-family-label' });
      tag.append(el('strong', 'TEST · 4 × 2¼ in · Not valid for pickup'));
      const code = window.ClassroomCheckinQr.image('TEST-PRINT-ONLY');
      if (!code) throw new Error('QR preview unavailable. Reload the station before printing.');
      code.classList.add('classroom-print-qr');
      tag.append(code);
      test.append(tag);
      return test;
    }
    const preview = details('Preview test label');
    preview.classList.add('classroom-label-preview', 'full');
    preview.addEventListener('toggle', () => {
      if (!preview.open || preview.querySelector('.classroom-print-labels')) return;
      try { preview.append(testLabel()); }
      catch (error) { message.textContent = errorMessage(error); }
    });
    const testPrint = button('Choose printer and print test label', () => void run(testPrint, message, async () => {
      const queue = selectedPrinter(station.value);
      await printer.print(testLabel(), queue);
      message.textContent = queue ? 'Test sent to ' + queue + '. Check the printed label.' : 'Check the test label at the printer.';
    }));
    form.append(field('Tag printing policy', mode), field('Print a separate security tag', printTag, 'classroom-inline'),
      description, field('This station', station), field('Default service', session),
      printers,
      field('Security code length', codeLength), field('Mark severe allergies on labels (always on)', allergyDot, 'classroom-inline'),
      preview, testPrint, defaults);
    const save = bind(form, 'Save tag printing policy', message, async () => {
      const saved = await walkthrough('settings', {
        mode: mode.value, print_enabled: printTag.checked, code_length: Number(codeLength.value)
      });
      mode.value = saved.mode;
      printTag.checked = saved.print_enabled;
      codeLength.value = String(saved.code_length);
      state.station = state.configuration.stations.find(item => item.id === station.value) || null;
      state.session = state.configuration.sessions.find(item => item.id === session.value && item.campus_id === state.station?.campus_id) || null;
      rememberStation();
      const daily = workspace.querySelector('a[href^="staff-classroom-check-in.html?organization="]');
      if (daily) {
        const url = new URL(daily.href);
        url.searchParams.set('station', station.value);
        url.searchParams.set('session', session.value);
        daily.href = url.href;
      }
      explain();
      message.textContent = 'Tag printing policy saved.';
    });
    save.disabled = true;
    let loading = false;
    disclosure.addEventListener('toggle', () => {
      if (!disclosure.open || loading || !mode.disabled) return;
      loading = true;
      void run(null, message, async () => {
        try {
          const settings = await walkthrough('settings');
          mode.value = settings.mode;
          printTag.checked = settings.print_enabled;
          codeLength.value = String(settings.code_length);
          codeLength.disabled = false;
          explain();
          defaults.disabled = false;
          printTag.disabled = false;
          mode.disabled = false;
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

  function roomHistory(name, request) {
    const section = el('section', null, { 'aria-label': 'Check-in history' });
    const message = feedback();
    const records = el('div');
    const actions = el('div', null, { class: 'classroom-actions' });
    section.append(el('h3', name + ' · Check-in history'), message, records, actions);

    function load(page) {
      actions.replaceChildren();
      records.replaceChildren();
      void run(null, message, async () => {
        const result = await rpc('classroom_room_history', { ...request, p_page: page });
        const stamp = new Intl.DateTimeFormat(undefined, {
          timeZone: result.time_zone, dateStyle: 'medium', timeStyle: 'short'
        });
        if (result.visits.length) {
          records.append(el('p', 'All services · ' + result.time_zone, { class: 'classroom-muted' }));
          for (const visit of result.visits) {
            const row = el('article', null, { class: 'classroom-card' });
            row.append(el('h4', visit.name), el('p', visit.service),
              el('p', 'Checked in ' + stamp.format(new Date(visit.checked_in_at))),
              el('p', visit.checked_out_at ? 'Picked up ' + stamp.format(new Date(visit.checked_out_at)) : 'No pickup recorded'));
            records.append(row);
          }
        } else records.append(el('p', 'No check-ins recorded for this classroom.'));
        if (page > 0) actions.append(button('Newer check-ins', () => load(page - 1)));
        if (result.more) actions.append(button('Older check-ins', () => load(page + 1)));
      });
    }

    load(0);
    return section;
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
    const labels = [...(options.roster ? [['roster', 'Roster']] : []), ...resourceCategories, ['history', 'History']];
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
    const serviceField = field('Service', service);
    const dateField = field('Service date', date);
    if (!fixed) section.append(serviceField, dateField);
    section.append(message, content);

    async function render(key) {
      selected = key;
      const request = ++revision;
      for (const [name, control] of controls) control.setAttribute('aria-pressed', String(key === name));
      content.replaceChildren();
      message.textContent = '';
      serviceField.hidden = dateField.hidden = key === 'history';
      if (key === 'history') {
        content.append(roomHistory(room.name, { p_organization: room.organization_id, p_room: room.id }));
        return;
      }
      const payload = { ...base, ...(fixed ? { session_id: options.session.id } : { service_date: date.value }) };
      try {
        if (key === 'roster') {
          const rows = await resourceCall('roster', payload);
          if (request === revision) content.append(rows.length
            ? attendanceTable(['Participant', 'Status'], rows.map(row => [row.name, statusName(row)]))
            : el('p', 'No attendance recorded for this date.'));
          if (rows.length && request === revision) {
            const people = await walkthroughForRoom('teacher_profiles', payload);
            if (request === revision) for (const person of people) {
              content.append(profileForRoom(payload.organization_id, person.household_id, person.id, person.name, person.is_child));
            }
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
