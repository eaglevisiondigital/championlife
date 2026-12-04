const main = document.querySelector('#account-workspace');
const auth = window.ChampionLifeAuth;
const access = window.ChildrensMinistryAccess;
const bucketName = 'childrens-curriculum';
const userDate = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });
const serviceDay = new Intl.DateTimeFormat(undefined, { dateStyle: 'full', timeZone: 'UTC' });
const serviceTime = new Intl.DateTimeFormat(undefined, {
  dateStyle: 'medium', timeStyle: 'short', timeZone: 'America/Chicago'
});
const uuid = '[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}';
let request;
let workspace;
let activeUser;

function el(tag, text = '', attrs = {}) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  for (const [name, value] of Object.entries(attrs)) node.setAttribute(name, value);
  return node;
}

function button(text, attributes = {}) {
  return el('button', text, { type: 'button', ...attributes });
}

function status(text = '') {
  return el('p', text, { class: 'kids-status', role: 'status' });
}

function setStatus(node, text, error = false) {
  node.textContent = text;
  node.dataset.error = String(error);
}

function reset(heading = 'Page unavailable') {
  request?.abort();
  workspace = null;
  document.title = 'Account workspace';
  main.replaceChildren(el('h1', heading));
}

async function rpc(name, args, signal) {
  const query = auth.client.rpc(name, args);
  const { data, error } = await (signal ? query.abortSignal(signal) : query);
  if (error) throw error;
  return data;
}

function workspaceParams() {
  const params = new URLSearchParams(location.search);
  const org = params.get('organization');
  if (params.getAll('organization').length > 1 || (org !== null && !new RegExp(`^${uuid}$`, 'i').test(org))) {
    throw new Error('Invalid organization');
  }
  const week = new RegExp(`^#week-(${uuid})$`, 'i').exec(location.hash)?.[1].toLowerCase();
  return { org, week };
}

function safeMediaUrl(value) {
  try {
    const url = new URL(value);
    if (['https:', 'http:'].includes(url.protocol) && !url.username && !url.password) return url.href;
  } catch { /* The authoring form will identify the invalid link. */ }
  return null;
}

function taggedField(label, control) {
  const wrapper = el('label', label);
  wrapper.append(control);
  return wrapper;
}

function renderHeader(organization, count) {
  const header = el('header', '', { class: 'kids-header' });
  const account = el('div', '', { class: 'kids-account' });
  account.append(el('p', organization.name), el('a', 'My account', { href: '/my-discipleship.html' }));
  if (count > 1) account.append(el('a', 'Switch organization', { href: access.url() }));
  const logout = button('Sign out');
  logout.addEventListener('click', async () => {
    reset();
    try { await auth.signOut(); } catch { /* Keep account data out of the page. */ }
    location.assign('/discipleship-login.html');
  });
  account.append(logout);
  header.append(account, el('h1', 'Children’s Ministry'));
  return header;
}

function renderSchedule(target, entries) {
  target.hidden = entries.length === 0;
  const services = el('ul');
  for (const entry of entries) {
    services.append(el('li', `${serviceTime.format(new Date(entry.starts_at))} Central · ${entry.area_name}${entry.role ? ` · ${entry.role}` : ''}`));
  }
  target.replaceChildren(el('h2', 'Your serving schedule'), services);
}

function renderLibrary(state, activeWeek) {
  state.library.replaceChildren(el('h2', 'Curriculum library'));
  if (!state.data.series.length) state.library.append(el('p', 'No curriculum is available yet.'));
  for (const series of state.data.series) {
    const group = el('section', '', { class: 'kids-series' });
    group.append(el('h3', series.title));
    const list = el('ul');
    for (const week of series.weeks) {
      const item = el('li');
      const label = `Week ${week.week_number} · ${week.title}`;
      const link = el('a', label, { href: `#week-${week.id}` });
      if (week.id === activeWeek) link.setAttribute('aria-current', 'location');
      item.append(link);
      list.append(item);
    }
    group.append(list);
    state.library.append(group);
  }
}

