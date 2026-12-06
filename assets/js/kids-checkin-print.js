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
    const dot = node('span', '●', 'kids-print-dot');
    dot.setAttribute('aria-hidden', 'true');
    return dot;
  }

  function allergiesText(child) {
    return child.allergies?.length ? `Allergies: ${child.allergies.join(', ')}` : '';
  }

  function safetyDetails(child, printed = false) {
    const fragment = document.createDocumentFragment();
    const allergies = allergiesText(child);
    if (allergies) {
      const line = node('p', null, printed ? 'kids-print-allergies' : 'kids-alert');
      line.append(allergyDot(), document.createTextNode(allergies));
      fragment.append(line);
    }
    if (child.emergency_note) fragment.append(node('p', `Emergency note: ${child.emergency_note}`));
    if (child.medical_notes) fragment.append(node('p', `Medical notes: ${child.medical_notes}`));
    if (child.own_treats) fragment.append(node('p', 'Own treats from home'));
    return fragment;
  }

  function roomLogos(tenant) {
    const configuration = window.KidsCheckinRoomConfiguration;
    if (!configuration || !Object.hasOwn(configuration, tenant)) return [];
    const logos = configuration[tenant]?.labelLogos;
    return Object.entries(logos || {}).filter(([key, source]) =>
      /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(key) && key.length <= 64 &&
      typeof source === 'string' && /^\/assets\/images\/(?:[a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_-]+\.(?:svg|png|webp)$/.test(source)
    );
  }

  function labels(receipt, tenant) {
    const container = node('section', null, 'kids-print-labels');
    container.setAttribute('aria-label', 'Check-in labels');
    const qr = receipt.scan_token && window.KidsCheckinQr?.image(receipt.scan_token);
    const logos = new Map(roomLogos(tenant));
    for (const child of receipt.children) {
      const card = node('section', null, 'kids-print-label kids-child-label');
      const heading = node('div', null, 'kids-print-label-heading');
      heading.append(node('h2', child.name));
      const source = logos.get(child.label_logo);
      if (source) {
        const logo = node('img', null, 'kids-print-room-logo');
        logo.alt = 'Room logo';
        logo.referrerPolicy = 'no-referrer';
        logo.src = source;
        heading.append(logo);
      }
      card.append(heading, node('p', child.room_name));
      card.append(node('p', `Guardian: ${receipt.guardian_name}`));
      if (receipt.guardian_phone) card.append(node('p', `Phone: ${receipt.guardian_phone}`));
      card.append(safetyDetails(child, true));
      if (qr) {
        const childQr = qr.cloneNode(true);
        childQr.classList.add('kids-print-qr');
        card.append(childQr);
      }
      container.append(card);
    }
    const security = node('section', null, 'kids-print-label kids-parent-label');
    security.append(node('h2', 'Security receipt'));
    for (const child of receipt.children) security.append(node('p', `${child.name} · ${child.room_name}`));
    security.append(node('p', 'Show this code at pickup'), node('p', receipt.security_code, 'kids-print-security'));
    if (qr) {
      qr.classList.add('kids-print-qr');
      security.append(qr);
    }
    container.append(security);
    return container;
  }

  function formatAction(at, by) {
    return at ? [dateTime.format(new Date(at)), by].filter(Boolean).join(' · ') : '';
  }

  function roster(title, rows, statusName, allergyOnly = false) {
    const container = node('section', null, 'kids-print-roster');
    container.append(node('h1', allergyOnly ? 'Allergy roster' : 'Classroom roster'), node('p', title));
    const table = node('table');
    const head = table.createTHead().insertRow();
    const headers = ['Child', 'Room', 'Status', 'Allergies & care'];
    if (!allergyOnly) headers.push('Checked in', 'Checked out');
    for (const label of headers) {
      const cell = node('th', label);
      cell.scope = 'col';
      head.append(cell);
    }
    const body = table.createTBody();
    for (const child of rows) {
      if (allergyOnly && !child.allergies?.length) continue;
      const row = body.insertRow();
      row.insertCell().textContent = child.name;
      row.insertCell().textContent = child.room_name;
      row.insertCell().textContent = statusName(child);
      row.insertCell().append(safetyDetails(child, true));
      if (!allergyOnly) {
        row.insertCell().textContent = formatAction(child.checked_in_at, child.checked_in_by_name || child.checked_in_by);
        row.insertCell().textContent = formatAction(child.checked_out_at, child.checked_out_by_name || child.checked_out_by);
      }
    }
    if (body.rows.length) container.append(table);
    else container.append(node('p', allergyOnly ? 'No children with allergies on this roster.' : 'No children on this roster.'));
    return container;
  }

  let pending;

  function clear() {
    if (pending) pending();
  }

  async function print(content) {
    if (pending) throw new Error('Finish the open print dialog first.');
    const surface = node('div', null, 'kids-print-surface');
    surface.append(content);
    document.body.append(surface);
    const completion = new Promise(resolve => {
      pending = () => {
        window.removeEventListener('afterprint', pending);
        pending = null;
        surface.remove();
        document.body.classList.remove('kids-printing');
        resolve();
      };
      window.addEventListener('afterprint', pending, { once: true });
    });
    try {
      await Promise.allSettled([...content.querySelectorAll('img')]
        .filter(image => typeof image.decode === 'function')
        .map(image => image.decode().catch(() => {
          if (image.classList.contains('kids-print-room-logo')) image.remove();
        })));
      if (!surface.isConnected) return;
      document.body.classList.add('kids-printing');
      window.print();
      await completion;
    } finally {
      if (surface.isConnected) clear();
    }
  }

  window.KidsCheckinPrint = Object.freeze({ labels, roomLogos, roster, print, clear, safetyDetails, formatAction });
})();
