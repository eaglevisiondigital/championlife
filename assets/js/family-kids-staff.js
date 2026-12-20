(() => {
  'use strict';

  const el = (tag, text, className) => {
    const node = document.createElement(tag);
    if (text != null) node.textContent = text;
    if (className) node.className = className;
    return node;
  };
  function group(parent, className = 'fks-grid') {
    const box = el('div', null, className);
    parent.append(box);
    return box;
  }
  function section(form, label, hint) {
    const box = el('fieldset');
    box.append(el('legend', label));
    if (hint) box.append(el('p', hint));
    form.append(box);
    return box;
  }
  function button(parent, label, action, className) {
    const control = el('button', label, className);
    control.type = 'button';
    control.addEventListener('click', action);
    parent.append(control);
    return control;
  }
  function field(parent, name, title, value, size, type = 'text') {
    const label = el('label', title);
    const control = el(type === 'textarea' || type === 'select' ? type : 'input');
    control.name = name;
    if (type === 'select') {
      for (const [key, text] of Object.entries(size)) control.add(new Option(text, key));
    } else {
      if (type === 'textarea') control.rows = size > 400 ? 3 : 2;
      else control.type = type;
      if (size) control.maxLength = size;
    }
    control.value = value ?? '';
    label.append(control);
    parent.append(label);
    return control;
  }
  function check(parent, name, caption, value, checked) {
    const label = el('label', null, 'fks-check');
    const input = el('input');
    input.type = 'checkbox';
    input.name = name;
    input.value = value;
    input.checked = !!checked;
    label.append(input, caption);
    parent.append(label);
    return input;
  }
  function invalid(input, message) {
    if (input) input.setAttribute('aria-invalid', 'true');
    throw new Error(message);
  }
  function shift(date, days) {
    const d = new Date(date + 'T00:00:00Z');
    d.setUTCDate(d.getUTCDate() + days);
    return d.toISOString().slice(0, 10);
  }
  const dateFormat = new Intl.DateTimeFormat('en-US', {dateStyle: 'medium', timeZone: 'UTC'});
  const range = date => [date, shift(date, 6)].map(d => dateFormat.format(new Date(d + 'T00:00:00Z'))).join(' – ');

  // The same public, same-origin World English Bible used by Watch. Only an
  // indexed book ID is sent to the server, never staff text or account details.
  async function scripture(file) {
    const response = await fetch('/worship/scripture/' + file + '.json', {
      credentials: 'same-origin', redirect: 'error', referrerPolicy: 'no-referrer'
    });
    if (!response.ok) throw new Error('Could not open the World English Bible. Try again when connected.');
    return response.json();
  }
  async function webVerse(reference) {
    const parts = /^(.+?)\s+(\d{1,3}):(\d{1,3})(?:[-–](\d{1,3}))?$/.exec(reference.trim());
    const hint = 'Enter a book, chapter and verse like John 3:16 or Proverbs 3:5–6.';
    if (!parts) throw new Error(hint);
    const index = await scripture('index');
    const name = parts[1].trim().toLowerCase().replace(/^psalm$/, 'psalms');
    const book = index.books.find(b => b.name.toLowerCase() === name || b.id.toLowerCase() === name);
    if (index.id !== 'engwebp' || !book || !/^[A-Z0-9]{3}$/.test(book.id)) throw new Error(hint);
    const data = await scripture(book.id);
    const chapter = data.chapters[Number(parts[2]) - 1];
    const start = Number(parts[3]), end = Number(parts[4] || parts[3]);
    if (data.book !== book.id || !chapter || start < 1 || end < start || end > chapter.length) {
      throw new Error('Check the chapter and verse numbers in ' + book.name + '.');
    }
    const verses = chapter.slice(start - 1, end);
    if (verses.some((entry, i) => entry.verse !== start + i || !entry.text)) throw new Error(hint);
    const text = verses.map(entry => entry.text).join(' ');
    if (text.length > 2000) throw new Error('Choose a shorter passage of up to 2,000 characters.');
    return text;
  }
  const isWEB = name => /^(webp?|world english bible(?:\s*[-–—]\s*protestant edition)?)$/i.test(name.trim());

  // Text from Adventure Club's scriptureScramble.ts and BookOneActivityZone.tsx
  // (e3eae4809fcd38f3c2d93047b9bf5b14068c307f). No app state or artwork.
  const packVerses = [
    {reference: '2 Timothy 1:7', translation: 'KJV',
      text: 'For God hath not given us the spirit of fear; but of power, and of love, and of a sound mind.'},
    {reference: '1 John 4:4', translation: 'KJV',
      text: 'Ye are of God, little children, and have overcome them: because greater is he that is in you, than he that is in the world.'}
  ];
  function kjvVerse(reference, translation) {
    if (!/^(kjv|king james version)$/i.test(translation.trim())) return null;
    return packVerses.find(v => v.reference.toLowerCase() === reference.trim().toLowerCase());
  }
  const missions = [
    {
      title: 'Make a New Friend', instruction: 'Smile, introduce yourself, and show kindness to someone new.',
      sayIt: 'The love of God helps me show kindness.',
      tip: 'Start with a hello. You can ask your parent or guardian to help you practice.'
    },
    {
      title: 'Raise Your Hand', instruction: 'When you know an answer in class, be courageous and participate.',
      sayIt: 'God has given me power, love, and a sound mind.',
      tip: "It's okay to try, even when you are still learning."
    },
    {
      title: 'Pray Out Loud', instruction: 'Talk to God out loud with simple words and confidence.',
      sayIt: 'I can talk to my Father God.',
      tip: "Begin with 'Dear God,' and speak from your heart."
    },
    {
      title: 'Invite a Friend', instruction: "With your family's help, invite a friend to church.",
      sayIt: "I can share God's love with other people.",
      tip: 'Ask your parent or guardian before inviting someone.'
    }
  ];
  function newWeek(data) {
    if (data.settings.pack !== 'dustin') return {};
    const series = 'My Courage Missions';
    const index = data.weeks.filter(week => week.series === series).length % missions.length;
    const mission = missions[index];
    return {
      series, unit: 'Book 1 · Mission ' + (index + 1), title: mission.title, summary: mission.instruction,
      recap: 'The Greater One lives in those who belong to Jesus. His power and love help us live courageously.',
      questions: ['What could make this mission feel hard?', 'How can we practice it together?'],
      activity: mission.tip + '\nSay it together. “' + mission.sayIt + '”',
      verses: packVerses, games: ['scramble', 'puzzle']
    };
  }

  function open(container, {data, request, close, games}) {
    if (!data.can_manage) { container.replaceChildren(); return; }
    const root = el('div', null, 'fk-staff');
    container.replaceChildren(root);
    const heading = el('h2');
    heading.tabIndex = -1;
    const notice = el('p', null, 'fks-notice');
    notice.setAttribute('role', 'status');
    const body = el('div', null, 'fks-body');
    root.append(el('p', data.name + ' · Kids staff', 'fks-org'), heading, notice, body);

    function page(title, message = '') {
      heading.textContent = title;
      notice.textContent = message;
      body.replaceChildren();
      heading.focus();
    }
    function schedule(message) {
      page('Weekly setup', message);
      const actions = group(body, 'fks-actions');
      button(actions, 'New week', () => editWeek(newWeek(data)), 'fks-main');
      button(actions, 'Settings', settings);
      button(actions, 'Back to Kids', close);
      body.append(el('p', 'Weeks run for seven days starting at midnight in ' + data.settings.timezone + '.'));
      if (!data.weeks.length) body.append(el('p', 'Create the first week to share a lesson with families.'));
      const weeks = [...data.weeks].sort((a, b) => b.starts_on.localeCompare(a.starts_on));
      for (const week of weeks) {
        const {starts_on: start, published, title} = week;
        const status = !published ? 'Draft' : start > data.today ? 'Scheduled' :
          shift(start, 6) < data.today ? 'Past' : 'Live';
        const row = group(body, 'fks-week');
        const details = group(row, 'fks-summary');
        details.append(el('strong', title || 'Untitled lesson'), el('span', range(start)));
        row.append(el('strong', status, 'fks-state'));
        button(row, 'Edit week', () => editWeek(week)).setAttribute('aria-label', 'Edit week ' + range(start));
      }
    }

    function editor(title) {
      page(title);
      const form = el('form');
      form.autocomplete = 'off';
      form.addEventListener('submit', event => event.preventDefault());
      const feedback = el('p', null, 'fks-feedback');
      feedback.setAttribute('role', 'alert');
      let dirty = false;
      form.addEventListener('input', () => { dirty = true; feedback.textContent = ''; });
      const cancel = () => {
        if (!dirty || window.confirm('Discard unsaved changes?')) schedule();
      };
      const controls = el('div', null, 'fks-actions');
      body.append(form, feedback, controls);
      async function save(action, payload, message) {
        if (root.inert) return;
        try {
          feedback.textContent = '';
          root.inert = true;
          notice.textContent = 'Saving…';
          form.querySelectorAll('[aria-invalid]').forEach(input => input.removeAttribute('aria-invalid'));
          const values = await payload();
          if (!root.isConnected) return;
          const updated = await request(action, values);
          if (updated.organization_id !== data.organization_id || !updated.can_manage) throw new Error('Access changed. Refresh Family Hub.');
          if (!root.isConnected) return;
          data = updated;
          root.inert = false;
          schedule(message);
        } catch (error) {
          root.inert = false;
          notice.textContent = '';
          feedback.textContent = error.message || 'Changes could not be saved. Please try again.';
          const problem = form.querySelector('[aria-invalid="true"]');
          if (problem) {
            problem.focus();
            problem.setCustomValidity(feedback.textContent);
            problem.reportValidity();
            problem.setCustomValidity('');
            problem.addEventListener('input', () => problem.removeAttribute('aria-invalid'), {once: true});
          }
        }
      }
      return {form, controls, save, cancel};
    }

    function settings() {
      const {form, controls, save, cancel} = editor('Kids settings');
      const info = data.settings;
      const brand = section(form, 'Church branding');
      const name = field(brand, 'brand_name', 'Kids ministry name', info.brand_name, 80);
      name.required = true;
      const row = group(brand);
      const home = data.slug === 'champion-life' && info.tier === 'home';
      const logo = home ? field(row, 'logo', 'Logo', info.logo,
        {lion: 'Lion', crown: 'Crown', none: 'Text only'}, 'select') : null;
      const color = field(row, 'color', 'Brand color', info.color, null, 'color');
      const zones = new Set([info.timezone, 'UTC', ...(Intl.supportedValuesOf?.('timeZone') || [])]);
      const zone = field(brand, 'timezone', 'Church time zone', info.timezone,
        Object.fromEntries([...zones].sort().map(z => [z, z.replaceAll('_', ' ')])), 'select');
      const options = section(form, 'Content', 'These settings do not collect payment.');
      const packs = {own: 'Church content', dustin: 'Dustin Courageous', custom: 'Custom'};
      const tier = field(options, 'tier', 'Plan', info.tier, home ? {home: 'Home church · Free'} :
        {own: 'Church content', dustin: 'Dustin Courageous add-on', custom: 'Fully custom'}, 'select');
      tier.disabled = home;
      const pack = field(options, 'pack', 'Content pack', info.pack, packs, 'select');
      if (!home) {
        pack.disabled = true;
        pack.value = tier.value;
        tier.addEventListener('change', () => { pack.value = tier.value; });
      }
      button(controls, 'Save settings', () => {
        if (form.reportValidity()) save('settings', () => ({
          brand_name: name.value.trim(), color: color.value, logo: logo?.value || 'none',
          timezone: zone.value, tier: tier.value, pack: pack.value
        }), 'Kids settings saved.');
      }, 'fks-main');
      button(controls, 'Cancel', cancel);
    }

    function editWeek(week) {
      const {form, controls, save, cancel} = editor(week.starts_on ? 'Edit week' : 'New week');
      const lesson = section(form, 'This week', 'Save a draft before refreshing or leaving Family Hub.');
      if (!week.starts_on && data.settings.pack === 'dustin') {
        lesson.append(el('p', 'The Dustin Courageous pack filled this week. Review the mission and discussion prompts, then add your class playlist.'));
      }
      const latest = data.weeks.map(w => w.starts_on).sort().at(-1);
      const next = latest && shift(latest, 7) > data.today ? shift(latest, 7) : data.today;
      const start = field(lesson, 'starts_on', 'First day', week.starts_on || next, null, 'date');
      start.required = true;
      start.max = '9999-12-25';
      start.disabled = !!week.starts_on;
      const dates = el('p');
      lesson.append(dates);
      const series = group(lesson);
      field(series, 'series', 'Series', week.series, 120);
      field(series, 'unit', 'Unit', week.unit, 80);
      field(lesson, 'title', 'Lesson title', week.title, 160);
      field(lesson, 'summary', 'Lesson in kid language', week.summary, 2000, 'textarea');

      const takeHome = section(form, 'Take-home');
      field(takeHome, 'recap', 'Lesson recap', week.recap, 6000, 'textarea');
      for (let i = 1; i <= 3; i++) {
        field(takeHome, 'question_' + i, 'Discussion question ' + i + (i === 3 ? ' (optional)' : ''),
          week.questions?.[i - 1], 400, 'textarea');
      }
      field(takeHome, 'activity', 'Family activity', week.activity, 2000, 'textarea');

      // Keep rows in input order, which is also the daily verse rotation.
      function rows(box, label, initial, max, render) {
        const list = group(box, 'fks-list');
        const add = button(box, 'Add ' + label, () => append({}, true));
        const records = new Map();
        let count = 0;
        function append(item, focus) {
          const row = group(list, 'fks-item');
          const record = render(row, item, ++count);
          records.set(row, record);
          const remove = button(row, 'Remove ' + label, () => {
            records.delete(row);
            row.remove();
            add.hidden = false;
            add.focus();
            form.dispatchEvent(new Event('input'));
          }, 'fks-remove');
          remove.setAttribute('aria-label', 'Remove ' + label + ' ' + count);
          add.hidden = records.size >= max;
          if (focus) row.querySelector('input').focus();
        }
        for (const item of initial?.length ? initial : [{}]) append(item);
        return records;
      }

      const verses = section(form, 'Victory verses',
        'Enter 2–7 verses in daily order. Load the World English Bible (WEB) by reference, or paste the exact words from another named translation.');
      const entries = rows(verses, 'verse', week.verses, 7, (parent, item, i) => {
        const row = group(parent);
        const ref = field(row, 'reference_' + i, 'Reference ' + i, item.reference, 100);
        ref.placeholder = 'John 3:16';
        const translation = field(row, 'translation_' + i, 'Translation', item.translation ?? 'WEB', 80);
        const status = el('p');
        status.setAttribute('role', 'status');
        let revision = 0;
        const lookup = button(parent, 'Load WEB verse', async () => {
          const reference = ref.value;
          const initialRevision = revision;
          const kjv = kjvVerse(reference, translation.value);
          const source = kjv ? 'KJV' : 'World English Bible';
          if (text.value && !window.confirm('Replace this text with the ' + source + ' verse?')) return;
          lookup.disabled = true;
          status.textContent = 'Looking up the verse…';
          try {
            const passage = kjv ? kjv.text : await webVerse(reference);
            if (!parent.isConnected || revision !== initialRevision) return;
            text.value = passage;
            translation.value = kjv ? 'KJV' : 'WEB';
            translation.dispatchEvent(new Event('input', {bubbles: true}));
            status.textContent = 'Loaded from the ' + source + '.';
          } catch (error) {
            if (revision === initialRevision) status.textContent = error.message;
          } finally {
            lookup.disabled = false;
          }
        });
        parent.append(status);
        const text = field(parent, 'text_' + i, 'Exact verse text ' + i, item.text, 2000, 'textarea');
        const verified = check(parent, 'confirmed_' + i, 'I checked these exact words against the named translation.', 'yes');
        function update() {
          revision++;
          const kjv = kjvVerse(ref.value, translation.value);
          status.textContent = kjv && kjv.text === text.value.trim() ? 'Matches the supplied KJV verse.' : '';
          lookup.textContent = kjv ? 'Load KJV verse' : 'Load WEB verse';
          verified.checked = false;
          verified.parentElement.hidden = !!kjv || isWEB(translation.value);
        }
        for (const input of [ref, translation, text]) input.addEventListener('input', update);
        update();
        return {ref, translation, text, verified};
      });

      const music = section(form, 'Class playlists', 'In Spotify, choose Share, then Copy link to playlist.');
      const links = rows(music, 'playlist', week.playlists, 8, (row, item, i) => {
        const name = field(row, 'playlist_name_' + i, 'Class name ' + i, item.name, 100);
        const url = field(row, 'playlist_url_' + i, 'Spotify playlist link ' + i, item.url, 500, 'url');
        url.placeholder = 'https://open.spotify.com/playlist/…';
        return {name, url};
      });
      const gameList = section(form, 'Games and activities', 'Choose one or more games for this week.');
      const choices = group(gameList);
      const gameInputs = games.map(game => check(choices, 'games', game.label, game.id, week.games?.includes(game.id)));

      const publish = button(controls, '', () => submit(true), 'fks-main');
      function updateDates() {
        dates.textContent = start.value && start.validity.valid ? range(start.value) + ' · ' + data.settings.timezone : '';
        publish.textContent = week.published ? 'Save changes' : start.value > data.today ? 'Schedule week' : 'Publish week';
      }
      start.addEventListener('input', updateDates);
      updateDates();
      if (week.published) {
        button(controls, 'Unpublish', () => {
          if (window.confirm('Hide this week from families and save your edits as a draft?')) submit(false);
        });
      } else {
        button(controls, 'Save draft', () => submit(false));
      }
      button(controls, 'Cancel', cancel);

      function submit(published) {
        if (!start.value || !start.validity.valid) return start.reportValidity();
        const value = name => form.elements.namedItem(name).value.trim();
        const basics = ['series', 'unit', 'title', 'summary', 'recap', 'activity'];
        const lessonData = Object.fromEntries(basics.map(key => [key, value(key)]));
        const questions = [1, 2, 3].map(i => value('question_' + i)).filter(Boolean);
        const selected = gameInputs.filter(input => input.checked).map(input => input.value);
        if (verses.querySelector('button:disabled')) {
          notice.textContent = 'Finish loading the verse before saving.';
          return;
        }
        save('save', async () => {
          if (published) {
            for (const name of basics) {
              if (!lessonData[name]) invalid(form.elements.namedItem(name), 'Complete this field before publishing.');
            }
            if (questions.length < 2) invalid(form.elements.namedItem('question_2'), 'Enter at least two discussion questions.');
            if (entries.size < 2) invalid(verses.querySelector('input, button'), 'Add at least two verses for daily rotation.');
            if (!links.size) invalid(music.querySelector('button'), 'Add a class playlist.');
            if (!selected.length) invalid(gameInputs[0], 'Choose at least one game.');
          }
          const playlists = [...links.values()].map(({name, url}) => {
            if (published && !name.value.trim()) invalid(name, 'Enter the class name.');
            const link = url.value.trim().split('?')[0].replace(/^https:\/\/open\.spotify\.com\/intl-[a-z]{2}\//, 'https://open.spotify.com/');
            if ((published || url.value.trim()) && !/^https:\/\/open\.spotify\.com\/playlist\/[a-zA-Z0-9]{22}$/.test(link)) {
              invalid(url, 'Paste a Spotify playlist link starting with https://open.spotify.com/playlist/.');
            }
            return {name: name.value.trim(), url: link};
          });
          const passages = [];
          for (const {ref, translation, text, verified} of entries.values()) {
            if (published) {
              if (passages.some(p => p.text.toLowerCase() === text.value.trim().toLowerCase())) {
                invalid(text, 'Choose a different verse for each day in the rotation.');
              }
              if (!ref.value.trim()) invalid(ref, 'Enter the Scripture reference.');
              if (!translation.value.trim()) invalid(translation, 'Name one translation for this passage.');
              if (!text.value.trim()) invalid(text, 'Load or paste the exact verse.');
              const kjv = kjvVerse(ref.value, translation.value);
              if (kjv) {
                if (text.value.trim() !== kjv.text) invalid(text, 'The text differs from KJV. Load the verse again or name the translation you used.');
              } else if (isWEB(translation.value)) {
                let exact;
                try { exact = await webVerse(ref.value); }
                catch (error) { invalid(ref, error.message); }
                if (text.value.trim() !== exact) invalid(text, 'The text differs from WEB. Load the verse again or name the translation you used.');
              } else if (!verified.checked) invalid(verified, 'Check the text against the named translation and confirm.');
            }
            passages.push({reference: ref.value.trim(), translation: translation.value.trim(), text: text.value.trim()});
          }
          return {starts_on: start.value, version: week.version || 0, published, ...lessonData,
            questions, verses: passages, playlists, games: selected};
        }, !published ? 'Draft saved.' : start.value > data.today ? 'Week scheduled.' : 'Week published.');
      }
    }
    schedule();
  }

  window.FamilyKidsStaff = Object.freeze({open});
})();
