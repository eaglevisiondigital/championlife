(() => {
  'use strict';

  const auth = window.ChampionLifeAuth;
  const byId = id => document.getElementById(id);
  const status = byId('serving-status');
  const output = byId('serving-content');
  const orgSelect = byId('serving-organization');
  const orgField = byId('serving-organization-field');
  const orgName = byId('serving-organization-name');
  const signIn = byId('serving-sign-in');
  const signOut = byId('serving-sign-out');
  const family = byId('serving-family-link');
  const params = new URLSearchParams(location.search);
  const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const weeks = ['First', 'Second', 'Third', 'Fourth', 'Fifth'];
  const dateOnly = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeZone: 'UTC' });
  const noAccess = 'Serving access requires your own verified account linked to a person record.';
  let sessionId = null;
  let revision = 0;
  let organizations = [];
  let selectedId = '';
  let pageHidden = document.visibilityState === 'hidden';
  let signingOut = false;
  let saving = false;
  let focusRequest = true;

  const returnPath = `/my-serving.html${location.search}${location.hash}`;
  signIn.href = `/discipleship-login.html?${new URLSearchParams({ next: returnPath })}`;

  function node(tag, text, attributes = {}) {
    const element = document.createElement(tag);
    if (text != null) element.textContent = text;
    for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
    return element;
  }

  function panel(title) {
    const section = node('section', null, { class: 'family-household serving-panel' });
    section.append(node('h2', title));
    return section;
  }

  function list(parent, values, empty, render) {
    if (!values.length) {
      parent.append(node('p', empty));
      return;
    }
    const items = node('ul', null, { class: 'serving-list' });
    for (const value of values) items.append(render(value));
    parent.append(items);
  }

  function date(value) {
    return dateOnly.format(new Date(`${value}T00:00:00Z`));
  }

  function assignmentTime(entry) {
    const text = new Intl.DateTimeFormat(undefined, {
      timeZone: entry.time_zone, year: 'numeric', month: 'short', day: 'numeric',
      hour: 'numeric', minute: 'numeric', timeZoneName: 'short'
    }).format(new Date(entry.starts_at));
    return node('time', text, { datetime: entry.starts_at });
  }

  function localTime(value) {
    const [hours, minutes] = value.split(':').map(Number);
    return new Intl.DateTimeFormat(undefined, { timeStyle: 'short', timeZone: 'UTC' })
      .format(new Date(Date.UTC(2000, 0, 1, hours, minutes)));
  }

  function select(name, options) {
    const control = node('select', null, { name });
    for (const [value, label] of options) control.append(node('option', label, { value }));
    return control;
  }

  function field(label, control) {
    const wrapper = node('label', label, { class: 'serving-field' });
    wrapper.append(control);
    return wrapper;
  }

  function actionButton(label, task, accessibleLabel = label) {
    const button = node('button', label, { type: 'button', 'aria-label': accessibleLabel });
    button.addEventListener('click', () => task(button));
    return button;
  }

  function dataForm(legend, buttonLabel, fields, submit) {
    const form = node('form', null, { class: 'serving-form' });
    const group = node('fieldset');
    group.append(node('legend', legend), ...fields, node('button', buttonLabel, { type: 'submit' }));
    form.append(group);
    form.addEventListener('submit', event => {
      event.preventDefault();
      const values = Object.fromEntries(new FormData(form));
      submit(values, group);
    });
    return form;
  }

  function assignmentItem(entry, respond = false) {
    const item = node('li');
    const title = `${entry.team_name} · ${entry.position_name}`;
    const heading = node('h3', title);
    heading.append(node('span', entry.state === 'confirmed' ? 'Confirmed' : 'Pending', {
      class: `serving-state serving-state-${entry.state}`
    }));
    const detail = node('p', `${entry.service_name} · `, { class: 'serving-details' });
    detail.append(assignmentTime(entry));
    item.append(heading, detail);
    if (respond) {
      item.id = `request-${entry.id}`;
      const actions = node('div', null, { class: 'serving-actions' });
      for (const [label, state] of [['Accept', 'confirmed'], ['Decline', 'declined']]) {
        actions.append(actionButton(label, () => change(actions.querySelectorAll('button'), 'respond', {
          assignment_id: entry.id, state
        }, state === 'confirmed' ? 'Assignment confirmed.' : 'Assignment declined.'), `${label} ${title} request`));
      }
      item.append(actions);
    }
    return item;
  }

  function blockoutPanel(data) {
    const section = panel('Blockout dates');
    list(section, data.blockouts, 'You have no blockout dates.', blockout => {
      const item = node('li');
      const range = date(blockout.start_date) + (blockout.end_date === blockout.start_date ? '' : ` to ${date(blockout.end_date)}`);
      item.append(node('p', range), actionButton('Remove', button => change([button], 'remove_blockout', {
        id: blockout.id
      }, 'Blockout removed.'), `Remove blockout for ${range}`));
      return item;
    });
    section.append(dataForm('Add blockout', 'Save blockout', [
      field('Start date', node('input', null, { name: 'start_date', type: 'date', required: '' })),
      field('End date (optional)', node('input', null, { name: 'end_date', type: 'date' }))
    ], (values, form) => {
      const end = values.end_date || values.start_date;
      if (end < values.start_date) {
        status.textContent = 'The end date must be on or after the start date.';
        return;
      }
      void change([form], 'add_blockout', { start_date: values.start_date, end_date: end }, 'Blockout saved.');
    }));
    return section;
  }

  function availabilityPanel(data) {
    const section = panel('Recurring availability');
    list(section, data.availability, 'You have no recurring availability rules.', rule => {
      const item = node('li');
      const when = rule.week_of_month ? `${weeks[rule.week_of_month - 1]} ${days[rule.day_of_week]} of each month` : `Every ${days[rule.day_of_week]}`;
      const hours = rule.start_time && rule.end_time ? `, ${localTime(rule.start_time)} to ${localTime(rule.end_time)}` : '';
      item.append(node('p', `${rule.available ? 'Available' : 'Unavailable'} · ${when}${hours}`),
        actionButton('Remove', button => change([button], 'remove_availability', { id: rule.id }, 'Availability rule removed.'), `Remove ${when} availability rule`));
      return item;
    });
    section.append(dataForm('Add availability rule', 'Save rule', [
      field('Availability', select('available', [['true', 'Available'], ['false', 'Unavailable']])),
      field('Day', select('day_of_week', days.map((day, number) => [number, day]))),
      field('Occurrence', select('week_of_month', [['', 'Every week'], ...weeks.map((week, number) => [number + 1, week])])),
      field('From (optional)', node('input', null, { type: 'time', name: 'start_time' })),
      field('Until (optional)', node('input', null, { type: 'time', name: 'end_time' }))
    ], (values, form) => {
      if ((values.start_time || values.end_time) && (!values.start_time || !values.end_time || values.start_time >= values.end_time)) {
        status.textContent = 'Enter a start time and a later end time, or leave both empty for the full day.';
        return;
      }
      void change([form], 'add_availability', {
        day_of_week: Number(values.day_of_week), week_of_month: values.week_of_month ? Number(values.week_of_month) : null,
        start_time: values.start_time || null, end_time: values.end_time || null, available: values.available === 'true'
      }, 'Availability rule saved.');
    }));
    return section;
  }

  function swapPanel(data, offers) {
    const section = panel('Shift swaps');
    if (!offers) {
      section.append(node('p', 'Swaps are unavailable. Refresh to try again.'));
      return section;
    }
    section.append(node('p', 'You remain scheduled until someone takes your shift. Swaps close two hours before either service.'));
    const save = (control, payload, message) => mutate([control], organization =>
      auth.client.rpc('serve_swap', { p_org: organization, p_payload: payload }), message);
    const eligible = data.assignments.filter(a => a.state === 'confirmed' &&
      Date.parse(a.starts_at) > Date.now() + 7200000 && !offers.some(o => o.own_assignment === a.id));
    if (eligible.length) {
      const shifts = select('assignment_id', eligible.map(a => [a.id,
        `${a.team_name} · ${a.position_name} · ${a.service_name} · ${assignmentTime(a).textContent}`]));
      const wanted = node('input', null, { type: 'date', name: 'wanted_date' });
      section.append(dataForm('Request coverage or trade for the same service and time on another date', 'Post swap request',
        [field('Your shift', shifts), field('Trade date (leave blank for coverage)', wanted)],
        (values, group) => save(group, { action: 'offer', ...values }, 'Swap request posted.')));
    }
    list(section, offers, 'No open swaps for you.', offer => {
      const item = node('li');
      item.append(node('h3', `${offer.team_name} · ${offer.position_name} · ${offer.service_name}`), assignmentTime(offer));
      const own = Boolean(offer.own_assignment);
      item.append(node('p', offer.wanted_date ? 'Trade for ' + date(offer.wanted_date) : 'Coverage requested'));
      const label = own ? 'Cancel swap' : offer.wanted_date ? 'Confirm trade' : 'Cover this shift';
      item.append(actionButton(label, button => save(button, { action: own ? 'cancel' : 'accept', id: offer.id },
        own ? 'Swap cancelled.' : 'Swap confirmed.')));
      return item;
    });
    return section;
  }

  function render(data, offers) {
    const pending = panel('Pending requests');
    const upcoming = panel('Upcoming assignments');
    const teams = panel('My teams');
    const notices = panel('Notices');
    list(pending, data.assignments.filter(entry => entry.state === 'pending'), 'You have no pending requests.', entry => assignmentItem(entry, true));
    list(upcoming, data.assignments, 'You have no upcoming assignments.', entry => assignmentItem(entry));
    list(teams, data.teams, 'You do not belong to a team yet.', team => {
      const item = node('li');
      const title = node('h3');
      title.append(node('a', team.name, { href: `/serve-teams.html?${new URLSearchParams({ org: selectedId, team: team.id })}` }));
      item.append(title, node('p', team.positions.map(position => position.name).join(', ')));
      if (team.requirement_note && !team.requirement_met) {
        item.append(node('p', `Requirement to complete: ${team.requirement_note}`, { class: 'family-warning' }));
      }
      return item;
    });
    list(notices, data.notices, 'You have no serving notices.', notice => {
      const item = node('li');
      item.append(node('h3', notice.title), node('p', notice.message));
      if (!notice.read_at) item.append(actionButton('Mark as read', button => readNotice(button, notice.id), `Mark ${notice.title} as read`));
      return item;
    });
    output.replaceChildren(pending, upcoming, swapPanel(data, offers), teams, notices, blockoutPanel(data), availabilityPanel(data));
    if (focusRequest && /^#request-[\da-f-]{36}$/i.test(location.hash)) {
      byId(location.hash.slice(1))?.scrollIntoView?.({ block: 'center' });
      focusRequest = false;
    }
  }

  function clear(message = '') {
    revision++;
    output.replaceChildren();
    status.textContent = message;
    orgField.hidden = true;
    family.hidden = true;
    orgName.textContent = 'Serve Teams';
  }

  function signedOut() {
    sessionId = null;
    organizations = [];
    clear('Sign in to view your teams and serving schedule.');
    signIn.hidden = false;
    signOut.hidden = true;
  }

  async function currentViewer(request, actor) {
    return request === revision && (await auth.getSession())?.user?.id === actor && request === revision;
  }

  async function refresh(message = '') {
    if (pageHidden || signingOut) return;
    clear('Checking your account…');
    signIn.hidden = true;
    const request = revision;
    try {
      if (!auth) throw new Error('Account service unavailable');
      const session = await auth.getSession();
      if (request !== revision) return;
      if (!session?.user || session.user.is_anonymous) {
        signedOut();
        return;
      }
      sessionId = session.user.id;
      signOut.hidden = false;
      const context = await auth.client.rpc('serve_member_context');
      if (!(await currentViewer(request, sessionId))) return;
      if (context.error || !Array.isArray(context.data)) throw new Error('Serving access unavailable');
      organizations = context.data;
      if (!selectedId) {
        const orgId = params.get('org');
        const slug = params.get('organization');
        selectedId = organizations.find(org => orgId ? org.id === orgId : org.slug === slug)?.id || '';
        if (!orgId && !slug) selectedId = organizations[0]?.id || '';
      }
      const organization = organizations.find(org => org.id === selectedId);
      orgSelect.replaceChildren(...organizations.map(org => node('option', org.name, { value: org.id })));
      orgSelect.value = organization?.id || '';
      orgField.hidden = !organizations.length || (organizations.length === 1 && Boolean(organization));
      if (!organization) {
        status.textContent = noAccess;
        return;
      }
      const response = await auth.client.rpc('serve_member', { p_org: organization.id });
      if (!(await currentViewer(request, sessionId))) return;
      if (response.error?.code === '42501' || [401, 403].includes(response.status)) {
        status.textContent = noAccess;
        return;
      }
      if (response.error || !response.data) throw new Error('Serving schedule unavailable');
      orgName.textContent = `${organization.name} · ${organization.label}`;
      family.href = `/family-hub.html?${new URLSearchParams({ organization: organization.slug })}`;
      family.hidden = false;
      const swaps = await auth.client.rpc('serve_swap', { p_org: organization.id, p_payload: { action: 'list' } });
      if (!(await currentViewer(request, sessionId))) return;
      render(response.data, swaps.data);
      status.textContent = message;
    } catch {
      if (request === revision) {
        output.replaceChildren();
        status.textContent = 'My Serving is unavailable. Refresh to try again.';
      }
    }
  }

  async function mutate(controls, invoke, message) {
    const request = revision;
    const actor = sessionId;
    const organization = selectedId;
    if (!actor || !organization || saving) return;
    saving = true;
    for (const control of controls) control.disabled = true;
    status.textContent = 'Saving…';
    try {
      if (!(await currentViewer(request, actor))) return;
      const response = await invoke(organization);
      if (!(await currentViewer(request, actor))) return;
      if (response.error) throw response.error;
      await refresh(message);
    } catch (error) {
      if (request === revision) status.textContent = error.code === '22023' ? 'Check the date and service time.'
        : error.code === '23514' ? 'Check qualifications and schedule conflicts before trying again.'
        : 'The change could not be saved. Refresh and try again.';
    } finally {
      saving = false;
      for (const control of controls) control.disabled = false;
    }
  }

  function change(controls, action, payload, message) {
    return mutate(controls, organization => auth.client.rpc('serve_teams', {
      p_org: organization, p_action: action, p_payload: payload
    }), message);
  }

  function readNotice(button, id) {
    return mutate([button], organization => auth.client.rpc('serve_notice_read', {
      p_org: organization, p_notice: id
    }), 'Notice marked as read.');
  }

  orgSelect.addEventListener('change', () => {
    selectedId = orgSelect.value;
    void refresh();
  });
  signOut.addEventListener('click', async () => {
    signingOut = true;
    clear('Signing out…');
    signOut.disabled = true;
    try {
      const { error } = await auth.client.auth.signOut({ scope: 'local' });
      if (error) throw error;
      signedOut();
    } catch {
      status.textContent = 'Sign-out could not be confirmed. Try signing out again.';
    } finally {
      signOut.disabled = false;
      signingOut = false;
    }
  });
  auth?.client.auth.onAuthStateChange((event, session) => {
    if (signingOut || (event !== 'SIGNED_OUT' && (session?.user?.id ?? null) === sessionId)) return;
    sessionId = null;
    selectedId = '';
    organizations = [];
    clear();
    setTimeout(refresh, 0);
  });
  document.addEventListener('visibilitychange', () => {
    pageHidden = document.visibilityState === 'hidden';
    if (pageHidden) clear();
    else void refresh();
  });
  window.addEventListener('pagehide', () => {
    pageHidden = true;
    clear();
  });
  window.addEventListener('pageshow', event => {
    if (event.persisted) {
      pageHidden = document.visibilityState === 'hidden';
      void refresh();
    }
  });
  void refresh();
})();
