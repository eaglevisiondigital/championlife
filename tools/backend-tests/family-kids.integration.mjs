import assert from 'node:assert/strict';
import { test } from 'node:test';
import { openFamilyKidsFixture } from './family-kids.fixture.mjs';
import { syntheticTenant } from './serve-teams.fixture.mjs';

function shift(date, days) {
  const d = new Date(date + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

test('Family Hub Kids • disposable PostgreSQL replay and tenant isolation', async t => {
  const { as, db, query, scalar, pilot, org, members } = await openFamilyKidsFixture();
  t.after(() => db.close());
  const { admin, parent, child, slug } = pilot;
  const call = (actor, action = 'current', payload = {}, church = slug) =>
    as(actor?.user, actor ? 'authenticated' : 'anon', () =>
      scalar('select public.family_kids($1,$2,$3) as result', [church, action, payload]));
  const deny = operation => assert.rejects(operation, { code: '42501' });
  const invalid = operation => assert.rejects(operation, { code: '22023' });
  const otherCall = (actor, action, payload) => call(actor, action, payload, syntheticTenant);
  const initial = await call(admin, 'manage');
  const { today, settings } = initial;
  const lesson = {
    starts_on: today, published: true, version: 0, series: 'Synthetic pilot series', unit: '1',
    title: 'A week of kindness', summary: 'Look for someone to help.', recap: 'One small act can bring joy.',
    questions: ['Who was kind to you today?', 'What could you do tomorrow?'], activity: 'Make a thank-you card.',
    verses: [
      { reference: 'John 11:35', translation: 'KJV', text: 'Jesus wept.' },
      { reference: '1 Thessalonians 5:16', translation: 'KJV', text: 'Rejoice evermore.' }
    ],
    playlists: [{ name: 'Elementary', url: 'https://open.spotify.com/playlist/0123456789abcdefghijkl' }],
    games: ['scramble', 'puzzle']
  };

  await t.test('private RLS tables, auth-only invoker RPC and no raw access', async () => {
    assert.deepEqual(await query(`select relname,relrowsecurity from pg_class
      where relnamespace='private'::regnamespace and relname in ('family_kids_settings','family_kids_weeks')
      order by relname`), [
      { relname: 'family_kids_settings', relrowsecurity: true },
      { relname: 'family_kids_weeks', relrowsecurity: true }
    ]);
    assert.equal(await scalar("select prosecdef as result from pg_proc where oid='public.family_kids(text,text,jsonb)'::regprocedure"), false);
    for (const role of ['anon', 'authenticated', 'service_role']) {
      for (const table of ['family_kids_settings', 'family_kids_weeks']) {
        await deny(() => as(admin.user, role, () => query('select * from private.' + table)));
      }
    }
    await deny(() => call(null));
    await deny(() => as(null, 'authenticated', () => query("select public.family_kids('champion-life')")));
    await deny(() => call(parent, null));
    for (const actor of [parent, child]) {
      for (const action of ['manage', 'settings', 'save']) await deny(() => call(actor, action, lesson));
    }
  });

  await t.test('pilot defaults, same Family Hub account and no curriculum fabricated', async () => {
    assert.deepEqual(settings, { brand_name: 'Champion Kids', logo: 'lion', color: '#1265a8',
      timezone: 'America/Chicago', tier: 'home', pack: 'custom' });
    assert.equal(initial.can_manage, true);
    assert.deepEqual(initial.weeks, []);
    assert.equal(initial.week, null);
    for (const actor of [parent, child]) {
      const [household] = await as(actor.user, 'authenticated', () => scalar('select public.family_hub($1) as result', [slug]));
      assert.equal(household.organization_id, pilot.org);
      const home = await call(actor);
      assert.equal(home.can_manage, false);
      assert.equal(home.week, null);
      assert.ok(!Object.hasOwn(home, 'weeks'));
      assert.deepEqual(home, await call(actor, 'current', {}, pilot.org));
    }
  });

  await t.test('verified staff may manage without a household, but an unverified or conflicting account cannot', async () => {
    const hub = actor => as(actor.user, 'authenticated', () => scalar('select public.family_hub($1) as result', [slug]));
    assert.deepEqual(await hub(admin), []);
    assert.equal((await call(admin)).can_manage, true);

    // An active legacy staff directory entry can predate the People/member portal.
    const staff = { user: await scalar("insert into auth.users(id,email) values (gen_random_uuid(),'staff@pilot.example.invalid') returning id as result") };
    const params = [pilot.org, staff.user];
    await query("insert into public.organization_staff_directory(organization_id,user_id,display_name) values ($1,$2,'Staff only')", params);
    await query("insert into public.organization_staff_permissions(organization_id,user_id,permission) values ($1,$2,'staff.manage')", params);
    await deny(() => call(staff, 'manage'));
    await query('update auth.users set email_confirmed_at = now() where id = $1', [staff.user]);
    await deny(() => hub(staff));
    assert.equal((await call(staff)).can_manage, true);
    assert.deepEqual(await call(staff, 'manage'), initial);
    await deny(() => otherCall(staff, 'manage'));

    // A directory entry without a Person is no longer consistent once that
    // account acquires a Person. Do not grant setup until the links agree.
    await as(admin.user, 'postgres', () =>
      query("insert into public.organization_people(organization_id,user_id,first_name,last_name) values ($1,$2,'Staff','Example')", params));
    await deny(() => call(staff, 'manage'));
    await deny(() => call(staff));
  });

  await t.test('incomplete drafts stay private and stale writes cannot replace a newer lesson', async () => {
    const draft = { starts_on: today, series: 'Private draft', verses: [{ translation: 'WEB', text: '' }], playlists: [{ url: '' }] };
    const saved = await call(admin, 'save', draft);
    assert.equal(saved.week, null);
    assert.equal(saved.weeks[0].version, 1);
    assert.equal(saved.weeks[0].published, false);
    assert.doesNotMatch(JSON.stringify(await call(parent)), /Private draft/);
    await assert.rejects(() => call(admin, 'save', lesson), { code: '40001' });
    await invalid(() => call(admin, 'save', { ...saved.weeks[0], published: true }));
    const complete = await call(admin, 'save', { ...lesson, version: 1 });
    assert.deepEqual(complete.week, { ...lesson, version: 2 });
    const current = await call(parent);
    assert.deepEqual(current.week, complete.week);
    assert.deepEqual(await call(child), current);
    assert.doesNotMatch(JSON.stringify(current), /edited_by|edited_at|Private draft/);
    await assert.rejects(() => call(admin, 'save', { ...lesson, version: 1 }), { code: '40001' });
    assert.deepEqual((await call(parent)).week, complete.week);
  });

  await t.test('scheduled and past lessons hidden, seven-day boundary and unpublish enforced server-side', async () => {
    const future = { ...lesson, starts_on: shift(today, 7), title: 'Future week' };
    const past = { ...lesson, starts_on: shift(today, -7), title: 'Past week' };
    await call(admin, 'save', past);
    await call(admin, 'save', future);
    for (const days of [-6, 6]) await invalid(() => call(admin, 'save', { ...lesson, starts_on: shift(today, days) }));
    assert.doesNotMatch(JSON.stringify(await call(parent)), /Future week|Past week/);
    await invalid(() => call(parent, 'current', { today: future.starts_on }));
    const response = await call(admin, 'save', { ...lesson, version: 2, published: false });
    assert.equal(response.weeks.length, 3);
    assert.equal(response.week, null);
    assert.equal((await call(parent)).week, null);
    await call(admin, 'save', { ...lesson, version: 3 });
  });

  await t.test('two tenants see only their own class, roster of weeks, settings and brand', async () => {
    const otherAdmin = members.admin, otherParent = members.firstParent;
    const otherSettings = { brand_name: 'Harbor Kids', logo: 'none', color: '#256346', timezone: 'America/Chicago', tier: 'own', pack: 'own' };
    const otherLesson = { ...lesson, series: 'Harbor series', title: 'A second church' };
    await otherCall(otherAdmin, 'settings', otherSettings);
    const other = await otherCall(otherAdmin, 'save', otherLesson);
    assert.equal(other.organization_id, org);
    assert.deepEqual(other.settings, otherSettings);
    assert.equal(other.weeks.length, 1);
    assert.deepEqual((await otherCall(otherParent)).week, { ...otherLesson, version: 1 });
    assert.doesNotMatch(JSON.stringify([other, await otherCall(otherParent)]), /Champion|Synthetic pilot|Future week|lion|1265a8/);
    const home = await call(admin, 'manage');
    assert.deepEqual(home.settings, settings);
    assert.equal(home.weeks.length, 3);
    assert.doesNotMatch(JSON.stringify([home, await call(parent)]), /Harbor|second church|256346/);
    for (const action of ['current', 'manage', 'save', 'settings']) {
      const payload = action === 'save' ? lesson : action === 'settings' ? settings : {};
      for (const actor of [admin, parent]) {
        await deny(() => otherCall(actor, action, payload));
        await deny(() => call(actor, action, payload, org));
      }
      for (const actor of [otherAdmin, otherParent]) {
        await deny(() => call(actor, action, payload));
        await deny(() => call(actor, action, payload, pilot.org));
      }
    }
    await invalid(() => otherCall(otherAdmin, 'settings', settings));
    await invalid(() => otherCall(otherAdmin, 'settings', { ...otherSettings, logo: 'lion' }));
    await invalid(() => otherCall(otherAdmin, 'settings', { ...otherSettings, pack: 'dustin' }));
    await invalid(() => call(admin, 'settings', { ...settings, tier: 'own' }));
    await invalid(() => call(admin, 'settings', { ...settings, timezone: 'not/a-zone' }));
    await invalid(() => call(admin, 'settings', { ...settings, color: 'url(https://example.invalid)' }));
    for (const pack of ['dustin', 'custom', 'own']) {
      const changed = await otherCall(otherAdmin, 'settings', { ...otherSettings, tier: pack, pack });
      assert.equal(changed.settings.pack, pack);
      assert.equal(changed.week.title, otherLesson.title);
    }
  });

  await t.test('malformed lessons, tenant overrides, duplicate verses and unsafe playlist links are rejected', async () => {
    for (const bad of [
      { organization_id: org }, { summary: '   ' }, { recap: false }, { series: {} }, { activity: '\n' },
      { questions: ['one'] }, { questions: [1, 'two'] }, { questions: ['one', 'two', 'three', 'four'] },
      { verses: [lesson.verses[0], lesson.verses[0]] },
      { verses: [{ ...lesson.verses[0], translation: '' }, lesson.verses[1]] },
      { verses: [{ ...lesson.verses[0], script: 'extra' }, lesson.verses[1]] },
      { games: [] }, { games: ['scramble', 'scramble'] }, { games: ['../evil'] }, { games: ['unknown'] }, { games: ['puzzle', 'unexpected'] },
      { playlists: [] }, { playlists: [{ name: 'Class', url: 'javascript:alert(1)' }] },
      { playlists: [{ name: 'Class', url: 'https://open.spotify.com.evil.invalid/playlist/0123456789abcdefghijkl' }] }
    ]) await invalid(() => call(admin, 'save', { ...lesson, version: 4, ...bad }));
    assert.deepEqual((await call(parent)).week, { ...lesson, version: 4 });
  });

  await t.test('a scheduled week becomes current on the church date without a job or client date override', async () => {
    // These two real zones are 26 hours apart, so every test run straddles midnight.
    const west = await call(admin, 'settings', { ...settings, timezone: 'Etc/GMT+12' });
    const east = await scalar("select (statement_timestamp() at time zone 'Pacific/Kiritimati')::date::text as result");
    assert.ok(west.today < east);
    for (const w of west.weeks) await call(admin, 'save', { ...w, published: false });
    const prior = west.weeks.find(w => w.starts_on === east);
    await call(admin, 'save', { ...lesson, version: prior ? prior.version + 1 : 0, starts_on: east });
    assert.equal((await call(parent)).week, null);
    await call(admin, 'settings', { ...settings, timezone: 'Pacific/Kiritimati' });
    const local = await call(parent);
    assert.equal(local.today, east);
    assert.equal(local.week.starts_on, east);
    assert.deepEqual(local.week.verses, lesson.verses);
  });

  await t.test('the same published lesson spans consecutive server dates for daily rotation', async () => {
    // The offsets are exactly 24 hours apart. Both dates come from PostgreSQL.
    const west = await call(admin, 'settings', { ...settings, timezone: 'Etc/GMT+12' });
    for (const w of west.weeks.filter(w => w.published)) await call(admin, 'save', { ...w, published: false });
    const prior = west.weeks.find(w => w.starts_on === west.today);
    await call(admin, 'save', { ...lesson, version: prior?.version || 0, starts_on: west.today });
    const first = await call(parent);
    await call(admin, 'settings', { ...settings, timezone: 'Etc/GMT-12' });
    const second = await call(parent);
    assert.equal(first.today, first.week.starts_on);
    assert.equal(second.today, shift(first.today, 1));
    assert.deepEqual(first.week, second.week);
    assert.deepEqual(second.week.verses, lesson.verses);
  });

  await t.test('revoking access takes effect with the same session identity', async () => {
    await query('update auth.users set banned_until = now() + interval \'1 hour\' where id = $1', [parent.user]);
    await deny(() => call(parent));
    await query('update auth.users set deleted_at = now() where id = $1', [child.user]);
    await deny(() => call(child));
    await query("update public.organization_staff_permissions set revoked_at = now() where organization_id = $1 and user_id = $2 and permission = 'staff.manage'",
      [pilot.org, admin.user]);
    await deny(() => call(admin, 'manage'));
  });
});
