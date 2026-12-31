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

async function open(t, { organizations = [], assigned = rooms, query = 'teacher=1', site = {}, managed = false } = {}) {
  const { window } = new JSDOM(read('staff-classroom-check-in.html'), {
    url: 'https://example.test/staff-classroom-check-in.html?' + query, runScripts: 'outside-only'
  });
  t.after(() => window.close());
  window.CHAMPION_LIFE_SUPABASE = site;
  if (managed) window.kidsPrinter = async action => action === 'list' ? ['KidsDesk'] : true;
  window.ChampionLifeAuth = {
    getUser: async () => ({ id: 'teacher', email: 'teacher@example.invalid' }),
    client: {
      auth: { onAuthStateChange() {} },
      async rpc(name, args) {
        if (name === 'classroom_checkin_context') return { data: organizations };
        if (name === 'classroom_teacher_resources') return { data: args.p_action === 'classes' ? assigned : [] };
        if (name === 'classroom_checkin_staff' && args.p_action === 'bootstrap') {
          return { data: {
            role: 'station', rooms, campuses: [{ id: 'main', name: 'Main', time_zone: 'America/Chicago' }],
            stations: rooms.map(room => ({
              id: room.id, name: room.name, room_id: managed ? null : room.id, campus_id: 'main', mode: managed ? 'volunteer' : 'classroom'
            })),
            sessions: [{ id: 'service', campus_id: 'main', name: 'Service', starts_at: '2027-01-03T16:00:00Z' }]
          } };
        }
        throw new Error('Unexpected request ' + name);
      }
    }
  };
  for (const file of ['room-configuration', 'print', 'staff']) {
    window.eval(read('assets/js/classroom-checkin-' + file + '.js'));
  }
  await tick();
  return window.document.querySelector('#classroom-workspace');
}

const logos = (root, selector) => Array.from(root.querySelectorAll(selector),
  node => node.querySelector('img.classroom-room-logo')?.getAttribute('src'));

test('assigned rooms keep their names and the selected room repeats its mark', async t => {
  const root = await open(t, { query: 'teacher=1&class=4' });
  assert.deepEqual(Array.from(root.querySelectorAll('h3'), node => node.textContent), names);
  assert.deepEqual(logos(root, 'h3'), [lion, lion, lion, crown, crown, undefined]);
  assert.deepEqual(logos(root, 'h2'), [undefined, crown]);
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
  for (const [id, mark] of [['0', lion], ['3', crown], ['5', undefined]]) {
    picker.value = id;
    picker.dispatchEvent(new picker.ownerDocument.defaultView.Event('change'));
    assert.deepEqual(logos(root, '#classroom-roster > h2'), [mark]);
  }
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

test('direct label selection survives station changes without following staff to a different desk', async t => {
  const root = await open(t, { organizations: [church], assigned: [], query: 'station=0', managed: true });
  const printer = () => root.querySelector('[aria-label="Label printer for this tab"]');
  const station = root.querySelector('[aria-label="Station"]');
  async function change(picker, value) {
    picker.value = value;
    picker.dispatchEvent(new picker.ownerDocument.defaultView.Event('change'));
    await tick();
  }
  await change(printer(), 'KidsDesk');
  assert.match(root.textContent, /Queue accepting labels/);
  await change(station, '1');
  assert.equal(printer().value, '');
  await change(station, '0');
  assert.equal(printer().value, 'KidsDesk');
});
