(() => {
  'use strict';

  const games = [
    {id: 'scramble', label: 'Scripture Scramble'},
    {id: 'puzzle', label: 'Picture Puzzle'}
  ];

  // Adventure Club practice mechanics, ported from the owner's sources at
  // eaglevisiondigital/dustincourageous@e3eae4809fcd38f3c2d93047b9bf5b14068c307f
  // club-app/src/lib/{scriptureScramble,bookOnePicturePuzzle}.ts
  // The two shuffles share one implementation. All content, images and state
  // belong to the current Family Hub view. No child profile or score is stored.
  const picturePuzzleLevels = {
    explorer: {columns: 3, rows: 2, label: 'Explorer · 6 pieces'},
    adventurer: {columns: 5, rows: 4, label: 'Adventurer · 20 pieces'},
    champion: {columns: 10, rows: 4, label: 'Champion · 40 pieces'}
  };

  function shuffleTileIndices(length, random = Math.random) {
    const indices = Array.from({length}, (_, index) => index);
    for (let index = length - 1; index > 0; index--) {
      const pick = Math.min(index, Math.max(0, Math.floor(random() * (index + 1))));
      [indices[index], indices[pick]] = [indices[pick], indices[index]];
    }
    if (length > 1 && indices.every((value, index) => value === index)) {
      indices.push(indices.shift());
    }
    return indices;
  }

  function scrambleTiles(text, difficulty) {
    const words = text.trim().split(/\s+/);
    if (difficulty === 'words') return words;
    // The Club has hand-divided phrases. For a staff verse, split at natural
    // pauses or a short word limit, retaining spelling, case and punctuation.
    const size = Math.min(difficulty === 'phrases' ? 5 : 3, Math.ceil(words.length / 2));
    const groups = [];
    let start = 0;
    words.forEach((word, i) => {
      const atLimit = i + 1 - start >= size &&
        !(difficulty === 'phrases' && i + 2 === words.length && start > 0);
      if (i + 1 === words.length || atLimit ||
          (difficulty === 'phrases' && i > start && /[.,!?;:]$/.test(word))) {
        groups.push(words.slice(start, i + 1).join(' '));
        start = i + 1;
      }
    });
    return groups;
  }

  function isScriptureScrambleSolved(selected, tiles, target) {
    if (selected.length !== tiles.length || new Set(selected).size !== tiles.length) return false;
    if (selected.some(index => !Number.isInteger(index) || index < 0 || index >= tiles.length)) return false;
    const normalize = value => value.replace(/\s+/g, ' ').trim();
    return normalize(selected.map(index => tiles[index]).join(' ')) === normalize(target);
  }

  function nextScrambleHint(selected, tiles) {
    const wrong = selected.findIndex((tile, i) => tiles[tile] !== tiles[i]);
    if (wrong !== -1) return 'Check tile ' + (wrong + 1) + '. Undo until you can change it.';
    return 'Look for “' + tiles[selected.length] + '” next.';
  }

  function swapPuzzlePieces(order, first, second) {
    const next = [...order];
    [next[first], next[second]] = [next[second], next[first]];
    return next;
  }

  function isPicturePuzzleSolved(order) {
    return order.length > 0 && order.every((piece, index) => piece === index);
  }

  function picturePiecePosition(piece, columns, rows) {
    const col = piece % columns;
    const row = Math.floor(piece / columns);
    return {
      backgroundSize: columns * 100 + '% ' + rows * 100 + '%',
      backgroundPosition: 100 * col / (columns - 1) + '% ' + 100 * row / (rows - 1) + '%'
    };
  }

  function element(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  }

  function action(label, click, className) {
    const control = element('button', className, label);
    control.type = 'button';
    control.addEventListener('click', click);
    return control;
  }

  function choice(parent, name, entries, change) {
    const label = element('label', '', name);
    const select = element('select');
    select.setAttribute('aria-label', name);
    for (const [key, text] of entries) select.add(new Option(text, key));
    select.addEventListener('change', change);
    label.append(select);
    parent.append(label);
    return select;
  }

  function scramble(board, verses, report) {
    const chosen = verses.filter(verse => verse.text?.trim() && verse.reference && verse.translation);
    if (!chosen.length) {
      report('There’s no verse to practice this week.');
      return;
    }
    const options = element('div', 'fkg-options');
    const verse = choice(options, 'Verse', chosen.map((v, i) => [i, v.reference + ' (' + v.translation + ')']), start);
    const difficulty = choice(options, 'Difficulty', [
      ['phrases', 'Easy · phrases'], ['medium', 'Medium · groups'], ['words', 'Hard · words']
    ], start);
    const answer = element('p', 'fkg-answer');
    const bank = element('div', 'fkg-row fkg-tiles');
    const actions = element('div', 'fkg-row');
    const undo = action('Undo', () => {
      const previous = selected.pop();
      update();
      buttons[previous].focus();
    });
    const hint = action('Hint', () => report(nextScrambleHint(selected, tiles)));
    actions.append(undo, hint, action('Start over', start));
    const instructions = element('p', '', 'Pick the tiles in order to build the verse.');
    board.append(options, instructions, answer, bank, actions);

    let target, tiles, buttons, selected;
    function start() {
      target = chosen[Number(verse.value)].text;
      tiles = scrambleTiles(target, difficulty.value);
      selected = [];
      buttons = tiles.map((text, index) => {
        const tile = action(text, () => {
          selected.push(index);
          update();
          // Disabling the selected tile would otherwise drop keyboard focus.
          if (!bank.hidden) (bank.querySelector('button:enabled') || undo).focus({preventScroll: true});
        });
        tile.dataset.tile = index;
        return tile;
      });
      bank.replaceChildren(...shuffleTileIndices(tiles.length).map(i => buttons[i]));
      update();
    }
    function update() {
      const solved = isScriptureScrambleSolved(selected, tiles, target);
      answer.textContent = solved ? target : selected.map(i => tiles[i]).join(' ');
      instructions.hidden = bank.hidden = actions.hidden = solved;
      undo.disabled = !selected.length;
      buttons.forEach((button, i) => { button.disabled = selected.includes(i); });
      if (solved) report('You put the verse in order!', true);
      else if (selected.length === tiles.length) report(nextScrambleHint(selected, tiles));
      else report(selected.length + ' of ' + tiles.length + ' tiles placed.');
    }
    start();
    return start;
  }

  function puzzle(board, logo, report) {
    const options = element('div', 'fkg-options');
    const level = choice(options, 'Difficulty', Object.entries(picturePuzzleLevels)
      .map(([key, setting]) => [key, setting.label]), start);
    const scroller = element('div', 'fkg-scroll');
    const grid = element('div', 'fkg-grid');
    const actions = element('div', 'fkg-row');
    const hint = action('Show numbers', () => {
      const visible = grid.classList.toggle('fkg-numbers');
      hint.textContent = visible ? 'Hide numbers' : 'Show numbers';
    });
    actions.append(hint, action('Start over', start));
    scroller.append(grid);
    const instructions = element('p', '', 'Pick two pieces to swap them. Put the picture back together!');
    board.append(options, instructions, scroller, actions);

    let order, first, pieces, columns, rows;
    function start() {
      ({columns, rows} = picturePuzzleLevels[level.value]);
      first = null;
      order = shuffleTileIndices(columns * rows);
      grid.style.setProperty('--columns', columns);
      grid.style.setProperty('--rows', rows);
      pieces = order.map((_, slot) => {
        const piece = action('', () => {
          if (first === null) first = slot;
          else {
            order = swapPuzzlePieces(order, first, slot);
            first = null;
          }
          update();
        });
        if (logo) piece.style.backgroundImage = 'url("' + logo + '")';
        piece.dataset.slot = slot;
        piece.addEventListener('keydown', event => {
          const delta = {ArrowUp: -columns, ArrowDown: columns, ArrowLeft: -1, ArrowRight: 1}[event.key];
          if (!delta) return;
          event.preventDefault();
          pieces[slot + delta]?.focus();
        });
        return piece;
      });
      grid.replaceChildren(...pieces);
      scroller.scrollLeft = 0;
      update();
    }
    function update() {
      const solved = isPicturePuzzleSolved(order);
      instructions.hidden = actions.hidden = solved;
      pieces.forEach((button, slot) => {
        const piece = order[slot];
        button.dataset.piece = piece;
        button.dataset.number = piece + 1;
        button.setAttribute('aria-label', 'Space ' + (slot + 1) + ', piece ' + (piece + 1));
        button.setAttribute('aria-pressed', String(slot === first));
        button.disabled = solved;
        Object.assign(button.style, picturePiecePosition(piece, columns, rows));
      });
      const correct = order.filter((piece, slot) => piece === slot).length;
      if (solved) report('You finished the picture!', true);
      else if (first === null) report(correct + ' of ' + order.length + ' pieces in place.');
      else report('Piece ' + (order[first] + 1) + ' selected. Pick another piece to swap.');
    }
    start();
    return start;
  }

  function play(container, {id, data, logo, close}) {
    container.replaceChildren();
    const game = games.find(item => item.id === id);
    if (!game || !data?.week || !data.settings) return;
    const root = element('section', 'fk-game');
    root.dataset.kidsGame = id;
    if (/^#[\da-f]{6}$/i.test(data.settings.color)) root.style.setProperty('--kids-color', data.settings.color);
    const heading = element('h3', '', game.label);
    heading.tabIndex = -1;
    const back = action('Back to games', close, 'fkg-back');
    const board = element('div', 'fkg-board');
    const status = element('p', 'fkg-status');
    status.dataset.gameStatus = '';
    status.setAttribute('role', 'status');
    const again = action('Play again', () => {
      restart();
      heading.focus();
    }, 'fkg-again');
    root.append(back, element('strong', 'fkg-brand', data.settings.brand_name), heading, board, status, again);
    container.append(root);

    function report(message, solved = false) {
      root.dataset.state = solved ? 'solved' : 'playing';
      status.textContent = message;
      again.hidden = !solved;
      if (solved) again.focus();
    }

    const restart = id === 'scramble'
      ? scramble(board, data.week.verses || [], report)
      : puzzle(board, data.slug === 'champion-life' ? logo : null, report);
    heading.focus();
  }

  window.FamilyKidsGames = {games, play};
})();
