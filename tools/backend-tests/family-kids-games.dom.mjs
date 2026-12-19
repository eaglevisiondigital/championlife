import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {JSDOM} from 'jsdom';

const js = readFileSync(new URL('../../assets/js/family-kids-games.js', import.meta.url), 'utf8');
const logo = 'assets/images/champion-kids-logo-lion-bw.png';
const verses = [
  {reference: 'John 11:35', translation: 'KJV', text: 'Jesus wept.'},
  {reference: 'Psalm 136:1', translation: 'KJV', text: 'O give thanks unto the LORD; for he is good: for his mercy endureth for ever.'}
];

function mount(id, slug = 'champion-life', loaded = verses) {
  const {window} = new JSDOM('<main></main>', {runScripts: 'outside-only'});
  window.eval(js);
  const container = window.document.querySelector('main');
  const settings = {brand_name: slug === 'champion-life' ? 'Champion Kids' : 'Camp <b>North</b>', color: '#308bb0'};
  const data = {slug, settings, week: {verses: loaded}};
  window.FamilyKidsGames.play(container, {id, data, logo, close: () => container.replaceChildren()});
  const one = query => container.querySelector(query);
  const all = query => Array.from(container.querySelectorAll(query));
  const change = (label, value) => {
    const select = one('select[aria-label="' + label + '"]');
    select.value = value;
    select.dispatchEvent(new window.Event('change'));
  };
  const click = label => all('button').find(button => button.textContent === label).click();
  return {one, all, click, change, window};
}

test('Scramble honors the week’s exact text at each level, including repeated words and short verses', () => {
  const {one, all, change, click} = mount('scramble');
  for (const [index, verse] of verses.entries()) {
    change('Verse', String(index));
    for (const difficulty of ['phrases', 'medium', 'words']) {
      change('Difficulty', difficulty);
      const tiles = all('[data-tile]');
      assert.ok(tiles.length >= 2);
      assert.match(one('option:checked').textContent, /KJV/);
      assert.notDeepEqual(tiles.map(tile => +tile.dataset.tile), tiles.map((_, i) => i));
      one('[data-tile="1"]').click();
      click('Hint');
      assert.match(one('[data-game-status]').textContent, /Check tile 1/);
      click('Undo');
      click('Hint');
      assert.ok(one('[data-game-status]').textContent.includes(one('[data-tile="0"]').textContent));
      tiles.forEach((_, i) => one('[data-tile="' + i + '"]').click());
      assert.ok(one('[data-state="solved"]'));
      assert.equal(one('.fkg-answer').textContent, verse.text);
      click('Play again');
      assert.ok(one('[data-state="playing"]'));
      assert.equal(one('[aria-label="Difficulty"]').value, difficulty);
      assert.equal(one('.fkg-answer').textContent, '');
    }
  }
  click('Back to games');
  assert.equal(one('[data-kids-game]'), null);
});

test('Picture Puzzle swaps pieces by position, supports keyboard navigation, finishes at all sizes and replays', () => {
  const {one, all, change, click, window} = mount('puzzle');
  for (const [level, size] of [['explorer', 6], ['adventurer', 20], ['champion', 40]]) {
    change('Difficulty', level);
    const spaces = all('[data-slot]');
    assert.equal(spaces.length, size);
    assert.ok(spaces.every(node => node.style.backgroundImage.includes(logo)));
    spaces[0].dispatchEvent(new window.KeyboardEvent('keydown', {key: 'ArrowRight'}));
    assert.equal(window.document.activeElement, spaces[1]);
    spaces.forEach((button, index) => {
      if (Number(button.dataset.piece) === index) return;
      button.click();
      assert.equal(button.getAttribute('aria-pressed'), 'true');
      one('[data-piece="' + index + '"]').click();
      assert.equal(Number(button.dataset.piece), index);
    });
    assert.ok(one('[data-state="solved"]'));
    click('Play again');
    assert.equal(one('[aria-label="Difficulty"]').value, level);
    assert.ok(one('[data-state="playing"]'));
  }
});

test('Other tenants cannot inherit Champion artwork or verse fallbacks', () => {
  for (const game of ['scramble', 'puzzle']) {
    const {one} = mount(game, 'north', []);
    const root = one('[data-kids-game]');
    assert.ok(root.textContent.includes('Camp <b>North</b>'));
    assert.equal(one('b'), null);
    assert.doesNotMatch(root.outerHTML, /champion-kids-logo|Champion Kids|KJV|John 11/);
    assert.equal(one('[data-tile]'), null);
  }
});
