import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { setImmediate as tick } from 'node:timers/promises';
import { JSDOM } from 'jsdom';

const read = file => readFileSync(new URL('../../' + file, import.meta.url), 'utf8');
const organization = { id: '11111111-1111-4111-8111-111111111111', name: 'Example' };
const request = { id: '1', title: 'Please return', message: 'Check with the desk.', created_at: '2027-01-03T16:00:00Z' };

async function open(t) {
  const { window } = new JSDOM(read('classroom-check-in.html'), {
    url: 'https://example.test/classroom-check-in.html', runScripts: 'outside-only', pretendToBeVisual: true
  });
  t.after(() => window.close());
  const timers = new Map();
  window.setInterval = (callback, ms) => timers.set(ms, callback);
  const app = {
    user: 'parent', result: { data: [] }, calls: 0, window,
    list: window.document.querySelector('#classroom-family-notice-list'),
    poll: async () => { timers.get(15000)(); await tick(); }
  };
  window.ChampionLifeAuth = {
    getSession: async () => ({ user: { id: app.user } }),
    client: {
      auth: { onAuthStateChange() {} },
      async rpc(name, args) {
        if (name === 'classroom_account_notices') {
          app.calls++;
          assert.equal(args.p_organization, organization.id);
          return app.result;
        }
        return { data: name === 'classroom_checkin_family' ? {
          organization, organizations: [organization], households: [], sessions: [], receipts: []
        } : [] };
      }
    }
  };
  window.eval(read('assets/js/classroom-checkin-family.js'));
  await tick();
  return app;
}

test('teacher request appears without a receipt, stays single and disappears on revocation', async t => {
  const app = await open(t);
  app.result = { data: [request] };
  await app.poll();
  const entry = app.list.firstChild;
  assert.match(entry.textContent, /Please return/);
  assert.ok(app.window.document.querySelector('a[href="#classroom-family-notices"]'));
  await app.poll();
  assert.equal(app.list.childElementCount, 1);
  assert.equal(app.list.firstChild, entry);
  app.result = { data: [] };
  await app.poll();
  assert.equal(app.list.textContent, '');
  assert.equal(app.list.parentNode.hidden, true);
  assert.equal(app.window.document.querySelector('a[href="#classroom-family-notices"]'), null);
});

test('pending polls do not overlap or repopulate a hidden page', async t => {
  const app = await open(t);
  const pending = Promise.withResolvers();
  app.result = pending.promise;
  await app.poll();
  await app.poll();
  assert.equal(app.calls, 2);
  app.window.dispatchEvent(new app.window.Event('pagehide'));
  pending.resolve({ data: [request] });
  await app.poll();
  assert.equal(app.calls, 2);
  assert.equal(app.list.textContent, '');
});

test('account switch discards messages from the prior session', async t => {
  const app = await open(t);
  app.user = 'other';
  app.result = { data: [request] };
  await app.poll();
  assert.equal(app.list.textContent, '');
  assert.equal(app.window.document.querySelector('#classroom-family-sign-in').hidden, false);
});

test('temporary failure removes old notices and the next poll restores authorized messages', async t => {
  const app = await open(t);
  for (const result of [{ data: [request] }, { error: true }, { data: [request] }]) {
    app.result = result;
    await app.poll();
    assert.equal(app.list.textContent.includes('Please return'), !result.error);
  }
});

test('a failed notice request still clears family details after an account switch', async t => {
  const app = await open(t);
  const households = app.window.document.querySelector('#classroom-family-households');
  households.textContent = 'Previous household';
  app.user = 'other';
  app.result = { error: true };
  await app.poll();
  assert.equal(households.textContent, '');
  assert.equal(app.window.document.querySelector('#classroom-family-sign-in').hidden, false);
});

test('a network rejection during sign-out clears the previous account', async t => {
  const app = await open(t);
  app.user = null;
  app.result = Promise.reject(new Error('Offline'));
  await app.poll();
  assert.equal(app.window.document.querySelector('#classroom-family-sign-in').hidden, false);
  assert.equal(app.list.textContent, '');
});
