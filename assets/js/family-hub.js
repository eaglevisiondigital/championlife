(() => {
  'use strict';

  const auth = window.ChampionLifeAuth;
  const profile = window.ClassroomCheckinProfile;
  const output = document.getElementById('family-households');
  const destinations = document.getElementById('family-destinations');
  const householdView = document.getElementById('household');
  const monthView = document.getElementById('family-month');
  const monthName = document.getElementById('family-month-name');
  const monthEvents = document.getElementById('family-month-events');
  const status = document.getElementById('family-status');
  const signIn = document.getElementById('family-sign-in');
  const signOut = document.getElementById('family-sign-out');
  const refreshButton = document.getElementById('family-refresh');
  const intake = document.getElementById('family-intake');
  const kidsCheckIn = document.getElementById('family-classroom-checkin');
  const myServing = document.getElementById('family-my-serving');
  const legacyHome = document.getElementById('family-legacy-home');
  const organizationName = document.getElementById('family-organization-name');
  const legacyOrganization = 'champion-life';
  const requestedTenant = new URLSearchParams(location.search).get('organization');
  const tenantPreview = window.CHAMPION_LIFE_SUPABASE?.tenantPreview === true;
  const useTenantContext = tenantPreview || Boolean(requestedTenant);
  if (useTenantContext) {
    document.title = 'Family Hub';
    legacyHome.hidden = true;
    organizationName.hidden = false;
    intake.hidden = true;
  }
  const dateOnly = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeZone: 'UTC' });
  const timeFields = {
    year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: 'numeric', timeZoneName: 'short'
  };
  const dateTime = new Intl.DateTimeFormat(undefined, timeFields);
  const inZone = zone => zone ? new Intl.DateTimeFormat(undefined, { ...timeFields, timeZone: zone }) : dateTime;
  let generation = 0;
  let viewer = null;
  let signingOut = false;
  let pageHidden = document.visibilityState === 'hidden';
  let schedule = [];
  let monthOffset = 0;

  function element(tag, text, className) {
    const node = document.createElement(tag);
    if (text != null) node.textContent = String(text);
    if (className) node.className = className;
    return node;
  }

  function clear(message = '') {
    generation++;
    output.replaceChildren();
    schedule = [];
    destinations.hidden = true;
    monthView.hidden = true;
    householdView.hidden = false;
    monthEvents.replaceChildren();
    status.textContent = message;
    intake.hidden = true;
    kidsCheckIn.hidden = true;
    myServing.hidden = true;
    organizationName.textContent = 'Family Hub';
  }

  function addDetails(parent, fields) {
    const list = element('dl', null, 'family-details');
    for (const [label, value] of fields) {
      if (value == null || value === '') continue;
      list.append(element('dt', label), element('dd', value));
    }
    if (list.childElementCount) parent.append(list);
  }

  function formatDate(value) {
    return value ? dateOnly.format(new Date(value + 'T00:00:00Z')) : null;
  }

  function formatTotal(total) {
    const scale = total.minor_unit_scale ?? new Intl.NumberFormat('en-US', {
      style: 'currency', currency: total.currency
    }).resolvedOptions().maximumFractionDigits;
    return window.GivingUtils.money(total.amount_minor, total.currency, scale);
  }

  function profileStatus(error, fallback) {
    return ['22023', '23505', '23514', '40001', '42501'].includes(error?.code) && typeof error.message === 'string'
      ? error.message : fallback;
  }

  function addChild(household) {
    const details = element('details', null, 'classroom-family-profile');
    details.append(element('summary', 'Add a child'));
    const form = element('form', null, 'classroom-family-editor');
    for (const [caption, name] of [['First name','first_name'], ['Last name','last_name'], ['Date of birth','birth_date'], ['Grade','grade']]) {
      const field = element('input');
      field.name = name;
      field.type = name === 'birth_date' ? 'date' : 'text';
      field.required = name !== 'grade';
      field.maxLength = name === 'grade' ? 40 : 100;
      const label = element('label', caption);
      label.append(field);
      form.append(label);
    }
    const save = element('button', 'Save child');
    const feedback = element('p');
    feedback.setAttribute('role', 'status');
    form.append(save, feedback);
    form.addEventListener('submit', async event => {
      event.preventDefault();
      const request = generation;
      save.disabled = true;
      feedback.textContent = 'Saving…';
      try {
        const { data, error } = await auth.client.rpc('classroom_checkin_family', {
          p_action: 'add_child', p_organization: household.organization_id,
          p_payload: { ...Object.fromEntries(new FormData(form)), household_id: household.id }
        });
        if (error) throw error;
        if (request !== generation) return;
        await refresh({ message: 'Child added. Review their allergies and pickup list.' });
        document.getElementById('family-allergy-profile-' + household.id + '-' + data.id)?.querySelector('summary')?.focus();
      } catch (error) {
        feedback.textContent = profileStatus(error, 'Could not add the child. Please check with staff.');
      } finally {
        save.disabled = false;
      }
    });
    details.append(form);
    return details;
  }

  function childAllergyEditor(household, participant) {
    const container = element('div');
    const info = participant.details;
    if (info) {
      const classrooms = info.rooms.map(room => room.name);
      addDetails(container, [
        ['Classroom', classrooms.join(', ') || 'Assigned by age or grade at check-in'],
        ['Allergies', participant.allergies.join(', ') || (participant.allergy_confirmed_at ? 'No allergies' : 'None recorded')],
        ['Authorized pickup', info.pickup?.join(', ') || 'Check with staff']
      ]);
    }
    const details = element('details', null, 'classroom-family-profile');
    details.id = `family-allergy-profile-${household.id}-${participant.id}`;
    details.dataset.allergyProfileId = participant.id;
    details.append(element('summary', 'Edit allergy information'));
    const form = element('form', null, 'classroom-family-editor');
    form.append(profile.allergyFields(participant));

    async function update(fields, message) {
      const request = generation;
      const { error } = await auth.client.rpc('classroom_checkin_family', {
        p_action: 'update_profile', p_organization: household.organization_id,
        p_payload: { household_id: household.id, person_id: participant.id, version: participant.version, ...fields }
      });
      if (request !== generation) return;
      if (error) throw error;
      await refresh({ message });
      document.getElementById(details.id)?.querySelector('summary')?.focus();
    }

    const save = element('button', 'Save allergy information');
    save.type = 'submit';
    const feedback = element('p');
    feedback.setAttribute('role', 'status');
    form.append(save, feedback);
    form.addEventListener('submit', async event => {
      event.preventDefault();
      save.disabled = true;
      feedback.textContent = 'Saving allergy information…';
      try {
        await update(profile.allergyPayload(new FormData(form)), `${participant.first_name}’s allergy information was saved.`);
      } catch (error) {
        feedback.textContent = profileStatus(error, 'Allergy information could not be saved.');
      } finally {
        save.disabled = false;
      }
    });
    details.append(form);
    if (participant.allergy_review_due) {
      container.append(profile.reviewPrompt(participant, {
        confirm: () => update({ confirm_allergies: true }, `${participant.first_name}’s allergy information was confirmed.`),
        edit: () => profile.openEditor(details),
        statusMessage: profileStatus
      }));
    }
    container.append(details);
    return container;
  }

  function memberCard(member, { allergyEditor, hasCombinedSchedule }) {
    const card = element('section', null, 'family-member');
    const name = `${member.first_name} ${member.last_name}`;
    const relationship = { adult: 'Adult', child: 'Child', other: 'Household member' }[member.relationship];
    card.append(element('h4', member.is_viewer ? `${name} (you)` : name));
    if (relationship) card.append(element('p', relationship));
    addDetails(card, [
      ['Email', member.email], ['Phone', member.phone], ['Date of birth', formatDate(member.birth_date)],
      ['Age', member.age ?? (profile?.ageLabel(member.birth_date).replace(/^Age /, '') || null)], ['Grade', member.grade]
    ]);
    if (allergyEditor) card.append(allergyEditor);

    if (hasCombinedSchedule && !member.serving.length) return card;
    card.append(element('h4', 'Serving schedule'));
    if (!member.serving.length) {
      card.append(element('p', 'No serving entries.'));
      return card;
    }
    const entries = element('ul', null, 'family-serving');
    for (const entry of member.serving) {
      const item = element('li', `${entry.area_name} · ${entry.role}`);
      const starts = element('time', dateTime.format(new Date(entry.starts_at)));
      starts.dateTime = entry.starts_at;
      item.append(starts);
      if (entry.area === 'kids' || entry.area === 'youth') {
        const check = entry.background_check_passed === true
          ? 'Background check passed'
          : entry.warning || 'Background check required';
        item.append(element('span', check, entry.background_check_passed === true ? '' : 'family-warning'));
      }
      entries.append(item);
    }
    card.append(entries);
    return card;
  }

  function householdServing(panel, household) {
    if (!Array.isArray(household.upcoming_serving)) return;
    const title = household.is_family_manager ? 'Upcoming household serving' : 'Your upcoming serving';
    panel.append(element('h3', title));
    if (!household.upcoming_serving.length) {
      panel.append(element('p', 'No upcoming serving assignments.'));
      return;
    }
    const entries = element('ul', null, 'family-serving');
    for (const entry of household.upcoming_serving) {
      const state = entry.state === 'confirmed' ? 'Confirmed' : 'Pending';
      const text = [entry.person_name, entry.team_name, entry.position_name, entry.service_name, state].filter(Boolean).join(' · ');
      const item = element('li', text);
      const formatter = inZone(entry.time_zone);
      const starts = element('time', formatter.format(new Date(entry.starts_at)));
      starts.dateTime = entry.starts_at;
      item.append(starts);
      entries.append(item);
    }
    panel.append(entries);
  }

  // The combined schedule includes upcoming entries from the individual lists.
  // Older installations return only the individual lists, including past dates.
  function calendarEntries(households) {
    const entries = [];
    const seen = new Set();
    const dates = new Map();
    const shiftKey = (person, team, role, starts) => JSON.stringify([person, team, role, Date.parse(starts)]);
    function add(entry, person, team, role, event = false) {
      if (!entry.starts_at) return;
      const starts = new Date(entry.starts_at);
      if (!Number.isFinite(starts.getTime())) return;
      let zone = entry.time_zone || undefined;
      if (!dates.has(zone)) {
        try {
          dates.set(zone, new Intl.DateTimeFormat('en-US', { timeZone: zone }));
        } catch {
          // Older campaign data can have an unrecognized zone. Keep the instant.
          zone = undefined;
          dates.set(zone, new Intl.DateTimeFormat('en-US'));
        }
      }
      // Compare calendar dates in the event's zone. The end instant is exclusive,
      // so a midnight finish does not mark the following day.
      function dayKey(instant) {
        const parts = dates.get(zone).formatToParts(instant);
        const { year, month, day } = Object.fromEntries(parts.map(part => [part.type, Number(part.value)]));
        return Date.UTC(year, month - 1, day);
      }
      const state = { confirmed: 'Confirmed', pending: 'Pending' }[entry.state];
      const ends = Date.parse(entry.ends_at) > starts.getTime() ? new Date(entry.ends_at) : null;
      const firstDay = dayKey(starts);
      const lastDay = ends ? dayKey(ends.getTime() - 1) : firstDay;
      entries.push({ firstDay, lastDay, starts, ends, zone, person, team, role, event, service: entry.service_name, state });
    }
    for (const household of households) {
      const combined = new Set();
      for (const entry of Array.isArray(household.upcoming_serving) ? household.upcoming_serving : []) {
        const { person_name, team_name, position_name } = entry;
        if (!entry.service_name) combined.add(shiftKey(person_name, team_name, position_name, entry.starts_at));
        add(entry, person_name, team_name, position_name);
      }
      for (const member of household.members) {
        const person = [member.first_name, member.last_name].filter(Boolean).join(' ');
        for (const event of Array.isArray(member.events) ? member.events : []) {
          if (!event?.key || !event.name || !member.id) continue;
          const key = JSON.stringify([household.organization_id, member.id, event.key]);
          if (seen.has(key)) continue;
          seen.add(key);
          add(event, person, event.name, null, true);
        }
        for (const entry of member.serving) {
          if (entry.id && seen.has(entry.id)) continue;
          if (entry.id) seen.add(entry.id);
          if (combined.has(shiftKey(person, entry.area_name, entry.role, entry.starts_at))) continue;
          add(entry, person, entry.area_name, entry.role);
        }
      }
    }
    return entries.sort((a, b) => a.starts - b.starts);
  }

  function showMonth() {
    if (destinations.hidden || monthView.hidden) return;
    const now = new Date();
    const first = new Date(now.getFullYear(), now.getMonth() + monthOffset, 1);
    const last = new Date(first.getFullYear(), first.getMonth() + 1, 0);
    const label = first.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
    monthName.textContent = label;
    const dreamTeam = location.hash === '#dream-team';
    const dayKey = day => Date.UTC(first.getFullYear(), first.getMonth(), day);
    const items = schedule.filter(item => (!dreamTeam || !item.event) &&
      item.firstDay <= dayKey(last.getDate()) && item.lastDay >= dayKey(1));
    const grid = element('table');
    grid.setAttribute('aria-labelledby', monthName.id);
    const header = grid.createTHead().insertRow();
    for (const weekday of ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']) {
      const cell = element('th', weekday);
      cell.scope = 'col';
      header.append(cell);
    }
    const body = grid.createTBody();
    for (let day = 1 - first.getDay(); day <= last.getDate();) {
      const week = body.insertRow();
      for (let i = 0; i < 7; i++, day++) {
        const cell = week.insertCell();
        if (day < 1 || day > last.getDate()) continue;
        cell.textContent = day;
        if (!monthOffset && day === now.getDate()) cell.setAttribute('aria-current', 'date');
        const key = dayKey(day);
        if (items.some(item => item.firstDay <= key && key <= item.lastDay)) {
          cell.className = 'family-scheduled';
          cell.setAttribute('aria-label', day + ', scheduled');
        }
      }
    }
    const agenda = element('ol', null, 'family-agenda');
    for (const item of items) {
      const row = element('li');
      const formatter = inZone(item.zone);
      const time = element('time', item.ends ? formatter.formatRange(item.starts, item.ends) : formatter.format(item.starts));
      time.dateTime = item.starts.toISOString();
      const names = dreamTeam ? [item.team, item.person] : [item.person, item.team];
      row.append(time, element('strong', names.filter(Boolean).join(' · ')));
      const details = [item.role, item.service, item.state].filter(Boolean);
      if (details.length) row.append(element('span', details.join(' · ')));
      agenda.append(row);
    }
    const empty = dreamTeam ? 'No serving assignments for ' : 'No family events or serving assignments for ';
    monthEvents.replaceChildren(grid, items.length ? agenda : element('p', empty + label + '.'));
  }

  function showDestination() {
    if (destinations.hidden) return;
    const current = [...destinations.children].find(link => link.hash === location.hash) || destinations.firstElementChild;
    for (const link of destinations.children) {
      if (link === current) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    }
    householdView.hidden = current.hash !== '#household';
    monthView.hidden = !householdView.hidden;
    monthEvents.replaceChildren();
    if (!monthView.hidden) {
      const heading = monthView.querySelector('h2');
      heading.id = current.hash.slice(1);
      heading.textContent = current.hash === '#dream-team' ? 'Dream Team calendar' : 'Family calendar';
      showMonth();
    }
  }

  window.addEventListener('hashchange', showDestination);
  document.getElementById('family-previous').addEventListener('click', () => { monthOffset--; showMonth(); });
  document.getElementById('family-next').addEventListener('click', () => { monthOffset++; showMonth(); });
  document.getElementById('family-today').addEventListener('click', () => { monthOffset = 0; showMonth(); });

  function render(households, allergyHouseholds, message) {
    const fragment = document.createDocumentFragment();
    for (const household of households) {
      const panel = element('section', null, 'family-household');
      panel.append(element('h2', household.name));
      householdServing(panel, household);
      if (household.is_family_manager) {
        addDetails(panel, [
          ['Home address', household.home_address],
          ['Marital status', { married: 'Married', not_married: 'Not married' }[household.marital_status]],
          ['Anniversary', formatDate(household.anniversary)]
        ]);
        panel.append(element('h3', 'Household giving'));
        if (household.giving_totals.length) {
          const totals = element('ul', null, 'family-totals');
          for (const total of household.giving_totals) totals.append(element('li', formatTotal(total)));
          panel.append(totals);
        } else {
          panel.append(element('p', 'No giving is recorded for this household.'));
        }
      }
      panel.append(element('h3', household.is_family_manager ? 'Household members' : 'Your information'));
      const members = element('div', null, 'family-members');
      const allergyHousehold = allergyHouseholds.find(item => item.id === household.id && item.organization_id === household.organization_id);
      for (const member of household.members) {
        const participant = allergyHousehold?.participants.find(item => item.id === member.id && item.can_edit);
        const card = memberCard(member, {
          allergyEditor: participant ? childAllergyEditor(allergyHousehold, participant) : null,
          hasCombinedSchedule: Array.isArray(household.upcoming_serving)
        });
        if (profile && member.id && (member.is_viewer || participant)) {
          card.append(profile.careEditor(member.first_name + ' ' + member.last_name, async (action, fields) => {
            const { data, error } = await auth.client.rpc('classroom_walkthrough', {
              p_action: action, p: { organization_id: household.organization_id, household_id: household.id, person_id: member.id, ...fields }
            });
            if (error) throw error;
            return data;
          }, member.relationship === 'child'));
        }
        members.append(card);
      }
      panel.append(members);
      if (profile && household.id && household.is_family_manager) panel.append(addChild(household));
      fragment.append(panel);
    }
    // A direct calendar bookmark must meet the same rule as the account drawer.
    // An older response can only prove the manager's own link to a child.
    const eligible = households.filter(home => home.members.some(member => member.is_viewer === true) &&
      (home.family_hub_eligible === true || (home.family_hub_eligible === undefined &&
        home.is_family_manager === true && home.members.some(member => member.is_viewer === false && member.relationship === 'child'))));
    schedule = calendarEntries(eligible);
    output.replaceChildren(fragment);
    destinations.hidden = !eligible.length;
    showDestination();
    status.textContent = message || (households.length ? '' : 'Your account is linked. There is no active household record yet.');
    intake.hidden = useTenantContext || households.length > 0;
    kidsCheckIn.hidden = !eligible.some(household => household.is_family_manager === true &&
      household.members.some(member => member.is_viewer === false && member.relationship === 'child'));
    const tenantId = households[0]?.organization_id;
    kidsCheckIn.href = '/classroom-check-in.html' + (tenantId ? '?' + new URLSearchParams({ organization: tenantId }) : '');
  }

  function signedOut() {
    viewer = null;
    monthOffset = 0;
    clear('Sign in with your own email to view your household and serving information.');
    signIn.hidden = false;
    const organization = requestedTenant || (tenantPreview && window.CHAMPION_LIFE_SUPABASE?.tenantAccountSlug);
    let next = '/family-hub.html';
    if (organization && organization !== legacyOrganization && organization.length <= 100 && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(organization)) {
      next += '?' + new URLSearchParams({ organization });
    }
    if ([...destinations.children].some(link => link.hash === location.hash)) next += location.hash;
    signIn.href = '/discipleship-login.html?' + new URLSearchParams({ next });
    signOut.hidden = true;
    refreshButton.hidden = true;
  }

  async function refresh({ message } = {}) {
    if (pageHidden || signingOut) return;
    clear('Checking your account…');
    const request = generation;
    signIn.hidden = true;
    refreshButton.disabled = true;
    try {
      if (!auth) throw new Error('Account service unavailable');
      const session = await auth.getSession();
      if (request !== generation) return;
      if (!session?.user) {
        signedOut();
        return;
      }
      viewer = session.user.id;
      signOut.hidden = false;
      refreshButton.hidden = false;
      let organization = null;
      if (useTenantContext) {
        const context = await auth.client.rpc('serve_member_context');
        if (request !== generation) return;
        const choices = !context.error && Array.isArray(context.data) ? context.data : [];
        // Classroom links use a UUID, while My Serving returns with a tenant slug.
        const target = requestedTenant || window.CHAMPION_LIFE_SUPABASE?.tenantAccountSlug;
        organization = target ? choices.find(choice => choice.slug === target || choice.id === target) : choices[0];
        if (!organization) {
          status.textContent = 'Family Hub access requires your own verified account linked to a member record.';
          return;
        }
      }
      const slug = organization?.slug || window.CHAMPION_LIFE_SUPABASE?.tenantAccountSlug || legacyOrganization;
      const response = await auth.client.rpc('family_hub', { p_organization: slug });
      if (request !== generation) return;
      const sameSession = (await auth.getSession())?.user?.id === session.user.id;
      if (request !== generation) return;
      if (!sameSession) {
        signedOut();
        return;
      }
      if (response.error?.code === '42501' || [401, 403].includes(response.status)) {
        status.textContent = 'Family Hub access requires your own verified account linked to a member record.';
        intake.hidden = useTenantContext;
        return;
      }
      if (response.error || !Array.isArray(response.data)) throw new Error('Family Hub unavailable');
      const householdIds = response.data.filter(household => household.id && household.is_family_manager &&
        household.members.some(member => member.relationship === 'child')).map(household => household.id);
      let allergyHouseholds = [];
      if (profile && householdIds.length) {
        try {
          const allergyResponse = await auth.client.rpc('classroom_checkin_family', {
            p_action: 'profiles', p_payload: { household_ids: householdIds }, p_organization: response.data[0].organization_id
          });
          if (request !== generation || (await auth.getSession())?.user?.id !== session.user.id) return;
          if (request !== generation) return;
          if (allergyResponse.error || !Array.isArray(allergyResponse.data?.households)) throw new Error('Allergy profiles unavailable');
          allergyHouseholds = allergyResponse.data.households;
          const details = await auth.client.rpc('classroom_checkin_family', {
            p_action: 'member_details', p_payload: {}, p_organization: response.data[0].organization_id
          });
          if (request !== generation || (await auth.getSession())?.user?.id !== session.user.id) return;
          if (Array.isArray(details.data)) {
            for (const home of allergyHouseholds) for (const child of home.participants) {
              child.details = details.data.find(row => row.household_id === home.id && row.person_id === child.id);
            }
          }
        } catch {
          message = 'Allergy profiles are temporarily unavailable. Refresh to try again.';
        }
      }
      if (request !== generation) return;
      render(response.data, allergyHouseholds, message);
      if (organization) organizationName.textContent = organization.name;
      // Older Family Hub installations have serving entries but no My Serving page access.
      let servingOrg = organization?.id;
      if (!servingOrg && response.data[0]?.organization_id) {
        try {
          const context = await auth.client.rpc('serve_member_context');
          if (context.error || !Array.isArray(context.data)) return;
          servingOrg = context.data.find(row => row?.id === response.data[0].organization_id)?.id;
          if (request !== generation || (await auth.getSession())?.user?.id !== session.user.id) return;
        } catch {
          return;
        }
      }
      if (servingOrg && request === generation) {
        myServing.href = '/my-serving.html?' + new URLSearchParams({ org: servingOrg });
        myServing.hidden = false;
      }
    } catch {
      if (request === generation) {
        output.replaceChildren();
        status.textContent = 'Family Hub is unavailable right now. Refresh to try again.';
        refreshButton.hidden = false;
      }
    } finally {
      if (request === generation) refreshButton.disabled = false;
    }
  }

  signOut.addEventListener('click', async () => {
    signingOut = true;
    clear('Signing out…');
    refreshButton.hidden = true;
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
  refreshButton.addEventListener('click', refresh);
  auth?.client.auth.onAuthStateChange((event, session) => {
    if (signingOut || (event !== 'SIGNED_OUT' && (session?.user?.id ?? null) === viewer)) return;
    clear();
    monthOffset = 0;
    viewer = null;
    setTimeout(refresh, 0);
  });
  document.addEventListener('visibilitychange', () => {
    pageHidden = document.visibilityState === 'hidden';
    if (pageHidden) clear();
    else refresh();
  });
  window.addEventListener('pagehide', () => {
    pageHidden = true;
    clear();
  });
  window.addEventListener('pageshow', event => {
    if (event.persisted) {
      pageHidden = document.visibilityState === 'hidden';
      refresh();
    }
  });
  refresh();
})();
