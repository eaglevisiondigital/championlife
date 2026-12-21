// Shared, read-only presentation for People and campaign decisions.
(() => {
  'use strict';
  const { el } = window.OutreachUI;
  const dates = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium' });
  const words = value => String(value || '').replaceAll('_', ' ').replace(/^./, c => c.toUpperCase());
  const dateLabel = (label, value) => {
    if (!value) return '';
    const date = new Date(/^\d{4}-\d{2}-\d{2}$/.test(value) ? value + 'T12:00:00' : value);
    return Number.isFinite(date.getTime()) ? label + ' ' + dates.format(date) : '';
  };
  function phoneLabel(phone) {
    const digits = phone.replace(/[\s().-]/g, '');
    const parts = digits.match(/^(?:\+?1)?(\d{3})(\d{3})(\d{4})$/);
    return parts ? '(' + parts[1] + ') ' + parts[2] + '-' + parts[3] : phone;
  }
  function list(nameLabel, statusLabel) {
    const group = el('div', null, { class: 'staff-contacts' });
    const heading = el('div', null, { class: 'staff-contact-head', 'aria-hidden': 'true' });
    for (const text of [nameLabel, 'Contact', statusLabel, 'Action']) heading.append(el('span', text));
    const rows = el('ul', null, { role: 'list' });
    group.append(heading, rows);
    return { group, rows, statusLabel };
  }
  function row(person, { name, subtitle, level, status, statusLabel, date }) {
    const item = el('li', null, { class: 'staff-contact' });
    const profile = el('div', null, { class: 'staff-contact-name' });
    profile.append(el(level, name));
    if (subtitle) profile.append(el('span', subtitle));
    const contact = el('div', null, { class: 'staff-contact-links' });
    const phone = person.phone?.trim();
    const email = person.email?.trim();
    const number = phone?.replace(/[^+\d]/g, '');
    const tel = number && /^\+?\d+$/.test(number) ? 'tel:' + number : '';
    const mail = email && 'mailto:' + encodeURIComponent(email).replace('%40', '@');
    if (phone) contact.append(tel ? el('a', phoneLabel(phone), { href: tel }) : el('span', phone));
    if (mail) contact.append(el('a', email, { href: mail }));
    if (!contact.childNodes.length) contact.textContent = 'No contact details';
    const progress = el('div', null, { class: 'staff-contact-progress', role: 'group', 'aria-label': statusLabel });
    const state = el('strong', status);
    progress.append(state);
    if (date) progress.append(el('span', date));
    item.append(profile, contact, progress);
    return { item, profile, state, progress, mail, tel };
  }
  function people(contacts, review, loadTasks) {
    const { group, rows, statusLabel } = list('Person', loadTasks ? 'Latest follow-up' : 'Portal account');
    const states = new Map();
    for (const p of contacts) {
      const contact = row(p, {
        name: [p.first_name, p.last_name].filter(Boolean).join(' ') || 'Contact',
        level: 'h2', subtitle: (p.relationships || []).map(words).join(', '),
        status: loadTasks ? 'Checking…' : (p.portal_active ? 'Active' : 'Not active'),
        statusLabel, date: dateLabel('Contact updated', p.updated_at)
      });
      const action = review(p);
      contact.profile.firstChild.id = 'staff-contact-name-' + rows.childElementCount;
      action.setAttribute('aria-describedby', contact.profile.firstChild.id);
      action.setAttribute('aria-label', action.textContent);
      action.textContent = 'Follow up';
      contact.item.append(action);
      states.set(p.id, contact.state);
      rows.append(contact.item);
    }
    // Update only the nodes created for this list. A navigation or sign-out detaches them.
    if (loadTasks) loadTasks().catch(() => null).then(tasks => {
      if (!group.isConnected) return;
      const latest = new Map();
      for (const task of tasks || []) {
        if (!latest.has(task.person_id)) latest.set(task.person_id, task.status);
      }
      const labels = { open: 'In progress', completed: 'Completed', canceled: 'Canceled' };
      for (const [id, state] of states) {
        if (!tasks) state.textContent = 'Status unavailable';
        else state.textContent = latest.has(id) ? (labels[latest.get(id)] || 'Status unavailable') : 'Not started';
      }
    });
    return group;
  }
  function decisions(signups, labels, total) {
    const { group, rows, statusLabel } = list('Decision', 'Discipleship');
    for (const d of signups) {
      const name = d.name || 'Decision';
      const contact = row(d, {
        name, level: 'h3', subtitle: labels[d.decision] || words(d.decision),
        status: d.completed ? 'Completed' : d.started ? 'In progress' : 'Not started',
        statusLabel, date: dateLabel('Signed up', d.created_at)
      });
      if (d.started || d.completed) {
        const lesson = d.current_lesson && !d.completed ? ' · Lesson ' + d.current_lesson : '';
        contact.progress.append(el('span', (d.lessons_completed || 0) + ' of ' + total + ' complete' + lesson));
      }
      if (d.prayer_request) {
        const details = el('details');
        details.append(el('summary', 'Prayer request'), el('p', d.prayer_request));
        contact.profile.append(details);
      }
      const href = contact.mail || contact.tel;
      contact.item.append(href ? el('a', 'Follow up', {
        href, class: 'campaign-button', 'aria-label': 'Follow up with ' + name + (contact.mail ? ' by email' : ' by phone')
      }) : el('span', 'No phone or email'));
      rows.append(contact.item);
    }
    return group;
  }
  window.StaffContactRows = { people, decisions };
})();
