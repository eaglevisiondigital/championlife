(() => {
  'use strict';

  const form = document.querySelector('form[data-guest-flow]');
  if (!form) return;

  const kind = form.dataset.guestFlow;
  const config = window.CHAMPION_LIFE_SUPABASE;
  const configuredKey = window.CHAMPION_LIFE_GUEST_FLOW?.siteKey;
  const siteKey = typeof configuredKey === 'string' ? configuredKey.trim() : '';
  const fields = form.querySelector('[data-guest-fields]');
  const challenge = form.querySelector('[data-guest-challenge]');
  const security = form.querySelector('[data-guest-security]');
  const status = form.querySelector('[data-guest-status]');
  const submit = form.querySelector('[type="submit"]');
  const decisions = [...form.querySelectorAll('input[name="decision"]')];
  const checkFailed = 'The security check could not load. Reload this page to try again.';
  const unavailable = 'Online submissions are temporarily unavailable. Contact the church office for help.';
  let invalidWidget = false;
  let widget;
  let token = '';
  let busy = false;
  let settled = false;
  let pending;

  function setToken(value, text) {
    token = invalidWidget ? '' : value;
    security.textContent = invalidWidget ? unavailable : text;
    submit.disabled = busy || settled || !token;
  }

  function validateDecision() {
    decisions[0]?.setCustomValidity(decisions.some(input => input.checked) ? '' : 'Select at least one decision.');
  }

  decisions.forEach(input => input.addEventListener('change', validateDecision));
  validateDecision();

  function submission() {
    const data = new FormData(form);
    const read = name => String(data.get(name) || '').trim();
    const contact = { email: read('email'), phone: read('phone') };
    const person = {
      ...contact, first_name: read('first_name'), last_name: read('last_name'), communications_consent: data.has('communications_consent')
    };
    const payload = kind === 'visit' ? person :
      kind === 'decision' ? {
        ...person, decision: data.getAll('decision').join(', '), water_baptism_interest: read('water_baptism_interest'), message: read('message')
      } : { ...contact, name: read('name') || 'Anonymous', message: read('message') };
    return { kind, payload, request_id: crypto.randomUUID(), bot_field: read('bot_field') };
  }

  function confirmed() {
    if (kind === 'decision') {
      location.assign('/getting-a-grip.html');
      return;
    }
    const heading = document.createElement('h2');
    heading.tabIndex = -1;
    heading.textContent = kind === 'visit' ? 'Thanks for connecting with us.' : 'Your prayer request was received.';
    const message = document.createElement('p');
    message.textContent = kind === 'visit' ? 'We’re glad you’re here.' : 'Thank you for letting our team pray with you.';
    form.replaceWith(heading, message);
    heading.focus();
  }

  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (busy || settled || !token) return;

    const current = pending || submission();
    busy = true;
    fields.disabled = submit.disabled = true;
    status.textContent = 'Submitting…';
    const uncertain = 'We could not confirm your submission. Complete a fresh security check and submit again to confirm the same response.';
    try {
      const response = await fetch(`${config.url}/functions/v1/guest-flow-submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', apikey: config.publishableKey },
        body: JSON.stringify({ ...current, turnstile_token: token }),
        signal: AbortSignal.timeout(35000)
      });
      const data = await response.json();
      if (response.ok && data?.accepted === true) {
        settled = true;
        try { window.turnstile.remove(widget); } catch { /* Receipt has already been recorded. */ }
        confirmed();
        return;
      }
      if (response.status === 409) {
        settled = true;
        setToken('', '');
        status.textContent = 'A response has already been saved for this attempt. Reload the page to submit a new response.';
        return;
      }
      if (response.status >= 400 && response.status < 500) {
        status.textContent = response.status === 429 ? 'Wait a minute before trying again.' :
          'Check your answers, complete a fresh security check, and try again.';
      } else {
        pending = current;
        status.textContent = uncertain;
      }
    } catch {
      pending = current;
      status.textContent = uncertain;
    } finally {
      busy = false;
      if (form.isConnected && !settled) {
        fields.disabled = Boolean(pending);
        setToken('', 'Complete the security check before submitting.');
        try { window.turnstile.reset(widget); }
        catch { setToken('', checkFailed); }
      }
    }
  });

  if (!config?.url || !config.publishableKey || !/^[A-Za-z0-9_-]{12,80}$/.test(siteKey) ||
      /^[123]x0+[A-Za-z]{2}$/.test(siteKey) || siteKey === config.outreachSiteKey?.trim()) {
    setToken('', unavailable);
    return;
  }

  window.guestFlowTurnstileReady = () => {
    try {
      setToken('', 'Complete the security check before submitting.');
      widget = window.turnstile.render(challenge, {
        sitekey: siteKey,
        action: 'guest_flow_submit',
        size: 'flexible',
        callback: value => setToken(value, ''),
        'expired-callback': () => setToken('', 'Complete the security check again.'),
        'error-callback': code => {
          // Invalid, missing, or unauthorized sitekeys cannot be fixed by the visitor.
          if (['110100', '110110', '110200'].includes(String(code))) invalidWidget = true;
          setToken('', checkFailed);
          return true;
        }
      });
    } catch { setToken('', checkFailed); }
  };
  const loader = document.createElement('script');
  loader.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit&onload=guestFlowTurnstileReady';
  loader.async = true;
  loader.onerror = () => setToken('', checkFailed);
  document.head.append(loader);
})();