function downloadButton(file, state) {
  const download = button(file.title);
  const message = status();
  download.addEventListener('click', async () => {
    download.disabled = true;
    setStatus(message, 'Preparing download…');
    try {
      const { data, error } = await auth.client.storage.from(bucketName).download(file.path);
      if (error) throw error;
      if (state.signal.aborted) return;
      const url = URL.createObjectURL(data);
      const link = el('a', '', { href: url, download: file.title });
      document.body.append(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1500);
      setStatus(message, '');
    } catch {
      setStatus(message, 'Download failed. Please try again.', true);
    } finally {
      download.disabled = false;
    }
  });
  const item = el('li');
  item.append(download, message);
  return item;
}

function renderMaterials(state, week) {
  const materials = el('section', '', { class: 'kids-materials' });
  materials.append(
    el('h3', 'Lesson'), el('p', week.lesson, { class: 'kids-text' }),
    el('h3', 'Teacher instructions'), el('p', week.instructions, { class: 'kids-text' })
  );
  if (week.files.length) {
    const files = el('ul');
    for (const file of week.files) files.append(downloadButton(file, state));
    materials.append(el('h3', 'Printables and files'), files);
  }
  if (week.media_links.length) {
    const media = el('ul');
    for (const file of week.media_links) {
      const url = safeMediaUrl(file.url);
      if (!url) continue;
      const item = el('li');
      item.append(el('a', file.title, { href: url, target: '_blank', rel: 'noopener noreferrer' }));
      media.append(item);
    }
    if (media.children.length) materials.append(el('h3', 'Media'), media);
  }
  return materials;
}

function commentItem(comment) {
  const item = el('li');
  const metadata = el('p', '', { class: 'kids-muted' });
  metadata.append(el('strong', comment.author), document.createTextNode(' · '),
    el('time', userDate.format(new Date(comment.created_at)), { datetime: comment.created_at }));
  item.append(metadata, el('p', comment.body, { class: 'kids-text' }));
  return item;
}

function renderDiscussion(target, state, week, details, signal) {
  const section = el('section', '', { class: 'kids-discussion' });
  section.append(el('h3', 'Week discussion'));
  const list = el('ol');
  for (const comment of details.comments) list.append(commentItem(comment));
  const form = el('form');
  const reply = el('textarea', '', { required: '', maxlength: '2000', rows: '3' });
  const submit = button('Post reply', { type: 'submit', class: 'kids-primary' });
  const actions = el('div', '', { class: 'kids-actions' });
  const message = status();
  actions.append(submit, message);
  form.append(taggedField('Reply or ask a question', reply), actions);
  form.addEventListener('submit', async event => {
    event.preventDefault();
    const body = reply.value.trim();
    if (!body || submit.disabled) return;
    reply.readOnly = true;
    submit.disabled = true;
    try {
      const comment = await rpc('childrens_add_comment', { p_org: state.org.id, p_week: week.id, p_body: body });
      if (signal.aborted) return;
      list.append(commentItem(comment));
      reply.value = '';
      setStatus(message, 'Reply posted.');
    } catch {
      setStatus(message, 'Could not post the reply. Please try again.', true);
    } finally {
      reply.readOnly = false;
      submit.disabled = false;
    }
  });
  section.append(list, form);
  target.append(section);
}

