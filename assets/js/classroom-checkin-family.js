(() => {
  'use strict';

  const auth = window.ChampionLifeAuth;
  const profile = window.ClassroomCheckinProfile;
  const byId = id => document.getElementById(id);
  const status = byId('classroom-family-status');
  const familyHubLink = byId('classroom-family-hub');
  const signIn = byId('classroom-family-sign-in');
  const signOut = byId('classroom-family-sign-out');
  const refreshButton = byId('classroom-family-refresh');
  const tenantLabel = byId('classroom-family-organization-label');
  const tenantSelect = byId('classroom-family-organization');
  const locationPanel = byId('classroom-family-location');
  const locationButton = byId('classroom-family-enable-location');
  const locationStatus = byId('classroom-family-location-status');
  const nearby = byId('classroom-family-nearby');
  const households = byId('classroom-family-households');
  const receipts = byId('classroom-family-receipts');
  const receiptList = byId('classroom-family-receipt-list');
  const notices = byId('classroom-family-notices');
  const noticeList = byId('classroom-family-notice-list');
  const dateTime = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });
  const statuses = {
    prechecked: 'Pre-checked · Expected', checked_in: 'Checked in · Present',
    checked_out: 'Checked out', no_show: 'No-show'
  };
  const pendingCheckIns = new Set();
  const organizationFromUrl = new URLSearchParams(location.search).get('organization');
  let tenant = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(organizationFromUrl || '') ? organizationFromUrl.toLowerCase() : null;
  let userId = null;
  let state = null;
  let generation = 0;
  let stopNearby;
  let signingOut = false;
  let pageHidden = document.visibilityState === 'hidden';

  // This page has its own header outside the staff and member shells.
  const site = window.CHAMPION_LIFE_SUPABASE;
  if (site && !site.tenantPreview && (site.tenantAccountSlug || 'champion-life') === 'champion-life') {
    document.documentElement.dataset.portalBrand = 'kids';
    const logo = element('img');
    logo.src = '/brand-assets/champion-life/kids/champion-kids-logo-crown-color.jpg';
    logo.alt = 'Champion Kids';
    familyHubLink.before(logo);
    const lion = element('img');
    lion.src = '/brand-assets/champion-life/kids/champion-kids-logo-lion-color.jpg';
    lion.alt = '';
    byId('classroom-family-main').querySelector('h1').prepend(lion);
  }

  function element(tag, text, className) {
    const node = document.createElement(tag);
    if (text != null) node.textContent = String(text);
    if (className) node.className = className;
    return node;
  }

  function option(value, text) {
    const item = element('option', text);
    item.value = value;
    return item;
  }

  function label(text, control) {
    const node = element('label', text);
    node.append(control);
    return node;
  }

  function statusMessage(error, fallback) {
    if (['22023', '23505', '23514', '40001', '42501'].includes(error?.code) && typeof error.message === 'string') {
      return error.message;
    }
    return fallback;
  }

  function updateFamilyHubLink() {
    familyHubLink.href = '/family-hub.html' + (tenant ? '?' + new URLSearchParams({ organization: tenant }) : '');
  }

  async function rpc(action, payload = {}, organization = tenant) {
    const { data, error } = await auth.client.rpc('classroom_checkin_family', {
      p_action: action, p_payload: payload, p_organization: organization
    });
    if (error) throw error;
    return data;
  }

  function clearPrivateContent() {
    generation++;
    stopNearby?.();
    stopNearby = null;
    state = null;
    households.replaceChildren();
    receiptList.replaceChildren();
    noticeList.replaceChildren();
    nearby.replaceChildren();
    locationStatus.textContent = '';
    tenantSelect.replaceChildren();
    tenantLabel.hidden = true;
    locationButton.hidden = false;
    receipts.hidden = true;
    notices.hidden = true;
    nearby.hidden = true;
    locationPanel.hidden = true;
  }

  function signedOut() {
    userId = null;
    clearPrivateContent();
    status.textContent = 'Sign in with your verified account to start check-in.';
    const next = '/classroom-check-in.html' + (tenant ? '?' + new URLSearchParams({ organization: tenant }) : '');
    signIn.href = '/discipleship-login.html?' + new URLSearchParams({ next });
    signIn.hidden = false;
    signOut.hidden = true;
    refreshButton.hidden = true;
  }

  function profileEditor(household, participant) {
    const details = element('details', null, 'classroom-family-profile');
    details.id = `classroom-family-profile-${household.id}-${participant.id}`;
    details.append(element('summary', `Edit Profile · ${participant.first_name} ${participant.last_name}`));
    const form = element('form', null, 'classroom-family-editor');
    form.dataset.participantProfileId = participant.id;
    const addInput = (title, name, type, value, maxLength, required = false) => {
      const field = element('input');
      field.name = name;
      field.type = type;
      field.value = value ?? '';
      field.required = required;
      if (maxLength) field.maxLength = maxLength;
      form.append(label(title, field));
      return field;
    };
    const addNotes = (title, name, value, maxLength) => {
      const field = element('textarea');
      field.name = name;
      field.rows = 3;
      field.maxLength = maxLength;
      field.value = value ?? '';
      form.append(label(title, field));
    };
    addInput('First Name', 'first_name', 'text', participant.first_name, 100, true);
    addInput('Last Name', 'last_name', 'text', participant.last_name, 100, true);
    addInput('Date of Birth', 'birth_date', 'date', participant.birth_date);
    addInput('Grade', 'grade', 'text', participant.grade, 40);
    form.append(profile.allergyFields(participant));
    addNotes('Medical Notes', 'medical_notes', participant.medical_notes, 2000);
    const save = element('button', 'Save Profile');
    save.type = 'submit';
    const feedback = element('p');
    feedback.setAttribute('role', 'status');
    form.append(save, feedback);
    form.addEventListener('submit', async event => {
      event.preventDefault();
      const fields = new FormData(form);
      const payload = {
        ...Object.fromEntries(fields), ...profile.allergyPayload(fields),
        household_id: household.id, person_id: participant.id, version: participant.version
      };
      save.disabled = true;
      feedback.textContent = 'Saving profile…';
      const request = generation;
      try {
        await rpc('update_profile', payload);
        await Promise.allSettled(pendingCheckIns);
        if (request !== generation) return;
        await load({ message: `${participant.first_name}’s profile was saved.` });
        document.getElementById(`classroom-family-room-${household.id}-${participant.id}`)?.focus();
      } catch (error) {
        if (request === generation) feedback.textContent = statusMessage(error, 'The profile could not be saved.');
      } finally {
        save.disabled = false;
      }
    });
    details.append(form);
    return details;
  }

  function childSetup(household) {
    const details = element('details', null, 'kids-add-child');
    const summary = element('summary', 'Add a Child');
    const form = element('form', null, 'classroom-family-editor');
    const basics = element('div', null, 'kids-child-basics');
    const field = (caption, name, type, required = true) => {
      const input = element('input');
      input.name = name;
      input.type = type;
      input.required = required;
      input.autocomplete = 'off';
      input.maxLength = name === 'grade' ? 40 : 100;
      basics.append(label(caption, input));
      return input;
    };
    const first = field('First Name', 'first_name', 'text');
    field('Last Name', 'last_name', 'text');
    const birthday = field('Birthday', 'birth_date', 'date');
    birthday.max = new Date().toISOString().slice(0, 10);
    field('Grade (optional)', 'grade', 'text', false);
    const save = element('button', 'Save Child');
    save.type = 'submit';
    const cancel = element('button', 'Cancel');
    cancel.type = 'button';
    const actions = element('div', null, 'classroom-family-allergy-actions');
    actions.append(save, cancel);
    const feedback = element('p');
    feedback.setAttribute('role', 'status');
    form.append(element('p', 'Add a child to ' + household.name + '. You can choose a classroom after saving.'),
      basics, profile.allergyFields({ allergies: [] }), actions, feedback);
    details.append(summary, form);
    details.addEventListener('toggle', () => { if (details.open) first.focus(); });
    cancel.addEventListener('click', () => {
      form.reset();
      feedback.textContent = '';
      details.open = false;
      summary.focus();
    });
    form.addEventListener('submit', async event => {
      event.preventDefault();
      if (save.disabled) return;
      const request = generation;
      const fields = new FormData(form);
      const payload = { ...Object.fromEntries(fields), ...profile.allergyPayload(fields), household_id: household.id };
      save.disabled = cancel.disabled = true;
      feedback.textContent = 'Saving…';
      try {
        const child = await rpc('add_child', payload);
        await Promise.allSettled(pendingCheckIns);
        if (request !== generation) return;
        await load({ message: first.value.trim() + ' was added to your family.' });
        const room = byId('classroom-family-room-' + household.id + '-' + child.person_id);
        const editor = byId('classroom-family-profile-' + household.id + '-' + child.person_id);
        (room && !room.disabled ? room : editor?.querySelector('summary'))?.focus();
      } catch (error) {
        if (request === generation) feedback.textContent = statusMessage(error, 'Could not add this child. Check My Family before trying again.');
      } finally {
        save.disabled = cancel.disabled = false;
      }
    });
    return details;
  }

  function allergyReview(household, participant, focusAfterConfirm) {
    const editorId = `classroom-family-profile-${household.id}-${participant.id}`;
    return profile.reviewPrompt(participant, {
      confirm: async () => {
        const request = generation;
        await rpc('update_profile', {
          household_id: household.id, person_id: participant.id, version: participant.version, confirm_allergies: true
        });
        await Promise.allSettled(pendingCheckIns);
        if (request !== generation) return;
        await load({ message: `${participant.first_name}’s allergy information was confirmed.` });
        (byId(focusAfterConfirm) || byId(editorId)?.querySelector('summary'))?.focus();
      },
      edit: () => profile.openEditor(byId(editorId)),
      statusMessage
    });
  }

  function roomColor(name) {
    if (/nursery|infant/i.test(name)) return '#27a776';
    if (/toddler/i.test(name)) return '#ffb400';
    if (/preschool|pre[- ]?k/i.test(name)) return '#f37d16';
    if (/3\s*[-–]\s*5|upper elementary|level up/i.test(name)) return '#167040';
    return /elementary|k\s*[-–]\s*2/i.test(name) ? '#205bd0' : '#147d89';
  }

  function memberCard(name, detail, room) {
    const card = element('div', null, 'kids-member-card');
    const initial = element('span', name.trim().slice(0, 1), 'kids-initial');
    initial.setAttribute('aria-hidden', 'true');
    initial.style.backgroundColor = roomColor(room);
    if (['#ffb400', '#f37d16', '#27a776'].includes(roomColor(room))) initial.style.color = '#142b33';
    const info = element('div');
    info.append(element('strong', name), element('small', detail));
    card.append(initial, info);
    return card;
  }

  function placements(session, household, person) {
    const eligible = session.rooms.filter(room =>
      room.eligible_people_by_household?.[household.id]?.includes(person.id));
    // An explicit placement supersedes age/grade rules at the same campus.
    // Never broaden the list if the assignment read failed.
    if (!person.placements) return [];
    const assigned = person.placements.filter(room => room.campus_id === session.campus.id);
    if (assigned.length) return eligible.filter(room => assigned.some(item => item.id === room.id));
    return person.relationship === 'child' ? eligible : [];
  }

  function ageAt(birthDate, day) {
    const birth = new Date(birthDate);
    return day.getUTCFullYear() - birth.getUTCFullYear() - Number(day.getUTCMonth() < birth.getUTCMonth() ||
      (day.getUTCMonth() === birth.getUTCMonth() && day.getUTCDate() < birth.getUTCDate()));
  }

  function nearbyChildren(sessionId, householdId) {
    const household = state?.households.find(row => row.id === householdId);
    const service = state?.sessions.find(row => row.id === sessionId);
    if (!household || !service) return [];
    return household.participants.filter(person => person.relationship === 'child').flatMap(person => {
      const rooms = placements(service, household, person);
      if (!rooms.length) return [];
      const date = new Intl.DateTimeFormat('sv-SE', {timeZone:service.campus.time_zone}).format(new Date(service.starts_at));
      const info = [person.birth_date && 'Age ' + ageAt(person.birth_date, new Date(date)), ...rooms.map(r => r.name)];
      const tile = memberCard(person.first_name + ' ' + person.last_name, info.filter(Boolean).join(' · '), rooms[0].name);
      const choice = element('label', null, 'kids-choice');
      const include = element('input');
      include.type = 'checkbox';
      include.checked = true;
      include.value = person.id;
      include.setAttribute('aria-label', 'Include ' + person.first_name + ' ' + person.last_name);
      tile.append(include);
      choice.append(tile);
      return [choice];
    });
  }

  function checkinForm(household, sessions, previous, preferredSession) {
    const form = element('form', null, 'classroom-family-checkin');
    form.dataset.householdId = household.id;
    form.id = 'check-in-' + household.id;
    form.append(element('h3', 'Choose Kids and Classrooms'));
    const sessionSelect = element('select');
    sessionSelect.name = 'session';
    for (const session of sessions) {
      sessionSelect.append(option(session.id,
        `${session.name} · ${session.campus.name} · ${dateTime.format(new Date(session.starts_at))}`));
    }
    const targetSession = sessions.find(session => session.id === (preferredSession || previous?.session));
    if (targetSession) sessionSelect.value = targetSession.id;
    const participantList = element('div', null, 'classroom-family-participant-list');
    const submit = element('button', 'Pre-Check In');
    submit.type = 'submit';
    const feedback = element('p');
    feedback.setAttribute('role', 'status');
    form.append(label('Session', sessionSelect), participantList, submit, feedback);

    function renderOptions(preserved) {
      const selected = sessions.find(session => session.id === sessionSelect.value);
      participantList.replaceChildren();
      let eligible = 0;
      for (const participant of household.participants) {
        if (participant.relationship === 'adult' && !participant.placements?.length) continue;
        const container = element('div', null, 'family-member');
        container.dataset.participantId = participant.id;
        const rooms = element('select');
        rooms.id = `classroom-family-room-${household.id}-${participant.id}`;
        rooms.name = `room-${participant.id}`;
        const availableRooms = placements(selected, household, participant);
        rooms.append(option('', availableRooms.length ? 'Skip This Person' : 'No Assigned Classroom'));
        for (const room of availableRooms) rooms.append(option(room.id, room.name));
        if (!preserved && availableRooms.length === 1 && participant.assignedRooms?.has(availableRooms[0].id)) {
          rooms.value = availableRooms[0].id;
        }
        if (availableRooms.some(room => room.id === preserved?.rooms.get(participant.id))) rooms.value = preserved.rooms.get(participant.id);
        if (availableRooms.length) eligible++;
        rooms.disabled = availableRooms.length === 0;
        const fullName = participant.first_name + ' ' + participant.last_name;
        const who = memberCard(fullName, '', '');
        rooms.setAttribute('aria-label', fullName);
        function showRoom() {
          const room = availableRooms.find(row => row.id === rooms.value) || availableRooms[0];
          who.querySelector('small').textContent = rooms.value ? room.name : '';
          who.querySelector('.kids-initial').style.backgroundColor = roomColor(room?.name);
          container.classList.toggle('kids-selected', !!rooms.value);
        }
        rooms.addEventListener('change', showRoom);
        showRoom();
        container.append(who, rooms);
        if (participant.can_edit && participant.allergy_review_due) container.append(allergyReview(household, participant, rooms.id));
        participantList.append(container);
      }
      submit.disabled = eligible === 0;
      feedback.textContent = eligible ? '' : 'No classroom is available for this service. Please ask at the Welcome Desk.';
    }

    renderOptions(previous && targetSession?.id === previous.session ? previous : null);
    sessionSelect.addEventListener('change', () => renderOptions(null));
    form.addEventListener('submit', async event => {
      event.preventDefault();
      const fields = new FormData(form);
      const selection = household.participants.flatMap(participant => {
        const room = fields.get(`room-${participant.id}`);
        return room ? [{ participant_id: participant.id, room_id: room }] : [];
      });
      if (!selection.length) {
        feedback.textContent = 'Choose a room for each person you want to check in.';
        return;
      }
      submit.disabled = true;
      feedback.textContent = 'Submitting pre-check-in…';
      const request = generation;
      const checkIn = rpc('precheck', {
        household_id: household.id, session_id: sessionSelect.value,
        participants: selection
      });
      pendingCheckIns.add(checkIn);
      try {
        const receipt = await checkIn;
        if (request !== generation) return;
        state.receipts.unshift(receipt);
        renderReceipts(state.receipts);
        for (const { participant_id } of selection) {
          const input = form.elements.namedItem('room-' + participant_id);
          input.value = '';
          input.dispatchEvent(new Event('change'));
        }
        feedback.textContent = 'Pre-check-in is complete. Show your receipt when you arrive.';
        document.getElementById(`classroom-family-receipt-${receipt.id}`)?.focus();
      } catch (error) {
        if (request === generation) feedback.textContent = statusMessage(error, 'Pre-check-in could not be completed.');
      } finally {
        pendingCheckIns.delete(checkIn);
        submit.disabled = false;
      }
    });
    return form;
  }

  function teacherNote(receipt, child) {
    const section = element('details', null, 'kids-service-note');
    const summary = element('summary', 'Note for Teacher');
    summary.setAttribute('aria-label', 'Note for Teacher · ' + child.name);
    const form = element('form', null, 'classroom-family-editor');
    const input = element('textarea');
    input.rows = 3;
    input.disabled = true;
    input.maxLength = 500;
    input.autocomplete = 'off';
    input.placeholder = 'What would help your child today?';
    const save = element('button', 'Save Note');
    save.type = 'submit';
    const message = element('p');
    message.setAttribute('role', 'status');
    const request = { session_id: receipt.session_id, attendance_id: child.id };
    const hint = element('small', 'Only this service. The assigned classroom team can read this note after check-in. Keep pickup codes private. For allergies, edit the care profile.');
    form.append(hint, label('Note for ' + child.room_name, input), save, message);
    section.append(summary, form);
    let revision = 0;
    async function sync(saving) {
      const current = ++revision;
      input.disabled = save.disabled = true;
      message.textContent = saving ? 'Saving…' : 'Loading…';
      try {
        const result = await rpc('teacher_note', saving ? { ...request, note: input.value.trim() } : request);
        if (current !== revision || !section.isConnected) return;
        input.value = result.note || '';
        message.textContent = saving ? (result.note ? 'Note saved for this service.' : 'Note removed.') : '';
        input.disabled = save.disabled = false;
        if (!saving) input.focus({ preventScroll: true });
      } catch (error) {
        if (current !== revision) return;
        message.textContent = statusMessage(error, 'Could not open this note. Close it and try again.');
        if (saving) input.disabled = save.disabled = false;
      }
    }
    section.addEventListener('toggle', () => {
      if (section.open) void sync(false);
      else {
        revision++;
        input.value = '';
        message.textContent = '';
      }
    });
    form.addEventListener('submit', event => {
      event.preventDefault();
      if (!save.disabled) void sync(true);
    });
    return section;
  }

  function receiptCard(receipt) {
    const panel = element('article', null, 'family-member classroom-family-receipt');
    panel.id = `classroom-family-receipt-${receipt.id}`;
    panel.tabIndex = -1;
    const live = ['prechecked','checked_in'].includes(receipt.state);
    const waiting = receipt.state === 'prechecked' && receipt.printed_at;
    const scan = receipt.state === 'prechecked' && !waiting && receipt.print_mode === 'arrival';
    const heading = waiting ? 'Your Tags Are Waiting' : scan ? 'Scan When You Arrive' :
      receipt.state === 'prechecked' ? 'You’re Pre-Checked In' : receipt.state === 'checked_in' ? 'You’re All Set' : 'Check-In Receipt';
    panel.append(element('small', receipt.session_name + ' · ' + dateTime.format(new Date(receipt.created_at))));
    if (live) panel.append(element('small', waiting ? '✓ Tags Printed' : receipt.state === 'checked_in'
      ? '✓ Checked In' : '✓ Pre-Checked In', 'kids-state kids-receipt-status'));
    panel.append(element('h3', heading));
    if (receipt.state === 'prechecked') {
      panel.append(element('p', waiting ? 'Your labels are waiting at the station.' : scan ?
        'Show this QR code at the Welcome Desk for your labels.' :
        'Your labels are queued for staff review before printing.'));
    }
    if (live) {
      const credential = element('div', null, 'kids-credential');
      const qr = window.ClassroomCheckinQr?.image(receipt.scan_token);
      if (qr && scan) credential.append(qr);
      const code = element('code');
      code.setAttribute('aria-label', [...receipt.security_code].join(' '));
      for (const character of receipt.security_code) code.append(element('span', character));
      credential.append(element('strong', 'Your Security Code'), code);
      const barcode = window.ClassroomCheckinQr?.barcode?.(receipt.security_code);
      if (barcode) credential.append(barcode);
      if (qr && !scan) {
        const alternate = element('details', null, 'kids-scan-option');
        alternate.append(element('summary', 'Show QR Code'), qr);
        credential.append(alternate);
      }
      panel.append(credential);
      if (waiting) {
        const printedAt = new Intl.DateTimeFormat(undefined, { hour:'numeric', minute:'2-digit' });
        panel.insertBefore(element('p', 'Printed at ' + printedAt.format(new Date(receipt.printed_at)) +
          ' · One label per child', 'kids-print-summary'), credential);
        credential.hidden = true;
      }
    }
    for (const child of receipt.participants) {
      const card = memberCard(child.name, child.room_name, child.room_name);
      card.append(element('small', waiting ? 'Label Ready' : statuses[child.status], 'kids-state'));
      const family = state?.households?.find(home => home.id === receipt.household_id);
      const person = family?.participants?.find(row => row.id === child.participant_id && row.can_edit);
      if (person && live && person.relationship === 'child') {
        const care = element('button', 'Edit Care Profile', 'kids-teacher-care');
        care.type = 'button';
        care.addEventListener('click', () => {
          const editor = byId('classroom-family-profile-' + family.id + '-' + person.id);
          if (editor) profile.openEditor(editor);
        });
        if (person.allergies?.length) card.children[1].append(element('small', 'Allergies · ' + person.allergies.join(', '), 'kids-allergy'));
        card.children[1].append(care);
      }
      panel.append(card);
      if (person?.relationship === 'child' && live && ['prechecked', 'checked_in'].includes(child.status)) {
        panel.append(teacherNote(receipt, child));
      }
    }
    if (waiting) {
      const show = element('button', 'Show My Code');
      const credential = panel.querySelector('.kids-credential');
      show.type = 'button';
      show.setAttribute('aria-expanded', 'false');
      show.addEventListener('click', () => {
        credential.hidden = !credential.hidden;
        show.setAttribute('aria-expanded', String(!credential.hidden));
        show.textContent = credential.hidden ? 'Show My Code' : 'Hide My Code';
        if (!credential.hidden) credential.scrollIntoView({block:'center'});
      });
      panel.append(show);
    }
    if (live) panel.append(element('p', scan ? 'Keep this code private. Show it again at pickup.'
      : 'Keep this tag on your phone. Show it at pickup.', 'kids-receipt-note'));
    return panel;
  }

  function renderReceipts(items) {
    receipts.hidden = items.length === 0;
    receiptList.replaceChildren(...items.map(receiptCard));
  }

  function formState() {
    const saved = new Map();
    for (const form of households.querySelectorAll('[data-household-id]')) {
      const fields = new FormData(form);
      saved.set(form.dataset.householdId, {
        session: fields.get('session'),
        rooms: new Map([...fields].filter(([name]) => name.startsWith('room-')).map(([name, value]) => [name.slice(5), value]))
      });
    }
    return saved;
  }

  function render(data, saved, preferredSession) {
    tenantSelect.replaceChildren(option('', 'Choose an organization'));
    for (const organization of data.organizations) tenantSelect.append(option(organization.id, organization.name));
    tenantSelect.value = data.organization?.id || '';
    tenantLabel.hidden = data.organizations.length <= 1;
    if (!data.organization) return;
    tenant = data.organization.id;
    updateFamilyHubLink();
    locationPanel.hidden = !navigator.geolocation || !window.ClassroomCheckinGeofence;
    for (const household of data.households) {
      const panel = element('section', null, 'family-household');
      panel.append(element('h2', household.name));
      if (data.sessions.length) panel.append(checkinForm(household, data.sessions, saved.get(household.id), preferredSession));
      else panel.append(element('p', 'There are no check-in sessions open right now.'));
      const editableParticipants = household.participants.filter(participant => participant.can_edit);
      if (editableParticipants.length) {
        const profiles = element('div');
        profiles.className = 'kids-profiles';
        profiles.append(element('h3', 'My Family'));
        const children = element('section', null, 'kids-child-profiles');
        children.setAttribute('aria-label', 'Child Profiles');
        const adults = element('section', null, 'kids-adult-profiles');
        adults.append(element('h4', 'Family Contacts'));
        for (const participant of editableParticipants) {
          const isChild = participant.relationship === 'child';
          const group = isChild ? children : adults;
          if (!data.sessions.length && participant.allergy_review_due) {
            group.append(allergyReview(household, participant));
          }
          const assigned = participant.placements?.map(room => room.name) || [];
          const rooms = assigned.length ? assigned : [...new Set(data.sessions.flatMap(service =>
            placements(service, household, participant).map(room => room.name)))];
          const birthday = participant.birth_date && new Date(participant.birth_date);
          const age = birthday && ageAt(birthday, new Date());
          const details = birthday && isChild ? 'Age ' + age + ' · Birthday ' +
            new Intl.DateTimeFormat(undefined, {dateStyle:'medium', timeZone:'UTC'}).format(birthday) : '';
          const card = memberCard(participant.first_name + ' ' + participant.last_name, details, rooms[0]);
          group.append(card);
          for (const room of rooms) {
            const badge = element('span', room, 'kids-room-badge');
            badge.style.background = roomColor(room);
            if (['#ffb400', '#f37d16', '#27a776'].includes(roomColor(room))) badge.style.color = '#142b33';
            card.lastChild.append(badge);
          }
          if (participant.allergies?.length) card.lastChild.append(element('small', 'Allergies · ' + participant.allergies.join(', '), 'kids-allergy'));
          if (participant.pickup?.length) {
            const list = element('div', null, 'kids-pickup');
            list.append(element('strong', 'Authorized Pickup'));
            for (const contact of participant.pickup) list.append(element('span', contact));
            card.lastChild.append(list);
          }
          group.append(profileEditor(household, participant));
          group.append(profile.careEditor(participant.first_name + ' ' + participant.last_name, async (action, fields) => {
            const { data, error } = await auth.client.rpc('classroom_walkthrough', { p_action: action, p: {
              organization_id: tenant, household_id: household.id, person_id: participant.id, ...fields
            } });
            if (error) throw error;
            return data;
          }, participant.relationship === 'child' || Boolean(participant.assignedRooms?.size)));
        }
        if (children.childElementCount) profiles.append(children);
        if (household.can_edit && data.organization.id === tenant) {
          profiles.append(childSetup(household));
        }
        if (adults.childElementCount > 1) profiles.append(adults);
        panel.append(profiles);
      }
      households.append(panel);
    }
    renderReceipts(data.receipts);
  }

  async function loadNotices(request, organization) {
    try {
      const { data, error } = await auth.client.rpc('classroom_account_notices', { p_organization: organization });
      if (request !== generation || signingOut) return;
      if (error || !Array.isArray(data)) throw error || new Error('Messages unavailable');
      notices.hidden = data.length === 0;
      for (const item of data) {
        const panel = element('article', null, 'family-member');
        panel.append(element('h3', item.title), element('p', item.message), element('p', dateTime.format(new Date(item.created_at))));
        noticeList.append(panel);
      }
    } catch {
      if (request === generation) {
        notices.hidden = false;
        noticeList.replaceChildren(element('p', 'Check-in messages are temporarily unavailable.'));
      }
    }
  }

  // INITIAL_SESSION can restart a load before the first context returns.
  // Keep the URL selection until the matching form has rendered.
  async function load({ message, preferredSession = new URLSearchParams(location.search).get('session') } = {}) {
    if (pageHidden || signingOut) return;
    const saved = formState();
    clearPrivateContent();
    const request = generation;
    status.textContent = 'Checking your account…';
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
      userId = session.user.id;
      signOut.hidden = false;
      refreshButton.hidden = false;
      const data = await rpc('context');
      if (data.organization) {
        let cards;
        try {
          const result = await auth.client.rpc('classroom_walkthrough', {
            p_action: 'family_cards', p: { organization_id: data.organization.id }
          });
          if (!result.error && Array.isArray(result.data)) cards = result.data;
        } catch {
          // Keep profiles available, with no unverified room options.
        }
        for (const household of data.households) for (const participant of household.participants) {
          const card = cards?.find(row => row.household_id === household.id && row.person_id === participant.id);
          participant.relationship = card?.relationship;
          participant.placements = card?.rooms;
          participant.pickup = card?.pickup;
          participant.assignedRooms = new Set(card?.rooms?.map(room => room.id));
        }
      }
      const latest = await auth.getSession();
      if (request !== generation) return;
      if (latest?.user?.id !== userId) {
        signedOut();
        return;
      }
      state = data;
      render(data, saved, preferredSession);
      status.textContent = message || (data.organization ? '' : data.organizations.length ?
        'Choose your organization to continue.' : 'Your account needs a verified link to an active household.');
      if (data.organization) {
        void loadNotices(request, data.organization.id);
        if (preferredSession && data.sessions.some(row => row.id === preferredSession)) {
          byId(location.hash.slice(1))?.querySelector('select[name=session]')?.focus();
          history.replaceState(null, '', location.pathname + '?' + new URLSearchParams({ organization: tenant }));
        }
        stopNearby = window.ClassroomCheckinGeofence?.({
          organization: tenant, nearby, nearbyChildren, button: locationButton, status: locationStatus,
          onStart: async (id, household) => {
            const choices = [...nearby.querySelectorAll('.kids-choice input')];
            const selected = new Set(choices.filter(input => input.checked).map(input => input.value));
            await load({ preferredSession: id });
            const form = byId('check-in-' + household);
            const service = form?.querySelector('select[name=session]');
            if (choices.length && service?.value === id) {
              // Re-validate against the fresh options. Families review ambiguous placements.
              for (const row of form.querySelectorAll('[data-participant-id]')) {
                const select = row.querySelector('select');
                if (!selected.has(row.dataset.participantId)) select.value = '';
                else if (select.options.length === 2) select.selectedIndex = 1;
                select.dispatchEvent(new Event('change'));
              }
            }
            service?.focus();
          }
        });
      }
    } catch (error) {
      if (request === generation) {
        status.textContent = statusMessage(error, 'Classroom Check-In is temporarily unavailable.');
        if (tenant && error?.code === '42501') {
          tenant = null;
          updateFamilyHubLink();
          history.replaceState(null, '', location.pathname);
          status.textContent += ' Refresh to choose an organization.';
        }
      }
    } finally {
      if (request === generation) refreshButton.disabled = false;
    }
  }

  tenantSelect.addEventListener('change', () => {
    tenant = tenantSelect.value || null;
    updateFamilyHubLink();
    history.replaceState(null, '', location.pathname + (tenant ? '?' + new URLSearchParams({ organization: tenant }) : ''));
    void load();
  });
  refreshButton.addEventListener('click', () => void load());
  signOut.addEventListener('click', async () => {
    signingOut = true;
    clearPrivateContent();
    signOut.disabled = true;
    status.textContent = 'Signing out…';
    try {
      const { error } = await auth.client.auth.signOut({ scope: 'local' });
      if (error) throw error;
      signedOut();
    } catch {
      status.textContent = 'Sign-out could not be confirmed. Try signing out again.';
    } finally {
      signingOut = false;
      signOut.disabled = false;
    }
  });
  auth?.client.auth.onAuthStateChange((event, session) => {
    if (signingOut || (event !== 'SIGNED_OUT' && (session?.user?.id ?? null) === userId)) return;
    userId = null;
    clearPrivateContent();
    setTimeout(load, 0);
  });
  document.addEventListener('visibilitychange', () => {
    pageHidden = document.visibilityState === 'hidden';
    if (pageHidden) clearPrivateContent();
    else void load();
  });
  window.addEventListener('pagehide', () => {
    pageHidden = true;
    clearPrivateContent();
  });
  window.addEventListener('pageshow', event => {
    if (!event.persisted) return;
    pageHidden = document.visibilityState === 'hidden';
    void load();
  });
  updateFamilyHubLink();
  void load();
})();
