(async () => {
  'use strict';

  const app = document.getElementById('prechecklist-app');
  const cfg = window.CHAMPION_LIFE_SUPABASE;
  const { el } = window.OutreachUI;
  const { title, content, publicPath } = window.OutreachPrechecklist;
  const slug = new URLSearchParams(location.search).get('campaign');
  const unavailable = 'This form is unavailable. Contact your outreach coordinator for the campaign link.';

  function panel(label) {
    const section = el('fieldset', null, { class: 'prechecklist-panel' });
    const legend = el('legend', label);
    legend.append(el('span', '*', { class: 'prechecklist-required', 'aria-label': 'required' }));
    section.append(legend);
    return section;
  }

  function addChoices(section, options, name, type) {
    const group = el('div');
    section.append(group);
    return options.map(({ key, label }) => {
      const choice = el('label', null, { class: 'prechecklist-choice' });
      const input = el('input', null, { type, name, value: key });
      input.required = type === 'radio';
      choice.append(input, el('span', label));
      group.append(choice);
      return input;
    });
  }

  function quantityPanel(group, name) {
    const section = panel(group.legend);
    section.append(el('p', group.instructions, { class: 'prechecklist-instruction' }));
    if (group.subheading) section.append(el('h2', group.subheading));
    const grid = el('div', null, { class: 'prechecklist-quantities' });
    group.fields.forEach(({ key, label }) => {
      const fieldLabel = el('label', label);
      fieldLabel.append(el('input', null, { type: 'text', name: `${name}.${key}`, required: '', maxlength: '100', pattern: '.*\\S.*' }));
      grid.append(fieldLabel);
    });
    section.append(grid);
    if (group.note) section.append(el('p', group.note, { class: 'prechecklist-note' }));
    return section;
  }

  function showConfirmation() {
    const heading = el('h2', 'Thank You!', { tabindex: '-1' });
    const receipt = el('section', null, { class: 'campaign-panel prechecklist-confirmation' });
    receipt.append(heading, el('p', 'Your submission has been received.'));
    app.replaceChildren(receipt);
    heading.focus();
  }

  function mount(config) {
    const copy = content(config);
    const intro = document.getElementById('prechecklist-intro');
    document.title = title(config);
    document.getElementById('prechecklist-title').textContent = document.title;
    intro.textContent = copy.intro;
    intro.hidden = false;

    const form = el('form', null, { class: 'prechecklist-form', id: 'outreach-prechecklist-form', method: 'post', autocomplete: 'off' });
    const fields = el('fieldset', null, { class: 'prechecklist-fields' });
    const responsibilities = panel(copy.responsibilities.legend);
    const checkboxes = addChoices(responsibilities, copy.responsibilities.options, 'responsibilities', 'checkbox');
    function validateResponsibilities() {
      const isChecked = checkboxes.some(input => input.checked);
      checkboxes[0].setCustomValidity(isChecked ? '' : 'Select at least one host church responsibility.');
    }
    responsibilities.addEventListener('change', validateResponsibilities);
    validateResponsibilities();

    const demographics = panel(copy.demographics.legend);
    addChoices(demographics, copy.demographics.options, 'demographics', 'radio');
    fields.append(responsibilities, quantityPanel(copy.workers, 'workers'), demographics, quantityPanel(copy.supplies, 'supplies'));

    const actions = el('div', null, { class: 'prechecklist-panel prechecklist-actions' });
    const challenge = el('div');
    const securityStatus = el('p', 'Loading the security check…', { class: 'prechecklist-status', role: 'status' });
    const status = el('p', '', { class: 'prechecklist-status', role: 'status' });
    const submit = el('button', 'Submit', { type: 'submit', class: 'campaign-gold' });
    actions.append(challenge, securityStatus, submit, status);
    form.append(fields, actions);

    let token = '';
    let widget;
    let busy = false;
    let pendingSubmission;
    const failedSecurity = 'The security check could not load. Reload this page and try again.';
    const uncertain = 'We could not confirm whether your submission was saved. Keep this page open, complete a fresh security check, and submit again to confirm the same response.';

    form.addEventListener('submit', async event => {
      event.preventDefault();
      if (busy) return;
      if (!token) {
        if (widget !== undefined) securityStatus.textContent = 'Complete the security check before submitting.';
        return;
      }

      const data = new FormData(form);
      const quantities = (group, name) => Object.fromEntries(group.fields.map(({ key }) => [key, data.get(`${name}.${key}`).trim()]));
      const submission = pendingSubmission || {
        slug,
        request_key: crypto.randomUUID(),
        payload: {
          responsibilities: data.getAll('responsibilities'),
          workers: quantities(copy.workers, 'workers'),
          demographics: data.get('demographics'),
          supplies: quantities(copy.supplies, 'supplies')
        }
      };

      busy = true;
      fields.disabled = true;
      submit.disabled = true;
      status.textContent = 'Saving your submission…';
      try {
        const response = await fetch(`${cfg.url}/functions/v1/outreach-prechecklist-submit`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ...submission, turnstile_token: token }),
          signal: AbortSignal.timeout(35000)
        });
        const result = await response.json();
        if (response.ok && result?.accepted === true) {
          showConfirmation();
          window.turnstile.remove(widget);
        } else if (result?.accepted === false && response.status === 409) {
          const reload = el('a', 'Reload the form', { href: publicPath(slug) });
          status.replaceChildren('A different response was already saved for this attempt. ', reload, ' before submitting again.');
          actions.replaceChildren(status);
          reload.focus();
          window.turnstile.remove(widget);
        } else if (result?.accepted === false && response.status >= 400 && response.status < 500) {
          const message = response.status === 429 ? 'Wait a minute before trying again.' :
            'Check your answers and complete a fresh security check before trying again.';
          status.textContent = pendingSubmission ? `${message} Keep this page open to confirm the same response.` : message;
        } else {
          pendingSubmission = submission;
          status.textContent = uncertain;
        }
      } catch {
        pendingSubmission = submission;
        status.textContent = uncertain;
      } finally {
        busy = false;
        token = '';
        if (submit.isConnected) {
          fields.disabled = !!pendingSubmission;
          submit.disabled = false;
          if (widget !== undefined) {
            securityStatus.textContent = 'Complete the security check before submitting.';
            try { window.turnstile.reset(widget); }
            catch { securityStatus.textContent = failedSecurity; }
          }
        }
      }
    });
    app.replaceChildren(form);

    if (!cfg.outreachSiteKey) {
      securityStatus.textContent = 'Submissions are temporarily unavailable. Contact your outreach coordinator for help.';
      submit.disabled = true;
      return;
    }
    window.outreachPrechecklistTurnstileReady = () => {
      try {
        widget = window.turnstile.render(challenge, {
          sitekey: cfg.outreachSiteKey,
          size: 'compact',
          action: 'outreach-prechecklist',
          callback: value => { token = value; securityStatus.textContent = ''; },
          'expired-callback': () => { token = ''; securityStatus.textContent = 'Complete the security check again.'; },
          'error-callback': () => { token = ''; securityStatus.textContent = failedSecurity; }
        });
        if (!token) securityStatus.textContent = 'Complete the security check before submitting.';
      } catch {
        securityStatus.textContent = failedSecurity;
      }
    };
    const script = document.createElement('script');
    script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit&onload=outreachPrechecklistTurnstileReady';
    script.async = true;
    script.onerror = () => { securityStatus.textContent = failedSecurity; };
    document.head.append(script);
  }

  try {
    if (!cfg?.url || !cfg.publishableKey || !/^[a-z0-9-]{1,100}$/.test(slug || '')) throw Error(unavailable);
    const client = window.supabase.createClient(cfg.url, cfg.publishableKey, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false }
    });
    const { data, error } = await client.rpc('outreach_prechecklist_config', { p_slug: slug });
    const keys = ['host_church_name', 'city', 'coordinator_name', 'coordinator_email'];
    if (error || data?.slug !== slug || !keys.every(key => typeof data[key] === 'string' && data[key].trim())) throw Error(unavailable);
    mount(data);
  } catch {
    app.replaceChildren(el('p', unavailable, { class: 'campaign-panel', role: 'alert' }));
  }
})();
