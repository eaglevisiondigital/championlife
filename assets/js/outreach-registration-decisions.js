// Decisions and discipleship on the campaign staff view.
//
// Loaded by staff-outreach-registration.html after the registration staff
// script. It adds this campaign's decision sign-ups to the Campaign Totals
// (beside the registration totals) and as a "Decisions & Discipleship"
// section, using the outreach_registration_decisions RPC. That RPC uses
// the same registration.view gate as the registrations in this view, so
// the coordinators who can open the campaign view see it with no new
// grants. St Thomas has individual mission signups instead of households
// or decisions. Its roster has a separate registration.view check.
(() => {
  'use strict';
  const root = document.getElementById('outreach-registration-staff');
  if (!root) return;
  const campaign = new URLSearchParams(location.search).get('campaign');
  if (!campaign) return;
  const labels = { salvation: 'Salvation', rededication: 'Rededication', prayer_followup: 'Prayer follow-up', learn_more: 'Learn more' };
  // Bind each read to its authorized list. Never reuse contacts or prayer requests on a new list.
  const requested = new WeakSet();
  function client() { return window.ChampionLifeAuth && window.ChampionLifeAuth.client; }
  function el(tag, text, attrs) {
    const node = document.createElement(tag);
    if (text != null) node.textContent = text;
    if (attrs) for (const key of Object.keys(attrs)) node.setAttribute(key, attrs[key]);
    return node;
  }
  function contactLine(label, value, href) {
    const line = el('p', label + ': ');
    const link = el('a', value, { href });
    link.style.textDecoration = 'underline';
    line.append(link);
    return line;
  }
  function appendContacts(card, d) {
    if (d.phone) card.append(contactLine('Phone', d.phone, 'tel:' + d.phone.replace(/[^+\d]/g, '')));
    if (d.email) card.append(contactLine('Email', d.email, 'mailto:' + encodeURIComponent(d.email.trim()).replace('%40', '@')));
  }
  async function missionSignups(summary) {
    // The household totals, search and exports read a different set of records.
    const section = el('section', null, { class: 'campaign-panel', id: 'mission-signups' });
    const title = el('h2', 'Mission signups');
    const status = el('p', 'Loading signups...', { role: 'status' });
    section.append(title, status);
    root.querySelector('.campaign-filter')?.closest('.campaign-panel')?.remove();
    for (const button of root.querySelectorAll('.campaign-heading button')) {
      if (['Add Walk-Up', 'Export CSV', 'Print Backup Roster', 'Configuration'].includes(button.textContent)) button.remove();
    }
    summary.replaceWith(section);
    try {
      const { data, error } = await client().rpc('outreach_mission_signups', { p_campaign: campaign });
      if (!section.isConnected) return;
      if (error || !Array.isArray(data)) throw Error('Roster unavailable');
      const roster = document.createDocumentFragment();
      for (const signup of data) {
        const card = el('article', null, { class: 'registration-row' });
        const body = el('div');
        body.append(el('h3', signup.name), el('p', signup.signup_type));
        appendContacts(body, signup);
        body.append(el('p', signup.deposit_acknowledged === true
          ? '$200 non-refundable deposit acknowledged' : 'Deposit acknowledgment missing'));
        body.append(el('p', 'Signed up on ' + new Date(signup.created_at).toLocaleDateString('en-US')));
        card.append(body);
        roster.append(card);
      }
      title.textContent = 'Mission signups (' + data.length + ')';
      status.textContent = data.length ? 'Verify payments separately in the giving portal.' : 'No signups yet.';
      section.append(roster);
    } catch {
      status.replaceWith(el('p', 'Could not load signups. Select Registrations to try again.', { role: 'alert' }));
    }
  }
  async function render() {
    const cardsRow = root.querySelector('.registration-summary-cards');
    if (!cardsRow || requested.has(cardsRow)) return;
    requested.add(cardsRow);
    try {
      const { data, error } = await client().rpc('outreach_registration_decisions', { p_campaign: campaign });
      if (error || !data || !cardsRow.isConnected || !root.contains(cardsRow)) return;
      if (data.campaign_code === 'st_thomas_2027') {
        // Refetch on every new staff list, including after a session change.
        return missionSignups(cardsRow.closest('.registration-summary'));
      }
      const totals = data.totals || {};
      const total = data.total_lessons || 13;
      const stats = [
        [totals.total_decisions || 0, 'Decision Sign-Ups', 'decision_signups'],
        [totals.started || 0, 'Started Discipleship', 'discipleship_started'],
        [totals.completed || 0, 'Completed Discipleship', 'discipleship_completed'],
      ];
      const section = el('section', null, { id: 'decisions-discipleship', class: 'campaign-panel', 'data-decisions-section': '' });
      for (const [value, label, metric] of stats) {
        const signups = metric === 'decision_signups';
        const card = el(signups ? 'a' : 'div', null, { class: 'campaign-stat', 'data-metric': metric, 'data-decision-stat': '' });
        const title = el('span', label);
        if (signups) {
          card.href = '#' + section.id;
          title.style.textDecoration = 'underline';
        }
        card.append(title, el('strong', String(value)));
        cardsRow.append(card);
      }
      section.append(el('h2', 'Decisions & Discipleship'));
      section.append(el('p', 'Decision sign-ups for this campaign, with Get A Grip discipleship progress.'));
      const decisions = Array.isArray(data.decisions) ? data.decisions : [];
      if (!decisions.length) section.append(el('p', 'No decision sign-ups yet for this campaign.'));
      else if (window.StaffContactRows) section.append(window.StaffContactRows.decisions(decisions, labels, total));
      else section.append(el('p', 'Could not display these decisions. Refresh to try again.', { role: 'alert' }));
      cardsRow.closest('.registration-summary').after(section);
    } catch (e) {
      // Decisions are an addition to the staff view; never break it.
    }
  }
  const observer = new MutationObserver(() => { render(); });
  observer.observe(root, { childList: true, subtree: true });
  render();
})();