function renderPreparation(target, state, week, details, signal, scheduled) {
  const section = el('section', '', { class: 'kids-preparation' });
  section.append(el('h3', 'Preparation'));
  if (!scheduled) {
    const message = status(week.prepared_at ? `Marked prepared ${userDate.format(new Date(week.prepared_at))}.` : '');
    const prepare = button('Mark as read and prepared', { class: 'kids-primary' });
    prepare.hidden = Boolean(week.prepared_at);
    prepare.addEventListener('click', async () => {
      prepare.disabled = true;
      try {
        const prepared = await rpc('childrens_mark_prepared', { p_org: state.org.id, p_week: week.id });
        if (signal.aborted) return;
        week.prepared_at = prepared;
        prepare.hidden = true;
        setStatus(message, `Marked prepared ${userDate.format(new Date(prepared))}.`);
        if (details.preparation) void selectWeek(state, week.id);
      } catch {
        setStatus(message, 'Could not save your preparation. Please try again.', true);
      } finally {
        prepare.disabled = false;
      }
    });
    section.append(prepare, message);
  }
  if (Array.isArray(details.preparation)) {
    const list = el('ul');
    for (const person of details.preparation) {
      const readiness = person.prepared_at ? `Prepared ${userDate.format(new Date(person.prepared_at))}` : 'Pending';
      list.append(el('li', `${person.name}${person.serving ? ' · Serving this week' : ''} · ${readiness}`));
    }
    if (list.children.length) section.append(list);
    else section.append(el('p', 'No team members are linked yet.'));
  }
  if (section.children.length > 1) target.append(section);
}

async function selectWeek(state, requestedWeek, focus = false) {
  if (state.signal.aborted || !state.data) return;
  state.selection?.abort();
  state.selection = new AbortController();
  const signal = AbortSignal.any([state.signal, state.selection.signal]);
  const weeks = state.data.series.flatMap(series => series.weeks.map(week => ({ series, week })));
  const fallback = requestedWeek ? undefined : weeks[0];
  const match = weeks.find(({ week }) => week.id === (requestedWeek || state.data.current_week_id)) || fallback;
  renderLibrary(state, match?.week.id);
  if (!match) {
    state.weekPane.removeAttribute('id');
    state.weekPane.replaceChildren(el('h2', requestedWeek ? 'Week unavailable' : 'No week is available yet.'));
    return;
  }
  const { series, week } = match;
  const scheduled = !week.released;
  const heading = el('h2', `Week ${week.week_number} · ${week.title}`, { tabindex: '-1' });
  const date = serviceDay.format(new Date(`${week.service_date}T00:00:00Z`));
  const info = `${series.title} · ${date}${week.id === state.data.current_week_id ? ' · This week' : ''}`;
  const scheduleText = scheduled ? `Scheduled to release ${serviceTime.format(new Date(week.release_at))} Central.` : '';
  const detailsPane = el('div');
  state.weekPane.id = `week-${week.id}`;
  state.weekPane.replaceChildren(el('p', info, { class: 'kids-week-meta' }), heading);
  if (scheduleText) state.weekPane.append(el('p', scheduleText));
  state.weekPane.append(renderMaterials(state, week), detailsPane);
  if (focus) heading.focus();
  try {
    const details = await rpc('childrens_week_details', { p_org: state.org.id, p_week: week.id }, signal);
    if (signal.aborted) return;
    renderPreparation(detailsPane, state, week, details, signal, scheduled);
    if (!scheduled) renderDiscussion(detailsPane, state, week, details, signal);
  } catch {
    if (!signal.aborted) detailsPane.replaceChildren(status('Preparation and discussion are temporarily unavailable.'));
  }
  const notice = requestedWeek && state.notices.find(item => item.week_id === week.id && !item.read_at);
  if (notice && !signal.aborted) {
    try {
      await rpc('childrens_curriculum_read_notification', { p_organization_id: state.org.id, p_week_id: week.id });
      if (state.signal.aborted) return;
      notice.read_at = new Date().toISOString();
      drawNotices(state);
    } catch { /* The notice remains unread and can be retried on the next visit. */ }
  }
}

function drawNotices(state) {
  const unread = state.notices.filter(item => !item.read_at).length;
  const summary = el('summary', unread ? `Release notifications (${unread} unread)` : 'Release notifications');
  const list = el('ul');
  for (const item of state.notices) {
    const row = el('li', '', { 'data-unread': String(!item.read_at) });
    row.append(el('a', `${item.series_title} · ${item.week_title}`, { href: `#week-${item.week_id}` }),
      document.createTextNode(` · ${userDate.format(new Date(item.released_at))}${item.read_at ? '' : ' · Unread'}`));
    list.append(row);
  }
  state.inbox.replaceChildren(summary, list.children.length ? list : el('p', 'No releases yet.'));
}

