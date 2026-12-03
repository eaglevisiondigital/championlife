(() => {
  const form = document.getElementById('gp-enrollment-form');
  const status = document.getElementById('gp-enrollment-status');
  const signIn = document.getElementById('gp-enrollment-sign-in');
  const checkout = document.getElementById('gp-enrollment-checkout');
  const config = window.CHAMPION_GP_GIVING;
  const setup = new URLSearchParams(location.hash.slice(1)).get('setup');
  if (setup !== null) history.replaceState(null, '', location.pathname + location.search);

  if (!config?.project || !config.publishableKey || !config.organizationId) {
    status.textContent = 'Giving setup is available in local rehearsal.';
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
    if (setup === null) {
      if (!window.ChampionLifeAuth) {
        await loadScript('/assets/js/supabase-config.js');
        await loadScript('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2');
        await loadScript('/assets/js/champion-life-auth.js');
      }
      if (!await window.ChampionLifeAuth.getSession()) {
        status.textContent = 'Sign in with your giving account to enroll the rehearsal card.';
        signIn.hidden = false;
        return;
      }
    }

    const button = form.querySelector('button');
    const requestKey = crypto.randomUUID();
    status.textContent = setup === null ? 'Rehearsal giving account' : 'Text-to-give rehearsal setup';
    form.hidden = false;
    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      if (button.disabled) return;
      button.disabled = true;
      status.textContent = 'Setting up the rehearsal card…';
      try {
        const headers = { apikey: config.publishableKey, 'Content-Type': 'application/json' };
        const payload = {
          organizationId: config.organizationId,
          cardToken: 'gp-test-card:approved',
          requestKey,
        };
        if (setup === null) {
          const session = await window.ChampionLifeAuth.getSession();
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
          status.textContent = setup === null ? 'Your rehearsal card is enrolled.' : 'Text-to-give rehearsal setup is complete.';
          form.hidden = true;
          checkout.hidden = setup !== null;
        } else if (response.status === 401 || response.status === 403) {
          status.textContent = setup === null
            ? 'Giving setup is unavailable for this account.'
            : 'This setup link is unavailable. Text GIVE to request a new link.';
          form.hidden = true;
        } else {
          status.textContent = 'The rehearsal card could not be enrolled. Try again.';
        }
      } catch {
        status.textContent = 'The rehearsal card could not be enrolled. Try again.';
      } finally {
        button.disabled = false;
      }
    });
  }

  initialize().catch(() => {
    status.textContent = 'Giving setup is unavailable. Try again later.';
  });
})();
