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
  first_name: 'Synthetic', last_name: 'Child', relationship: 'child', is_viewer: false, age: 7, birth_date: '2019-02-12',
  grade: 'Second grade', serving: []
};
const managerView = [{
  name: 'Synthetic Family', is_family_manager: true, home_address: '1 Synthetic Lane', marital_status: 'married',
  anniversary: '2018-04-21', giving_totals: [{currency: 'USD', amount_minor: '900719925474099315', minor_unit_scale: 2}],
  members: [primary, spouse, kid]
}];
const spouseView = [{
  name: 'Synthetic Family', is_family_manager: false, family_hub_eligible: true, members: [{...spouse, is_viewer: true}]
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
    assert.equal(find('family-classroom-checkin').hidden, false);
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

  const month = find('family-month-events');
  const agenda = () => [...month.querySelectorAll('.family-agenda li')].map(item => item.textContent);
  const now = new Date();
  const shift = (day, offset = 0) => new Date(now.getFullYear(), now.getMonth() + offset, day, 12).toISOString();
  Object.assign(primary.serving[0], { id: 'first', starts_at: shift(18) });
  Object.assign(spouse.serving[0], { id: 'second', starts_at: shift(4) });
  kid.serving = [{ id: 'third', starts_at: shift(2, 1), area_name: 'Music', role: 'Singer' }];
  window.location.hash = 'calendar';
  find('family-refresh').click();
  await wait();
  const previousCount = requests.length;
  check('the family month combines individual schedules without relying on upcoming_serving', () => {
    assert.equal(find('family-month').hidden, false);
    assert.equal(find('household').hidden, true);
    assert.equal(find('family-destinations').querySelector('[aria-current]').hash, '#calendar');
    assert.deepEqual([...month.querySelectorAll('.family-scheduled')].map(cell => cell.textContent), ['4', '18']);
    assert.match(agenda()[0], /Synthetic Spouse · Champion Youth.*Volunteer/);
    assert.match(agenda()[1], /Primary · Champion Kids.*Coordinator/);
    assert.equal(month.querySelector('img'), null);
    assert.doesNotMatch(month.textContent, /Synthetic Lane|Background check|USD|@example|Synthetic Child/);
  });
  find('family-next').click();
  window.location.hash = 'dream-team';
  await wait();
  check('Dream Team keeps the selected month and shows the child’s assignment', () => {
    assert.equal(find('family-month').querySelector('h2').textContent, 'Dream Team calendar');
    assert.equal(agenda().length, 1);
    assert.match(agenda()[0], /Music · Synthetic Child.*Singer/);
    find('family-next').click();
    assert.match(month.textContent, /No serving assignments/);
    find('family-previous').click();
    assert.equal(agenda().length, 1);
    find('family-today').click();
    assert.equal(agenda().length, 2);
    assert.equal(requests.length, previousCount);
  });
  managerView[0].upcoming_serving = [
    {person_name: 'Synthetic Spouse', team_name: 'Champion Youth', position_name: 'Volunteer',
      starts_at: spouse.serving[0].starts_at, state: 'confirmed'},
    {person_name: 'Synthetic Child', team_name: 'Ushers', position_name: 'Greeter', service_name: 'Evening',
      starts_at: new Date(Date.UTC(now.getFullYear(), now.getMonth() + 1, 1, 2)).toISOString(),
      time_zone: 'America/Chicago', state: 'pending'}
  ];
  find('family-refresh').click();
  await wait();
  check('combined results count each shift once and use the service time zone across month boundaries', () => {
    assert.equal(agenda().length, 3);
    assert.match(agenda()[0], /Champion Youth · Synthetic Spouse.*Confirmed/);
    assert.match(agenda()[2], /Ushers · Synthetic Child.*Evening · Pending/);
    const last = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
    assert.equal([...month.querySelectorAll('.family-scheduled')].at(-1).textContent, String(last));
  });

  const event = {
    key: 'platform:registered', name: 'Camp <img src=x>', time_zone: 'UTC',
    starts_at: new Date(Date.UTC(now.getFullYear(), now.getMonth() + 1, 0, 23)).toISOString(),
    ends_at: new Date(Date.UTC(now.getFullYear(), now.getMonth() + 1, 3)).toISOString()
  };
  Object.assign(kid, { id: 'child', events: [event, event, { ...event, key: 'invalid', starts_at: null }] });
  managerView[0].family_hub_eligible = true;
  window.location.hash = 'calendar';
  find('family-refresh').click();
  await wait();
  check('one registered event can span two months and a midnight finish leaves the next day clear', () => {
    assert.equal(agenda().filter(line => line.includes('Camp <img src=x>')).length, 1);
    assert.equal(month.querySelector('img'), null);
    find('family-next').click();
    assert.deepEqual([...month.querySelectorAll('.family-scheduled')].map(cell => cell.textContent), ['1', '2']);
    assert.equal(agenda().filter(line => line.includes('Camp <img src=x>')).length, 1);
  });
  window.location.hash = 'dream-team';
  await wait();
  check('the monthly Dream Team view excludes all registered events', () => {
    assert.doesNotMatch(month.textContent, /Camp/);
    assert.deepEqual([...month.querySelectorAll('.family-scheduled')].map(cell => cell.textContent), ['2']);
    find('family-today').click();
  });

  holdNext = true;
  find('family-refresh').click();
  await wait();
  actor = 'spouse';
  notify('SIGNED_IN', {user: {id: actor}});
  assert.equal(content(), '');
  assert.equal(month.textContent, '');
  await wait();
  check('switching accounts reads the spouse’s own information without manager data', () => {
    assert.equal(find('family-classroom-checkin').hidden, true);
    assert.match(content(), /spouse@example.test/);
    assert.doesNotMatch(content(), /primary@example.test|Synthetic Lane|Household giving|Second grade/);
  });
  delayed();
  await wait();
  check('an in-flight manager response cannot populate a spouse’s session', () => {
    assert.doesNotMatch(content(), /primary@example.test|Synthetic Lane|Household giving/);
    assert.equal(agenda().length, 1);
    assert.doesNotMatch(month.textContent, /Primary|Synthetic Child/);
  });

  window.location.hash = 'household';
  await wait();
  check('household navigation restores details and clears calendar rows', () => {
    assert.equal(find('household').hidden, false);
    assert.equal(month.textContent, '');
  });
  spouseView[0].family_hub_eligible = false;
  window.location.hash = 'calendar';
  find('family-refresh').click();
  await wait();
  check('loss of calendar eligibility also closes a bookmarked month', () => {
    assert.equal(find('family-destinations').hidden, true);
    assert.equal(find('family-month').hidden, true);
    assert.equal(month.textContent, '');
    assert.equal(find('household').hidden, false);
  });
  delete spouseView[0].family_hub_eligible;
  find('family-refresh').click();
  await wait();
  check('a legacy response with no linked child cannot open the calendar by bookmark', () => {
    assert.equal(find('family-destinations').hidden, true);
    assert.equal(find('family-month').hidden, true);
    assert.equal(month.textContent, '');
  });
  window.location.hash = '';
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
console.log(`${count} Family Hub DOM checks passed`);
