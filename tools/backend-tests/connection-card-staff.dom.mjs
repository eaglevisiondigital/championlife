import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { setImmediate as tick } from 'node:timers/promises';
import test from 'node:test';
import { JSDOM } from 'jsdom';

const read = path => readFileSync(new URL('../../' + path, import.meta.url), 'utf8');

test('guest cards show a dated class report only when the guest checked the box', async t => {
  const dom = new JSDOM(read('staff-guests.html'), {
    url: 'https://church.example/staff-guests.html', runScripts: 'outside-only'
  });
  t.after(() => dom.window.close());
  const { window } = dom;
  const guests = [
    { person_id: 'one', first_name: 'Casey', last_name: 'TEST', visit_classification: 'first', last_class_on: null },
    { person_id: 'two', first_name: 'Rowan', last_name: 'TEST', visit_classification: 'second', last_class_on: '2026-12-18' }
  ];
  window.ChampionLifeAuth = {
    getUser: async () => ({ id: 'guest-team' }),
    client: {
      auth: { onAuthStateChange() {} },
      rpc: async (name, params) => {
        if (name === 'guest_team_context') return { data: [{ id: 'church', name: 'Church' }] };
        assert.equal(name, 'guest_flow_dashboard');
        assert.equal(params.p_org, 'church');
        return { data: { guests, decisions: [], prayers: [] } };
      }
    }
  };
  for (const file of ['outreach-staff-common.js', 'staff-guests.js']) window.eval(read('assets/js/' + file));
  await tick();
  const board = window.document.querySelector('#staff-guests');
  assert.doesNotMatch(board.querySelector('#first-time article').textContent, /Attended a class/);
  assert.match(board.querySelector('#second-time article').textContent, /Attended a class · Dec 18, 2026/);
});
