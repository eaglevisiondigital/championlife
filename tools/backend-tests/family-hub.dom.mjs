import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {JSDOM} from 'jsdom';

const read = file => readFileSync(new URL(`../../${file}`, import.meta.url), 'utf8');
const dom = new JSDOM(read('family-hub.html'), {
  url: 'https://preview.example/family-hub.html', runScripts: 'outside-only', pretendToBeVisual: true
});
const {window} = dom;
const find = id => window.document.getElementById(id);
const content = () => find('family-households').textContent;
const wait = () => new Promise(resolve => setTimeout(resolve, 15));
const startsAt = '2026-12-06T17:00:00Z';
const primary = {
  first_name: '<img src=x onerror=alert(1)>', last_name: 'Primary', email: 'primary@example.test',
  relationship: 'adult', is_viewer: true, serving: [
    {area: 'kids', area_name: 'Champion Kids', role: 'Coordinator', starts_at: startsAt, background_check_passed: true}
  ]
};
const spouse = {
  first_name: 'Synthetic', last_name: 'Spouse', email: 'spouse@example.test', relationship: 'adult',
  serving: [{area: 'youth', area_name: 'Champion Youth', role: 'Volunteer', starts_at: startsAt,
    background_check_passed: false, warning: 'Background check required for Champion Youth.'}]
};
const kid = {
  first_name: 'Synthetic', last_name: 'Child', relationship: 'child', age: 7, birth_date: '2019-02-12',
  grade: 'Second grade', serving: []
};
const managerView = [{
  name: 'Synthetic Family', is_family_manager: true, home_address: '1 Synthetic Lane', marital_status: 'married',
  anniversary: '2018-04-21', giving_totals: [{currency: 'USD', amount_minor: '900719925474099315', minor_unit_scale: 2}],
  members: [primary, spouse, kid]
}];
const spouseView = [{
  name: 'Synthetic Family', is_family_manager: false, members: [{...spouse, is_viewer: true}]
}];
let actor = 'manager';
let notify;
let delayed;
let holdNext = false;
let unavailable = false;
let failSignOut = false;
let count = 0;
const requests = [];
const check = (label, verify) => {
  verify();
  count++;
  console.log(`PASS ${label}`);
};

window.ChampionLifeAuth = {
  getSession: async () => actor ? {user: {id: actor}} : null,
  client: {
    rpc: async (name, params) => {
      requests.push({name, params, actor});
      if (unavailable) return {status: 403, error: {code: '42501'}};
      const data = actor === 'manager' ? managerView : spouseView;
      if (holdNext) {
        holdNext = false;
        return new Promise(resolve => { delayed = () => resolve({data}); });
      }
      return {data};
    },
    auth: {
      onAuthStateChange: listen => { notify = listen; },
      signOut: async () => {
        if (failSignOut) return {error: new Error('Synthetic sign-out failure')};
        actor = null;
        notify('SIGNED_OUT', null);
        return {};
      }
    }
  }
};

try {
  window.eval(read('assets/js/giving-utils.js'));
  window.eval(read('assets/js/family-hub.js'));
  await wait();
  check('Family Hub requests the organization scoped account projection', () => {
    assert.equal(requests[0].name, 'family_hub');
    assert.deepEqual(Object.entries(requests[0].params), [['p_organization', 'champion-life']]);
  });
  check('manager sees household contact, child grade and a separate serving card for each person', () => {
    assert.match(content(), /1 Synthetic Lane/);
    assert.match(content(), /Second grade/);
    assert.equal(find('family-households').querySelectorAll('.family-member').length, 3);
    assert.equal(find('family-households').querySelectorAll('time').length, 2);
  });
  check('giving amount renders exactly past the safe integer limit', () => {
    assert.match(content(), /USD 9,007,199,254,740,993\.15/);
  });
  check('clearance and warning labels belong to their own serving entries', () => {
    const cards = find('family-households').querySelectorAll('.family-member');
    assert.match(cards[0].textContent, /Background check passed/);
    assert.equal(cards[1].querySelector('.family-warning').textContent, 'Background check required for Champion Youth.');
  });
  check('member names are read as text', () => {
    assert.match(content(), /<img src=x onerror=alert\(1\)>/);
    assert.equal(find('family-households').querySelector('img'), null);
  });

  window.CHAMPION_LIFE_SUPABASE = {tenantAccountSlug: 'gp-phase-a-fixture-church'};
  find('family-refresh').click();
  await wait();
  check('Family Hub uses the same configured tenant as account Home on the hosted preview', () => {
    assert.equal(requests.at(-1).params.p_organization, 'gp-phase-a-fixture-church');
  });

  holdNext = true;
  find('family-refresh').click();
  await wait();
  actor = 'spouse';
  notify('SIGNED_IN', {user: {id: actor}});
  assert.equal(content(), '');
  await wait();
  check('switching accounts reads the spouse’s own information without manager data', () => {
    assert.match(content(), /spouse@example.test/);
    assert.doesNotMatch(content(), /primary@example.test|Synthetic Lane|Household giving|Second grade/);
  });
  delayed();
  await wait();
  check('an in-flight manager response cannot populate a spouse’s session', () => {
    assert.doesNotMatch(content(), /primary@example.test|Synthetic Lane|Household giving/);
  });

  unavailable = true;
  find('family-refresh').click();
  await wait();
  check('server revocation clears visible details and exposes a verified intake path', () => {
    assert.equal(content(), '');
    assert.match(find('family-status').textContent, /verified account linked to a member record/);
    assert.equal(find('family-intake').hidden, false);
    assert.equal(find('family-intake').getAttribute('href'), 'member-intake.html');
  });

  failSignOut = true;
  find('family-sign-out').click();
  await wait();
  check('sign-out failure keeps the household hidden and allows another attempt', () => {
    assert.equal(content(), '');
    assert.match(find('family-status').textContent, /Try signing out again/);
    assert.equal(find('family-sign-out').disabled, false);
  });
  failSignOut = false;
  find('family-sign-out').click();
  await wait();
  check('sign-out shows the existing login with a Family Hub return path', () => {
    assert.equal(find('family-sign-in').hidden, false);
    assert.equal(new URL(find('family-sign-in').href).searchParams.get('next'), '/family-hub.html');
    assert.equal(content(), '');
  });
} finally {
  window.close();
}

