(() => {
  'use strict';

  const mount = document.getElementById('sermon-notes-intake');
  const status = document.getElementById('sermon-notes-status');
  const template = document.getElementById('sermon-notes-form');
  const auth = window.ChampionLifeAuth;
  const maxBytes = 2 * 1024 * 1024;
  let accessCheck = 0;
  let currentUserId = null;

  function signIn(message) {
    const link = document.createElement('a');
    link.href = '/discipleship-login.html?next=%2Fstaff-sermon-notes.html';
    link.className = 'campaign-button campaign-gold';
    link.textContent = 'Sign in';
    status.textContent = message;
    mount.replaceChildren(link);
  }

  function todayAtChurch() {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: 'America/Chicago', year: 'numeric', month: '2-digit', day: '2-digit'
    }).formatToParts(new Date());
    const date = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
    return `${date.year}-${date.month}-${date.day}`;
  }

  function suggestedService(date) {
    const day = new Date(`${date}T00:00:00Z`).getUTCDay();
    return day === 0 || day >= 4 ? 'sunday' : 'wednesday';
  }

  function base64(blob) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(reader.error);
      reader.onload = () => resolve(reader.result.slice(reader.result.indexOf(',') + 1));
      reader.readAsDataURL(blob);
    });
  }

  function rawOffset(source, offset) {
    // A textarea displays CRLF as LF and reports selection offsets in that display text.
    for (const newline of source.matchAll(/\r\n/g)) {
      if (newline.index >= offset) break;
      offset++;
    }
    return offset;
  }

  function showForm(userId, check) {
    const form = template.content.firstElementChild.cloneNode(true);
    const { serviceDate, serviceType, title, speaker, notes, notesFile } = form.elements;
    let requestId;
    let serviceEdited = false;
    let clipboard;

    function reset() {
      form.reset();
      serviceDate.value = todayAtChurch();
      serviceType.value = suggestedService(serviceDate.value);
      speaker.value = 'Pastor Roddy Shaffer';
      serviceEdited = false;
      requestId = undefined;
      clipboard = undefined;
    }

    serviceDate.addEventListener('input', () => {
      if (!serviceEdited && serviceDate.value) serviceType.value = suggestedService(serviceDate.value);
    });
    serviceType.addEventListener('change', () => { serviceEdited = true; });
    notes.addEventListener('paste', event => {
      const text = event.clipboardData?.getData('text/plain');
      if (!text) return;
      const previous = clipboard?.display === notes.value ? clipboard.source : notes.value;
      const start = rawOffset(previous, notes.selectionStart);
      const end = rawOffset(previous, notes.selectionEnd);
      const source = previous.slice(0, start) + text + previous.slice(end);
      clipboard = { source, display: source.replace(/\r\n?/g, '\n') };
    });
    notes.addEventListener('input', () => {
      if (clipboard?.display !== notes.value) clipboard = undefined;
    });
    for (const type of ['input', 'change']) {
      form.addEventListener(type, () => { requestId = undefined; });
    }

    form.addEventListener('submit', async event => {
      event.preventDefault();
      const submit = form.querySelector('button[type="submit"]');
      if (submit.disabled || check !== accessCheck) return;
      const file = notesFile.files[0];
      const text = clipboard?.display === notes.value ? clipboard.source : notes.value;
      if (Boolean(file) === Boolean(text.trim())) {
        status.textContent = 'Paste the HTML notes or choose one file to publish.';
        return;
      }
      if (file && !/\.(?:html?|txt)$/i.test(file.name)) {
        status.textContent = 'Choose an HTML or TXT file.';
        return;
      }
      const booklet = file || new Blob([text]);
      if (booklet.size === 0 || booklet.size > maxBytes) {
        status.textContent = 'Notes must be between 1 byte and 2 MB.';
        return;
      }
      const fields = [...form.elements];
      fields.forEach(field => { field.disabled = true; });
      status.textContent = 'Publishing notes…';
      try {
        const encoded = await base64(booklet);
        const session = await auth.getSession();
        if (check !== accessCheck) return;
        if (session?.user?.id !== userId) {
          signIn('Your session has expired.');
          return;
        }
        requestId ||= crypto.randomUUID();
        const result = await auth.client.rpc('sermon_notes_publish', {
          p_service_date: serviceDate.value,
          p_service_type: serviceType.value,
          p_title: title.value,
          p_speaker: speaker.value,
          p_booklet_base64: encoded,
          p_request_id: requestId
        });
        if (check !== accessCheck) return;
        if (result.status === 401) {
          signIn('Your session has expired.');
          return;
        }
        if (result.status === 403 || result.error?.code === '42501') {
          mount.replaceChildren();
          status.textContent = 'Sermon notes management access is required.';
          return;
        }
        if (result.error?.code === '22023') {
          status.textContent = 'Check the service details and HTML notes and try again.';
          return;
        }
        if (result.error || !result.data?.slug) throw Error('Publication unavailable');
        reset();
        const link = document.createElement('a');
        link.href = '/sermon-notes';
        link.textContent = 'View current sermon notes';
        status.replaceChildren('Published. ', link);
      } catch {
        if (check === accessCheck) status.textContent = 'Publication could not be confirmed. Try publishing the same notes again.';
      } finally {
        fields.forEach(field => { field.disabled = false; });
      }
    });
    reset();
    status.textContent = '';
    mount.replaceChildren(form);
  }

  async function checkAccess() {
    const check = ++accessCheck;
    mount.replaceChildren();
    status.textContent = 'Checking access…';
    try {
      const user = await auth.getUser();
      if (check !== accessCheck) return;
      currentUserId = user?.id || null;
      if (!user || user.is_anonymous) {
        signIn('Sign in to publish sermon notes.');
        return;
      }
      const { data, error } = await auth.client.rpc('sermon_notes_can_manage');
      if (check !== accessCheck) return;
      if (error) throw Error('Access check unavailable');
      if (data === true) showForm(user.id, check);
      else status.textContent = 'Sermon notes management access is required.';
    } catch {
      if (check === accessCheck) status.textContent = 'Access could not be checked. Refresh to try again.';
    }
  }

  if (auth?.client) {
    auth.client.auth.onAuthStateChange((event, session) => {
      if (event !== 'INITIAL_SESSION' && (event === 'USER_UPDATED' || (session?.user?.id || null) !== currentUserId)) {
        accessCheck++;
        mount.replaceChildren();
        setTimeout(checkAccess, 0);
      }
    });
    window.addEventListener('pagehide', () => { accessCheck++; });
    checkAccess();
  } else {
    status.textContent = 'Sermon notes intake is unavailable.';
  }
})();
