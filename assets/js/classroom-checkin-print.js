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
    const colors = new Set(participant.colors || []);
    if (participant.allergies?.length && !colors.has('yellow')) colors.add('red');
    if (participant.medical_notes?.trim()) colors.add('blue');
    return [...colors];
  }

  function allergyColor(person) {
    return careColors(person).includes('red') ? 'red' : 'yellow';
  }

  function allergyDot(onLabel = false, color = 'red') {
    if (!onLabel) {
      const dot = node('span', color.toUpperCase(), 'classroom-print-dot');
      if (color !== 'red') dot.style.color = careColorFill[color];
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
      const color = allergyColor(participant);
      if (printed) line.style.setProperty('--allergy-color', careColorFill[color]);
      if (showMarker) line.append(allergyDot(false, color));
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
      const top = node('div', null, 'classroom-label-top');
      const stamp = new Date(participant.service_at || receipt.created_at);
      const zone = participant.time_zone;
      if (Number.isFinite(stamp.getTime())) {
        top.append(node('strong', stamp.toLocaleString(undefined, { timeZone: zone, weekday: 'short',
          month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })));
      }
      card.append(top);
      if (colors.length) {
        const markers = node('div', null, 'classroom-print-care-markers');
        for (const color of colors) markers.append(allergyDot(true, color));
        top.append(markers);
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
      const info = node('div', null, 'classroom-label-details');
      const room = node('div', null, 'classroom-label-room');
      room.append(node('strong', participant.room_name));
      if (participant.age_years != null) room.append(' · Age ' + participant.age_years);
      info.append(room);
      if (participant.teacher) info.append(node('p', 'Teacher: ' + participant.teacher));
      if (receipt.checkin_contact_name) {
        info.append(node('p', [receipt.checkin_contact_name, receipt.checkin_contact_phone].filter(Boolean).join(' · ')));
      }
      const checked = participant.checked_in_at;
      const time = checked && new Date(checked).toLocaleTimeString(undefined, {
        timeZone: zone, hour: 'numeric', minute: '2-digit'
      });
      info.append(node('strong', [receipt.security_code, time ? 'Checked in ' + time : null].filter(Boolean).join(' · ')));
      info.append(safetyDetails(participant, true, false));
      card.append(heading, info);
      if (qr) {
        const participantQr = qr.cloneNode(true);
        participantQr.classList.add('classroom-print-qr');
        info.prepend(participantQr);
      }
      container.append(card);
    }
    if (printSecurityTag && qr) {
      const security = node('section', null, 'classroom-print-label classroom-family-label');
      const logo = node('img', null, 'classroom-print-room-logo');
      logo.src = '/assets/images/logo-gold.png';
      logo.alt = 'Church logo';
      qr.classList.add('classroom-print-qr');
      security.append(logo, node('p', new Date(receipt.created_at).toLocaleDateString(undefined, { timeZone: receipt.participants[0]?.time_zone })), qr);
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

  function rosterStaffLine(staff = {}) {
    return node('p', `Teacher: ${staff.teacher || 'Unassigned'} · Helper: ${staff.helper || 'Unassigned'} · Check-in: ${staff.check_in || 'Unassigned'}`);
  }

  function roster(title, rows, statusName, roomStaff = {}) {
    const container = node('section', null, 'classroom-print-roster classroom-print-full-roster');
    const rooms = groupByRoom(rows);
    const printed = dateTime.format(new Date());
    const time = value => value ? new Date(value).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : '_____';
    for (const room of rooms) {
      const section = node('section', null, 'classroom-print-roster-room');
      section.dataset.roomId = room.id;
      const table = rosterTable(['Here', 'Participant', 'Age', 'Code ending', 'Status', 'Care', 'In', 'Out']);
      for (const participant of room.participants) {
        const row = table.tBodies[0].insertRow();
        row.insertCell().textContent = participant.checked_in_at ? '☑' : '☐';
        const name = row.insertCell();
        name.className = 'classroom-print-roster-name';
        const { allergies, ...care } = participant;
        if (allergies?.length) name.append(allergyDot(false, allergyColor(participant)));
        name.append(document.createTextNode(participant.name));
        if (allergies?.length) name.append(node('span', ` · ${allergiesText(participant)}`, 'classroom-print-inline-allergies'));
        row.insertCell().textContent = participant.age ?? '';
        row.insertCell().textContent = participant.code_ending || '';
        row.insertCell().textContent = statusName(participant);
        const notes = row.insertCell();
        notes.append(safetyDetails(care, true));
        if (participant.teacher_note) notes.append(node('p', participant.teacher_note));
        row.insertCell().textContent = time(participant.checked_in_at);
        row.insertCell().textContent = time(participant.checked_out_at);
      }
      const here = room.participants.filter(person => person.status === 'checked_in');
      const pickedUp = room.participants.filter(person => person.status === 'checked_out');
      const alerts = here.filter(person => person.allergies?.length || careColors(person).includes('red'));
      section.append(node('h2', room.name + ' · Classroom roster'), node('p', `${title} · Printed ${printed}`),
        rosterStaffLine(roomStaff[room.id]), table,
        node('p', `Total: ${room.participants.length} · Here: ${here.length} · Picked up: ${pickedUp.length} · Allergies here: ${alerts.length}`),
        node('p', 'Staff only. Verify the full pickup code before release. Write the time and initials when a child leaves.'));
      container.append(section);
    }
    if (!rooms.length) container.append(node('p', 'No participants on the roster yet.'));
    return container;
  }

  function careDetail(person, color) {
    if (color === 'blue') return person.medical_notes || careMeaning.blue;
    if (color === 'green') return careMeaning.green;
    return person.allergies?.join(', ') || careMeaning[color];
  }

  function allergyRoster(title, rows, color = 'red', roomStaff = {}) {
    const container = node('section', null, 'classroom-print-roster classroom-print-allergy-roster');
    const desk = node('section', null, 'classroom-print-desk-copy');
    const rooms = groupByRoom(rows).map(room => ({
      ...room, participants: room.participants.filter(person => person.is_child && careColors(person).includes(color))
    }));
    const count = rooms.reduce((total, room) => total + room.participants.length, 0);
    const heading = color.toUpperCase() + ' · ' + careMeaning[color];
    const notice = `Confidential · Staff only · Printed ${dateTime.format(new Date())} · Shred after the last service.`;
    desk.append(node('h1', heading), node('p', `${title} · Check-in desk copy · Total: ${count}`), node('p', notice));

    function roomSection(room) {
      const section = node('section', null, 'classroom-print-roster-room');
      section.dataset.roomId = room.id;
      section.append(node('h2', room.name), rosterStaffLine(roomStaff[room.id]));
      if (!room.participants.length) {
        section.append(node('p', `No children here are on the ${color} list.`));
        return section;
      }
      const table = rosterTable(['Participant', 'Age', 'Code ending', careMeaning[color], 'Emergency note', 'Own treats']);
      for (const participant of room.participants) {
        const row = table.tBodies[0].insertRow();
        row.insertCell().textContent = participant.name;
        row.insertCell().textContent = participant.age ?? '';
        row.insertCell().textContent = participant.code_ending || '';
        row.insertCell().textContent = careDetail(participant, color);
        row.insertCell().textContent = participant.emergency_note || '';
        row.insertCell().textContent = participant.own_treats ? 'Own treats from home' : '';
      }
      section.append(table);
      return section;
    }

    for (const room of rooms) if (room.participants.length) desk.append(roomSection(room));
    if (!count) desk.append(node('p', `No children here are on the ${color} list.`));
    container.append(desk);
    for (const room of rooms) {
      const copy = node('section', null, 'classroom-print-room-copy');
      copy.dataset.roomId = room.id;
      copy.append(node('h1', heading), node('p', `${title} · Classroom copy`), node('p', notice), roomSection(room));
      container.append(copy);
    }
    return container;
  }

  let pending;

  function clear() {
    if (pending) pending();
  }

  async function print(content, queue = null) {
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
      if (!queue || !content.classList.contains('classroom-print-labels')) window.addEventListener('afterprint', pending, { once: true });
    });
    try {
      await Promise.allSettled([...content.querySelectorAll('img')]
        .filter(image => typeof image.decode === 'function')
        .map(image => image.decode().catch(() => {
          if (image.classList.contains('classroom-print-room-logo')) image.remove();
        })));
      if (!surface.isConnected) return;
      if (content.classList.contains('classroom-print-labels') && [...content.children].some(label =>
          !label.querySelector('.classroom-print-qr')?.naturalWidth)) {
        throw new Error('The QR code could not be printed. Try printing again.');
      }
      document.body.classList.add('classroom-printing');
      if (queue && content.classList.contains('classroom-print-labels')) {
        try {
          if (await window.kidsPrinter('print', queue) !== true) throw new Error();
        } catch {
          throw new Error('Could not confirm submission. Check the printer queue before retrying.');
        }
        return;
      }
      window.print();
      await completion;
    } finally {
      if (surface.isConnected) clear();
    }
  }

  window.ClassroomCheckinPrint = Object.freeze({ labels, roomLogos, roster, allergyRoster, careDetail, groupByRoom, print, clear, safetyDetails, formatAction, careColors, careMeaning });
})();
