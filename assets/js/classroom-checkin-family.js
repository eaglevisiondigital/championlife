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
  const pickupHistory = element('section');
  pickupHistory.id = 'classroom-family-history';
  pickupHistory.setAttribute('aria-labelledby', 'classroom-family-history-heading');
  pickupHistory.hidden = true;
  receipts.after(pickupHistory);
  const notices = byId('classroom-family-notices');
  const noticeList = byId('classroom-family-notice-list');
  const dateTime = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });
  const statuses = {
    prechecked: 'Pre-checked · Expected', checked_in: 'Checked in · Present',
    checked_out: 'Checked out', no_show: 'No-show'
  };
  const pendingCheckIns = new Set();
  const lessonCleanup = new Set();
  const earthRadiusMiles = 3958.7613;
  const organizationFromUrl = new URLSearchParams(location.search).get('organization');
  let tenant = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(organizationFromUrl || '') ? organizationFromUrl.toLowerCase() : null;
  let userId = null;
  let state = null;
  let generation = 0;
  let locationEnabled = false;
  let findingLocation = false;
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
    state = null;
    for (const cleanup of lessonCleanup) cleanup();
    lessonCleanup.clear();
    households.replaceChildren();
    receiptList.replaceChildren();
    pickupHistory.replaceChildren();
    pickupHistory.hidden = true;
    noticeList.replaceChildren();
    noticeSignature = null;
    noticeAlert.replaceChildren();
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
    resetArrival();
    userId = null;
    locationEnabled = false;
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
    details.append(element('summary', `Edit profile · ${participant.first_name} ${participant.last_name}`));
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
    addInput('First name', 'first_name', 'text', participant.first_name, 100, true);
    addInput('Last name', 'last_name', 'text', participant.last_name, 100, true);
    addInput('Date of birth', 'birth_date', 'date', participant.birth_date);
    addInput('Grade', 'grade', 'text', participant.grade, 40);
    form.append(profile.allergyFields(participant));
    addNotes('Medical notes', 'medical_notes', participant.medical_notes, 2000);
    const save = element('button', 'Save profile');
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

  function roomChoices(session, household, participant) {
    const eligible = session.rooms.filter(room =>
      room.eligible_people_by_household?.[household.id]?.includes(participant.id));
    const assigned = eligible.filter(room => participant.assignedRooms.has(room.id));
    return assigned.length ? assigned : eligible;
  }

  function promptFamily(household, session) {
    const choices = [];
    const panel = element('section', null, 'nearby-family');
    panel.append(element('h3', household.name));
    const confirm = element('button');
    confirm.type = 'button';
    const selected = () => choices.filter(item => item.check.checked);
    const update = () => {
      const count = selected().length;
      confirm.textContent = 'Check in ' + count + (count === 1 ? ' kid' : ' kids');
      confirm.disabled = !count;
    };
    const active = new Set(state.receipts.flatMap(receipt => receipt.participants
      .filter(child => ['prechecked', 'checked_in'].includes(child.status)).map(child => child.participant_id)));
    for (const child of household.participants) {
      if (child.relationship !== 'child' || active.has(child.id)) continue;
      const rooms = roomChoices(session, household, child);
      if (rooms.length !== 1) continue;
      const check = element('input');
      check.type = 'checkbox';
      check.checked = true;
      check.addEventListener('change', update);
      const row = element('label');
      const name = element('strong', child.first_name + ' ' + child.last_name);
      const detail = element('span');
      detail.append(name, element('small', [profile.ageLabel(child.birth_date), rooms[0].name].filter(Boolean).join(' · ')));
      row.append(detail, check);
      panel.append(row);
      choices.push({ child, check, room: rooms[0] });
    }
    if (!choices.length) return;
    update();
    confirm.addEventListener('click', () => {
      const form = households.querySelector('[data-household-id="' + household.id + '"]');
      if (pendingCheckIns.size) return;
      if (!form || !Array.from(form.elements.session.options).some(option => option.value === session.id)) {
        void load({ preferredSession: session.id, message: 'The service list changed. Choose your rooms again.' });
        return;
      }
      form.elements.session.value = session.id;
      form.elements.session.dispatchEvent(new Event('change'));
      for (const field of form.querySelectorAll('select[name^="room-"]')) field.value = '';
      for (const { child, room } of selected()) {
        const field = form.elements.namedItem('room-' + child.id);
        field.value = room.id;
        if (field.value !== room.id || field.disabled) {
          void load({ preferredSession: session.id, message: 'Room options changed. Choose your rooms again.' });
          return;
        }
      }
      form.requestSubmit();
    });
    panel.append(confirm);
    nearby.append(panel);
  }

  function checkinForm(household, sessions, previous, preferredSession) {
    const form = element('form', null, 'classroom-family-checkin');
    form.dataset.householdId = household.id;
    form.append(element('h3', 'Your family’s check-in'));
    const sessionSelect = element('select');
    sessionSelect.name = 'session';
    for (const session of sessions) {
      sessionSelect.append(option(session.id,
        `${session.name} · ${session.campus.name} · ${dateTime.format(new Date(session.starts_at))}`));
    }
    const targetSession = sessions.find(session => session.id === (preferredSession || previous?.session));
    if (targetSession) sessionSelect.value = targetSession.id;
    const participantList = element('div', null, 'classroom-family-participant-list');
    const submit = element('button', 'Pre-check in');
    submit.type = 'submit';
    const feedback = element('p');
    feedback.setAttribute('role', 'status');
    form.append(label('Session', sessionSelect), participantList, submit, feedback);

    function renderOptions(preserved) {
      const selected = sessions.find(session => session.id === sessionSelect.value);
      participantList.replaceChildren();
      let eligible = 0;
      for (const participant of household.participants) {
        const container = element('div', null, 'family-member');
        container.dataset.participantId = participant.id;
        const rooms = element('select');
        rooms.id = `classroom-family-room-${household.id}-${participant.id}`;
        rooms.name = `room-${participant.id}`;
        const availableRooms = roomChoices(selected, household, participant);
        const assignedRooms = availableRooms.filter(room => participant.assignedRooms.has(room.id));
        rooms.append(option('', availableRooms.length ? 'Skip this person' : 'No eligible rooms'));
        for (const room of availableRooms) rooms.append(option(room.id, room.name));
        if (!preserved && assignedRooms.length === 1) rooms.value = assignedRooms[0].id;
        if (availableRooms.some(room => room.id === preserved?.rooms.get(participant.id))) rooms.value = preserved.rooms.get(participant.id);
        if (availableRooms.length) eligible++;
        rooms.disabled = availableRooms.length === 0;
        container.append(label(`${participant.first_name} ${participant.last_name}`, rooms));
        if (participant.can_edit && participant.allergy_review_due) container.append(allergyReview(household, participant, rooms.id));
        participantList.append(container);
      }
      submit.disabled = eligible === 0;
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
        nearby.hidden = true;
        nearby.replaceChildren();
        renderReceipts(state.receipts);
        for (const { participant_id } of selection) form.elements.namedItem(`room-${participant_id}`).value = '';
        feedback.textContent = 'Pre-check-in is complete. Show your receipt when you arrive.';
        document.getElementById(`classroom-family-receipt-${receipt.id}`)?.focus();
      } catch (error) {
        if (request === generation) {
          feedback.textContent = statusMessage(error, 'Pre-check-in could not be completed.');
          feedback.scrollIntoView({ block: 'center' });
        }
      } finally {
        pendingCheckIns.delete(checkIn);
        submit.disabled = false;
      }
    });
    return form;
  }

  function teacherNotes(receipt, children) {
    const notes = element('details', null, 'classroom-family-profile');
    notes.append(element('summary', 'Add a note for the teachers'));
    for (const { id, participant_id, name, status } of receipt.participants) {
      const child = children.get(participant_id);
      if (!child?.can_edit || child.relationship !== 'child' || !['prechecked', 'checked_in'].includes(status)) continue;
      const form = element('form', null, 'classroom-family-editor');
      const input = element('textarea');
      input.maxLength = 500;
      input.value = child.notes?.[id] || '';
      const save = element('button', 'Save note');
      const feedback = element('p');
      feedback.setAttribute('role', 'status');
      form.append(label('For ' + name + ' this visit', input), save, feedback);
      form.addEventListener('submit', async event => {
        event.preventDefault();
        save.disabled = true;
        feedback.textContent = 'Saving…';
        const note = input.value.trim();
        try {
          await rpc('teacher_note', { household_id: receipt.household_id, attendance_id: id, note });
          child.notes ??= {};
          child.notes[id] = note;
          feedback.textContent = note ? 'Note saved for this visit.' : 'Note removed.';
        } catch (error) {
          feedback.textContent = statusMessage(error, 'Could not save the note. Try again.');
        } finally {
          save.disabled = false;
        }
      });
      notes.append(form);
    }
    return notes;
  }

  function receiptCard(receipt) {
    const panel = element('article', null, 'family-member classroom-family-receipt');
    panel.id = `classroom-family-receipt-${receipt.id}`;
    panel.tabIndex = -1;
    const detail = element('div');
    detail.append(element('h3', receipt.session_name || 'Check-in receipt'));
    const family = state.households.find(item => item.id === receipt.household_id);
    const children = new Map(family?.participants.map(person => [person.id, person]));
    const participantList = element('ul');
    const ready = receipt.print_mode === 'immediate' && receipt.printed_at && receipt.state === 'prechecked';
    if (ready) detail.append(element('strong', 'Your tags are waiting'));
    if (receipt.print_mode === 'arrival' && receipt.state === 'prechecked') detail.append(element('strong', 'Scan when you arrive'));
    for (const participant of receipt.participants) {
      if (participant.status === 'checked_out') continue;
      const row = element('li', [participant.name, participant.room_name, statuses[participant.status]].join(' · '));
      if (ready && participant.status === 'prechecked') row.append(element('strong', ' · Label ready'));
      const child = children.get(participant.participant_id);
      if (child?.allergies?.length && ['prechecked', 'checked_in'].includes(participant.status)) {
        row.append(element('p', 'Allergies on file: ' + child.allergies.join(', '), 'family-warning'));
      }
      participantList.append(row);
    }
    detail.append(participantList, element('p', dateTime.format(new Date(receipt.created_at))));
    if (receipt.state === 'prechecked') {
      const printStatus = receipt.print_mode === 'arrival' ? 'Show this security tag at the arrival station to print your labels.' :
        receipt.printed_at ? 'Your labels are waiting at the station.' : 'Your labels are queued for staff review before printing.';
      detail.append(element('p', printStatus));
    }
    if (ready) {
      const labels = receipt.participants.length;
      detail.append(element('p', labels + (labels === 1 ? ' label' : ' labels') +
        ' · Printed ' + dateTime.format(new Date(receipt.printed_at))));
    }
    panel.append(detail);
    if (!activeReceipt(receipt)) return panel;
    const credential = element('div', null, 'family-security-tag');
    credential.tabIndex = -1;
    if (ready) {
      const show = element('button', 'Show my code');
      show.type = 'button';
      show.setAttribute('aria-expanded', 'false');
      show.addEventListener('click', () => {
        const expanded = credential.classList.toggle('is-large');
        show.textContent = expanded ? 'Close large code' : 'Show my code';
        show.setAttribute('aria-expanded', String(expanded));
        if (expanded) credential.focus();
      });
      detail.append(show);
    }
    credential.append(element('p', 'Security code'), element('code', receipt.security_code));
    const qr = window.ClassroomCheckinQr?.image(receipt.scan_token);
    if (qr) credential.append(qr);
    panel.append(credential, element('p', 'Keep this code for pickup. It must match the code on the labels.'));
    const notes = teacherNotes(receipt, children);
    if (notes.querySelector('form')) panel.append(notes);
    return panel;
  }

  function activeReceipt(receipt) {
    return receipt.state === 'prechecked' || receipt.state === 'checked_in';
  }

  function renderPickupHistory(items) {
    const visits = items.flatMap(item => item.participants
      .filter(person => person.status === 'checked_out')
      .map(person => ({ person, service: item.session_name })));
    visits.sort((a, b) => Date.parse(b.person.checked_out_at) - Date.parse(a.person.checked_out_at));
    const heading = element('h2', 'Pickup history');
    heading.id = 'classroom-family-history-heading';
    const list = element('div');
    list.setAttribute('aria-live', 'polite');
    if (!visits.length) list.append(element('p', 'No recent pickups.'));
    for (const { person, service } of visits) {
      const entry = element('article', null, 'family-member');
      const pickup = element('p', 'Picked up');
      if (person.checked_out_at) {
        const stamp = element('time', dateTime.format(new Date(person.checked_out_at)));
        stamp.dateTime = person.checked_out_at;
        pickup.append(' · ', stamp);
      }
      entry.append(element('h3', person.name),
        element('p', [person.room_name, service].filter(Boolean).join(' · ')), pickup);
      list.append(entry);
    }
    pickupHistory.replaceChildren(heading, element('p', 'From your last 30 receipts in the past 30 days.'), list);
    pickupHistory.hidden = false;
  }

  function renderReceipts(items) {
    const current = items.filter(item => item.state !== 'checked_out');
    receipts.hidden = current.length === 0;
    receiptList.replaceChildren(...current.map(receiptCard));
    renderPickupHistory(items);
  }

  // One pickup can close just part of a receipt while other children are still here.
  let checkingReceipts = false;
  async function refreshReceiptStatus() {
    if (checkingReceipts || pageHidden || signingOut || !state?.organization || pendingCheckIns.size) return;
    const pending = state.receipts.filter(activeReceipt);
    if (!pending.length) return;
    const request = generation;
    checkingReceipts = true;
    try {
      const current = await rpc('context');
      const session = await auth.getSession();
      if (request !== generation || session?.user?.id !== userId) return;
      let changed = false;
      for (const item of pending) {
        const update = current.receipts.find(row => row.id === item.id);
        const panel = byId('classroom-family-receipt-' + item.id);
        if (!panel) continue;
        if (update && update.state === item.state && update.printed_at === item.printed_at &&
            update.participants.length === item.participants.length && item.participants.every(person =>
              update.participants.some(row => row.id === person.id && row.status === person.status))) continue;
        if (update && activeReceipt(update) && panel.querySelector('details[open]')) continue;
        changed = true;
        if (!update) {
          state.receipts = state.receipts.filter(row => row.id !== item.id);
          panel.remove();
          continue;
        }
        state.receipts[state.receipts.indexOf(item)] = update;
        if (update.state === 'checked_out') panel.remove();
        else panel.replaceWith(receiptCard(update));
      }
      if (changed) {
        receipts.hidden = receiptList.childElementCount === 0;
        renderPickupHistory(state.receipts);
      }
    } catch {
      // Keep the last confirmed status. The parent can also use Refresh.
    } finally {
      checkingReceipts = false;
    }
  }

  // Each click reads the current file under the parent's current household permissions.
  function classroomLessons(household) {
    const assigned = new Map();
    for (const child of household.participants) {
      if (child.relationship !== 'child') continue;
      for (const room of child.rooms || []) {
        if (!assigned.has(room.id)) assigned.set(room.id, { ...room, children: [] });
        assigned.get(room.id).children.push(child.first_name);
      }
    }
    const lessons = element('section', null, 'family-lessons');
    lessons.append(element('h3', 'Classroom lessons'));
    if (!assigned.size) lessons.append(element('p', 'Lessons appear here when a child has an assigned classroom.'));
    for (const room of assigned.values()) lessons.append(lessonRoom(household.id, room));
    return lessons;
  }

  function lessonRoom(home, room) {
    const panel = element('section');
    const toggle = element('button', 'Lessons for ' + room.name);
    toggle.type = 'button';
    toggle.setAttribute('aria-expanded', 'false');
    const content = element('div');
    content.hidden = true;
    const status = element('p');
    status.setAttribute('role', 'status');
    const list = element('div');
    content.append(status, list);
    panel.append(toggle, element('span', room.children.join(', ')), content);
    const base = { p_organization: tenant, p_household: home, p_room: room.id };
    const owner = userId;
    const request = generation;
    let revision = 0;
    let previewUrl;
    const clearPreview = () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      previewUrl = null;
      for (const node of list.querySelectorAll('.lesson-preview')) node.remove();
    };
    lessonCleanup.add(clearPreview);

    async function readLesson(row, download = false) {
      const current = ++revision;
      const active = () => current === revision && request === generation && !signingOut &&
        !pageHidden && panel.isConnected && userId === owner;
      status.textContent = 'Loading…';
      clearPreview();
      try {
        const { data, error } = await auth.client.rpc('classroom_checkin_parent_lessons',
          row ? { ...base, p_service_date: row.day } : base);
        const session = await auth.getSession();
        if (!active() || session?.user?.id !== owner) return;
        if (error || !data) throw error;
        status.textContent = '';
        if (!row) {
          if (!data.length) status.textContent = 'No lessons have been posted for this classroom yet.';
          for (const item of data) list.append(lessonEntry(item));
          return;
        }
        const bytes = Uint8Array.from(atob(data.contents), c => c.charCodeAt(0));
        if (download) {
          const link = element('a');
          link.download = data.filename;
          link.href = URL.createObjectURL(new Blob([bytes], { type: 'application/octet-stream' }));
          link.click();
          setTimeout(() => URL.revokeObjectURL(link.href), 10000);
          return;
        }
        const preview = element('div', null, 'lesson-preview');
        preview.tabIndex = -1;
        const close = element('button', 'Close lesson');
        close.type = 'button';
        close.addEventListener('click', () => { clearPreview(); row.view.focus(); });
        preview.append(close);
        // Never interpret an uploaded document as an HTML page or send it to an outside viewer.
        if (/\.(txt|md)$/i.test(data.filename)) {
          preview.append(element('pre', new TextDecoder().decode(bytes)));
        } else {
          const starts = (...prefix) => prefix.every((byte, index) => bytes[index] === byte);
          const type = starts(37, 80, 68, 70, 45) ? 'application/pdf' :
            starts(137,80,78,71,13,10,26,10) ? 'image/png' : starts(255,216,255) ? 'image/jpeg' : '';
          if (type) {
            const pdf = type === 'application/pdf';
            const viewer = element(pdf ? 'object' : 'img');
            previewUrl = URL.createObjectURL(new Blob([bytes], { type }));
            if (pdf) {
              viewer.type = type;
              viewer.data = previewUrl;
              viewer.setAttribute('aria-label', data.filename);
              viewer.append(element('p', 'Download the PDF to open it on this device.'));
            } else {
              viewer.src = previewUrl;
              viewer.alt = data.filename;
            }
            preview.append(viewer);
          } else preview.append(element('p', 'Download this file to open it in a compatible app.'));
        }
        row.article.append(preview);
        preview.focus();
      } catch (error) {
        if (!active()) return;
        if (error?.code === '42501') {
          list.replaceChildren();
          status.textContent = 'This lesson is unavailable.';
        } else status.textContent = 'Could not load the lesson. Please try again.';
      }
    }

    function lessonEntry(item) {
      const article = element('article', null, 'family-member');
      const day = item.service_date;
      const label = new Date(day + 'T00:00:00Z').toLocaleDateString(undefined, { dateStyle: 'full', timeZone: 'UTC' });
      const view = element('button', 'View lesson');
      const download = element('button', 'Download lesson');
      view.type = download.type = 'button';
      view.addEventListener('click', () => void readLesson({ day, article, view }));
      download.addEventListener('click', () => void readLesson({ day, article, view }, true));
      article.append(element('h4', label), element('p', item.filename), view, download);
      return article;
    }

    toggle.addEventListener('click', () => {
      revision++;
      clearPreview();
      list.replaceChildren();
      content.hidden = !content.hidden;
      toggle.setAttribute('aria-expanded', String(!content.hidden));
      if (!content.hidden) void readLesson();
    });
    return panel;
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
    locationPanel.hidden = !navigator.geolocation;
    for (const household of data.households) {
      const panel = element('section', null, 'family-household');
      panel.append(element('h2', household.name));
      if (data.sessions.length) panel.append(checkinForm(household, data.sessions, saved.get(household.id), preferredSession));
      else panel.append(element('p', 'There are no check-in sessions open right now.'));
      panel.append(classroomLessons(household));
      const editableParticipants = household.participants.filter(participant => participant.can_edit);
      if (editableParticipants.length) {
        const profiles = element('div');
        profiles.append(element('h3', 'Profiles'));
        for (const participant of editableParticipants) {
          if (!data.sessions.length && participant.allergy_review_due) {
            profiles.append(allergyReview(household, participant));
          }
          profiles.append(profileEditor(household, participant));
          profiles.append(profile.careEditor(participant.first_name + ' ' + participant.last_name, async (action, fields) => {
            const { data, error } = await auth.client.rpc('classroom_walkthrough', { p_action: action, p: {
              organization_id: tenant, household_id: household.id, person_id: participant.id, ...fields
            } });
            if (error) throw error;
            return data;
          }, participant.relationship === 'child' || Boolean(participant.assignedRooms?.size)));
        }
        panel.append(profiles);
      }
      households.append(panel);
    }
    renderReceipts(data.receipts);
  }

  const noticeAlert = element('div');
  noticeAlert.setAttribute('role', 'status');
  status.after(noticeAlert);
  let noticeSignature = null;
  let loadingNotices = null;
  async function loadNotices(request, organization) {
    if (pageHidden || signingOut || loadingNotices === request) return;
    loadingNotices = request;
    const current = () => request === generation && !signingOut && !pageHidden && state?.organization?.id === organization;
    try {
      // Even a failed poll may coincide with a change of account on a shared device.
      let result;
      try {
        result = await auth.client.rpc('classroom_account_notices', { p_organization: organization });
      } catch {
        result = null;
      }
      if (!current()) return;
      const session = await auth.getSession().catch(() => null);
      if (!current()) return;
      if (session?.user?.id !== userId) return signedOut();
      if (result?.error || !Array.isArray(result?.data)) throw new Error('Messages unavailable');
      const { data } = result;
      const signature = JSON.stringify(data);
      if (signature === noticeSignature) return;
      const entries = data.map(item => {
        const panel = element('article', null, 'family-member');
        panel.append(element('h3', item.title), element('p', item.message), element('p', dateTime.format(new Date(item.created_at))));
        return panel;
      });
      notices.hidden = !entries.length;
      noticeList.replaceChildren(...entries);
      noticeAlert.replaceChildren();
      if (entries.length) {
        const link = element('a', 'Check-in messages · Latest ' + dateTime.format(new Date(data[0].created_at)));
        link.href = '#' + notices.id;
        noticeAlert.append(link);
      }
      noticeSignature = signature;
    } catch {
      if (current()) {
        noticeSignature = null;
        noticeAlert.replaceChildren();
        notices.hidden = false;
        noticeList.replaceChildren(element('p', 'Check-in messages are temporarily unavailable.'));
      }
    } finally {
      if (loadingNotices === request) loadingNotices = null;
    }
  }

  async function load({ message, preferredSession } = {}) {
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
        let details = [];
        try {
          const rows = await rpc('member_details', {}, data.organization.id);
          if (Array.isArray(rows)) details = rows;
        } catch {
          // Keep the existing check-in form available during a preview upgrade.
        }
        let assignments = [];
        if (!details.length) try {
          const result = await auth.client.rpc('classroom_walkthrough', {
            p_action: 'family_assignments', p: { organization_id: data.organization.id }
          });
          if (Array.isArray(result.data)) assignments = result.data;
        } catch {
          // Eligibility remains available when the optional assignment lookup is offline.
        }
        for (const household of data.households) for (const participant of household.participants) {
          const detail = details.find(row => row.household_id === household.id && row.person_id === participant.id);
          if (detail) Object.assign(participant, detail);
          participant.assignedRooms = detail ? new Set(detail.rooms.map(room => room.id)) : new Set(assignments
            .filter(row => row.household_id === household.id && row.person_id === participant.id)
            .map(row => row.room_id));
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
        if (phone) void prepareArrival();
        else if (!preferredSession) void enablePreviouslyGrantedLocation(request);
      } else if (!data.organizations.length || (registration && registration.owner !== userId)) {
        resetArrival();
      }
    } catch (error) {
      if (request === generation) {
        status.textContent = statusMessage(error, 'Classroom Check-In is temporarily unavailable.');
        if (error?.code === '42501') resetArrival();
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

  function distanceMiles(position, campus) {
    const radians = degrees => degrees * Math.PI / 180;
    const latitude = radians(position.latitude);
    const campusLatitude = radians(Number(campus.latitude));
    const difference = Math.sin((latitude - campusLatitude) / 2) ** 2 + Math.cos(latitude) *
      Math.cos(campusLatitude) * Math.sin(radians(position.longitude - Number(campus.longitude)) / 2) ** 2;
    return earthRadiusMiles * 2 * Math.asin(Math.sqrt(Math.min(1, difference)));
  }

  async function checkLocation({ interaction = false, refreshSessions = false } = {}) {
    if (findingLocation || pageHidden || !state?.organization || !navigator.geolocation) return;
    const request = generation;
    const organization = state.organization;
    findingLocation = true;
    locationButton.disabled = true;
    if (interaction) locationStatus.textContent = 'Checking your location…';
    try {
      const position = await new Promise((resolve, reject) => {
        navigator.geolocation.getCurrentPosition(resolve, reject, { maximumAge: 0, timeout: 10000 });
      });
      if (request !== generation || pageHidden) return;
      locationEnabled = true;
      locationStatus.textContent = 'Nearby prompts are enabled on this page.';
      locationButton.hidden = true;
      const current = refreshSessions ? await rpc('context', {}, organization.id) : state;
      if (request !== generation || pageHidden) return;
      const nearbySessions = current.sessions.flatMap(session => {
        if (session.campus.latitude == null || session.campus.longitude == null || Date.parse(session.ends_at) <= Date.now()) return [];
        const distance = distanceMiles(position.coords, session.campus);
        return distance <= Number(session.campus.radius_miles) + 1e-9 ? [{ session, distance }] : [];
      }).sort((left, right) => left.distance - right.distance);
      if (!nearbySessions.length || !nearby.hidden) return;
      const { session } = nearbySessions[0];
      await showArrival(session, request);
    } catch {
      if (request === generation) {
        locationStatus.textContent = 'Location is unavailable. You can still start check-in here.';
        locationButton.hidden = false;
      }
    } finally {
      findingLocation = false;
      locationButton.disabled = false;
    }
  }

  async function showArrival(session, request) {
    const organization = state.organization;
    const result = await rpc('geofence_prompt', { session_id: session.id }, organization.id);
    if (!result.prompt || request !== generation || pageHidden) return;
    const button = element('button', 'Choose another session or room');
    button.type = 'button';
    button.addEventListener('click', async () => {
      await load({ preferredSession: session.id });
      households.querySelector('select[name=session]')?.focus();
    });
    const when = new Intl.DateTimeFormat(undefined, { timeStyle: 'short', timeZone: session.campus.time_zone }).format(new Date(session.starts_at));
    const minutes = Math.ceil((Date.parse(session.starts_at) - Date.now()) / 60000);
    nearby.replaceChildren(element('h3', "You're near " + organization.name),
      element('p', session.name + ' · ' + when + (minutes > 0 ? ' · Starts in ' + minutes + ' minutes' : ' · In progress')));
    for (const household of state.households) promptFamily(household, session);
    const dismiss = element('button', 'Not today');
    dismiss.type = 'button';
    dismiss.addEventListener('click', () => {
      nearby.hidden = true;
      nearby.replaceChildren();
    });
    nearby.append(button, dismiss);
    nearby.hidden = false;
    return true;
  }

  // Android transfers a private port to this page only. Never send household data or device coordinates.
  const arrivalButton = byId('arrival-toggle');
  const arrivalStatus = byId('arrival-status');
  let phone;
  let registration;
  let openAlert;
  let enabling = false;
  let arrivalVersion = 0;

  function post(type, plan) {
    phone?.postMessage(JSON.stringify({ type, plan }));
  }

  function resetArrival() {
    arrivalVersion++;
    enabling = false;
    openAlert = null;
    registration = null;
    arrivalStatus.textContent = '';
    arrivalButton.disabled = false;
    arrivalButton.textContent = 'Turn on arrival alerts';
    post('clear');
  }

  function matchesFamily(item) {
    return item && item.owner === userId && item.organization === state?.organization?.id;
  }

  async function prepareArrival() {
    if (!state?.organization || !userId || pageHidden || signingOut) return;
    locationPanel.hidden = false;
    locationButton.hidden = true;
    byId('nearby-browser').hidden = true;
    byId('arrival-alerts').hidden = false;
    if (!registration && !enabling) return;
    if (registration && !matchesFamily(registration)) return resetArrival();
    const request = generation;
    const version = ++arrivalVersion;
    const current = () => request === generation && version === arrivalVersion && !pageHidden && !signingOut;
    const organization = state.organization.id;
    try {
      const { data: sessions, error } = await auth.client.rpc('classroom_checkin_arrival_plan', { p_organization: organization });
      if (!current()) return;
      if (error || !Array.isArray(sessions)) throw error || new Error('No check-in schedule');
      if (openAlert) {
        const target = openAlert;
        openAlert = null;
        post('opened');
        const service = state.sessions.find(row => row.id === target.session);
        const available = sessions.some(row => row.id === target.session);
        if (service && available && matchesFamily(target) && await showArrival(service, request)) {
          if (!current()) return;
          nearby.scrollIntoView({ block: 'start' });
        } else if (current()) {
          locationStatus.textContent = 'This reminder is no longer available. Check the current services below.';
        }
      }
      if (!current()) return;
      post('sync', { owner: userId, organization, sessions });
      arrivalStatus.textContent = sessions.length
        ? 'Reminders cover scheduled services for the next 14 days. Open the app to refresh them.'
        : 'No upcoming reminders. Open the app when services are scheduled.';
    } catch (error) {
      if (!current()) return;
      if (error?.code === '42501') resetArrival();
      arrivalButton.disabled = false;
      arrivalStatus.textContent = 'Could not refresh reminders. Try again when connected.';
    }
  }

  arrivalButton.addEventListener('click', () => {
    if (registration) return resetArrival();
    arrivalButton.disabled = true;
    arrivalStatus.textContent = 'Checking permissions…';
    post('enable');
  });

  window.addEventListener('message', event => {
    if (event.source || event.data !== 'kids-arrival-1' || event.ports.length !== 1 || phone) return;
    phone = event.ports[0];
    phone.onmessage = message => {
      const result = JSON.parse(message.data);
      if (result.type === 'ready') {
        registration = result.owner ? result : null;
        openAlert = result.tap;
        if (!userId && !signIn.hidden) resetArrival();
        else void prepareArrival();
      } else if (result.type === 'permitted') {
        enabling = true;
        void prepareArrival();
      } else if (result.type === 'on') {
        enabling = false;
        registration = result;
        arrivalButton.disabled = false;
        arrivalButton.textContent = 'Turn off arrival alerts';
      } else if (result.type === 'off' || result.type === 'error') {
        enabling = false;
        registration = null;
        arrivalButton.disabled = false;
        arrivalButton.textContent = 'Turn on arrival alerts';
        arrivalStatus.textContent = result.detail || 'Arrival alerts are off.';
      }
    };
    post('connect');
  });

  async function enablePreviouslyGrantedLocation(request) {
    if (locationEnabled) {
      void checkLocation();
      return;
    }
    try {
      const permission = await navigator.permissions?.query({ name: 'geolocation' });
      if (permission?.state === 'granted' && request === generation) void checkLocation();
    } catch {
      // The button remains available on browsers that cannot report location permission state.
    }
  }

  tenantSelect.addEventListener('change', () => {
    resetArrival();
    tenant = tenantSelect.value || null;
    updateFamilyHubLink();
    history.replaceState(null, '', location.pathname + (tenant ? '?' + new URLSearchParams({ organization: tenant }) : ''));
    void load();
  });
  refreshButton.addEventListener('click', () => void load());
  locationButton.addEventListener('click', () => void checkLocation({ interaction: true, refreshSessions: true }));
  signOut.addEventListener('click', async () => {
    resetArrival();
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
    // The initial load verifies the account, including a cold start from a notification.
    if (event === 'INITIAL_SESSION' || signingOut || (event !== 'SIGNED_OUT' && (session?.user?.id ?? null) === userId)) return;
    resetArrival();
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
  setInterval(refreshReceiptStatus, 10000);
  setInterval(() => {
    if (state?.organization) void loadNotices(generation, state.organization.id);
  }, 15000);
  setInterval(() => {
    if (locationEnabled && !pageHidden) void checkLocation({ refreshSessions: true });
  }, 60000);
  updateFamilyHubLink();
  void load();
})();
