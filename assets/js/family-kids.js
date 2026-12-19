(() => {
  'use strict';

  const root = document.getElementById('family-kids');
  // Only production and opted-in previews include this section. Blocked previews have no config.
  if (!root || !window.CHAMPION_LIFE_SUPABASE) return;
  const engine = window.FamilyKidsGames;
  const day = 86400000;
  const date = value => Date.parse(value + 'T00:00:00Z');
  const shortDate = new Intl.DateTimeFormat('en-US', {month: 'short', day: 'numeric', timeZone: 'UTC'});
  const icons = {
    book: 'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14',
    star: 'm12 2 3.1 6.4 7.1 1-5.1 5 .9 7-6-3.3-6 3.3.9-7-5.1-5 7.1-1Z',
    home: 'M3 11 12 3l9 8v10h-6v-7H9v7H3Z',
    note: 'M9 18V5l12-2v13M9 9l12-2M9 18a3.5 3 0 1 1-7 0 3.5 3 0 1 1 7 0M21 16a3.5 3 0 1 1-7 0 3.5 3 0 1 1 7 0',
    puzzle: 'M4 4h5a3 3 0 1 1 6 0h5v6a3 3 0 1 0 0 6v5h-6a3 3 0 1 0-6 0H4v-6a3 3 0 1 1 0-6Z',
    play: 'M7 4v16l13-8Z',
    arrow: 'M6 18 18 6M6 6h12v12'
  };
  let timer;
  let editor;
  // Keep unsaved input in memory across a brief app switch (e.g. to copy a
  // playlist). Never persist lesson drafts or credentials to browser storage.
  function detachEditor(preserve) {
    if (!editor) return;
    if (!preserve || editor.node.inert || !editor.node.querySelector('form')) {
      editor = null;
      return;
    }
    if (editor.node.isConnected) editor.scroll = window.scrollY;
  }
  function el(tag, text, cls) {
    const n = document.createElement(tag);
    if (text != null) n.textContent = text;
    if (cls) n.className = cls;
    return n;
  }
  function icon(name) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    const path = document.createElementNS(svg.namespaceURI, 'path');
    path.setAttribute('d', icons[name]);
    svg.append(path);
    return svg;
  }
  function label(text, symbol, tag = 'h3') {
    const title = el(tag, text, 'fk-label');
    title.prepend(icon(symbol));
    return title;
  }
  function button(text, action) {
    const btn = el('button', text);
    btn.type = 'button';
    btn.addEventListener('click', action);
    return btn;
  }
  function verse(item) {
    const quote = el('blockquote');
    quote.append(el('p', item.text), el('cite', item.reference + ' · ' + item.translation));
    return quote;
  }
  function card(title, symbol, cls = '') {
    const box = el('section', null, 'fk-panel ' + cls);
    box.append(label(title, symbol));
    return box;
  }
  function clear(preserveEditor = false) {
    clearTimeout(timer);
    detachEditor(preserveEditor);
    root.hidden = true;
    root.removeAttribute('style');
    root.replaceChildren();
  }
  function show(data, request, refresh, userId) {
    const {settings, week, today, slug} = data;
    const {brand_name: brand, color} = settings;
    const logo = slug === 'champion-life' && settings.tier === 'home' && ['lion','crown'].includes(settings.logo)
      ? '/assets/images/champion-kids-logo-' + settings.logo + '-bw.png' : null;
    const view = el('div', null, 'fk-view');
    const heading = el('div', null, 'fk-heading');
    heading.append(el('h2', brand));
    if (data.can_manage) {
      const feedback = el('span');
      feedback.setAttribute('role', 'alert');
      const edit = button('Weekly setup', async () => {
        edit.disabled = true;
        try {
          const managed = await request('manage');
          if (!view.isConnected || !managed.can_manage) return;
          clearTimeout(timer);
          const state = {userId, tenant: managed.organization_id, request};
          window.FamilyKidsStaff.open(root, {
            data: managed, request: (...args) => state.request(...args), games: engine.games, close: refresh
          });
          state.node = root.firstElementChild;
          editor = state;
        } catch (error) {
          feedback.textContent = error.message;
          edit.disabled = false;
        }
      });
      heading.append(feedback, edit);
    }
    view.append(heading);
    if (!week) {
      view.append(el('p', 'There’s no lesson for this week yet.', 'fk-panel'));
    } else {
      const first = date(week.starts_on);
      const index = ((date(today) - first) / day) % week.verses.length;
      const spotlight = el('div', null, 'fk-spotlight');
      const lesson = el('section', null, 'fk-lesson');
      const line = label('This Week', 'book', 'p');
      line.append(el('span', shortDate.format(first) + ' – ' + shortDate.format(first + 6 * day)));
      lesson.append(line);
      const content = el('div', null, 'fk-intro');
      if (logo) {
        const img = el('img');
        img.dataset.kidsLogo = '';
        img.src = logo;
        img.alt = brand;
        content.append(img);
      }
      const copy = el('div');
      copy.append(el('p', week.series + ' · ' + week.unit, 'fk-series'), el('h3', week.title));
      content.append(copy);
      lesson.append(content, el('p', week.summary));
      const daily = card('Victory Verse of the Day', 'star', 'fk-daily');
      daily.append(verse(week.verses[index]));
      spotlight.append(lesson, daily);
      const grid = el('div', null, 'fk-columns');
      const home = card('Take-Home', 'home', 'fk-take-home');
      home.append(el('p', week.recap), el('h4', 'Practice this week’s Victory Verse'), verse(week.verses[0]),
        el('h4', 'Talk about it'));
      const questions = el('ol');
      for (const text of week.questions) questions.append(el('li', text));
      home.append(questions, el('h4', 'Family activity'), el('p', week.activity));
      const side = el('div', null, 'fk-side');
      const music = card('Music', 'note');
      for (const playlist of week.playlists) {
        if (!/^https:\/\/open\.spotify\.com\/playlist\/[A-Za-z0-9]{22}(\?[^#\s]+)?$/.test(playlist.url)) continue;
        const link = el('a', null, 'fk-link');
        link.href = playlist.url;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        const info = el('span', playlist.name);
        info.append(el('small', 'Open playlist on Spotify'));
        link.append(info, icon('arrow'));
        music.append(link);
      }
      const activities = card('Games and Activities', 'puzzle');
      const game = el('div', null, 'fk-play');
      for (const id of week.games) {
        const choice = engine.games.find(entry => entry.id === id);
        if (!choice) continue;
        const launch = button(choice.label, () => {
          grid.hidden = true;
          game.hidden = false;
          engine.play(game, {id, data, logo, close() {
            game.replaceChildren();
            game.hidden = true;
            grid.hidden = false;
            launch.focus();
          }});
        });
        launch.className = 'fk-link';
        launch.append(icon('play'));
        activities.append(launch);
      }
      side.append(music, activities);
      grid.append(home, side);
      game.hidden = true;
      view.append(spotlight, grid, game);
    }
    root.style.setProperty('--kids-color', color);
    root.replaceChildren(view);
    root.hidden = false;
    // Recheck the church calendar at the next date boundary, including DST.
    // A refresh always asks the server for authoritative publication state.
    const calendar = new Intl.DateTimeFormat('en-US', { timeZone: settings.timezone, dateStyle: 'short' });
    const now = Date.now();
    let lo = now, hi = now + day * 2;
    while (hi - lo > 1000) {
      const mid = Math.floor((hi + lo) / 2);
      if (calendar.format(mid) === calendar.format(now)) lo = mid;
      else hi = mid;
    }
    timer = setTimeout(() => { if (view.isConnected) refresh(); }, hi - now + 1000);
  }

  async function load({scope, auth, userId, current, staffOnly, refresh}) {
    if (!scope || !userId || !current()) return false;
    const validSession = async () => current() && (await auth.getSession())?.user?.id === userId && current();
    let tenantId;
    async function request(action, payload = {}) {
      if (!await validSession()) throw new Error('Sign in again to continue.');
      const {data, error} = await auth.client.rpc('family_kids', {
        p_organization: scope, p_action: action, p_payload: payload
      });
      if (!await validSession()) throw new Error('Account changed. Refresh Family Hub.');
      if (error) {
        const message = ['22023','40001'].includes(error.code) ? error.message : 'Kids is unavailable right now. Refresh to try again.';
        throw Object.assign(new Error(message), {code: error.code});
      }
      if (!data?.organization_id || (scope !== data.slug && scope !== data.organization_id) ||
          (tenantId && tenantId !== data.organization_id)) throw new Error('Church access changed. Refresh Family Hub.');
      tenantId = data.organization_id;
      return data;
    }
    try {
      const data = await request('current');
      if (!current() || (staffOnly && !data.can_manage)) return false;
      const status = document.getElementById('family-status');
      if (status.textContent === 'Checking your account…') status.textContent = '';
      const organization = document.getElementById('family-organization-name');
      if (!organization.hidden) organization.textContent = data.name;
      if (editor && data.can_manage && editor.userId === userId && editor.tenant === tenantId) {
        editor.request = request;
        root.replaceChildren(editor.node);
        root.hidden = false;
        window.scrollTo(0, editor.scroll);
      } else {
        editor = null;
        show(data, request, refresh, userId);
      }
      return true;
    } catch (error) {
      if (current()) editor = null;
      if (current() && !staffOnly && error.code !== '42501') {
        root.replaceChildren(el('p', 'Kids is unavailable right now. Refresh to try again.'));
        root.hidden = false;
      }
      return false;
    }
  }
  async function resolve(auth, scope, userId) {
    const {data, error} = await auth.client.rpc('family_kids', {p_organization: scope});
    if (error || !data || (data.slug !== scope && data.organization_id !== scope) ||
        (await auth.getSession())?.user?.id !== userId) return null;
    return {name: data.name, slug: data.slug, id: data.organization_id};
  }
  window.FamilyKids = {load, clear, resolve};
})();
