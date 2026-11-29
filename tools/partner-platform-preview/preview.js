(() => {
  const client = window.ChampionLifeAuth?.client;
  const tenant = new URLSearchParams(location.search).get('tenant');
  const title = document.getElementById('title');
  const status = document.getElementById('status');
  const form = document.getElementById('sign-in');
  const signOut = document.getElementById('sign-out');
  const content = document.getElementById('content');
  const directory = document.getElementById('directory');
  const resources = document.getElementById('resources');
  let revision = 0;
  let scheduledRefresh;

  function clear() {
    revision++;
    content.hidden = true;
    title.textContent = 'Partner Platform';
    directory.replaceChildren();
    resources.replaceChildren();
  }

  function element(tag, text) {
    const node = document.createElement(tag);
    node.textContent = text;
    return node;
  }

  async function refresh() {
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

      const { data, error } = await client.rpc('read_partner_platform', { p_tenant: tenant });
      if (requested !== revision) return;
      if (error) throw error;
      if (!data) {
        status.textContent = 'You don’t have access to this Partner Platform.';
        return;
      }

      for (const name of data.directory) directory.append(element('li', name));
      if (!data.directory.length) directory.append(element('li', 'No directory listings yet.'));
      for (const resource of data.resources) {
        const article = document.createElement('article');
        article.append(element('h3', resource.title));
        if (resource.summary) article.append(element('p', resource.summary));
        const body = element('p', resource.body);
        body.className = 'resource-body';
        article.append(body);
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
    scheduledRefresh = setTimeout(refresh, 0);
  });
  addEventListener('pagehide', () => {
    clearTimeout(scheduledRefresh);
    clear();
  });
  addEventListener('pageshow', event => {
    if (event.persisted) refresh();
  });
  refresh();
})();
