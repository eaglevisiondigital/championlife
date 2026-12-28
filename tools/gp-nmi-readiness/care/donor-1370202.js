// PR 237 only. Server authorization, ownership and provider verification are required
// on every operation. This client has no checkout, charge, fallback or retry action.
(() => {
  'use strict';
  const project = 'https://rypmibgtfdynbxcrdtvc.supabase.co';
  const merchant = '1370202';
  const config = window.CHAMPION_LIFE_SUPABASE;
  if (location.origin !== 'https://deploy-preview-237--championlifechurch.netlify.app' ||
      !/^\/giving-care(?:\/1370202)?\/?$/.test(location.pathname) || location.search ||
      top !== self || !isSecureContext || config?.url !== project ||
      !/^sb_publishable_[a-zA-Z0-9_-]+$/.test(config.publishableKey)) return;
  if (location.hash === '#staff') {
    location.replace('/giving-care/1376550/#staff');
    return;
  }
  if (location.hash) return;

  const el = id => document.getElementById(id);
  const dialog = document.querySelector('dialog');
  const message = text => { el('feedback').textContent = text; };
  const actions = {replace:'Update card', amount:'Change amount', frequency:'Change frequency'};
  const periods = {weekly:'Weekly', biweekly:'Every two weeks', monthly:'Monthly'};
  const statuses = {active:'Active', paused:'Paused', cancelled:'Cancelled', review:'Under review',
    at_risk:'Payment issue', lapsed:'Lapsed'};
  const uuid = id => typeof id === 'string' && /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/.test(id);
  const money = gift => new Intl.NumberFormat('en-US', {style:'currency', currency:gift.currency,
    currencyDisplay:'code'}).format(gift.cents / 100);
  const node = (name, text, className='') => {
    const n = document.createElement(name);
    n.className = className;
    n.textContent = text;
    return n;
  };
  const check = ok => { if (!ok) throw Error('TEST donor care unavailable'); };
  let session, timer, sessionId = 0, rows = [], pending = false, edit, unmount;
  const loginEnabled = enabled => {
    for (const field of el('signin').elements) field.disabled = !enabled;
  };
  function closeEditor() {
    edit = null;
    unmount?.();
    unmount = null;
    el('fields').replaceChildren();
    el('change').reset();
    el('confirm').disabled = el('agree').disabled = true;
    el('summary').textContent = el('review').textContent = '';
    dialog.close();
  }
  function clear() {
    sessionId++;
    clearTimeout(timer);
    session = null;
    rows = [];
    pending = false;
    closeEditor();
    el('gifts').replaceChildren();
    el('dashboard').hidden = true;
    el('login').hidden = false;
    el('signin').reset();
    el('refresh').disabled = false;
    loginEnabled(true);
    message('');
  }
  async function request(path, body, bearer) {
    const response = await fetch(project + path, {
      method:'POST', credentials:'omit', cache:'no-store', redirect:'error',
      headers:{'Content-Type':'application/json', apikey:config.publishableKey,
        ...(bearer ? {Authorization:'Bearer ' + bearer} : {})},
      body:JSON.stringify(body), signal:AbortSignal.timeout(15000)
    });
    check(response.ok);
    return response.status === 204 ? null : response.json();
  }
  async function api(body) {
    const auth = session;
    check(auth && auth.expires > Date.now());
    const result = await request('/functions/v1/gp-1370202-donor-care', body, auth.access);
    check(auth === session && auth.expires > Date.now() && result?.merchantId === merchant &&
      result.testMode === true && result.ownerId === auth.owner);
    return result;
  }
  el('signin').onsubmit = async event => {
    event.preventDefault();
    if (session || el('password').disabled) return;
    loginEnabled(false);
    const current = ++sessionId;
    message('Signing in…');
    try {
      const data = await request('/auth/v1/token?grant_type=password',
        {email:el('email').value.trim(), password:el('password').value});
      if (current !== sessionId) return;
      check(uuid(data?.user?.id) && typeof data.access_token === 'string' && data.access_token &&
        Number.isSafeInteger(data.expires_in) && data.expires_in > 0);
      const duration = Math.min(3600, data.expires_in) * 1000;
      session = {access:data.access_token, owner:data.user.id, expires:Date.now() + duration};
      timer = setTimeout(() => { clear(); message('Your TEST session ended. Sign in again.'); }, duration);
      el('signin').reset();
      el('login').hidden = true;
      el('dashboard').hidden = false;
      el('heading').focus();
      await refresh();
    } catch {
      if (current !== sessionId) return;
      clear();
      message('Unable to sign in. Check your TEST email and password.');
    }
  };
  el('logout').onclick = async () => {
    const access = session?.access;
    clear();
    const current = sessionId;
    message('Signed out of this tab.');
    if (access) try {
      await request('/auth/v1/logout?scope=local', {}, access);
    } catch {
      if (current === sessionId) message('This tab was cleared. Server sign-out could not be confirmed.');
    }
  };
  addEventListener('pagehide', clear);
  addEventListener('hashchange', () => location.reload());

  const bound = gift => gift.methodBound === true && typeof gift.last4 === 'string' && /^\d{4}$/.test(gift.last4);
  const canEdit = (gift, action) => gift.status === 'active' && bound(gift) && gift.editable.includes(action);
  async function list() {
    const {gifts} = await api({action:'list'});
    check(Array.isArray(gifts) && gifts.every(g => uuid(g?.id) && Number.isSafeInteger(g.version) &&
      g.version >= 0 && typeof g.fund === 'string' && g.fund.trim() && g.fund.length <= 120 &&
      Number.isSafeInteger(g.cents) && g.cents > 0 && ['USD','CAD'].includes(g.currency) &&
      Object.hasOwn(periods,g.frequency) && Object.hasOwn(statuses,g.status) &&
      Array.isArray(g.editable) && g.editable.every(a => Object.hasOwn(actions,a))) &&
      new Set(gifts.map(g => g.id)).size === gifts.length);
    return gifts;
  }
  function draw() {
    const list = el('gifts');
    list.replaceChildren();
    if (!rows.length) list.append(node('p','No recurring gifts are linked to this TEST account.'));
    for (const gift of rows) {
      const card = node('article','');
      const header = node('div','','row');
      header.append(node('h2',gift.fund), node('span',statuses[gift.status],'badge ' + gift.status));
      const facts = node('dl','');
      for (const [name,value] of [['Amount',money(gift)],['Frequency',periods[gift.frequency]],
        ['Card on file',bound(gift) ? '•••• ' + gift.last4 : 'No verified card']]) {
        const pair = node('div','');
        pair.append(node('dt',name),node('dd',value));
        facts.append(pair);
      }
      const buttons = node('div','','actions');
      for (const [action,label] of Object.entries(actions)) {
        const button = node('button',label,action === 'replace' ? '' : 'secondary');
        button.disabled = !canEdit(gift, action);
        button.onclick = () => openEditor(gift, action);
        buttons.append(button);
      }
      card.append(header, facts);
      if (!Object.keys(actions).some(a => canEdit(gift,a)))
        card.append(node('p','Changes are on hold for this gift.'));
      card.append(buttons);
      list.append(card);
    }
  }
  function busy(text) {
    pending = true;
    rows = [];
    el('refresh').disabled = true;
    el('gifts').replaceChildren();
    message(text);
  }
  async function refresh() {
    if (pending || edit || !session) return;
    const current = sessionId;
    busy('Checking your recurring gifts…');
    try {
      const gifts = await list();
      if (current !== sessionId) return;
      rows = gifts;
      draw();
      message('');
    } catch {
      if (current === sessionId)
        message('Gift management is unavailable for this TEST account. No changes can be made.');
    } finally {
      if (current === sessionId) pending = el('refresh').disabled = false;
    }
  }
  el('refresh').onclick = refresh;

  function review() {
    const {gift, action, token} = edit;
    let text = '';
    edit.change = null;
    if (action === 'amount') {
      const raw = el('amount').value;
      if (/^[1-9]\d{0,3}(\.\d{1,2})?$/.test(raw)) {
        const [units, fraction=''] = raw.split('.');
        const cents = Number(units + fraction.padEnd(2,'0'));
        if (cents !== gift.cents) edit.change = {cents};
      }
      text = 'Enter a different amount from 1.00 to 9,999.99 in ' + gift.currency + '.';
    } else if (action === 'frequency') {
      const frequency = el('frequency').value;
      if (Object.hasOwn(periods,frequency) && frequency !== gift.frequency) edit.change = {frequency};
      text = 'Choose a different frequency.';
    } else {
      if (token) edit.change = {token};
      text = 'Use only a TEST card in the secure fields.';
    }
    if (edit.change) {
      const terms = {...gift, ...edit.change};
      text = 'Future gifts to ' + gift.fund + ' · ' + money(terms) + ' · ' + periods[terms.frequency] +
        (action === 'replace' ? ' · Store the new TEST card for this gift.' : ' · Card ending ' + gift.last4 + '.');
    }
    el('review').textContent = text;
    el('agree').checked = false;
    el('agree').disabled = !edit.change;
    el('confirm').disabled = true;
  }
  async function openEditor(gift,action) {
    if (pending || edit || !rows.includes(gift) || !canEdit(gift,action)) return;
    const current = edit = {gift,action};
    el('question').textContent = actions[action];
    el('summary').textContent = [gift.fund, money(gift), periods[gift.frequency], 'Card ending ' + gift.last4].join(' · ');
    el('currency').textContent = '(' + gift.currency + ')';
    el('amount-label').hidden = action !== 'amount';
    el('frequency-label').hidden = action !== 'frequency';
    el('frequency').value = gift.frequency;
    review();
    dialog.showModal();
    if (action !== 'replace') {
      el(action).focus();
      return;
    }
    const unavailable = () => {
      if (edit !== current) return;
      closeEditor();
      message('Secure TEST card fields are unavailable. No update was requested.');
    };
    try {
      const data = await api({action:'fields',id:gift.id,version:gift.version});
      if (current !== edit) return;
      check(data.id === gift.id && data.version === gift.version && data.currency === gift.currency &&
        /^[A-Za-z0-9]{6}(-[A-Za-z0-9]{6}){3}$/.test(data.component_key));
      unmount = cardFields(data.component_key, gift.currency, token => {
        if (edit !== current || current.token === token) return;
        current.token = token;
        review();
      }, unavailable);
    } catch { unavailable(); }
  }
  el('back').onclick = closeEditor;
  dialog.oncancel = event => { event.preventDefault(); closeEditor(); };
  el('amount').oninput = el('frequency').onchange = () => { if (edit) review(); };
  el('agree').onchange = () => { el('confirm').disabled = !edit?.change || !el('agree').checked; };
  el('change').onsubmit = async event => {
    event.preventDefault();
    if (!edit?.change || pending || el('confirm').disabled || !el('agree').checked) return;
    const {gift,action,change} = edit;
    if (!rows.includes(gift) || !canEdit(gift,action)) return;
    const current = sessionId, requestId = crypto.randomUUID();
    closeEditor();
    busy('Verifying your change…');
    try {
      const ack = await api({action,id:gift.id,version:gift.version,requestId,consent:true,...change});
      check(ack.ok === true && ack.verified === true && ack.id === gift.id && ack.requestId === requestId &&
        Number.isSafeInteger(ack.version) && ack.version > gift.version);
      const gifts = await list();
      if (current !== sessionId) return;
      const saved = gifts.find(g => g.id === gift.id);
      check(saved && saved.version === ack.version && saved.currency === gift.currency &&
        saved.fund === gift.fund && saved.status === 'active' && bound(saved) &&
        saved.frequency === (change.frequency ?? gift.frequency) && saved.cents === (change.cents ?? gift.cents) &&
        saved.last4 === (action === 'replace' ? ack.last4 : gift.last4));
      rows = gifts;
      draw();
      message('Change verified for ' + gift.fund + '.');
    } catch {
      if (current === sessionId)
        message('The change could not be confirmed. Refresh gifts to check the result before trying again.');
    } finally {
      if (current === sessionId) pending = el('refresh').disabled = false;
    }
  };
  loginEnabled(true);
  message('');

  // Limit the SDK to this editor's frame. Check the actual widget initialization
  // before exposing its fields, without creating a separate token for a probe.
  function cardFields(componentKey, currency, onToken, onHold) {
    const provider = 'https://secure.nmi.com';
    const frame = document.createElement('iframe');
    frame.title = 'Secure TEST card details';
    frame.inert = true;
    frame.style.cssText = 'visibility:hidden;width:100%;height:236px;border:0';
    el('fields').append(frame);
    const win = frame.contentWindow, doc = frame.contentDocument;
    const request = win.fetch.bind(win);
    const controller = new AbortController();
    let closed = false, widget, issued, creating = false, resize;
    const timeout = setTimeout(fail, 30000);
    function dispose() {
      if (closed) return;
      closed = true;
      clearTimeout(timeout);
      controller.abort();
      resize?.disconnect();
      issued = null;
      try { widget?.destroy(); } catch { /* The entire frame is removed below. */ }
      frame.remove();
    }
    function fail() {
      if (closed) return;
      dispose();
      onHold();
    }
    win.addEventListener('message', event => {
      const root = doc.querySelector('nmi-pay-widget')?.shadowRoot || doc;
      const field = Array.from(root.querySelectorAll('iframe')).find(f => f.contentWindow === event.source);
      if (closed || !issued || event.origin !== provider || !field ||
          new URL(field.src).searchParams.get('token') !== issued) event.stopImmediatePropagation();
    }, true);
    win.fetch = async (url, options) => {
      try {
        check(!closed && options?.method === 'POST');
        const create = url === provider + '/token/api/create';
        if (create) {
          check(!creating && new URLSearchParams(options.body).get('tokenizationKey') === componentKey);
          creating = true;
        } else {
          check(issued && url === provider + '/token/api/lookup');
          const lookup = JSON.parse(options.body);
          check(lookup.tokenId === issued && lookup.tokenizationKey === componentKey);
        }
        const response = await request(url,{...options,redirect:'error',credentials:'omit',cache:'no-store',
          signal:AbortSignal.any([controller.signal,AbortSignal.timeout(12000)])});
        check(response.ok && !closed);
        const info = await response.clone().json();
        check(!closed && info.testMode === true && String(info.merchantId) === merchant);
        if (create) {
          check(Array.isArray(info.currencies) && info.currencies.includes(currency) &&
            typeof info.token === 'string' && /^[A-Za-z0-9_-]{8,256}$/.test(info.token) &&
            /[A-Za-z]/.test(info.token));
          issued = info.token;
        } else check(info.token === undefined || info.token === issued);
        return response;
      } catch {
        fail();
        throw Error('TEST card fields unavailable');
      }
    };
    const script = doc.createElement('script');
    script.src = location.origin + '/assets/js/nmi-component.js';
    script.onerror = fail;
    script.onload = () => {
      if (closed) return;
      try {
        const host = doc.createElement('div');
        doc.body.append(host);
        resize = new ResizeObserver(() => {
          if (!closed) frame.style.height = Math.max(200, host.offsetHeight + 20) + 'px';
        });
        resize.observe(host);
        widget = win.NmiSandboxComponent.mountNmiPayments(host,{
          tokenizationKey:componentKey, paymentMethods:['card'], layout:'multiLine', appearance:{},
          onFieldsAvailable() {
            if (closed || !issued) return;
            clearTimeout(timeout);
            frame.style.visibility = 'visible';
            frame.inert = false;
          },
          onChange(event) {
            if (closed) return;
            if (event.complete === true && (!issued || event.token !== issued)) return fail();
            onToken(event.complete === true && !frame.inert ? issued : null);
          }
        });
      } catch { fail(); }
    };
    doc.head.append(script);
    return dispose;
  }
})();
