(() => {
  const client = window.ChampionLifeAuth?.client;
  const params = new URLSearchParams(location.search);
  const tenant = params.get('tenant');
  const managing = params.get('mode') === 'manage';
  const switchView = document.getElementById('view-switch');
  const authoring = document.getElementById('authoring');
  const title = document.getElementById('title');
  const status = document.getElementById('status');
  const form = document.getElementById('sign-in');
  const signOut = document.getElementById('sign-out');
  const content = document.getElementById('content');
  const directory = document.getElementById('directory');
  const resources = document.getElementById('resources');
  const directoryHeading = document.getElementById('directory-heading');
  const resourcesHeading = document.getElementById('resources-heading');
  let revision = 0;
  let scheduledRefresh;
  let suspended = false;
  const disposers = new Set();

  function clear() {
    revision++;
    for (const dispose of disposers) dispose();
    disposers.clear();
    content.hidden = true;
    switchView.hidden = true;
    authoring.hidden = true;
    authoring.replaceChildren();
    title.textContent = 'Partner Platform';
    directoryHeading.textContent = 'Directory';
    resourcesHeading.textContent = 'Resources';
    directory.replaceChildren();
    resources.replaceChildren();
  }

  function element(tag, text) {
    const node = document.createElement(tag);
    node.textContent = text;
    return node;
  }

  function addResourceAction(article, resource, session, requested) {
    const actions = {
      pdf: 'Load PDF',
      video: 'Load video',
      live: 'Watch live',
      registration: 'Register',
      course: 'Open course'
    };
    if (!Object.hasOwn(actions, resource.kind)) return;
    const button = element('button', actions[resource.kind]);
    button.type = 'button';
    article.append(button);
    const message = element('p', '');
    message.setAttribute('role', 'status');
    article.append(message);
    const path = `/api/partner-content/${tenant}/${resource.id}/`;
    const authorization = 'Bearer ' + session.access_token;

    button.addEventListener('click', async () => {
      if (requested !== revision) return;
      button.disabled = true;
      try {
        if (resource.kind === 'registration') {
          const { data, error } = await client.rpc('register_partner_event', {
            p_tenant: tenant, p_resource: resource.id
          });
          if (requested !== revision) return;
          if (error || data !== true) throw new Error('Registration unavailable');
          message.textContent = 'Registration recorded.';
          return;
        }

        if (resource.kind === 'course') {
          const { data, error } = await client.rpc('read_partner_course', {
            p_tenant: tenant, p_resource: resource.id
          });
          if (requested !== revision) return;
          if (error || !Array.isArray(data)) throw new Error('Course unavailable');
          for (const lesson of data) {
            const body = element('p', lesson.body);
            body.className = 'resource-body';
            article.append(element('h4', lesson.title), body);
          }
          if (!data.length) message.textContent = 'No lessons are available yet.';
          return;
        }

        if (resource.kind === 'live') {
          if (!window.Hls?.isSupported()) throw new Error('Live player unavailable');
          const video = document.createElement('video');
          video.controls = true;
          const player = new window.Hls({
            xhrSetup(xhr, url) {
              const target = new URL(url, location.href);
              if (requested !== revision || target.origin !== location.origin ||
                  !target.pathname.startsWith(path)) throw new Error('Stream request denied');
              xhr.open('GET', target.href, true);
              xhr.setRequestHeader('Authorization', authorization);
            }
          });
          disposers.add(() => player.destroy());
          player.on(window.Hls.Events.ERROR, (_event, detail) => {
            if (detail.fatal && requested === revision) {
              player.stopLoad();
              message.textContent = 'The live stream is unavailable.';
            }
          });
          article.append(video);
          player.attachMedia(video);
          player.loadSource(path + 'stream.m3u8');
          return;
        }

        const abort = new AbortController();
        const cancel = () => abort.abort();
        disposers.add(cancel);
        let blob;
        try {
          const res = await fetch(path + (resource.kind === 'pdf' ? 'document.pdf' : 'video.mp4'), {
            headers: { Authorization: authorization }, signal: abort.signal, redirect: 'error', cache: 'no-store'
          });
          if (!res.ok) throw new Error('Resource unavailable');
          blob = await res.blob();
        } finally {
          disposers.delete(cancel);
        }
        if (requested !== revision) return;
        const objectUrl = URL.createObjectURL(blob);
        disposers.add(() => URL.revokeObjectURL(objectUrl));
        if (resource.kind === 'pdf') {
          const link = element('a', 'Download PDF');
          link.href = objectUrl;
          link.download = 'resource.pdf';
          article.append(link);
        } else {
          const video = document.createElement('video');
          video.controls = true;
          video.src = objectUrl;
          article.append(video);
        }
      } catch {
        if (requested !== revision) return;
        button.disabled = false;
        message.textContent = 'This action is unavailable. Refresh to recheck access.';
      }
    });
  }

  async function refresh(selected, feedback) {
    if (suspended) return;
    clear();
    const requested = revision;
    status.textContent = 'Checking access…';
    form.hidden = true;
    try {
      const session = await window.ChampionLifeAuth.getSession();
      if (requested !== revision) return;
      signOut.hidden = !session;
      if (!session) {
        status.textContent = 'Sign in with your preview account.';
        form.hidden = false;
        return;
      }

      const view = new URLSearchParams({ tenant });
      if (!managing) view.set('mode', 'manage');
      switchView.href = '?' + view;
      switchView.textContent = managing ? 'Participant view' : 'Staff authoring';
      switchView.hidden = false;

      const rpc = managing ? 'read_partner_authoring' : 'read_partner_platform';
      const { data, error } = await client.rpc(rpc, { p_tenant: tenant });
      if (requested !== revision) return;
      if (error) throw error;
      if (!data) {
        status.textContent = managing ? 'You don’t have staff access for this tenant.' : 'You don’t have access to this Partner Platform.';
        return;
      }

      if (managing) {
        const show = window.PartnerPreviewAuthoring({
          panel: authoring, data, client, tenant, session,
          current: () => requested === revision, refresh, disposers
        });
        show(selected, feedback);
        title.textContent = data.title;
        status.textContent = '';
        authoring.hidden = false;
        return;
      }

      directoryHeading.textContent = data.title + ' directory';
      resourcesHeading.textContent = data.title + ' resources';
      for (const name of data.directory) directory.append(element('li', name));
      if (!data.directory.length) directory.append(element('li', 'No directory listings yet.'));
      for (const resource of data.resources) {
        const article = document.createElement('article');
        article.append(element('h3', resource.title));
        if (resource.summary) article.append(element('p', resource.summary));
        const body = element('p', resource.body);
        body.className = 'resource-body';
        article.append(body);
        addResourceAction(article, resource, session, requested);
        resources.append(article);
      }
      if (!data.resources.length) resources.append(element('p', 'No published resources yet.'));
      title.textContent = data.title;
      content.hidden = false;
      status.textContent = '';
    } catch {
      if (requested === revision) {
        clear();
        status.textContent = 'The Partner Platform could not be loaded. Refresh to try again.';
      }
    }
  }

  if (!client || !tenant || tenant.length > 150 || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(tenant)) {
    status.textContent = 'Open this preview with a configured tenant and preview sign-in.';
    return;
  }

  form.addEventListener('submit', async event => {
    event.preventDefault();
    const submit = form.querySelector('button');
    submit.disabled = true;
    status.textContent = 'Signing in…';
    try {
      const { error } = await client.auth.signInWithPassword({
        email: form.elements.email.value,
        password: form.elements.password.value
      });
      if (error) throw error;
    } catch {
      status.textContent = 'Sign-in failed. Check your preview account details and try again.';
    } finally {
      form.elements.password.value = '';
      submit.disabled = false;
    }
  });

  signOut.addEventListener('click', async () => {
    clearTimeout(scheduledRefresh);
    clear();
    signOut.disabled = true;
    try {
      await window.ChampionLifeAuth.signOut();
    } catch {
      status.textContent = 'Sign-out failed. Try again.';
    } finally {
      signOut.disabled = false;
    }
  });

  client.auth.onAuthStateChange(() => {
    clear();
    form.hidden = true;
    signOut.hidden = true;
    clearTimeout(scheduledRefresh);
    if (!suspended) scheduledRefresh = setTimeout(refresh, 0);
  });
  function suspend() {
    suspended = true;
    clearTimeout(scheduledRefresh);
    clear();
  }
  function resume() {
    if (!suspended || document.visibilityState === 'hidden') return;
    suspended = false;
    refresh();
  }
  addEventListener('pagehide', suspend);
  addEventListener('pageshow', resume);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') suspend();
    else resume();
  });
  if (document.visibilityState === 'hidden') suspend();
  refresh();
})();
