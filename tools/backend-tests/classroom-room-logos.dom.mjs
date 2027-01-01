import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { setImmediate as tick } from 'node:timers/promises';
import { JSDOM } from 'jsdom';

const read = file => readFileSync(new URL('../../' + file, import.meta.url), 'utf8');
const church = { id: 'church', slug: 'champion-life', name: 'Champion Life' };
const other = { id: 'other', slug: 'other', name: 'Other church' };
const names = ['Infants', 'Toddlers', 'Early Elementary', 'Upper Elementary', 'Level Up', 'Other'];
const rooms = names.map((name, index) => ({
  id: String(index), organization_id: church.id, name, campus: 'Main', time_zone: 'America/Chicago'
}));
const lion = '/brand-assets/champion-life/kids/champion-kids-logo-lion-color.jpg';
const crown = '/brand-assets/champion-life/kids/champion-kids-logo-crown-color.jpg';

const totals = { checked_in: 2, capacity: 6, service_check_ins: 3, prior_service_check_ins: 0, prior_sunday: '2026-12-27' };
const team = { teacher: 'Terry Teacher', helper: 'Hayden Helper', check_in: 'Chris Checkin' };
const examples = ['red', 'yellow', 'green', 'blue'].map((color, index) => ({
  id: String(index), name: 'Child ' + color, colors: [color], is_child: true, room_name: 'Infants', room_id: '0', status: 'checked_in'
}));

async function open(t, { organizations = [], assigned = rooms, query = 'teacher=1', site = {}, simulateAttendance = false, stationRows = examples, signedOut = false } = {}) {
  const { window } = new JSDOM(read('staff-classroom-check-in.html'), {
    url: 'https://example.test/staff-classroom-check-in.html?' + query, runScripts: 'outside-only', pretendToBeVisual: simulateAttendance
  });
  t.after(() => window.close());
  window.CHAMPION_LIFE_SUPABASE = site;
  window.ChampionLifeAuth = {
    getUser: async () => signedOut ? null : ({ id: 'teacher', email: 'teacher@example.invalid' }),
    client: {
      auth: { onAuthStateChange() {} },
      async rpc(name, args) {
        if (name === 'classroom_checkin_context') return { data: organizations };
        if (simulateAttendance && name === 'classroom_teacher_resources' && args.p_action === 'roster_summary') {
          return { data: { ...team, services: [{ name: 'Service', ...totals }] } };
        }
        if (simulateAttendance && name === 'classroom_teacher_resources' && args.p_action === 'roster') return { data: examples };
        if (name === 'classroom_teacher_resources') return { data: args.p_action === 'classes' ? assigned : [] };
        if (name === 'classroom_checkin_staff' && args.p_action === 'bootstrap') {
          return { data: {
            role: 'station', rooms, campuses: [{ id: 'main', name: 'Main', time_zone: 'America/Chicago' }],
            stations: rooms.map(room => ({
              id: room.id, name: room.name, room_id: room.id, campus_id: 'main', mode: 'classroom'
            })),
            sessions: [{ id: 'service', campus_id: 'main', name: 'Service', starts_at: '2027-01-03T16:00:00Z' }]
          } };
        }
        if (simulateAttendance && name === 'classroom_checkin_staff' && args.p_action === 'roster') return { data: stationRows };
        if (simulateAttendance && name === 'classroom_walkthrough' && ['roster_colors', 'teacher_profiles'].includes(args.p_action)) return { data: examples };
        if (simulateAttendance && name === 'classroom_walkthrough' && args.p_action === 'room_staff') return { data: { '0': team } };
        if (simulateAttendance && name === 'classroom_attendance_summary') {
          const room = { ...rooms[0], ...totals, picked_up: 1, expected: 0 };
          return { data: { ...totals, room, rooms: [room], report: { services: [], rooms: [] } } };
        }
        throw new Error('Unexpected request ' + name);
      }
    }
  };
  for (const file of ['room-configuration', 'profile', 'print', 'staff']) {
    window.eval(read('assets/js/classroom-checkin-' + file + '.js'));
  }
  await tick();
  return window.document.querySelector('#classroom-workspace');
}

