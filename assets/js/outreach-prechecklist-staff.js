(() => {
  'use strict';

  const root = document.getElementById('outreach-prechecklist-staff');
  const auth = window.ChampionLifeAuth;
  const { el } = window.OutreachUI;
  const template = window.OutreachPrechecklist;
  const route = '/staff-outreach-prechecklist.html';
  const params = new URLSearchParams(location.search);
  const campaign = params.get('campaign');
  const submission = params.get('submission');
  const setup = params.get('setup') === '1';
  const pageSize = 50;
  const requestedOffset = Number(params.get('offset'));
  const offset = Number.isInteger(requestedOffset) && requestedOffset > 0 && requestedOffset % pageSize === 0 && requestedOffset <= 2147483547 ? requestedOffset : 0;
  const uuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
  const formatDate = new Intl.DateTimeFormat('en-US', {dateStyle:'long', timeStyle:'medium'});
  let generation = 0;

  function path(campaignId, submissionId, start = 0) {
    const query = new URLSearchParams({campaign:campaignId});
    if (submissionId) query.set('submission', submissionId);
    if (start) query.set('offset', String(start));
    return `${route}?${query}`;
  }

  function link(label, href, attrs = {}) {
    return el('a', label, {href, class:'campaign-button', ...attrs});
  }

  function panel(title) {
    const section = el('section', null, {class:'campaign-panel'});
    section.append(el('h2', title));
    root.append(section);
    return section;
  }

  function submittedTime(value) {
    return el('time', formatDate.format(new Date(value)), {datetime:value});
  }

  function showCampaigns({campaigns}) {
    const choices = panel('Choose an Outreach Campaign');
    if (!campaigns.length) {
      choices.append(el('p', 'No Pre-Checklist campaigns are available to this account.'));
      return;
    }
    const list = el('ul', null, {class:'prechecklist-campaigns'});
    for (const item of campaigns) {
      const row = el('li');
      row.append(link(item.name, path(item.id)));
      list.append(row);
    }
    choices.append(list);
  }

  function showList({campaign:item, submissions, has_more:hasMore}) {
    const heading = panel(item.name);
    heading.append(el('p', template.title(item)));
    const actions = el('div', null, {class:'prechecklist-actions'});
    if (item.enabled) actions.append(link('Open Public Form', template.publicPath(item.slug)));
    actions.append(link('Choose Campaign', route));
    heading.append(actions);

    const records = panel('Submissions');
    if (!submissions.length) records.append(el('p', offset ? 'There are no submissions on this page.' : 'No submissions yet.'));
    const list = el('ul', null, {class:'prechecklist-records'});
    for (const record of submissions) {
      const row = el('li');
      const time = submittedTime(record.submitted_at);
      row.append(time, link('View Submission', path(item.id, record.id, offset), {'aria-label':`View Submission from ${time.textContent}`}));
      list.append(row);
    }
    if (submissions.length) records.append(list);
    if (offset || hasMore) {
      const pages = el('nav', null, {class:'prechecklist-actions', 'aria-label':'Submission pages'});
      if (offset) pages.append(link('Previous Page', path(item.id, null, offset - pageSize)));
      if (hasMore) pages.append(link('Next Page', path(item.id, null, offset + pageSize)));
      records.append(pages);
    }
  }

  function showQuantities(section, answers) {
    const definition = el('dl', null, {class:'prechecklist-answers'});
    for (const field of section.fields) {
      definition.append(el('dt', field.label), el('dd', answers[field.key]));
    }
    panel(section.legend).append(definition);
  }

  function showDetail(record) {
    const { campaign:item, answers } = record;
    const copy = template.content(item);
    root.append(link('Back to Submissions', path(item.id, null, offset)));
    const overview = panel('Submission Details');
    const time = el('p', 'Submitted ');
    time.append(submittedTime(record.submitted_at));
    overview.append(el('p', template.title(item)), time);

    const responsibilities = el('ul', null, {class:'prechecklist-responsibilities'});
    for (const option of copy.responsibilities.options) {
      if (answers.responsibilities.includes(option.key)) responsibilities.append(el('li', option.label));
    }
    panel(copy.responsibilities.legend).append(responsibilities);
    showQuantities(copy.workers, answers.workers);
    const demographics = copy.demographics.options.find(option => option.key === answers.demographics);
    panel('Demographics').append(el('p', demographics?.label || answers.demographics));
    showQuantities(copy.supplies, answers.supplies);
  }

  function showSignIn() {
    const next = encodeURIComponent(location.pathname + location.search);
    root.replaceChildren(el('p', setup ? 'Sign in to configure this campaign’s Pre-Checklist.' : 'Sign in to review campaign submissions.'), link('Sign In', `/outreach-login.html?next=${next}`));
  }

  function showDenied() {
    root.replaceChildren(el('p', 'This campaign or submission is unavailable to this account.', {role:'alert'}), link('Choose Campaign', route));
  }

  function setupField(form, label, type, fieldName, value, maxLength) {
    const field = el('input', null, {name:fieldName,type,required:'',maxlength:String(maxLength),autocomplete:'off'});
    field.value = value ?? '';
    const wrapper = el('label', label);
    wrapper.append(field);
    form.append(wrapper);
    return field;
  }

  function setupRequest(action, payload = {}) {
    return auth.client.rpc('outreach_prechecklist_setup', {p_action:action,p_campaign:campaign,p_payload:payload});
  }

  function showSetup({name,slug,instance}, current, saved = false) {
    const section = panel(`Configure Pre-Checklist for ${name}`);
    const actions = el('div', null, {class:'prechecklist-actions'});
    actions.append(link('Registration & Check-In', `/staff-outreach-registration.html?${new URLSearchParams({campaign})}`));
    if (instance) actions.append(link('View Submissions', path(campaign)));
    if (instance?.enabled && slug) actions.append(link('Open Public Form', template.publicPath(slug)));
    section.append(actions);

    const form = el('form', null, {class:'campaign-form'});
    const host = setupField(form, 'Host Church Name', 'text', 'host_church_name', instance?.host_church_name, 160);
    const coordinator = setupField(form, 'Coordinator Name', 'text', 'coordinator_name', instance?.coordinator_name, 160);
    const email = setupField(form, 'Coordinator Email', 'email', 'coordinator_email', instance?.coordinator_email, 254);
    const enabled = el('input', null, {name:'enabled',type:'checkbox'});
    enabled.disabled = !slug;
    enabled.checked = Boolean(slug && instance?.enabled);
    const enableLabel = el('label', null, {class:'prechecklist-enable'});
    enableLabel.append(enabled, el('span', 'Enable Public Form'));
    if (!slug) form.append(el('p', 'Set a public campaign slug before enabling this form.'));
    const status = el('p', saved ? 'Pre-Checklist configuration saved.' : '', {role:'status',tabindex:'-1'});
    const submit = el('button', 'Save Pre-Checklist', {class:'campaign-gold',type:'submit'});
    form.append(enableLabel, submit, status);
    section.append(form);
    if (saved) status.focus();

    form.addEventListener('submit', async event => {
      event.preventDefault();
      if (submit.disabled || !form.reportValidity()) return;
      submit.disabled = true;
      status.textContent = 'Saving configuration…';
      try {
        const response = await setupRequest('save', {
          revision:instance?.revision ?? 0,
          enabled:enabled.checked,
          host_church_name:host.value.trim(),
          coordinator_name:coordinator.value.trim(),
          coordinator_email:email.value.trim()
        });
        if (!current() || !form.isConnected) return;
        if (response.status === 401) return showSignIn();
        if (response.status === 403 || response.error?.code === '42501') return showDenied();
        if (response.error?.code === '40001') {
          status.textContent = 'Configuration changed. Reload the page to review the current settings before trying again.';
          return;
        }
        if (response.error || !response.data?.instance) throw Error('Configuration unavailable');
        root.replaceChildren();
        showSetup(response.data, current, true);
      } catch {
        if (current() && form.isConnected) status.textContent = 'Unable to save configuration. Check the campaign details and try again.';
      } finally {
        if (current() && form.isConnected) submit.disabled = false;
      }
    });
  }

  async function load() {
    if (!root.isConnected) return;
    const version = ++generation;
    const current = () => root.isConnected && version === generation;
    root.replaceChildren(el('p', 'Loading submissions…', {class:'staff-status', role:'status'}));
    try {
      if (!auth?.client) throw Error('Workspace unavailable');
      const user = await auth.getUser();
      if (!current()) return;
      if (!user || user.is_anonymous) return showSignIn();
      if ((campaign !== null && !uuid.test(campaign)) || (submission !== null && (!campaign || !uuid.test(submission))) || (setup && (!campaign || submission))) return showDenied();

      if (setup) {
        const {data, error, status} = await setupRequest('get');
        if (!current()) return;
        if (status === 401) return showSignIn();
        if (status === 403 || error?.code === '42501') return showDenied();
        if (error || !data) throw Error('Configuration unavailable');
        root.replaceChildren();
        showSetup(data, current);
        return;
      }

      const args = campaign ? {p_action:'list', p_campaign:campaign, p_offset:offset} : {p_action:'campaigns'};
      if (submission) Object.assign(args, {p_action:'detail', p_submission:submission});
      const { data, error, status } = await auth.client.rpc('outreach_prechecklist_workspace', args);
      if (!current()) return;
      if (status === 401) return showSignIn();
      if (status === 403 || error?.code === '42501' || error?.code === 'P0002') return showDenied();
      if (error || !data) throw Error('Request failed');
      root.replaceChildren();
      if (submission) showDetail(data);
      else if (campaign) showList(data);
      else showCampaigns(data);
    } catch {
      if (current()) root.replaceChildren(el('p', 'Unable to load submissions. Refresh the page to try again.', {role:'alert'}));
    }
  }

  window.addEventListener('focus', () => {
    if (!setup || !root.querySelector('form')) void load();
  });
  load();
})();
