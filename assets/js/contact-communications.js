// Acceptance only. The server supplies staff identity, permitted channels and the complete 30-day window.
(() => {
  'use strict';
  const auth = window.ChampionLifeAuth;
  const allowedPage = () => /^\/tenants\/[a-z0-9-]+\/people\.html$/.test(location.pathname) ||
    /^\/(?:staff-people|staff-guests|staff-outreach-partners)(?:\.html)?\/?$/.test(location.pathname);
  const enabled = () => {
    const cfg = window.CHAMPION_LIFE_SUPABASE;
    const local = cfg?.tenantPreview === true && /^http:\/\/127\.0\.0\.1:[1-9]\d{0,4}$/.test(cfg.url);
    return cfg?.contactCommunicationsAcceptance === true && allowedPage() &&
      (local || cfg.url === 'https://rypmibgtfdynbxcrdtvc.supabase.co');
  };
  if (!enabled() || !auth?.client) return;

  const labels = { text: 'a text', email: 'an email', video: 'a video' };
  const dates = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });
  function el(tag, text, attrs = {}) {
    const node = document.createElement(tag);
    if (text != null) node.textContent = text;
    for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
    return node;
  }
  function button(text, click) {
    const node = el('button', text, { type: 'button' });
    node.addEventListener('click', click);
    return node;
  }
  function field(form, label, tag, attrs) {
    const wrap = el('label', label);
    const input = el(tag, null, attrs);
    wrap.append(input);
    form.append(wrap);
    return input;
  }
  function eligible(history, channel) {
    return history?.can_send === true && !!history.staff_name?.trim() &&
      Object.hasOwn(labels, channel) && Array.isArray(history.channels) && history.channels.includes(channel) &&
      (channel !== 'video' || history.video_allowed === true);
  }

  function mount(container, { org, personId, userId, name, taskId, workflowKey = 'contact-follow-up', collapsed = false }) {
    if (!enabled() || !org || !personId || !userId) return;
    const scope = { p_organization_id: org, p_person_id: personId };
    const panel = el('details', null, { class: 'contact-communications' });
    const summary = el('summary', 'Messages and history');
    if (name) summary.setAttribute('aria-label', 'Messages and history for ' + name);
    const banner = el('p', 'Acceptance only. Every send is simulated. Nothing leaves this workspace.', { class: 'cc-preview' });
    const status = el('p', '', { role: 'status' });
    const content = el('fieldset');
    panel.append(summary, banner, status, content);
    container.append(panel);
    let revision = 0;
    let saving = false;
    const current = token => enabled() && token === revision && panel.isConnected && panel.open;
    function clear() {
      revision++;
      content.replaceChildren();
      status.textContent = '';
      content.disabled = false;
      saving = false;
    }
    async function rpc(operation, args, token) {
      const session = await auth.getSession();
      if (session?.user?.id !== userId || !current(token)) throw { denied: true };
      const result = await auth.client.rpc(operation, args);
      if (result.status === 401 || result.status === 403 || result.error?.code === '42501') throw { denied: true };
      if (result.error?.code === '22023') {
        throw { invalid: true, video: result.error.message === 'Video requires the approved video channel',
          plain: result.error.message === 'Use plain text without links or media for this contact' };
      }
      if (result.error || !result.data) throw Error('Communication unavailable');
      return result.data;
    }
    function unavailable(token, error, notice = '') {
      if (!current(token)) return;
      clear();
      status.textContent = error?.denied
        ? 'Staff permission needed. Check your account and organization.'
        : [notice, 'Messages are unavailable. Check your connection and try again.'].filter(Boolean).join(' ');
      content.append(button('Refresh history', () => load()));
    }
    async function load(notice = '') {
      clear();
      const token = revision;
      status.textContent = notice || 'Loading messages…';
      try {
        const history = await rpc('contact_communication_history', scope, token);
        if (!current(token)) return;
        if (history.simulated !== true || !Array.isArray(history.entries)) throw Error('Missing simulation history');
        render(history, token);
        status.textContent = notice;
      } catch (error) { unavailable(token, error, notice); }
    }
    function render(history, token) {
      const channels = Object.keys(labels).filter(channel => eligible(history, channel));
      const tasks = Array.isArray(history.tasks) ? history.tasks.filter(task => task?.id) : [];
      const composer = el('div', null, { class: 'cc-composer' });
      const actions = el('div', null, { class: 'cc-actions' });
      const retry = el('div', null, { class: 'cc-actions' });
      const note = el('p', '', { role: 'status' });

      async function record(request) {
        if (!current(token) || saving || !eligible(history, request.p_channel)) return;
        saving = content.disabled = true;
        retry.replaceChildren();
        note.textContent = 'Recording simulation…';
        try {
          const result = await rpc('contact_communication_record', request, token);
          if (!current(token)) return;
          if (result.delivered !== false || result.simulated !== true ||
              result.entry?.status !== 'simulated' || !result.entry.staff_name ||
              result.entry.channel !== request.p_channel) throw Error('No simulation receipt');
          const notice = result.duplicate ? 'Already recorded. No duplicate created.' : 'Simulation saved. Nothing was sent.';
          await load(notice);
        } catch (error) {
          if (!current(token)) return;
          if (error?.denied) return unavailable(token, error);
          if (error?.invalid) {
            content.disabled = saving = false;
            note.textContent = error.plain ? 'Use plain text without links or media for this contact.'
              : error.video ? 'Remove the video from this message. Videos require the approved video channel.'
              : 'Review the message, workflow or task and try again.';
            return;
          }
          // Never retry an uncertain write under a fresh identity.
          content.disabled = saving = false;
          composer.replaceChildren();
          note.textContent = 'Could not confirm this simulation. Retry the same request or check history.';
          retry.append(button('Retry same request', () => record(request)));
          actions.replaceChildren();
          content.querySelectorAll('.cc-resend').forEach(node => node.remove());
        }
      }

      function compose(action, initial, source) {
        if (!current(token) || saving || !eligible(history, initial)) return;
        note.textContent = '';
        const form = el('form', null, { autocomplete: 'off' });
        const title = source ? 'Resend ' + initial : action === 'trigger' ? 'Trigger workflow'
          : action === 'resend' ? 'Resend follow-up' : 'Send ' + initial;
        form.append(el('strong', title + (name ? ' · ' + name : '')));
        let channel, workflow, task;
        if (action !== 'manual' && !source) {
          channel = field(form, 'Channel', 'select', { required: '' });
          for (const key of channels) channel.append(el('option', key, { value: key }));
          channel.value = initial;
        }
        if (action === 'trigger') {
          workflow = field(form, 'Workflow name', 'input', {
            required: '', maxlength: '80', pattern: '[a-zA-Z][a-zA-Z0-9_.\\-]{0,79}',
            title: 'Start with a letter. Use letters, numbers, dots, underscores or hyphens.'
          });
          workflow.value = workflowKey;
        }
        if (action === 'resend' && !source) {
          task = field(form, 'Open follow-up', 'select', { required: '' });
          for (const item of tasks) task.append(el('option', item.title, { value: item.id }));
          if (tasks.some(item => item.id === taskId)) task.value = taskId;
        }
        const fields = el('div');
        let subject, body;
        function messageFields() {
          const key = channel?.value || initial;
          fields.replaceChildren();
          subject = body = null;
          if (source) {
            if (source.subject) fields.append(el('strong', source.subject));
            fields.append(el('p', source.body));
            return;
          }
          if (!channels.includes('video')) fields.append(el('p', 'Use plain text without links or media for this contact.'));
          if (key === 'email') subject = field(fields, 'Subject', 'input', { maxlength: '200' });
          body = key === 'video'
            ? field(fields, 'Video link (HTTPS)', 'input', { required: '', type: 'url', pattern: 'https://\\S+', maxlength: '4000' })
            : field(fields, 'Message', 'textarea', { required: '', maxlength: '4000', rows: '3' });
          body.addEventListener('input', () => body.setCustomValidity(''));
        }
        messageFields();
        channel?.addEventListener('change', messageFields);
        const submitLabel = action === 'manual' ? initial : action === 'trigger' ? 'workflow' : 'resend';
        const submit = el('button', 'Simulate ' + submitLabel, { type: 'submit', class: 'campaign-gold' });
        const controls = el('div', null, { class: 'cc-actions' });
        controls.append(submit, button('Cancel', () => { composer.replaceChildren(); actions.firstElementChild?.focus(); }));
        form.append(fields, controls);
        form.addEventListener('submit', event => {
          event.preventDefault();
          if (!current(token) || saving || !form.isConnected) return;
          const key = channel?.value || initial;
          if (!eligible(history, key)) return;
          const value = body?.value.trim();
          if (!source && !value) {
            body.setCustomValidity('Enter a message.');
            body.reportValidity();
            return;
          }
          if (!form.reportValidity()) return;
          void record({
            ...scope, p_request_id: crypto.randomUUID(), p_action: action, p_channel: key,
            p_body: value || null, p_subject: subject?.value.trim() || null,
            p_source_id: source?.id || null, p_task_id: task?.value || null,
            p_workflow_key: workflow?.value || null
          });
        });
        composer.replaceChildren(form);
        (workflow || task || subject || body || submit).focus();
      }

      if (channels.length) {
        content.append(el('p', 'Sending as ' + history.staff_name));
        for (const key of channels) actions.append(button('Send ' + key, () => compose('manual', key)));
        actions.append(button('Trigger workflow', () => compose('trigger', channels[0])));
        if (tasks.length) actions.append(button('Resend follow-up', () => compose('resend', channels[0])));
        else if (!history.entries.length) actions.append(el('button', 'Resend', { type: 'button', disabled: '',
          title: 'No prior message or open follow-up to resend.' }));
      } else {
        const reason = history.blocked_reason === 'No current consent for an available channel'
          ? 'No channel has current consent for this contact.' : 'You can review this history only.';
        content.append(el('p', reason));
      }
      const bar = el('div', null, { class: 'cc-history' });
      bar.append(el('strong', 'Past 30 days'), button('Refresh history', () => load()));
      const timeline = el('ol');
      for (const entry of history.entries) {
        const date = new Date(entry.occurred_at);
        const item = el('li');
        const sender = entry.staff_name || 'Sender unavailable';
        const category = entry.is_workflow || ['workflow', 'trigger'].includes(entry.action) ? 'Workflow' : 'Manual';
        const description = entry.action === 'resend' ? 'resent ' : 'sent ';
        const time = Number.isFinite(date.getTime()) ? dates.format(date) : 'Time unavailable';
        const label = entry.status === 'simulated' ? 'simulated' : 'unconfirmed';
        item.append(el('small', [time, category, entry.workflow_key].filter(Boolean).join(' · ')));
        item.append(el('strong', sender + ' ' + description + labels[entry.channel] + ' (' + label + ')'));
        const hidden = entry.media_hidden === true || (entry.channel === 'video' && !eligible(history, 'video'));
        if (hidden) item.append(el('p', 'Media unavailable for this contact.'));
        else {
          if (entry.subject) item.append(el('span', entry.subject));
          if (entry.body) item.append(el('p', entry.body));
        }
        if (!hidden && entry.id && entry.status === 'simulated' && (!entry.task_id || tasks.some(task => task.id === entry.task_id)) &&
            eligible(history, entry.channel)) {
          const resend = button('Resend ' + entry.channel, () => compose('resend', entry.channel, entry));
          resend.className = 'cc-resend';
          item.append(resend);
        }
        timeline.append(item);
      }
      content.append(actions, composer, note, retry, bar, timeline);
      if (!history.entries.length) content.append(el('p', 'No messages recorded in the past 30 days.'));
    }

    panel.addEventListener('toggle', () => panel.open ? load() : clear());
    panel.open = !collapsed;
  }
  window.addEventListener('pagehide', () => {
    document.querySelectorAll('.contact-communications').forEach(panel => panel.remove());
  });
  window.ContactCommunications = Object.freeze({ mount });
})();