const logos = (root, selector) => Array.from(root.querySelectorAll(selector),
  node => node.querySelector('img.classroom-room-logo')?.getAttribute('src'));

test('staff sign-in keeps the Kids crown in the header', async t => {
  const { ownerDocument } = await open(t, { signedOut: true });
  assert.equal(ownerDocument.body.dataset.portalBrand, 'kids');
  assert.deepEqual(Array.from(ownerDocument.images, image => image.getAttribute('src')), [crown]);
  assert.ok(ownerDocument.querySelector('.staff-topbar img'));
});

test('Kids rooms keep their names and use the color lion below the header', async t => {
  const root = await open(t, { query: 'teacher=1&class=4' });
  assert.deepEqual(Array.from(root.querySelectorAll('h3'), node => node.textContent), names);
  assert.deepEqual(logos(root, 'h3'), [lion, lion, lion, lion, lion, undefined]);
  assert.deepEqual(logos(root, 'h2'), [undefined, lion]);
  assert.equal(root.querySelector('img[src="' + crown + '"]'), null);
  assert.equal(root.querySelectorAll('img:not([alt=""])').length, 0);
});

test('station resources change with the selected organization', async t => {
  const assigned = [rooms[0], { ...rooms[3], organization_id: other.id }];
  const root = await open(t, { organizations: [church, other], assigned, query: '' });
  assert.deepEqual(logos(root, '.classroom-teacher summary'), [lion]);
  const picker = root.querySelector('[aria-label="Organization"]');
  picker.value = other.id;
  picker.dispatchEvent(new picker.ownerDocument.defaultView.Event('change'));
  await tick();
  assert.deepEqual(logos(root, '.classroom-teacher summary'), [undefined]);
});

test('the selected classroom shows its own mark even before anyone checks in', async t => {
  const root = await open(t, { organizations: [church], assigned: [], query: 'station=0&session=service' });
  const picker = root.querySelector('[aria-label="Station"]');
  for (const [id, mark] of [['0', lion], ['3', lion], ['5', undefined]]) {
    picker.value = id;
    picker.dispatchEvent(new picker.ownerDocument.defaultView.Event('change'));
    assert.deepEqual(logos(root, '#classroom-roster > h2'), [mark]);
  }
});

test('the classroom and teacher rosters show staffing, room totals and four keyboard-accessible care lists', async t => {
  for (const query of ['station=0&session=service', 'teacher=1&class=0']) {
    const root = await open(t, { organizations: [church], query, simulateAttendance: true });
    const roster = root.querySelector('#classroom-roster') || root;
    for (const section of [roster, ...root.querySelectorAll('#attendance-board')]) {
      assert.deepEqual(Array.from(section.querySelectorAll('.classroom-staffing dd'), node => node.textContent), Object.values(team));
      assert.match(section.textContent, /2\/6 · 4 open/);
      assert.match(section.textContent, /3 check-ins.*vs\. 0 on Sunday, Dec 27, 2026/);
    }
    const tabs = [...roster.querySelectorAll('[role=tab]')];
    assert.deepEqual(tabs.map(tab => tab.dataset.color), ['red', 'yellow', 'green', 'blue']);
    const pane = roster.querySelector('[role=tabpanel]');
    for (const [index, tab] of tabs.entries()) {
      assert.equal(tab.getAttribute('aria-selected'), 'true');
      assert.equal(tab.tabIndex, 0);
      assert.equal(pane.getAttribute('aria-labelledby'), tab.id);
      assert.deepEqual(Array.from(pane.querySelectorAll('h4, li'), node => node.textContent), [examples[index].name]);
      tab.dispatchEvent(new tab.ownerDocument.defaultView.KeyboardEvent('keydown', { key: 'ArrowRight' }));
    }
    assert.equal(tabs[0].getAttribute('aria-selected'), 'true');
  }
});

