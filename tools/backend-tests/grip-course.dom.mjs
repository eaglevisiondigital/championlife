import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { JSDOM } from 'jsdom';

const read = file => readFileSync(new URL('../../' + file, import.meta.url), 'utf8');
const registry = new JSDOM(read('netlify-forms.html')).window.document;

for (const [lesson, videos, addedPart] of [
  [8, ['2VDVveA4RUQ', 'g8b964SWekE'], 2],
  [9, ['HY1OyDdODL8', 'vjY2BTUzxGU'], 2],
  [12, ['RVxyS27loqc', 'aq2UjaI4sb8'], 1],
]) {
  test('Lesson ' + lesson + ' keeps the two worksheets independent', async t => {
    const { window } = new JSDOM(read('getting-a-grip-' + lesson + '.html'), {
      url: 'https://example.invalid/', runScripts: 'outside-only',
    });
    t.after(() => window.close());
    const { document, localStorage } = window;
    const posts = [], saves = [];
    window.HTMLElement.prototype.scrollIntoView = () => {};
    window.fetch = async (_, { body }) => {
      posts.push(new URLSearchParams(body));
      return { ok: true };
    };
    window.ChampionLifeAuth = {
      getUser: async () => ({ id: 'learner' }),
      loadLesson: async () => ({
        user: {}, answers: [
          { question_number: 1, answer: 'original' },
          { question_number: 21, answer: lesson === 12 ? 'new' : 'retired' },
        ],
      }),
      saveLesson: async data => saves.push(data),
    };
    window.eval(read('assets/js/grip-course.js'));
    await new Promise(resolve => setImmediate(resolve));
    const parts = [...document.querySelectorAll('.grip-workspace')];
    assert.equal(parts.length, 2);
    for (const [index, part] of parts.entries()) {
      const form = part.querySelector('form');
      const added = index + 1 === addedPart;
      const name = 'grip-lesson-' + lesson + (added ? '-part-' + addedPart : '');
      assert.equal(part.querySelector('iframe').src, 'https://www.youtube.com/embed/' + videos[index]);
      assert.equal(part.querySelector('.grip-tv').href, 'https://www.youtube.com/watch?v=' + videos[index]);
      assert.equal(form.id, name);
      assert.equal(form.name, name);
      assert.equal(form.elements.q1.value, added ? (lesson === 12 ? 'new' : '') : 'original');
      assert.equal(form.querySelectorAll('[data-grip-answer]').length, 20);
      const fields = element => [...element.elements].map(el => el.name).filter(Boolean).sort();
      assert.deepEqual(fields(form), fields(registry.forms.namedItem(name)));
      part.querySelector('[data-grip-mini]').click();
      assert.ok(part.querySelector('.grip-video-panel.is-mini'));
      if (!index) assert.equal(parts[1].querySelector('.is-mini'), null);
      for (const input of form.querySelectorAll('[required]')) {
        input.value = input.type === 'email' ? 'student@example.invalid' : name;
      }
      form.requestSubmit();
      await new Promise(resolve => setImmediate(resolve));
      assert.equal(posts[index].get('form-name'), name);
      assert.equal(posts[index].get('source-page'), 'getting-a-grip-' + lesson + '.html');
      assert.equal(posts[index].get('q1'), name);
      assert.equal(saves[index].answers[added ? (lesson === 12 ? 21 : 41) : 1], name);
      assert.equal(saves[index].completed, index === 1);
      assert.equal(JSON.parse(localStorage.getItem('championlife-' + name + '-draft-v1')).values.q1, name);
      assert.ok(part.querySelector('.grip-form-card.completed'));
    }
  });
}

test('All 16 worksheets report their own source page, even with a saved draft', async () => {
  let checked = 0;
  for (let lesson = 1; lesson <= 13; lesson++) {
    const page = 'getting-a-grip-' + lesson + '.html';
    const { window } = new JSDOM(read(page), { url: 'https://example.invalid/', runScripts: 'outside-only' });
    try {
      const forms = [...window.document.querySelectorAll('.grip-course-form')];
      const posts = [];
      window.fetch = async (_, { body }) => {
        posts.push(new URLSearchParams(body));
        return { ok: true };
      };
      window.HTMLElement.prototype.scrollIntoView = () => {};
      for (const form of forms) {
        assert.equal(form.elements.namedItem('source-page').value, page, form.name);
        window.localStorage.setItem('championlife-' + form.name + '-draft-v1',
          JSON.stringify({ values: { 'source-page': 'getting-a-grip-4.html', q1: 'Keep my answer' } }));
      }
      window.eval(read('assets/js/grip-course.js'));
      for (const form of forms) {
        assert.equal(form.elements.q1.value, 'Keep my answer', form.name);
        for (const input of form.querySelectorAll('[required]')) {
          if (!input.value) input.value = input.type === 'email' ? 'student@example.invalid' : 'Test';
        }
        form.requestSubmit();
        await new Promise(resolve => setImmediate(resolve));
        const body = posts.shift();
        assert.equal(body.get('form-name'), form.name);
        assert.equal(body.get('source-page'), page);
        assert.equal(body.get('q1'), 'Keep my answer');
        checked++;
      }
    } finally {
      window.close();
    }
  }
  assert.equal(checked, 16);
});
