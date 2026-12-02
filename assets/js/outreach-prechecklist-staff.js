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
    root.replaceChildren(el('p', 'Sign in to review campaign submissions.'), link('Sign In', `/outreach-login.html?next=${next}`));
  }

  function showDenied() {
    root.replaceChildren(el('p', 'This campaign or submission is unavailable to this account.', {role:'alert'}), link('Choose Campaign', route));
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
      if ((campaign !== null && !uuid.test(campaign)) || (submission !== null && (!campaign || !uuid.test(submission)))) return showDenied();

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

  window.addEventListener('focus', load);
  load();
})();