test('roster times and staff attribution agree across the campus midnight boundary', async t => {
  const root = await open(t, {
    organizations: [church], query: 'station=0&session=service', simulateAttendance: true,
    stationRows: [{ ...examples[0], status: 'checked_out',
      checked_in_at: '2027-01-04T05:45:00Z', checked_in_by_name: 'Chris Checkin',
      checked_out_at: '2027-01-04T06:05:00Z', checked_out_by_name: 'Terry Teacher' }]
  });
  const card = root.querySelector('#classroom-roster [data-attendance-id]');
  assert.equal(card.querySelector('.roster-line time').textContent, '11:45 PM');
  assert.match(card.querySelector('.classroom-status-chip').textContent, /12:05 AM/);
  const actorDetails = card.querySelector('p.classroom-muted').textContent;
  assert.match(actorDetails, /Checked in: 1\/3\/27, 11:45 PM · Chris Checkin/);
  assert.match(actorDetails, /Checked out: 1\/4\/27, 12:05 AM · Terry Teacher/);
});

test('only a classroom kiosk shows totals, including a prior Sunday with zero arrivals', async t => {
  const { window } = new JSDOM(read('classroom-kiosk.html'), {
    url: 'https://example.test/classroom-kiosk.html', runScripts: 'outside-only', pretendToBeVisual: true
  });
  t.after(() => window.close());
  const { document } = window;
  const site = { slug: 'champion-life', station_name: 'Station', session_name: 'Service' };
  let data = { ...site, mode: 'family' };
  window.scrollTo = () => {};
  window.CHAMPION_LIFE_SUPABASE = {};
  window.supabase = { createClient: () => ({ rpc: async () => ({ data }) }) };
  for (const file of ['room-configuration', 'print', 'kiosk']) window.eval(read('assets/js/classroom-checkin-' + file + '.js'));
  const pair = async () => {
    document.querySelector('#kiosk-code').value = '1234567890';
    document.querySelector('#kiosk-sign-in').click();
    await tick();
    assert.equal(document.querySelector('header img').getAttribute('src'), crown);
    assert.equal(document.querySelector('main img').getAttribute('src'), lion);
  };
  await pair();
  assert.equal(document.querySelector('#kiosk-family').hidden, false);
  assert.equal(document.querySelector('#kiosk-room').textContent, '');
  document.querySelector('#kiosk-sign-out').click();
  data = { ...site, ...totals, mode: 'classroom', room_name: 'Upper Elementary', checked_in_count: 2 };
  await pair();
  assert.equal(document.querySelector('#kiosk-count').textContent, '2');
  assert.equal(document.querySelector('#kiosk-capacity').textContent, 'Capacity 6 · 4 open');
  assert.match(document.querySelector('#kiosk-comparison').textContent, /3 arrivals.*0 at the same time on Sunday, Dec 27/);
  data = { ...data, capacity: null, prior_service_check_ins: null };
  document.dispatchEvent(new window.Event('visibilitychange'));
  await tick();
  assert.match(document.querySelector('#kiosk-room').textContent, /Capacity not set.*No matching service/);
  document.querySelector('#kiosk-sign-out').click();
  assert.equal(document.querySelector('#kiosk-room').textContent, '');
});

test('foreign, ambiguous and preview assignments do not use Champion Kids branding', async t => {
  const mixed = [rooms[0], { ...rooms[3], organization_id: other.id }];
  for (const options of [
    { organizations: [other], assigned: [mixed[1]] },
    { assigned: mixed, query: 'teacher=1&org=other' },
    { site: { tenantPreview: true } },
    { site: { tenantAccountSlug: other.slug } }
  ]) {
    const root = await open(t, options);
    assert.ok(root.querySelector('h3'));
    assert.equal(root.querySelector('img'), null);
  }
});
