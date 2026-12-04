(() => {
  'use strict';

  const root = document.getElementById('youth-giving');
  const auth = window.ChampionLifeAuth;
  const { el } = window.OutreachUI;
  const { money } = window.GivingUtils;
  const org = new URLSearchParams(location.search).get('org');
  const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
  const signInPath = 'discipleship-login.html?next=' + encodeURIComponent(location.pathname + location.search);
  const date = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });
  const labels = { gift: 'Gift', reversal: 'Reversal', reclassification: 'Reclassification',
    correction: 'Correction', refund: 'Refund' };
  let actorId = null;
  let generation = 0;
  let transactions = [];

  function showState(message, signIn = false) {
    transactions = [];
    root.replaceChildren(el('p', message, { role: 'status' }));
    if (signIn) root.append(el('a', 'Sign in', { href: signInPath, class: 'campaign-button' }));
  }

  function render(page) {
    const refresh = el('button', 'Refresh', { type: 'button', class: 'campaign-button' });
    refresh.addEventListener('click', () => loadPage(null));
    if (!transactions.length) {
      root.replaceChildren(el('p', 'No transactions have been posted to Youth.', { role: 'status' }), refresh);
      return;
    }

    const table = el('table');
    table.append(el('caption', 'Posted Youth fund transactions'));
    const header = el('tr');
    for (const title of ['Date', 'Type', 'Donor', 'Amount']) header.append(el('th', title, { scope: 'col' }));
    const head = el('thead');
    const body = el('tbody');
    head.append(header);
    for (const row of transactions) {
      const line = el('tr');
      const posted = el('time', date.format(new Date(row.gift_at)), { datetime: row.gift_at });
      const when = el('td');
      when.append(posted);
      line.append(when, el('td', labels[row.kind]), el('td', row.donor_name || 'Anonymous'),
        el('td', money(row.amount_minor, row.currency, page.minor_unit_scale)));
      body.append(line);
    }
    table.append(head, body);
    const tableRegion = el('div', null, { class: 'giving-table-wrap', tabindex: '0',
      role: 'region', 'aria-label': 'Youth fund transactions' });
    tableRegion.append(table);
    const actions = el('div', null, { class: 'campaign-actions' });
    actions.append(refresh);
    if (page.has_more) {
      const older = el('button', 'Show older transactions', { type: 'button', class: 'campaign-button' });
      older.addEventListener('click', () => loadPage(transactions.at(-1)));
      actions.append(older);
    }
    root.replaceChildren(tableRegion, actions);
  }

  async function loadPage(cursor) {
    const version = ++generation;
    const buttons = [...root.querySelectorAll('button')];
    for (const button of buttons) button.disabled = true;
    const loading = el('p', 'Loading Youth transactions…', { role: 'status' });
    root.prepend(loading);
    try {
      const { data, error } = await auth.client.rpc('staff_youth_giving', {
        p_org: org, p_before_at: cursor?.gift_at ?? null, p_before_id: cursor?.id ?? null
      });
      if (version !== generation) return;
      if (error) throw error;
      transactions = cursor ? [...transactions, ...data.transactions] : data.transactions;
      render(data);
    } catch (error) {
      if (version !== generation) return;
      if (error.code === '42501') {
        showState('Youth giving access is unavailable.');
      } else {
        const retry = el('button', 'Try again', { type: 'button', class: 'campaign-button' });
        retry.addEventListener('click', () => loadPage(null));
        showState('Youth transactions could not be loaded.');
        root.append(retry);
      }
    }
  }

  if (!auth?.client || !uuid.test(org ?? '')) {
    showState('Youth giving is unavailable for this organization.');
    return;
  }

  auth.client.auth.onAuthStateChange((_event, session) => {
    const nextActor = session?.user?.id;
    if (nextActor === actorId) return;
    actorId = nextActor;
    generation++;
    if (!actorId) {
      showState('Sign in to view Youth giving.', true);
      return;
    }
    showState('Checking Youth giving access…');
    setTimeout(() => {
      if (actorId === nextActor) loadPage(null);
    }, 0);
  });

  window.addEventListener('pagehide', () => {
    generation++;
    showState('Checking Youth giving access…');
  });
  window.addEventListener('pageshow', event => {
    if (event.persisted && actorId) loadPage(null);
  });
})();
