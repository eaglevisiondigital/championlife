(() => {
  'use strict';

  function node(tag, text, className) {
    const result = document.createElement(tag);
    if (text != null) result.textContent = text;
    if (className) result.className = className;
    return result;
  }

  const careColorFill = { red: '#ac111c', yellow: '#936b00', green: '#167040', blue: '#1658a4' };
  const careMeaning = { red: 'Severe Allergy', yellow: 'Prefer Not',
    green: 'Snack Preference', blue: 'Medical' };

  function careColors(participant) {
    // Print red first even if a previous edit saved the colors in a different order.
    if (Array.isArray(participant.colors) && participant.colors.length) {
      return Object.keys(careMeaning).filter(color => participant.colors.includes(color));
    }
    return [...(participant.allergies?.length ? ['red'] : []), ...(participant.medical_notes ? ['blue'] : [])];
  }

  function allergyDot(onLabel = false, color = 'red') {
    if (!onLabel) {
      const dot = node('span', color.toUpperCase(), 'classroom-print-dot');
      if (color !== 'red') dot.style.color = careColorFill[color];
      dot.title = careMeaning[color];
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
    label.setAttribute('y', '18');
    label.setAttribute('dominant-baseline', 'central');
    label.setAttribute('text-anchor', 'middle');
    label.setAttribute('fill', '#fff');
    label.setAttribute('font-size', color === 'red' ? '11' : '9');
    label.setAttribute('textLength', color === 'red' ? '23' : '30');
    label.setAttribute('lengthAdjust', 'spacingAndGlyphs');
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
      if (showMarker) for (const color of careColors(participant)) line.append(allergyDot(false, color));
      line.append(allergies);
      fragment.append(line);
    }
    if (participant.emergency_note) fragment.append(node('p', (printed ? 'Emergency: ' : 'Emergency note: ') + participant.emergency_note));
    if (participant.medical_notes) fragment.append(node('p', (printed ? 'Medical: ' : 'Medical notes: ') + participant.medical_notes));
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

  function dateLabel(value, context = {}, type = 'time') {
    if (!value) return '';
    const format = type === 'time' ? { hour: 'numeric', minute: '2-digit' }
      : { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' };
    return new Intl.DateTimeFormat('en-US', { ...format, timeZone: context.time_zone }).format(new Date(value));
  }

  function serviceLabel(context) {
    return context.starts_at ? dateLabel(context.starts_at, context, 'date') + ' · ' + dateLabel(context.starts_at, context) : '';
  }

  function roomBadge(name) {
    const badge = node('span', name, 'classroom-print-room');
    const palette = [
      [/nursery|infant/i, '#27a776'], [/toddler/i, '#ffb400'], [/preschool|pre[- ]?k/i, '#f37d16'],
      [/upper elementary|3\s*[-–]\s*5|level up/i, '#167040'], [/elementary|k\s*[-–]\s*2/i, '#205bd0'],
    ];
    const color = palette.find(([pattern]) => pattern.test(name))?.[1] || '#147d89';
    badge.style.backgroundColor = color;
    if (['#27a776', '#ffb400', '#f37d16'].includes(color)) badge.style.color = '#142b33';
    return badge;
  }

  function labels(receipt, tenant, printSecurityTag = false, context = {}) {
    const container = node('section', null, 'classroom-print-labels');
    container.setAttribute('aria-label', 'Check-in labels');
    const qr = receipt.scan_token && window.ClassroomCheckinQr?.image(receipt.scan_token);
    const logos = new Map(roomLogos(tenant));
    const stamp = serviceLabel(context) || dateLabel(receipt.created_at, context, 'date');
    // Only the staff print call receives room_staff and the full household receipt.
    // Never pull in another record or expose sibling care notes on a child's sticker.
    const paired = context.room_staff && receipt.security_code && receipt.household_id && receipt.participants.length === 2 &&
      receipt.participants.every(child => child.relationship === 'child' &&
        child.household_id === receipt.household_id && ['prechecked', 'checked_in'].includes(child.status));
    for (const [index, participant] of receipt.participants.entries()) {
      const sticker = node('section', null, 'classroom-print-label');
      const card = node('div', null, 'classroom-participant-label');
      const top = node('div', null, 'classroom-print-top');
      const source = logos.get(participant.label_logo);
      if (source) {
        const logo = node('img', null, 'classroom-print-room-logo');
        logo.alt = 'Room logo';
        logo.referrerPolicy = 'no-referrer';
        logo.src = source;
        top.append(logo);
      }
      top.append(node('strong', (tenant === 'champion-life' ? 'Champion Kids' : 'Kids Check-In') + ' · ' + stamp),
        node('span', 'Label ' + (index + 1) + ' of ' + receipt.participants.length));
      const heading = node('div', null, 'classroom-print-label-heading');
      const identity = node('div');
      identity.append(node('h2', participant.name));
      if (participant.age != null) identity.append(node('span', 'Age ' + participant.age, 'classroom-print-age'));
      identity.append(roomBadge(participant.room_name));
      heading.append(identity);
      const colors = careColors(participant);
      if (colors.length) {
        const markers = node('div', null, 'classroom-print-care-markers');
        for (const color of colors) markers.append(allergyDot(true, color));
        heading.append(markers);
      }
      const handoff = node('div', null, 'classroom-print-handoff');
      if (receipt.security_code) {
        const code = node('div');
        code.append(node('small', 'Parent Code'), node('strong', receipt.security_code));
        handoff.append(code);
      }
      const contact = node('div', null, 'classroom-print-contact');
      const checkedIn = dateLabel(participant.checked_in_at, context);
      contact.append(node('small', checkedIn ? 'Checked In ' + checkedIn : 'Check-In Contact'));
      if (receipt.checkin_contact_name) contact.append(node('b', receipt.checkin_contact_name));
      if (receipt.checkin_contact_phone) contact.append(node('span', receipt.checkin_contact_phone));
      if (checkedIn || receipt.checkin_contact_name || receipt.checkin_contact_phone) handoff.append(contact);
      if (qr) {
        const participantQr = qr.cloneNode(true);
        participantQr.classList.add('classroom-print-qr');
        handoff.append(participantQr);
      }
      const notes = node('div', null, 'classroom-print-notes');
      notes.append(safetyDetails(participant, true, false));
      const teacher = context.room_staff?.[participant.room_id]?.teacher;
      if (teacher) notes.append(node('p', 'Teacher: ' + teacher));
      card.append(top, heading, handoff);
      if (notes.childElementCount) card.append(notes);
      sticker.append(card);
      if (paired) {
        const sibling = receipt.participants[1 - index];
        const strip = node('aside', null, 'classroom-print-sibling');
        if (notes.textContent.length > 96 || colors.length > 2) strip.classList.add('classroom-print-sibling-inline');
        strip.setAttribute('aria-label', 'Also on this receipt');
        const details = [sibling.age != null && 'Age ' + sibling.age, sibling.room_name, 'Code ' + receipt.security_code];
        strip.append(node('strong', sibling.name.trim().split(/\s+/)[0]), node('span', details.filter(Boolean).join(' · ')));
        sticker.append(strip);
      }
      container.append(sticker);
    }
    if (printSecurityTag) {
      // Paired tablets receive only the QR token. Never expose a second credential
      // to the kiosk just to change the printed symbology.
      const barcode = window.ClassroomCheckinQr?.barcode?.(receipt.security_code);
      const scan = barcode || qr;
      if (!scan) throw new Error('This receipt has no code for the security tag.');
      const security = node('section', null, 'classroom-print-label classroom-family-label');
      const logo = node('img', null, 'classroom-print-room-logo');
      logo.src = tenant === 'champion-life' ? '/brand-assets/champion-life/kids/champion-kids-logo-crown-color.jpg'
        : '/assets/images/logo-gold.png';
      logo.alt = 'Church logo';
      scan.classList.add(barcode ? 'classroom-print-barcode' : 'classroom-print-qr');
      security.append(logo, node('p', dateLabel(context.starts_at || receipt.created_at, context, 'date')), scan);
      container.append(security);
    }
    return container;
  }

  function formatAction(at, by, context = {}) {
    if (!at) return '';
    const dateTime = new Intl.DateTimeFormat('en-US', {
      dateStyle: 'short', timeStyle: 'short', timeZone: context.time_zone
    });
    return [dateTime.format(new Date(at)), by].filter(Boolean).join(' · ');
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

  function staffLine(staff = {}) {
    return node('p', 'Teacher: ' + (staff.teacher || 'Unassigned') + ' · Helper: ' +
      (staff.helper || 'Unassigned') + ' · Check-In: ' + (staff.check_in || 'Unassigned'));
  }

  function roster(title, rows, statusName, roomStaff = {}, context = {}) {
    const container = node('section', null, 'classroom-print-roster classroom-print-full-roster');
    const rooms = groupByRoom(rows.filter(person => ['prechecked', 'checked_in', 'checked_out'].includes(person.status)));
    for (const room of rooms) {
      const section = node('section', null, 'classroom-print-roster-room');
      section.dataset.roomId = room.id;
      // Some station roles receive a reduced roster. Use only the supplied fields,
      // without looking up a birth date or copying pickup codes from a receipt.
      const showAge = room.participants.some(person => person.age != null);
      const table = rosterTable(['✓', 'Child', ...(showAge ? ['Age'] : []), 'Care Notes', 'In', 'Out']);
      if (showAge) table.classList.add('classroom-print-with-age');
      for (const participant of room.participants) {
        const row = table.tBodies[0].insertRow();
        const marked = row.insertCell();
        marked.textContent = participant.status === 'prechecked' ? '☐' : '☑\uFE0E';
        marked.setAttribute('aria-label', statusName(participant));
        const name = row.insertCell();
        name.className = 'classroom-print-roster-name';
        name.append(document.createTextNode(participant.name));
        for (const color of careColors(participant)) name.append(allergyDot(false, color));
        if (participant.allergies?.length) name.append(node('span', allergiesText(participant), 'classroom-print-inline-allergies'));
        if (showAge) row.insertCell().textContent = participant.age ?? '';
        const care = [participant.emergency_note, participant.medical_notes, participant.own_treats && 'Own treats from home'];
        row.insertCell().textContent = care.filter(Boolean).join(' · ');
        row.insertCell().textContent = dateLabel(participant.checked_in_at, context);
        row.insertCell().textContent = dateLabel(participant.checked_out_at, context);
      }
      const here = room.participants.filter(person => person.status === 'checked_in');
      const pickedUp = room.participants.filter(person => person.status === 'checked_out').length;
      const allergies = here.filter(person => careColors(person).includes('red')).length;
      section.append(node('h1', room.name + ' · Roster'), node('p', [serviceLabel(context), title].filter(Boolean).join(' · ')),
        staffLine(roomStaff[room.id]), node('span', 'Printed ' + dateLabel(new Date(), context), 'classroom-print-stamp'),
        table, node('strong', 'Expected ' + room.participants.length + ' · Here ' + here.length +
          ' · Picked Up ' + pickedUp), node('strong', 'Severe Allergies in Room ' + allergies, 'classroom-print-allergy-count'),
        node('p', 'Verify pickup in the app. Record the time and initials here. Keep family codes off this sheet.', 'classroom-print-footnote'));
      container.append(section);
    }
    if (!rooms.length) container.append(node('p', 'There are no participants for this service.'));
    return container;
  }

  function allergyRoster(title, rows, color = 'red', roomStaff = {}, context = {}) {
    const container = node('section', null, 'classroom-print-roster classroom-print-allergy-roster');
    container.style.setProperty('--list-color', careColorFill[color]);
    const rooms = groupByRoom(rows).map(room => ({
      ...room, participants: room.participants.filter(participant =>
        participant.is_child && participant.status === 'checked_in' && careColors(participant).includes(color))
    }));
    const heading = color === 'red' ? 'Allergy Master List' : careMeaning[color] + ' Master List';

    function list(selected, room) {
      const copy = node('section', null, room ? 'classroom-print-room-copy' : 'classroom-print-desk-copy');
      if (room) copy.dataset.roomId = room.id;
      const total = selected.reduce((sum, entry) => sum + entry.participants.length, 0);
      copy.append(node('h1', room ? room.name + ' · ' + careMeaning[color] : heading),
        node('p', [serviceLabel(context), title, total + (total === 1 ? ' Child' : ' Children')].filter(Boolean).join(' · ')));
      if (room) copy.append(staffLine(roomStaff[room.id]));
      copy.append(node('strong', 'Confidential · Staff Only', 'classroom-print-confidential'));
      const table = rosterTable(['Child', 'Classroom', color === 'red' ? 'Allergy' : 'Care', 'Severity / Notes']);
      for (const group of selected) {
        for (const participant of group.participants) {
          const row = table.tBodies[0].insertRow();
          row.dataset.roomId = group.id;
          const child = row.insertCell();
          child.append(allergyDot(false, color), document.createTextNode(participant.name));
          if (participant.age != null) child.append(node('small', 'Age ' + participant.age));
          row.insertCell().textContent = group.name;
          const details = color === 'blue' ? participant.medical_notes : participant.allergies?.join(', ');
          row.insertCell().textContent = details || careMeaning[color];
          row.insertCell().textContent = [careMeaning[color], participant.emergency_note,
            participant.own_treats && 'Own treats from home'].filter(Boolean).join(' · ');
        }
      }
      if (total) copy.append(table);
      else copy.append(node('p', 'No checked-in children are on this care list.'));
      copy.append(node('p', 'Printed ' + dateLabel(new Date(), context) +
        '. Keep family codes off this list. Shred it after the last service.', 'classroom-print-footnote'));
      container.append(copy);
    }
    list(rooms);
    for (const room of rooms) list([room], room);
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
