const dateTime = new Intl.DateTimeFormat(undefined, {
  weekday: 'long', month: 'long', day: 'numeric', year: 'numeric',
  hour: 'numeric', minute: '2-digit', timeZoneName: 'short'
});
const reportMonth = new Intl.DateTimeFormat(undefined, { month: 'long', year: 'numeric', timeZone: 'UTC' });

function element(tag, text = '', attributes = {}) {
  const node = document.createElement(tag);
  node.textContent = text;
  for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
  return node;
}

function actionButton(label, key, onAction) {
  const button = element('button', label, { type: 'button', 'data-value-add-action': key });
  button.className = 'partner-action';
  button.addEventListener('click', onAction);
  return button;
}

function renderMeetings(container, { meetings }, runAction) {
  if (!meetings.length) {
    container.append(element('p', 'The next meeting date is pending.', { class: 'partner-value-add-card' }));
    return;
  }

  const list = element('ul', '', { class: 'partner-value-add-list' });
  for (const meeting of meetings) {
    const item = element('li', '', { class: 'partner-value-add-card' });
    item.append(element('h3', dateTime.formatRange(new Date(meeting.beginsAt), new Date(meeting.endsAt))));
    const actions = element('div', '', { class: 'partner-value-add-actions' });
    if (meeting.registrationOpen) {
      const label = meeting.registered ? 'Cancel registration' : 'Register for this meeting';
      actions.append(actionButton(label, meeting.id, () => runAction({
        p_meeting: meeting.id, p_enabled: !meeting.registered
      }, meeting.registered ? 'Registration canceled.' : 'Registration confirmed.', meeting.id)));
    } else {
      item.append(element('p', 'Registration has closed.'));
    }
    if (meeting.registered && /^https:\/\/([a-z0-9-]+\.)?zoom\.us\/(j\/\d+|my\/[a-z0-9._-]+)(\?\S+)?$/i.test(meeting.joinUrl || '')) {
      actions.append(element('a', 'Join on Zoom', {
        href: meeting.joinUrl, target: '_blank', rel: 'noopener noreferrer'
      }));
    }
    if (actions.childElementCount) item.append(actions);
    list.append(item);
  }
  container.append(list);
}

function renderCovering(container, { optedIn }, runAction) {
  const card = element('div', '', { class: 'partner-value-add-card' });
  const label = optedIn ? 'Remove me from prayer covering' : 'Opt in to prayer covering';
  card.append(
    element('p', optedIn ? 'You’re included in partner prayer covering.' : 'You can change your choice here at any time.'),
    actionButton(label, 'covering', () => runAction(
      { p_enabled: !optedIn }, optedIn ? 'Prayer covering opt-in removed.' : 'Prayer covering opt-in saved.', 'covering'
    ))
  );
  container.append(card);
}

function renderReports(container, { reports }) {
  if (!reports.length) {
    container.append(element('p', 'The first monthly fruit report is pending.', { class: 'partner-value-add-card' }));
    return;
  }
  const list = element('ul', '', { class: 'partner-value-add-list' });
  for (const report of reports) {
    const item = element('li', '', { class: 'partner-value-add-card' });
    item.append(
      element('time', reportMonth.format(new Date(report.month)), { datetime: report.month.slice(0, 7) }),
      element('h3', report.title),
      element('p', report.body, { class: 'partner-value-add-report' })
    );
    list.append(item);
  }
  container.append(list);
}

const pages = {
  'prayer-zoom': {
    title: 'Monthly Partner Prayer Zoom',
    description: 'Join partners for a monthly time of prayer. Meeting times are shown in your local time.',
    render: renderMeetings
  },
  'prayer-covering': {
    title: 'Partner Prayer Covering',
    description: 'Opt in to be included in partner prayer covering.',
    render: renderCovering
  },
  'fruit-report': {
    title: 'Monthly Fruit Report',
    description: 'Read the latest ministry updates and monthly reports.',
    render: renderReports
  }
};

export async function mountPartnerValueAdd(section, { client, organization, view, signal }) {
  const page = pages[view];
  if (!page || signal?.aborted) return;
  const rpc = async (parameters = {}) => {
    const result = await client.rpc('partner_value_add', { p_org: organization.id, p_view: view, ...parameters });
    if (result.error || !result.data) throw new Error('Partner resource unavailable');
    return result.data;
  };

  section.classList.add('partner-value-add');
  const status = element('p', 'Loading…', { role: 'status' });
  const container = element('div');
  section.replaceChildren(element('h2', page.title), element('p', page.description), status, container);
  let busy = false;

  function render(data) {
    container.replaceChildren();
    page.render(container, data, runAction);
  }

  async function runAction(parameters, message, key) {
    if (busy || signal?.aborted) return;
    busy = true;
    status.textContent = 'Saving…';
    const buttons = [...container.querySelectorAll('button[data-value-add-action]')];
    buttons.forEach(button => { button.disabled = true; });
    try {
      const data = await rpc(parameters);
      if (signal?.aborted) return;
      render(data);
      status.textContent = message;
      [...container.querySelectorAll('button[data-value-add-action]')]
        .find(button => button.dataset.valueAddAction === key)?.focus();
    } catch {
      if (signal?.aborted) return;
      status.textContent = 'Your change could not be saved. Try again.';
      buttons.forEach(button => { button.disabled = false; });
      buttons.find(button => button.dataset.valueAddAction === key)?.focus();
    } finally {
      busy = false;
    }
  }

  try {
    const data = await rpc();
    if (signal?.aborted) return;
    render(data);
    status.textContent = '';
  } catch {
    if (!signal?.aborted) status.textContent = 'This partner resource is temporarily unavailable.';
  }
}
