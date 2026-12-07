(() => {
  'use strict';

  const dateTime = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });

  function element(tag, text) {
    const node = document.createElement(tag);
    if (text != null) node.textContent = text;
    return node;
  }

  function textarea(name, caption, value, maxLength) {
    const field = element('textarea');
    field.name = name;
    field.rows = 3;
    field.maxLength = maxLength;
    field.value = value ?? '';
    const label = element('label', caption);
    label.append(field);
    return label;
  }

  function checkbox(name, caption, checked) {
    const field = element('input');
    field.type = 'checkbox';
    field.name = name;
    field.checked = checked;
    const label = element('label');
    label.className = 'classroom-family-checkbox';
    label.append(field, document.createTextNode(caption));
    return label;
  }

  function allergyFields(participant) {
    const fields = element('fieldset');
    fields.className = 'classroom-family-allergy-fields';
    const confirmed = element('p', 'Allergies have not yet been confirmed.');
    if (participant.allergy_confirmed_at) {
      const stamp = element('time', dateTime.format(new Date(participant.allergy_confirmed_at)));
      stamp.dateTime = participant.allergy_confirmed_at;
      confirmed.replaceChildren('Allergies last confirmed ', stamp, '.');
    }
    fields.append(
      element('legend', 'Allergy information'),
      textarea('allergies', 'Allergies, one per line', participant.allergies.join('\n'), 2029),
      textarea('emergency_note', 'Emergency note', participant.emergency_note, 2000),
      checkbox('own_treats', 'Brings their own treats from home', participant.own_treats),
      confirmed,
      checkbox('confirm_allergies', 'I confirm the allergy information is current', false)
    );
    return fields;
  }

  function allergyPayload(fields) {
    return {
      allergies: fields.get('allergies').split(/\r?\n/).map(value => value.trim()).filter(Boolean),
      emergency_note: fields.get('emergency_note'),
      own_treats: fields.has('own_treats'),
      confirm_allergies: fields.has('confirm_allergies')
    };
  }

  function openEditor(details) {
    if (!details) return;
    details.open = true;
    details.querySelector('[name="allergies"]')?.focus();
  }

  function reviewPrompt(participant, { confirm, edit, statusMessage }) {
    const prompt = element('div');
    prompt.className = 'classroom-family-allergy-review';
    const message = element('p', `Please confirm ${participant.first_name}’s allergy information is current.`);
    message.className = 'family-warning';
    const actions = element('div');
    actions.className = 'classroom-family-allergy-actions';
    const confirmButton = element('button', 'Confirm');
    const editButton = element('button', 'Edit');
    confirmButton.type = editButton.type = 'button';
    const feedback = element('p');
    feedback.setAttribute('role', 'status');
    actions.append(confirmButton, editButton);
    prompt.append(message, actions, feedback);
    editButton.addEventListener('click', edit);
    confirmButton.addEventListener('click', async () => {
      confirmButton.disabled = editButton.disabled = true;
      feedback.textContent = 'Confirming allergy information…';
      try {
        await confirm();
      } catch (error) {
        feedback.textContent = statusMessage(error, 'Allergy information could not be confirmed.');
      } finally {
        confirmButton.disabled = editButton.disabled = false;
      }
    });
    return prompt;
  }

  window.ClassroomCheckinProfile = { allergyFields, allergyPayload, openEditor, reviewPrompt };
})();