async function loadLibrary(state, preferredWeek) {
  const [library, inbox] = await Promise.allSettled([
    rpc('childrens_curriculum', { p_org: state.org.id }, state.signal),
    rpc('childrens_curriculum_notifications', { p_organization_id: state.org.id }, state.signal)
  ]);
  if (state.signal.aborted) return;
  if (library.status === 'rejected') throw library.reason;
  state.data = library.value;
  if (inbox.status === 'fulfilled') {
    state.notices = inbox.value;
    drawNotices(state);
  } else {
    state.notices = [];
    state.inbox.replaceChildren(el('summary', 'Release notifications'), status('Notifications are temporarily unavailable.'));
  }
  renderSchedule(state.schedule, state.data.serving_schedule);
  await selectWeek(state, preferredWeek);
}

function addMediaRow(container, add) {
  const row = el('div', '', { class: 'kids-media-row' });
  const label = el('input', '', { name: 'media_title', required: '', maxlength: '200' });
  const url = el('input', '', { name: 'media_url', type: 'url', required: '', maxlength: '2048' });
  const remove = button('Remove media link');
  remove.addEventListener('click', () => {
    row.remove();
    add.disabled = false;
    add.focus();
  });
  row.append(taggedField('Media title', label), taggedField('Media URL', url), remove);
  container.append(row);
  add.disabled = container.children.length >= 10;
  label.focus();
}

function numberWeeks(container, add) {
  const onlyWeek = container.children.length === 1;
  [...container.children].forEach((week, index) => {
    week.querySelector('legend').textContent = `Week ${index + 1}`;
    week.querySelector('[data-remove-week]').disabled = onlyWeek;
  });
  add.disabled = container.children.length >= 52;
}

function addWeek(container, add, focus = false) {
  const week = el('fieldset');
  const dates = el('div', '', { class: 'kids-field-grid' });
  const title = el('input', '', { name: 'title', required: '', maxlength: '160' });
  const lesson = el('textarea', '', { name: 'lesson', required: '', maxlength: '20000', rows: '5' });
  const instructions = el('textarea', '', { name: 'instructions', required: '', maxlength: '12000', rows: '4' });
  const service = el('input', '', { name: 'service_date', type: 'date', required: '' });
  const mode = el('select', '', { name: 'release_mode', 'aria-label': 'Release' });
  mode.append(el('option', 'Publish immediately', { value: 'immediate' }), el('option', 'Schedule release', { value: 'scheduled' }));
  const release = el('input', '', { name: 'release_at', type: 'datetime-local', disabled: '' });
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const releaseLabel = taggedField(`Release date and time (${zone})`, release);
  releaseLabel.hidden = true;
  mode.addEventListener('change', () => {
    const scheduled = mode.value === 'scheduled';
    releaseLabel.hidden = release.disabled = !scheduled;
    release.required = scheduled;
  });
  dates.append(taggedField('Service date', service), taggedField('Release', mode), releaseLabel);
  const files = el('input', '', { name: 'files', type: 'file', multiple: '' });
  const mediaList = el('div', '', { 'data-media': '' });
  const mediaAdd = button('Add a media link');
  mediaAdd.addEventListener('click', () => addMediaRow(mediaList, mediaAdd));
  const actions = el('div', '', { class: 'kids-actions' });
  const remove = button('Remove week', { 'data-remove-week': '' });
  actions.append(mediaAdd, remove);
  remove.addEventListener('click', () => {
    week.remove();
    numberWeeks(container, add);
    add.focus();
  });
  week.append(el('legend'), taggedField('Week title', title), dates, taggedField('Lesson', lesson),
    taggedField('Teacher instructions', instructions), taggedField('Printables and files (up to 10, 20 MB each)', files),
    mediaList, actions);
  container.append(week);
  numberWeeks(container, add);
  if (focus) title.focus();
}

