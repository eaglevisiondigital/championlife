// People and Guest Team use the same organization-scoped contact and workflow.
(() => {
  'use strict';
  const { el } = window.OutreachUI;
  const auth = window.ChampionLifeAuth;
  const fields = [
    ['first_name', 'First name', 'text', 100],
    ['last_name', 'Last name', 'text', 100],
    ['email', 'Email', 'email', 254],
    ['phone', 'Phone', 'tel', 40],
    ['street', 'Street address', 'text', 240],
    ['city', 'City', 'text', 100],
    ['state', 'State or province', 'text', 100],
    ['zip', 'ZIP or postal code', 'text', 20],
    ['birthday', 'Birthday', 'date'],
    ['notes', 'Staff notes', 'textarea', 4000]
  ];
  const time = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });
  const kinds = {
    'first-visit': 'First visit', 'second-visit': 'Second visit',
    'third-visit': 'Third visit', 'manual-follow-up': 'Follow-up'
  };
  const states = {
    pending: 'Queued', sending: 'Sending', held: 'On hold', failed: 'Failed',
    accepted: 'Accepted by provider'
  };

  function button(label, click, primary = false) {
    const node = el('button', label, { type: 'button', class: primary ? 'campaign-gold' : '' });
    node.onclick = click;
    return node;
  }

  function summary(record) {
    const details = el('dl', null, { class: 'contact-grid' });
    function entry(label, value, wide = false) {
      const group = el('div', null, { class: wide ? 'contact-wide' : '' });
      group.append(el('dt', label), el('dd', value || 'None on file'));
      details.append(group);
    }
    entry('Email', record.email);
    entry('Phone', record.phone);
    entry('Address', [record.street, record.city, record.state, record.zip].filter(Boolean).join(', '));
    entry('Birthday', record.birthday);
    if (record.tags?.length || record.can_edit_tags) entry('Tags', record.tags.map(tag => tag.name).join(', '), true);
    if (record.can_view_notes) entry('Staff notes', record.notes, true);
    return details;
  }

  function editor(record, save, cancel) {
    const form = el('form', null, { class: 'contact-grid', autocomplete: 'off', 'aria-label': 'Edit contact' });
    for (const [name, text, type, limit] of fields) {
      if (name === 'notes' && !record.can_edit_notes) continue;
      const label = el('label', text, { class: name === 'notes' ? 'contact-wide' : '' });
      const input = type === 'textarea' ? el(type, null, { name, rows: 3 }) : el('input', null, { name, type });
      if (limit) input.maxLength = limit;
      input.required = name === 'first_name' || name === 'last_name';
      if (input.required) input.pattern = '.*\\S.*';
      if (type === 'email') {
        input.pattern = '[^@\\s]+@[^@\\s]+\\.[^@\\s]+';
        input.title = 'Enter a complete email address.';
      }
      if (type === 'tel') {
        input.pattern = '(?=(?:[^0-9]*[0-9]){7,15}[^0-9]*$)\\+?[0-9 .\\(\\)\\-]+';
        input.title = 'Enter a phone number with 7 to 15 digits.';
      }
      if (name === 'birthday') input.max = new Date().toISOString().slice(0, 10);
      input.value = record[name] || '';
      label.append(input);
      form.append(label);
    }
    if (record.can_edit_tags && record.tag_options.length) {
      const tags = el('fieldset', null, { class: 'contact-wide contact-tags' });
      tags.append(el('legend', 'Tags'));
      const assigned = new Set(record.tags.map(tag => tag.id));
      for (const tag of record.tag_options) {
        const label = el('label');
        const check = el('input', null, { type: 'checkbox', name: 'tag_ids', value: tag.id });
        check.defaultChecked = assigned.has(tag.id);
        label.append(check, tag.name);
        tags.append(label);
      }
      form.append(tags);
    }
    if (record.workflow) {
      form.append(el('p', 'Changing the email or phone checks this guest’s follow-up. If the first visit email is still due, it will go to the saved address.', { class: 'contact-wide' }));
    }
    const actions = el('div', null, { class: 'contact-wide contact-buttons' });
    actions.append(el('button', 'Save changes', { type: 'submit', class: 'campaign-gold' }), button('Cancel', cancel));
    form.append(actions);
    form.onsubmit = event => {
      event.preventDefault();
      const changes = {};
      for (const [name] of fields) {
        const input = form.elements.namedItem(name);
        if (!input) continue;
        const value = input.value.trim();
        if (value === (record[name] || '')) continue;
        changes[name] = value;
      }
      const tags = Array.from(form.querySelectorAll('[name="tag_ids"]'));
      if (tags.some(tag => tag.checked !== tag.defaultChecked)) {
        changes.tag_ids = tags.filter(tag => tag.checked).map(tag => tag.value);
      }
      if (!Object.keys(changes).length) return cancel();
      save(changes);
    };
    return form;
  }

  function workflow(record, act) {
    const { task, can_email, can_text, history } = record.workflow;
    const group = el('section', null, { class: 'contact-workflow', 'aria-label': 'Guest follow-up' });
    group.append(el('h4', 'Guest follow-up'));
    if (task) group.append(el('p', task.title + ' · ' + task.status));
    const controls = el('div', null, { class: 'contact-buttons' });
    group.append(controls);
    function action(key, title, reason, prompt) {
      const node = button(title, () => {
        if (window.confirm(prompt)) act(key);
      });
      if (reason) {
        const id = 'guest-' + record.id + '-' + key;
        node.disabled = true;
        node.setAttribute('aria-describedby', id);
        group.append(el('p', reason, { id }));
      }
      controls.append(node);
    }
    action('resend', 'Resend the guest email', !record.email ? 'Add an email address to send the guest email.'
      : can_email === false && 'Check the email address before sending. It must be valid and no longer than 254 characters.',
      'Send the guest email to ' + record.email + '?');
    action('text', 'Send the follow-up text', !record.phone ? 'Add a phone number to send the follow-up text.'
      : !can_text && 'Texting requires a valid phone number and permission from this guest.',
      'Send the follow-up text to ' + record.phone + '?');
    action('restart', 'Restart the workflow', null,
      'Restart follow-up and notify the guest team? This will not repeat a guest email that was already sent.');
    group.append(el('h4', 'Message history'));
    if (!history.length) group.append(el('p', 'No messages yet.'));
    else {
      const list = el('ul', null, { class: 'contact-history' });
      for (const row of history) {
        const item = el('li');
        const what = row.recipient === 'staff' ? 'Staff notice' : row.channel === 'sms' ? 'Guest text' : 'Guest email';
        const date = row.accepted_at || row.created_at;
        const when = row.accepted_at || row.state === 'pending' ? '' : 'Queued ';
        const subject = row.recipient === 'staff' && row.title ? row.title : kinds[row.kind];
        item.append(el('strong', [what, subject, row.destination].filter(Boolean).join(' · ')),
          el('span', states[row.state] || row.state),
          el('time', when + time.format(new Date(date)), { datetime: date }));
        list.append(item);
      }
      group.append(list);
    }
    return group;
  }

  function mount(host, { org, person, actor, onRecord, onDenied }) {
    const params = { p_org: org, p_person: person };
    const message = el('p', '', { role: 'status', tabindex: '-1' });
    const body = el('div');
    const refresh = () => request('staff_contact_record', {}, 'Contact refreshed.');
    host.classList.add('staff-contact-editor');
    host.append(message, body);
    let busy = false;
    let record;
    const requests = new Map();

    function show() {
      const controls = el('div', null, { class: 'contact-buttons' });
      if (record.can_edit) controls.append(button('Edit contact', edit, true));
      controls.append(button('Refresh contact', refresh));
      body.replaceChildren(controls, summary(record));
      if (record.workflow) body.append(workflow(record, action => {
        // Reuse the request ID after an uncertain response until the record is reloaded.
        if (!requests.has(action)) requests.set(action, crypto.randomUUID());
        request('staff_guest_action', {
          p_action: action, p_request_id: requests.get(action), p_version: record.version
        }, action === 'restart' ? 'Workflow checked.' : 'Request saved. Check message history for the latest status.');
      }));
    }

    function edit() {
      message.textContent = '';
      const form = editor(record, changes => {
        request('staff_contact_save', { p_changes: changes, p_version: record.version }, 'Contact saved.');
      }, () => {
        message.textContent = '';
        show();
        body.querySelector('button').focus();
      });
      body.replaceChildren(form);
      form.querySelector('input').focus();
    }

    async function request(name, args, success) {
      if (busy || !host.isConnected) return;
      busy = true;
      const loading = name === 'staff_contact_record';
      const buttons = body.querySelectorAll('button:enabled, input:enabled, textarea:enabled');
      for (const control of buttons) control.disabled = true;
      message.textContent = loading ? 'Loading contact…' : 'Saving…';
      try {
        const before = await auth.getUser();
        if (!host.isConnected) return;
        if (before?.id !== actor) return onDenied(401);
        const { data, error, status } = await auth.client.rpc(name, { ...params, ...args });
        if (!host.isConnected) return;
        if (status === 401 || status === 403 || error?.code === '42501') return onDenied(status === 401 ? 401 : 403);
        if (error || data?.id !== person || !data.version) throw error || Error('Invalid record');
        const after = await auth.getUser();
        if (!host.isConnected) return;
        if (after?.id !== actor) return onDenied(401);
        const first = !record;
        record = data;
        requests.clear();
        show();
        onRecord(record, first);
        message.textContent = success;
        if (success) message.focus();
      } catch (error) {
        if (!host.isConnected) return;
        if (error.code === '40001') {
          message.textContent = 'This contact changed. Refresh the contact and review the latest details before trying again.';
          body.replaceChildren(button('Refresh contact', refresh));
        } else if (error.code === '55P03') {
          message.textContent = 'A message is being sent. Try saving again in a moment.';
        } else if (error.code === '22023' || error.code === '23514') {
          message.textContent = 'Check the contact details and try again.';
        } else if (loading) {
          message.textContent = 'Could not load this contact.';
          body.replaceChildren(button('Refresh contact', refresh));
        } else {
          message.textContent = 'Could not confirm this change. Review the record before trying again.';
        }
        if (success) message.focus();
      } finally {
        busy = false;
        for (const control of buttons) control.disabled = false;
      }
    }
    return request('staff_contact_record', {}, '');
  }
  window.StaffContactEditor = { mount };
})();
