(() => {
  'use strict';

  const dateTime = new Intl.DateTimeFormat(undefined, { dateStyle: 'short', timeStyle: 'short' });

  function node(tag, text, className) {
    const result = document.createElement(tag);
    if (text != null) result.textContent = text;
    if (className) result.className = className;
    return result;
  }

  const careColorFill = { red: '#ac111c', yellow: '#936b00', green: '#167040', blue: '#1658a4' };
  const careMeaning = { red: 'Severe allergy', yellow: 'Milder allergy · avoid when possible',
    green: 'Snack preference', blue: 'Medical condition' };

  function careColors(participant) {
    if (Array.isArray(participant.colors)) return participant.colors;
    return [...(participant.allergies?.length ? ['red'] : []), ...(participant.medical_notes ? ['blue'] : [])];
  }

  function allergyDot(onLabel = false, color = 'red') {
    if (!onLabel) {
      const dot = node('span', color.toUpperCase(), 'classroom-print-dot');
      dot.style.color = careColorFill[color];
      dot.setAttribute('aria-hidden', 'true');
      return dot;
    }
    const svgNamespace = 'http://www.w3.org/2000/svg';
    const dot = document.createElementNS(svgNamespace, 'svg');
    dot.classList.add('classroom-print-dot', 'classroom-print-label-dot');
    dot.setAttribute('viewBox', '0 0 36 36');
    dot.setAttribute('aria-hidden', 'true');
    const circle = document.createElementNS(svgNamespace, 'circle');
    circle.setAttribute('cx', '18');
    circle.setAttribute('cy', '18');
    circle.setAttribute('r', '18');
    circle.setAttribute('fill', careColorFill[color]);
    const label = document.createElementNS(svgNamespace, 'text');
    label.setAttribute('x', '18');
    label.setAttribute('y', '21');
    label.setAttribute('text-anchor', 'middle');
    label.setAttribute('fill', '#fff');
    label.setAttribute('font-size', color === 'yellow' ? '7' : '8');
    label.setAttribute('font-weight', '800');
    label.textContent = color.toUpperCase();
    dot.append(circle, label);
    return dot;
  }

  function allergiesText(participant) {
    return participant.allergies?.length ? `Allergies: ${participant.allergies.join(', ')}` : '';
  }

  function safetyDetails(participant, printed = false, showMarker = true) {
    const fragment = document.createDocumentFragment();
    const allergies = allergiesText(participant);
    if (allergies) {
      const line = node('p', null, printed ? 'classroom-print-allergies' : 'classroom-alert');
      if (showMarker) line.append(allergyDot());
      line.append(allergies);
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

  function labels(receipt, tenant, printSecurityTag = false) {
    const container = node('section', null, 'classroom-print-labels');
    container.setAttribute('aria-label', 'Check-in labels');
    const qr = receipt.scan_token && window.ClassroomCheckinQr?.image(receipt.scan_token);
    const logos = new Map(roomLogos(tenant));
    for (const participant of receipt.participants) {
      const card = node('section', null, 'classroom-print-label classroom-participant-label');
      const colors = careColors(participant);
      if (colors.length) {
        const markers = node('div', null, 'classroom-print-care-markers');
        for (const color of colors) markers.append(allergyDot(true, color));
        card.append(markers);
      }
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
      card.append(safetyDetails(participant, true, false));
      for (const color of colors) card.append(node('p', color.toUpperCase() + ' · ' + careMeaning[color]));
      if (qr) {
        const participantQr = qr.cloneNode(true);
        participantQr.classList.add('classroom-print-qr');
        card.append(participantQr);
      }
      container.append(card);
    }
    if (printSecurityTag && qr) {
      const security = node('section', null, 'classroom-print-label classroom-family-label');
      const logo = node('img', null, 'classroom-print-room-logo');
      logo.src = '/assets/images/logo-gold.png';
      logo.alt = 'Church logo';
      qr.classList.add('classroom-print-qr');
      security.append(logo, node('p', new Date(receipt.created_at).toLocaleDateString()), qr);
      container.append(security);
    }
    return container;
  }

  function formatAction(at, by) {
    return at ? [dateTime.format(new Date(at)), by].filter(Boolean).join(' · ') : '';
  }

  function groupByRoom(rows) {
    const rooms = new Map();
    for (const participant of rows) {
      if (!rooms.has(participant.room_id)) rooms.set(participant.room_id, {
        id: participant.room_id, name: participant.room_name, participants: []
      });
      rooms.get(participant.room_id).participants.push(participant);
    }
    return [...rooms.values()];
  }

  function rosterTable(headers) {
    const table = node('table');
    const head = table.createTHead().insertRow();
    for (const label of headers) {
      const cell = node('th', label);
      cell.scope = 'col';
      head.append(cell);
    }
    table.createTBody();
    return table;
  }

  function roster(title, rows, statusName, roomStaff = {}) {
    const container = node('section', null, 'classroom-print-roster classroom-print-full-roster');
    container.append(node('h1', 'Classroom roster'), node('p', title));
    const rooms = groupByRoom(rows.filter(participant => participant.status === 'checked_in'));
    for (const room of rooms) {
      const section = node('section', null, 'classroom-print-roster-room');
      section.dataset.roomId = room.id;
      const table = rosterTable(['Participant', 'Status', 'Care', 'Checked in']);
      for (const participant of room.participants) {
        const row = table.tBodies[0].insertRow();
        const name = row.insertCell();
        name.className = 'classroom-print-roster-name';
        const { allergies, ...care } = participant;
        if (allergies?.length) name.append(allergyDot());
        name.append(document.createTextNode(participant.name));
        if (allergies?.length) name.append(node('span', ` · ${allergiesText(participant)}`, 'classroom-print-inline-allergies'));
        row.insertCell().textContent = statusName(participant);
        row.insertCell().append(safetyDetails(care, true));
        row.insertCell().textContent = formatAction(participant.checked_in_at, participant.checked_in_by_name || participant.checked_in_by);
      }
      const staff = roomStaff[room.id] || {};
      section.append(node('h2', room.name), node('p',
        `Teacher: ${staff.teacher || 'Unassigned'} · Helper: ${staff.helper || 'Unassigned'} · Check-in: ${staff.check_in || '—'}`), table);
      container.append(section);
    }
    if (!rooms.length) container.append(node('p', 'No participants are checked in.'));
    return container;
  }

  function allergyRoster(title, rows, color = 'red', roomStaff = {}) {
    const container = node('section', null, 'classroom-print-roster classroom-print-allergy-roster');
    const desk = node('section', null, 'classroom-print-desk-copy');
    desk.append(node('h1', color.toUpperCase() + ' · ' + careMeaning[color]), node('p', `${title} · Check-in desk copy`));
    const rooms = groupByRoom(rows).map(room => ({
      ...room, participants: room.participants.filter(participant => participant.is_child && careColors(participant).includes(color))
    }));
    const allergyRooms = rooms.filter(room => room.participants.length);

    function roomSection(room) {
      const section = node('section', null, 'classroom-print-roster-room');
      section.dataset.roomId = room.id;
      const staff = roomStaff[room.id] || {};
      section.append(node('h2', room.name), node('p',
        `Teacher: ${staff.teacher || 'Unassigned'} · Helper: ${staff.helper || 'Unassigned'} · Check-in: ${staff.check_in || '—'}`));
      if (!room.participants.length) {
        section.append(node('p', 'No checked-in participants have allergies on file.'));
        return section;
      }
      const table = rosterTable(['Participant', 'Allergies', 'Emergency note', 'Own treats']);
      for (const participant of room.participants) {
        const row = table.tBodies[0].insertRow();
        row.insertCell().textContent = participant.name;
        row.insertCell().textContent = participant.allergies?.join(', ') || participant.medical_notes || '—';
        row.insertCell().textContent = participant.emergency_note || '';
        row.insertCell().textContent = participant.own_treats ? 'Own treats from home' : '';
      }
      section.append(table);
      return section;
    }

    for (const room of allergyRooms) desk.append(roomSection(room));
    if (!allergyRooms.length) desk.append(node('p', 'No checked-in participants have allergies on file.'));
    container.append(desk);
    for (const room of rooms) {
      const copy = node('section', null, 'classroom-print-room-copy');
      copy.dataset.roomId = room.id;
      copy.append(node('h1', color.toUpperCase() + ' · ' + careMeaning[color]), node('p', `${title} · Classroom copy`), roomSection(room));
      container.append(copy);
    }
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

  window.ClassroomCheckinPrint = Object.freeze({ labels, roomLogos, roster, allergyRoster, groupByRoom, print, clear, safetyDetails, formatAction, careColors, careMeaning });
})();
