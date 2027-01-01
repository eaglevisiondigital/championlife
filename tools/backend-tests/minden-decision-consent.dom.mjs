import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { JSDOM } from 'jsdom';

test('a Minden decision needs the contact checkbox and a valid choice before saving', async () => {
  const page = new JSDOM(readFileSync(new URL('../../minden/index.html', import.meta.url)), {
    url: 'https://preview.example/minden/', runScripts: 'outside-only'
  });
  try {
    const { window } = page;
    const writes = [], emails = [];
    window.ChampionLifeAuth = { client: {
      from: table => ({ insert: async row => { writes.push({ table, row }); return {}; } }),
      auth: { signInWithOtp: async request => { emails.push(request.email); return {}; } }
    } };
    window.eval(window.document.querySelector('script:not([src]):last-of-type').textContent);
    const form = window.document.querySelector('#mindenDecisionRegistrationForm');
    for (const [name, value] of Object.entries({
      'first-name': 'Sample', 'last-name': 'Visitor', email: 'Visitor@example.test',
      phone: '5555550100', decision: 'learn_more'
    })) form.elements.namedItem(name).value = value;
    form.requestSubmit();
    assert.equal(writes.length, 0, 'an unchecked form makes no contact request');
    form.elements.consent.checked = true;
    form.elements.decision.value = '';
    form.requestSubmit();
    assert.equal(writes.length, 0, 'the blank selection is invalid');
    form.elements.decision.value = 'prayer_followup';
    form.requestSubmit();
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(writes.length, 1);
    assert.equal(writes[0].table, 'outreach_registrations');
    assert.equal(writes[0].row.source, 'minden_la_2026');
    assert.equal(writes[0].row.decision, 'prayer_followup');
    assert.equal(writes[0].row.consent, true);
    assert.deepEqual(emails, ['visitor@example.test']);
  } finally {
    page.window.close();
  }
});
