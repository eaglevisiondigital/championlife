(() => {
  'use strict';

  const root = document.getElementById('nmi-giving-app');
  if (!root) return;

  const client = window.NmiGivingClient;
  const element = client.element;
  const query = new URLSearchParams(location.search);
  const organization = query.get('organization');
  const formId = query.get('form');
  const money = window.GivingUtils.money;
  const requestKey = crypto.randomUUID();
  const messages = {
    success: 'Your sandbox gift was received. Your receipt is prepared; delivery is held.',
    declined: 'Your gift was declined. No receipt was issued.',
    partial: 'Some parts of your gift were received. Review the receipt and contact finance before trying again.',
    pending: 'We are confirming whether your gift went through. Please do not submit it again.',
    held: 'Native giving is unavailable.',
  };

  let capability = null;
  let widget = null;
  let token = null;
  let busy = false;
  let epoch = 0;

  function dispose() {
    epoch++;
    token = null;
    widget?.destroy();
    widget = null;
  }

  function fallback(text = 'Native giving is unavailable.') {
    dispose();
    root.replaceChildren(
      element('h1', 'Giving'),
      element('p', text, {role: 'status'}),
      element('a', 'Champion Life existing giving', {href: '/give.html', class: 'giving-button'}),
      element('a', 'SowGo / Outreach existing giving', {href: '/outreach-giving.html', class: 'giving-button'}),
    );
  }

  function field(parent, label, name, type = 'text', id = 'donor-' + name) {
    const input = element('input', null, {id, name, type, required: ''});
    parent.append(element('label', label, {for: id}), input);
    return input;
  }

  function statusButton(label, sessionId) {
    const button = element('button', label, {type: 'button'});
    button.onclick = async () => {
      button.disabled = true;
      try {
        const result = await client.call({action: 'status', organization_id: organization, session_id: sessionId, capability});
        showResult(result);
      } catch (error) {
        root.append(element('p', error.message, {role: 'alert'}));
      } finally {
        button.disabled = false;
      }
    };
    return button;
  }

  function showResult(value) {
    dispose();
    const active = value.recurring?.some(row => row.status === 'active');
    const message = active
      ? 'Your sandbox recurring schedule is active. Scheduled gifts appear after authoritative provider confirmation.'
      : messages[value.status] || messages.pending;
    root.replaceChildren(
      element('h1', 'Giving status'),
      element('p', 'SANDBOX — no live gift or tax receipt', {class: 'giving-note'}),
      element('p', message, {role: 'status', tabindex: '-1'}),
    );
    if (value.receipt) {
      const list = element('ul');
      for (const row of value.receipt.funds || []) {
        list.append(element('li', row.fund + ' — ' + money(row.amount_minor, value.receipt.currency)));
      }
      root.append(
        element('p', 'Received: ' + money(value.receipt.total_minor, value.receipt.currency)),
        list,
        element('p', 'Receipt delivery is held for supervised acceptance.'),
      );
    }
    const fallbackPath = ['/give.html', '/outreach-giving.html'].includes(value.fallback_path)
      ? value.fallback_path : '/';
    root.append(
      statusButton('Check current status', value.session_id),
      element('a', 'Existing giving for this organization', {href: fallbackPath}),
    );

    for (const recurring of value.recurring || []) {
      if (recurring.status !== 'active') continue;
      const cancel = element('button', 'Cancel this sandbox recurring schedule', {type: 'button'});
      cancel.onclick = async () => {
        if (busy || !confirm('Cancel this sandbox schedule?')) return;
        busy = true;
        cancel.disabled = true;
        try {
          let result;
          for (const leg of value.legs) {
            result = await client.call({
              action: 'execute', organization_id: organization, session_id: value.session_id,
              leg_id: leg.id, instruction_id: recurring.id, capability, operation: 'recurring_cancel',
              request_key: crypto.randomUUID(),
            });
          }
          showResult(result);
        } catch (error) {
          root.append(element('p', error.message, {role: 'alert'}));
          cancel.disabled = false;
        } finally {
          busy = false;
        }
      };
      root.append(cancel);
    }
  }

  function showPending(sessionId, message) {
    dispose();
    root.replaceChildren(
      element('h1', 'Payment confirmation pending'),
      element('p', message, {role: 'alert'}),
      statusButton('Check status', sessionId),
    );
  }

  function loadScript(url) {
    return new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = url;
      script.onload = resolve;
      script.onerror = reject;
      document.head.append(script);
    });
  }

  async function payment(value, payments, frequency, index = 0) {
    dispose();
    const generation = epoch;
    const {leg, label} = payments[index];
    const once = frequency === 'once';
    const hasNext = index + 1 < payments.length;
    const container = element('div');
    const status = element('p', 'Loading secure NMI payment fields…', {role: 'status'});
    const save = element('input', null, {type: 'checkbox', id: 'nmi-save'});
    const storage = element('label', once ? 'Save my method securely with NMI'
      : 'Authorize this recurring schedule and secure storage with NMI', {for: 'nmi-save'});
    const submitText = !once ? 'Start sandbox recurring schedule'
      : payments.length === 1 ? 'Give in sandbox' : 'Give to ' + label + ' in sandbox';
    const submit = element('button', submitText, {type: 'button', disabled: ''});
    root.replaceChildren(
      element('h1', 'Secure sandbox giving'),
      element('p', 'SANDBOX — test payment details only', {class: 'giving-note'}),
      element('h2', label + ' — ' + money(leg.amount_minor, value.currency)),
    );
    if (payments.length > 1) {
      root.append(element('p', 'Payment ' + (index + 1) + ' of ' + payments.length + '. Each designation is charged separately.'));
    }
    root.append(save, storage, container, status, submit);

    if (!window.NmiSandboxComponent) await loadScript('assets/js/nmi-component.js');
    if (generation !== epoch) return;
    const sdk = window.NmiSandboxComponent;
    const init = await sdk.createNmiToken(leg.component_key);
    if (generation !== epoch) return;
    if (init.testMode !== true || init.merchantId !== leg.merchant_reference || !init.currencies?.includes(value.currency)) {
      throw Error('Sandbox merchant could not be verified.');
    }

    const update = () => { submit.disabled = busy || !token || (!once && !save.checked); };
    save.onchange = update;
    widget = sdk.mountNmiPayments(container, {
      tokenizationKey: leg.component_key,
      layout: 'multiLine',
      paymentMethods: ['card'],
      appearance: {},
      onChange(event) {
        if (generation !== epoch || busy) return;
        token = event.complete === true && typeof event.token === 'string' && /^[A-Za-z0-9_-]{8,256}$/.test(event.token)
          ? event.token : null;
        update();
      },
      onFieldsAvailable() {
        if (generation === epoch) status.textContent = 'Complete the secure hosted fields.';
      },
    });

    submit.onclick = async () => {
      if (generation !== epoch || busy || !token || submit.disabled) return;
      busy = true;
      update();
      const paymentToken = token;
      token = null;
      try {
        widget?.resetFields();
        const result = await client.call({
          action: 'execute', organization_id: organization, session_id: value.session_id,
          leg_id: leg.id, capability, operation: once ? 'sale' : 'recurring_create',
          request_key: crypto.randomUUID(), save_method: save.checked, payment_token: paymentToken,
        });
        if (generation !== epoch) return;
        busy = false;
        if (!hasNext) {
          showResult(result.session_id ? result : {...result, session_id: value.session_id});
          return;
        }
        if (!['captured', 'settled', 'failed'].includes(result.operation_status)) {
          showPending(value.session_id, messages.pending);
          return;
        }
        try {
          await payment(value, payments, frequency, index + 1);
        } catch {
          showPending(value.session_id, 'The next designation could not be loaded. Check your payment status before starting again.');
        }
      } catch (error) {
        if (generation === epoch) {
          busy = false;
          showPending(value.session_id, error.message);
        }
      }
    };
  }

  function designationFields(form, funds, frequency) {
    const fields = element('div');
    const add = element('button', 'Add another designation', {type: 'button'});
    const limit = Math.min(funds.length, 10);
    const rows = [];
    let nextId = 0;
    const recurringOptions = [...frequency.options].slice(1);
    function update() {
      for (const row of rows) {
        const selected = new Set(rows.filter(other => other !== row).map(other => other.fund.value));
        for (const option of row.fund.options) option.disabled = selected.has(option.value);
        row.remove.hidden = rows.length === 1;
      }
      add.disabled = frequency.value !== 'once' || rows.length >= limit;
      for (const option of recurringOptions) option.disabled = rows.length > 1;
    }
    function addRow() {
      if (rows.length >= limit || frequency.value !== 'once') return;
      const id = ++nextId;
      const fundId = id === 1 ? 'donor-fund' : 'donor-fund-' + id;
      const group = element('fieldset');
      const fund = element('select', null, {name: 'fund', id: fundId, required: ''});
      for (const row of funds) fund.append(element('option', row.label, {value: row.id}));
      fund.value = funds.find(item => !rows.some(row => row.fund.value === item.id)).id;
      fund.onchange = update;
      group.append(element('label', 'Designation', {for: fundId}), fund);
      const amount = field(group, 'Amount in USD', 'amount', 'text', id === 1 ? 'donor-amount' : 'donor-amount-' + id);
      amount.setAttribute('inputmode', 'decimal');
      amount.pattern = '[0-9]+([.][0-9]{1,2})?';
      const remove = element('button', 'Remove designation', {type: 'button'});
      const row = {fund, amount, remove};
      remove.onclick = () => {
        if (rows.length <= 1) return;
        rows.splice(rows.indexOf(row), 1);
        group.remove();
        update();
      };
      group.append(remove);
      fields.append(group);
      rows.push(row);
      update();
    }
    add.onclick = addRow;
    add.hidden = limit <= 1;
    form.append(fields, add);
    addRow();
    return {rows, update};
  }

  async function start() {
    const config = client.configuration();
    if (!config?.enabled) return fallback();
    const formConfig = await client.call({action: 'form', organization_id: organization, form_id: formId});
    if (!formConfig.available || !formConfig.funds.length) return fallback();

    root.replaceChildren(
      element('h1', formConfig.label),
      element('p', 'SANDBOX — for supervised acceptance only. Existing GiveHub giving remains unchanged.', {class: 'giving-note'}),
    );
    const form = element('form');
    const frequency = element('select', null, {id: 'donor-frequency'});
    for (const value of formConfig.recurring_allowed ? ['once', 'weekly', 'biweekly', 'monthly'] : ['once']) {
      frequency.append(element('option', value === 'once' ? 'One time' : value, {value}));
    }
    const designations = designationFields(form, formConfig.funds, frequency);
    const name = field(form, 'Name', 'name');
    const email = field(form, 'Receipt email', 'email', 'email');
    form.append(element('label', 'Frequency', {for: 'donor-frequency'}), frequency);
    const date = field(form, 'First scheduled gift date (recurring only)', 'starts', 'date');
    const updateFrequency = () => {
      date.hidden = frequency.value === 'once';
      date.previousSibling.hidden = date.hidden;
      date.required = !date.hidden;
      designations.update();
    };
    frequency.onchange = updateFrequency;
    updateFrequency();

    const challengeBox = element('div');
    const submit = element('button', 'Continue to secure payment', {type: 'submit', disabled: ''});
    const alert = element('p', '', {role: 'alert'});
    form.append(challengeBox, submit, alert);
    root.append(form);
    let challenge = null;
    await loadScript('https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit');
    const challengeWidget = window.turnstile.render(challengeBox, {
      sitekey: config.siteKey,
      action: 'nmi_giving',
      callback(value) { challenge = value; submit.disabled = busy; },
      'expired-callback'() { challenge = null; submit.disabled = true; },
    });

    form.onsubmit = async event => {
      event.preventDefault();
      if (busy || !challenge) return;
      alert.textContent = '';
      busy = true;
      submit.disabled = true;
      let value;
      try {
        const frequencyValue = frequency.value;
        const lines = designations.rows.map(row => ({
          fund_id: row.fund.value, amount_minor: window.GivingUtils.amountToMinor(row.amount.value),
        }));
        if (new Set(lines.map(line => line.fund_id)).size !== lines.length) {
          throw Error('Choose a different fund for each designation.');
        }
        if (frequencyValue !== 'once' && lines.length !== 1) {
          throw Error('Recurring giving supports one designation.');
        }
        capability ??= Array.from(crypto.getRandomValues(new Uint8Array(32)), byte => byte.toString(16).padStart(2, '0')).join('');
        const payload = {
          action: 'create', organization_id: organization, form_id: formId, request_key: requestKey,
          capability, receipt_email: email.value, donor_name: name.value, frequency: frequencyValue,
          lines, challenge_token: challenge,
        };
        if (frequencyValue !== 'once') payload.starts_on = date.value;
        value = await client.call(payload);
        const payments = lines.map(line => ({
          leg: value.legs.find(leg => leg.fund_id === line.fund_id && leg.amount_minor === line.amount_minor),
          label: formConfig.funds.find(fund => fund.id === line.fund_id).label,
        }));
        if (value.legs.length !== lines.length || payments.some(({leg}) => !leg || leg.status !== 'created')) {
          throw Error('The payment designations could not be verified.');
        }
        challenge = null;
        window.turnstile.remove(challengeWidget);
        busy = false;
        await payment(value, payments, frequencyValue);
      } catch (error) {
        if (value) {
          showPending(value.session_id, error instanceof Error ? error.message : messages.held);
        } else {
          alert.textContent = error.message;
          challenge = null;
          window.turnstile.reset(challengeWidget);
        }
      } finally {
        busy = false;
        submit.disabled = !challenge;
      }
    };
  }

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      token = null;
      widget?.resetFields();
    }
  });
  window.addEventListener('pagehide', () => { capability = null; busy = false; dispose(); });
  start().catch(() => fallback('Secure sandbox giving is unavailable. Please use existing giving.'));
})();
