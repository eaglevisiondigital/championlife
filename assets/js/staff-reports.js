(() => {
  'use strict';

  const auth = window.ChampionLifeAuth;
  const app = document.getElementById('staff-reports');
  const { el } = window.OutreachUI;
  const route = 'staff-reports.html';

  function path(values = {}) {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(values)) {
      if (value) params.set(key, value);
    }
    return params.size ? `${route}?${params}` : route;
  }

  async function request(report, org = null, range = {}, campaign = null) {
    const { data, error, status } = await auth.client.rpc('staff_reports', {
      p_org: org,
      p_report: report,
      p_start: range.start || null,
      p_end: range.end || null,
      p_campaign: campaign
    });
    if (error || !data) {
      const failure = new Error('Reports unavailable');
      failure.status = error?.code === '42501' ? 403 : status;
      throw failure;
    }
    return data;
  }

  function navigation(people) {
    if (!auth?.client) return;
    let link;
    let revision = 0;
    let scopes = [];
    function update() {
      const active = new URL(people.href).searchParams.get('org');
      const organization = scopes.find(({ id }) => id === active) || scopes[0];
      if (!organization) return;
      link ||= el('a', 'Reports Dashboard');
      link.href = path({ org: organization.id });
      if (!link.isConnected) people.after(link);
    }
    function clear() {
      revision++;
      scopes = [];
      link?.remove();
    }
    async function refresh() {
      const current = ++revision;
      try {
        const user = await auth.getUser();
        if (!user || user.is_anonymous || current !== revision) return;
        const data = await request('context');
        if (current !== revision || !Array.isArray(data.organizations)) return;
        scopes = data.organizations;
        if (scopes.length) update();
        else link?.remove();
      } catch {
        if (current === revision) clear();
      }
    }
    new MutationObserver(update).observe(people, { attributes: true, attributeFilter: ['href'] });
    auth.client.auth.onAuthStateChange((_event, session) => {
      clear();
      if (session?.user) setTimeout(refresh, 0);
    });
    document.getElementById('staff-logout')?.addEventListener('click', clear);
    window.addEventListener('pagehide', clear);
    window.addEventListener('pageshow', event => { if (event.persisted) void refresh(); });
    window.addEventListener('focus', refresh);
    void refresh();
  }

  if (!app) {
    const people = document.getElementById('people-workspace-link');
    if (people) navigation(people);
    return;
  }

  const signOut = document.getElementById('reports-sign-out');
  const staffHome = document.getElementById('reports-staff-home');
  const params = new URLSearchParams(location.search);
  const reportId = params.get('report') || 'home';
  const campaign = params.get('campaign') || null;
  const requestedOrg = params.get('org');
  const periodNames = { week: 'This week', month: 'This month', custom: 'Custom range' };
  const requestedPeriod = params.get('period') || 'week';
  const period = Object.hasOwn(periodNames, requestedPeriod) ? requestedPeriod : 'week';
  const families = [
    { name: 'Giving', primary: 'giving-fund', label: 'Total giving', reports: ['giving-mid', 'giving-donor', 'giving-recurring'] },
    { name: 'People', primary: 'guests', label: 'New guests', reports: ['followup'] },
    { name: 'Partners', primary: 'partners', label: 'New partners', reports: [] },
    { name: 'Outreach', primary: 'outreach', label: 'Outreach registrations', reports: [] },
    { name: 'Church', primary: 'kids', label: 'Kids check-ins', reports: ['attendance', 'sermon-notes', 'courses'] },
    { name: 'Dream Team', primary: 'serving', label: 'Dream Team serving', reports: [] }
  ];
  const reportIds = new Set(families.flatMap(({ primary, reports }) => [primary, ...reports]));
  const dateLabel = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeZone: 'UTC' });
  const numberLabel = new Intl.NumberFormat('en-US');
  const { money, csvCell } = window.GivingUtils;
  let revision = 0;
  let activeUser;
  let published;
  let signingOut = false;

  function date(value) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value || '')) return null;
    const parsed = new Date(`${value}T00:00:00Z`);
    return Number.isFinite(parsed.getTime()) && iso(parsed) === value ? parsed : null;
  }

  function iso(value) {
    return value.toISOString().slice(0, 10);
  }

  function today(timeZone = 'UTC') {
    try {
      const parts = new Intl.DateTimeFormat('en-US', {
        timeZone, year: 'numeric', month: '2-digit', day: '2-digit'
      }).formatToParts();
      const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
      return date(`${values.year}-${values.month}-${values.day}`);
    } catch {
      return date(iso(new Date()));
    }
  }

  function rangeFor(organization) {
    if (period === 'custom') {
      const start = params.get('start');
      const end = params.get('end');
      return date(start) && date(end) && start <= end ? { start, end } : null;
    }
    const start = today(organization.timezone);
    const end = new Date(start);
    if (period === 'month') {
      start.setUTCDate(1);
      end.setUTCMonth(end.getUTCMonth() + 1, 0);
    } else {
      start.setUTCDate(start.getUTCDate() - (start.getUTCDay() + 6) % 7);
      end.setTime(start.getTime());
      end.setUTCDate(end.getUTCDate() + 6);
    }
    return { start: iso(start), end: iso(end) };
  }

  function href(organization, range, report, campaignId) {
    return path({ org: organization.id, period, ...range, report: report === 'home' ? null : report, campaign: campaignId });
  }

  function panelMessage(title, text, action) {
    const panel = el('section', null, { class: 'reports-panel' });
    panel.append(el('h1', title), el('p', text, { class: 'reports-status', role: 'status' }));
    if (action) panel.append(action);
    app.replaceChildren(panel);
    document.title = 'Reports Dashboard · Staff Workspace';
  }

  function clear() {
    revision++;
    published = null;
    staffHome.href = 'staff-people.html';
    app.replaceChildren();
    document.title = 'Reports Dashboard · Staff Workspace';
  }

  function signIn() {
    const next = location.pathname + location.search;
    panelMessage('Sign in to Reports', 'Use your authorized staff account.', el('a', 'Sign in', {
      href: `discipleship-login.html?${new URLSearchParams({ next })}`,
      class: 'reports-link'
    }));
  }

  function denied() {
    panelMessage('Reports access unavailable', 'Your account does not have access to this report or organization.');
  }

  function filter(organization, organizations, range) {
    const controls = el('div', null, { class: 'reports-controls' });
    if (organizations.length > 1) {
      const select = el('select', null, { name: 'org' });
      for (const scope of organizations) select.append(el('option', scope.name, { value: scope.id }));
      select.value = organization.id;
      select.addEventListener('change', () => location.assign(path({ org: select.value, period, ...range })));
      const label = el('label', 'Organization');
      label.append(select);
      controls.append(label);
    }
    const form = el('form', null, { class: 'reports-filter' });
    const select = el('select', null, { name: 'period' });
    for (const [value, label] of Object.entries(periodNames)) select.append(el('option', label, { value }));
    select.value = period;
    const periodLabel = el('label', 'Report period');
    periodLabel.append(select);
    const custom = el('div', null, { class: 'reports-custom' });
    const start = el('input', null, { type: 'date', name: 'start' });
    const end = el('input', null, { type: 'date', name: 'end' });
    start.value = range?.start || params.get('start') || '';
    end.value = range?.end || params.get('end') || '';
    const startLabel = el('label', 'Start date');
    const endLabel = el('label', 'End date');
    startLabel.append(start);
    endLabel.append(end);
    custom.append(startLabel, endLabel);
    function configureDates() {
      const useCustom = select.value === 'custom';
      custom.hidden = start.disabled = end.disabled = !useCustom;
      start.required = end.required = useCustom;
    }
    select.addEventListener('change', configureDates);
    start.addEventListener('input', () => end.setCustomValidity(''));
    end.addEventListener('input', () => end.setCustomValidity(''));
    configureDates();
    const apply = el('button', 'Apply dates', { type: 'submit', class: 'campaign-gold' });
    form.append(periodLabel, custom, apply);
    form.addEventListener('submit', event => {
      event.preventDefault();
      if (select.value === 'custom' && start.value > end.value) {
        end.setCustomValidity('End date must be on or after the start date.');
        end.reportValidity();
        return;
      }
      const customRange = select.value === 'custom' ? { start: start.value, end: end.value } : {};
      location.assign(path({ org: organization.id, period: select.value, ...customRange,
        report: reportId === 'home' ? null : reportId, campaign }));
    });
    controls.append(form);
    return controls;
  }

  function stateText(report) {
    if (report.state === 'not-tracked') return 'Not tracked yet';
    if (report.state === 'unavailable') return 'Data unavailable';
    return '';
  }

  function headline(report) {
    if (stateText(report)) return stateText(report);
    if (report.count == null) return 'Open report';
    if (report.currency) return money(report.count, report.currency, report.minor_unit_scale);
    return numberLabel.format(BigInt(report.count));
  }

  function dashboard(data, organization, range) {
    const reports = new Map(data.reports.map(report => [report.id, report]));
    const grid = el('div', null, { class: 'reports-grid' });
    for (const family of families) {
      const primary = reports.get(family.primary);
      const secondary = family.reports.map(id => reports.get(id)).filter(Boolean);
      if (!primary && !secondary.length) continue;
      const section = el('section', null, { class: 'reports-card', 'aria-label': family.name });
      section.append(el('h2', primary ? family.label : family.name));
      if (primary) {
        section.dataset.reportId = primary.id;
        const value = headline(primary);
        const figure = el('a', value, {
          class: `reports-figure${stateText(primary) ? ' reports-gap' : ''}`,
          href: href(organization, range, primary.id),
          'aria-label': `${family.label}, ${value}`
        });
        if (primary.count != null && !stateText(primary)) figure.dataset.reportCount = primary.count;
        section.append(figure);
        if (primary.detail) section.append(el('p', primary.detail, { class: 'reports-detail' }));
      }
      if (secondary.length) {
        const list = el('ul');
        for (const report of secondary) {
          const row = el('li', null, { 'data-report-id': report.id });
          row.append(el('a', report.title, { href: href(organization, range, report.id), class: 'reports-link' }));
          if (stateText(report)) row.append(el('span', stateText(report), { class: 'reports-gap' }));
          list.append(row);
        }
        section.append(list);
      }
      grid.append(section);
    }
    return grid;
  }

  function display(value, column, row, report) {
    if (value == null) return 'Not available';
    const currency = row.currency || report.currency;
    if (currency && column.key.endsWith('_minor')) {
      return money(value, currency, row.minor_unit_scale ?? report.minor_unit_scale);
    }
    if (Array.isArray(value)) return value.join(', ');
    return String(value);
  }

  function reportTable(report, title, columns, rows, organization, range) {
    const region = el('div', null, { class: 'reports-table-wrap', tabindex: '0', role: 'region', 'aria-label': title });
    const table = el('table', null, { class: 'reports-table' });
    const head = el('thead');
    const headings = el('tr');
    for (const column of columns) headings.append(el('th', column.label, { scope: 'col' }));
    head.append(headings);
    const body = el('tbody');
    for (const row of rows) {
      const tr = el('tr');
      for (const column of columns) {
        const value = display(row[column.key], column, row, report);
        const warning = column.key === 'reconciliation' && /^mismatch/i.test(value);
        const cell = el('td', value, warning ? { class: 'reports-warning' } : {});
        const campaignId = row.campaignId || row.campaign_id;
        if (campaignId && report.id === 'outreach' && !campaign && ['campaign', 'campaign_name'].includes(column.key)) {
          cell.replaceChildren(el('a', value, { href: href(organization, range, 'outreach', campaignId), class: 'reports-link' }));
        }
        tr.append(cell);
      }
      body.append(tr);
    }
    table.append(head, body);
    region.append(table);
    return region;
  }

  function detail(report, organization, range) {
    const panel = el('section', null, { class: 'reports-panel', 'data-report-id': report.id });
    if (report.detail) panel.append(el('p', report.detail, { class: 'reports-detail' }));
    if (stateText(report)) {
      panel.prepend(el('h2', stateText(report)));
      return panel;
    }
    if (!report.rows?.length) {
      panel.append(el('p', 'No records in the selected period.', { class: 'reports-empty' }));
      return panel;
    }
    if (!campaign && report.cityRows?.length) {
      const cityColumns = report.columns.filter(({ key }) => key !== 'campaign');
      panel.append(el('h2', 'City totals'), reportTable(report, 'City totals', cityColumns, report.cityRows, organization, range));
      panel.append(el('h2', 'Campaigns'));
    }
    panel.append(reportTable(report, report.title, report.columns, report.rows, organization, range));
    return panel;
  }

  function exportAllowed(data) {
    if (reportId === 'outreach') return !campaign || data.canExport === true;
    if (data.id?.startsWith('giving-')) return data.canExport === true;
    return data.canExport !== false;
  }

  function csv(data) {
    let rows;
    if (reportId === 'home') {
      rows = [['Report', 'Value', 'Unit', 'State', 'Detail'], ...data.reports.map(report => [
        report.title, stateText(report) ? '' : report.count,
        report.currency ? `${report.currency} (minor units)` : '', stateText(report), report.detail
      ])];
    } else if (stateText(data)) {
      rows = [['Report', 'State', 'Detail'], [data.title, stateText(data), data.detail]];
    } else {
      const columns = data.columns || [];
      const unit = data.currency ? `${data.currency} minor units` : 'minor units';
      rows = [columns.map(({ key, label }) => key.endsWith('_minor') ? `${label} (${unit})` : label),
        ...(data.rows || []).map(row => columns.map(({ key }) => Array.isArray(row[key]) ? row[key].join(', ') : row[key]))];
      if (data.cityRows?.length && !campaign) {
        const [headers, ...campaignRows] = rows;
        rows = [['Level', ...headers], ...data.cityRows.map(row => ['City', ...columns.map(({ key }) => row[key])]),
          ...campaignRows.map(row => ['Campaign', ...row])];
      }
    }
    return rows.map(row => row.map(csvCell).join(',')).join('\r\n');
  }

  function download(content, filename) {
    const url = URL.createObjectURL(new Blob([content], { type: 'text/csv;charset=utf-8' }));
    const link = el('a', null, { href: url, download: filename });
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  }

  async function exportReport(button, notice) {
    const selection = published;
    if (!selection || button.disabled) return;
    const { organization, range } = selection;
    const campaignExport = reportId === 'outreach' && campaign;
    button.disabled = true;
    notice.textContent = '';
    try {
      const data = await request(campaignExport ? 'outreach-export' : reportId, organization.id, range, campaign);
      if (published !== selection) return;
      if (!campaignExport && !exportAllowed(data)) {
        notice.textContent = 'CSV export access is unavailable.';
        return;
      }
      download(campaignExport ? data.csv : csv(data), campaignExport ? data.filename : `report-${reportId}-${range.start}-${range.end}.csv`);
    } catch (error) {
      if (published !== selection) return;
      if ([401, 403].includes(error.status)) void refresh(true);
      else notice.textContent = 'CSV export is unavailable. Try again.';
    } finally {
      button.disabled = false;
    }
  }

  function render(data, organization, organizations, range) {
    const home = reportId === 'home';
    const title = home || !data ? 'Reports Dashboard' : data.title;
    document.title = `${title} · ${organization.name}`;
    staffHome.href = `staff-people.html?${new URLSearchParams({ org: organization.id })}`;
    const heading = el('header', null, { class: 'reports-heading' });
    const identity = el('div');
    identity.append(el('h1', title), el('p', organization.name, { class: 'reports-tenant' }));
    if (range) identity.append(el('p', `${dateLabel.format(date(range.start))} to ${dateLabel.format(date(range.end))}`, { class: 'reports-range' }));
    heading.append(identity);
    const notice = el('p', '', { class: 'reports-status', role: 'status' });
    if (data) {
      const actions = el('div', null, { class: 'reports-actions' });
      if (exportAllowed(data)) {
        const label = reportId === 'outreach' && campaign ? 'Export campaign registrations CSV' : 'Export CSV';
        const exportButton = el('button', label, { type: 'button' });
        exportButton.addEventListener('click', () => void exportReport(exportButton, notice));
        actions.append(exportButton);
      }
      if (home || (reportId === 'outreach' && campaign)) {
        const print = el('button', home ? 'Print dashboard' : 'Print campaign report', { type: 'button' });
        print.addEventListener('click', () => window.print());
        actions.append(print);
      }
      if (actions.childElementCount) heading.append(actions);
    }
    app.replaceChildren();
    if (!home) {
      const back = campaign ? 'Outreach report' : 'Reports Dashboard';
      app.append(el('a', `← ${back}`, {
        href: href(organization, range, campaign ? 'outreach' : 'home'), class: 'reports-back'
      }));
    }
    app.append(heading, filter(organization, organizations, range));
    if (!data) notice.textContent = 'Choose a valid start and end date.';
    else app.append(home ? dashboard(data, organization, range) : detail(data, organization, range));
    app.append(notice);
  }

  async function refresh(force = false) {
    if (signingOut) return;
    const current = ++revision;
    try {
      const user = await auth.getUser();
      if (current !== revision) return;
      activeUser = user?.id;
      signOut.hidden = !user || user.is_anonymous;
      if (signOut.hidden) {
        clear();
        signIn();
        return;
      }
      if (published && published.userId !== user.id) {
        clear();
        void refresh();
        return;
      }
      const { organizations } = await request('context');
      if (current !== revision) return;
      const organization = requestedOrg ? organizations.find(({ id }) => id === requestedOrg) : organizations[0];
      if (!organization) {
        clear();
        denied();
        return;
      }
      if (reportId !== 'home' && !reportIds.has(reportId)) {
        clear();
        denied();
        return;
      }
      const range = rangeFor(organization);
      const data = range ? await request(reportId, organization.id, range, campaign) : null;
      if (current !== revision) return;
      const fingerprint = JSON.stringify({ data, organizations, range, org: organization.id });
      if (!force && published?.fingerprint === fingerprint) return;
      published = { userId: user.id, organization, range, fingerprint };
      render(data, organization, organizations, range);
    } catch (error) {
      if (current !== revision) return;
      clear();
      if (error.status === 401) signIn();
      else if (error.status === 403) denied();
      else panelMessage('Reports unavailable', 'Refresh to try again.');
    }
  }

  if (!auth?.client) {
    panelMessage('Reports unavailable', 'Sign-in and database access are unavailable.');
    return;
  }
  signOut.addEventListener('click', async () => {
    signingOut = true;
    clear();
    signOut.disabled = true;
    try {
      const { error } = await auth.client.auth.signOut({ scope: 'local' });
      if (error) throw error;
      signOut.hidden = true;
      signIn();
    } catch {
      panelMessage('Sign-out unavailable', 'Try signing out again.');
    } finally {
      signOut.disabled = false;
      signingOut = false;
    }
  });
  auth.client.auth.onAuthStateChange((event, session) => {
    if (signingOut) return;
    if (event === 'SIGNED_OUT' || session?.user?.id !== activeUser) clear();
    setTimeout(refresh, 0);
  });
  window.addEventListener('focus', () => void refresh());
  window.addEventListener('pagehide', clear);
  window.addEventListener('pageshow', event => { if (event.persisted) void refresh(); });
  setInterval(() => { if (document.visibilityState === 'visible' && published) void refresh(); }, 45_000);
  void refresh();
})();
