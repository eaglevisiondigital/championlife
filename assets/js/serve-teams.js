(() => {
  'use strict';

  const auth = window.ChampionLifeAuth;
  const workspace = document.getElementById('serve-workspace');
  const heading = document.getElementById('serve-title');
  const status = document.getElementById('serve-status');
  const navigation = document.getElementById('serve-sections');
  const organizationName = document.getElementById('serve-organization');
  const tenantPicker = document.getElementById('serve-tenant-picker');
  const myServing = document.getElementById('serve-my-serving');
  const signIn = document.getElementById('serve-sign-in');
  const dialog = document.getElementById('serve-roster-dialog');
  const printContent = document.getElementById('serve-print-content');
  const url = new URL(location.href);
  const labels = { confirmed: 'Confirmed', pending: 'Pending', declined: 'Declined' };
  const noAccess = 'The schedule is unavailable for this account. Ask your team leader to check your access.';
  const weekDays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const dayMs = 86_400_000;
  const dateLong = new Intl.DateTimeFormat(undefined, { dateStyle: 'full', timeZone: 'UTC' });
  const dateShort = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', timeZone: 'UTC' });
  const dateMonth = new Intl.DateTimeFormat(undefined, { month: 'long', year: 'numeric', timeZone: 'UTC' });
  const timeOfDay = new Intl.DateTimeFormat(undefined, { timeStyle: 'short', timeZone: 'UTC' });

  function parseDay(value) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value || '')) return null;
    const date = new Date(`${value}T00:00:00Z`);
    return Number.isFinite(date.getTime()) && isoDay(date) === value ? date : null;
  }

  const specifiedDate = parseDay(url.searchParams.get('date'));
  let anchor = specifiedDate || today('UTC');
  let mode = url.searchParams.get('view') === 'week' ? 'week' : 'month';
  let organization;
  let currentUser;
  let data;
  let teams = [];
  let teamId = url.searchParams.get('team') || undefined;
  let setupTeamId;
  let planId;
  let section = 'schedule';
  let requestVersion = 0;
  let sessionVersion = 0;
  let changingOrganization = true;

  function el(tag, text, attributes = {}) {
    const node = document.createElement(tag);
    if (text != null) node.textContent = text;
    for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value);
    return node;
  }

  function container(tag, className, ...children) {
    const node = el(tag, null, { class: className });
    node.append(...children);
    return node;
  }

  function button(label, handler, attributes = {}) {
    const control = el('button', label, { type: 'button', ...attributes });
    if (handler) control.addEventListener('click', handler);
    return control;
  }

  function field(label, control) {
    return container('label', control.type === 'checkbox' ? 'serve-check' : '', ...(control.type === 'checkbox'
      ? [control, el('span', label)] : [el('span', label), control]));
  }

  function input(name, type, value = '', attributes = {}) {
    const control = el('input', null, { name, type, ...attributes });
    if (type === 'checkbox') control.checked = Boolean(value);
    else control.value = value;
    return control;
  }

  function select(name, entries, value = '', placeholder) {
    const control = el('select', null, { name });
    if (placeholder) control.append(el('option', placeholder, { value: '', disabled: '' }));
    for (const [key, label] of entries) control.append(el('option', label, { value: key }));
    control.value = value;
    return control;
  }

  function isoDay(date) { return date.toISOString().slice(0, 10); }

  function today(zone) {
    const fields = { year: 'numeric', month: '2-digit', day: '2-digit' };
    let formatter;
    try { formatter = new Intl.DateTimeFormat('en', { ...fields, timeZone: zone }); }
    catch { formatter = new Intl.DateTimeFormat('en', { ...fields, timeZone: 'UTC' }); }
    const parts = formatter.formatToParts(new Date());
    const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
    return parseDay(`${values.year}-${values.month}-${values.day}`);
  }

  function offsetDay(date, days) { return new Date(date.getTime() + dayMs * days); }

  function monthBoundary(date, offset = 0) {
    const result = new Date(date);
    result.setUTCDate(1);
    result.setUTCMonth(result.getUTCMonth() + offset);
    return result;
  }

  function period() {
    if (mode === 'week') {
      const start = offsetDay(anchor, -anchor.getUTCDay());
      return { start, end: offsetDay(start, 6), days: 7 };
    }
    const firstDay = monthBoundary(anchor);
    const lastDay = offsetDay(monthBoundary(anchor, 1), -1);
    const start = offsetDay(firstDay, -firstDay.getUTCDay());
    const end = offsetDay(lastDay, 6 - lastDay.getUTCDay());
    return { start, end, days: (end - start) / dayMs + 1 };
  }

  function planTime(plan) { return timeOfDay.format(new Date(`2000-01-01T${plan.service_time.slice(0, 5)}:00Z`)); }

  function fullName(person) { return `${person.first_name} ${person.last_name}`.trim(); }

  function memberName(id) {
    const person = data.people.find(item => item.id === id);
    return person ? fullName(person) : 'Team member';
  }

  function updateStatus(message = '', error = false) {
    status.textContent = message;
    status.toggleAttribute('data-error', error);
  }

  function clearWorkspace() {
    requestVersion++;
    navigation.hidden = true;
    navigation.replaceChildren();
    workspace.replaceChildren();
    tenantPicker.replaceChildren();
    printContent.replaceChildren();
    if (dialog.open) dialog.close();
    data = undefined;
    teams = [];
    myServing.hidden = true;
  }

  async function rpc(action, payload) {
    const result = await auth.client.rpc('serve_teams', {
      p_org: organization.id, p_action: action, p_payload: payload
    });
    if (result.error) throw result.error;
    return result.data;
  }

  function serviceUrl(path) { return `${path}?${new URLSearchParams({ org: organization.id })}`; }

  function updateUrl() {
    const next = new URL(location.href);
    next.searchParams.set('org', organization.id);
    next.searchParams.set('date', isoDay(anchor));
    next.searchParams.set('view', mode);
    if (teamId) next.searchParams.set('team', teamId);
    else next.searchParams.delete('team');
    history.replaceState(history.state, '', next);
    signIn.href = `discipleship-login.html?${new URLSearchParams({ next: next.pathname + next.search })}`;
  }

  async function load(message = '') {
    const version = ++requestVersion;
    const { start, end } = period();
    updateStatus('Loading schedule…');
    try {
      const result = await rpc('snapshot', { start_date: isoDay(start), end_date: isoDay(end) });
      if (version !== requestVersion) return;
      const isNewOrganization = changingOrganization;
      changingOrganization = false;
      data = result;
      teams = data.teams;
      if (isNewOrganization && !specifiedDate && isoDay(anchor) !== isoDay(today(data.config.time_zone))) {
        anchor = today(data.config.time_zone);
        updateUrl();
        await load(message);
        return;
      }
      if (teamId !== '' && !teams.some(team => team.id === teamId)) teamId = data.can_admin ? '' : teams[0]?.id;
      if (!teams.some(team => team.id === setupTeamId)) setupTeamId = teams[0]?.id;
      updateUrl();
      heading.textContent = data.config.label;
      document.title = `${data.config.label} · ${organization.name}`;
      render();
      updateStatus(message);
    } catch (error) {
      if (version !== requestVersion) return;
      if (error.code === '42501') clearWorkspace();
      updateStatus(error.code === '42501' ? noAccess : 'Could not load the schedule. Refresh the page to try again.', true);
    }
  }

  function saveError(action, code) {
    switch (code) {
      case '42501':
        return 'You cannot make this change. Ask your team leader to check your access.';
      case '23505':
        return action === 'save_service_type'
          ? 'A service type with this name already exists. Choose a different name.'
          : 'This entry already exists. Check the schedule before adding it again.';
      case '23514':
        if (action === 'set_leader') return 'Add another team leader before removing the last one.';
        if (action === 'assign') return 'Check that the position is open and the volunteer qualifies for it.';
        return 'We could not save this change. Check the details and try again.';
      case '22023':
        return 'Check the information you entered and try again.';
      default:
        return 'Could not save this change. Try again.';
    }
  }

  function mutation(form, label, action, payload, afterSave, warningHandler) {
    const submit = el('button', label, { type: 'submit', class: 'serve-primary' });
    form.append(submit);
    form.addEventListener('submit', async event => {
      event.preventDefault();
      if (submit.disabled) return;
      const organizationAtSubmit = organization.id;
      const userAtSubmit = currentUser;
      submit.disabled = true;
      updateStatus('Saving…');
      try {
        const values = payload(new FormData(form));
        const result = typeof action === 'function' ? await action(values) : await rpc(action, values);
        if (organization?.id !== organizationAtSubmit || currentUser !== userAtSubmit) return;
        if (warningHandler?.(result)) {
          if (form.isConnected) updateStatus('Review the scheduling warnings before assigning.');
          else updateStatus('The assignment needs a scheduling warning acknowledgment. Reopen the service to review it.');
          return;
        }
        const message = afterSave?.(result) || 'Saved.';
        await load(message);
      } catch (error) {
        if (organization?.id !== organizationAtSubmit || currentUser !== userAtSubmit || !form.isConnected) return;
        updateStatus(saveError(action, error.code), true);
      } finally {
        submit.disabled = false;
      }
    });
    return form;
  }

  function roster(plan, team, position) {
    return data.assignments.filter(entry => entry.plan_id === plan.id && entry.team_id === team.id &&
      (!position || entry.position_id === position.id));
  }

  function teamPositions(team) { return data.positions.filter(position => position.team_id === team.id); }

  function openCount(position, entries) {
    return Math.max(0, position.needed_count - entries.filter(entry => entry.state !== 'declined').length);
  }

  function rosterList(entries) {
    const list = container('ul', 'serve-roster-list');
    for (const entry of entries) {
      list.append(container('li', 'serve-roster-item', el('span', fullName(entry)),
        el('span', labels[entry.state], { class: 'serve-badge', 'data-state': entry.state })));
    }
    return list;
  }

  function positionHeading(position, entries, showCount = true) {
    const heading = container('h4', '', el('span', position.name));
    if (showCount) heading.append(el('span', `${openCount(position, entries)} open of ${position.needed_count}`, { class: 'serve-count' }));
    return heading;
  }

  function printRoster(plan, rosterTeams, combined = false) {
    const title = combined ? 'Combined service roster' : `${rosterTeams[0].name} roster`;
    const content = container('div', 'serve-print-roster', el('h2', title, { id: 'serve-roster-title' }),
      el('p', `${plan.name} · ${dateLong.format(parseDay(plan.plan_date))} · ${planTime(plan)} · ${plan.time_zone || data.config.time_zone}`));
    for (const team of rosterTeams) {
      const group = container('section', 'serve-team-card', el('h3', team.name));
      const positions = teamPositions(team);
      if (!positions.length) group.append(el('p', 'No positions configured.'));
      for (const position of positions) {
        const entries = roster(plan, team, position);
        group.append(container('div', 'serve-position', positionHeading(position, entries),
          entries.length ? rosterList(entries) : el('p', 'Unfilled')));
      }
      content.append(group);
    }
    printContent.replaceChildren(content);
    dialog.showModal();
  }

  function assignmentForm(plan, team, position, entries) {
    const alreadyOnRoster = new Set(entries.filter(entry => entry.state !== 'declined').map(entry => entry.person_id));
    const membership = data.memberships.filter(item => item.position_id === position.id && !alreadyOnRoster.has(item.person_id));
    if (!membership.length) return el('p', 'No other qualified people for this position.', { class: 'serve-muted' });

    const form = container('form', 'serve-inline-form');
    const person = select('person_id', membership.map(item => [item.person_id, memberName(item.person_id)]), '', 'Choose a qualified person');
    person.required = true;
    const assignmentMode = select('mode', [['request', 'Request a response'], ['confirmed', 'Confirm directly']], 'request');
    const availability = el('p', '', { class: 'serve-muted' });
    const warning = container('div', 'serve-warning');
    warning.hidden = true;
    warning.setAttribute('role', 'alert');
    const warningList = el('ul');
    const acknowledge = input('acknowledge', 'checkbox');
    const acknowledgement = field('Acknowledge scheduling warnings', acknowledge);
    acknowledgement.hidden = true;
    let warningCodes = [];

    function resetWarning() {
      warning.hidden = true;
      acknowledgement.hidden = true;
      acknowledge.required = false;
      acknowledge.checked = false;
      warningCodes = [];
    }

    person.addEventListener('change', () => {
      resetWarning();
      const blockouts = (data.blockouts || []).filter(item => item.person_id === person.value);
      const dates = blockouts.map(item => {
        const first = dateLong.format(parseDay(item.start_date));
        return item.start_date === item.end_date ? first : `${first} through ${dateLong.format(parseDay(item.end_date))}`;
      });
      availability.textContent = dates.length ? `Blockout dates: ${dates.join(' · ')}` : 'No blockout dates in this range.';
    });
    assignmentMode.addEventListener('change', resetWarning);
    warning.append(el('strong', 'Scheduling warnings'), warningList);
    form.append(field('Person', person), field('Assignment mode', assignmentMode), availability, warning, acknowledgement);

    return mutation(form, `Assign ${position.name}`, 'assign', values => ({
      plan_id: plan.id,
      position_id: position.id,
      person_id: values.get('person_id'),
      confirmed: values.get('mode') === 'confirmed',
      acknowledged_warnings: acknowledge.checked ? warningCodes : []
    }), () => assignmentMode.value === 'confirmed' ? 'Confirmed assignment saved.' : 'Scheduling request created.', result => {
      if (result.id || !result.warnings?.length) return false;
      warningCodes = result.warnings.map(item => item.code);
      warningList.replaceChildren(...result.warnings.map(item => el('li', item.message)));
      warning.hidden = false;
      acknowledgement.hidden = false;
      acknowledge.required = true;
      acknowledge.checked = false;
      acknowledge.focus();
      return true;
    });
  }

  function teamRoster(plan, team) {
    const card = container('section', 'serve-team-card');
    card.dataset.team = team.name;
    const header = container('header', '', el('h3', team.name));
    if (team.can_schedule) header.append(button('View printable roster', () => printRoster(plan, [team]), {
      'aria-label': `View printable roster for ${team.name}`
    }));
    card.append(header);
    if (team.requirement_note) card.append(el('p', team.requirement_note, { class: 'serve-requirement' }));
    const positions = teamPositions(team);
    if (!positions.length) card.append(el('p', 'No positions configured.'));
    if (!team.can_schedule && !roster(plan, team).length) card.append(el('p', 'You have no assignments for this service.'));
    for (const position of positions) {
      const entries = roster(plan, team, position);
      if (!team.can_schedule && !entries.length) continue;
      const group = container('section', 'serve-position', positionHeading(position, entries, team.can_schedule));
      group.dataset.position = position.name;
      if (entries.length) group.append(rosterList(entries));
      const active = entries.filter(entry => entry.state === 'confirmed' || entry.state === 'pending');
      if (team.can_schedule && active.length) group.append(removeAssignment(active));
      if (team.can_schedule && openCount(position, entries)) {
        group.append(assignmentForm(plan, team, position, entries));
      }
      if (team.can_schedule && new Date(plan.starts_at) > new Date()) {
        const through = input('through', 'date', isoDay(offsetDay(parseDay(plan.plan_date), 28)), {
          min: plan.plan_date, max: isoDay(offsetDay(parseDay(plan.plan_date), 90)), required: ''
        });
        const form = container('form', 'serve-inline-form',
          el('p', 'Request volunteers for every opening at this service and matching weekly plans. People who have waited longest go first. Conflicts and unmet requirements are skipped.'),
          field('Rotate through', through));
        group.append(editPanel('Rotate ' + position.name, mutation(form, 'Send rotation requests', async values => {
          const result = await auth.client.rpc('serve_rotation', { p_org: organization.id, p_payload: values });
          if (result.error) throw result.error;
          return result.data;
        }, values => ({ position_id: position.id, plan_id: plan.id, through: values.get('through') }),
        result => `${result.requested} requests created. ${result.remaining} ${result.remaining === 1 ? 'opening remains' : 'openings remain'}.`)));
      }
      card.append(group);
    }
    return card;
  }

  function removeAssignment(active) {
    const selected = select('assignment_id', active.map(entry => [entry.id, fullName(entry)]), '', 'Choose an assignment');
    selected.required = true;
    const form = container('form', 'serve-inline-form', field('Assignment', selected));
    const details = container('details', '', el('summary', 'Remove an assignment'),
      mutation(form, 'Remove assignment', 'remove_assignment', values => ({
        assignment_id: values.get('assignment_id')
      }), () => 'Assignment removed. The position is open again.'));
    return details;
  }

  function setMode(nextMode) {
    if (mode === nextMode) return;
    const selected = data.plans.find(plan => plan.id === planId);
    if (selected) anchor = parseDay(selected.plan_date);
    mode = nextMode;
    updateUrl();
    void load();
  }

  function changePeriod(amount) {
    anchor = amount === 0 ? today(data.config.time_zone) : mode === 'week'
      ? offsetDay(anchor, 7 * amount) : monthBoundary(anchor, amount);
    planId = undefined;
    updateUrl();
    void load();
  }

  function selectedTeams() { return teamId ? teams.filter(team => team.id === teamId) : teams; }

  function makeCalendar(plans, visibleTeams, start, days) {
    const calendar = container('div', 'serve-calendar');
    for (const label of weekDays) calendar.append(el('div', label, { class: 'serve-weekday' }));
    const actualToday = isoDay(today(data.config.time_zone));
    for (let index = 0; index < days; index++) {
      const date = offsetDay(start, index);
      const key = isoDay(date);
      const time = el('time', date.getUTCDate(), { datetime: key, 'aria-label': dateLong.format(date) });
      if (key === actualToday) time.setAttribute('aria-current', 'date');
      const cell = container('div', 'serve-day', time);
      if (mode === 'month' && date.getUTCMonth() !== anchor.getUTCMonth()) cell.dataset.outside = '';
      for (const plan of plans.filter(item => item.plan_date === key)) {
        const control = button(null, () => {
          planId = plan.id;
          render();
          document.getElementById('serve-plan-detail')?.focus();
        }, {
          'aria-label': `${plan.name}, ${dateLong.format(date)}, ${planTime(plan)}`,
          'aria-pressed': String(plan.id === planId), 'aria-controls': 'serve-plan-detail'
        });
        control.append(el('strong', plan.name), el('span', planTime(plan)));
        for (const team of visibleTeams) {
          const entries = roster(plan, team).filter(entry => entry.state !== 'declined');
          if (team.can_schedule) {
            const required = teamPositions(team).reduce((count, position) => count + position.needed_count, 0);
            control.append(el('span', `${team.name} · ${entries.length}/${required} filled`));
          } else if (entries.length) {
            control.append(el('span', team.name));
          }
          for (const entry of entries) control.append(el('span', `${fullName(entry)} · ${labels[entry.state]}`));
        }
        cell.append(control);
      }
      calendar.append(cell);
    }
    const scroller = container('div', 'serve-calendar-scroll', calendar);
    scroller.tabIndex = 0;
    scroller.setAttribute('aria-label', `${mode === 'month' ? 'Monthly' : 'Weekly'} schedule`);
    return scroller;
  }

  function attendancePanel(plan, visibleTeams) {
    const body = container('div', 'serve-position');
    const panel = editPanel('Volunteer check-in', body);
    const org = organization.id;
    const user = currentUser;
    let busy = false;

    async function refresh(action = 'list', payload = {}) {
      if (busy || !panel.isConnected || org !== organization?.id || user !== currentUser) return;
      busy = true;
      body.setAttribute('aria-busy', 'true');
      try {
        const result = await auth.client.rpc('serve_attendance', {
          p_org: org, p_payload: { action, plan_id: plan.id, ...payload }
        });
        if (!panel.isConnected || org !== organization?.id || user !== currentUser) return;
        if (result.error) throw result.error;
        const { open, roster, sessions, linked, can_link } = result.data;
        const rows = roster.filter(row => visibleTeams.some(team => team.id === row.team_id));
        const count = rows.filter(row => row.checked_in_at).length;
        body.replaceChildren(container('div', 'serve-actions',
          el('strong', `${count} of ${rows.length} confirmed volunteers checked in`, { role: 'status' }),
          button('Refresh roster', () => refresh())));
        if (!open) body.append(el('p', 'Check-in opens two hours before the service and closes four hours after it starts.'));
        const list = container('ul', 'serve-roster-list');
        for (const row of rows) {
          const team = visibleTeams.find(t => t.id === row.team_id);
          const item = container('li', 'serve-roster-item', el('span', `${row.name} · ${team.name} · ${row.position}`));
          if (row.checked_in_at) item.append(el('time', 'Arrived ' + new Date(row.checked_in_at).toLocaleTimeString(
            undefined, { timeZone: plan.time_zone, hour: 'numeric', minute: '2-digit' }), { datetime: row.checked_in_at }));
          if (open) {
            const label = row.checked_in_at ? 'Undo check-in' : 'Check in';
            item.append(button(label, () => refresh(row.checked_in_at ? 'undo' : 'arrive', {
              assignment_id: row.id, checked_in_at: row.checked_in_at
            }), { 'aria-label': `${label} ${row.name} · ${row.position}` }));
          }
          list.append(item);
        }
        body.append(list);
        if (can_link && sessions.length) {
          const session = select('session', [['', 'No linked session'], ...sessions.map(s => [s.id, s.name])], linked || '');
          body.append(container('div', 'serve-actions', field('Classroom session', session),
            button('Save session link', () => refresh('link', { session_id: session.value }))));
        }
        const active = sessions.find(s => s.id === linked);
        if (active) {
          body.append(el('p', `Classroom Check-In · ${active.name}`));
          for (const station of active.stations) {
            const params = new URLSearchParams({ organization: org, station: station.id, session: linked });
            body.append(el('p', null));
            body.lastChild.append(el('a', 'Open ' + station.name, { href: '/staff-classroom-check-in.html?' + params }));
          }
        }
      } catch (error) {
        body.replaceChildren(el('p', saveError(action, error.code), { role: 'alert' }),
          button('Refresh roster', () => refresh()));
      } finally {
        busy = false;
        body.removeAttribute('aria-busy');
      }
    }
    panel.addEventListener('toggle', () => { if (panel.open) void refresh(); });
    return panel;
  }

  function renderSchedule() {
    const { start, end, days } = period();
    const monthLabel = dateMonth.format(anchor);
    const dateHeading = mode === 'month' ? monthLabel : `${dateShort.format(start)}–${dateShort.format(end)}, ${end.getUTCFullYear()}`;
    const periodHeading = el('h2', dateHeading);
    const toggle = container('div', 'serve-toggle', ...['month', 'week'].map(value =>
      button(value === 'month' ? 'Month' : 'Week', () => setMode(value), { 'aria-pressed': String(mode === value) })));
    const picker = select('team', [ ...(data.can_admin ? [['', 'All teams']] : []), ...teams.map(team => [team.id, team.name]) ], teamId);
    picker.disabled = !teams.length;
    picker.addEventListener('change', () => {
      teamId = picker.value;
      updateUrl();
      render();
      workspace.querySelector('select[name="team"]')?.focus();
    });
    const controls = container('div', 'serve-controls', field('Team', picker), toggle,
      container('div', 'serve-actions', button('Previous', () => changePeriod(-1)),
        button('Today', () => changePeriod(0)), button('Next', () => changePeriod(1))));
    const toolbar = container('div', 'serve-toolbar', periodHeading, controls);
    const from = isoDay(start);
    const to = isoDay(end);
    const plans = data.plans.filter(plan => plan.plan_date >= from && plan.plan_date <= to);
    if (!plans.some(plan => plan.id === planId)) {
      planId = (plans.find(plan => plan.plan_date >= isoDay(anchor)) || plans[0])?.id;
    }
    const visibleTeams = selectedTeams();
    const calendar = container('section', 'serve-panel', toolbar, makeCalendar(plans, visibleTeams, start, days));
    if (!plans.length) calendar.append(el('p', 'No service plans in this period.', { class: 'serve-muted' }));
    if (!teams.length) calendar.append(el('p', 'You do not have any serve teams yet.', { class: 'serve-muted' }));
    const plan = plans.find(item => item.id === planId);
    if (!plan || !visibleTeams.length) return calendar;

    const title = el('h2', `${plan.name} · ${dateLong.format(parseDay(plan.plan_date))}`, { id: 'serve-plan-detail', tabindex: '-1' });
    const details = container('section', 'serve-panel', title,
      el('p', `${planTime(plan)} · ${plan.time_zone || data.config.time_zone}`, { class: 'serve-muted' }));
    if (data.can_admin) details.append(container('div', 'serve-actions',
      button('View combined roster', () => printRoster(plan, teams, true))));
    if (visibleTeams.some(team => team.can_schedule)) details.append(attendancePanel(plan, visibleTeams));
    details.append(container('div', 'serve-team-grid', ...visibleTeams.map(team => teamRoster(plan, team))));
    return container('div', 'serve-layout', calendar, details);
  }

  function renderNeeds() {
    const panel = container('section', 'serve-panel', el('h2', 'Needs for the next 4 services'));
    const upcoming = data.needs_plan_ids.map(id => data.plans.find(plan => plan.id === id)).filter(Boolean);
    if (!upcoming.length) panel.append(el('p', 'No upcoming services are scheduled.'));
    const allowedTeams = teams.filter(team => team.can_schedule);
    for (const plan of upcoming) {
      const group = container('section', 'serve-needs', el('h3',
        `${plan.name} · ${dateLong.format(parseDay(plan.plan_date))} · ${planTime(plan)}`));
      const list = el('ul');
      for (const team of allowedTeams) {
        for (const position of teamPositions(team)) {
          const open = openCount(position, roster(plan, team, position));
          if (open) list.append(el('li', `${team.name} · ${position.name} · ${open} open`));
        }
      }
      group.append(list.childElementCount ? list : el('p', 'All scheduled positions are filled.'));
      panel.append(group);
    }
    return panel;
  }

  function teamForm(team) {
    const note = el('textarea', null, { name: 'requirement_note', rows: '2', maxlength: '600' });
    note.value = team?.requirement_note || '';
    const form = container('form', 'serve-form',
      field('Team name', input('name', 'text', team?.name, { required: '', maxlength: '100' })),
      field('Requirement note', note));
    if (!team) {
      const leader = select('leader_id', data.people.map(person => [person.id, fullName(person)]), '', 'Choose a Person');
      leader.required = true;
      form.append(field('First team leader', leader));
    }
    return mutation(form, team ? 'Save team' : 'Create team', 'save_team', values => ({
      id: team?.id,
      name: values.get('name'),
      requirement_note: values.get('requirement_note'),
      leader_id: values.get('leader_id') || undefined
    }), result => {
      if (!team) {
        setupTeamId = result.id;
        teamId = result.id;
      }
      return team ? 'Team details saved.' : 'Team created.';
    });
  }

  function positionForm(team, position) {
    const form = container('form', 'serve-form',
      field('Position name', input('name', 'text', position?.name, { required: '', maxlength: '100' })),
      field('Needed count', input('needed_count', 'number', position?.needed_count ?? 1, { required: '', min: '1', max: '100' })));
    return mutation(form, position ? 'Save position' : 'Add position', 'save_position', values => ({
      id: position?.id,
      team_id: team.id,
      name: values.get('name'),
      needed_count: Number(values.get('needed_count'))
    }), () => position ? 'Position updated.' : 'Position added.');
  }

  function editPanel(label, form) { return container('details', '', el('summary', label), form); }

  function leaderManagement(team) {
    const related = data.leaders.filter(item => item.team_id === team.id);
    const ids = new Set(related.map(item => item.person_id));
    const leaderList = el('ul');
    for (const leader of related) leaderList.append(el('li', memberName(leader.person_id)));
    const panel = container('section', 'serve-panel', el('h3', 'Team leaders'),
      related.length ? leaderList : el('p', 'No leader assigned.'));
    for (const active of [true, false]) {
      const people = data.people.filter(person => ids.has(person.id) !== active);
      if (!people.length || (!active && related.length === 1)) continue;
      const control = select('person_id', people.map(person => [person.id, fullName(person)]), '', 'Choose a Person');
      control.required = true;
      const form = container('form', 'serve-form', field(active ? 'New leader' : 'Current leader', control));
      panel.append(mutation(form, active ? 'Add leader' : 'Remove leader', 'set_leader', values => ({
        team_id: team.id, person_id: values.get('person_id'), active
      }), () => active ? 'Leader added.' : 'Leader removed.'));
    }
    return panel;
  }

  function membershipManagement(team, positions) {
    const panel = container('section', 'serve-panel', el('h3', 'Team members and positions'));
    const memberships = data.memberships.filter(item => item.team_id === team.id);
    for (const position of positions) {
      const qualified = memberships.filter(item => item.position_id === position.id);
      panel.append(container('section', 'serve-position', el('h4', position.name),
        el('p', qualified.map(item => memberName(item.person_id)).join(', ') || 'No people in this position.', { class: 'serve-muted' })));
    }
    if (!positions.length) {
      panel.append(el('p', 'Create a position to add team members.'));
      return panel;
    }

    const action = select('status', [['add', 'Add to position'], ['remove', 'Remove from position']], 'add');
    const person = select('person_id', [], '', 'Choose a Person');
    const position = select('position_id', positions.map(item => [item.id, item.name]), positions[0].id);
    person.required = true;
    function refreshPeople() {
      const ids = new Set(memberships.filter(item => item.position_id === position.value).map(item => item.person_id));
      const options = data.people.filter(item => ids.has(item.id) === (action.value === 'remove'));
      person.replaceChildren(el('option', 'Choose a Person', { value: '', disabled: '' }),
        ...options.map(item => el('option', fullName(item), { value: item.id })));
      person.value = '';
    }
    action.addEventListener('change', refreshPeople);
    position.addEventListener('change', refreshPeople);
    refreshPeople();
    const form = container('form', 'serve-form', field('Membership change', action), field('Position', position), field('Person', person));
    panel.append(mutation(form, 'Save membership', 'set_membership', values => ({
      position_id: values.get('position_id'), person_id: values.get('person_id'), active: values.get('status') === 'add'
    }), () => 'Person’s position membership updated.'));

    if (team.requirement_note && memberships.length) panel.append(requirementForm(team, memberships));
    return panel;
  }

  function requirementForm(team, memberships) {
    const members = new Map(memberships.map(item => [item.person_id, item.requirement_met]));
    const person = select('person_id', [...members.keys()].map(id => [id, memberName(id)]), '', 'Choose a team member');
    const met = input('requirement_met', 'checkbox');
    person.required = true;
    person.addEventListener('change', () => { met.checked = members.get(person.value) === true; });
    const form = container('form', 'serve-form', field('Team member', person), field('Requirement met', met));
    return editPanel('Set a person’s requirement status', mutation(form, 'Save requirement status', 'set_requirement', values => ({
      team_id: team.id, person_id: values.get('person_id'), requirement_met: values.has('requirement_met')
    }), () => 'Requirement status saved on the Person record.'));
  }

  function renderTeamSetup() {
    const panel = container('section', 'serve-panel', el('h2', 'Team setup'), editPanel('Create a team', teamForm()));
    const team = teams.find(item => item.id === setupTeamId);
    if (!team) return panel;
    const picker = select('setup_team', teams.map(item => [item.id, item.name]), setupTeamId);
    picker.addEventListener('change', () => {
      setupTeamId = picker.value;
      render();
      workspace.querySelector('select[name="setup_team"]')?.focus();
    });
    panel.append(field('Edit team', picker), editPanel(`Edit ${team.name} details`, teamForm(team)));
    const positions = teamPositions(team);
    const positionPanel = container('section', 'serve-panel', el('h3', 'Positions and needed counts'),
      ...positions.map(position => editPanel(`${position.name} · ${position.needed_count} needed`, positionForm(team, position))),
      editPanel('Add a position', positionForm(team)));
    return container('div', 'serve-layout', panel, container('div', 'serve-setup-layout', positionPanel,
      leaderManagement(team), membershipManagement(team, positions)));
  }

  function serviceTypeForm(type) {
    const form = container('form', 'serve-form',
      field('Service type name', input('name', 'text', type?.name, { required: '', maxlength: '100' })));
    return mutation(form, type ? 'Save service type' : 'Add service type', 'save_service_type', values => ({
      id: type?.id, name: values.get('name')
    }), () => type ? 'Service type updated.' : 'Service type created.');
  }

  function serviceTypeSelect(value) {
    const control = select('service_type_id', data.service_types.map(item => [item.id, item.name]), value || '', 'Choose a service type');
    control.required = true;
    return control;
  }

  function templateForm(template) {
    const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    const form = container('form', 'serve-form',
      field('Template name', input('name', 'text', template?.name, { required: '', maxlength: '100' })),
      field('Service type', serviceTypeSelect(template?.service_type_id)),
      field('Repeats on', select('day_of_week', days.map((label, index) => [index, label]), template?.day_of_week ?? '0')),
      field('Service time', input('service_time', 'time', template?.service_time?.slice(0, 5), { required: '' })));
    return mutation(form, template ? 'Save template' : 'Create repeating template', 'save_template', values => ({
      id: template?.id, service_type_id: values.get('service_type_id'), name: values.get('name'),
      day_of_week: Number(values.get('day_of_week')), service_time: values.get('service_time')
    }), () => template ? 'Template saved.' : 'Repeating template created.');
  }

  function planForm() {
    const form = container('form', 'serve-form', field('Service type', serviceTypeSelect()),
      field('Plan date', input('plan_date', 'date', isoDay(anchor), { required: '' })),
      field('Service time', input('service_time', 'time', '', { required: '' })));
    return mutation(form, 'Create service plan', 'save_plan', values => ({
      service_type_id: values.get('service_type_id'), plan_date: values.get('plan_date'), service_time: values.get('service_time')
    }), () => 'Service plan created.');
  }

  function generationForm() {
    const start = monthBoundary(anchor);
    const end = offsetDay(monthBoundary(anchor, 1), -1);
    const template = select('template_id', data.templates.map(item => [item.id, item.name]), '', 'Choose a template');
    template.required = true;
    const startControl = input('start_date', 'date', isoDay(start), { required: '' });
    const endControl = input('end_date', 'date', isoDay(end), { required: '', min: isoDay(start) });
    startControl.addEventListener('change', () => { endControl.min = startControl.value; });
    const form = container('form', 'serve-form', field('Repeating template', template), field('Start date', startControl), field('End date', endControl));
    return mutation(form, 'Generate weekly plans', 'generate_plans', values => ({
      template_id: values.get('template_id'), start_date: values.get('start_date'), end_date: values.get('end_date')
    }), result => {
      const count = result.created_count ?? result.count;
      return Number.isInteger(count) ? `${count} service ${count === 1 ? 'plan' : 'plans'} created.` : 'Plan generation completed.';
    });
  }

  function configForm() {
    const config = data.config;
    const week = input('week_reminder_days', 'number', config.week_reminder_days, { min: '1', max: '90', placeholder: 'Off' });
    const day = input('day_reminder_days', 'number', config.day_reminder_days, { min: '1', max: '90', placeholder: 'Off' });
    function validateReminderDays() {
      const ordered = !week.value || !day.value || week.valueAsNumber > day.valueAsNumber;
      week.setCustomValidity(ordered ? '' : 'Set the week-ahead summary earlier than the day-before reminder.');
    }
    week.addEventListener('input', validateReminderDays);
    day.addEventListener('input', validateReminderDays);
    const form = container('form', 'serve-form',
      field('Module name', input('label', 'text', config.label, { required: '', maxlength: '100' })),
      field('Time zone', input('time_zone', 'text', config.time_zone, { required: '', placeholder: 'America/Chicago' })),
      field('Week-ahead summary (days before)', week), field('Day-before reminder (days before)', day));
    return mutation(form, 'Save settings', 'save_config', values => ({
      label: values.get('label'), time_zone: values.get('time_zone'),
      week_reminder_days: values.get('week_reminder_days') ? Number(values.get('week_reminder_days')) : null,
      day_reminder_days: values.get('day_reminder_days') ? Number(values.get('day_reminder_days')) : null
    }), () => 'Serve Teams settings saved.');
  }

  function renderServiceSetup() {
    const types = container('section', 'serve-panel', el('h2', 'Service types'),
      ...data.service_types.map(type => editPanel(`Edit ${type.name}`, serviceTypeForm(type))),
      editPanel('Add a service type', serviceTypeForm()));
    const templates = container('section', 'serve-panel', el('h2', 'Repeating templates'));
    const plans = container('section', 'serve-panel', el('h2', 'Service plans'));
    if (data.service_types.length) {
      templates.append(...data.templates.map(template => editPanel(`Edit ${template.name}`, templateForm(template))),
        editPanel('Create a repeating template', templateForm()));
      plans.append(editPanel('Create one plan', planForm()));
      if (data.templates.length) plans.append(editPanel('Generate plans from a template', generationForm()));
    } else {
      templates.append(el('p', 'Add a service type to create a repeating template.'));
      plans.append(el('p', 'Add a service type to create a service plan.'));
    }
    const config = container('section', 'serve-panel', el('h2', 'Module settings'), configForm());
    return container('div', 'serve-setup-layout', types, templates, plans, config);
  }

  function render() {
    const sections = [['schedule', 'Schedule', renderSchedule]];
    if (data.can_admin || teams.some(team => team.can_schedule)) sections.push(['needs', 'Needs', renderNeeds]);
    if (data.can_admin) sections.push(['teams', 'Team setup', renderTeamSetup], ['services', 'Service setup', renderServiceSetup]);
    const current = sections.find(([key]) => key === section) || sections[0];
    section = current[0];
    navigation.replaceChildren(...sections.map(([key, label]) => {
      const control = button(label, () => {
        section = key;
        render();
        navigation.querySelector('[aria-current="page"]')?.focus();
      });
      if (key === section) control.setAttribute('aria-current', 'page');
      return control;
    }));
    navigation.hidden = sections.length === 1;
    workspace.replaceChildren(current[2]());
  }

  function signedOut() {
    clearWorkspace();
    currentUser = null;
    organization = undefined;
    organizationName.textContent = 'Staff Workspace';
    heading.textContent = 'Serve Teams';
    signIn.href = `discipleship-login.html?${new URLSearchParams({ next: location.pathname + location.search })}`;
    signIn.hidden = false;
    updateStatus('Sign in to view your serve teams.');
  }

  async function chooseOrganization(selected, choices, initial = false) {
    clearWorkspace();
    organization = selected;
    organizationName.textContent = organization.name;
    myServing.href = serviceUrl('my-serving.html');
    myServing.hidden = false;
    if (!initial) {
      teamId = undefined;
      setupTeamId = undefined;
      planId = undefined;
      section = 'schedule';
    }
    changingOrganization = true;
    updateUrl();
    if (choices.length > 1) {
      const picker = select('organization', choices.map(item => [item.id, item.name]), selected.id);
      picker.addEventListener('change', () => {
        const next = choices.find(item => item.id === picker.value);
        if (next) void chooseOrganization(next, choices);
      });
      tenantPicker.append(field('Organization', picker));
    }
    await load();
  }

  async function boot() {
    const version = ++sessionVersion;
    if (!auth?.client) {
      updateStatus('The account service is unavailable right now. Refresh to try again.', true);
      return;
    }
    try {
      const user = await auth.getUser();
      if (version !== sessionVersion) return;
      if (!user) return signedOut();
      currentUser = user.id;
      signIn.hidden = true;
      const requested = url.searchParams.get('org') || url.searchParams.get('organization');
      // Champion Life runs scoped team schedules. Older bookmarks may target
      // the full calendar, whose discovery RPC isn't installed on that stack.
      const scoped = url.searchParams.get('schedule') === 'team';
      const result = scoped ? null : await auth.client.rpc('serve_teams_context');
      if (version !== sessionVersion) return;
      if (scoped || result.error?.code === 'PGRST202') {
        clearWorkspace();
        updateStatus('Loading team schedules…');
        let org = requested?.toLowerCase();
        if (org && !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(org)) {
          const context = await auth.client.rpc('staff_workspace_context');
          if (version !== sessionVersion) return;
          if (context.error) throw context.error;
          org = context.data.organizations.find(item => item.slug === requested)?.id;
          if (!org) return updateStatus('Serve Teams is unavailable for this organization. Open Serve Teams from Staff Home.');
        }
        await window.StaffTeamServing.open(org, () => version === sessionVersion);
        if (version === sessionVersion) updateStatus();
        return;
      }
      if (result.error) throw result.error;
      const selected = requested ? result.data.find(item => item.id === requested || item.slug === requested) : result.data[0];
      if (!selected) {
        clearWorkspace();
        updateStatus(noAccess);
        return;
      }
      await chooseOrganization(selected, result.data, true);
    } catch (error) {
      if (version !== sessionVersion) return;
      clearWorkspace();
      if (error.code === '42501') return updateStatus(noAccess);
      updateStatus('Team schedules are temporarily unavailable.', true);
      workspace.append(button('Try again', () => {
        clearWorkspace();
        updateStatus('Checking your account…');
        void boot();
      }));
    }
  }

  auth?.client.auth.onAuthStateChange((_event, session) => {
    if (currentUser === undefined || (session?.user?.id || null) === currentUser) return;
    sessionVersion++;
    signedOut();
    if (session?.user) setTimeout(() => void boot(), 0);
  });
  document.getElementById('serve-print').addEventListener('click', () => window.print());
  dialog.addEventListener('close', () => printContent.replaceChildren());
  window.addEventListener('pagehide', clearWorkspace);
  void boot();
})();
