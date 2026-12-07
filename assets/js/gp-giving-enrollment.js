(() => {
  const form = document.getElementById('gp-enrollment-form');
  const status = document.getElementById('gp-enrollment-status');
  const signIn = document.getElementById('gp-enrollment-sign-in');
  const checkout = document.getElementById('gp-enrollment-checkout');
  const config = window.CHAMPION_GP_GIVING;
  const sandbox = config?.sandbox === true;
  const setup = new URLSearchParams(location.hash.slice(1)).get('setup');
  if (setup !== null) history.replaceState(null, '', location.pathname + location.search);

  if (!config?.project || !config.publishableKey || !config.organizationId ||
      (sandbox && (config.project !== 'https://rypmibgtfdynbxcrdtvc.supabase.co' || config.origin !== location.origin))) {
    status.textContent = sandbox ? 'Sandbox giving setup is held.' : 'Giving setup is available in local rehearsal.';
    return;
  }
  if (sandbox && setup !== null) {
    status.textContent = 'Use an approved sandbox test account for this giving setup.';
    return;
  }
  if (setup !== null && !/^[0-9a-f]{64}$/.test(setup)) {
    status.textContent = 'This setup link is unavailable. Text GIVE to request a new link.';
    return;
  }
  if (setup === null) {
    const checkoutUrl = '/gp-giving-checkout.html' + location.search;
    checkout.href = checkoutUrl;
    signIn.href = checkoutUrl;
  }

  function loadScript(src) {
    return new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = src;
      script.onload = resolve;
      script.onerror = reject;
      document.head.append(script);
    });
  }

  async function initialize() {
    let getSession;
    if (setup === null) {
      if (sandbox) {
        if (!window.supabase) await loadScript('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2');
        const client = window.supabase.createClient(config.project, config.publishableKey);
        getSession = async () => (await client.auth.getSession()).data.session;
      } else if (!window.ChampionLifeAuth) {
        await loadScript('/assets/js/supabase-config.js');
        await loadScript('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2');
        await loadScript('/assets/js/champion-life-auth.js');
      }
      getSession ??= () => window.ChampionLifeAuth.getSession();
      if (!await getSession()) {
        status.textContent = sandbox ? 'Sign in with your approved sandbox test account.' :
          'Sign in with your giving account to enroll the rehearsal card.';
        signIn.hidden = false;
        return;
      }
    }

    const button = form.querySelector('button');
    const requestKey = crypto.randomUUID();
    let token = null;
    let widget;
    let consumed = false;
    status.textContent = setup === null ? 'Rehearsal giving account' : 'Text-to-give rehearsal setup';
    form.hidden = false;
    if (sandbox) {
      const fields = document.getElementById('gp-enrollment-hosted-fields');
      document.getElementById('gp-enrollment-instructions').textContent = 'Enter the approved synthetic card in the secure fields.';
      button.textContent = 'Validate sandbox card for $0';
      button.disabled = true;
      status.textContent = 'Checking NMI sandbox merchant and secure fields…';
      if (!window.NmiSandboxComponent) await loadScript('/assets/js/nmi-component.js');
      const sdk = window.NmiSandboxComponent;
      const initialized = await sdk.createNmiToken(config.tokenizationKey);
      if (initialized.testMode !== true || initialized.merchantId !== config.merchantReference ||
          !initialized.currencies?.includes('USD')) throw Error('Sandbox merchant verification failed.');
      fields.hidden = false;
      widget = sdk.mountNmiPayments(fields, {
        tokenizationKey: config.tokenizationKey, layout: 'multiLine', paymentMethods: ['card'], appearance: {},
        onFieldsAvailable() { if (!consumed) status.textContent = 'Secure NMI sandbox fields are ready.'; },
        onChange(event) {
          if (consumed) return;
          token = event.complete === true && typeof event.token === 'string' &&
            /^[A-Za-z0-9_-]{8,256}$/.test(event.token) && !/^\d{13,19}$/.test(event.token) ? event.token : null;
          button.disabled = token === null;
        },
      });
      window.addEventListener('pagehide', () => {
        consumed = true;
        token = null;
        widget?.destroy();
      }, { once: true });
    }
    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      if (button.disabled) return;
      button.disabled = true;
      status.textContent = 'Setting up the rehearsal card…';
      try {
        const headers = { apikey: config.publishableKey, 'Content-Type': 'application/json' };
        if (sandbox) headers['X-GP-Candidate-Sha'] = config.candidateSha;
        const payload = {
          organizationId: config.organizationId,
          cardToken: sandbox ? token : 'gp-test-card:approved',
          requestKey,
        };
        if (sandbox) {
          consumed = true;
          token = null;
          widget?.destroy();
          widget = null;
        }
        if (setup === null) {
          const session = await getSession();
          if (!session?.access_token) {
            status.textContent = 'Sign in with your giving account to continue.';
            signIn.hidden = false;
            form.hidden = true;
            return;
          }
          headers.Authorization = 'Bearer ' + session.access_token;
        } else {
          payload.setupToken = setup;
        }

        const response = await fetch(config.project + '/functions/v1/gp-giving-enrollment', {
          method: 'POST',
          headers,
          body: JSON.stringify(payload),
          cache: 'no-store',
        });
        const result = await response.json();
        if (response.ok && result.status === 'enrolled') {
          status.textContent = sandbox ? 'Your synthetic card passed $0 validation.' :
            setup === null ? 'Your rehearsal card is enrolled.' : 'Text-to-give rehearsal setup is complete.';
          form.hidden = true;
          checkout.hidden = setup !== null;
        } else if (response.status === 401 || response.status === 403) {
          status.textContent = setup === null
            ? 'Giving setup is unavailable for this account.'
            : 'This setup link is unavailable. Text GIVE to request a new link.';
          form.hidden = true;
        } else {
          status.textContent = sandbox ? 'Sandbox enrollment requires reconciliation before another attempt.' :
            'The rehearsal card could not be enrolled. Try again.';
        }
      } catch {
        status.textContent = sandbox ? 'Sandbox enrollment requires reconciliation before another attempt.' :
          'The rehearsal card could not be enrolled. Try again.';
      } finally {
        button.disabled = consumed;
      }
    });
  }

  initialize().catch(() => {
    status.textContent = 'Giving setup is unavailable. Try again later.';
  });
})();
