(() => {
  'use strict';

  const app = document.getElementById('staff-guests');
  const currentLink = document.getElementById('guest-workspace-current');
  const { el } = window.OutreachUI;
  const auth = window.ChampionLifeAuth;
  const groups = {
    'first-time': 'First-Time Guests',
    'second-time': 'Second-Time Guests',
    'decision-cards': 'Decision Cards',
    'prayer-requests': 'Prayer Requests'
  };
  const visitLabels = { first: 'First visit', second: 'Second visit', third: 'Third visit' };
  const calendar = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeZone: 'UTC' });
  let userId;
  let organizationId;
  let revision = 0;
  let dashboardRevision = 0;
  let board;
  let notice;
  const accessRoute = '#guest-team-access';

  function signIn() {
    currentLink.hidden = true;
    const next = location.pathname + location.search + location.hash;
    const link = el('a', 'Sign in to your workspace', { href: 'discipleship-login.html?' + new URLSearchParams({ next }) });
    app.replaceChildren(link);
  }

  function unavailable(text = 'Your account does not have guest-team access.') {
    currentLink.hidden = true;
    dashboardRevision++;
    board = notice = null;
    app.replaceChildren(el('p', text, { role: 'alert' }));
  }

  // A tag administrator need not have permission to read the guest dashboard.
  // Only the authenticated, read-only roster RPC chooses the people and access tag.
  async function showAccess(current) {
    const requestedOrg = new URLSearchParams(location.search).get('org');
    const activePage = () => current === revision && app.isConnected && location.hash === accessRoute;
    const denied = () => unavailable('Guest Team Access management is unavailable for this account.');
    async function roster() {
      const { data, error } = await auth.client.rpc('guest_team_access_roster');
      if (error || !Array.isArray(data) || !data.length) return [];
      if (requestedOrg !== null && !data.every(row => row.organization_id === requestedOrg)) return [];
      return data;
    }
    const rows = await roster();
    if (!activePage()) return;
    if (!rows.length) return denied();
    const panel = el('section', null, { class: 'guest-workspace-section staff-content' });
    const status = el('p', '', { role: 'status' });
    panel.append(el('h2', 'Guest Team Access'),
      el('p', 'Champion Life · Assigning this tag grants access to guest details and prayer requests and enables team notifications.'),
      status);
    for (const row of rows) {
      const { organization_id, person_id, tag_id, assignment_id, display_name } = row;
      const card = el('article', null, { class: 'guest-workspace-card' });
      card.append(el('h3', display_name));
      panel.append(card);
      if (row.active) {
        card.append(el('p', 'Guest Team Access assigned'));
        continue;
      }
      card.append(el('p', 'Not assigned'));
      const button = el('button', 'Assign Guest Team Access to ' + display_name, { type: 'button' });
      card.append(button);
      button.onclick = async () => {
        if (!activePage() || !button.isConnected || button.disabled) return;
        button.disabled = true;
        status.textContent = 'Checking access…';
        try {
          const latest = await roster();
          const actor = await auth.getUser();
          if (!activePage() || !button.isConnected) return;
          if (!latest.length || actor?.id !== userId) return denied();
          const same = latest.find(item => item.organization_id === organization_id &&
            item.person_id === person_id && item.tag_id === tag_id && item.display_name === display_name);
          if (!same || same.active !== false || same.assignment_id !== assignment_id) {
            status.textContent = 'The roster changed. Refresh this page to review the current assignments.';
            return;
          }
          const tags = auth.client.from('organization_person_tags');
          const write = assignment_id
            ? tags.update({ active: true }).eq('id', assignment_id).eq('organization_id', organization_id)
              .eq('person_id', person_id).eq('tag_id', tag_id).eq('active', false)
            : tags.insert({ organization_id, person_id, tag_id });
          const result = await write.select('active').single();
          if (!activePage() || !button.isConnected) return;
          if (result.status === 401 || result.status === 403 || result.error?.code === '42501') return denied();
          if (result.error || result.data?.active !== true) throw Error('Assignment not confirmed');
          card.replaceChildren(el('h3', display_name), el('p', 'Guest Team Access assigned'));
          status.textContent = 'Guest Team Access assigned to ' + display_name + '.';
        } catch {
          if (activePage()) status.textContent = 'Could not confirm the assignment. Refresh this page before trying again.';
        }
      };
    }
    app.replaceChildren(panel);
  }

  function displayDate(value) {
    const date = new Date(value);
    return value && Number.isFinite(date.getTime()) ? calendar.format(date) : '';
  }

  function rowText(card, text, className = '') {
    if (text) card.append(el('p', text, { class: className }));
  }

  function renderGroup(id, rows, renderRow, empty) {
    const section = el('section', null, { id, class: 'guest-workspace-section', 'aria-labelledby': `${id}-title` });
    section.append(el('h2', groups[id], { id: `${id}-title` }));
    if (rows.length) section.append(...rows.map(renderRow));
    else section.append(el('p', empty));
    return section;
  }

  function notifications(rows, org) {
    const panel = el('section', null, { class: 'guest-workspace-notifications', 'aria-labelledby': 'guest-notifications-title' });
    panel.append(el('h2', 'Notifications', { id: 'guest-notifications-title' }));
    if (!rows.length) {
      panel.append(el('p', 'You have no guest-team notifications.'));
      return panel;
    }
    const list = el('ul');
    for (const row of rows) {
      const item = el('li');
      const target = /^\/staff-guests\.html#([a-z-]+)$/.exec(row.href || '')?.[1];
      if (target && Object.hasOwn(groups, target)) {
        item.append(el('a', row.title, { href: `?${new URLSearchParams({ org })}#${target}` }));
      } else {
        item.textContent = row.title;
      }
      const date = displayDate(row.created_at);
      if (date) item.append(' · ', el('time', date, { datetime: row.created_at }));
      list.append(item);
    }
    panel.append(list);
    return panel;
  }

  function cardActions(card, name, personId, focusId) {
    const controls = el('fieldset', null, { 'aria-label': `Actions for ${name}` });
    const message = el('p', '', { role: 'status' });
    card.append(controls, message);
    const context = { org: organizationId, revision, dashboardRevision };
    let followupRequest;

    function action(label, kind, payload, success) {
      const button = el('button', label, { type: 'button' });
      button.onclick = async () => {
        const values = payload();
        if (!values) return;
        controls.disabled = true;
        message.textContent = 'Saving…';
        try {
          const result = await auth.client.rpc('guest_flow_action', {
            p_org: context.org, p_person: personId, p_action: kind, p_payload: values
          });
          if (!card.isConnected || context.revision !== revision || context.dashboardRevision !== dashboardRevision) return;
          if (checkDenial(result)) return;
          if (result.error || result.data?.saved !== true) throw Error('Guest action unavailable');
          if (kind === 'followup') followupRequest = undefined;
          await loadBoard(success, focusId);
        } catch {
          if (card.isConnected) message.textContent = 'Could not save this change. Check the details and try again.';
        } finally {
          controls.disabled = false;
        }
      };
      return button;
    }

    function followUp() {
      return action('Send follow-up and Dream Track invite', 'followup', () => {
        followupRequest ||= crypto.randomUUID();
        return { request_id: followupRequest };
      }, 'Follow-up and Dream Track invite queued.');
    }

    return { controls, message, action, followUp };
  }

  function guestCard(guest) {
    const card = el('article', null, { class: 'guest-workspace-card' });
    const name = `${guest.first_name} ${guest.last_name}`;
    const focusId = `guest-${guest.person_id}`;
    card.append(el('h3', name, { id: focusId, tabindex: '-1' }));
    rowText(card, [guest.email, guest.phone].filter(Boolean).join(' · '));
    rowText(card, [visitLabels[guest.visit_classification], displayDate(guest.last_visit_on)].filter(Boolean).join(' · '));
    const { controls, message, action, followUp } = cardActions(card, name, guest.person_id, focusId);
    const checkbox = el('input', null, { type: 'checkbox' });
    checkbox.checked = Boolean(guest.gift_received);
    const giftLabel = el('label', null, { class: 'guest-gift-field' });
    giftLabel.append(checkbox, 'Gift received');
    const serviceDate = el('input', null, { type: 'date' });
    const dateLabel = el('label', 'Service date');
    dateLabel.append(serviceDate);

    function recordedDate() {
      if (serviceDate.value) return serviceDate.value;
      message.textContent = 'Choose the date of the service.';
      serviceDate.focus();
      return null;
    }

    controls.append(
      giftLabel,
      action('Save gift status', 'gift', () => ({ received: checkbox.checked }), 'Gift status saved.'),
      dateLabel,
      action('Record return visit', 'visit', () => {
        const date = recordedDate();
        return date && { service_date: date };
      }, 'Return visit recorded.'),
      action('Record visit and gift pickup', 'gift', () => {
        const date = recordedDate();
        return date && { received: true, service_date: date };
      }, 'Return visit and gift pickup recorded.'),
      followUp()
    );
    return card;
  }

  function decisionCard(row) {
    const card = el('article', null, { class: 'guest-workspace-card' });
    const focusId = `decision-${row.id}`;
    card.append(el('h3', row.name, { id: focusId, tabindex: '-1' }));
    rowText(card, [row.decision, displayDate(row.created_at)].filter(Boolean).join(' · '));
    rowText(card, [row.email, row.phone].filter(Boolean).join(' · '));
    rowText(card, row.water_baptism_interest && `Water baptism interest: ${row.water_baptism_interest}`);
    rowText(card, row.message, 'guest-workspace-message');
    rowText(card, row.task_status && `Follow-up status: ${row.task_status.replaceAll('_', ' ')}`);
    rowText(card, row.assigned_to && `Assigned to ${row.assigned_to}`);
    if (row.person_id) {
      const params = new URLSearchParams({ org: organizationId, person: row.person_id });
      card.append(el('a', 'Open person and follow-up', { href: `staff-people.html?${params}` }));
      const { controls, followUp } = cardActions(card, row.name, row.person_id, focusId);
      controls.append(followUp());
    }
    return card;
  }

  function prayerCard(row) {
    const card = el('article', null, { class: 'guest-workspace-card' });
    card.append(el('h3', row.name));
    rowText(card, [displayDate(row.created_at), row.email, row.phone].filter(Boolean).join(' · '));
    rowText(card, row.message, 'guest-workspace-message');
    return card;
  }

  function checkDenial({ error, status }) {
    if (status === 401) {
      dashboardRevision++;
      signIn();
      return true;
    }
    if (status === 403 || error?.code === '42501') {
      unavailable();
      return true;
    }
    return false;
  }

  async function loadBoard(completion = '', focusId = '') {
    const current = ++dashboardRevision;
    const org = organizationId;
    const target = board;
    notice.textContent = 'Loading guest work…';
    target.replaceChildren();
    try {
      const result = await auth.client.rpc('guest_flow_dashboard', { p_org: org });
      if (current !== dashboardRevision || !target.isConnected) return;
      if (checkDenial(result)) return;
      if (result.error) throw result.error;
      const { guests, decisions, prayers, notifications: alerts } = result.data;
      const grid = el('div', null, { class: 'guest-workspace-groups' });
      grid.append(
        renderGroup('first-time', guests.filter(row => row.visit_classification === 'first'), guestCard, 'No first-time guests.'),
        renderGroup('second-time', guests.filter(row => ['second', 'third'].includes(row.visit_classification)), guestCard, 'No return visits.'),
        renderGroup('decision-cards', decisions, decisionCard, 'No Decision Cards.'),
        renderGroup('prayer-requests', prayers, prayerCard, 'No prayer requests.')
      );
      target.append(grid, notifications(alerts || [], org));
      notice.textContent = completion;
      if (focusId) document.getElementById(focusId)?.focus();
      const section = location.hash.slice(1);
      if (!focusId && Object.hasOwn(groups, section)) document.getElementById(section)?.scrollIntoView();
    } catch {
      if (current === dashboardRevision && target.isConnected) {
        notice.textContent = `${completion ? completion + ' ' : ''}Could not load guest work. Select Refresh to try again.`;
      }
    }
  }

  async function start() {
    const current = ++revision;
    dashboardRevision++;
    if (!auth?.client) {
      unavailable('The workspace is temporarily unavailable.');
      return;
    }
    try {
      const user = await auth.getUser();
      if (current !== revision || !app.isConnected) return;
      userId = user?.id;
      if (!userId) return signIn();
      if (location.hash === accessRoute) return await showAccess(current);
      const result = await auth.client.rpc('guest_team_context');
      if (current !== revision || !app.isConnected) return;
      if (checkDenial(result)) return;
      if (result.error) throw result.error;
      const organizations = result.data;
      if (!organizations?.length) return unavailable();
      currentLink.hidden = false;

      const url = new URL(location.href);
      const visitedOrg = url.searchParams.get('org');
      const initialOrg = organizations.find(org => org.id === visitedOrg) || organizations.find(org => org.slug === 'champion-life') || organizations[0];
      organizationId = initialOrg.id;
      const toolbar = el('div', null, { class: 'guest-workspace-toolbar' });
      const orgLabel = el('label', 'Organization');
      const selection = el('select');
      organizations.forEach(org => selection.append(el('option', org.name, { value: org.id })));
      selection.value = organizationId;
      selection.onchange = () => {
        organizationId = selection.value;
        const currentURL = new URL(location.href);
        currentURL.searchParams.set('org', organizationId);
        history.replaceState(history.state, '', currentURL);
        void loadBoard();
      };
      orgLabel.append(selection);
      const refresh = el('button', 'Refresh', { type: 'button' });
      refresh.onclick = () => void loadBoard();
      toolbar.append(orgLabel, refresh);
      notice = el('p', '', { class: 'staff-status', role: 'status' });
      board = el('div', null, { class: 'staff-content' });
      app.replaceChildren(toolbar, notice, board);
      if (visitedOrg && visitedOrg !== initialOrg.id) {
        url.searchParams.set('org', initialOrg.id);
        history.replaceState(history.state, '', url);
      }
      await loadBoard();
    } catch {
      if (current === revision && app.isConnected) unavailable('Could not open the workspace. Refresh the page to try again.');
    }
  }

  function clear() {
    currentLink.hidden = true;
    revision++;
    dashboardRevision++;
    app.replaceChildren();
    board = notice = null;
  }

  auth?.client.auth.onAuthStateChange((event, session) => {
    if (event === 'SIGNED_OUT' || (userId && session?.user?.id !== userId)) {
      clear();
      // The shared staff session handles redirect after an account switch or sign-out.
    } else if (event === 'SIGNED_IN' && !userId) {
      setTimeout(start, 0);
    }
  });
  document.getElementById('staff-logout').addEventListener('click', clear);
  window.addEventListener('hashchange', event => {
    if (location.hash === accessRoute || new URL(event.oldURL).hash === accessRoute) {
      clear();
      void start();
    }
  });
  window.addEventListener('pagehide', clear);
  void start();
})();