function serializeWeeks(container) {
  return [...container.children].map((week, index) => {
    const value = name => week.querySelector(`[name="${name}"]`).value.trim();
    const title = value('title');
    const lesson = value('lesson');
    const instructions = value('instructions');
    const date = value('service_date');
    const mode = value('release_mode');
    const release = mode === 'scheduled' ? new Date(value('release_at')) : null;
    const files = [...week.querySelector('[name="files"]').files];
    if (!title || !lesson || !instructions) throw new Error(`Complete the title, lesson and instructions for week ${index + 1}.`);
    if (release && !Number.isFinite(release.getTime())) throw new Error(`Choose a release date and time for week ${index + 1}.`);
    if (files.length > 10 || files.some(file => file.size > 20 * 1024 * 1024)) {
      throw new Error(`Week ${index + 1} accepts up to 10 files of 20 MB each.`);
    }
    const media = [...week.querySelector('[data-media]').children].map(row => {
      const title = row.querySelector('[name="media_title"]').value.trim();
      const url = safeMediaUrl(row.querySelector('[name="media_url"]').value.trim());
      if (!title || !url || url.length > 2048) throw new Error(`Enter a title and a valid web address for each media link in week ${index + 1}.`);
      return { title, url };
    });
    return {
      title, lesson, instructions, service_date: date, release_mode: mode,
      release_at: release?.toISOString() || null, media_links: media, files
    };
  });
}

async function uploadWeeks(state, weeks, requestId, uploaded) {
  const bucket = auth.client.storage.from(bucketName);
  const data = [];
  for (const week of weeks) {
    const files = [];
    for (const file of week.files) {
      if (state.signal.aborted) throw new Error('Upload cancelled');
      if (!uploaded.has(file)) {
        const path = `${state.org.id}/${state.userId}/${requestId}/${crypto.randomUUID()}`;
        uploaded.set(file, { path, done: false });
      }
      const upload = uploaded.get(file);
      if (!upload.done) {
        const { error } = await bucket.upload(upload.path, file, { upsert: false });
        // The first upload can commit before the network response is received.
        if (error && String(error.statusCode) !== '409') throw new Error(`Could not upload ${file.name}. Check the file and try again.`);
        upload.done = true;
      }
      files.push({ title: [...file.name.trim()].slice(0, 200).join('') || 'Printable', path: upload.path });
    }
    data.push({ ...week, files });
  }
  return data;
}

function renderPublisher(state) {
  const editor = el('details', '', { class: 'kids-card kids-editor' });
  const form = el('form');
  const fields = el('fieldset');
  const title = el('input', '', { required: '', maxlength: '160' });
  const weeks = el('div', '', { 'data-weeks': '' });
  const add = button('Add a week');
  const publish = button('Publish series', { type: 'submit', class: 'kids-primary' });
  const message = status();
  fields.append(taggedField('Series title', title), weeks, add);
  form.append(fields, publish, message);
  editor.append(el('summary', 'Publish a series'), form);
  addWeek(weeks, add);
  add.addEventListener('click', () => addWeek(weeks, add, true));
  let requestId = crypto.randomUUID();
  let uploaded = new WeakMap();
  let retry;

  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (publish.disabled) return;
    publish.disabled = true;
    fields.disabled = true;
    let published;
    try {
      if (!retry) {
        const seriesTitle = title.value.trim();
        if (!seriesTitle) throw new Error('Enter a series title.');
        const draft = serializeWeeks(weeks);
        setStatus(message, 'Uploading the series…');
        const data = await uploadWeeks(state, draft, requestId, uploaded);
        retry = { p_org: state.org.id, p_request_id: requestId, p_title: seriesTitle, p_weeks: data };
      }
      if (state.signal.aborted) return;
      setStatus(message, 'Publishing the series…');
      published = await rpc('childrens_publish_series', retry);
    } catch (error) {
      if (state.signal.aborted) return;
      if (!retry) {
        setStatus(message, error.message || 'Could not upload the series. Please try again.', true);
      } else if (['22007', '22008', '22023', '42501'].includes(error.code)) {
        retry = null;
        setStatus(message, error.message, true);
      } else {
        setStatus(message, 'Publication could not be confirmed. Retry to check and complete the same submission.', true);
      }
    } finally {
      fields.disabled = Boolean(retry && !published);
      publish.disabled = false;
      publish.textContent = fields.disabled ? 'Retry publication' : 'Publish series';
    }
    if (!published || state.signal.aborted) return;
    retry = null;
    requestId = crypto.randomUUID();
    uploaded = new WeakMap();
    form.reset();
    weeks.replaceChildren();
    addWeek(weeks, add);
    try {
      await loadLibrary(state, workspaceParams().week);
      setStatus(message, 'Series saved. Scheduled weeks release at their set times.');
    } catch {
      setStatus(message, 'Series saved. Refresh the page to see it in the library.');
    }
  });
  return editor;
}

