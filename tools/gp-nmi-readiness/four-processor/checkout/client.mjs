// Private, supervised 1370202 checkout. No automatic start or merchant fallback.
const funds = new Map([
  ['1211', 'General Offering'], ['1212', 'Tithe'],
  ['21132', 'SowGo Outreach Monthly Partner'], ['21131', 'SowGo Outreach One Time'],
  ['4144', 'St Thomas Missions Payments'], ['1217', 'Guest Minister'],
  ['1214', 'Champion Kids'], ['1215', 'Champion Youth'],
]);
const outreach = new Set(['21132', '21131', '4144']);
const merchant = '1370202';
const validToken = value => typeof value === 'string' && /^[A-Za-z0-9_-]{8,256}$/.test(value) &&
  !/^\d{13,19}$/.test(value);
const validOrder = id => typeof id === 'string' &&
  /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(id);
const node = (tag, text = '', attrs = {}) => {
  const el = document.createElement(tag);
  for (const [name, value] of Object.entries(attrs)) el.setAttribute(name, value);
  el.textContent = text;
  return el;
};
const money = (n, currency) => currency + ' ' + Math.floor(n / 100) + '.' + String(n % 100).padStart(2, '0');
const total = lines => lines.reduce((sum, line) => sum + Number(line.amount_minor), 0);

function amount(input) {
  if (!/^[1-9]\d{0,3}(\.\d{1,2})?$/.test(input)) return null;
  const [units, cents = ''] = input.split('.');
  return units + cents.padEnd(2, '0');
}

function labelled(name, input) {
  const label = node('label', name);
  label.append(input);
  return label;
}

// The pinned SDK widget would normally request a second token after its
// metadata probe. Its isolated frame uses one external creation and gives
// the widget that same verified initialization. No change to host fetch or
// the SDK. Only verified TEST metadata can reach the mount step.
function secureFields({container, publicKey, currency, onToken, onHold}) {
  if (location.origin !== 'https://deploy-preview-237--championlifechurch.netlify.app' ||
      top !== self || !isSecureContext) throw Error('Wrong TEST origin');
  const provider = 'https://secure.nmi.com';
  const frame = node('iframe', '', {title: 'NMI test card fields'});
  frame.inert = true;
  frame.style.visibility = 'hidden';
  container.append(frame);
  const win = frame.contentWindow;
  const doc = frame.contentDocument;
  const request = win.fetch.bind(win);
  const life = new AbortController();
  let creating = false, closed = false, issued, widget, size, initialization;
  const timeout = setTimeout(fail, 30000);

  function dispose() {
    if (closed) return;
    closed = true;
    clearTimeout(timeout);
    life.abort();
    initialization = issued = null;
    size?.disconnect();
    try { widget?.destroy(); } finally { frame.remove(); }
  }
  function fail() {
    if (closed) return;
    dispose();
    onHold();
  }

  // Only messages from this widget's secure child frames are intended for
  // the SDK. No card details or lookupData enter checkout state.
  const fieldRoot = () => doc.querySelector('nmi-pay-widget')?.shadowRoot || doc;
  win.addEventListener('message', event => {
    const child = [...fieldRoot().querySelectorAll('iframe')].find(el => el.contentWindow === event.source);
    if (closed || event.origin !== provider || !child || new URL(child.src).searchParams.get('token') !== issued)
      event.stopImmediatePropagation();
  }, true);

  // SDK 1.1.1 initializes three placeholder iframes while awaiting metadata.
  // Wait for those navigations to finish so none can replace a verified field.
  function placeholdersReady() {
    const ids = new Set(['ccnumber','ccexp','cvv']);
    return new Promise((resolve, reject) => {
      const host = fieldRoot();
      const loaded = event => {
        if (event.target.tagName !== 'IFRAME') return;
        const url = new URL(event.target.src);
        if (url.origin !== provider || url.searchParams.get('token') !== 'placeholder') return;
        ids.delete(url.searchParams.get('elementId'));
        if (!ids.size) {
          host.removeEventListener('load', loaded, true);
          resolve();
        }
      };
      host.addEventListener('load', loaded, {capture:true,signal:life.signal});
      life.signal.addEventListener('abort', reject, {once:true});
    });
  }

  win.fetch = async (url, options) => {
    try {
      if (closed || options?.method !== 'POST') throw Error();
      const init = url === provider + '/token/api/create';
      if (init) {
        const form = new URLSearchParams(options.body);
        if (form.get('tokenizationKey') !== publicKey) throw Error();
        if (creating) {
          if (!initialization || initialization.body !== options.body) throw Error();
          const cached = initialization.response;
          initialization = null;
          await placeholdersReady();
          return cached;
        }
        creating = true;
      } else {
        if (url !== provider + '/token/api/lookup' || !issued) throw Error();
        const lookup = JSON.parse(options.body);
        if (lookup.tokenizationKey !== publicKey || lookup.tokenId !== issued) throw Error();
      }
      const response = await request(url, {...options, redirect: 'error', credentials: 'omit',
        cache: 'no-store', signal: AbortSignal.timeout(12000)});
      if (closed || !response.ok) throw Error();
      if (init) {
        const info = await response.clone().json();
        if (closed || info.testMode !== true || String(info.merchantId) !== merchant ||
            !Array.isArray(info.currencies) || !info.currencies.includes(currency) ||
            !validToken(info.token)) throw Error();
        issued = info.token;
        initialization = {body: options.body, response: response.clone()};
      } else {
        const info = await response.clone().json();
        if (info?.testMode !== true || String(info.merchantId) !== merchant ||
            (info.token !== undefined && info.token !== issued)) throw Error();
      }
      return response;
    } catch {
      fail();
      throw Error('TEST fields unavailable');
    }
  };
  const script = doc.createElement('script');
  script.src = location.origin + '/assets/js/nmi-component.js';
  script.onerror = fail;
  script.onload = async () => {
    if (closed) return;
    try {
      const metadata = await win.NmiSandboxComponent.createNmiToken(publicKey);
      if (closed || !issued || metadata.token !== issued) return fail();
      const host = doc.createElement('div');
      doc.body.append(host);
      size = new ResizeObserver(() => {
        if (!closed) frame.style.height = Math.max(180, host.offsetHeight + 20) + 'px';
      });
      size.observe(host);
      widget = win.NmiSandboxComponent.mountNmiPayments(host, {
        tokenizationKey: publicKey, paymentMethods: ['card'], layout: 'multiLine', appearance: {},
        onFieldsAvailable() {
          if (closed || !issued) return;
          clearTimeout(timeout);
          frame.style.visibility = 'visible';
          frame.inert = false;
        },
        onChange(event) {
          if (closed) return;
          if (!issued || (event.complete && event.token !== issued)) return fail();
          onToken(event.complete === true ? issued : null);
        },
      });
    } catch { fail(); }
  };
  doc.head.append(script);
  return dispose;
}

