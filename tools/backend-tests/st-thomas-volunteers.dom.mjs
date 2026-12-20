import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { JSDOM } from 'jsdom';

const html = readFileSync(new URL('../../staff-outreach-volunteers.html', import.meta.url), 'utf8');
const script = readFileSync(new URL('../../assets/js/staff-outreach-volunteers.js', import.meta.url), 'utf8');
const campaigns = [
  { id: 'synthetic-mission', name: 'St Thomas Mission Outreach' },
  { id: 'synthetic-other', name: 'Other volunteer campaign' }
];
const signup = {
  id: 'synthetic-signup', first_name: 'Demo', last_name: '<Guest>', email: 'demo@example.test',
  phone: '+12025550111', reference: 'DEMO-01', status: 'pending', revision: 1, review_note: '',
  submitted_at: '2026-12-20T13:00:00Z', signup_type: 'Champion Life Church Member', deposit_acknowledged: true,
  history: [{ kind: 'submitted', created_at: '2026-12-20T13:00:00Z', metadata: {} }]
};
const tick = () => new Promise(resolve => setImmediate(resolve));

async function workspace(t, selected = '', wrongScope = '') {
  const dom = new JSDOM(html, {
    url: 'https://example.test/staff-outreach-volunteers.html' + selected, runScripts: 'outside-only'
  });
  const w = dom.window;
  t.after(() => w.close());
  const calls = [];
  const user = { id: 'synthetic-staff' };
  w.ChampionLifeAuth = {
    getSession: async () => ({ user, access_token: 'fake' }),
    getUser: async () => user,
    client: { auth: { onAuthStateChange() {} } }
  };
  w.CHAMPION_LIFE_SUPABASE = { url: 'https://example.test', publishableKey: 'fake' };
  w.AbortSignal.timeout = () => new w.AbortController().signal;
  w.fetch = async (url, options) => {
    const { p_action: action, p_data: args } = JSON.parse(options.body);
    calls.push({ action, args, url });
    const campaign = campaigns.find(c => c.id === args.campaign_id);
    const mission = campaign === campaigns[0];
    const row = mission ? { ...signup, campaign_code: 'st_thomas_2027', confirmation: null } : {
      ...signup, campaign_code: 'other', confirmation_state: 'pending',
      confirmation: { state: 'pending', attempts: 1 }, travel_choice: 'ride_with_team'
    };
    row.campaign_id = wrongScope === 'detail' ? 'foreign' : campaign?.id;
    const data = {
      campaigns, detail: row, review: { saved: true },
      list: { campaign_id: wrongScope === 'list' ? 'foreign' : campaign?.id, name: campaign?.name, campaign_code: row.campaign_code, received: 1, applications: [row] }
    };
    return { ok: true, json: async () => data[action] };
  };
  w.eval(script);
  await tick();
  const root = w.document.getElementById('staff-volunteers');
  const picker = root.querySelector('select');
  async function click(label) {
    const button = [...root.querySelectorAll('button')].find(b => b.textContent === label);
    assert.ok(button, label);
    button.click();
    await tick();
  }
  async function select(id) {
    picker.value = id;
    picker.dispatchEvent(new w.Event('change'));
    await tick();
  }
  return { root, picker, calls, click, select, current: () => new URL(w.location.href).searchParams.get('campaign') };
}

function assertMission(root) {
  const text = root.closest('main').textContent;
  assert.match(text, /Demo <Guest>/);
  assert.match(text, /DEMO-01 · Pending/);
  assert.match(text, /Champion Life Church Member/);
  assert.match(text, /\$200 non-refundable deposit acknowledgedYes/);
  assert.doesNotMatch(text, /confirmation|vehicle|team approval|team selection|driving|ride with|payment|paid|resend|undefined|null/i);
}

test('selected St Thomas campaign displays an individual signup and keeps staff review and history', async t => {
  const { root, picker, calls, click } = await workspace(t, '?campaign=synthetic-mission');
  assert.equal(picker.value, campaigns[0].id);
  assert.equal(root.querySelector('h2 + p').textContent, '1 application received');
  assertMission(root);
  await click('Review Application');
  assertMission(root);
  assert.match(root.textContent, /demo@example.test/);
  assert.match(root.textContent, /\+12025550111/);
  assert.match(root.textContent, /Application History.*Submitted/);
  root.querySelector('[name=review_status]').value = 'under_review';
  root.querySelector('textarea').value = 'Synthetic note';
  await click('Save Review');
  assert.deepEqual(calls.find(call => call.action === 'review').args, {
    campaign_id: campaigns[0].id, id: signup.id, revision: 1, status: 'under_review', note: 'Synthetic note'
  });
  assert.ok(calls.every(call => call.url.endsWith('/rest/v1/rpc/outreach_volunteer_workspace')));
});

test('switching campaigns clears mission fields and restores other volunteer controls', async t => {
  const { root, picker, select, click, current } = await workspace(t);
  assert.deepEqual([...picker.options].map(o => o.textContent), ['Choose a Campaign', ...campaigns.map(c => c.name)]);
  assert.equal(root.querySelector('article'), null);
  await select(campaigns[0].id);
  assert.equal(current(), campaigns[0].id);
  assertMission(root);
  await select(campaigns[1].id);
  assert.equal(current(), campaigns[1].id);
  assert.match(root.textContent, /Confirmation: Pending/);
  assert.match(root.textContent, /Team approval/);
  await click('Review Application');
  assert.match(root.textContent, /ride with the team/);
  assert.match(root.textContent, /Confirmation Delivery/);
  assert.doesNotMatch(root.closest('main').textContent, /deposit acknowledged|signup type/i);
  await select('');
  assert.equal(current(), null);
  assert.equal(root.querySelector('dl'), null);
});

for (const action of ['list', 'detail']) {
  test('refuses a ' + action + ' result from another campaign', async t => {
    const { root, click } = await workspace(t, '?campaign=synthetic-mission', action);
    if (action === 'detail') await click('Review Application');
    assert.match(root.textContent, /do not match the selected campaign/);
    assert.doesNotMatch(root.textContent, /Demo|Guest|DEMO-01|demo@example.test/);
    assert.equal(root.querySelector('article'), null);
  });
}
