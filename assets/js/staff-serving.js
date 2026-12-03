(() => {
  'use strict';

  const root = document.getElementById('staff-serving');
  const auth = window.ChampionLifeAuth;
  if (!root || !window.OutreachUI) return;

  const { el } = window.OutreachUI;
  const params = new URLSearchParams(location.search);
  const org = params.get('org');
  const person = params.get('person');
  const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
  const validPerson = uuid.test(org || '') && uuid.test(person || '');
  const personPath = validPerson ? 'staff-people.html?' + new URLSearchParams({ org, person }) : 'staff-people.html';
  const loginPath = 'discipleship-login.html?next=' + encodeURIComponent(location.pathname + location.search);
  const dateFormat = new Intl.DateTimeFormat(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short'
  });
  const areas = [
    ['kids', 'Champion Kids'],
    ['youth', 'Champion Youth']
  ];

  let generation = 0;
  let userId;

  function showState(message, signIn = false) {
    root.replaceChildren(el('p', message, { role: 'status' }),
      el('a', signIn ? 'Sign in' : 'Return to Person record', {
        class: 'campaign-button',
        href: signIn ? loginPath : personPath
      }));
  }

  function field(label, input, attrs = {}) {
    const wrapper = el('label', label, attrs);
    wrapper.append(input);
    return wrapper;
  }

  function selectArea(id, options) {
    const select = el('select', null, { id, required: '' });
    select.append(el('option', 'Choose an area', { value: '' }));
    for (const [value, name] of options) select.append(el('option', name, { value }));
    return select;
  }

  async function rpc(action, payload, version) {
    const { data, error } = await auth.client.rpc('staff_person_serving', {
      p_org: org, p_person: person, p_action: action, p_payload: payload
    });
    if (version !== generation) return null;
    if (error) throw error;
    return data;
  }

  function bindForm(form, submit, status, save, success, onError) {
    form.addEventListener('submit', async event => {
      event.preventDefault();
      if (submit.disabled) return;
      const version = generation;
      submit.disabled = true;
      status.textContent = 'Saving…';
      try {
        const result = await save(version);
        if (result) render(result, success);
      } catch (error) {
        if (version !== generation) return;
        if (error.code === '42501') {
          showState('Your access to this serving schedule has changed.');
          return;
        }
        onError?.(error);
        status.textContent = ['22023', '23514'].includes(error.code)
          ? error.message
          : 'The update could not be saved. Try again.';
      } finally {
        submit.disabled = false;
      }
    });
  }

  function assignmentForm(data, status) {
    const panel = el('section', null, { class: 'campaign-panel' });
    const form = el('form', null, { class: 'campaign-form' });
    const area = selectArea('serving-area', [...areas, ['other', 'Other area']]);
    const areaName = el('input', null, { type: 'text', maxlength: '100' });
    const areaNameField = field('Area name', areaName, { hidden: '' });
    const role = el('input', null, { type: 'text', required: '', maxlength: '100' });
    const startsAt = el('input', null, { type: 'datetime-local', required: '' });
    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    const warning = el('p', 'Background check passed is not recorded for this area.', {
      class: 'full campaign-status', role: 'status', hidden: ''
    });
    const acknowledge = el('input', null, { type: 'checkbox' });
    const acknowledgeWrap = el('div', null, { class: 'full campaign-checks', hidden: '' });
    acknowledgeWrap.append(field('I acknowledge the background-check warning', acknowledge));
    const submit = el('button', 'Add assignment', { type: 'submit', class: 'campaign-gold' });

    function setWarning(show) {
      warning.hidden = !show;
      acknowledgeWrap.hidden = !show;
      acknowledge.required = show;
      acknowledge.checked = false;
    }

    area.addEventListener('change', () => {
      const custom = area.value === 'other';
      areaNameField.hidden = !custom;
      areaName.required = custom;
      setWarning(!custom && Boolean(area.value) && data.assignment_clearance?.[area.value] !== true);
    });

    form.append(field('Area', area), areaNameField, field('Role', role),
      field('Date and time (' + zone + ')', startsAt), warning, acknowledgeWrap, submit);
    panel.append(el('h2', 'Add a serving assignment'), form);
    bindForm(form, submit, status, async version => rpc('assign', {
      area: area.value,
      area_name: area.value === 'other' ? areaName.value : null,
      role: role.value,
      starts_at: new Date(startsAt.value).toISOString(),
      acknowledge_warning: acknowledge.checked
    }, version), 'Serving assignment saved.', error => {
      if (error.code === '23514' && (area.value === 'kids' || area.value === 'youth')) setWarning(true);
    });
    return panel;
  }

  function checkForm(checks, status) {
    const panel = el('section', null, { class: 'campaign-panel' });
    panel.append(el('h2', 'Background checks'));
    for (const [area, label] of areas) {
      const check = checks.find(item => item.area === area);
      panel.append(el('p', check
        ? label + ' · ' + (check.passed ? 'Passed' : 'Pass not recorded') + ' · ' +
          dateFormat.format(new Date(check.set_at)) + ' · Recorded by ' + (check.set_by_name || check.set_by)
        : label + ' · Pass not recorded'));
    }

    const form = el('form', null, { class: 'campaign-form' });
    const area = selectArea('serving-check-area', areas);
    const result = el('select', null, { required: '' });
    result.append(el('option', 'Choose a status', { value: '' }),
      el('option', 'Passed', { value: 'passed' }),
      el('option', 'Pass not recorded', { value: 'clear' }));
    const submit = el('button', 'Save background-check status', { type: 'submit', class: 'campaign-gold' });
    form.append(field('Area', area), field('Status', result), submit);
    panel.append(form);
    bindForm(form, submit, status, version => rpc('record_check', {
      area: area.value, passed: result.value === 'passed'
    }, version), 'Background-check status saved.');
    return panel;
  }

  function render(data, message = '') {
    const status = el('p', message, { role: 'status', class: 'staff-status' });
    const schedule = el('section', null, { class: 'campaign-panel' });
    schedule.append(el('h2', data.person.first_name + ' ' + data.person.last_name));
    if (!data.entries.length) schedule.append(el('p', 'No serving assignments.'));
    for (const entry of data.entries) {
      const item = el('article', null, { class: 'campaign-step' });
      item.append(el('h3', entry.area_name + ' · ' + entry.role),
        el('time', dateFormat.format(new Date(entry.starts_at)), { datetime: entry.starts_at }));
      if (entry.warning) item.append(el('p', entry.warning, { class: 'campaign-status' }));
      if (entry.background_check_passed === true) item.append(el('p', 'Background check passed'));
      schedule.append(item);
    }
    root.replaceChildren(el('a', 'Return to Person record', { class: 'campaign-button', href: personPath }), status, schedule);
    if (data.can_assign) root.append(assignmentForm(data, status));
    if (data.can_record_check) root.append(checkForm(data.background_checks, status));
  }

  async function boot() {
    const version = ++generation;
    if (!validPerson) return showState('Choose a Person from People & Follow-Up to open their serving schedule.');
    if (!auth) return showState('The serving schedule is currently unavailable.');
    try {
      const user = await auth.getUser();
      if (version !== generation) return;
      userId = user?.id || null;
      if (!userId) return showState('Sign in with your staff account to open this serving schedule.', true);
      const data = await rpc('read', {}, version);
      if (data) render(data);
    } catch {
      if (version === generation) showState('The serving schedule is unavailable for this Person and account.');
    }
  }

  auth?.client.auth.onAuthStateChange((_event, session) => {
    if (userId === undefined || (session?.user?.id || null) === userId) return;
    generation++;
    root.replaceChildren();
    setTimeout(boot, 0);
  });
  boot();
})();
