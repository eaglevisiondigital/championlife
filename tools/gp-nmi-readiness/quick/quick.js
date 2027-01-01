// Review only. No payment bridge, user identity, live feed or persistent state.
(() => {
  'use strict';
  const el = id => document.getElementById(id);
  const streams = new Map([
    ['soul-fuel', {code:'21131', title:'Gospel in the Streets', fund:'SowGo Outreach One Time', qr:'qr.svg'}],
    ['soul-partner', {code:'21132', title:'Monthly partners', fund:'SowGo Outreach Monthly Partner', qr:'partner.svg'}],
    ['soul-thomas', {code:'4144', title:'St Thomas missions', fund:'St Thomas Missions Payments', qr:'thomas.svg'}]
  ]);
  const params = new URLSearchParams(location.search);
  const stream = params.get('stream') ?? 'soul-fuel';
  const code = params.get('fund') ?? '21131';
  const selected = streams.get(stream);
  const mode = params.get('view') ?? (location.pathname === '/q/app/' ? 'app' : 'web');
  // An untagged link always opens the one-time outreach stream. A malformed
  // or mixed pair must never silently redirect a gift or start a subscription.
  if (document.body.dataset.held !== 'true' || !selected || code !== selected.code ||
      !['app','web','embed'].includes(mode) ||
      [...params.keys()].some(k=>!['stream','fund','view'].includes(k) || params.getAll(k).length !== 1)) {
    el('invalid').hidden = false;
    return;
  }
  const monthly = code === '21132';
  const frequency = monthly ? 'monthly' : 'once';
  const canonical = '/q/?stream=' + stream + '&fund=' + code;
  const method = () => document.querySelector('[name=method]:checked').value;
  const custom = el('amount');
  document.body.dataset.view = mode;
  el('soul-fuel-slot').dataset.stream = stream;
  el('soul-fuel-slot').dataset.fund = code;
  if (mode === 'app') el('platform').textContent = 'APP PREVIEW · TEST';
  el('show').textContent = selected.title;
  el('destination').textContent = selected.fund + ' · ' + selected.code;
  el('share').href = el('scan').href = canonical;
  el('qrLink').href = '/q/' + selected.qr;
  el('qr').src = el('qrLink').getAttribute('href');
  if (monthly) {
    const label = document.querySelector('label[for="amount"]');
    label.textContent = 'Your monthly amount';
    el('amounts').replaceWith(label);
    el('custom').hidden = false;
    el('returning').textContent = 'Enter your amount and confirm the monthly schedule to preview your gift.';
  }
  el('ongoing').hidden = !monthly;
  el('page').hidden = false;

  function clear() {
    el('note').textContent = '';
    custom.removeAttribute('aria-invalid');
    for (const button of document.querySelectorAll('#amounts button')) {
      button.classList.remove('selected');
      const amount = button.dataset.cents ? button.textContent : 'a custom amount';
      button.setAttribute('aria-label','Preview ' + amount + ' ' + el('currency').value +
        (monthly ? ' monthly' : ' one-time') + ' for ' + selected.fund);
    }
  }
  function intent(cents, button) {
    clear();
    if (!Number.isSafeInteger(cents) || cents < 1 || cents > 1e12) {
      el('note').textContent = 'Enter a positive amount with up to two decimal places.';
      custom.setAttribute('aria-invalid','true');
      custom.focus();
      return;
    }
    const wallet = method() !== 'saved';
    if (wallet && !el('save').checked) {
      el('note').textContent = 'Confirm that you want to save the wallet payment method first.';
      el('save').focus();
      return;
    }
    if (monthly && !el('monthly').checked) {
      el('note').textContent = 'Confirm the monthly schedule before previewing your gift.';
      el('monthly').focus();
      return;
    }
    const currency = el('currency').value;
    const recognition = el('recognition').value;
    const detail = Object.freeze({stream,code,currency,cents,frequency,method:method(),consent:true,
      recurringConsent:monthly, saveConsent:wallet, anonymous:recognition === 'anonymous',
      recognitionConsent:['anonymous','first_name'].includes(recognition)});
    button?.classList.add('selected');
    const total = new Intl.NumberFormat('en-US',{style:'currency',currency,currencyDisplay:'code'}).format(cents/100);
    el('note').textContent = 'Preview only. ' + total + (monthly ? ' monthly' : ' one-time') +
      ' for ' + selected.fund + '. Nothing was charged, saved or shared.';
    // Private page intent only. Never feed this into public recognition or settlement.
    document.dispatchEvent(new CustomEvent('soul-fuel-preview',{detail}));
  }
  function setCustom(show) {
    el('custom').hidden = !show;
    el('other').setAttribute('aria-expanded',String(show));
    if (show) custom.focus();
  }
  for (const button of document.querySelectorAll('[data-cents]')) {
    button.onclick = () => { setCustom(false); intent(Number(button.dataset.cents),button); };
  }
  if (!monthly) el('other').onclick = () => { clear(); setCustom(el('custom').hidden); };
  custom.oninput = clear;
  custom.onkeydown = e => { if (e.key === 'Enter') el('choose').click(); };
  el('choose').onclick = () => {
    const m = /^(\d{1,11})(?:\.(\d{1,2}))?$/.exec(custom.value.trim());
    intent(m ? Number(m[1])*100 + Number((m[2] || '').padEnd(2,'0')) : NaN,el('other'));
  };
  document.querySelector('[data-soul-fuel-quick-giving]').onchange = event => {
    clear();
    if (event.target.name === 'method') {
      el('save').checked = false;
      el('returning').hidden = method() !== 'saved';
      el('vault').hidden = method() === 'saved';
    }
    if (event.target.id === 'currency' || event.target.name === 'method') el('monthly').checked = false;
  };
  function reset() {
    for (const input of document.querySelectorAll('input')) {
      if (input.type === 'checkbox' || input.type === 'radio') input.checked = input.defaultChecked;
      else input.value = '';
    }
    el('currency').selectedIndex = el('recognition').selectedIndex = 0;
    el('returning').hidden = false;
    el('vault').hidden = true;
    if (!monthly) setCustom(false);
    clear();
  }
  reset();
  window.addEventListener('pageshow',e=>{if (e.persisted) reset();});
})();