const states = {
  settled: 'All TEST transactions settled.',
  captured: 'The TEST payment was captured. Settlement is unconfirmed.',
  review: 'The payment needs review. It may have gone through.',
  declined: 'The test payment was declined.',
  partial: 'Only part of this order went through. Contact the giving team.',
};
const descriptions = new Map([
  ['ready','Not submitted'], ['dispatching','Unconfirmed'], ['review','Needs review'],
  ['declined','Declined'], ['captured','Captured'], ['settled','Settled'],
]);
function matches(result, order, lines, currency) {
  if (result?.order !== order || !Object.hasOwn(states, result.status) ||
      !Array.isArray(result.lines) || result.lines.length !== lines.length) return false;
  for (const line of lines) {
    const row = result.lines.find(x => x?.code === line.code);
    if (!row || row.amount_minor !== line.amount_minor || row.currency !== currency ||
        !descriptions.has(row.status)) return false;
  }
  const paid = result.lines.filter(x => ['captured','settled'].includes(x.status)).length;
  if (result.status === 'settled') return result.lines.every(x => x.status === 'settled');
  if (result.status === 'captured') return paid === lines.length;
  if (result.status === 'partial') return paid > 0 && paid < lines.length;
  if (result.status === 'declined') return !paid && result.lines.some(x => x.status === 'declined');
  return true;
}

const mounted = new WeakSet();

