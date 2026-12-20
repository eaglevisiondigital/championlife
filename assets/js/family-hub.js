(() => {
  'use strict';

  const auth = window.ChampionLifeAuth;
  const kids = window.FamilyKids;
  const profile = window.ClassroomCheckinProfile;
  const output = document.getElementById('family-households');
  const status = document.getElementById('family-status');
  const signIn = document.getElementById('family-sign-in');
  const signOut = document.getElementById('family-sign-out');
  const refreshButton = document.getElementById('family-refresh');
  const intake = document.getElementById('family-intake');
  const kidsCheckIn = document.getElementById('family-classroom-checkin');
  const myServing = document.getElementById('family-my-serving');
  const legacyHome = document.getElementById('family-legacy-home');
  const organizationName = document.getElementById('family-organization-name');
  const legacyOrganization = 'champion-life';
  const requestedTenant = new URLSearchParams(location.search).get('organization');
  const tenantPreview = window.CHAMPION_LIFE_SUPABASE?.tenantPreview === true;
  const useTenantContext = tenantPreview || Boolean(requestedTenant);
  if (useTenantContext) {
    document.title = 'Family Hub';
    legacyHome.hidden = true;
    organizationName.hidden = false;
    intake.hidden = true;
  }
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

  function clear(message = '', preserveEditor = false) {
    generation++;
    kids?.clear(preserveEditor);
    output.replaceChildren();
    status.textContent = message;
    intake.hidden = true;
    kidsCheckIn.hidden = true;
    myServing.hidden = true;
    organizationName.textContent = 'Family Hub';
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

  function profileStatus(error, fallback) {
    return ['22023', '23514', '40001', '42501'].includes(error?.code) && typeof error.message === 'string'
      ? error.message : fallback;
  }

  function childAllergyEditor(household, participant) {
    const container = element('div');
    const details = element('details', null, 'classroom-family-profile');
    details.id = `family-allergy-profile-${household.id}-${participant.id}`;
    details.dataset.allergyProfileId = participant.id;
    details.append(element('summary', 'Edit allergy information'));
    const form = element('form', null, 'classroom-family-editor');
    form.append(profile.allergyFields(participant));

    async function update(fields, message) {
      const request = generation;
      const { error } = await auth.client.rpc('classroom_checkin_family', {
        p_action: 'update_profile', p_organization: household.organization_id,
        p_payload: { household_id: household.id, person_id: participant.id, version: participant.version, ...fields }
      });
      if (request !== generation) return;
      if (error) throw error;
      await refresh({ message });
      document.getElementById(details.id)?.querySelector('summary')?.focus();
    }

    const save = element('button', 'Save allergy information');
    save.type = 'submit';
    const feedback = element('p');
    feedback.setAttribute('role', 'status');
    form.append(save, feedback);
    form.addEventListener('submit', async event => {
      event.preventDefault();
      save.disabled = true;
      feedback.textContent = 'Saving allergy information…';
      try {
        await update(profile.allergyPayload(new FormData(form)), `${participant.first_name}’s allergy information was saved.`);
      } catch (error) {
        feedback.textContent = profileStatus(error, 'Allergy information could not be saved.');
      } finally {
        save.disabled = false;
      }
    });
    details.append(form);
    if (participant.allergy_review_due) {
      container.append(profile.reviewPrompt(participant, {
        confirm: () => update({ confirm_allergies: true }, `${participant.first_name}’s allergy information was confirmed.`),
        edit: () => profile.openEditor(details),
        statusMessage: profileStatus
      }));
    }
    container.append(details);
    return container;
  }

  function memberCard(member, { allergyEditor, hasCombinedSchedule }) {
    const card = element('section', null, 'family-member');
    const name = `${member.first_name} ${member.last_name}`;
    const relationship = { adult: 'Adult', child: 'Child', other: 'Household member' }[member.relationship];
    card.append(element('h4', member.is_viewer ? `${name} (you)` : name));
    if (relationship) card.append(element('p', relationship));
    addDetails(card, [
      ['Email', member.email], ['Phone', member.phone], ['Date of birth', formatDate(member.birth_date)],
      ['Age', member.age], ['Grade', member.grade]
    ]);
    if (allergyEditor) card.append(allergyEditor);

    if (hasCombinedSchedule && !member.serving.length) return card;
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

  function householdServing(panel, household) {
    if (!Array.isArray(household.upcoming_serving)) return;
    const title = household.is_family_manager ? 'Upcoming household serving' : 'Your upcoming serving';
    panel.append(element('h3', title));
    if (!household.upcoming_serving.length) {
      panel.append(element('p', 'No upcoming serving assignments.'));
      return;
    }
    const entries = element('ul', null, 'family-serving');
    for (const entry of household.upcoming_serving) {
      const state = entry.state === 'confirmed' ? 'Confirmed' : 'Pending';
      const text = [entry.person_name, entry.team_name, entry.position_name, entry.service_name, state].filter(Boolean).join(' · ');
      const item = element('li', text);
      const formatter = entry.time_zone ? new Intl.DateTimeFormat(undefined, {
        year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: 'numeric',
        timeZoneName: 'short', timeZone: entry.time_zone
      }) : dateTime;
      const starts = element('time', formatter.format(new Date(entry.starts_at)));
      starts.dateTime = entry.starts_at;
      item.append(starts);
      entries.append(item);
    }
    panel.append(entries);
  }

  function render(households, allergyHouseholds, message) {
    const fragment = document.createDocumentFragment();
    for (const household of households) {
      const panel = element('section', null, 'family-household');
      panel.append(element('h2', household.name));
      householdServing(panel, household);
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
      const allergyHousehold = allergyHouseholds.find(item => item.id === household.id && item.organization_id === household.organization_id);
      for (const member of household.members) {
        const participant = allergyHousehold?.participants.find(item => item.id === member.id && item.can_edit);
        members.append(memberCard(member, {
          allergyEditor: participant ? childAllergyEditor(allergyHousehold, participant) : null,
          hasCombinedSchedule: Array.isArray(household.upcoming_serving)
        }));
      }
      panel.append(members);
      fragment.append(panel);
    }
    output.replaceChildren(fragment);
    status.textContent = message || (households.length ? '' : 'Your account is linked. There is no active household record yet.');
    intake.hidden = useTenantContext || households.length > 0;
    kidsCheckIn.hidden = households.length === 0;
    const tenantId = households[0]?.organization_id;
    kidsCheckIn.href = '/classroom-check-in.html' + (tenantId ? '?' + new URLSearchParams({ organization: tenantId }) : '');
  }

  function signedOut() {
    viewer = null;
    clear('Sign in with your own email to view your household and serving information.');
    signIn.hidden = false;
    const organization = requestedTenant || (tenantPreview && window.CHAMPION_LIFE_SUPABASE?.tenantAccountSlug);
    if (organization && organization !== legacyOrganization && organization.length <= 100 && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(organization)) {
      const next = '/family-hub.html?' + new URLSearchParams({ organization });
      signIn.href = '/discipleship-login.html?' + new URLSearchParams({ next });
    }
    signOut.hidden = true;
    refreshButton.hidden = true;
  }

  async function refresh({ message, resumeEditor = false } = {}) {
    if (pageHidden || signingOut) return;
    clear('Checking your account…', resumeEditor);
    const request = generation;
    const openKids = (scope, staffOnly = false) => kids?.load({
      scope, auth, staffOnly, userId: viewer, current: () => request === generation, refresh
    });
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
      let organization = null;
      if (useTenantContext) {
        const context = await auth.client.rpc('serve_member_context');
        if (request !== generation) return;
        const choices = !context.error && Array.isArray(context.data) ? context.data : [];
        // Classroom links use a UUID, while My Serving returns with a tenant slug.
        const target = requestedTenant || window.CHAMPION_LIFE_SUPABASE?.tenantAccountSlug;
        organization = target ? choices.find(choice => choice.slug === target || choice.id === target) : choices[0];
        // Older TEST installations can have Family Hub before Serve Teams.
        // Resolve an explicit church only through an authorized Kids lookup.
        if (!organization && kids && target && context.error?.code === 'PGRST202') {
          organization = await kids.resolve(auth, target, viewer);
          if (request !== generation) return;
        }
        if (!organization) {
          // A staff-only editor may not have a linked household. The Kids RPC
          // independently verifies membership and never grants household access.
          if (target && await openKids(target, true)) return;
          if (request !== generation) return;
          status.textContent = 'Family Hub access requires your own verified account linked to a member record.';
          return;
        }
      }
      const slug = organization?.slug || window.CHAMPION_LIFE_SUPABASE?.tenantAccountSlug || legacyOrganization;
      const response = await auth.client.rpc('family_hub', { p_organization: slug });
      if (request !== generation) return;
      const sameSession = (await auth.getSession())?.user?.id === session.user.id;
      if (request !== generation) return;
      if (!sameSession) {
        signedOut();
        return;
      }
      if (response.error?.code === '42501' || [401, 403].includes(response.status)) {
        if (await openKids(slug, true)) return;
        if (request !== generation) return;
        status.textContent = 'Family Hub access requires your own verified account linked to a member record.';
        intake.hidden = useTenantContext;
        return;
      }
      if (response.error || !Array.isArray(response.data)) throw new Error('Family Hub unavailable');
      const householdIds = response.data.filter(household => household.id && household.is_family_manager &&
        household.members.some(member => member.relationship === 'child')).map(household => household.id);
      let allergyHouseholds = [];
      if (profile && householdIds.length) {
        try {
          const allergyResponse = await auth.client.rpc('classroom_checkin_family', {
            p_action: 'profiles', p_payload: { household_ids: householdIds }, p_organization: response.data[0].organization_id
          });
          if (request !== generation || (await auth.getSession())?.user?.id !== session.user.id) return;
          if (request !== generation) return;
          if (allergyResponse.error || !Array.isArray(allergyResponse.data?.households)) throw new Error('Allergy profiles unavailable');
          allergyHouseholds = allergyResponse.data.households;
        } catch {
          message = 'Allergy profiles are temporarily unavailable. Refresh to try again.';
        }
      }
      if (request !== generation) return;
      render(response.data, allergyHouseholds, message);
      if (organization) organizationName.textContent = organization.name;
      const servingScope = organization ? { org: organization.id } : { organization: slug };
      myServing.href = `/my-serving.html?${new URLSearchParams(servingScope)}`;
      myServing.hidden = false;
      void openKids(slug);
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
    if (pageHidden) clear('', true);
    else refresh({resumeEditor: true});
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