const org = { id: '76000000-0000-4000-8000-000000000001', slug: 'synthetic-church', name: 'Synthetic Church' };
const household = { ...managerView[0], organization_id: org.id, id: 'synthetic-household' };
const missing = { status: 404, error: {code: 'PGRST202'} };
async function scoped(query, context, verify, hub = {data: [household]}) {
  const {window: page} = new JSDOM(read('family-hub.html'), {
    url: 'https://preview.example/family-hub.html?' + query, runScripts: 'outside-only', pretendToBeVisual: true
  });
  const calls = [];
  let session = {user: {id: 'parent'}};
  page.CHAMPION_LIFE_SUPABASE = {tenantPreview: true, tenantAccountSlug: 'unrelated-default'};
  page.ChampionLifeAuth = {
    getSession: async () => session,
    client: {
      auth: {onAuthStateChange() {}},
      rpc: async (name, params) => {
        calls.push([name, params?.p_organization]);
        if (name === 'serve_member_context') return context;
        if (typeof hub === 'function') return hub(() => { session = null; });
        return hub;
      }
    }
  };
  try {
    page.eval(read('assets/js/giving-utils.js'));
    page.eval(read('assets/js/family-hub.js'));
    await wait();
    verify(calls, id => page.document.getElementById('family-' + id));
  } finally {
    page.close();
  }
}

for (const [scope, error] of [[org.id, missing], [org.slug, {error: {code: '42883'}}]]) {
  await scoped('organization=' + scope, error, (calls, get) => {
    check('Kids-only Family Hub accepts the exact requested scope with ' + error.error.code, () => {
      assert.deepEqual(calls, [['serve_member_context', undefined], ['family_hub', scope]]);
      assert.match(get('households').textContent, /Second grade/);
      assert.equal(get('my-serving').hidden, true);
      assert.equal(new URL(get('classroom-checkin').href).searchParams.get('organization'), org.id);
    });
  });
}
for (const query of ['organization=', 'organization=bad%2Ftenant', 'organization=org&organization=org', 'organization=' + 'x'.repeat(101)]) {
  await scoped(query, missing, (calls, get) => {
    check('ambiguous or malformed tenant is rejected before any RPC', () => {
      assert.equal(calls.length, 0);
      assert.equal(get('households').textContent, '');
      assert.equal(get('sign-in').hidden, true);
    });
  });
}
for (const context of [{error: {code: '42501'}}, {error: {code: 'PGRST000'}}, {data: []}, {...missing, status: 403}]) {
  await scoped('organization=' + org.id, context, (calls, get) => {
    check('context denial, error or missing membership blocks household lookup', () => {
      assert.deepEqual(calls, [['serve_member_context', undefined]]);
      assert.equal(get('households').textContent, '');
    });
  });
}
await scoped('', missing, calls => {
  check('a missing Serve context never falls through to a default tenant', () => {
    assert.deepEqual(calls, [['serve_member_context', undefined]]);
  });
});
for (const hub of [{error: {code: '42501'}}, {data: [{...household, organization_id: 'different'}]},
  expire => { expire(); return {data: [household]}; }]) {
  await scoped('organization=' + org.id, missing, (calls, get) => {
    check('denied, mismatched or stale Kids household stays hidden', () => {
      assert.equal(calls.length, 2);
      assert.equal(get('households').textContent, '');
      assert.equal(get('my-serving').hidden, true);
      assert.equal(get('classroom-checkin').hidden, true);
    });
  }, hub);
}
await scoped('organization=' + org.id, {data: [org]}, (calls, get) => {
  check('combined context keeps the tenant name, scoped schedule link and empty serving list', () => {
    assert.deepEqual(calls, [['serve_member_context', undefined], ['family_hub', org.slug]]);
    assert.equal(get('organization-name').textContent, org.name);
    assert.equal(get('my-serving').hidden, false);
    assert.equal(new URL(get('my-serving').href).searchParams.get('org'), org.id);
    assert.match(get('households').textContent, /No upcoming serving assignments/);
  });
}, {data: [{...household, upcoming_serving: []}]});

console.log(`${count} Family Hub DOM checks passed`);
