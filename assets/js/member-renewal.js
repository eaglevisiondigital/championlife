(() => {
  'use strict';

  const mount = document.getElementById('member-intake');
  if (!mount) return;

  const config = window.CHAMPION_LIFE_SUPABASE;
  const unavailable = 'Member intake is temporarily unavailable. Please try again or contact the church office.';
  const maxChildren = 20;
  const maxPhotoBytes = 128 * 1024;
  const photoMaxEncoded = 4 * Math.floor(maxPhotoBytes / 3);
  const allowedPhotoTypes = ['image/jpeg', 'image/png', 'image/webp'];
  const parentalDisclosure = 'Parents can access every message sent to or from this account anywhere on the platform through the Family Hub.';
  const genderChoices = [['female', 'Female'], ['male', 'Male'], ['prefer_not_to_say', 'Prefer not to say']];
  const yesNo = [['true', 'Yes'], ['false', 'No']];
  const phoneOptions = {type: 'tel', maxLength: 40};
  const emailOptions = {type: 'email', maxLength: 254};
  const birthOptions = {type: 'date', max: calendarDate(new Date())};
  const renewUrl = '/member-intake.html';
  let catalog;
  let pageActive = true;

  function element(tag, text = '', className = '') {
    const node = document.createElement(tag);
    if (text) node.textContent = text;
    if (className) node.className = className;
    return node;
  }

  function button(text, {submit = false, primary = false} = {}) {
    const node = element('button', text, primary ? 'campaign-gold' : '');
    node.type = submit ? 'submit' : 'button';
    return node;
  }

  function link(text, href) {
    const node = element('a', text);
    node.href = href;
    return node;
  }

  function status(text = '') {
    const node = element('p', text, 'intake-status');
    node.setAttribute('role', 'status');
    return node;
  }

  function heading(text) {
    const node = element('h2', text, 'renewal-heading');
    node.tabIndex = -1;
    return node;
  }

  function panel(title, className = '') {
    const fieldset = element('fieldset', '', `intake-panel ${className}`.trim());
    fieldset.append(element('legend', title));
    return fieldset;
  }

  function calendarDate(date) {
    return [date.getFullYear(), date.getMonth() + 1, date.getDate()]
      .map(part => String(part).padStart(2, '0')).join('-');
  }

  function field(label, key, value, options = {}) {
    const {choices, type = 'text', multiline, wide, required, maxLength, max, autocomplete, boolean} = options;
    const wrapper = element('label', '', wide ? 'intake-wide' : '');
    const input = element(choices ? 'select' : multiline ? 'textarea' : 'input');
    input.name = key;
    if (choices) {
      const all = [['', 'Select'], ...choices];
      if (value != null && value !== '' && !all.some(([id]) => id === String(value))) all.push([String(value), String(value)]);
      for (const [id, label] of all) {
        const option = element('option', label);
        option.value = id;
        input.append(option);
      }
    } else if (multiline) {
      input.rows = 3;
    } else {
      input.type = type;
    }
    if (maxLength) input.maxLength = maxLength;
    if (max) input.max = max;
    if (autocomplete) input.autocomplete = autocomplete;
    input.required = Boolean(required);
    if (type !== 'file') input.value = value ?? '';
    if (value != null && value !== '') input.dataset.prefilled = '';
    if (boolean) input.dataset.boolean = '';
    wrapper.append(element('span', label), input);
    return wrapper;
  }

  function grid(data, definitions) {
    const node = element('div', '', 'intake-grid');
    node.append(...definitions.map(([label, key, options]) => field(label, key, data[key], options)));
    return node;
  }

  function checkedField(label, key, value, checked = false) {
    const input = element('input');
    input.type = 'checkbox';
    input.name = key;
    input.value = value;
    input.checked = checked;
    const wrapper = element('label', '', 'intake-consent');
    wrapper.append(input, element('span', label));
    return wrapper;
  }

  function values(section) {
    const result = {};
    for (const input of section.querySelectorAll('input[name], select[name], textarea[name]')) {
      if (input.matches(':disabled, [type=file], [type=checkbox]')) continue;
      const value = input.value.trim();
      if (value) result[input.name] = input.hasAttribute('data-boolean') ? value === 'true' : value;
      else if (input.hasAttribute('data-prefilled')) result[input.name] = null;
    }
    return result;
  }

  async function request(action, payload = {}) {
    if (!config?.url || !config.publishableKey) throw Error(unavailable);
    const response = await fetch(`${config.url}/functions/v1/member-renewal`, {
      method: 'POST',
      headers: {'Content-Type': 'application/json', apikey: config.publishableKey},
      body: JSON.stringify({action, payload}),
      cache: 'no-store',
      referrerPolicy: 'no-referrer',
      signal: AbortSignal.timeout(25000)
    });
    if (!response.ok) {
      const error = Error(unavailable);
      error.status = response.status;
      throw error;
    }
    return response.json();
  }

  function showError(message, text) {
    message.dataset.error = '';
    message.textContent = text;
  }

  async function runAction(control, message, loading, work, failure = () => unavailable) {
    if (control.disabled) return;
    control.disabled = true;
    delete message.dataset.error;
    message.textContent = loading;
    try {
      await work();
    } catch (error) {
      showError(message, error.status === 429 ? 'Wait a few minutes before trying again.' : failure(error));
    } finally {
      control.disabled = false;
    }
  }

  function nameFields(own = false) {
    return [
      ['First name', 'first_name', {required: true, maxLength: 100, autocomplete: own ? 'given-name' : 'off'}],
      ['Middle name (optional)', 'middle_name', {maxLength: 100, autocomplete: own ? 'additional-name' : 'off'}],
      ['Last name', 'last_name', {required: true, maxLength: 100, autocomplete: own ? 'family-name' : 'off'}]
    ];
  }

  function adultPanel(data) {
    const section = panel('You');
    const controls = grid(data, [
      ...nameFields(true),
      ['Birthday', 'birth_date', birthOptions],
      ['Gender', 'gender', {choices: genderChoices}],
      ['Profile photo (optional)', 'photo', {type: 'file'}],
      ['Mobile', 'phone', {...phoneOptions, autocomplete: 'tel'}],
      ['Email', 'email', {...emailOptions, required: true, autocomplete: 'email'}],
      ['Home address', 'home_address', {multiline: true, wide: true, maxLength: 500, autocomplete: 'street-address'}],
      ['Contact preference', 'contact_preference', {choices: [['text', 'Text'], ['email', 'Email'], ['call', 'Call']]}]
    ]);
    const photo = controls.querySelector('[type=file]');
    photo.accept = allowedPhotoTypes.join(',');
    photo.addEventListener('change', () => photo.setCustomValidity(''));
    if (typeof data.photo === 'string' && data.photo.length <= 175000 && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(data.photo)) {
      const preview = element('img', '', 'renewal-photo');
      preview.src = data.photo;
      preview.alt = 'Profile photo on file';
      photo.before(preview);
    }
    section.append(controls, element('p', 'A last-name change will be flagged for staff review.', 'intake-help'));
    return section;
  }

  function spousePanel(context) {
    const section = panel('Spouse');
    const marital = grid(context.household || {}, [
      ['Marital status', 'marital_status', {choices: [['married', 'Married'], ['not_married', 'Not married']]}],
      ['Anniversary', 'anniversary', birthOptions]
    ]);
    const details = grid(context.spouse || {}, [
      ...nameFields().filter(([, key]) => key !== 'middle_name'),
      ['Birthday', 'birth_date', birthOptions],
      ['Email', 'email', emailOptions],
      ['Mobile', 'phone', phoneOptions]
    ]);
    const toggle = button('Add spouse');
    const actions = element('div', '', 'intake-actions');
    actions.append(toggle);
    const hasSpouse = Boolean(context.spouse);
    const reviewNotice = element('p', 'Staff will review removing the spouse link and clearing the shared anniversary on your records.', 'intake-help');
    let editing = hasSpouse;
    const statusField = marital.querySelector('[name=marital_status]');
    const date = marital.querySelector('[name=anniversary]');
    if (hasSpouse && !statusField.value) statusField.value = 'married';
    const endingMarriage = () => hasSpouse && statusField.value === 'not_married';
    const showSpouse = () => editing && statusField.value === 'married';
    function update() {
      details.hidden = !showSpouse();
      for (const input of details.querySelectorAll('input')) input.disabled = details.hidden;
      statusField.setCustomValidity(hasSpouse && !statusField.value ? 'Choose a marital status.' : '');
      toggle.hidden = hasSpouse;
      toggle.textContent = showSpouse() ? 'Remove spouse entry' : 'Add spouse';
      reviewNotice.hidden = !endingMarriage();
      date.closest('label').hidden = statusField.value !== 'married';
      date.disabled = statusField.value !== 'married';
    }
    toggle.addEventListener('click', () => {
      editing = !showSpouse();
      if (editing) statusField.value = 'married';
      update();
      if (editing) details.querySelector('input').focus();
    });
    statusField.addEventListener('change', update);
    update();
    section.append(marital, details, reviewNotice, actions);
    return {section, read() {
      const household = values(marital);
      const result = {household};
      if (endingMarriage()) {
        household.anniversary = null;
        result.spouse = null;
      } else if (showSpouse()) {
        result.spouse = values(details);
      }
      return result;
    }};
  }

  function youthEligible(birthday) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(birthday)) return false;
    const today = new Date();
    const year = today.getFullYear();
    const dateSuffix = calendarDate(today).slice(4);
    const threshold = years => `${year - years}${dateSuffix}`;
    return birthday <= threshold(14) && birthday > threshold(18);
  }

  function childPanel(data, remove) {
    const section = panel('Child', 'renewal-child');
    const details = grid(data, [
      ...nameFields(),
      ['Birthday', 'birth_date', {...birthOptions, required: true}],
      ['Gender', 'gender', {choices: genderChoices}],
      ['Grade', 'grade', {maxLength: 40}],
      ['School', 'school', {maxLength: 150}],
      ['Photo permission', 'photo_permission', {choices: yesNo, boolean: true}],
      ['Allergies (optional)', 'allergies', {multiline: true, maxLength: 1000}],
      ['Medical notes (optional)', 'medical_notes', {multiline: true, maxLength: 2000}]
    ]);
    section.append(details, element('p', 'Kids ministry and pastoral staff use allergies and medical notes to care for your child.', 'intake-help'));
    if (data.person_id) section.dataset.personId = data.person_id;
    else {
      const removeButton = button('Remove child');
      removeButton.addEventListener('click', remove);
      section.append(removeButton);
    }

    const account = element('div', '', 'renewal-youth');
    const date = details.querySelector('[name=birth_date]');
    if (data.account_status === 'existing' || data.account_status === 'pending') {
      account.append(element('p', data.account_status === 'existing' ? 'This child has an individual account.' : 'This child has an outstanding account invitation.'));
    } else {
      const send = checkedField('Request an individual account invitation for this child', 'account_requested', 'true');
      const acknowledgment = checkedField('I understand and accept the parental communication access condition.', 'account_disclosure_accepted', 'true');
      const email = field('Child’s own email address', 'email', data.email, {...emailOptions, required: true, autocomplete: 'off'});
      const accountFields = element('div', '', 'renewal-youth-fields');
      accountFields.append(email, element('p', parentalDisclosure), acknowledgment);
      account.append(send, accountFields);
      const sendInput = send.querySelector('input');
      const emailInput = email.querySelector('input');
      const acknowledgmentInput = acknowledgment.querySelector('input');
      acknowledgmentInput.required = true;
      function updateAccount() {
        account.hidden = !youthEligible(date.value);
        sendInput.disabled = account.hidden;
        accountFields.hidden = account.hidden || !sendInput.checked;
        emailInput.disabled = acknowledgmentInput.disabled = accountFields.hidden;
      }
      date.addEventListener('input', updateAccount);
      date.addEventListener('change', updateAccount);
      sendInput.addEventListener('change', updateAccount);
      updateAccount();
    }
    section.append(account);
    return section;
  }

  function childrenPanel(children) {
    const section = panel('Children');
    const roster = element('div', '', 'intake-children');
    const add = button('Add child');
    section.append(roster, add);
    function updateLimit() { add.disabled = roster.children.length >= maxChildren; }
    function append(data) {
      const child = childPanel(data, () => {
        child.remove();
        updateLimit();
        add.focus();
      });
      roster.append(child);
      updateLimit();
      return child;
    }
    children.forEach(append);
    add.addEventListener('click', () => append({}).querySelector('input').focus());
    return {section, read() {
      return Array.from(roster.children, child => {
        const data = values(child);
        if (child.dataset.personId) data.person_id = child.dataset.personId;
        if (child.querySelector('[name=account_requested]:checked:enabled')) {
          data.account_requested = true;
          data.account_disclosure_accepted = Boolean(child.querySelector('[name=account_disclosure_accepted]:checked:enabled'));
        }
        return data;
      });
    }};
  }

  function churchPanel(data) {
    const section = panel('Church life');
    section.append(grid(data, [
      ['Membership status', 'membership_status', {choices: [['member', 'Member'], ['attending', 'Attending'], ['new', 'New member'], ['inactive', 'Inactive']]}],
      ['Membership date', 'membership_date', birthOptions],
      ['Salvation date (optional)', 'salvation_date', birthOptions],
      ['Baptism date (optional)', 'baptism_date', birthOptions],
      ['How long have you attended?', 'attending_since_or_duration', {maxLength: 100}],
      ['Previous church (optional)', 'previous_church', {maxLength: 150}]
    ]));
    return section;
  }

  function tagsPanel(options, context) {
    const section = panel('Serve teams and groups');
    if (!options.length) {
      section.append(element('p', 'There are no serve teams or groups available to select.', 'intake-help'));
      return {section, read: () => ({})};
    }
    const groups = element('div', '', 'renewal-tag-groups');
    for (const [title, key] of [['I serve on', 'serve_tags'], ["I'm interested in", 'interest_tags']]) {
      const group = panel(title, 'renewal-tags');
      const selected = new Set(context[key] || []);
      group.append(...options.map(({id, name}) => checkedField(name, key, id, selected.has(id))));
      groups.append(group);
    }
    section.append(groups);
    return {section, read() {
      const selections = key => Array.from(section.querySelectorAll(`[name=${key}]:checked`), control => control.value);
      return {serve_tags: selections('serve_tags'), interest_tags: selections('interest_tags')};
    }};
  }

  function carePanel(data) {
    const section = panel('Communication and care');
    section.append(grid(data, [
      ['Receive the church newsletter?', 'newsletter_preference', {choices: yesNo, boolean: true}],
      ['What ministry updates would you like to receive?', 'ministry_preferences', {multiline: true, maxLength: 500}],
      ['Prayer request (optional)', 'prayer_request', {wide: true, multiline: true, maxLength: 2000}],
      ['Emergency contact name', 'emergency_name', {maxLength: 150}],
      ['Emergency contact mobile', 'emergency_phone', phoneOptions]
    ]));
    return section;
  }

  async function encodedPhoto(input) {
    const file = input.files[0];
    if (!file) return null;
    if (!allowedPhotoTypes.includes(file.type) || file.size > 15 * 1024 * 1024) throw Error('Choose a JPEG, PNG or WebP image under 15 MB.');
    let image;
    try {
      image = await createImageBitmap(file);
      const canvas = element('canvas');
      const scale = Math.min(1, 480 / Math.max(image.width, image.height));
      canvas.width = Math.max(1, Math.round(image.width * scale));
      canvas.height = Math.max(1, Math.round(image.height * scale));
      const drawing = canvas.getContext('2d');
      drawing.fillStyle = '#fff';
      drawing.fillRect(0, 0, canvas.width, canvas.height);
      drawing.drawImage(image, 0, 0, canvas.width, canvas.height);
      for (const quality of [0.84, 0.65, 0.48]) {
        const url = canvas.toDataURL('image/jpeg', quality);
        if (url.startsWith('data:image/jpeg;base64,') && url.length <= photoMaxEncoded) return url;
      }
    } catch {
      throw Error('Choose a readable JPEG, PNG or WebP image.');
    } finally {
      image?.close();
    }
    throw Error('Choose a smaller profile photo.');
  }

  function result(title, text) {
    const container = element('section', '', 'intake-panel renewal-start');
    const hasTitle = heading(title);
    container.append(hasTitle, element('p', text), link('Return to member intake', renewUrl));
    mount.replaceChildren(container);
    hasTitle.focus();
  }

  async function loadForm(context = {}, lookupToken = '') {
    if (!catalog) catalog = await request('catalog');
    if (pageActive) renderForm(context, lookupToken);
  }

  function renderForm(context, lookupToken) {
    const title = heading(lookupToken ? 'Confirm or update your information' : 'Enter your information');
    const form = element('form', '', 'intake-form');
    form.method = 'post';
    const primary = adultPanel(context.primary || {});
    const canManage = context.can_manage !== false;
    const spouse = canManage ? spousePanel(context) : null;
    const children = canManage ? childrenPanel(context.children || []) : null;
    const church = churchPanel(context.primary || {});
    const tags = tagsPanel(catalog.options || [], context);
    const care = carePanel(context.primary || {});
    const confirm = panel('Confirm');
    const submit = button('Send confirmation email', {submit: true, primary: true});
    const message = status();
    const actions = element('div', '', 'intake-actions');
    actions.append(submit, link('Start over', renewUrl));
    confirm.append(element('p', lookupToken ? 'We’ll send confirmation to the email address already on file. Church staff will review your confirmed updates.' : 'We’ll send confirmation to your email address. Church staff will review your confirmed information.'), actions, message);
    form.append(primary);
    if (canManage) form.append(spouse.section, children.section);
    form.append(church, tags.section, care, confirm);
    const photoInput = primary.querySelector('[type=file]');
    let lastPayload;
    let requestId;
    form.addEventListener('submit', event => {
      event.preventDefault();
      if (!form.reportValidity()) return;
      runAction(submit, message, 'Submitting your information…', async () => {
        const {prayer_request, ...preferences} = values(care);
        const payload = {
          primary: {...values(primary), ...values(church), ...preferences},
          ...tags.read()
        };
        if (canManage) Object.assign(payload, spouse.read(), {children: children.read()});
        if (lookupToken) payload.lookup_token = lookupToken;
        if (prayer_request) payload.prayer_request = prayer_request;
        try {
          const photo = await encodedPhoto(photoInput);
          if (photo) payload.primary.photo = photo;
        } catch (error) {
          photoInput.setCustomValidity(error.message);
          photoInput.reportValidity();
          message.textContent = '';
          return;
        }
        const snapshot = JSON.stringify(payload);
        if (snapshot !== lastPayload) {
          requestId = crypto.randomUUID();
          lastPayload = snapshot;
        }
        const response = await request('submit', {...payload, request_id: requestId});
        if (response.accepted !== true) throw Error(unavailable);
        if (form.isConnected) result('Check your email', 'Open the confirmation link and confirm your submission. Staff can review your information after you confirm.');
      }, error => [400, 409, 422].includes(error.status) ? 'Review your answers or contact the church office for help matching your household.' : unavailable);
    });
    mount.replaceChildren(title, form);
    title.focus();
  }

  function renderLookup() {
    const form = element('form', '', 'intake-panel renewal-start');
    form.method = 'post';
    const find = heading('Find your record');
    const fields = grid({}, [['Email or mobile on file', 'identifier', {required: true, maxLength: 254}]]);
    const identifier = fields.querySelector('input');
    identifier.addEventListener('input', () => identifier.setCustomValidity(''));
    const submit = button('Find my record', {submit: true, primary: true});
    const message = status();
    const actions = element('div', '', 'intake-actions');
    let lastIdentifier;
    let requestId;
    actions.append(submit);
    form.append(find, element('p', 'Enter the email or mobile number you gave Champion Life. If we find a match, we’ll email a secure link to your information.'), fields, actions, message, link('Join your household with an invitation', '/family-hub.html?invite=adult'));
    mount.replaceChildren(form);
    form.addEventListener('submit', event => {
      event.preventDefault();
      if (!form.reportValidity()) return;
      const value = identifier.value.trim();
      const email = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
      const phone = /^\+?[\d().\s-]+$/.test(value) && /^\d{7,15}$/.test(value.replace(/\D/g, ''));
      if (!email && !phone) {
        identifier.setCustomValidity('Enter a valid email address or mobile number.');
        identifier.reportValidity();
        return;
      }
      runAction(submit, message, 'Checking…', async () => {
        if (value !== lastIdentifier) {
          requestId = crypto.randomUUID();
          lastIdentifier = value;
        }
        const response = await request('find', {identifier: value, request_id: requestId});
        if (response.accepted !== true) throw Error(unavailable);
        if (form.isConnected) renderAfterLookup(value);
      }, error => error.status === 400 ? 'Enter a valid email address or mobile number.' : unavailable);
    });
  }

  function renderAfterLookup(identifier) {
    const container = element('section', '', 'intake-panel renewal-start');
    const title = heading('Check your email');
    const actions = element('div', '', 'intake-actions');
    const start = button('Continue with a blank form', {primary: true});
    const message = status();
    actions.append(start, link('Try a different email or mobile', renewUrl));
    container.append(title, element('p', 'If there’s a match, a secure link is on its way to the email we have on file. If you’re entering your details for the first time, continue with a blank form.'), actions, message);
    start.addEventListener('click', () => runAction(start, message, 'Loading the form…', () => {
      const key = identifier.includes('@') ? 'email' : 'phone';
      return loadForm({primary: {[key]: identifier}});
    }));
    mount.replaceChildren(container);
    title.focus();
  }

  function renderEmailAction(action, token) {
    const shouldConfirm = action === 'confirm';
    const panel = element('section', '', 'intake-panel renewal-start');
    const title = heading(shouldConfirm ? 'Confirm your submission' : 'Open your member information');
    const proceed = button(shouldConfirm ? 'Confirm my submission' : 'Open my information', {primary: true});
    const message = status();
    const actions = element('div', '', 'intake-actions');
    actions.append(proceed, link('Return to member intake', renewUrl));
    panel.append(title, actions, message);
    mount.replaceChildren(panel);
    proceed.addEventListener('click', () => runAction(proceed, message, shouldConfirm ? 'Confirming…' : 'Opening your information…', async () => {
      if (shouldConfirm) {
        const response = await request(action, {token});
        if (response.accepted !== true) throw Error(unavailable);
        if (panel.isConnected) result('Submission confirmed', 'Your information is ready for staff review.');
      } else {
        if (!catalog) catalog = await request('catalog');
        const context = await request(action, {token});
        if (context.accepted !== true) throw Object.assign(Error(unavailable), {status: 410});
        if (panel.isConnected) renderForm(context, context.token || token);
      }
    }, error => [400, 403, 404, 409, 410, 422].includes(error.status)
      ? 'This email link is invalid or expired. Return to member intake to start again.' : unavailable));
  }

  function start() {
    if (!config?.url || !config.publishableKey) {
      mount.replaceChildren(status(unavailable));
      return;
    }
    const url = new URL(location.href);
    const fragment = new URLSearchParams(url.hash.slice(1));
    for (const [key, action] of [['confirm', 'confirm'], ['lookup', 'prefill']]) {
      const token = fragment.get(key) || url.searchParams.get(key);
      if (!token) continue;
      history.replaceState(null, '', renewUrl);
      renderEmailAction(action, token);
      return;
    }
    renderLookup();
  }

  window.addEventListener('pagehide', () => {
    pageActive = false;
    mount.replaceChildren();
  });
  window.addEventListener('pageshow', event => {
    pageActive = true;
    if (event.persisted) start();
  });
  start();
})();
