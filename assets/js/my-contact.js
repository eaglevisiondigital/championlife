(() => {
  'use strict';

  const fields = [
    ['first_name', 'First name', 'given-name', 100],
    ['last_name', 'Last name', 'family-name', 100],
    ['email', 'Contact email', 'email', 254, 'email'],
    ['phone', 'Phone', 'tel', 40, 'tel'],
    ['street', 'Street address', 'address-line1', 240],
    ['city', 'City', 'address-level2', 100],
    ['state', 'State or province', 'address-level1', 100],
    ['zip', 'ZIP or postal code', 'postal-code', 20],
    ['birthday', 'Birthday', 'bday', null, 'date']
  ];

  function node(tag, text) {
    const item = document.createElement(tag);
    if (text) item.textContent = text;
    return item;
  }

  function button(userId, slug) {
    const edit = node('button', 'Edit my contact information');
    edit.type = 'button';
    edit.className = 'my-contact-open';
    edit.setAttribute('aria-haspopup', 'dialog');
    edit.onclick = () => open(edit, userId, slug);
    return edit;
  }

  function open(edit, userId, slug) {
    const auth = window.ChampionLifeAuth;
    if (!userId || !slug || !edit.isConnected) return;
    const dialog = node('dialog');
    dialog.className = 'my-contact';
    dialog.setAttribute('aria-labelledby', 'my-contact-title');
    const heading = node('h2', 'My contact information');
    heading.id = 'my-contact-title';
    const message = node('p');
    message.setAttribute('role', 'status');
    const form = node('form');
    const grid = node('fieldset');
    const actions = node('div');
    const save = node('button', 'Save changes');
    const close = node('button', 'Close');
    const reload = node('button', 'Reload contact');
    close.type = reload.type = 'button';
    save.type = 'submit';
    close.onclick = () => dialog.close();
    actions.append(message, save, reload, close);
    form.append(grid, actions);
    dialog.append(heading, node('p', 'Your sign-in email stays the same.'), form);
    document.body.append(dialog);
    dialog.showModal();
    const retire = () => dialog.close();
    const listener = auth.client.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_OUT' || (session?.user && session.user.id !== userId)) retire();
    });
    window.addEventListener('pagehide', retire);
    dialog.onclose = () => {
      window.removeEventListener('pagehide', retire);
      listener?.data?.subscription?.unsubscribe();
      dialog.remove();
    };

    let record;
    let pending = false;
    async function current() {
      const session = await auth.getSession();
      if (!dialog.open || !edit.isConnected || session?.user?.id !== userId) {
        retire();
        return false;
      }
      return true;
    }

    function populate() {
      grid.replaceChildren();
      for (const [key, title, autocomplete, maxLength, type = 'text'] of fields) {
        const label = node('label', title);
        const input = node('input');
        input.type = type;
        input.name = key;
        input.autocomplete = autocomplete;
        input.value = record[key] ?? '';
        input.required = key === 'first_name' || key === 'last_name';
        if (maxLength) input.maxLength = maxLength;
        if (type === 'date') input.max = new Date().toISOString().slice(0, 10);
        if (type === 'tel') {
          input.pattern = '(?=(?:[^0-9]*[0-9]){7,15}[^0-9]*$)\\+?[0-9 .\\(\\)\\-]+';
          input.title = 'Enter a phone number with 7 to 15 digits.';
        }
        label.append(input);
        grid.append(label);
      }
    }

    async function request(changes) {
      if (pending) return;
      pending = true;
      message.textContent = changes ? 'Saving your changes…' : 'Loading your contact information…';
      grid.disabled = save.disabled = true;
      reload.hidden = true;
      save.hidden = !record;
      try {
        if (!await current()) return;
        const params = { p_slug: slug };
        if (changes) Object.assign(params, { p_changes: changes, p_version: record.version });
        const { data, error } = await auth.client.rpc(changes ? 'my_contact_save' : 'my_contact_record', params);
        if (!await current()) return;
        if (error) throw error;
        if (!data?.id || !data.version || (changes && record.id !== data.id)) throw new Error();
        record = data;
        populate();
        save.hidden = false;
        message.textContent = changes ? 'Your contact information was saved.' : '';
      } catch (error) {
        if (error?.code === '42501') {
          grid.replaceChildren();
          save.hidden = true;
          message.textContent = 'Ask the office to check the link between your account and your contact record.';
        } else if (error?.code === '40001') {
          reload.hidden = false;
          save.hidden = true;
          message.textContent = 'Your contact information changed elsewhere. Reload to see the latest details before editing.';
        } else if (error?.code === '55P03') {
          message.textContent = 'A message is on its way. Wait a moment, then save again.';
        } else if (error?.code === '22023' || error?.code === '23514') {
          message.textContent = 'Check your name, contact details and birthday, then try again.';
        } else {
          reload.hidden = false;
          message.textContent = changes ? 'We could not confirm your changes. Reload to check what was saved.' :
            'We could not load your contact information. Please try again.';
        }
      } finally {
        pending = false;
        grid.disabled = save.disabled = false;
      }
    }

    form.oninput = () => { if (!pending && !save.hidden) message.textContent = ''; };
    form.onsubmit = event => {
      event.preventDefault();
      if (pending || !record || save.hidden) return;
      const changes = {};
      for (const [key] of fields) {
        const value = form.elements.namedItem(key).value.trim();
        if (value !== (record[key] ?? '')) changes[key] = value;
      }
      if (Object.keys(changes).length) void request(changes);
      else message.textContent = 'Your contact information is up to date.';
    };
    reload.onclick = () => request();
    void request();
  }

  window.MyContact = { button };
})();
