import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { JSDOM } from 'jsdom';

const campaign = 'bd34dcce-25f6-415f-9e7f-0f4ccf48896c';
const signup = {
  name: 'Synthetic <Guest>', signup_type: 'Outreach Partner', deposit_acknowledged: true,
  phone: '+1 (202) 555-0117', email: 'signup+test@example.test', created_at: '2026-12-20T15:00:00Z'
};
const tick = () => new Promise(resolve => setImmediate(resolve));

async function workspace(t, code, roster) {
  const dom = new JSDOM('<div id="outreach-registration-staff"></div>', {
    url: 'https://example.test/staff-outreach-registration.html?campaign=' + campaign,
    runScripts: 'outside-only'
  });
  const w = dom.window;
  t.after(() => w.close());
  const calls = [];
  w.ChampionLifeAuth = {
    getUser: async () => ({ id: 'synthetic' }),
    client: {
      auth: { onAuthStateChange() {} },
      async rpc(name, args) {
        if (name === 'outreach_registration_workspace' && args.p_action === 'context') {
          return { data: { name: 'Synthetic campaign', admin: true, capabilities: ['registration.manage', 'registration.export'] } };
        }
        if (name === 'outreach_registration_workspace') return { data: { summary: {}, registrations: [] } };
        if (name === 'outreach_registration_decisions') return { data: { campaign_code: code } };
        if (name === 'outreach_mission_signups') {
          calls.push(args.p_campaign);
          return roster();
        }
        return { data: null };
      }
    }
  };
  for (const file of ['outreach-staff-common', 'outreach-registration-form', 'outreach-registration-staff', 'outreach-registration-decisions']) {
    w.eval(readFileSync(new URL('../../assets/js/' + file + '.js', import.meta.url), 'utf8'));
  }
  await tick();
  return { doc: w.document, calls, refresh: async () => { w.dispatchEvent(new w.Event('focus')); await tick(); } };
}

test('mission roster shows the signup type, acknowledgment and contact links for each person', async t => {
  const member = { ...signup, name: 'Synthetic Member', signup_type: 'Champion Life Church Member' };
  const { doc, calls } = await workspace(t, 'st_thomas_2027', () => ({ data: [signup, member] }));
  assert.deepEqual(calls, [campaign]);
  assert.equal(doc.querySelector('h2').textContent, 'Mission signups (2)');
  const cards = doc.querySelectorAll('#mission-signups article');
  assert.equal(cards.length, 2);
  assert.equal(cards[0].querySelector('h3').textContent, signup.name);
  assert.match(cards[0].textContent, /Outreach Partner/);
  assert.match(cards[1].textContent, /Champion Life Church Member/);
  for (const card of cards) {
    assert.match(card.textContent, /\$200 non-refundable deposit acknowledged/);
    assert.equal(card.querySelector('a[href^="tel:"]').href, 'tel:+12025550117');
    assert.equal(card.querySelector('a[href^="mailto:"]').href, 'mailto:signup%2Btest@example.test');
  }
  assert.doesNotMatch(doc.body.textContent, /Household|Export CSV|Discipleship|paid|payment received/i);
});

test('refresh discards stale responses and distinguishes unavailable from empty', async t => {
  const pending = Promise.withResolvers();
  const results = [pending.promise, { error: { code: '42501' } }, { data: [] }];
  const { doc, calls, refresh } = await workspace(t, 'st_thomas_2027', () => results.shift());
  await refresh();
  pending.resolve({ data: [signup] });
  await tick();
  assert.match(doc.querySelector('[role=alert]').textContent, /Could not load signups/);
  assert.doesNotMatch(doc.body.textContent, /Synthetic <Guest>|No signups yet/);
  await refresh();
  assert.match(doc.body.textContent, /No signups yet/);
  assert.deepEqual(calls, [campaign, campaign, campaign]);
});

test('unrelated campaigns keep household tools and never request the mission roster', async t => {
  const { doc, calls } = await workspace(t, 'synthetic_campaign');
  assert.deepEqual(calls, []);
  assert.match(doc.body.textContent, /Household Lookup/);
  assert.match(doc.body.textContent, /Export CSV/);
  assert.match(doc.body.textContent, /Decisions & Discipleship/);
});
