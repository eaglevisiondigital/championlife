// Available only on the isolated staff preview, after the normal campaign access check.
(() => {
  'use strict';
  const root = document.getElementById('outreach-registration-staff');
  const campaign = new URLSearchParams(location.search).get('campaign');
  const client = window.ChampionLifeAuth?.client;
  if (!root || !client || !campaign ||
      location.origin !== 'https://deploy-preview-267--championlifechurch.netlify.app' ||
      window.CHAMPION_LIFE_SUPABASE?.url !== 'https://ngmyqdxkwtakqrznzdtp.supabase.co') return;

  const decisions = {
    salvation: 'Salvation', rededication: 'Rededication',
    learn_more: 'Learn more', prayer_followup: 'Prayer follow-up'
  };
  const serviceTime = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Chicago', weekday: 'long', month: 'long', day: 'numeric',
    year: 'numeric', hour: 'numeric', minute: '2-digit', timeZoneName: 'short'
  });

  function node(tag, text, attributes = {}) {
    const item = document.createElement(tag);
    if (text != null) item.textContent = text;
    for (const [key, value] of Object.entries(attributes)) item.setAttribute(key, value);
    return item;
  }

  function field(form, label, name, type = 'text', value = '') {
    const wrap = node('label', label);
    const input = node(['textarea', 'select'].includes(type) ? type : 'input', null, { name, required: '' });
    if (input.tagName === 'INPUT') input.type = type;
    if (type === 'email') {
      input.title = 'Use an address ending in @example.test';
      input.placeholder = 'name@example.test';
      input.addEventListener('input', () => {
        input.setCustomValidity(input.value.trim().toLowerCase().endsWith('@example.test') ? '' : input.title);
      });
    }
    if (name === 'decision') {
      input.add(new Option('Choose a decision', ''));
      for (const [code, title] of Object.entries(decisions)) input.add(new Option(title, code));
    }
    if (type === 'checkbox') {
      wrap.className = 'sowgo-check';
      wrap.prepend(input);
    } else {
      input.value = value;
      wrap.append(input);
    }
    form.append(wrap);
  }

  function contact(form, person) {
    field(form, 'First name', 'first_name', 'text', person?.first_name);
    field(form, 'Last name', 'last_name', 'text', person?.last_name);
    field(form, 'Email', 'email', 'email', person?.email);
  }

  function step(panel, number, title, done) {
    const row = node('section', null, { class: 'sowgo-step' });
    const heading = node('h3', title);
    heading.prepend(node('span', number));
    const content = node('div');
    if (done) heading.append(node('small', 'Saved'));
    row.append(heading, content);
    panel.append(row);
    return content;
  }

  function form(container, action, title) {
    const item = node('form', null, { 'data-action': action, autocomplete: 'off' });
    const fields = node('div', null, { class: 'sowgo-fields' });
    item.append(fields, node('button', title, { type: 'submit' }));
    container.append(item);
    return fields;
  }

  function render(panel, state) {
    const { host, volunteer, decision, task, invitation } = state;
    const heading = node('header');
    heading.append(node('h2', 'All Things Outreach'), node('span', 'Test campaign'));
    panel.replaceChildren(heading);

    const church = step(panel, 1, 'Start a church', host);
    if (host) {
      church.append(node('strong', host.name), node('p', host.address),
        node('p', 'Next service · ' + serviceTime.format(new Date(host.service_at))));
    } else {
      const fields = form(church, 'church', 'Save church');
      field(fields, 'Host church', 'name');
      field(fields, 'Street address and city', 'address');
      field(fields, 'Next service (Central time)', 'service_at', 'datetime-local');
    }

    const signup = step(panel, 2, 'Volunteer signup', volunteer);
    if (volunteer) {
      signup.append(node('strong', volunteer.first_name + ' ' + volunteer.last_name),
        node('p', volunteer.email + ' · ' + volunteer.reference));
    } else if (host) contact(form(signup, 'volunteer', 'Sign up volunteer'));
    else signup.append(node('p', 'Save the host church first.'));

    const course = step(panel, 3, 'Discipleship steps', decision?.lessons > 0);
    if (!volunteer) course.append(node('p', 'Sign up a volunteer before recording a decision.'));
    else {
      let target = course;
      if (decision) {
        course.append(node('strong', decision.first_name + ' ' + decision.last_name),
          node('p', decision.email + ' · ' + decisions[decision.decision]),
          node('p', 'Getting a Grip on the Basics · ' + decision.lessons + ' of ' + decision.total + ' lessons complete'));
        if (decision.lessons < decision.total) {
          const lesson = decision.lessons + 1;
          form(course, 'lesson', 'Complete lesson ' + lesson)
            .append(node('input', null, { type: 'hidden', name: 'lesson', value: lesson }));
        }
        target = node('details');
        target.append(node('summary', 'Repeat registration'));
        course.append(target);
      }
      const fields = form(target, 'register', 'Save registration');
      contact(fields, decision);
      field(fields, 'Decision', 'decision', 'select', decision?.decision);
      field(fields, 'The registrant agreed to receive follow-up by email.', 'consent', 'checkbox');
    }

    const followup = step(panel, 4, 'Follow-up', task?.status === 'completed');
    if (!task) followup.append(node('p', 'Record a decision to open a follow-up task.'));
    else {
      followup.append(node('strong', task.status === 'completed' ? 'Follow-up completed' : 'Follow-up open'));
      if (invitation) followup.append(node('p', 'Service and prayer invitation · ' + invitation));
      if (task.status === 'completed') followup.append(node('p', task.note));
      else if (decision?.lessons > 0) field(form(followup, 'followup', 'Complete follow-up'), 'Outcome', 'note', 'textarea');
      else followup.append(node('p', 'Record the first lesson before closing the task.'));
    }
    panel.append(node('p', '', { role: 'alert' }));
  }

  let current;
  let owner;
  async function mount() {
    const cards = root.querySelector('.registration-summary-cards');
    if (!cards || cards === current) return;
    current = cards;
    const panel = node('section', null, { id: 'sowgo-outreach', class: 'no-print', 'aria-label': 'All Things Outreach' });
    const active = () => current === cards && root.contains(cards);
    let saving = false;
    async function submit(action, payload = {}) {
      if (saving || !active()) return;
      saving = true;
      panel.inert = true;
      try {
        const { data, error, status } = await client.rpc('sowgo_staff_outreach', {
          p_campaign: campaign, p_action: action, p_payload: payload
        });
        if (!active()) return;
        if (error?.code === '42501' || status === 401 || status === 403) {
          panel.remove();
          return;
        }
        if (error || !data) throw Error('Unavailable');
        render(panel, data);
        if (action === 'read') {
          const summary = cards.closest('.registration-summary');
          const title = summary.querySelector('h2');
          const detail = summary.querySelector('p');
          if (detail) detail.textContent = 'These counts cover event households. Decisions and volunteers are listed separately.';
          if (title) title.textContent = 'Household registration totals';
          summary.before(panel);
        }
      } catch {
        if (active() && panel.isConnected) {
          panel.querySelector('[role="alert"]').textContent = 'Could not save. Reload to check your last change before trying again.';
        }
      } finally {
        panel.inert = false;
        saving = false;
      }
    }
    panel.addEventListener('submit', event => {
      event.preventDefault();
      const action = event.target.dataset.action;
      const payload = Object.fromEntries(new FormData(event.target));
      if (action === 'lesson') payload.lesson = Number(payload.lesson);
      if (action === 'register') payload.consent = payload.consent === 'on';
      void submit(action, payload);
    });
    await submit('read');
  }

  client.auth.onAuthStateChange((event, session) => {
    if (event === 'SIGNED_OUT' || (owner && owner !== session?.user?.id)) {
      current = null;
      root.querySelector('#sowgo-outreach')?.remove();
    }
    owner = session?.user?.id;
  });
  new MutationObserver(mount).observe(root, { childList: true, subtree: true });
  void mount();
})();
