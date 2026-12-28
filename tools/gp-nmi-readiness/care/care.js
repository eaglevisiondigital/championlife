// Restricted to draft 237. Server checks owner/role and schedule version on every action.
(() => {
  'use strict';
  const project = 'https://rypmibgtfdynbxcrdtvc.supabase.co';
  const config = window.CHAMPION_LIFE_SUPABASE;
  if (location.origin !== 'https://deploy-preview-237--championlifechurch.netlify.app' ||
      config?.url !== project || !/^sb_publishable_[a-zA-Z0-9_-]+$/.test(config.publishableKey)) return;

  const staff = location.hash === '#staff';
  const el = id => document.getElementById(id);
  const status = text => { el('feedback').textContent = text; };
  const node = (tag, text, cls = '') => {
    const item = document.createElement(tag);
    item.textContent = text;
    item.className = cls;
    return item;
  };
  const dialog = document.querySelector('dialog');
  const labels = {at_risk:'At risk', active:'Active', lapsed:'Lapsed', cancelled:'Cancelled', review:'Under review'};
  const periods = {monthly:'Monthly', weekly:'Weekly', biweekly:'Every 2 weeks'};
  const actions = {
    replace:['Update card','Use test details only. Updating this card does not charge it today.', 'Save new card'],
    cancel:['Cancel recurring gift?', 'Stop future payments on this gift. This leaves other gifts unchanged.', 'Cancel recurring gift'],
    resend:['Resend update link?', 'Request a secure sign-in link for this donor. Delivery requires inbox confirmation.', 'Request link'],
    retry:['Retry this payment?', 'Request one retry of this failed installment. Check the amount and fund first.', 'Request retry'],
    complete:['Close follow-up?', 'Mark the staff task complete. The gift status will stay the same.', 'Close task']
  };
  let access = '', rows = [], pending = false, generation = 0, widget = null, sessionTimer;
  const enableLogin = ready => { for (const field of el('signin').elements) field.disabled = !ready; };
  const request = async (url, headers, data) => {
    const response = await fetch(url, {
      method:'POST', cache:'no-store', credentials:'omit', redirect:'error',
      headers:{'Content-Type':'application/json', ...headers},
      body:JSON.stringify(data), signal:AbortSignal.timeout(18000)
    });
    if (!response.ok) throw Error();
    return response.status === 204 ? null : response.json();
  };
  const api = (action, gift, extra) => {
    if (!access) throw Error();
    const data = gift ? {action, id:gift.id, version:gift.version, ...extra} : {action};
    return request('/api/giving-care', {Authorization:'Bearer ' + access}, data);
  };
  const money = gift => new Intl.NumberFormat('en-US', {
    style:'currency', currency:gift.currency, currencyDisplay:'code'
  }).format(gift.cents / 100);

  function dispose() {
    generation++;
    el('confirm').onclick = null;
    el('agree').onchange = null;
    el('confirm').disabled = true;
    el('agree').checked = false;
    try { widget?.destroy(); } catch { /* Always remove the field host and its frame. */ }
    widget = null;
    el('fields').replaceChildren();
    dialog.close();
  }
  function clear() {
    access = '';
    rows = [];
    clearTimeout(sessionTimer);
    pending = false;
    el('gifts').replaceChildren();
    for (const key of ['fund','processor','status']) el(key).replaceChildren();
    el('dashboard').hidden = true;
    el('login').hidden = false;
    el('signin').reset();
    dispose();
    el('summary').textContent = '';
    enableLogin(true);
  }
  el('logout').onclick = async () => {
    const bearer = access;
    clear();
    status('Signed out of this tab.');
    try {
      await request(project + '/auth/v1/logout?scope=local',
        {apikey:config.publishableKey, Authorization:'Bearer ' + bearer}, {});
    } catch {
      if (!access) status('This tab was cleared. Server sign-out could not be confirmed.');
    }
  };
  window.addEventListener('pagehide', clear);
  window.addEventListener('hashchange', () => location.reload());
  if (staff) {
    el('title').textContent = 'Staff sign-in';
    el('intro').textContent = 'Use your TEST staff account to review recurring gifts and follow up with donors.';
    el('switch').textContent = 'Donor sign-in';
    el('switch').href = location.pathname;
    el('heading').textContent = 'Recurring gift follow-up';
    el('filters').hidden = false;
  }
  el('audience').textContent = staff ? 'Giving admin' : 'My giving';
  if (document.body.dataset.held==='true') {
    el('signin').hidden = true;
    el('intro').textContent = staff ? 'Review recurring gifts and follow-up tasks here when TEST access opens.' :
      'Manage your recurring gifts here when TEST access opens.';
    status('Preview only. Sign-in and card changes are on hold.');
    return;
  }
  el('signin').onsubmit = async event => {
    event.preventDefault();
    if (el('password').disabled || access) return;
    enableLogin(false);
    status('Signing in…');
    const current = generation;
    try {
      const auth = await request(project + '/auth/v1/token?grant_type=password',
        {apikey:config.publishableKey}, {email:el('email').value.trim(), password:el('password').value});
      if (current !== generation) return;
      if (typeof auth.access_token !== 'string' || !auth.access_token ||
          !Number.isFinite(auth.expires_in) || auth.expires_in < 1) throw Error();
      access = auth.access_token;
      sessionTimer = setTimeout(() => { clear(); status('Sign in again to continue.'); },
        Math.min(3600, auth.expires_in) * 1000);
      el('login').hidden = true;
      el('dashboard').hidden = false;
      el('heading').focus();
      await refresh();
    } catch {
      if (current !== generation) return;
      clear();
      status('Sign-in failed. Check your TEST email and password.');
    } finally { if (current === generation) el('password').value = ''; }
  };

  async function refresh(message = '') {
    if (!access || pending) return;
    const current = generation;
    pending = true;
    rows = [];
    el('gifts').replaceChildren();
    status('Checking recurring gifts…');
    try {
      const {gifts} = await api(staff ? 'staff' : 'list');
      if (current !== generation) return;
      if (!Array.isArray(gifts) || !gifts.every(g => g?.id && Number.isInteger(g.version) &&
          Number.isSafeInteger(g.cents) && g.cents > 0 && ['USD','CAD'].includes(g.currency) &&
          g.fund && Object.hasOwn(labels,g.status) && Object.hasOwn(periods,g.frequency))) throw Error();
      rows = gifts;
      if (staff) for (const key of ['fund','processor','status']) {
        const menu = el(key);
        const previous = menu.value;
        const values = new Set(rows.map(g => g[key]).filter(Boolean));
        menu.replaceChildren(new Option('All', ''));
        for (const value of values) menu.add(new Option(key === 'status' ? labels[value] : value, value));
        if (values.has(previous)) menu.value = previous;
        menu.onchange = draw;
      }
      draw();
      status(message);
    } catch {
      if (current === generation) {
        rows = [];
        status('The TEST draft is unavailable for this account. Check access and confirm the TEST service is installed.');
      }
    } finally { if (current === generation) pending = false; }
  }
  function draw() {
    const list = el('gifts');
    list.replaceChildren();
    for (const g of rows) {
      if (staff && ['fund','processor','status'].some(key => el(key).value && el(key).value !== g[key])) continue;
      const card = node('article','');
      const title = node('div','','row');
      title.append(node('h2',g.fund), node('span',labels[g.status],'badge ' + g.status));
      const facts = node('dl','');
      const add = (name, value) => {
        if (!value) return;
        const pair = node('div','');
        pair.append(node('dt',name),node('dd',value));
        facts.append(pair);
      };
      add(periods[g.frequency],money(g));
      if (staff) {
        add('Processor',g.processor);
        add('Gift reference',g.id);
        if (g.followUp) add('Follow-up','Open');
      } else if (/^\d{4}$/.test(g.last4)) add('Card','•••• ' + g.last4);
      add('Card expires',g.expiry);
      if (g.status === 'active') add('Next gift',g.nextDue);
      if (g.status === 'at_risk') add('Next retry',g.retryOn);
      card.append(node('p',g.brand || 'Recurring giving','label'),title,facts);
      if (g.status === 'review') card.append(node('p','Payment under review. Please wait for confirmation before trying again.'));
      if (g.status === 'lapsed') card.append(node('p','Automatic retries have stopped. A successful payment resumes the schedule.'));
      const buttons = node('div','','actions');
      function action(name, text, cls) {
        const button = node('button',text,cls);
        button.onclick = () => { if (!pending && rows.includes(g)) openAction(name, g); };
        buttons.append(button);
      }
      if (staff) {
        if (['at_risk','lapsed'].includes(g.status)) {
          action('resend','Resend update link');
          action('retry','Manual retry','secondary');
        }
        if (g.followUp) action('complete','Complete follow-up','secondary');
      } else if (!['cancelled','review'].includes(g.status)) {
        action('replace','Update card');
        action('cancel','Cancel gift','secondary');
      }
      card.append(buttons);
      list.append(card);
    }
    if (!list.children.length) list.append(node('p',staff ? 'No gifts match this view.' : 'You have no recurring gifts.'));
  }

  async function openAction(name, gift) {
    const current = ++generation;
    const [title, detail, accept] = actions[name];
    el('question').textContent = title;
    el('summary').textContent = [gift.fund, money(gift), periods[gift.frequency]].join(' · ');
    el('detail').textContent = detail;
    el('consent').hidden = name !== 'replace';
    const confirm = el('confirm');
    confirm.textContent = accept;
    confirm.disabled = name === 'replace';
    dialog.showModal();
    let token = null;
    confirm.onclick = async () => {
      if (pending || confirm.disabled || current !== generation || !rows.includes(gift)) return;
      if (name === 'replace' && (!token || !el('agree').checked)) return;
      pending = true;
      const extra = token ? {token,consent:true} : {};
      token = null;
      dispose();
      const attempt = generation;
      el('gifts').replaceChildren();
      rows = [];
      status('Checking the request…');
      let message;
      try {
        const result = await api(name, gift, extra);
        if (result.ok !== true) throw Error();
        message = name === 'replace' ? 'Card updated.' : name === 'cancel' ? 'Recurring gift cancelled.' :
          name === 'complete' ? 'Follow-up closed.' : 'Request recorded. Check status before repeating it.';
      } catch {
        message = 'Result unconfirmed. Check the gift before trying again.';
      }
      if (generation !== attempt) return;
      pending = false;
      await refresh(message);
    };
    if (name !== 'replace') return;
    try {
      const settings = await api('fields', gift);
      if (current !== generation) return;
      if (settings.merchantId !== '1376550' || settings.testMode !== true || settings.currency !== gift.currency ||
          !/^[A-Za-z0-9]{6}(-[A-Za-z0-9]{6}){3}$/.test(settings.component_key)) throw Error();
      if (!window.NmiSandboxComponent) await new Promise((resolve,reject) => {
        const script = document.createElement('script');
        script.onload = resolve;
        script.onerror = reject;
        script.src = '/assets/js/nmi-component.js';
        document.head.append(script);
      });
      if (current !== generation) return;
      const sdk = window.NmiSandboxComponent;
      const metadata = await sdk.createNmiToken(settings.component_key);
      if (current !== generation) return;
      if (String(metadata.merchantId) !== '1376550' || metadata.testMode !== true ||
          !Array.isArray(metadata.currencies) || !metadata.currencies.includes(gift.currency)) throw Error();
      const ready = () => { confirm.disabled = !token || !el('agree').checked; };
      el('agree').onchange = ready;
      widget = sdk.mountNmiPayments(el('fields'), {
        tokenizationKey:settings.component_key, layout:'multiLine', paymentMethods:['card'], appearance:{},
        onChange(event) {
          if (current !== generation || pending) return;
          token = event.complete === true && typeof event.token === 'string' &&
            /^[A-Za-z0-9_-]{8,256}$/.test(event.token) && /[A-Za-z]/.test(event.token) ? event.token : null;
          ready();
        }
      });
    } catch {
      if (current !== generation) return;
      dispose();
      status('Secure TEST card fields are unavailable. No update was requested.');
    }
  }
  el('refresh').onclick = () => refresh();
  el('back').onclick = dispose;
  dialog.oncancel = event => { event.preventDefault(); dispose(); };
  enableLogin(true);
  status('');
})();
