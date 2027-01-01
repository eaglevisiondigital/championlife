(() => {
  'use strict';

  const form = document.getElementById('connection-card-form');
  const { visitNumber, firstName, lastName, spouseName, attendedClassToday } = form.elements;
  const children = document.getElementById('connection-card-children');
  const childTemplate = document.getElementById('connection-card-child-template');
  const addChild = document.getElementById('connection-card-add-child');
  const button = form.querySelector('button[type="submit"]');
  const errorMessage = document.getElementById('connection-card-error');
  const confirmation = document.getElementById('connection-card-confirmation');
  const retryMessage = 'We could not confirm your submission. Please try again.';
  const profileFields = ['firstName', 'lastName', 'email', 'phone', 'street', 'city', 'state', 'zip', 'gender', 'localArea'];
  const prefilled = new Map();
  const edited = new Set();
  let lastSubmission;
  let prefillRequest;

  function updateChildControls() {
    Array.from(children.children).forEach((row, index) => {
      row.setAttribute('aria-label', `Child ${index + 1}`);
      const remove = row.querySelector('button');
      remove.setAttribute('aria-label', `Remove child ${index + 1}`);
      remove.hidden = children.childElementCount === 1;
    });
    addChild.disabled = children.childElementCount >= 20;
  }

  function appendChildRow() {
    const row = childTemplate.content.firstElementChild.cloneNode(true);
    row.querySelector('button').addEventListener('click', () => {
      const next = row.nextElementSibling?.querySelector('input') || addChild;
      row.remove();
      updateChildControls();
      next.focus();
    });
    children.append(row);
    updateChildControls();
    return row.querySelector('input');
  }

  appendChildRow();
  addChild.addEventListener('click', () => appendChildRow().focus());

  function updateVisitFields() {
    const firstVisit = visitNumber.value === '1';
    firstName.required = firstVisit;
    lastName.required = firstVisit;
    spouseName.disabled = firstVisit;
    spouseName.closest('label').hidden = firstVisit;
  }

  updateVisitFields();
  form.addEventListener('input', (event) => {
    if (profileFields.includes(event.target.name)) edited.add(event.target);
  });

  visitNumber.addEventListener('change', async () => {
    prefillRequest?.abort();
    updateVisitFields();
    if (visitNumber.value === '1') {
      for (const [field, value] of prefilled) {
        if (!edited.has(field) && field.value === value) field.value = '';
      }
      prefilled.clear();
      return;
    }

    // The server can prefill details only when this browser has its return cookie.
    const request = new AbortController();
    prefillRequest = request;
    try {
      const response = await fetch(form.action, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'prefill' }),
        signal: AbortSignal.any([request.signal, AbortSignal.timeout(10000)]),
        cache: 'no-store',
      });
      const result = await response.json();
      if (!response.ok || result?.ok !== true || !result.details || request.signal.aborted || button.disabled) return;

      for (const name of profileFields) {
        const field = form.elements.namedItem(name);
        const value = result.details[name];
        if (!edited.has(field) && !field.value && typeof value === 'string' && value) {
          field.value = value;
          prefilled.set(field, field.value);
        }
      }
    } catch {
      // Returning guests can continue with an empty form when prefill is unavailable.
    }
  });

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (button.disabled) return;
    prefillRequest?.abort();

    const fields = new FormData(form);
    fields.delete('childFirstName');
    fields.delete('childAge');
    const answers = Object.fromEntries(fields);
    answers.visitNumber = Number(answers.visitNumber);
    answers.interests = fields.getAll('interests');
    answers.attendedClassToday = attendedClassToday.checked;
    answers.kids = [];
    for (const row of children.children) {
      const name = row.querySelector('[name="childFirstName"]');
      const age = row.querySelector('[name="childAge"]');
      if (!name.value.trim() && !age.value) continue;
      if (!name.value.trim() || !age.value) {
        const missing = name.value.trim() ? age : name;
        missing.setCustomValidity('Enter both a first name and an age, or leave both fields blank.');
        missing.reportValidity();
        missing.setCustomValidity('');
        return;
      }
      answers.kids.push({ firstName: name.value.trim(), age: age.valueAsNumber });
    }
    if (answers.visitNumber > 1) {
      answers.spouseName = spouseName.value.trim();
      for (const name of profileFields) {
        const field = form.elements.namedItem(name);
        if (!answers[name] || answers[name] === prefilled.get(field)) delete answers[name];
      }
    }
    const serialized = JSON.stringify(answers);

    button.disabled = true;
    button.textContent = 'Submitting…';
    form.setAttribute('aria-busy', 'true');
    errorMessage.hidden = true;

    let message = retryMessage;
    try {
      if (lastSubmission?.serialized !== serialized) {
        lastSubmission = { serialized, requestId: crypto.randomUUID() };
      }

      const response = await fetch(form.action, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...answers, requestId: lastSubmission.requestId }),
        signal: AbortSignal.timeout(20000),
      });
      const result = await response.json();
      if (response.ok && result?.ok === true) {
        if (answers.visitNumber > 1) {
          window.location.assign('/dream-track-access.html');
          return;
        }
        form.reset();
        lastSubmission = undefined;
        form.hidden = true;
        confirmation.hidden = false;
        confirmation.focus({ preventScroll: true });
        confirmation.scrollIntoView({ block: 'center', behavior: 'instant' });
        return;
      }

      if (typeof result?.error?.message === 'string') message = result.error.message;
    } catch {
      // The same request ID is reused when the visitor retries unchanged answers.
    } finally {
      button.disabled = false;
      button.textContent = 'Submit';
      form.removeAttribute('aria-busy');
    }

    errorMessage.hidden = false;
    errorMessage.textContent = message;
  });

  button.disabled = false;
})();
