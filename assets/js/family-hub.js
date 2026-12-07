(() => {
  'use strict';

  const auth = window.ChampionLifeAuth;
  const output = document.getElementById('family-households');
  const status = document.getElementById('family-status');
  const signIn = document.getElementById('family-sign-in');
  const signOut = document.getElementById('family-sign-out');
  const refreshButton = document.getElementById('family-refresh');
  const intake = document.getElementById('family-intake');
  const kidsCheckIn = document.getElementById('family-classroom-checkin');
  const dateOnly = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeZone: 'UTC' });
  const dateTime = new Intl.DateTimeFormat(undefined, {
    year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: 'numeric', timeZoneName: 'short'
  });
  let generation = 0;
  let viewer = null;
  let signingOut = false;
  let pageHidden = document.visibilityState === 'hidden';

  function element(tag, text, className) {
    const node = document.createElement(tag);
    if (text != null) node.textContent = String(text);
    if (className) node.className = className;
    return node;
  }

  function clear(message = '') {
    generation++;
    output.replaceChildren();
    status.textContent = message;
    intake.hidden = true;
    kidsCheckIn.hidden = true;
  }

  function addDetails(parent, fields) {
    const list = element('dl', null, 'family-details');
    for (const [label, value] of fields) {
      if (value == null || value === '') continue;
      list.append(element('dt', label), element('dd', value));
    }
    if (list.childElementCount) parent.append(list);
  }

  function formatDate(value) {
    return value ? dateOnly.format(new Date(value + 'T00:00:00Z')) : null;
  }

  function formatTotal(total) {
    const scale = total.minor_unit_scale ?? new Intl.NumberFormat('en-US', {
      style: 'currency', currency: total.currency
    }).resolvedOptions().maximumFractionDigits;
    return window.GivingUtils.money(total.amount_minor, total.currency, scale);
  }

  function memberCard(member) {
    const card = element('section', null, 'family-member');
    const name = `${member.first_name} ${member.last_name}`;
    const relationship = { adult: 'Adult', child: 'Child', other: 'Household member' }[member.relationship];
    card.append(element('h4', member.is_viewer ? `${name} (you)` : name));
    if (relationship) card.append(element('p', relationship));
    addDetails(card, [
      ['Email', member.email], ['Phone', member.phone], ['Date of birth', formatDate(member.birth_date)],
      ['Age', member.age], ['Grade', member.grade]
    ]);

    card.append(element('h4', 'Serving schedule'));
    if (!member.serving.length) {
      card.append(element('p', 'No serving entries.'));
      return card;
    }
    const entries = element('ul', null, 'family-serving');
    for (const entry of member.serving) {
      const item = element('li', `${entry.area_name} · ${entry.role}`);
      const starts = element('time', dateTime.format(new Date(entry.starts_at)));
      starts.dateTime = entry.starts_at;
      item.append(starts);
      if (entry.area === 'kids' || entry.area === 'youth') {
        const check = entry.background_check_passed === true
          ? 'Background check passed'
          : entry.warning || 'Background check required';
        item.append(element('span', check, entry.background_check_passed === true ? '' : 'family-warning'));
      }
      entries.append(item);
    }
    card.append(entries);
    return card;
  }

  function render(households) {
    const fragment = document.createDocumentFragment();
    for (const household of households) {
      const panel = element('section', null, 'family-household');
      panel.append(element('h2', household.name));
      if (household.is_family_manager) {
        addDetails(panel, [
          ['Home address', household.home_address],
          ['Marital status', { married: 'Married', not_married: 'Not married' }[household.marital_status]],
          ['Anniversary', formatDate(household.anniversary)]
        ]);
        panel.append(element('h3', 'Household giving'));
        if (household.giving_totals.length) {
          const totals = element('ul', null, 'family-totals');
          for (const total of household.giving_totals) totals.append(element('li', formatTotal(total)));
          panel.append(totals);
        } else {
          panel.append(element('p', 'No giving is recorded for this household.'));
        }
      }
      panel.append(element('h3', household.is_family_manager ? 'Household members' : 'Your information'));
      const members = element('div', null, 'family-members');
      for (const member of household.members) members.append(memberCard(member));
      panel.append(members);
      fragment.append(panel);
    }
    output.replaceChildren(fragment);
    status.textContent = households.length ? '' : 'Your account is linked. There is no active household record yet.';
    intake.hidden = households.length > 0;
    kidsCheckIn.hidden = households.length === 0;
  }

  function signedOut() {
    viewer = null;
    clear('Sign in with your own email to view your household and serving information.');
    signIn.hidden = false;
    signOut.hidden = true;
    refreshButton.hidden = true;
  }

  async function refresh() {
    if (pageHidden || signingOut) return;
    clear('Checking your account…');
    const request = generation;
    signIn.hidden = true;
    refreshButton.disabled = true;
    try {
      if (!auth) throw new Error('Account service unavailable');
      const session = await auth.getSession();
      if (request !== generation) return;
      if (!session?.user) {
        signedOut();
        return;
      }
      viewer = session.user.id;
      signOut.hidden = false;
      refreshButton.hidden = false;
      const response = await auth.client.rpc('family_hub', { p_organization: 'champion-life' });
      if (request !== generation) return;
      const sameSession = (await auth.getSession())?.user?.id === session.user.id;
      if (request !== generation) return;
      if (!sameSession) {
        signedOut();
        return;
      }
      if (response.error?.code === '42501' || [401, 403].includes(response.status)) {
        status.textContent = 'Family Hub access requires your own verified account linked to a member record.';
        intake.hidden = false;
        return;
      }
      if (response.error || !Array.isArray(response.data)) throw new Error('Family Hub unavailable');
      render(response.data);
    } catch {
      if (request === generation) {
        output.replaceChildren();
        status.textContent = 'Family Hub is unavailable right now. Refresh to try again.';
        refreshButton.hidden = false;
      }
    } finally {
      if (request === generation) refreshButton.disabled = false;
    }
  }

  signOut.addEventListener('click', async () => {
    signingOut = true;
    clear('Signing out…');
    refreshButton.hidden = true;
    signOut.disabled = true;
    try {
      const { error } = await auth.client.auth.signOut({ scope: 'local' });
      if (error) throw error;
      signedOut();
    } catch {
      status.textContent = 'Sign-out could not be confirmed. Try signing out again.';
    } finally {
      signOut.disabled = false;
      signingOut = false;
    }
  });
  refreshButton.addEventListener('click', refresh);
  auth?.client.auth.onAuthStateChange((event, session) => {
    if (signingOut || (event !== 'SIGNED_OUT' && (session?.user?.id ?? null) === viewer)) return;
    clear();
    viewer = null;
    setTimeout(refresh, 0);
  });
  document.addEventListener('visibilitychange', () => {
    pageHidden = document.visibilityState === 'hidden';
    if (pageHidden) clear();
    else refresh();
  });
  window.addEventListener('pagehide', () => {
    pageHidden = true;
    clear();
  });
  window.addEventListener('pageshow', event => {
    if (event.persisted) {
      pageHidden = document.visibilityState === 'hidden';
      refresh();
    }
  });
  refresh();
})();
