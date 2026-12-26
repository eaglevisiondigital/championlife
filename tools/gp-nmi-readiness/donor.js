// Preview 237 only. The regular site continues to use assets/js/nmi-public-giving.js.
(() => {
  'use strict';

  const root = document.getElementById('nmi-giving-app');
  if (!root) return;
  const {element, call, configuration} = window.NmiGivingClient;
  const {money, amountToMinor} = window.GivingUtils;
  const query = new URLSearchParams(location.search);
  const organization = '7fd20a07-1839-40fb-a852-3a99dd2cbb10';
  const formId = '7fd20a07-1839-40fb-a852-3a99dd2cbb11';
  const merchant = '1376550';
  const currencies = ['USD', 'CAD'];
  const intervals = new Map([['monthly','Monthly'],['once','One-time'],['weekly','Weekly'],['biweekly','Every 2 weeks']]);
  const outreachNames = new Map([
    ['21132','Monthly Partner'], ['21131','One-Time'],
    ['4144','Support for St Thomas'], ['','Support for Greece/Lebanon Trip'],
  ]);
  const uuid = value => typeof value === 'string' && /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(value);
  const requestKey = crypto.randomUUID();
  const fundLabels = new Map();
  const receiptStates = new Map([
    ['held', 'Receipt delivery is on hold.'],
    ['claimed', 'The test receipt is being prepared.'],
    ['sent', 'The test receipt was sent. Delivery has not been confirmed.'],
    ['delivered', 'The email provider confirmed delivery of the test receipt.'],
    ['failed', 'The test receipt could not be delivered. Do not submit another gift.'],
  ]);
  const messages = {
    success: 'Your sandbox gift was received.',
    declined: 'The test payment was declined. No receipt was issued.',
    failed: 'The test payment failed. No receipt was issued.',
    partial: 'Some designations succeeded. Check the order and do not submit another gift.',
    unconfirmed: 'We could not confirm your test payment. It may have gone through. Do not submit another gift. Contact the giving team with this order number.',
    held: 'Sandbox checkout is on hold.',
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

  function fallback(text = messages.held) {
    dispose();
    root.replaceChildren(
      element('h1', 'Test giving'),
      element('p', text, {role: 'status'}),
      element('a', 'Champion Life test giving', {href: '/give.html', class: 'giving-button'}),
      element('a', 'SowGo Outreach test giving', {href: '/outreach-giving.html', class: 'giving-button'}),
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

  // A browser deadline does not cancel a sale. Ignore any late reply, and only
  // read this order's state after an uncertain response. Never replay execute.
  async function boundedCall(payload, timeout = 5000) {
    let timer;
    try {
      return await Promise.race([call(payload), new Promise((_, reject) => {
        timer = setTimeout(() => reject(Error('Order response timed out')), timeout);
      })]);
    } finally {
      clearTimeout(timer);
    }
  }

  function readOrder(session) {
    return boundedCall({action: 'status', organization_id: organization, session_id: session, capability});
  }

  function orderButton(label, session, cancellation, fundName) {
    const button = element('button', label, {type: 'button'});
    button.onclick = async () => {
      if (busy || (cancellation && !confirm('Cancel all future payments for ' + fundName + '?'))) return;
      busy = true;
      button.disabled = true;
      try {
        const result = cancellation ? await boundedCall({
          action: 'execute', organization_id: organization, session_id: session, capability,
          request_key: crypto.randomUUID(), ...cancellation,
        }, 45000) : await readOrder(session);
        showResult(result, session);
      } catch {
        showUnconfirmed(session);
      } finally {
        busy = false;
      }
    };
    return button;
  }

  function showUnconfirmed(session, message = messages.unconfirmed) {
    dispose();
    root.replaceChildren(
      element('h1', 'Sandbox order'),
      element('p', 'Order ' + session),
      element('p', message, {role: 'alert'}),
      orderButton('Check status', session),
    );
  }

  // The original session can still say success after a refund. Only show a
  // revised total when the held receipt agrees with each posted designation.
  function verifiedRefund({receipt, legs, session_id, currency, status, total_minor}) {
    const cents = n => typeof n === 'string' && /^(0|[1-9]\d{0,12})$/.test(n);
    if (!receipt || receipt.session_id !== session_id || receipt.sandbox !== true ||
        !receiptStates.has(receipt.delivery) || !currencies.includes(currency) || receipt.currency !== currency ||
        receipt.intended_minor !== total_minor || !cents(receipt.adjustment_minor) || receipt.adjustment_minor === '0' ||
        !['success', 'partial'].includes(status) || !Array.isArray(legs) || !legs.length ||
        !Array.isArray(receipt.funds) || !receipt.funds.length) return false;
    const lines = new Map(receipt.funds.map(row => [row?.leg_id, row]));
    if (lines.size !== receipt.funds.length || new Set(legs.map(leg => leg?.id)).size !== legs.length) return false;
    let intended = 0n, gross = 0n, remaining = 0n;
    for (const leg of legs) {
      if (!uuid(leg?.id) || !cents(leg.amount_minor) || leg.amount_minor === '0' ||
          (leg.currency !== undefined && leg.currency !== currency)) return false;
      intended += BigInt(leg.amount_minor);
      if (leg.status === 'failed') continue;
      const line = lines.get(leg.id);
      if (!line || typeof line.fund !== 'string' || !line.fund ||
          line.original_minor !== leg.amount_minor || !cents(line.amount_minor) || !cents(line.refunded_minor)) return false;
      lines.delete(leg.id);
      const net = BigInt(line.amount_minor), credit = BigInt(line.refunded_minor);
      const expected = !credit ? 'settled' : !net ? 'refunded' : 'partially_refunded';
      if (net + credit !== BigInt(leg.amount_minor) || leg.status !== expected) return false;
      gross += BigInt(leg.amount_minor);
      remaining += net;
    }
    return !lines.size && BigInt(receipt.adjustment_minor) <= gross - remaining && total_minor === String(intended) &&
      receipt.original_minor === String(gross) && receipt.total_minor === String(remaining) &&
      receipt.refunded_minor === String(gross - remaining) &&
      receipt.session_status === (remaining ? 'partially_refunded' : 'refunded');
  }

  const adjusted = state => ['refunded', 'partially_refunded', 'voided'].includes(state);
  const hasAdjustment = value => adjusted(value.status) || adjusted(value.receipt?.session_status) ||
    value.receipt?.refunded_minor !== undefined || value.legs.some(leg => adjusted(leg?.status));

  // Capture and a held receipt may precede independent settlement. The status
  // read can omit operation_status, so check every leg on both paths.
  const awaitingSettlement = value => value.legs.some(leg => leg?.status === 'captured') ||
    (value.operation_status !== undefined && value.operation_status !== 'settled' &&
      !(value.operation_status === 'failed' && ['declined', 'failed', 'partial'].includes(value.status)));
  let adjustedSession = null;

  function finalResult(value, session) {
    if (value?.session_id !== session || value.sandbox !== true ||
        !Array.isArray(value.legs) || !value.legs.length) return false;
    if (hasAdjustment(value)) return true; // Verified separately, including voids with pending sessions.
    // A stale status response must never replace an observed adjustment with
    // the original gross gift. Leave the order available for a fresh read.
    if (adjustedSession === session) return false;
    const {receipt, status, currency, legs} = value;
    if (status === 'declined' || status === 'failed')
      return !receipt && legs.every(leg => leg.status === 'failed') &&
        (value.operation_status === undefined || value.operation_status === 'failed');
    if (!['success', 'partial'].includes(status) || receipt?.session_id !== session ||
        receipt.sandbox !== true || !receiptStates.has(receipt.delivery) || receipt.currency !== currency ||
        !currencies.includes(currency) || !Array.isArray(receipt.funds)) return false;
    // Keep the cancel button available for a draft recurring instruction.
    // A captured-only result with no schedule takes the bounded status path.
    if (awaitingSettlement(value) && !(Array.isArray(value.recurring) && value.recurring.some(row =>
        intervals.has(row?.frequency) && row.frequency !== 'once' &&
        legs.some(leg => leg.fund_id === row.fund_id && leg.frequency === row.frequency)))) return false;
    const paid = legs.filter(leg => ['captured', 'settled'].includes(leg.status));
    const failed = legs.filter(leg => leg.status === 'failed');
    if (!paid.length || paid.length + failed.length !== legs.length ||
        (status === 'partial') !== Boolean(failed.length) || receipt.funds.length !== paid.length) return false;
    const total = rows => String(rows.reduce((sum, row) => sum + BigInt(row.amount_minor), 0n));
    return [...legs, ...receipt.funds].every(row => /^[1-9]\d{0,12}$/.test(row.amount_minor)) &&
      total(legs) === value.total_minor && total(paid) === receipt.total_minor &&
      total(receipt.funds) === receipt.total_minor;
  }

  async function confirmOrder(session, result, generation) {
    for (const delay of [1000, 2000, 4000]) {
      if (generation !== epoch || finalResult(result, session)) break;
      await new Promise(resolve => setTimeout(resolve, delay));
      if (generation !== epoch) return;
      result = await readOrder(session).catch(() => null);
    }
    if (generation === epoch) showResult(result, session);
  }

  function showResult(value, session) {
    if (!finalResult(value, session)) return showUnconfirmed(session);
    dispose();
    let message = messages[value.status];
    let receipt = value.receipt;
    let revised = false;
    if (hasAdjustment(value)) {
      adjustedSession = session;
      if (verifiedRefund(value)) {
        message = receipt.session_status === 'refunded'
          ? 'Your sandbox gift was fully refunded.'
          : 'Your sandbox gift was partially refunded.';
        revised = true;
      } else {
        const leg = value.legs?.[0];
        const voided = receipt === null && value.legs?.length === 1 && leg?.status === 'voided' &&
          value.status === 'pending' && uuid(leg.id) && currencies.includes(value.currency) &&
          (leg.currency === undefined || leg.currency === value.currency) &&
          typeof leg.amount_minor === 'string' && /^[1-9]\d{0,12}$/.test(leg.amount_minor) &&
          leg.amount_minor === value.total_minor;
        message = voided ? 'The test authorization was voided. No receipt was issued.'
          : 'The adjustment is awaiting confirmation. Check the order and do not submit another gift.';
        receipt = null;
      }
    } else if (awaitingSettlement(value)) {
      message = messages.unconfirmed;
      receipt = null;
    }
    root.replaceChildren(
      element('h1', 'Giving status'),
      element('p', 'SANDBOX · No live gift or tax receipt', {class: 'giving-note'}),
      element('p', message, {role: 'status'}),
      element('p', 'Order ' + session),
    );
    if (receipt) {
      root.append(element('p', receiptStates.get(receipt.delivery), {class: 'giving-note'}));
      if (revised) {
        root.append(element('p', 'Original gift ' + money(receipt.original_minor, receipt.currency)),
          element('p', 'Refunded ' + money(receipt.refunded_minor, receipt.currency)));
      }
      const list = element('ul');
      for (const row of receipt.funds) {
        const linked = row.leg_id ? value.legs.find(leg => leg.id === row.leg_id)?.fund_id : row.fund_id;
        const name = fundLabels.get(linked) ?? row.fund;
        list.append(element('li', name + ' — ' + money(row.amount_minor, receipt.currency)));
      }
      root.append(element('h2', (revised ? 'Remaining gift ' : 'Received ') + money(receipt.total_minor, receipt.currency)), list);
    }

    for (const schedule of value.recurring || []) {
      const interval = intervals.get(schedule.frequency);
      // schedule.designation is an internal route shared by several funds.
      const fundName = fundLabels.get(schedule.fund_id);
      if (!fundName || !interval || schedule.frequency === 'once') continue;
      const giftName = schedule.frequency === 'biweekly' ? 'Gift every 2 weeks' : interval + ' gift';
      root.append(element('h2', giftName + ' · ' + schedule.status));
      if (!['draft', 'active'].includes(schedule.status)) continue;
      const leg = value.legs.find(row => row.fund_id === schedule.fund_id);
      if (!leg || !uuid(schedule.id)) continue;
      root.append(
        element('p', fundName + ' — ' + money(schedule.amount_minor, schedule.currency) + ' ' + interval.toLowerCase()),
        element('p', schedule.status === 'draft'
          ? 'Recurring payments are awaiting verification. Do not submit another gift.'
          : 'Next payment on ' + schedule.next_run_at.slice(0, 10) + ' UTC'),
        orderButton('Cancel ' + giftName.toLowerCase(), session, {
          operation: 'recurring_cancel', leg_id: leg.id, instruction_id: schedule.id,
        }, fundName),
      );
    }
    root.append(orderButton('Check current status', session), element('a', 'Return to the preview', {href: '/'}));
  }

  // Do not expose hosted fields until the entire returned order matches what the donor entered.
  // SQL aggregation order is not guaranteed. Match each line by fund, never by its position.
  function review(value, lines, currency, funds) {
    const legs = value.legs;
    const total = lines.reduce((sum, row) => sum + BigInt(row.amount_minor), 0n);
    if (!uuid(value.session_id) || value.sandbox !== true || value.currency !== currency ||
        value.total_minor !== String(total) || !Array.isArray(legs) || legs.length !== lines.length ||
        new Set(legs.map(leg => leg.id)).size !== lines.length ||
        !/^[A-Za-z0-9]{6}(-[A-Za-z0-9]{6}){3}$/.test(legs[0].component_key)) throw Error();
    return lines.map(line => {
      const leg = legs.find(item => item.fund_id === line.fund_id);
      if (!leg || !uuid(leg.id) || leg.amount_minor !== line.amount_minor || leg.frequency !== line.frequency || leg.status !== 'created' ||
          leg.merchant_reference !== merchant || leg.component_key !== legs[0].component_key ||
          (leg.currency !== undefined && leg.currency !== currency)) throw Error();
      return {leg, label: funds.find(row => row.id === line.fund_id).label};
    });
  }

  async function payment(value, lines, frequency) {
    dispose();
    const generation = epoch;
    const first = lines[0].leg;
    const recurring = lines.some(({leg}) => leg.frequency !== 'once');
    const mixed = frequency === 'mixed';
    const multiple = lines.length > 1;
    const requiresVault = recurring || multiple;
    const total = money(value.total_minor, value.currency);
    const container = element('div');
    const status = element('p', 'Loading secure NMI payment fields…', {role: 'status'});
    const consent = element('input', null, {type: 'checkbox', id: 'nmi-save'});
    const submit = element('button', mixed ? 'Confirm test gifts' :
      frequency === 'biweekly' ? 'Start test gift every 2 weeks' :
      recurring ? 'Start ' + intervals.get(frequency).toLowerCase() + ' test gift' : 'Give in sandbox',
      {type: 'button', disabled: '', class: 'giving-gold'});
    const list = element('ul');
    for (const {leg, label} of lines) list.append(element('li',
      label + ' — ' + money(leg.amount_minor, value.currency) + ' · ' + intervals.get(leg.frequency)));
    root.replaceChildren(
      element('h1', 'Review your test gift'),
      element('p', 'SANDBOX · TEST 1376550 · Test payment details only', {class: 'giving-note'}),
      element('h2', total + ' today'),
      list,
    );
    if (requiresVault) {
      const description = mixed
        ? 'I authorize NMI to store this test payment method and charge each gift separately today. Only recurring gifts repeat at the frequencies shown until I cancel.'
        : recurring
        ? 'I authorize NMI to store this test payment method and charge ' + total + ' today and ' +
          intervals.get(frequency).toLowerCase() + ' until I cancel.' + (multiple ? ' Each gift will be charged separately.' : '')
        : 'I authorize NMI to store this test payment method and use it across processors for this order only. Each designation will be charged separately. I do not authorize future use.';
      root.append(consent, element('label', description, {for: 'nmi-save'}));
    }
    root.append(container, status, submit);

    if (!window.NmiSandboxComponent) await loadScript('assets/js/nmi-component.js');
    if (generation !== epoch) return;
    const sdk = window.NmiSandboxComponent;
    // Merchant metadata is verified before card entry. One hosted card widget serves the entire order.
    const init = await sdk.createNmiToken(first.component_key);
    if (generation !== epoch) return;
    if (init.testMode !== true || String(init.merchantId) !== merchant ||
        !Array.isArray(init.currencies) || !init.currencies.includes(value.currency)) throw Error();

    const update = () => { submit.disabled = busy || !token || (requiresVault && !consent.checked); };
    consent.onchange = update;
    widget = sdk.mountNmiPayments(container, {
      tokenizationKey: first.component_key,
      layout: 'multiLine',
      paymentMethods: ['card'],
      appearance: {},
      onChange(event) {
        if (generation !== epoch || busy) return;
        token = event.complete === true && typeof event.token === 'string' &&
          /^[A-Za-z0-9_-]{8,256}$/.test(event.token) && !/^\d{13,19}$/.test(event.token) ? event.token : null;
        update();
      },
      onFieldsAvailable() {
        if (generation === epoch) status.textContent = 'Complete the secure hosted fields.';
      },
    });

    submit.onclick = async () => {
      if (generation !== epoch || busy || !token || submit.disabled || (requiresVault && !consent.checked)) return;
      busy = true;
      submit.disabled = true;
      const paymentToken = token;
      // Destroy instead of resetting the SDK. Resetting would initialize fresh fields and another token.
      dispose();
      const checking = epoch;
      status.textContent = 'Checking the test payment… Do not submit another gift.';
      root.replaceChildren(element('h1', 'Sandbox order'), element('p', 'Order ' + value.session_id), status);
      try {
        const result = await boundedCall({
          action: 'execute', organization_id: organization, session_id: value.session_id,
          leg_id: first.id, capability, operation: 'sale', request_key: crypto.randomUUID(),
          save_method: requiresVault, payment_token: paymentToken,
        }, 45000).catch(() => null);
        if (checking !== epoch) return;
        if (result?.sandbox === true && result.status === 'confirmation_unavailable' && result.retry_automatically === false) {
          return showUnconfirmed(value.session_id,
            'TEST payment verification is unavailable. Check this order with the giving team. Do not submit another gift.');
        }
        await confirmOrder(value.session_id, result, checking);
      } catch {
        showUnconfirmed(value.session_id);
      } finally {
        busy = false;
      }
    };
  }

  function field(parent, label, tag, id, attrs = {}) {
    const wrapper = element('div', null, {class:'field'});
    const input = element(tag, null, {id, required: '', ...attrs});
    wrapper.append(element('label', label, {for: id}), input);
    parent.append(wrapper);
    return input;
  }

  function radioGroup(parent, title, id, name, options, selected) {
    const group = element('fieldset', null, {id, class:'choices'});
    group.append(element('legend', title));
    for (const [value, text] of options) {
      const label = element('label');
      const radio = element('input', null, {type:'radio', name, value, required:''});
      radio.checked = value === selected;
      label.append(radio, element('span', text));
      group.append(label);
    }
    parent.append(group);
    return group;
  }

  function designationFields(parent, funds, currency, summary, initialFrequency) {
    const fields = element('div', null, {class:'gift-lines'});
    const add = element('button', 'Add another designation', {type:'button', class:'add','aria-label':'Add another designation'});
    const items = element('ul');
    const total = element('strong');
    const today = element('div', null, {class:'today'});
    today.append(element('span','Total today'),total);
    const warning = element('p', '', {class:'duplicate', role:'alert'});
    summary.append(element('h2','Gift summary'), items, today);
    const rows = [];
    const outreach = funds.filter(({code}) => outreachNames.has(code));
    const choices = outreach.map(({id,code}) => [id, outreachNames.get(code)]);
    const initialFund = query.get('fund') || funds[0].id;
    let nextId = 0;

    const selected = group => group.querySelector('input:checked')?.value;
    const idOf = row => row.fund.value === 'outreach' ? selected(row.options) : row.fund.value;

    function update() {
      const used = new Set();
      let duplicate = false;
      let sum = 0n;
      let complete = true;
      items.replaceChildren();
      rows.forEach((row, i) => {
        const isOutreach = row.fund.value === 'outreach';
        row.options.hidden = row.options.disabled = !isOutreach;
        row.heading.textContent = 'Gift ' + (i+1);
        row.remove.hidden = rows.length === 1;
        row.remove.setAttribute('aria-label','Remove gift ' + (i+1));
        row.amount.previousElementSibling.textContent = 'Amount in ' + currency.value;
        const id = idOf(row);
        if (id && used.has(id)) duplicate = true;
        used.add(id);
        const amount = element('strong','—');
        try {
          const value = amountToMinor(row.amount.value);
          sum += BigInt(value);
          amount.textContent = '$' + money(value, currency.value).slice(4);
        } catch { complete = false; }
        const item = element('li');
        const fund = funds.find(f => f.id === id);
        const name = element('div', fund ? fund.label : 'Choose an outreach fund');
        name.append(element('small', intervals.get(selected(row.schedule))));
        item.append(name,amount);
        items.append(item);
      });
      total.textContent = complete ? money(sum, currency.value) : currency.value + ' —';
      add.disabled = rows.length >= funds.length;
      warning.hidden = !duplicate;
      warning.textContent = duplicate ? 'Choose a different designation for each gift.' : '';
    }

    function addRow() {
      if (rows.length >= funds.length) return;
      const index = ++nextId;
      const suffix = index === 1 ? '' : '-' + index;
      const first = index === 1;
      const initial = first ? initialFund : funds[0].id;
      const outreachId = outreach.find(row => row.id === initial)?.id;
      const group = element('fieldset', null, {class:'giving-line'});
      const heading = element('span');
      const remove = element('button', 'Remove', {type:'button', class:'remove'});
      const title = element('legend');
      title.append(heading, remove);
      group.append(title);
      const fund = field(group,'Designation','select','donor-fund'+suffix,{name:'fund'+suffix});
      for (const row of funds) {
        if (row === outreach[0]) fund.append(element('option','Outreach',{value:'outreach'}));
        if (!outreachNames.has(row.code)) fund.append(element('option',row.label,{value:row.id}));
      }
      fund.value = outreachId ? 'outreach' : initial;
      const amount = field(group, 'Amount in '+currency.value, 'input', 'donor-amount'+suffix,
        {name:'amount'+suffix, inputmode:'decimal', placeholder:'0.00', pattern:'[0-9]+([.][0-9]{1,2})?', maxlength:'16'});
      amount.parentElement.classList.add('amount');
      const options = radioGroup(group,'Outreach','donor-outreach'+suffix,'outreach'+suffix,choices,outreachId);
      const schedule = radioGroup(group,'Frequency','donor-frequency'+suffix,'frequency'+suffix,
        intervals, first ? initialFrequency : 'monthly');
      schedule.classList.add('frequency');
      const row = {fund,options,schedule,amount,remove,heading};
      remove.onclick = () => {
        if (rows.length <= 1) return;
        const i = rows.indexOf(row);
        rows.splice(i,1);
        group.remove();
        update();
        rows[Math.min(i,rows.length-1)].fund.focus();
      };
      group.oninput = group.onchange = update;
      fields.append(group);
      rows.push(row);
      update();
      if (!first) fund.focus();
    }

    function readLines() {
      const lines = rows.map(row => ({
        fund_id:idOf(row), amount_minor:amountToMinor(row.amount.value), frequency:selected(row.schedule),
      }));
      if (!lines.length || lines.length>funds.length ||
          !lines.every(line => intervals.has(line.frequency) && funds.some(f => f.id === line.fund_id)))
        throw Error('Select a designation and frequency for every gift.');
      if (new Set(lines.map(line => line.fund_id)).size !== lines.length)
        throw Error('Choose a different designation for each gift.');
      return lines;
    }
    add.onclick = addRow;
    parent.append(fields,warning,add);
    addRow();
    return {update, readLines};
  }

  async function start() {
    const config = configuration();
    if (!config?.enabled || !config.siteKey || config.project !== 'https://rypmibgtfdynbxcrdtvc.supabase.co' ||
        config.origin !== 'https://deploy-preview-237--championlifechurch.netlify.app' ||
        organization !== query.get('organization') || formId !== query.get('form') ||
        ['organization', 'form', 'frequency', 'fund'].some(key => query.getAll(key).length > 1)) return fallback();
    const info = await call({action: 'form', organization_id: organization, form_id: formId});
    const initialFrequency = query.get('frequency') ?? 'monthly';
    // Stay held against the previous USD-only preview, even if its bindings are supplied.
    if (info.available !== true || info.sandbox !== true || info.form_id !== formId ||
        info.monthly_allowed !== true || info.recurring_allowed !== false ||
        !Array.isArray(info.currencies) || info.currencies.length !== currencies.length ||
        !currencies.every(code => info.currencies.includes(code)) || info.currency !== 'USD' ||
        !Array.isArray(info.funds) || !info.funds.length || !info.funds.every(row => uuid(row.id) && row.label) ||
        new Set(info.funds.map(row => row.id)).size !== info.funds.length ||
        !intervals.has(initialFrequency)) return fallback();

    const funds = config.funds;
    if (!Array.isArray(funds) || funds.length !== 9 || funds[0]?.code !== '1211' ||
        !funds.every(row => uuid(row.id) && row.label) ||
        new Set(funds.map(row => row.id)).size !== funds.length ||
        new Set(funds.map(row => row.code)).size !== funds.length ||
        ![...outreachNames.keys()].every(code => funds.some(row => row.code === code))) return fallback();
    const identical = info.funds.every(({id,label,purpose},i) => id === funds[i]?.id &&
      label === funds[i].label && purpose === 'charitable_contribution');
    const matches = info.funds.length === funds.length && identical;
    // Accept known prior layouts only for editing a local preview. Neither
    // the local list nor the previous API can authorize a checkout.
    const previous = [47,41,42,43,44,45,46];
    const previousTitles = new Map([
      ['1214',"Children's"], ['1215','Youth'], ['21132','Outreach Monthly Partner'], ['21131','Outreach One-Time'],
    ]);
    const previousStatements = [8,9].includes(info.funds.length) && info.funds.every(({id,label,purpose},i) =>
      id === funds[i].id && purpose === 'charitable_contribution' &&
      label === (previousTitles.get(funds[i].code) ?? funds[i].label));
    const previewOnly = previousStatements || (info.funds.length === 8 && identical) ||
      (info.funds.length === previous.length &&
        previous.every((n,i) => info.funds[i].id === organization.slice(0,-2) + n));
    if (!matches && !previewOnly)
      return fallback('The TEST fund list is unavailable. No payment was submitted.');
    if (query.has('fund') && !funds.some(row => row.id === query.get('fund')))
      return fallback('This TEST designation is unavailable. Choose a current giving link below.');
    const supported = Array.isArray(info.line_frequencies) && info.line_frequencies.length === intervals.size &&
      [...intervals.keys()].every(key => info.line_frequencies.includes(key));

    root.removeAttribute('aria-live');
    const form = element('form', null, {class:'giving-form'});
    form.onsubmit = event => event.preventDefault();
    const intro = element('div', null, {class:'intro'});
    const description = element('div');
    description.append(element('h1','Make a gift'),element('p','Choose a fund, amount and frequency for each gift.'));
    intro.append(description);
    const currency = field(intro, 'Currency', 'select', 'donor-currency');
    for (const code of currencies) currency.append(element('option',code,{value:code}));
    const gifts = element('div',null,{class:'gifts'});
    const summary = element('aside',null,{class:'summary','aria-label':'Gift summary'});
    const designations = designationFields(gifts,funds,currency,summary,initialFrequency);
    currency.onchange = designations.update;
    const submit = element('button', 'Continue to secure payment', {type:'submit', disabled:'', class:'giving-gold'});
    const alert = element('p', '', {role:'alert',class:'availability'});
    summary.append(submit,alert);
    form.append(intro,gifts,summary);
    root.replaceChildren(form,element('p','For supervised TEST use only. No live gift or tax receipt.',{class:'disclaimer'}));
    const details = element('div',null,{class:'details'});
    function verificationUnavailable() {
      capability = null;
      form.onsubmit = event => event.preventDefault();
      submit.disabled = true;
      form.oninput = null;
      details.remove();
      // This is a local worksheet only. No names, challenge, session or payment.
      alert.textContent = (info.confirmation_ready !== true || (matches && supported))
        ? 'TEST payment verification is unavailable. No payment was submitted.'
        : 'Preview only. Checkout is on hold while TEST setup is completed.';
    }
    if (!matches || !supported || info.confirmation_ready !== true) return verificationUnavailable();
    for (const row of info.funds) fundLabels.set(row.id,row.label);
    details.append(element('h2','Your details'),element('p','Use only approved test details and the designated test inbox.'));
    gifts.append(details);
    const name = field(details, 'Name', 'input', 'donor-name', {name: 'name', maxlength: '120'});
    const email = field(details, 'Receipt email', 'input', 'donor-email', {name: 'email', type: 'email', maxlength: '254'});
    const challengeBox = element('div', null, {class: 'giving-full'});
    // This identifies a new TEST form only. Never display the checkout capability.
    const supervision = element('details', null, {class: 'giving-full'});
    supervision.append(element('summary', 'Supervised test reference'),
      element('code', requestKey, {id: 'test-request-reference', style: 'overflow-wrap:anywhere'}));
    details.append(supervision,challengeBox);
    let challenge = null;
    await loadScript('https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit');
    const challengeWidget = window.turnstile.render(challengeBox, {
      sitekey: config.siteKey,
      action: 'nmi_giving',
      callback(value) { challenge = value; submit.disabled = busy || !challenge; },
      'expired-callback'() { challenge = null; submit.disabled = true; },
    });

    form.oninput = () => { if (!busy) alert.textContent = ''; };
    form.onsubmit = async event => {
      event.preventDefault();
      if (busy || !challenge) return;
      alert.textContent = '';
      busy = true;
      submit.disabled = true;
      let value;
      let creating = false;
      try {
        const giftCurrency = currency.value;
        if (!currencies.includes(giftCurrency)) throw Error('Select a currency.');
        const lines = designations.readLines();
        const giftFrequency = lines.every(row => row.frequency === lines[0].frequency)
          ? lines[0].frequency : 'mixed';
        capability ??= Array.from(crypto.getRandomValues(new Uint8Array(32)), byte => byte.toString(16).padStart(2, '0')).join('');
        creating = true;
        value = await boundedCall({
          action: 'create', organization_id: organization, form_id: formId, request_key: requestKey,
          capability, receipt_email: email.value, donor_name: name.value, frequency: giftFrequency,
          currency: giftCurrency, lines, challenge_token: challenge,
        }, 45000);
        if (value.sandbox === true && value.status === 'confirmation_unavailable' &&
            value.retry_automatically === false) {
          challenge = null;
          window.turnstile.remove(challengeWidget);
          name.value = email.value = '';
          return verificationUnavailable();
        }
        if (value.order_ready !== true) {
          window.turnstile.remove(challengeWidget);
          return fallback('This combination of test designations is on hold. No payment was submitted.');
        }
        const verified = review(value, lines, giftCurrency, info.funds);
        challenge = null;
        window.turnstile.remove(challengeWidget);
        busy = false;
        await payment(value, verified, giftFrequency);
      } catch (error) {
        if (value) {
          if (uuid(value.session_id)) showUnconfirmed(value.session_id, 'The sandbox order could not be verified. Check its status and do not submit another gift.');
          else fallback();
        } else {
          // The create endpoint intentionally does not identify prior donors.
          alert.textContent = creating
            ? 'We could not open this test checkout. If you already submitted a similar gift, do not submit another. Ask the giving team to check the earlier order.'
            : error.message;
          if (creating) {
            challenge = null;
            window.turnstile.reset(challengeWidget);
          }
        }
      } finally {
        busy = false;
        submit.disabled = !challenge;
      }
    };
  }

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden' && widget) {
      fallback('Secure fields were closed while the page was hidden. No payment was submitted.');
    }
  });
  window.addEventListener('pagehide', () => { capability = null; busy = false; dispose(); });
  start().catch(() => fallback('Secure sandbox giving is unavailable. Check preview availability later.'));
})();
