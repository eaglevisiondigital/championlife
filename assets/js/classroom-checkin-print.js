(() => {
  'use strict';

  const dateTime = new Intl.DateTimeFormat(undefined, { dateStyle: 'short', timeStyle: 'short' });

  function node(tag, text, className) {
    const result = document.createElement(tag);
    if (text != null) result.textContent = text;
    if (className) result.className = className;
    return result;
  }

  function allergyDot() {
    const dot = node('span', '●', 'classroom-print-dot');
    dot.setAttribute('aria-hidden', 'true');
    return dot;
  }

  function allergiesText(participant) {
    return participant.allergies?.length ? `Allergies: ${participant.allergies.join(', ')}` : '';
  }

  function safetyDetails(participant, printed = false) {
    const fragment = document.createDocumentFragment();
    const allergies = allergiesText(participant);
    if (allergies) {
      const line = node('p', null, printed ? 'classroom-print-allergies' : 'classroom-alert');
      line.append(allergyDot(), document.createTextNode(allergies));
      fragment.append(line);
    }
    if (participant.emergency_note) fragment.append(node('p', `Emergency note: ${participant.emergency_note}`));
    if (participant.medical_notes) fragment.append(node('p', `Medical notes: ${participant.medical_notes}`));
    if (participant.own_treats) fragment.append(node('p', 'Own treats from home'));
    return fragment;
  }

  function roomLogos(tenant) {
    const configuration = window.ClassroomCheckinTenantArtwork;
    if (!configuration || !Object.hasOwn(configuration, tenant)) return [];
    const logos = configuration[tenant]?.labelLogos;
    return Object.entries(logos || {}).filter(([key, source]) =>
      /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(key) && key.length <= 64 &&
      typeof source === 'string' && /^\/assets\/images\/(?:[a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_-]+\.(?:svg|png|webp)$/.test(source)
    );
  }

  function labels(receipt, tenant) {
    const container = node('section', null, 'classroom-print-labels');
    container.setAttribute('aria-label', 'Check-in labels');
    const qr = receipt.scan_token && window.ClassroomCheckinQr?.image(receipt.scan_token);
    const logos = new Map(roomLogos(tenant));
    for (const participant of receipt.participants) {
      const card = node('section', null, 'classroom-print-label classroom-participant-label');
      const heading = node('div', null, 'classroom-print-label-heading');
      heading.append(node('h2', participant.name));
      const source = logos.get(participant.label_logo);
      if (source) {
        const logo = node('img', null, 'classroom-print-room-logo');
        logo.alt = 'Room logo';
        logo.referrerPolicy = 'no-referrer';
        logo.src = source;
        heading.append(logo);
      }
      card.append(heading, node('p', participant.room_name));
      if (receipt.checkin_contact_name) card.append(node('p', `Check-in contact: ${receipt.checkin_contact_name}`));
      if (receipt.checkin_contact_phone) card.append(node('p', `Phone: ${receipt.checkin_contact_phone}`));
      card.append(safetyDetails(participant, true));
      if (qr) {
        const participantQr = qr.cloneNode(true);
        participantQr.classList.add('classroom-print-qr');
        card.append(participantQr);
      }
      container.append(card);
    }
    const security = node('section', null, 'classroom-print-label classroom-family-label');
    security.append(node('h2', 'Security receipt'));
    for (const participant of receipt.participants) security.append(node('p', `${participant.name} · ${participant.room_name}`));
    security.append(node('p', 'Show this code at checkout'), node('p', receipt.security_code, 'classroom-print-security'));
    if (qr) {
      qr.classList.add('classroom-print-qr');
      security.append(qr);
    }
    container.append(security);
    return container;
  }

  function formatAction(at, by) {
    return at ? [dateTime.format(new Date(at)), by].filter(Boolean).join(' · ') : '';
  }

  function roster(title, rows, statusName, allergyOnly = false) {
    const container = node('section', null, 'classroom-print-roster');
    container.append(node('h1', allergyOnly ? 'Allergy roster' : 'Classroom roster'), node('p', title));
    const table = node('table');
    const head = table.createTHead().insertRow();
    const headers = ['Participant', 'Room', 'Status', 'Allergies & care'];
    if (!allergyOnly) headers.push('Checked in', 'Checked out');
    for (const label of headers) {
      const cell = node('th', label);
      cell.scope = 'col';
      head.append(cell);
    }
    const body = table.createTBody();
    for (const participant of rows) {
      if (allergyOnly && !participant.allergies?.length) continue;
      const row = body.insertRow();
      row.insertCell().textContent = participant.name;
      row.insertCell().textContent = participant.room_name;
      row.insertCell().textContent = statusName(participant);
      row.insertCell().append(safetyDetails(participant, true));
      if (!allergyOnly) {
        row.insertCell().textContent = formatAction(participant.checked_in_at, participant.checked_in_by_name || participant.checked_in_by);
        row.insertCell().textContent = formatAction(participant.checked_out_at, participant.checked_out_by_name || participant.checked_out_by);
      }
    }
    if (body.rows.length) container.append(table);
    else container.append(node('p', allergyOnly ? 'No participants with allergies on this roster.' : 'No participants on this roster.'));
    return container;
  }

  let pending;

  function clear() {
    if (pending) pending();
  }

  async function print(content) {
    if (pending) throw new Error('Finish the open print dialog first.');
    const surface = node('div', null, 'classroom-print-surface');
    surface.append(content);
    document.body.append(surface);
    const completion = new Promise(resolve => {
      pending = () => {
        window.removeEventListener('afterprint', pending);
        pending = null;
        surface.remove();
        document.body.classList.remove('classroom-printing');
        resolve();
      };
      window.addEventListener('afterprint', pending, { once: true });
    });
    try {
      await Promise.allSettled([...content.querySelectorAll('img')]
        .filter(image => typeof image.decode === 'function')
        .map(image => image.decode().catch(() => {
          if (image.classList.contains('classroom-print-room-logo')) image.remove();
        })));
      if (!surface.isConnected) return;
      document.body.classList.add('classroom-printing');
      window.print();
      await completion;
    } finally {
      if (surface.isConnected) clear();
    }
  }

  window.ClassroomCheckinPrint = Object.freeze({ labels, roomLogos, roster, print, clear, safetyDetails, formatAction });
})();
