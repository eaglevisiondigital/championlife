(() => {
  'use strict';

  const mount = document.getElementById('member-intake');
  if (!mount) return;

  const auth = window.ChampionLifeAuth;
  const staff = mount.dataset.mode === 'staff';
  const signOut = document.getElementById('intake-sign-out');
  const limit = 20;
  const params = new URLSearchParams(location.search);
  const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
  const requestedOrg = uuid.test(params.get('org') || '') ? params.get('org').toLowerCase() : null;
  const requestedPerson = requestedOrg && uuid.test(params.get('person') || '') ? params.get('person').toLowerCase() : null;
  const returnParams = new URLSearchParams();
  if (staff && requestedOrg) returnParams.set('org', requestedOrg);
  if (staff && requestedPerson) returnParams.set('person', requestedPerson);
  const returnPath = `/${staff ? 'staff-' : ''}member-intake.html${returnParams.size ? `?${returnParams}` : ''}`;
  const loginPath = `/discipleship-login.html?next=${encodeURIComponent(returnPath)}`;
  let accountId;
  let revision = 0;
  let leaving = false;

  function node(tag, text, className) {
    const element = document.createElement(tag);
    if (text) element.textContent = text;
    if (className) element.className = className;
    return element;
  }

  function link(text, href) {
    const element = node('a', text);
    element.href = href;
    return element;
  }

  function button(text, type = 'button', primary = false) {
    const element = node('button', text, primary ? 'campaign-gold' : '');
    element.type = type;
    return element;
  }

  function status(text = '') {
    const message = node('p', text, 'intake-status');
    message.setAttribute('role', 'status');
    return message;
  }

  function notice(message, error) {
    message.textContent = error;
    message.dataset.error = '';
  }

  function errorMessage(error) {
    if (error?.code === '42501' || error?.status === 403) return 'Your account does not have access to this request.';
    if (!staff && error?.code === 'PM001') return 'We couldn’t match your sign-in to a single available profile. You can save your own details separately. Other profiles will stay as they are.';
    if (!staff && error?.code === '40001') return 'This information changed. Reload the page to review the latest details before you save again.';
    if (!staff && error?.code === '23505') return 'Check each email and phone number. Leave shared phone numbers and children’s shared email addresses blank, then save again.';
    if (error?.code === '40001' || error?.code === '23505') return 'A record changed or matches more than one entry. Review it with the church office before trying again.';
    if (!staff && ['23514', '22023', '22P02'].includes(error?.code)) return 'Check the names, dates and phone numbers. Use a different email for each spouse, then save again.';
    if (error?.code === '23514' || error?.code === '22023' || error?.code === '22P02') return 'Check the information you entered. Contact the church office if the issue continues.';
    return 'Member intake is temporarily unavailable. Please try again.';
  }

  function showBlocked(error) {
    const message = status();
    notice(message, errorMessage(error));
    mount.replaceChildren(message);
    if (error?.status === 401) mount.append(link('Sign in', loginPath));
  }

  async function rpc(action, organization, payload = {}) {
    const {data, error, status: responseStatus} = await auth.client.rpc('member_household_intake', {
      p_action: action,
      p_org: organization,
      p_payload: payload
    });
    if (error) throw {code: error.code, status: responseStatus};
    return data;
  }

  function panel(title) {
    const fieldset = node('fieldset', '', 'intake-panel');
    fieldset.append(node('legend', title));
    return fieldset;
  }

  function input(labelText, key, initial, options = {}) {
    const label = node('label', labelText, options.wide ? 'intake-wide' : '');
    const field = document.createElement(options.choices ? 'select' : options.multiline ? 'textarea' : 'input');
    field.name = key;
    if (options.choices) {
      for (const [value, text] of options.choices) {
        const option = node('option', text);
        option.value = value;
        field.append(option);
      }
    } else if (!options.multiline) {
      field.type = options.type || 'text';
    } else {
      field.rows = 2;
    }
    if (options.maxLength) field.maxLength = options.maxLength;
    if (options.min !== undefined) field.min = options.min;
    if (options.max !== undefined) field.max = options.max;
    if (options.autocomplete) field.autocomplete = options.autocomplete;
    if (options.nullable && initial !== undefined && initial !== null && initial !== '') field.dataset.clearable = '';
    field.required = options.required === true;
    field.readOnly = options.readOnly === true;
    field.value = initial ?? '';
    label.append(field);
    return label;
  }

  function values(container) {
    const result = {};
    for (const field of container.querySelectorAll('input[name], select[name], textarea[name]')) {
      if (field.disabled) continue;
      const value = field.value.trim();
      if (value) result[field.name] = field.type === 'number' ? field.valueAsNumber : value;
      else if (field.hasAttribute('data-clearable')) result[field.name] = null;
    }
    return result;
  }

  function contact(data, options = {}) {
    const grid = node('div', '', 'intake-grid');
    const {adult = false, own = false, readOnly = false} = options;
    grid.append(
      input('First name', 'first_name', data.first_name, {required: true, maxLength: 100, readOnly, autocomplete: own ? 'given-name' : 'off'}),
      input('Last name', 'last_name', data.last_name, {required: true, maxLength: 100, readOnly, autocomplete: own ? 'family-name' : 'off'}),
      input(own ? 'Sign-in email' : adult ? 'Email' : 'Email (optional)', 'email', data.email, {type: 'email', required: adult, maxLength: 320, readOnly: readOnly || own, autocomplete: own ? 'email' : 'off'}),
      input('Phone (optional)', 'phone', data.phone, {type: 'tel', maxLength: 40, readOnly, autocomplete: own ? 'tel' : 'off'})
    );
    return grid;
  }

  function appendChild(children, data, updateLimit) {
    const child = panel('Child');
    const fields = contact(data);
    fields.append(
      input('Date of birth (optional)', 'birth_date', data.birth_date, {type: 'date', nullable: true}),
      input('Age (optional)', 'age', data.age, {type: 'number', min: 0, max: 120, nullable: true}),
      input('Grade (optional)', 'grade', data.grade, {maxLength: 40, nullable: true})
    );
    child.append(fields);
    if (data.person_id) {
      child.dataset.personId = data.person_id;
    } else {
      const remove = button('Remove this child');
      remove.addEventListener('click', () => {
        child.remove();
        updateLimit();
      });
      child.append(remove);
    }
    children.append(child);
    return fields.querySelector('input');
  }

  function householdPanels(form, context) {
    const household = panel('Household');
    const details = context.household || {};
    const fields = node('div', '', 'intake-grid');
    const marital = input('Marital status', 'marital_status', details.marital_status, {
      choices: [['', 'Select a status'], ['married', 'Married'], ['not_married', 'Not married']]
    });
    const anniversary = input('Anniversary (optional)', 'anniversary', details.anniversary, {type: 'date', nullable: true});
    const originalManager = context.manager_choice || '';
    const manager = input('Family manager', 'manager_choice', originalManager, {
      wide: true,
      choices: [['', 'Keep current designation'], ['primary', 'Primary adult'], ['spouse', 'Spouse'], ['both', 'Both spouses']]
    });
    fields.append(
      input('Household name (optional)', 'name', details.name, {maxLength: 150}),
      marital,
      anniversary,
      input('Home address (optional)', 'home_address', details.home_address, {multiline: true, wide: true, maxLength: 500, nullable: true}),
      manager
    );
    const managerHelp = node('p', 'Your spouse can become the sole manager after they join the household with their own account.', 'intake-help');
    household.append(fields, node('p', 'Family managers can see household contact details, combined giving totals and each member’s serving schedule.', 'intake-help'), managerHelp);

    const spouse = panel('Spouse');
    const spouseData = context.spouse || {};
    const pendingRequest = !staff && context.spouse_request_id;
    const spouseReadOnly = !staff && Boolean(context.spouse) && context.spouse_editable === false;
    const spouseFields = contact(spouseData, {adult: true, readOnly: spouseReadOnly});
    const addSpouse = button('Add spouse');
    const removeSpouse = button('Remove spouse entry');
    const spouseActions = node('div', '', 'intake-actions');
    spouseActions.append(addSpouse, removeSpouse);
    spouse.append(
      node('p', spouseReadOnly ? 'Your spouse updates these details through their own account.' : 'Enter a separate email. Each spouse signs in with their own account.', 'intake-help'),
      spouseFields,
      spouseActions
    );
    if (pendingRequest) {
      spouse.insertBefore(node('p', 'These details are saved here. If your spouse has no other household, they can sign in and accept the invitation in Update Member Information. You each keep your own account.', 'intake-help'), spouseFields);
    }
    const maritalSelect = marital.querySelector('select');
    const managerSelect = manager.querySelector('select');
    let addingSpouse = Boolean(context.spouse);
    function updateSpouse() {
      const married = maritalSelect.value === 'married' || Boolean(context.spouse && !pendingRequest);
      spouse.hidden = !married;
      spouseFields.hidden = !addingSpouse;
      for (const field of spouseFields.querySelectorAll('input')) field.disabled = spouseReadOnly || !married || !addingSpouse;
      addSpouse.hidden = addingSpouse || spouseReadOnly;
      removeSpouse.hidden = !addingSpouse || Boolean(context.spouse && !pendingRequest) || spouseReadOnly;
      anniversary.hidden = !married;
      anniversary.querySelector('input').disabled = !married;
      const hasSpouse = married && addingSpouse;
      const pendingSpouse = !staff && hasSpouse && context.spouse_active !== true;
      managerHelp.hidden = !pendingSpouse;
      for (const option of managerSelect.options) {
        if (option.value === 'spouse') option.disabled = !hasSpouse || pendingSpouse;
        if (option.value === 'both') option.disabled = !hasSpouse;
      }
      if (managerSelect.selectedOptions[0]?.disabled) managerSelect.value = '';
    }
    maritalSelect.addEventListener('change', updateSpouse);
    addSpouse.addEventListener('click', () => {
      addingSpouse = true;
      updateSpouse();
      spouseFields.querySelector('input').focus();
    });
    removeSpouse.addEventListener('click', () => {
      addingSpouse = false;
      updateSpouse();
      addSpouse.focus();
    });
    updateSpouse();

    const roster = node('section', '', 'intake-panel intake-children');
    const heading = node('h2', 'Children');
    const children = node('div', '', 'intake-children');
    const addChild = button('Add child');
    const rosterActions = node('div', '', 'intake-actions');
    rosterActions.append(addChild);
    const updateLimit = () => { addChild.disabled = children.children.length >= limit; };
    for (const child of context.children || []) appendChild(children, child, updateLimit);
    updateLimit();
    addChild.addEventListener('click', () => {
      appendChild(children, {}, updateLimit).focus();
      updateLimit();
    });
    roster.append(heading, children, rosterActions);
    form.append(household, spouse, roster);

    return () => {
      const householdValues = values(fields);
      const {manager_choice: managerChoice, ...householdData} = householdValues;
      if (anniversary.hidden) delete householdData.anniversary;
      const result = {household: householdData};
      if (pendingRequest) result.spouse_request_id = pendingRequest;
      if (managerChoice !== undefined && managerChoice !== originalManager) result.manager_choice = managerChoice;
      if (!spouse.hidden && addingSpouse && !spouseReadOnly) result.spouse = values(spouseFields);
      if (children.children.length) {
        result.children = Array.from(children.children, child => {
          const data = values(child);
          if (child.dataset.personId) data.person_id = child.dataset.personId;
          return data;
        });
      }
      return result;
    };
  }

  async function submit(form, submitButtons, message, organization, payload, onSaved) {
    const current = revision;
    if (submitButtons.some(control => control.disabled)) return;
    for (const control of submitButtons) control.disabled = true;
    delete message.dataset.error;
    message.textContent = 'Saving…';
    try {
      const result = await rpc(staff ? 'staff_save' : 'self_save', organization, payload);
      if (current !== revision || !form.isConnected) return;
      await onSaved(result);
    } catch (error) {
      if (current !== revision || !form.isConnected) return;
      if (error?.code === '42501' || error?.status === 401 || error?.status === 403) {
        showBlocked(error);
      } else {
        notice(message, errorMessage(error));
        if (!staff && error?.code === 'PM001') {
          const separate = form.querySelector('[name=separate_profile]');
          if (separate) {
            separate.parentElement.hidden = false;
            separate.required = true;
            separate.focus();
          }
        }
      }
    } finally {
      for (const control of submitButtons) control.disabled = false;
    }
  }

  function renderInvitation(target, context) {
    const form = node('form', '', 'intake-form intake-panel');
    const title = node('h2', 'Join your household');
    const prompt = node('p', context.request_id
      ? `${context.inviter} invited you to join their household as a spouse. Accept only if you recognize this person.`
      : 'This verified email was listed for a household. Accept to connect your own account.');
    const request = context.request_id ? {request_id: context.request_id} : {};
    const consent = node('label', '', 'intake-consent');
    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.required = true;
    consent.append(checkbox, node('span', 'I agree to join this household and share my contact details, serving schedule and combined giving totals with its family managers.'));
    const accept = button('Join household', 'submit', true);
    const decline = button('Decline invitation');
    const actions = node('div', '', 'intake-actions');
    actions.append(accept, decline);
    const message = status();
    form.append(title, prompt);
    let profile;
    if (context.needs_profile) {
      profile = contact({email: context.email}, {adult: true, own: true});
      form.append(node('p', 'Enter your name to create your own profile when you join.'), profile);
    }
    form.append(consent, actions, message);
    const submitButtons = [accept, decline];
    form.addEventListener('submit', event => {
      event.preventDefault();
      if (!checkbox.checked) return;
      const response = {...request, accept_invitation: true};
      if (profile) response.primary = values(profile);
      submit(form, submitButtons, message, context.organization_id || null, response,
        () => loadSelf('You joined the household. You can now update your details.'));
    });
    decline.addEventListener('click', () => {
      submit(form, submitButtons, message, context.organization_id || null, {...request, decline_invitation: true},
        () => loadSelf('You declined the invitation. You can still update your own details.'));
    });
    target.replaceChildren(form);
  }

  function renderForm(target, context, {organization, personId, messageText = ''}) {
    const form = node('form', '', 'intake-form');
    const adult = panel(staff ? 'Primary adult' : 'Your contact details');
    const primary = contact({...context.person, email: staff ? context.person?.email : context.email}, {adult: true, own: !staff});
    adult.append(primary);
    form.append(adult);
    const collectHousehold = staff || context.can_manage === true ? householdPanels(form, context) : () => ({});
    const actions = node('div', '', 'intake-actions');
    const save = button('Save member information', 'submit', true);
    if (!staff && (context.has_household || context.household)) actions.append(save, link('Open Family Hub', '/family-hub.html'));
    else actions.append(save);
    const message = status(messageText);
    const separate = document.createElement('input');
    if (!staff && !context.person) {
      separate.type = 'checkbox';
      separate.name = 'separate_profile';
      const choice = node('label', '', 'intake-consent');
      choice.hidden = true;
      choice.append(separate, node('span', 'Save my information in a separate profile for my account.'));
      form.append(choice);
    }
    form.append(actions, message);
    form.addEventListener('submit', event => {
      event.preventDefault();
      const payload = {primary: values(primary), ...collectHousehold()};
      if (separate.checked) payload.separate_profile = true;
      if (staff && personId) payload.person_id = personId;
      submit(form, [save], message, organization, payload, async () => {
        if (staff) message.textContent = 'Member information saved.';
        else await loadSelf('Member information saved.');
      });
    });
    target.replaceChildren(form);
  }

  async function loadSelf(messageText) {
    const current = revision;
    const context = await rpc('self_context', null);
    if (current !== revision || !mount.isConnected) return;
    if (context.has_invitation) renderInvitation(mount, context);
    else renderForm(mount, context, {organization: context.organization_id || null, messageText});
  }

  async function loadStaff() {
    const current = revision;
    const {organizations} = await rpc('staff_context', null);
    if (current !== revision || !mount.isConnected) return;
    if (!organizations?.length) {
      showBlocked({code: '42501'});
      return;
    }
    if (requestedOrg && !organizations.some(org => org.id === requestedOrg)) {
      showBlocked({code: '42501'});
      mount.append(link('Open staff intake', '/staff-member-intake.html'));
      return;
    }
    const initialOrg = requestedOrg || organizations[0].id;
    const field = input('Organization', 'organization', initialOrg, {
      choices: organizations.map(({id, name}) => [id, name])
    });
    field.className = 'intake-organization';
    const select = field.querySelector('select');
    const target = node('div');
    mount.replaceChildren(field, target);
    async function loadOrganization(personId) {
      const request = ++revision;
      const organization = select.value;
      target.replaceChildren(status('Loading member information…'));
      try {
        const context = personId ? await rpc('staff_context', organization, {person_id: personId}) : {};
        if (request === revision && target.isConnected) renderForm(target, context, {organization, personId});
      } catch (error) {
        if (request !== revision || !target.isConnected) return;
        const message = status();
        notice(message, errorMessage(error));
        target.replaceChildren(message);
      }
    }
    select.addEventListener('change', () => loadOrganization(null));
    await loadOrganization(initialOrg === requestedOrg ? requestedPerson : null);
  }

  async function boot() {
    const current = ++revision;
    mount.replaceChildren(status('Loading member intake…'));
    try {
      const session = await auth.getSession();
      if (current !== revision || !mount.isConnected) return;
      accountId = session?.user?.id || null;
      if (signOut) signOut.hidden = !accountId;
      if (!accountId) {
        mount.replaceChildren(status(staff ? 'Sign in with your staff account.' : 'Sign in with your own email to continue.'), link('Sign in', loginPath));
        return;
      }
      if (staff) await loadStaff();
      else await loadSelf();
    } catch (error) {
      if (current === revision && mount.isConnected) showBlocked(error);
    }
  }

  if (!auth?.client?.auth) {
    showBlocked();
    return;
  }

  auth.client.auth.onAuthStateChange((_event, session) => {
    if (leaving || !mount.isConnected || (session?.user?.id || null) === accountId) return;
    accountId = session?.user?.id || null;
    revision++;
    mount.replaceChildren();
    if (signOut) signOut.hidden = true;
    setTimeout(boot, 0);
  });

  signOut?.addEventListener('click', async () => {
    if (leaving) return;
    leaving = true;
    revision++;
    mount.replaceChildren(status('Signing out…'));
    signOut.disabled = true;
    try {
      const {error} = await auth.client.auth.signOut({scope: 'local'});
      if (error || await auth.getSession()) throw error;
      location.replace(loginPath);
    } catch {
      leaving = false;
      signOut.disabled = false;
      showBlocked();
    }
  });

  window.addEventListener('pagehide', () => {
    revision++;
    mount.replaceChildren();
    if (signOut) signOut.hidden = true;
  });
  window.addEventListener('pageshow', event => {
    if (event.persisted) location.reload();
  });
  boot();
})();
