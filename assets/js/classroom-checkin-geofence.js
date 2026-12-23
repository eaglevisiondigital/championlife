(() => {
  'use strict';

  function distanceMiles(position, campus) {
    const radians = degrees => degrees * Math.PI / 180;
    const latitude = radians(position.latitude);
    const campusLatitude = radians(campus.latitude);
    const difference = Math.sin((latitude - campusLatitude) / 2) ** 2 + Math.cos(latitude) *
      Math.cos(campusLatitude) * Math.sin(radians(position.longitude - campus.longitude) / 2) ** 2;
    return 3958.7613 * 2 * Math.asin(Math.sqrt(Math.min(1, difference)));
  }

  // One foreground watcher per signed-in view. Only the session ID leaves
  // the browser. Eligibility and the per-household claim are server-side.
  window.ClassroomCheckinGeofence = function start({ organization, nearby, button, status, onStart, nearbyChildren }) {
    const geo = navigator.geolocation;
    if (!geo) return;
    const claimed = new Set();
    let stopped = false;
    let watch;
    let timer;
    let expiry;
    let active;
    let services = [];
    let checking = false;
    let eligibleHere;
    let loading = false;

    async function rpc(action, payload = {}) {
      const { data, error } = await window.ChampionLifeAuth.client.rpc('classroom_checkin_family', {
        p_action: action, p_payload: payload, p_organization: organization
      });
      if (error) throw error;
      return data;
    }

    function clearPrompt() {
      clearTimeout(expiry);
      active = null;
      nearby.hidden = true;
      nearby.replaceChildren();
    }

    function show(service, household) {
      active = service.session_id;
      const heading = document.createElement('h2');
      heading.textContent = 'You’re Near ' + (nearbyChildren && document.documentElement.dataset.portalBrand === 'kids' ? 'Champion Life' : 'Campus');
      const detail = document.createElement('p');
      const minutes = Math.ceil((Date.parse(service.starts_at) - Date.now()) / 60000);
      detail.textContent = service.name + (minutes > 0 ? ' starts in ' + minutes + (minutes === 1 ? ' minute.' : ' minutes.') : ' is underway.') +
        ' Check in now and skip the line.';
      const link = document.createElement('a');
      link.className = 'family-action';
      link.textContent = 'Start Check-In';
      link.href = '/classroom-check-in.html?' + new URLSearchParams({ organization, session: active }) + '#check-in-' + household;
      if (onStart) link.addEventListener('click', event => {
        event.preventDefault();
        onStart(service.session_id, household);
      });
      const dismiss = document.createElement('button');
      dismiss.type = 'button';
      dismiss.textContent = 'Not Today';
      dismiss.addEventListener('click', clearPrompt);
      const children = nearbyChildren?.(service.session_id, household) || [];
      if (nearbyChildren) {
        const serviceTime = document.createElement('time');
        serviceTime.dateTime = service.starts_at;
        serviceTime.textContent = new Intl.DateTimeFormat(undefined, { weekday:'long', hour:'numeric', minute:'2-digit' })
          .format(new Date(service.starts_at));
        detail.textContent = service.name + (minutes > 0 ? ' starts in ' + minutes + (minutes === 1 ? ' minute.' : ' minutes.') : ' is underway.');
        const group = document.createElement('fieldset');
        const legend = document.createElement('legend');
        legend.textContent = 'Who’s checking in?';
        group.append(legend, ...children);
        group.hidden = !children.length;
        const updateSelection = () => {
          const empty = children.length && !group.querySelector('input:checked');
          link.setAttribute('aria-disabled', String(Boolean(empty)));
          link.textContent = empty ? 'Choose a child to continue' : 'Start Check-In';
        };
        link.addEventListener('click', event => {
          if (link.getAttribute('aria-disabled') === 'true') {
            event.preventDefault();
            event.stopImmediatePropagation();
            group.querySelector('input')?.focus();
          }
        }, true);
        group.addEventListener('change', updateSelection);
        updateSelection();
        nearby.replaceChildren(heading, serviceTime, detail, group, link, dismiss);
      } else {
        nearby.replaceChildren(heading, detail, link, dismiss);
      }
      nearby.hidden = false;
      expiry = setTimeout(clearPrompt, Math.max(0, Date.parse(service.ends_at) - Date.now()));
    }

    async function locate({ coords }) {
      if (stopped || document.hidden) return;
      if (status) status.textContent = 'Nearby prompts are enabled on this page.';
      if (button) button.hidden = true;
      const here = services.filter(service => Date.now() >= Date.parse(service.starts_at) - 3600000 &&
        Date.now() < Date.parse(service.ends_at) && distanceMiles(coords, service) <= Number(service.radius_miles) + 1e-9);
      if (active && !here.some(service => service.session_id === active)) clearPrompt();
      eligibleHere = here.find(service => !claimed.has(service.session_id));
      if (checking || active || !eligibleHere) return;
      const service = eligibleHere;
      checking = true;
      try {
        const result = await rpc('geofence_prompt', { session_id: service.session_id });
        claimed.add(service.session_id);
        if (result.prompt && !stopped && !document.hidden && eligibleHere === service && Date.now() < Date.parse(service.ends_at)) {
          show(service, result.household_id);
        }
      } catch {
        // A failed prompt never interrupts manual check-in.
      } finally {
        checking = false;
      }
    }

    function stopWatch() {
      if (watch != null) geo.clearWatch(watch);
      watch = null;
      eligibleHere = null;
      clearPrompt();
    }

    function unavailable(error) {
      if (stopped) return;
      // A temporary loss of signal can be followed by a valid fix on
      // the same watch. Only a permission denial ends the subscription.
      if (error?.code === 1) {
        stopWatch();
        clearInterval(timer);
      } else if (watch != null) return;
      if (button) button.hidden = false;
      if (status) status.textContent = '';
    }

    async function refresh() {
      if (stopped || document.hidden || loading) return;
      loading = true;
      try {
        const available = await rpc('geofence_sessions');
        if (stopped) return;
        services = available.filter(row => !row.prompted || row.session_id === active);
        if (!services.length) {
          if (status) status.textContent = 'Nearby prompts are enabled on this page.';
          return stopWatch();
        }
        if (active && !services.some(service => service.session_id === active)) clearPrompt();
        // Refresh the fix even if a stationary parent crosses the time
        // boundary for a second service while this view stays open.
        if (watch != null) geo.clearWatch(watch);
        watch = geo.watchPosition(locate, unavailable, { maximumAge: 0 });
      } catch {
        if (!stopped) stopWatch();
      } finally {
        loading = false;
      }
    }

    function enable() {
      if (stopped) return;
      clearInterval(timer);
      timer = setInterval(refresh, 60000);
      if (button) button.hidden = true;
      void refresh();
    }

    function requestPermission() {
      // Ask only on a direct tap. Browsers without a Permissions API can
      // still opt in, even when there is no current service.
      try { geo.getCurrentPosition(enable, unavailable, { timeout: 10000 }); }
      catch { unavailable(); }
    }

    button?.addEventListener('click', requestPermission);
    void (async () => {
      try {
        const permission = await navigator.permissions?.query({ name: 'geolocation' });
        if (permission?.state === 'granted') enable();
      } catch {
        // Leave the opt-in button available.
      }
    })();
    return () => {
      stopped = true;
      stopWatch();
      clearInterval(timer);
      button?.removeEventListener('click', requestPermission);
    };
  };
})();
