import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { JSDOM } from 'jsdom';

const html = readFileSync(new URL('../../minden/index.html', import.meta.url));
for (const scenario of ['storage unavailable', 'email rejected', 'email interrupted', 'save failed']) {
  test('Minden decision confirmation with ' + scenario, async () => {
    const page = new JSDOM(html, { url: 'https://preview.example/minden/', runScripts: 'outside-only' });
    try {
      const { window } = page;
      const document = window.document;
      let writes = 0, signIns = 0;
      window.ChampionLifeAuth = { client: {
        from: () => ({ insert: async () => {
          writes++;
          return { error: scenario === 'save failed' ? new Error('rejected') : null };
        } }),
        auth: { signInWithOtp: async () => {
          signIns++;
          if (scenario === 'email interrupted') throw new Error('interrupted');
          return { error: scenario === 'email rejected' ? new Error('rejected') : null };
        } }
      } };
      if (scenario === 'storage unavailable') {
        Object.defineProperty(window, 'localStorage', { get() { throw new Error('no storage'); } });
      }
      window.eval(document.querySelector('script:not([src]):last-of-type').textContent);
      const form = document.querySelector('#mindenDecisionRegistrationForm');
      for (const [name, value] of Object.entries({
        'first-name': 'Sample', 'last-name': 'Visitor', email: 'sample@example.test',
        phone: '5555550100', decision: 'learn_more'
      })) form.elements.namedItem(name).value = value;
      form.elements.consent.checked = true;
      form.requestSubmit();
      await new Promise(resolve => setImmediate(resolve));
      const status = document.querySelector('#mindenDecisionFormMsg').textContent;
      const note = document.querySelector('#mindenDecisionAccountNote');
      assert.equal(writes, 1);
      if (scenario === 'save failed') {
        assert.equal(signIns, 0);
        assert.match(status, /could not save/);
        assert.equal(document.querySelector('#mindenDecisionSubmit').disabled, false);
        return;
      }
      assert.equal(signIns, 1);
      assert.match(status, /decision is saved/);
      assert.doesNotMatch(status, /we sent/i);
      if (scenario.startsWith('email')) {
        assert.match(note.textContent, /could not request/);
        assert.equal(note.querySelector('a').getAttribute('href'), '/discipleship-login.html');
      } else {
        assert.match(note.textContent, /Check your email/);
      }
      form.requestSubmit();
      assert.equal(writes, 1, 'the saved registration stays complete');
    } finally {
      page.window.close();
    }
  });
}