function renderWorkspace(organization, context, signal) {
  const schedule = el('section', '', { class: 'kids-schedule', hidden: '' });
  const inbox = el('details', '', { class: 'kids-notices' });
  inbox.append(el('summary', 'Release notifications'));
  const library = el('nav', '', { class: 'kids-card kids-library', 'aria-label': 'Curriculum library' });
  const weekPane = el('article', '', { class: 'kids-card' });
  weekPane.append(status('Loading curriculum…'));
  const layout = el('div', '', { class: 'kids-layout' });
  layout.append(library, weekPane);
  const state = { org: organization, schedule, inbox, library, weekPane, signal, notices: [], userId: context.userId };
  document.title = `${organization.name} · Children’s Ministry`;
  main.replaceChildren(renderHeader(organization, context.organizations.length), schedule, inbox, layout);
  if (organization.can_publish) main.append(renderPublisher(state));
  return state;
}

async function openWorkspace() {
  reset('Checking access…');
  request = new AbortController();
  const { signal } = request;
  try {
    const params = workspaceParams();
    const session = await auth?.getSession();
    if (signal.aborted) return;
    if (!session?.user || session.user.is_anonymous) {
      reset();
      const next = access.url(params.org, params.week);
      const query = new URLSearchParams({ next });
      main.append(el('a', 'Sign in to your account', { href: `/discipleship-login.html?${query}` }));
      return;
    }
    activeUser = session.user.id;
    const context = await access.context(auth);
    if (signal.aborted) return;
    if (!context) return reset();
    if (!params.org && context.organizations.length > 1) {
      const choices = el('ul');
      for (const org of context.organizations) {
        const item = el('li');
        item.append(el('a', org.name, { href: access.url(org.id) }));
        choices.append(item);
      }
      main.replaceChildren(el('h1', 'Choose your organization'), choices);
      return;
    }
    const org = params.org ? context.organizations.find(item => item.id === params.org.toLowerCase()) : context.organizations[0];
    if (!org) return reset();
    const state = renderWorkspace(org, context, signal);
    workspace = state;
    try {
      await loadLibrary(state, params.week);
    } catch (error) {
      if (signal.aborted) return;
      if (error.code === '42501') return reset();
      const retry = button('Retry');
      retry.addEventListener('click', openWorkspace);
      state.weekPane.replaceChildren(el('p', 'Curriculum is temporarily unavailable.'), retry);
    }
  } catch {
    if (!signal.aborted) reset();
  }
}

auth?.client.auth.onAuthStateChange((event, session) => {
  if (event === 'SIGNED_OUT') {
    activeUser = null;
    reset();
  } else if ((event === 'SIGNED_IN' && session?.user?.id !== activeUser) || event === 'USER_UPDATED') {
    reset('Checking access…');
    setTimeout(openWorkspace, 0);
  }
});
window.addEventListener('hashchange', () => { if (workspace) void selectWeek(workspace, workspaceParams().week, true); });
window.addEventListener('pagehide', () => reset());
window.addEventListener('pageshow', event => { if (event.persisted) void openWorkspace(); });
void openWorkspace();
