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

  const careColors = {
    red: 'Severe allergy',
    yellow: 'Prefer to avoid',
    green: 'Snack preference',
    blue: 'Medical condition'
  };

  function careEditor(name, call, showColors = false) {
    const section = element('details');
    section.append(element('summary', 'Photo and care · ' + name));
    const photo = element('img');
    photo.alt = name + ' profile photo';
    photo.width = photo.height = 80;
    photo.hidden = true;
    const feedback = element('p');
    feedback.setAttribute('role', 'status');
    const controls = element('div');
    const squares = new Map();
    if (showColors) {
      for (const [color, meaning] of Object.entries(careColors)) {
        const check = element('input');
        check.type = 'checkbox';
        const label = element('label', color.toUpperCase() + ' · ' + meaning);
        label.prepend(check);
        controls.append(label);
        squares.set(color, check);
      }
      const save = element('button', 'Save care colors');
      save.type = 'button';
      save.addEventListener('click', () => void perform(async () => {
        const colors = [...squares].filter(([, check]) => check.checked).map(([color]) => color);
        await call('colors', { colors });
        section.dispatchEvent(new CustomEvent('care-saved', { detail: colors }));
        feedback.textContent = 'Care colors saved.';
      }));
      controls.append(save);
    }
    let busy = false;
    async function perform(operation) {
      if (busy) return;
      busy = true;
      const fields = controls.querySelectorAll('button,input');
      fields.forEach(field => { field.disabled = true; });
      try { await operation(); }
      catch (error) { feedback.textContent = error?.message || 'Profile update failed.'; }
      finally {
        busy = false;
        fields.forEach(field => { field.disabled = false; });
      }
    }
    function show(photoData) {
      photo.hidden = !photoData;
      if (photoData) photo.src = 'data:image/jpeg;base64,' + photoData;
      else photo.removeAttribute('src');
    }
    for (const camera of [false, true]) {
      const upload = element('input');
      upload.type = 'file';
      upload.accept = 'image/*';
      if (camera) upload.setAttribute('capture', 'environment');
      const label = element('label', camera ? 'Take photo' : 'Upload photo');
      label.append(upload);
      controls.append(label);
      upload.addEventListener('change', () => void perform(async () => {
        const file = upload.files?.[0];
        if (!file) return;
        if (file.size > 20 * 1024 * 1024) throw new Error('Choose a photo under 20 MiB.');
        const image = await createImageBitmap(file);
        const canvas = document.createElement('canvas');
        const scale = Math.min(1, 360 / Math.max(image.width, image.height));
        canvas.width = Math.max(1, Math.round(image.width * scale));
        canvas.height = Math.max(1, Math.round(image.height * scale));
        canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
        image.close();
        const data = canvas.toDataURL('image/jpeg', 0.8).split(',')[1];
        await call('photo', { photo: data });
        show(data);
        feedback.textContent = 'Photo saved.';
        upload.value = '';
      }));
    }
    section.addEventListener('toggle', () => {
      if (section.open) void perform(async () => {
        const profile = await call('profile', {});
        show(profile.photo);
        for (const [color, check] of squares) check.checked = profile.colors?.includes(color) || false;
      });
    });
    section.append(photo, controls, feedback);
    return section;
  }

  function ageLabel(birthday) {
    if (!birthday) return '';
    const [year, month, day] = birthday.split('-').map(Number);
    const now = new Date();
    const age = now.getFullYear() - year - Number(now.getMonth() + 1 < month ||
      (now.getMonth() + 1 === month && now.getDate() < day));
    return age >= 0 ? 'Age ' + age : '';
  }

  window.ClassroomCheckinProfile = { ageLabel, allergyFields, allergyPayload, openEditor, reviewPrompt, careEditor, careColors };
})();
