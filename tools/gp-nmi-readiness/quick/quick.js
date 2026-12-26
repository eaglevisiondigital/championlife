// Public TEST preview defaults to review only. Never load a payment integration on hold.
(() => {
  'use strict';
  const el = id => document.getElementById(id);
  const form = el('plan');
  const frequency = form.elements.frequency;
  const method = form.elements.method;
  const fund = el('fund');
  const amount = el('amount');
  const sowgo = location.pathname.replace(/\/+$/, '') === '/q/sowgo';
  const requested = new URLSearchParams(location.search).getAll('fund');
  const initial = requested[0] ?? (sowgo ? '21132' : '1211');
  const held = document.body.dataset.held !== 'false';
  const labels = {card:'Card', saved:'Saved card', apple:'Apple Pay', google:'Google Pay'};
  const plans = new Map(Array.from(fund.options, option => [option.value, option.text]));
  let generation = 0, handle, bridge, locked = false;
  if (!plans.has(initial) || requested.length > 1) {
    el('invalid').hidden = false;
    return;
  }
  function showFund() {
    const outreach = ['21132','21131','4144'].includes(fund.value);
    el('title').textContent = outreach ? 'Give to SowGo Outreach' : 'Give to Champion Life';
    if (['21132','21131'].includes(fund.value)) frequency.value = fund.value === '21132' ? 'monthly' : 'once';
  }
  function describeMethod() {
    const hints = {
      saved: held ? 'A saved card requires sign-in. Sign-in is on hold.' : 'Sign in at review to use a saved card.',
      apple:'Apple Pay requires a supported device and card.',
      google:'Google Pay requires a supported device and card.'
    };
    const hint = hints[method.value];
    el('hint').textContent = hint || '';
    el('hint').hidden = !hint;
  }
  function clearError() {
    el('error').textContent = '';
    amount.removeAttribute('aria-invalid');
  }
  function reset() {
    form.reset();
    fund.value = initial;
    showFund();
    clearError();
    describeMethod();
    form.hidden = false;
    el('review').hidden = true;
  }
  if (!held) el('notice').textContent = 'TEST only. Use test details only.';
  reset();
  form.onchange = event => {
    if (event.target === fund) showFund();
    if (event.target.name === 'frequency' && ['21132','21131'].includes(fund.value)) {
      fund.value = frequency.value === 'monthly' ? '21132' : '21131';
    }
    describeMethod();
  };
  amount.oninput = clearError;
  function load(src) {
    return new Promise((resolve,reject)=>{
      const script = document.createElement('script');
      script.onload = resolve;
      script.onerror = reject;
      script.src = src;
      document.head.append(script);
    });
  }
  function release() {
    generation++;
    try { handle?.destroy(); } catch { /* Always clear the container. */ }
    handle = null;
    el('component').replaceChildren();
  }
  el('edit').onclick = () => {
    if (locked) return;
    release();
    el('review').hidden = true;
    form.hidden = false;
    amount.focus();
  };
  window.addEventListener('pagehide',release);
  window.addEventListener('pageshow',event=>{
    if (event.persisted && !locked) reset();
  });

  form.onsubmit = async event => {
    event.preventDefault();
    if (locked || form.hidden) return;
    const match = /^(\d{1,11})(?:\.(\d{1,2}))?$/.exec(amount.value.trim());
    const cents = match && Number(match[1]) * 100 + Number((match[2] || '').padEnd(2,'0'));
    if (!cents || cents > 1e12) {
      el('error').textContent = 'Enter a positive dollar amount with up to two decimal places.';
      amount.setAttribute('aria-invalid','true');
      amount.focus();
      return;
    }
    const plan = Object.freeze({code:fund.value,currency:el('currency').value,cents,
      frequency:frequency.value,method:method.value});
    if (!plans.has(plan.code) || !Object.hasOwn(labels,plan.method) ||
        !['USD','CAD'].includes(plan.currency) || !['monthly','once'].includes(plan.frequency) ||
        (plan.code === '21131' && plan.frequency !== 'once') ||
        (plan.code === '21132' && plan.frequency !== 'monthly')) return;

    const total = new Intl.NumberFormat('en-US',{style:'currency',currency:plan.currency,currencyDisplay:'code'}).format(cents / 100);
    el('total').textContent = total + (plan.frequency === 'monthly' ? ' monthly' : ' one-time');
    el('destination').textContent = plans.get(plan.code);
    el('method').textContent = labels[plan.method];
    form.hidden = true;
    el('review').hidden = false;
    el('heading').focus();
    el('edit').disabled = false;
    if (held || document.body.dataset.held !== 'false') {
      el('status').textContent = 'Checkout is on hold. No payment or recurring gift has been created.';
      return;
    }

    const thisReview = ++generation;
    const messages = {
      ready:'Check your gift before confirming.',
      busy:'Checking your request. Please wait.',
      success:'Your TEST gift was received.',
      declined:'Your TEST payment did not go through.',
      review:'Payment is unconfirmed. Do not submit another gift.',
      unavailable:'This payment method is unavailable. You can edit your gift.'
    };
    let terminal = false;
    function update(result) {
      if (thisReview !== generation || terminal) return;
      const state = Object.hasOwn(messages,result?.state) ? result.state : 'review';
      terminal = ['review','success'].includes(state);
      locked = terminal || state === 'busy';
      el('edit').disabled = locked;
      const message = Object.hasOwn(messages,result?.state) && typeof result.message === 'string' && result.message.trim();
      el('status').textContent = message || messages[state];
      if (terminal) release();
    }
    el('status').textContent = 'Preparing secure checkout…';
    try {
      bridge ??= load('/assets/js/supabase-config.js').then(()=>load('/q/bridge.js'));
      await bridge;
      if (generation !== thisReview) return;
      const component = document.createElement('div');
      el('component').append(component);
      const instance = await window.GPQuick.mount(component,plan,update);
      if (generation !== thisReview) instance?.destroy();
      else handle = instance;
    } catch {
      if (thisReview !== generation) return;
      update({state:locked ? 'review' : 'unavailable'});
      if (!terminal) release();
    }
  };
})();
