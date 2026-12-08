(async () => {
  'use strict';

  const root = document.getElementById('outreach-registration-app');
  const el = window.OutreachUI.el;
  const config = window.CHAMPION_LIFE_SUPABASE;
  const slugs = new URLSearchParams(location.search).getAll('campaign');
  const [slug] = slugs;
  const unavailable = 'Registration is not open.';
  const uncertain = 'We could not confirm whether your registration was saved. Keep this page open and your information unchanged, complete a fresh security check, and submit again to safely check the same registration.';
  let token = '';
  let widget;

  function rejection(status) {
    if (status === 429) return 'Too many attempts were received. Keep this page open, wait at least one minute, then complete a fresh security check and retry.';
    if (status === 400) return 'Registration was not accepted. Complete a fresh security check, then review your contact details, attendee and guardian information, and any required waiver acknowledgments.';
    if (status === 403) return 'This page could not submit securely. Reopen the registration link from the event page and complete its security check.';
    return 'Registration could not be accepted from this page. Keep your information here and contact the event team for help.';
  }

  function showEvent(data) {
    const hosts = new Map([
      ['minden-2026', 'Champion Life + Living Word Minden'],
      ['huntsville-2026', 'Champion Life Church + Cornerstone Word of Life Church']
    ]);
    const host = hosts.get(slug);
    const familyEvent = data.event_profile?.public_name;
    const heading = familyEvent || data.name;
    const organization = data.organization_name || data.name;
    const title = document.getElementById('registration-title');
    title.textContent = heading + ' Registration';
    document.title = title.textContent;
    const brand = document.getElementById('registration-brand-name');
    brand.textContent = host ? 'FREE FAMILY FUN' : organization + ' · OUTREACH';
    brand.hidden = false;

    const logo = document.getElementById('registration-logo');
    const asset = host ? 'assets/images/logo-gold.png' : data.logo_asset;
    if (asset) {
      logo.src = asset;
      logo.alt = host ? 'Champion Life Church' : organization;
      logo.hidden = false;
    }
    const hosted = document.getElementById('registration-hosted-by');
    if (host) {
      hosted.textContent = 'Hosted by ' + host;
      hosted.hidden = false;
    }

    if (slug === 'huntsville-2026') {
      const description = document.getElementById('registration-description');
      description.textContent = 'Bring the whole family for a fun day with music, games, inflatables, giveaways, free bicycles, and free tablets.';
      description.hidden = false;
    }

    const hero = document.getElementById('registration-event-details');
    hero.replaceChildren();
    window.OutreachRegistrationForm.eventDetails(hero, data);
    if (data.event_profile?.highlights) hero.append(el('p', data.event_profile.highlights, {class: 'registration-highlights'}));
    if (data.instructions) hero.append(el('p', data.instructions));
  }

  try {
    if (!config || slugs.length !== 1 || !/^[a-z0-9][a-z0-9-]{2,79}$/.test(slug || '')) throw Error(unavailable);
    const client = window.supabase.createClient(config.url, config.publishableKey, {
      auth: {persistSession: false, autoRefreshToken: false, detectSessionInUrl: false}
    });
    const {data, error} = await client.rpc('outreach_registration_config', {p_slug: slug});
    if (error || data?.slug !== slug) throw Error(unavailable);

    showEvent(data);
    root.replaceChildren();
    const challenge = el('div', null, {class: 'campaign-panel'});
    const status = el('p', 'Complete the security check before submitting.');
    challenge.append(status);
    root.append(challenge);

    const start = () => {
      if (!window.turnstile) return;
      clearInterval(timer);
      if (!config.outreachSiteKey) {
        status.textContent = 'Registration security verification is not configured.';
        return;
      }
      widget = window.turnstile.render(challenge, {
        sitekey: config.outreachSiteKey,
        size: 'compact',
        action: 'outreach-registration',
        callback: value => { token = value; },
        'expired-callback': () => { token = ''; },
        'error-callback': () => { token = ''; }
      });
    };
    const timer = setInterval(start, 200);
    start();
    setTimeout(() => clearInterval(timer), 10000);

    window.OutreachRegistrationForm.mount(root, data, async payload => {
      if (!token) throw Object.assign(Error('Complete the security check first.'), {definitive: true});
      try {
        let response;
        let result;
        try {
          response = await fetch(config.url + '/functions/v1/outreach-registration-submit', {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({slug, payload, turnstile_token: token}),
            signal: AbortSignal.timeout(20000)
          });
          result = await response.json();
        } catch {
          throw Error(uncertain);
        }

        if (!response.ok && result?.accepted === false && response.status >= 400 && response.status < 500) {
          throw Object.assign(Error(rejection(response.status)), {definitive: true});
        }
        if (!response.ok || result?.accepted !== true || typeof result.reference !== 'string' ||
            !/^R-[A-F0-9]{16}$/.test(result.reference) || result.attendee_count !== payload.attendees.length) {
          throw Error(uncertain);
        }

        if (widget !== undefined) {
          window.turnstile.remove(widget);
          widget = undefined;
        }
        window.OutreachRegistrationForm.confirmation(root, data, result, payload);
      } finally {
        token = '';
        if (widget !== undefined) window.turnstile.reset(widget);
      }
    });
  } catch {
    root.replaceChildren(el('p', unavailable, {role: 'alert', class: 'registration-message'}));
  }
})();
