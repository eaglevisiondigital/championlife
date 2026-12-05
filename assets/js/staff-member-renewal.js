(() => {
  'use strict';

  const root = document.getElementById('staff-member-renewal');
  if (!root || root.hidden) return;

  const {el} = window.OutreachUI;
  const auth = window.ChampionLifeAuth;
  const query = new URLSearchParams(location.search);
  const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
  const requestedOrg = uuid.test(query.get('org') || '') ? query.get('org').toLowerCase() : null;
  const view = ['not-renewed', 'form-tags'].includes(query.get('view')) ? query.get('view') : '';
  const timestamps = new Intl.DateTimeFormat(undefined, {dateStyle: 'medium', timeStyle: 'short'});
  const states = {review: 'Ready for review', awaiting_confirmation: 'Awaiting email confirmation', approved: 'Approved'};
  const roles = {primary: 'Member', spouse: 'Spouse', child: 'Child', household: 'Household'};
  const fieldLabels = {
    age: 'Age', birth_date: 'Birthday', anniversary: 'Anniversary', photo: 'Profile photo',
    phone: 'Mobile', home_address: 'Home address', account_requested: 'Account invitation',
    serve_tags: 'Serve teams and groups', interest_tags: 'Connect interests',
    salvation_date: 'Salvation date', baptism_date: 'Baptism date', attending_since_or_duration: 'How long attending'
  };
  const reportColumns = [
    ['name', 'Name'], ['household_name', 'Household'], ['email', 'Email'], ['phone', 'Mobile'],
    ['membership_status', 'Membership status'], ['tags', 'Tags']
  ];
  const invitations = new Map();
  let accountId;
  let revision = 0;

  function locationFor(org, destination = '') {
    const params = new URLSearchParams();
    if (org) params.set('org', org);
    if (destination) params.set('view', destination);
    return `/staff-member-intake.html${params.size ? `?${params}` : ''}`;
  }

  function action(text, onClick, primary = false) {
    const button = el('button', text, {type: 'button'});
    if (primary) button.className = 'campaign-gold';
    button.addEventListener('click', onClick);
    return button;
  }

  function select(name, options) {
    const control = el('select', null, {name});
    for (const [value, title] of options) control.append(el('option', title, {value}));
    return control;
  }

  function field(caption, control) {
    const label = el('label', caption);
    label.append(control);
    return label;
  }

  function status(message = '') {
    return el('p', message, {class: 'intake-status', role: 'status'});
  }

  function label(key) {
    const title = key.replaceAll('_', ' ');
    return fieldLabels[key] || title.charAt(0).toUpperCase() + title.slice(1);
  }

  function text(value) {
    if (value == null) return '';
    if (typeof value === 'boolean') return value ? 'Yes' : 'No';
    if (Array.isArray(value)) return value.map(text).filter(Boolean).join(', ');
    if (typeof value === 'object') return value.name || Object.entries(value).map(([key, item]) => `${label(key)} ${text(item)}`).join(', ');
    return String(value);
  }

  function friendlyError(error) {
    if (error?.status === 401) return 'Sign in with your staff account to continue.';
    if (error?.status === 403 || error?.code === '42501') return 'Your staff account does not have access to these member renewals.';
    if (error?.code === '40001') return 'The submission or a person record changed. Refresh the queue and review the latest changes before approving.';
    if (error?.code === '23505') return 'These details match more than one record. Resolve the match in People & Follow-Up, then refresh the queue.';
    return 'Member renewals are temporarily unavailable. Try again.';
  }

  function fail(error) {
    revision++;
    invitations.clear();
    const message = status(friendlyError(error));
    message.dataset.error = '';
    root.replaceChildren(message);
    if (error?.status === 401) {
      root.append(el('a', 'Sign in', {href: `/discipleship-login.html?next=${encodeURIComponent(locationFor(requestedOrg, view))}`}));
    }
  }

  async function rpc(actionName, organization, payload = {}) {
    const {data, error, status: responseStatus} = await auth.client.rpc('staff_member_renewal', {
      p_org: organization, p_action: actionName, p_payload: payload
    });
    if (error) throw {code: error.code, status: responseStatus};
    return data;
  }

  async function readRows(operation, org, key, version) {
    const rows = [];
    let cursor = null;
    do {
      const page = await rpc(operation, org, cursor ? {after_id: cursor, limit: 100} : {limit: 100});
      if (version !== revision || !root.isConnected) return null;
      rows.push(...page[key]);
      if (page.next_cursor && page.next_cursor === cursor) throw Error('Invalid renewal cursor');
      cursor = page.next_cursor;
    } while (cursor);
    return rows;
  }

  function isAccessError(error) {
    return error?.status === 401 || error?.status === 403 || error?.code === '42501';
  }

  function houseLink(household) {
    return el('a', 'Open Family Hub', {href: `/family-hub.html?${new URLSearchParams({household})}`});
  }

  function peopleLink(org, person) {
    return `/staff-people.html?${new URLSearchParams({org, person})}`;
  }

  function pager(target, rows, render, index = 0) {
    const size = 25;
    const start = index * size;
    target.replaceChildren(render(rows.slice(start, start + size)));
    if (rows.length <= size) return;
    const controls = el('div', null, {class: 'intake-actions'});
    const previous = action('Previous', () => pager(target, rows, render, index - 1));
    const next = action('Next', () => pager(target, rows, render, index + 1));
    previous.disabled = index === 0;
    next.disabled = start + size >= rows.length;
    controls.append(previous, el('span', `${start + 1}–${Math.min(start + size, rows.length)} of ${rows.length}`), next);
    target.append(controls);
  }

  function diffFor(change) {
    const section = el('section', null, {class: 'renewal-staff-diff'});
    const role = roles[change.role] || label(change.role);
    const caption = change.action === 'add' ? `Add ${role.toLowerCase()}` : role;
    section.append(el('h4', [caption, change.name].filter(Boolean).join(' · ')));
    if (!change.fields?.length) {
      section.append(el('p', 'No profile changes.'));
      return section;
    }

    const table = el('table', null, {'aria-label': `${caption} changes`});
    const header = el('tr');
    for (const title of change.action === 'add' ? ['Field', 'New value'] : ['Field', 'Old value', 'New value']) {
      header.append(el('th', title, {scope: 'col'}));
    }
    const head = el('thead');
    const body = el('tbody');
    head.append(header);
    for (const update of change.fields) {
      const row = el('tr');
      const heading = el('th', label(update.field), {scope: 'row'});
      if (update.flag) heading.append(el('small', 'Staff review required'));
      row.append(heading);
      if (change.action !== 'add') row.append(el('td', text(update.old) || '—'));
      row.append(el('td', text(update.new) || '—'));
      body.append(row);
    }
    table.append(head, body);
    section.append(table);
    return section;
  }

  async function deliverInvitations(id, requestedBy) {
    const config = window.CHAMPION_LIFE_SUPABASE;
    const session = await auth.getSession();
    if (session?.user?.id !== requestedBy || !session?.access_token || !config?.url || !config.publishableKey) return false;
    const response = await fetch(`${config.url.replace(/\/$/, '')}/functions/v1/member-renewal`, {
      method: 'POST',
      cache: 'no-store',
      headers: {'content-type': 'application/json', authorization: `Bearer ${session.access_token}`, apikey: config.publishableKey},
      body: JSON.stringify({action: 'deliver_invites', payload: {submission_id: id}})
    });
    return response.ok && (await response.json()).pending === false;
  }

  async function tryDelivery(id, requestedBy) {
    try {
      return await deliverInvitations(id, requestedBy);
    } catch {
      return false;
    }
  }

  function queueCard(row, org, version, refresh) {
    const card = el('article', null, {class: 'intake-panel renewal-staff-card'});
    const heading = el('div', null, {class: 'renewal-staff-card-heading'});
    const date = new Date(row.submitted_at);
    const details = el('div');
    details.append(el('h3', (row.status !== 'awaiting_confirmation' && row.display_name) || 'Household submission'));
    if (row.submitted_at && Number.isFinite(date.getTime())) {
      details.append(el('time', timestamps.format(date), {datetime: date.toISOString()}));
    }
    heading.append(details, el('span', row.review_blocker ? 'Needs resolution' : states[row.status], {
      class: 'renewal-staff-badge', 'data-state': row.status
    }));
    card.append(heading);

    if (row.status === 'awaiting_confirmation') {
      card.append(el('p', 'The member must confirm by email before staff can review and approve the submission.'));
      return card;
    }

    if (row.review_blocker) {
      card.append(el('p', row.review_blocker), el('p', 'Resolve the matching conflict in People & Follow-Up and refresh the queue.'));
      return card;
    }

    if (row.changes?.length) {
      const changes = el('details');
      changes.open = row.status === 'review';
      changes.append(el('summary', 'Profile changes'), ...row.changes.map(diffFor));
      card.append(changes);
    } else if (row.status === 'review') {
      card.append(el('p', 'No profile changes are shown for this submission.'));
    }

    const controls = el('div', null, {class: 'intake-actions'});
    const feedback = status();
    if (row.household_id && row.status === 'approved') controls.append(houseLink(row.household_id));
    const canApprove = row.can_approve ?? org.can_approve;
    if (row.status === 'approved' && canApprove && (invitations.get(row.id) ?? row.invite_pending)) {
      const retry = action('Retry account invitation', async () => {
        retry.disabled = true;
        const delivered = await tryDelivery(row.id, accountId);
        if (version !== revision || !card.isConnected) return;
        invitations.set(row.id, !delivered);
        feedback.textContent = delivered ? 'Account invitation delivered.' : 'The account invitation is still pending. Try again.';
        if (delivered) retry.remove();
        else retry.disabled = false;
      });
      controls.append(retry);
    }

    if (row.status === 'review' && canApprove && row.revision) {
      const approve = action('Approve renewal', async () => {
        const requestedBy = accountId;
        approve.disabled = true;
        feedback.textContent = 'Approving renewal…';
        try {
          const result = await rpc('approve', org.id, {id: row.id, revision: row.revision});
          if (result.status !== 'approved') throw Error('Renewal approval unavailable');
          const delivered = await tryDelivery(row.id, requestedBy);
          if (version !== revision || !root.isConnected) return;
          invitations.set(row.id, !delivered);
          await refresh(delivered ? 'Renewal approved.' : 'Renewal approved. Account invitation delivery is pending.');
        } catch (error) {
          if (version !== revision || !card.isConnected) return;
          if (isAccessError(error)) fail(error);
          else {
            feedback.textContent = friendlyError(error);
            if (error?.code !== '40001') approve.disabled = false;
          }
        }
      }, true);
      controls.append(approve);
    }
    card.append(controls, feedback);
    return card;
  }

  function queueView(target, rows, org, version, refresh) {
    const filters = el('div', null, {class: 'renewal-staff-filters'});
    const filter = select('status', [['', 'All submissions'], ...Object.entries(states)]);
    filters.append(field('Submission status', filter));
    const results = el('div', null, {class: 'renewal-staff-results'});
    const count = status();
    const sorted = [...rows].sort((a, b) => (b.submitted_at || '').localeCompare(a.submitted_at || ''));
    function show() {
      const visible = sorted.filter(row => !filter.value || row.status === filter.value);
      count.textContent = `${visible.length} ${visible.length === 1 ? 'submission' : 'submissions'}`;
      pager(results, visible, page => {
        const cards = el('div', null, {class: 'renewal-staff-results'});
        if (!page.length) cards.append(el('p', 'No submissions in this view.'));
        for (const row of page) cards.append(queueCard(row, org, version, refresh));
        return cards;
      });
    }
    filter.addEventListener('change', show);
    target.append(filters, count, results);
    show();
  }

  function reportRows(people) {
    return people.map(person => ({
      ...person.fields, ...person,
      name: [person.first_name, person.last_name].filter(Boolean).join(' '),
      tags: text(person.tags)
    })).sort((a, b) => text(a.last_name).localeCompare(text(b.last_name)) || text(a.first_name).localeCompare(text(b.first_name)));
  }

  function reportViewFor(target, people, org, version) {
    const rows = reportRows(people);
    const extra = [...new Set(people.flatMap(person => Object.keys(person.fields || {})))].sort();
    const columns = [...reportColumns, ...extra.filter(key => !reportColumns.some(([column]) => column === key)).map(key => [key, label(key)])];
    const filters = el('div', null, {class: 'renewal-staff-filters'});
    const filter = select('field', [['', 'All fields and tags'], ...columns]);
    const search = el('input', null, {type: 'search', name: 'search', maxlength: '200', placeholder: 'Enter a value'});
    const count = status();
    const feedback = status();
    const result = el('div', null, {class: 'renewal-staff-results'});

    function matchesFilters() {
      const query = search.value.trim().toLowerCase();
      const selection = filter.value;
      const keys = selection ? [selection] : columns.map(([key]) => key);
      return row => !query || keys.some(key => text(row[key]).toLowerCase().includes(query));
    }

    const exportCsv = action('Export CSV', async () => {
      const matches = matchesFilters();
      exportCsv.disabled = true;
      feedback.textContent = 'Preparing export…';
      try {
        const fresh = await readRows('report_export', org.id, 'people', version);
        if (!fresh || !target.isConnected) return;
        const exportRows = reportRows(fresh).filter(matches).map(row => Object.fromEntries(columns.map(([key, title]) => [title, text(row[key])])));
        const csv = window.GivingUtils.csv(exportRows, columns.map(([, title]) => title));
        const url = URL.createObjectURL(new Blob([csv], {type: 'text/csv;charset=utf-8'}));
        const link = el('a', null, {href: url, download: 'champion-life-not-yet-renewed-2026.csv'});
        document.body.append(link);
        link.click();
        link.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        feedback.textContent = `${exportRows.length} ${exportRows.length === 1 ? 'record' : 'records'} exported.`;
      } catch (error) {
        if (version !== revision || !target.isConnected) return;
        if (isAccessError(error)) fail(error);
        else feedback.textContent = 'The report could not be exported. Try again.';
      } finally {
        exportCsv.disabled = false;
      }
    });

    function show() {
      const visible = rows.filter(matchesFilters());
      const displayed = reportColumns.some(([key]) => key === filter.value) || !filter.value
        ? reportColumns : [...reportColumns, [filter.value, label(filter.value)]];
      count.textContent = `${visible.length} ${visible.length === 1 ? 'member' : 'members'} not yet renewed`;
      exportCsv.disabled = !visible.length;
      pager(result, visible, page => {
        const cards = el('div', null, {class: 'renewal-staff-results'});
        if (!page.length) cards.append(el('p', 'No members match these filters.'));
        for (const row of page) {
          const card = el('article', null, {class: 'intake-panel renewal-staff-card'});
          const heading = el('h3');
          const person = el('a', row.name, {href: peopleLink(org.id, row.id)});
          heading.append(person);
          const values = el('dl', null, {class: 'renewal-staff-summary'});
          for (const [key, title] of displayed.slice(1)) {
            const value = text(row[key]);
            if (value) values.append(el('dt', title), el('dd', value));
          }
          card.append(heading, values);
          if (row.household_id) card.append(houseLink(row.household_id));
          cards.append(card);
        }
        return cards;
      });
    }

    search.addEventListener('input', show);
    filter.addEventListener('change', show);
    filters.append(field('Filter by', filter), field('Search members', search));
    if (org.can_export) filters.append(exportCsv);
    target.append(filters, count, feedback, result);
    show();
  }

  function tagOptions(target, tags, org, version) {
    const grouped = new Map();
    target.append(el('p', 'Choose which existing serve team and group tags appear on the member form.'));
    for (const tag of tags) {
      const department = tag.department_name;
      if (!grouped.has(department)) {
        const group = el('section', null, {class: 'intake-panel renewal-staff-results'});
        group.append(el('h3', department));
        grouped.set(department, group);
        target.append(group);
      }
      const row = el('div', null, {class: 'renewal-staff-tag'});
      const control = el('input', null, {type: 'checkbox'});
      const checkbox = el('label', null, {class: 'intake-consent'});
      const feedback = status();
      let enabled = tag.member_renewal_option;
      let tagRevision = tag.revision;
      control.checked = enabled;
      checkbox.append(control, el('span', tag.name));
      const save = action('Save', async () => {
        const selected = control.checked;
        control.disabled = true;
        save.disabled = true;
        feedback.textContent = 'Saving…';
        try {
          const updated = await rpc('set_tag_option', org.id, {id: tag.id, revision: tagRevision, enabled: selected});
          if (version !== revision || !row.isConnected) return;
          enabled = updated.member_renewal_option;
          tagRevision = updated.revision;
          control.checked = enabled;
          control.disabled = false;
          feedback.textContent = 'Saved.';
        } catch (error) {
          if (version !== revision || !row.isConnected) return;
          if (isAccessError(error)) fail(error);
          else if (error?.code === '40001') feedback.textContent = 'This tag changed. Refresh before editing it again.';
          else {
            control.disabled = false;
            save.disabled = false;
            feedback.textContent = 'The tag could not be saved. Try again.';
          }
        }
      });
      save.disabled = true;
      save.setAttribute('aria-label', `Save ${tag.name}`);
      control.addEventListener('change', () => {
        save.disabled = control.checked === enabled;
        feedback.textContent = '';
      });
      row.append(checkbox, save, feedback);
      grouped.get(department).append(row);
    }
    if (!tags.length) target.append(el('p', 'No eligible tags are available.'));
  }

  function workspace(org) {
    const nav = el('nav', null, {class: 'intake-actions renewal-staff-nav', 'aria-label': 'Member renewals'});
    const views = [['', 'Review queue'], ['not-renewed', 'Not yet renewed']];
    if (org.can_manage_tags) views.push(['form-tags', 'Form tags']);
    const title = views.find(([destination]) => destination === view)?.[1];
    if (!title) return fail({status: 403});
    for (const [destination, caption] of views) {
      const tab = el('a', caption, {href: locationFor(org.id, destination), class: 'campaign-button'});
      if (destination === view) tab.setAttribute('aria-current', 'page');
      nav.append(tab);
    }
    const target = el('section', null, {class: 'renewal-staff-results'});
    const message = status();
    const refresh = action('Refresh', () => load());
    nav.append(refresh);
    document.getElementById('intake-people-link').href = `/staff-people.html?${new URLSearchParams({org: org.id})}`;
    document.getElementById('intake-workspace-link').href = locationFor(org.id, view);
    root.replaceChildren(nav, el('h2', title), message, target);

    async function load(success) {
      const loadVersion = ++revision;
      target.replaceChildren();
      message.textContent = success || 'Loading…';
      refresh.disabled = true;
      try {
        const [operation, resultKey] = view === 'not-renewed' ? ['report', 'people']
          : view === 'form-tags' ? ['tag_options', 'tags'] : ['queue', 'submissions'];
        const rows = await readRows(operation, org.id, resultKey, loadVersion);
        if (!rows || !target.isConnected) return;
        if (view === 'not-renewed') reportViewFor(target, rows, org, loadVersion);
        else if (view === 'form-tags') tagOptions(target, rows, org, loadVersion);
        else queueView(target, rows, org, loadVersion, load);
        message.textContent = success || '';
      } catch (error) {
        if (loadVersion !== revision || !target.isConnected) return;
        if (isAccessError(error)) fail(error);
        else message.textContent = success ? `${success} Refresh to reload the queue.` : friendlyError(error);
      } finally {
        if (loadVersion === revision) refresh.disabled = false;
      }
    }

    load();
  }

  async function boot() {
    const version = ++revision;
    root.replaceChildren(status('Loading member renewals…'));
    try {
      const session = await auth.getSession();
      if (version !== revision || !root.isConnected) return;
      accountId = session?.user?.id || null;
      if (!accountId) return fail({status: 401});
      const {organizations} = await rpc('organizations', null);
      if (version !== revision || !root.isConnected) return;
      const org = requestedOrg ? organizations.find(item => item.id === requestedOrg) : organizations[0];
      if (!org) return fail({status: 403});
      workspace(org);
    } catch (error) {
      if (version === revision && root.isConnected) fail(error);
    }
  }

  function clear() {
    revision++;
    invitations.clear();
    root.replaceChildren();
  }

  if (!auth?.client?.auth) return fail();
  auth.client.auth.onAuthStateChange((_event, session) => {
    if ((session?.user?.id || null) === accountId || !root.isConnected) return;
    accountId = session?.user?.id || null;
    clear();
    setTimeout(boot, 0);
  });
  window.addEventListener('pagehide', clear);
  boot();
})();
