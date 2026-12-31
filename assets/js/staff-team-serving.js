(() => {
  'use strict';

  const root = document.getElementById('team-serving-workspace') || document.getElementById('serve-workspace');
  const auth = window.ChampionLifeAuth;
  const el = window.OutreachUI?.el;
  if (!root || !el) return;

  const pageSize = 100;
  const noAccess = 'Your account has no team schedule access. Ask your team leader to check your access.';
  const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });
  const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const params = new URLSearchParams(location.search);
  const orgParam = params.get('org') || '';
  const preferredOrg = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(orgParam) ? orgParam.toLowerCase() : null;
  const youthSchedule = root.id === 'team-serving-workspace' && params.get('team') === 'youth';
  const servingPath = '/staff-team-serving.html' + (preferredOrg ? '?org=' + preferredOrg : '') +
    (youthSchedule && preferredOrg ? '&team=youth' : '');
  const signInPath = '/account/champion-life/sign-in?' + new URLSearchParams({ next: servingPath });
  const localDateTime = date => new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
  const button = label => el('button', label, { type: 'button', class: 'campaign-button' });
  const label = (name, control) => {
    const field = el('label', name);
    field.append(control);
    return field;
  };

  let userId;
  let startup = 0;

  function showState(message, signIn = false) {
    root.replaceChildren(el('p', message, { role: 'status', class: 'staff-empty' }));
    if (signIn) root.append(el('a', 'Sign in', { href: signInPath, class: 'campaign-button' }));
  }

  function accessDenied(error) {
    if (error?.code !== '42501' && error?.status !== 401 && error?.status !== 403) return false;
    startup++;
    showState(noAccess);
    return true;
  }

  async function request(action, team, payload = {}) {
    const { data, error } = await auth.client.rpc('team_serving_workspace', {
      p_action: action, p_org: team?.organization_id || null, p_team: team?.team_key || null, p_payload: payload
    });
    if (error) throw error;
    return data;
  }

  function assignmentForm(team, entry, isCurrent, saved) {
    const form = el('form', null, { class: 'campaign-form' });
    const status = el('p', '', { role: 'status', class: 'full staff-status' });
    const role = el('input', null, { maxlength: '100', required: '' });
    const time = el('input', null, { type: 'datetime-local', required: '' });
    const warning = el('input', null, { type: 'checkbox' });
    const warningField = label('I acknowledge that a passed background check is not recorded', warning);
    warningField.hidden = true;
    const submit = el('button', entry ? 'Save changes' : 'Add assignment', { type: 'submit', class: 'campaign-gold' });
    let roster;

    if (entry) {
      role.value = entry.role;
      time.value = localDateTime(new Date(entry.starts_at));
    } else {
      const search = el('input', null, { type: 'search', maxlength: '100' });
      const find = button('Find volunteers');
      const more = button('More volunteers');
      more.hidden = true;
      roster = el('select', null, { required: '' });
      let offset = 0;
      let searchTerm = '';

      async function loadRoster(reset) {
        if (find.disabled) return;
        find.disabled = true;
        more.disabled = true;
        if (reset) {
          offset = 0;
          searchTerm = search.value;
          roster.replaceChildren(el('option', 'Choose a volunteer', { value: '' }));
        }
        try {
          const result = await request('roster', team, { search: searchTerm, offset });
          if (!isCurrent()) return;
          for (const person of result.items) roster.append(el('option', person.person_name, { value: person.id }));
          more.hidden = !result.more;
          offset += result.items.length;
          status.textContent = roster.options.length > 1 ? '' : 'No volunteers match this search.';
        } catch (error) {
          if (isCurrent() && !accessDenied(error)) status.textContent = 'We could not load the roster. Select Find volunteers to try again.';
        } finally {
          find.disabled = false;
          more.disabled = false;
        }
      }

      find.addEventListener('click', () => loadRoster(true));
      more.addEventListener('click', () => loadRoster(false));
      search.addEventListener('keydown', event => {
        if (event.key === 'Enter') {
          event.preventDefault();
          loadRoster(true);
        }
      });
      roster.addEventListener('change', () => {
        warningField.hidden = true;
        warning.required = false;
        warning.checked = false;
      });
      form.append(label('Find by name', search), find, label('Volunteer', roster), more);
      loadRoster(true);
    }

    form.append(label('Role', role), label('Date and time (' + timezone + ')', time), warningField, submit, status);
    form.addEventListener('submit', async event => {
      event.preventDefault();
      if (submit.disabled) return;
      submit.disabled = true;
      try {
        const payload = {
          role: role.value, starts_at: new Date(time.value).toISOString(), acknowledge_warning: warning.checked
        };
        Object.assign(payload, entry ? { id: entry.id, revision: entry.revision } : { person_id: roster.value });
        await request(entry ? 'edit' : 'add', team, payload);
        if (isCurrent()) saved('Assignment saved.');
      } catch (error) {
        if (!isCurrent() || accessDenied(error)) return;
        if (team.team_key === 'youth' && error.code === '23514') {
          warningField.hidden = false;
          warning.required = true;
          warning.focus();
        }
        status.textContent = {
          '23514': 'Acknowledge the background-check warning to continue.',
          '23505': 'This volunteer already has that assignment. Check the role and time.',
          '40001': 'The assignment changed. Reload the schedule and try again.'
        }[error.code] || 'We could not save the assignment. Check the schedule before trying again.';
      } finally {
        submit.disabled = false;
      }
    });
    return form;
  }

  // Keep the scoped schedule usable on installations without the full calendar.
  // Resolve grants separately and only for the organization currently displayed.
  function planningLinks(team, isCurrent) {
    const details = el('details', null, { class: 'campaign-panel', id: 'service-planning' });
    const output = el('div', null, { role: 'status' });
    details.append(el('summary', 'Service planning and My Serving'), output);
    details.addEventListener('toggle', async () => {
      if (!details.open || !isCurrent()) return;
      output.textContent = 'Checking calendar access…';
      try {
        const org = team.organization_id;
        const { data, error } = await auth.client.rpc('serve_teams', {
          p_org: org, p_action: 'snapshot', p_payload: {}
        });
        if (!isCurrent() || !details.open) return;
        if (error) throw error;
        const query = new URLSearchParams({ org });
        output.replaceChildren();
        if (data.can_admin || data.teams.some(row => row.can_schedule)) {
          output.append(el('a', 'Service calendar and volunteer check-in', {
            class: 'campaign-button', href: '/serve-teams.html?' + query
          }));
        }
        if (data.person_id) output.append(el('a', 'My Serving and shift swaps', {
          class: 'campaign-button', href: '/my-serving.html?' + query
        }));
        if (!output.childElementCount) output.textContent = 'No calendar access for this organization.';
      } catch {
        if (isCurrent()) output.textContent = 'Service planning is unavailable for this account or organization.';
      }
    });
    return details;
  }

  function renderWorkspace(teams, isSignedIn) {
    const controls = el('div', null, { class: 'campaign-panel team-serving-controls' });
    const view = el('div');
    const teamSelect = el('select', null, { id: 'team-serving-team' });
    const organization = document.getElementById('serve-organization');
    const singleOrg = organization && teams.every(team => team.organization_id === teams[0].organization_id);
    if (singleOrg) organization.textContent = teams[0].organization_name;
    teams.forEach((team, index) => teamSelect.append(el('option',
      singleOrg ? team.team_name : team.team_name + ' · ' + team.organization_name, { value: index })));
    teamSelect.selectedIndex = Math.max(0, teams.findIndex(team => team.organization_id === preferredOrg));
    const from = el('input', null, { type: 'date', id: 'team-serving-from' });
    from.value = localDateTime(new Date()).slice(0, 10);
    controls.append(label('Team', teamSelect), label('Starting date', from));
    root.replaceChildren(controls, view);

    let revision = 0;
    async function load(offset = 0, message = '') {
      const current = ++revision;
      const isCurrent = () => isSignedIn() && revision === current;
      const team = teams[teamSelect.selectedIndex];
      const status = el('p', 'Loading assignments…', { role: 'status', class: 'staff-status' });
      view.replaceChildren(status);
      try {
        const result = await request('list', team, { offset, from: from.value ? new Date(from.value + 'T00:00').toISOString() : null });
        if (!isCurrent()) return;
        status.textContent = message;
        const panel = el('section', null, { class: 'campaign-panel' });
        panel.append(el('h2', team.team_name + ' assignments'));

        for (const entry of result.items) {
          const row = el('article', null, { class: 'campaign-step' });
          row.append(el('h3', entry.person_name + ' · ' + entry.role),
            el('time', dateFormat.format(new Date(entry.starts_at)), { datetime: entry.starts_at }));
          if (entry.background_warning) row.append(el('p', 'Background check passed is not recorded.'));
          if (team.can_manage) {
            const edit = button('Edit assignment');
            const remove = button('Remove assignment');
            edit.addEventListener('click', () => {
              edit.disabled = true;
              row.append(assignmentForm(team, entry, isCurrent, saved => load(offset, saved)));
            });
            remove.addEventListener('click', async () => {
              if (!window.confirm('Remove this assignment for ' + entry.person_name + '?')) return;
              remove.disabled = true;
              try {
                await request('remove', team, { id: entry.id, revision: entry.revision });
                if (isCurrent()) load(result.items.length === 1 ? Math.max(0, offset - pageSize) : offset, 'Assignment removed.');
              } catch (error) {
                if (isCurrent() && !accessDenied(error)) status.textContent = error.code === '40001'
                  ? 'The assignment changed. Reload the schedule and try again.' : 'We could not remove the assignment. Reload the schedule and try again.';
              } finally {
                remove.disabled = false;
              }
            });
            row.append(edit, remove);
          }
          panel.append(row);
        }
        if (!result.items.length) panel.append(el('p', 'No assignments for this period.'));
        if (offset) {
          const previous = button('Previous page');
          previous.addEventListener('click', () => load(offset - pageSize));
          panel.append(previous);
        }
        if (result.more) {
          const next = button('Next page');
          next.addEventListener('click', () => load(offset + pageSize));
          panel.append(next);
        }
        view.append(panel);
        if (root.id === 'serve-workspace' && params.get('schedule') === 'team') {
          view.append(planningLinks(team, isCurrent));
        }

        if (team.can_manage) {
          const add = el('details', null, { class: 'campaign-panel' });
          add.append(el('summary', 'Add an assignment'));
          add.addEventListener('toggle', () => {
            if (add.open && !add.querySelector('form')) add.append(assignmentForm(team, null, isCurrent, saved => load(offset, saved)));
          });
          view.append(add);
        }
      } catch (error) {
        if (!isCurrent() || accessDenied(error)) return;
        status.textContent = 'We could not load the schedule for ' + team.team_name + '.';
        const retry = button('Try again');
        retry.addEventListener('click', () => {
          if (isCurrent()) load(offset, message);
        });
        view.append(retry);
      }
    }

    teamSelect.addEventListener('change', () => load());
    from.addEventListener('change', () => load());
    load();
  }

  async function loadTeams(isSignedIn, org) {
    const { teams } = await request('context');
    if (!isSignedIn()) return;
    // A Youth bookmark may only narrow the current grants. Never fall back
    // to another organization or team when the requested schedule is gone.
    const allowed = teams.filter(team => (!org || team.organization_id === org) &&
      (!youthSchedule || (preferredOrg && team.organization_id === preferredOrg && team.team_key === 'youth')));
    if (!allowed.length) return showState(noAccess);
    renderWorkspace(allowed, isSignedIn);
  }

  // Serve Teams manages its own session lifecycle. Reuse this exact scheduler,
  // including the server-issued team list and per-team edit controls.
  if (root.id === 'serve-workspace') {
    window.StaffTeamServing = {
      open(org, currentSession) {
        const current = ++startup;
        return loadTeams(() => startup === current && root.isConnected && currentSession(), org);
      }
    };
    return;
  }

  async function boot() {
    const current = ++startup;
    const isSignedIn = () => startup === current && root.isConnected;
    if (!auth?.client) return showState('Team schedules are unavailable. Refresh the page to try again.');
    try {
      const user = await auth.getUser();
      if (!isSignedIn()) return;
      userId = user?.id || null;
      if (!userId) return showState('Sign in to view your team schedules.', true);
      await loadTeams(isSignedIn);
    } catch (error) {
      if (isSignedIn() && !accessDenied(error)) showState('Team schedules are unavailable. Refresh the page to try again.');
    }
  }

  auth?.client?.auth.onAuthStateChange((_event, session) => {
    if (userId === undefined || (session?.user?.id || null) === userId) return;
    startup++;
    root.replaceChildren();
    setTimeout(boot, 0);
  });
  window.addEventListener('pagehide', () => {
    startup++;
    root.replaceChildren();
  });
  boot();
})();
