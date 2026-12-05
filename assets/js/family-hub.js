(() => {
  'use strict';

  const auth = window.ChampionLifeAuth;
  const output = document.getElementById('family-households');
  const status = document.getElementById('family-status');
  const signIn = document.getElementById('family-sign-in');
  const signOut = document.getElementById('family-sign-out');
  const refreshButton = document.getElementById('family-refresh');
  const intake = document.getElementById('family-intake');
  const invitation = document.getElementById('family-invitation');
  const terms = document.getElementById('family-invitation-terms');
  const agreement = document.getElementById('family-agree');
  const accept = document.getElementById('family-accept');
  const organization = 'champion-life';
  const params = new URLSearchParams(location.search);
  const staffHousehold = params.get('household');
  let inviteKind = ['adult', 'minor'].includes(params.get('invite')) ? params.get('invite') : null;
  const dateOnly = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeZone: 'UTC' });
  const dateTime = new Intl.DateTimeFormat(undefined, {
    year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: 'numeric', timeZoneName: 'short'
  });
  let generation = 0;
  let viewer = null;
  let signingOut = false;
  let pageHidden = document.visibilityState === 'hidden';
  let savedMessage = '';

  function element(tag, text, className) {
    const node = document.createElement(tag);
    if (text != null) node.textContent = String(text);
    if (className) node.className = className;
    return node;
  }

  function clear(message = '') {
    generation++;
    output.replaceChildren();
    status.textContent = message;
    intake.hidden = true;
    invitation.hidden = true;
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

  function memberName(member) {
    return [member.first_name, member.last_name].filter(Boolean).join(' ');
  }

  function actionForm(label, submit) {
    const form = element('form', null, 'family-form');
    const response = element('p', null, 'family-response');
    response.setAttribute('role', 'status');
    const button = element('button', label);
    button.type = 'submit';
    form.append(button, response);
    form.addEventListener('submit', async event => {
      event.preventDefault();
      button.disabled = true;
      response.textContent = '';
      try {
        await submit(new FormData(form));
      } catch {
        response.textContent = 'This change could not be saved. Check your access and try again.';
      } finally {
        button.disabled = false;
      }
    });
    return form;
  }

  function control(form, label, name, options = {}) {
    const field = element('label', null, 'family-field');
    const input = element(options.choices ? 'select' : options.multiline ? 'textarea' : 'input');
    input.name = name;
    if (options.choices) {
      for (const [value, title] of Object.entries(options.choices)) {
        const choice = element('option', title);
        choice.value = value;
        input.append(choice);
      }
    } else if (!options.multiline) {
      input.type = options.type || 'text';
    }
    if (options.maxLength) input.maxLength = options.maxLength;
    input.required = Boolean(options.required);
    input.value = options.value ?? '';
    field.append(element('span', label), input);
    form.insertBefore(field, form.firstElementChild);
    return input;
  }

  async function write(name, arguments_, message) {
    const current = generation;
    const response = await auth.client.rpc(name, {p_organization: organization, ...arguments_});
    if (response.error) throw response.error;
    if (current === generation) {
      savedMessage = message;
      await refresh();
    }
  }

  function editChild(household, member) {
    const details = element('details', null, 'family-edit');
    details.append(element('summary', 'Manage child information'));
    const form = actionForm('Save child information', values => {
      const patch = {
        birth_date: values.get('birth_date') || null,
        grade: values.get('grade') || null,
        gender: values.get('gender') || null,
        school: values.get('school') || null,
        photo_permission: {'': null, yes: true, no: false}[values.get('photo_permission')]
      };
      for (const field of ['medical_notes', 'allergies']) {
        if (values.get(field)?.trim()) patch[field] = values.get(field);
      }
      return write('family_hub_update_child', {
        p_household: household.id, p_child: member.person_id, p_patch: patch
      }, 'Child information saved.');
    });
    control(form, 'New medical notes', 'medical_notes', {multiline: true, maxLength: 2000});
    control(form, 'New allergy notes', 'allergies', {multiline: true, maxLength: 2000});
    control(form, 'Photo permission', 'photo_permission', {
      choices: {'': 'Not answered', yes: 'Yes', no: 'No'},
      value: member.photo_permission == null ? '' : member.photo_permission ? 'yes' : 'no'
    });
    control(form, 'School', 'school', {value: member.school, maxLength: 150});
    control(form, 'Grade', 'grade', {value: member.grade, maxLength: 40});
    control(form, 'Gender', 'gender', {value: member.gender, maxLength: 50});
    control(form, 'Date of birth', 'birth_date', {type: 'date', value: member.birth_date});
    details.append(element('p',
      'Enter replacement allergy or medical notes only when they change. Kids Ministry and pastoral staff can read the saved notes.'),
    form);
    const correction = element('a', 'Submit a name correction');
    correction.href = 'member-intake.html';
    details.append(correction);
    return details;
  }

  function memberCard(household, member) {
    const card = element('section', null, 'family-member');
    const name = memberName(member);
    const relationship = { adult: 'Adult', spouse: 'Spouse', child: 'Child', other: 'Household member' }[member.relationship];
    card.append(element('h4', member.is_viewer ? `${name} (you)` : name));
    if (relationship) card.append(element('p', relationship));
    addDetails(card, [
      ['Email', member.email], ['Phone', member.phone], ['Date of birth', formatDate(member.birth_date)],
      ['Age', member.age], ['Gender', member.gender], ['Grade', member.grade], ['School', member.school],
      ['Photo permission', member.photo_permission == null ? null : member.photo_permission ? 'Yes' : 'No'],
      ['Account invitation', {pending: 'Pending', accepted: 'Accepted'}[member.invitation_state]]
    ]);
    if (member.medical) addDetails(card, [
      ['Allergies', member.medical.allergies], ['Medical notes', member.medical.medical_notes]
    ]);
    if (member.can_manage) card.append(editChild(household, member));
    if (household.medical_view) return card;

    if (!member.serving?.length) {
      if (!household.schedule) card.append(element('h4', 'Serving schedule'), element('p', 'No serving entries.'));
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
    if (household.schedule) {
      const servingDetails = element('details', null, 'family-edit');
      servingDetails.append(element('summary', 'Serving details'), entries);
      card.append(servingDetails);
    } else {
      card.append(element('h4', 'Serving schedule'), entries);
    }
    return card;
  }

  function sharedSchedule(household) {
    const section = element('section', null, 'family-section');
    section.append(element('h3', 'Shared schedule'));
    const events = element('ul', null, 'family-schedule');
    for (const event of household.schedule) {
      const entry = element('li', null, 'family-list-row');
      const group = {church: 'Church event', calendar: 'Family calendar', serving: 'Serving'}[event.kind];
      entry.append(element('strong', event.title));
      const time = element('time', dateTime.format(new Date(event.starts_at)));
      time.dateTime = event.starts_at;
      entry.append(time, element('span', [group, event.member_name, event.location].filter(Boolean).join(' · ')));
      const canRemove = event.id && (
        (household.is_family_manager && event.kind === 'calendar')
        || (household.can_manage_church_events && event.kind === 'church')
      );
      if (canRemove) {
        const remove = element('button', 'Remove');
        remove.type = 'button';
        remove.setAttribute('aria-label', `Remove ${event.title}`);
        remove.addEventListener('click', async () => {
          remove.disabled = true;
          try {
            await write('family_hub_remove_calendar', {
              p_household: event.kind === 'church' ? null : household.id, p_event: event.id
            }, 'Calendar event removed.');
          } catch {
            status.textContent = 'The calendar event could not be removed.';
            remove.disabled = false;
          }
        });
        entry.append(remove);
      }
      events.append(entry);
    }
    section.append(events.childElementCount ? events : element('p', 'No upcoming events or serving assignments.'));
    if (household.is_family_manager || household.can_manage_church_events) {
      const entry = element('details', null, 'family-edit');
      const form = actionForm('Save event', values => write('family_hub_save_calendar', {
        p_household: household.can_manage_church_events ? null : household.id, p_title: values.get('title'),
        p_starts_at: new Date(values.get('date')).toISOString(), p_location: values.get('location') || null
      }, 'Calendar event saved.'));
      control(form, 'Location', 'location', {maxLength: 200});
      control(form, 'Date and time', 'date', {type: 'datetime-local', required: true});
      control(form, 'Event name', 'title', {required: true, maxLength: 150});
      entry.append(element('summary', household.can_manage_church_events ? 'Add a church event' : 'Add a family event'), form);
      section.append(entry);
    }
    return section;
  }

  function messages(household) {
    const section = element('section', null, 'family-section');
    section.append(element('h3', 'Family messages'));
    const members = household.members.filter(member => member.can_message
      || household.messages.some(message => message.child_person_id === member.person_id));
    if (!members.length) section.append(element('p', 'No minor account messages yet.'));
    for (const member of members) {
      const thread = element('section', null, 'family-thread');
      thread.append(element('h4', memberName(member)));
      const items = element('ol', null, 'family-schedule');
      for (const message of household.messages.filter(item => item.child_person_id === member.person_id)) {
        const row = element('li', null, 'family-list-row');
        const direction = message.direction === 'from_child' ? 'From child' : 'To child';
        const time = element('time', dateTime.format(new Date(message.sent_at)));
        time.dateTime = message.sent_at;
        row.append(element('strong', `${message.sender_name} · ${direction}`), time,
          element('p', message.body, 'family-message-body'));
        items.append(row);
      }
      thread.append(items.childElementCount ? items : element('p', 'No messages yet.'));
      if (member.can_message && (household.can_send_messages || member.is_viewer)) {
        const form = actionForm('Send message', values => write('family_hub_send_message', {
          p_household: household.id, p_child: member.person_id, p_body: values.get('body')
        }, 'Message sent.'));
        const input = control(form, 'Message', 'body', {multiline: true, required: true, maxLength: 4000});
        const disclosure = element('p', 'Parents can read all messages sent to or from this account.', 'family-response');
        disclosure.id = `family-message-terms-${member.person_id}`;
        input.setAttribute('aria-describedby', disclosure.id);
        thread.append(disclosure, form);
      }
      section.append(thread);
    }
    return section;
  }

  function render(households) {
    const fragment = document.createDocumentFragment();
    for (const household of households) {
      const panel = element('section', null, 'family-household');
      panel.append(element('h2', household.name));
      if (household.is_family_manager || household.is_staff_view) {
        addDetails(panel, [
          ['Home address', household.home_address],
          ['Marital status', { married: 'Married', not_married: 'Not married' }[household.marital_status]],
          ['Anniversary', formatDate(household.anniversary)]
        ]);
      }
      if (household.giving_totals) {
        panel.append(element('h3', 'Household giving'));
        if (household.giving_totals.length) {
          const totals = element('ul', null, 'family-totals');
          for (const total of household.giving_totals) totals.append(element('li', formatTotal(total)));
          panel.append(totals);
        } else {
          panel.append(element('p', 'No giving is recorded for this household.'));
        }
      }
      const fullView = household.is_family_manager || household.is_staff_view;
      panel.append(element('h3', household.medical_view ? 'Children' : fullView ? 'Household members' : 'Your information'));
      const members = element('div', null, 'family-members');
      for (const member of household.members) members.append(memberCard(household, member));
      panel.append(members);
      if (household.schedule) panel.append(sharedSchedule(household));
      if (household.messages) panel.append(messages(household));
      fragment.append(panel);
    }
    output.replaceChildren(fragment);
    status.textContent = households.length ? savedMessage : 'Your account is linked. There is no active household record yet.';
    savedMessage = '';
    intake.hidden = households.length > 0;
  }

  function renderInvitation(hasSession) {
    if (!inviteKind) return;
    const minor = inviteKind === 'minor';
    terms.textContent = minor
      ? 'Your parents can see every message you send and receive inside the platform through the Family Hub. This is a condition of having your own account while you are under 18.'
      : 'This invitation links your own account to your household. Sign in using the email address that received the invitation.';
    invitation.hidden = false;
    accept.hidden = !hasSession;
    accept.disabled = !agreement.checked;
    signIn.hidden = hasSession || !agreement.checked;
    signIn.href = 'discipleship-login.html?' + new URLSearchParams({next: `/family-hub.html?invite=${inviteKind}`});
  }

  function signedOut() {
    viewer = null;
    clear('Sign in with your own email to view your household and serving information.');
    signIn.hidden = false;
    const next = staffHousehold ? '/family-hub.html?' + new URLSearchParams({household: staffHousehold}) : '/family-hub.html';
    signIn.href = 'discipleship-login.html?' + new URLSearchParams({next});
    signOut.hidden = true;
    refreshButton.hidden = true;
    renderInvitation(false);
  }

  async function refresh() {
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
      if (inviteKind) {
        status.textContent = 'You are signed in. Accept the invitation to link your account.';
        renderInvitation(true);
        return;
      }
      const response = staffHousehold
        ? await auth.client.rpc('staff_family_hub', {p_organization: organization, p_household: staffHousehold})
        : await auth.client.rpc('family_hub', {p_organization: organization});
      if (request !== generation) return;
      const sameSession = (await auth.getSession())?.user?.id === session.user.id;
      if (request !== generation) return;
      if (!sameSession) {
        signedOut();
        return;
      }
      if (response.error?.code === '42501' || [401, 403].includes(response.status)) {
        status.textContent = staffHousehold
          ? 'Your staff account does not have access to this household.'
          : 'Family Hub access requires your own verified account linked to a member record.';
        intake.hidden = Boolean(staffHousehold);
        return;
      }
      const households = staffHousehold && response.data ? [response.data] : response.data;
      if (response.error || !Array.isArray(households)) throw new Error('Family Hub unavailable');
      render(households);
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

  agreement.addEventListener('change', () => renderInvitation(Boolean(viewer)));
  accept.addEventListener('click', async () => {
    if (!inviteKind || !agreement.checked) return;
    const request = generation;
    accept.disabled = true;
    try {
      const response = await auth.client.rpc('family_hub_accept_invitation', {
        p_organization: organization, p_kind: inviteKind, p_agreed: true
      });
      if (request !== generation) return;
      if (response.error) throw response.error;
      inviteKind = null;
      params.delete('invite');
      const query = params.toString();
      history.replaceState(null, '', location.pathname + (query ? '?' + query : ''));
      signIn.href = 'discipleship-login.html?next=%2Ffamily-hub.html';
      savedMessage = 'Your account is linked.';
      await refresh();
    } catch {
      if (request === generation) {
        status.textContent = 'The invitation could not be accepted. Sign in with the email address that received it.';
        accept.disabled = !agreement.checked;
      }
    }
  });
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
    savedMessage = '';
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
