(() => {
  'use strict';

  const byId = id => document.getElementById('kiosk-' + id);
  const site = window.CHAMPION_LIFE_SUPABASE;
  // A kiosk never loads the site's saved user or handles account sign-in callbacks.
  const client = site && window.supabase?.createClient(site.url, site.publishableKey, {
    auth: {
      storageKey: 'classroom-kiosk', persistSession: false,
      autoRefreshToken: false, detectSessionInUrl: false
    }
  });
  const printer = window.ClassroomCheckinPrint;
  const status = byId('status');
  const title = byId('title');
  const instructions = byId('instructions');
  const loginInstructions = instructions.textContent;
  const code = byId('code');
  const credential = byId('credential');
  const camera = byId('camera');
  const controls = document.querySelectorAll('main input, main button');
  const canScan = Boolean(window.BarcodeDetector && navigator.mediaDevices?.getUserMedia);
  let station;
  let receipt;
  let generation = 0;
  let idle;
  let scan;
  let printing = false;
  let refreshing = false;

  function brand() {
    const slug = site?.tenantPreview ? null : site?.tenantAccountSlug || 'champion-life';
    const logos = (!station || station.slug === slug) && window.ClassroomCheckinTenantArtwork?.[slug]?.screenLogos;
    for (const key of ['crown', 'lion']) {
      const image = byId(key);
      image.hidden = !logos?.[key];
      if (!image.hidden) image.src = logos[key];
    }
  }

  async function rpc(action, key, securityCode = null) {
    const { data, error } = await client.rpc('classroom_kiosk', {
      p_action: action, p_key: key, p_credential: securityCode, p_labels_collected: action === 'complete'
    });
    if (error || data?.error) throw error || data.error;
    return data;
  }

  function stopCamera() {
    scan = null;
    camera.srcObject?.getTracks().forEach(track => track.stop());
    camera.srcObject = null;
    camera.hidden = true;
    byId('scan').textContent = 'Scan Security Tag';
  }

  function resetTimer() {
    clearTimeout(idle);
    idle = setTimeout(() => station ? home() : showLogin(), 45000);
  }

  function show(panel, heading, description) {
    generation++;
    clearTimeout(idle);
    stopCamera();
    printer.clear();
    printing = false;
    receipt = null;
    controls.forEach(control => { control.disabled = false; });
    code.value = credential.value = '';
    byId('participants').replaceChildren();
    byId('room').replaceChildren();
    for (const name of ['login', 'family', 'arrival', 'done', 'room']) {
      byId(name).hidden = name !== panel;
    }
    byId('pairing').hidden = byId('label').hidden = Boolean(station);
    byId('sign-out').hidden = byId('session').hidden = !station;
    byId('session').textContent = station ? station.station_name + ' · ' + station.session_name : '';
    status.textContent = '';
    title.textContent = heading;
    instructions.textContent = description;
    brand();
    title.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }

  function showLogin(message = '') {
    station = null;
    show('login', 'Station Sign-In', loginInstructions);
    status.textContent = client ? message : 'This tablet cannot connect to check-in. Please ask staff for help.';
    byId('sign-in').disabled = !client;
  }

  // Only the paired classroom receives room totals. Occupancy falls at pickup,
  // while both service totals include children who have already left.
  function displayRoom(room) {
    const count = document.createElement('output');
    count.id = 'kiosk-count';
    count.setAttribute('aria-label', 'Checked In');
    count.textContent = room.checked_in_count;
    const capacity = document.createElement('p');
    capacity.id = 'kiosk-capacity';
    if (room.capacity == null) capacity.textContent = 'Capacity not set';
    else {
      const spaces = room.capacity - room.checked_in_count;
      const available = spaces > 0 ? spaces + ' open' : spaces === 0 ? 'Full' : -spaces + ' over capacity';
      capacity.textContent = 'Capacity ' + room.capacity + ' · ' + available;
    }
    const comparison = document.createElement('p');
    comparison.id = 'kiosk-comparison';
    if (room.prior_sunday && room.service_check_ins != null) {
      const date = new Date(room.prior_sunday).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
      const prior = room.prior_service_check_ins;
      const arrivals = room.service_check_ins === 1 ? '1 arrival' : room.service_check_ins + ' arrivals';
      comparison.textContent = arrivals + ' this service. ' + (prior == null
        ? 'No matching service on Sunday, ' + date + '.'
        : prior + ' at the same time on Sunday, ' + date + '.');
    } else comparison.textContent = 'Prior Sunday comparison unavailable.';
    byId('room').replaceChildren(count, 'Checked In', capacity, comparison);
  }

  function home() {
    if (station.mode === 'classroom') {
      show('room', station.room_name, 'This total updates automatically.');
      displayRoom(station);
    } else {
      show('family', 'Family Check-In', 'Enter your security code or scan your security tag.');
      byId('scan').hidden = !canScan;
      credential.focus({ preventScroll: true });
    }
  }

  // Ignore late replies after a reset, a tab switch or a new family.
  async function submit(action, key, securityCode, onSuccess) {
    const current = generation;
    controls.forEach(control => { control.disabled = true; });
    status.textContent = action === 'complete' ? 'Checking in…' : 'Checking code…';
    try {
      const result = await rpc(action, key, securityCode);
      if (generation === current) onSuccess(result);
    } catch (error) {
      if (generation !== current) return;
      if (error.code === '42501') {
        showLogin(station ? 'This station session has ended.' : 'Ask staff for a new station code.');
      } else {
        if (station) home();
        else code.value = '';
        status.textContent = error.code === '22023' ? 'Check your code and try again.' :
          'Please ask the check-in team for help.';
      }
    } finally {
      if (current === generation) controls.forEach(control => { control.disabled = false; });
    }
  }

  function review(result) {
    if (result.print_mode === 'immediate' && !result.printed_at) {
      home();
      status.textContent = 'Please pick up your labels at the desk before checking in.';
      return;
    }
    show('arrival', 'Review Check-In', result.printed_at
      ? 'Confirm check-in once you have your labels.' : 'Check the names and rooms, then print your labels.');
    receipt = result;
    for (const participant of receipt.participants) {
      const row = document.createElement('li');
      const name = document.createElement('strong');
      name.textContent = participant.name;
      row.append(name, participant.room_name);
      byId('participants').append(row);
    }
    byId('print').textContent = 'Print Labels';
    byId('print').classList.add('primary');
    byId('edit').hidden = Boolean(receipt.printed_at);
    byId('print').hidden = Boolean(receipt.printed_at);
    byId('complete').hidden = !receipt.printed_at;
    byId('check-print').hidden = true;
    resetTimer();
  }

  byId('keypad').addEventListener('click', event => {
    const key = event.target.closest('button');
    if (!key || key.disabled) return;
    if (key.id === 'kiosk-clear') code.value = '';
    else if (key.id === 'kiosk-delete') code.value = code.value.slice(0, -1);
    else if (code.value.length < code.maxLength) code.value += key.textContent;
    status.textContent = '';
    resetTimer();
  });
  code.addEventListener('input', () => {
    code.value = code.value.replace(/\D/g, '');
    resetTimer();
  });
  byId('login').addEventListener('submit', event => {
    event.preventDefault();
    void submit('pair', code.value, null, result => {
      station = result;
      home();
    });
  });
  credential.addEventListener('input', () => {
    resetTimer();
    if (/^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i.test(credential.value.trim())) {
      byId('family').requestSubmit();
    }
  });
  byId('family').addEventListener('submit', event => {
    event.preventDefault();
    stopCamera();
    void submit('lookup', station.token, credential.value.trim(), review);
  });
  byId('edit').addEventListener('click', () => {
    home();
    status.textContent = 'Take your receipt to the check-in desk. Staff can edit the labels before printing.';
    resetTimer();
  });
  byId('print').addEventListener('click', async () => {
    if (printing) return;
    const current = generation;
    printing = true;
    resetTimer();
    try {
      await printer.print(printer.labels(receipt, receipt.slug, receipt.print_enabled));
      if (current !== generation) return;
      instructions.textContent = 'Show staff your labels and code. After they confirm, check the label status.';
      byId('check-print').hidden = false;
      byId('edit').hidden = true;
      byId('print').textContent = 'Reprint Tags';
      byId('print').classList.remove('primary');
      status.textContent = '';
    } catch {
      if (current === generation) status.textContent = 'Please ask the check-in team to help with printing.';
    } finally {
      if (current === generation) {
        printing = false;
        resetTimer();
      }
    }
  });
  byId('check-print').addEventListener('click', () => {
    // A fresh lookup also renews the review after staff change the receipt.
    resetTimer();
    void submit('lookup', station.token, receipt.scan_token, result => {
      if (result.printed_at) review(result);
      else {
        status.textContent = 'Waiting for staff confirmation.';
        resetTimer();
      }
    });
  });
  byId('complete').addEventListener('click', () => {
    if (!receipt?.printed_at) return;
    void submit('complete', station.token, receipt.scan_token, () => {
      show('done', 'Check-In Complete', 'Keep your security code for pickup.');
      idle = setTimeout(home, 6000);
    });
  });
  byId('cancel').addEventListener('click', home);
  byId('done').addEventListener('click', home);
  byId('sign-out').addEventListener('click', () => {
    void rpc('sign_out', station.token).catch(() => {});
    showLogin();
  });

  byId('scan').addEventListener('click', async () => {
    if (scan) return stopCamera();
    let detector;
    resetTimer();
    byId('scan').textContent = 'Stop Camera';
    try {
      // The app uses a QR tag. An optional printed tag uses Code 128.
      scan = detector = {};
      const supported = await BarcodeDetector.getSupportedFormats?.();
      if (scan !== detector) return;
      const formats = ['qr_code', 'code_128'].filter(format => !supported || supported.includes(format));
      if (!formats.length) throw new Error('Security tag scanning is unavailable.');
      scan = detector = new BarcodeDetector({ formats });
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } } });
      if (scan !== detector) return stream.getTracks().forEach(track => track.stop());
      camera.srcObject = stream;
      camera.hidden = false;
      await camera.play();
      while (scan === detector) {
        const [match] = await detector.detect(camera);
        if (scan !== detector) return;
        if (match?.rawValue) {
          credential.value = match.rawValue.trim();
          byId('family').requestSubmit();
          return;
        }
        await new Promise(resolve => setTimeout(resolve, 200));
      }
    } catch {
      if (detector && scan !== detector) return;
      stopCamera();
      status.textContent = 'Enter the security code from your receipt instead.';
    }
  });

  async function refresh() {
    if (!station || document.hidden || refreshing) return;
    const active = station;
    refreshing = true;
    try {
      const result = await rpc('status', active.token);
      if (active !== station) return;
      if (station.mode === 'classroom') {
        Object.assign(station, result);
        displayRoom(station);
        status.textContent = '';
      }
    } catch (error) {
      if (active !== station) return;
      if (error.code === '42501') showLogin('This station session has ended.');
      else if (station.mode === 'classroom') {
        byId('room').replaceChildren();
        status.textContent = 'Reconnecting…';
      }
    } finally {
      refreshing = false;
    }
  }

  window.addEventListener('pagehide', () => showLogin());
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) void refresh();
    else if (!printing) station ? home() : showLogin();
  });
  setInterval(refresh, 10000);
  showLogin();
})();