export async function mount({root, api, fields = secureFields}) {
  if (mounted.has(root)) return;
  mounted.add(root);
  let phase = 'checking', dispose, token, order, lines, currency;
  function clearFields() {
    token = null;
    dispose?.();
    dispose = null;
  }
  const alert = text => node('p', text, {role:'alert'});
  function hold(message = 'Checkout is on hold. No payment was submitted.') {
    phase = 'held';
    clearFields();
    root.replaceChildren(alert(message));
    if (order) root.append(node('p', 'Order ' + order, {class:'ref'}));
  }
  // Deadlines only affect the display. Neither reserve nor submit is retried.
  async function call(body, ms = 15000) {
    let timer;
    try {
      return await Promise.race([api(body), new Promise((_, reject) => {
        timer = setTimeout(() => reject(Error('Timed out')), ms);
      })]);
    } finally { clearTimeout(timer); }
  }

  function review(result) {
    phase = 'result';
    const ok = matches(result, order, lines, currency);
    const state = ok ? result.status : 'review';
    root.replaceChildren(node('h2', 'TEST order'), node('p', 'Order ' + order, {class:'ref'}),
      node('p', states[state] + (state === 'settled' ? '' : ' Do not submit again.'), {role:'status'}));
    if (ok) {
      const list = node('ul');
      for (const row of result.lines) {
        const item = node('li');
        item.append(node('span', funds.get(row.code) + ' · ' + descriptions.get(row.status)),
          node('strong', money(row.amount_minor, currency)));
        list.append(item);
      }
      root.append(list);
    }
    if (state === 'declined' || state === 'settled') return;
    const check = node('button', 'Check status', {type:'button', id:'status'});
    check.onclick = async () => {
      if (phase !== 'result' || !check.isConnected) return;
      phase = 'reading';
      check.disabled = true;
      const current = await call({action:'status',order}).catch(() => null);
      if (phase === 'reading') review(current);
    };
    root.append(check);
  }

  function payment(publicKey) {
    const container = node('div');
    const pay = node('button', 'Give ' + money(total(lines), currency) + ' in TEST', {
      id:'pay', type:'button', class:'primary', disabled:'',
    });
    const list = node('ul');
    for (const line of lines) {
      const item = node('li');
      item.append(node('span', funds.get(line.code)), node('strong', money(line.amount_minor, currency)));
      list.append(item);
    }
    root.replaceChildren(node('h2', 'Review your test gift'), node('p', 'Order ' + order, {class:'ref'}),
      list, node('p', 'Enter the approved test card once for this order.'), container, pay);
    phase = 'fields';
    dispose = fields({container, publicKey, currency,
      onToken(value) {
        if (phase !== 'fields') return;
        token = validToken(value) ? value : null;
        pay.disabled = !token;
      },
      onHold() { if (phase === 'fields') hold(); },
    });
    pay.onclick = async () => {
      if (phase !== 'fields' || !token || pay.disabled) return;
      phase = 'submitting';
      pay.disabled = true;
      const body = {action:'submit', order, payment_token:token};
      clearFields();
      root.replaceChildren(node('p', 'Submitting TEST order ' + order + '. Do not submit again.', {role:'status'}));
      const result = await call(body, 90000).catch(() => null);
      if (phase === 'submitting') review(result);
    };
  }

  window.addEventListener('pagehide', () => {
    if (phase === 'submitting' || phase === 'reading') review(null);
    else if (phase !== 'result') hold();
    clearFields();
  }, {once:true});
  const gate = await call({action:'availability'}).catch(() => null);
  if (phase === 'checking' && gate?.available === false && gate.existing) {
    const saved = gate.existing;
    if (!validOrder(saved.order) || !Array.isArray(saved.lines) || !saved.lines.length ||
        saved.lines.length > funds.size || !saved.lines.every(line => funds.has(line?.code) &&
          typeof line.amount_minor === 'string' && /^[1-9]\d{2,5}$/.test(line.amount_minor)) ||
        new Set(saved.lines.map(line => line.code)).size !== saved.lines.length ||
        !['USD','CAD'].includes(saved.lines[0].currency)) return hold('Check the existing order with the giving team. Do not submit again.');
    order = saved.order;
    lines = saved.lines;
    currency = lines[0].currency;
    return review(saved);
  }
  if (phase !== 'checking' || gate?.available !== true || gate.merchant !== merchant ||
      gate.testMode !== true || (Object.hasOwn(gate,'saveCard') && typeof gate.saveCard !== 'boolean')) return hold();
  // The signed one-time case has its own consent. Never infer it from a
  // one-line selection in the legacy checkout or from a Vault failure.
  const once = gate.saveCard === false;
  if (once && !['USD','CAD'].includes(gate.currency)) return hold();
  const fixed = {code:'1211', amount:'5.00', currency:gate.currency};
  // The draft operator bridge only verifies availability. Never offer a
  // reservation, payment component or consent form in that view.
  if (Object.hasOwn(gate,'reviewOnly')) {
    if (gate.reviewOnly !== true || !once || fixed.currency !== 'USD') return hold();
    phase = 'held';
    root.replaceChildren(node('h2','Test checkout review'),
      node('p',funds.get(fixed.code) + ' · USD ' + fixed.amount + ' · One time'),
      node('p','Payments are off. No order was reserved or submitted.',{role:'status'}));
    return;
  }
  phase = 'editing';
  const form = node('form');
  const toolbar = node('div', '', {class:'toolbar'});
  const unit = node('select', '', {id:'currency'});
  for (const code of once ? [fixed.currency] : ['USD','CAD']) unit.add(new Option(code,code));
  unit.disabled = once;
  toolbar.append(node('h2',once ? 'One-time TEST gift' : 'Choose your funds'), labelled('Currency',unit));
  const rows = node('div');
  const add = node('button','+ Add a fund',{type:'button',id:'add'});
  const sum = node('div', '', {class:'total'});
  const consent = node('input','',{id:'consent',type:'checkbox',required:''});
  const approval = node('label');
  approval.className = 'consent';
  approval.append(consent, node('span',once
    ? `I authorize one ${fixed.currency} ${fixed.amount} TEST gift to ${funds.get(fixed.code)}. My card will not be saved for future use.`
    : 'I authorize NMI to store the test payment method for this checkout and use it across processors for one transaction per selected fund. No future payments.'));
  const error = alert('');
  const next = node('button','Continue to test card',{id:'reserve',class:'primary',type:'submit'});
  const selections = () => Array.from(rows.children, row => ({
    code:row.querySelector('.fund').value, amount_minor:amount(row.querySelector('.amount').value),
  }));
  function update() {
    const items = selections();
    const n = items.length;
    for (const remove of rows.querySelectorAll('button')) remove.disabled = n === 1;
    add.disabled = n === funds.size;
    sum.replaceChildren(node('span','Total today'),node('strong',
      items.some(x => !x.amount_minor) ? 'Incomplete' : money(total(items), unit.value)));
    consent.checked = false;
    error.textContent = '';
  }
  function addLine() {
    if (phase !== 'editing' || rows.childElementCount >= (once ? 1 : funds.size)) return;
    const row = node('div', '', {class:'line'});
    const select = node('select', '', {class:'fund', required:''});
    const group = node('optgroup', '', {label:'Outreach'});
    for (const [code, name] of funds) {
      if (once && code !== fixed.code) continue;
      if (outreach.has(code) && !group.parentElement) select.append(group);
      (outreach.has(code) ? group : select).append(new Option(name, code));
    }
    select.value = once ? fixed.code : '1211';
    const input = node('input', '', {class:'amount', inputmode:'decimal',required:'',maxlength:'7',placeholder:'0.00'});
    if (once) {
      select.disabled = true;
      input.value = fixed.amount;
      input.readOnly = true;
    }
    const remove = node('button','Remove',{type:'button'});
    remove.onclick = () => { if (rows.childElementCount > 1) { row.remove(); update(); add.focus(); } };
    row.append(labelled('Fund',select), labelled('Amount',input));
    if (!once) row.append(remove);
    row.oninput = update;
    rows.append(row);
    update();
    if (rows.childElementCount > 1) select.focus();
  }
  add.onclick = addLine;
  unit.onchange = update;
  form.append(toolbar, rows);
  if (!once) form.append(add);
  form.append(sum, approval, error, next);
  form.onsubmit = async event => {
    event.preventDefault();
    if (phase !== 'editing' || !consent.checked) return;
    lines = selections();
    currency = unit.value;
    if (once && (currency !== fixed.currency || lines.length !== 1 ||
        lines[0].code !== fixed.code || lines[0].amount_minor !== amount(fixed.amount))) return hold();
    if (!['USD','CAD'].includes(currency) || !lines.length || lines.length > funds.size ||
        lines.some(x => !funds.has(x.code) || !x.amount_minor) ||
        new Set(lines.map(x => x.code)).size !== lines.length) {
      error.textContent = 'Choose a different fund for each line and enter 1.00 to 9,999.99 per fund.';
      return;
    }
    phase = 'reserving';
    root.replaceChildren(node('p','Reserving your TEST order…',{role:'status'}));
    try {
      const reply = await call({action:'reserve',lines:structuredClone(lines),currency,
        consent:once ? 'checkout-once-v1' : true});
      if (phase !== 'reserving') return;
      if (!validOrder(reply?.order) || typeof reply.publicKey !== 'string' ||
          !/^[A-Za-z0-9]{6}(-[A-Za-z0-9]{6}){3}$/.test(reply.publicKey)) return hold();
      order = reply.order;
      payment(reply.publicKey);
    } catch { hold(); }
  };
  addLine();
  root.replaceChildren(form);
}
