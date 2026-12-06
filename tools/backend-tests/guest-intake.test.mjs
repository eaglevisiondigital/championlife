import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { localPostgres } from './local-postgres.mjs';
import { nmiMigrationOrder } from './migration-order.mjs';

const root = new URL('../../', import.meta.url);
const read = (path) => readFileSync(new URL(path, root), 'utf8');
const native = process.env.TEST_NATIVE_PG === '1';
const db = native ? await localPostgres() : new PGlite();
const rows = async (sql, params = []) => (await db.query(sql, params)).rows;
const first = async (sql, params) => (await rows(sql, params))[0];
const record = async (payload) => (await first(
  'select public.record_guest_intake($1::jsonb) as receipt', [{ visitNumber: 1, interests: [], wantsPrayer: false, ...payload }]
)).receipt;
const prefill = async (tokenHash) => (await first(
  'select public.guest_intake_prefill($1::text) as fields', [tokenHash]
)).fields;

const prayerRoutes = async (requestId) => rows(`
  select recipient_name, status from private.guest_prayer_routes
  where prayer_request_id = $1 order by recipient_name
`, [requestId]);
const expectedRoutes = ['Pastor Danielle', 'Pastor Roddy', 'Tania Deer'].map(
  (recipient_name) => ({ recipient_name, status: 'assigned' })
);
const hashedToken = (token) => createHash('sha256').update(token).digest('hex');
const browserTokenHash = hashedToken('synthetic-guest-intake-test-token');

const firstGuest = {
  requestId: randomUUID(),
  firstName: 'Synthetic',
  lastName: 'Connection Card',
  email: 'preview.intake@example.test',
  phone: '850-555-0192',
  street: '123 Example Street',
  city: 'Fort Walton Beach',
  state: 'FL',
  zip: '32548',
  interests: ['Volunteering', 'Small Groups', 'Youth Ministry', "Children's Ministry", 'Prayer Request', "I'm New", "Women's Ministry", "Men's Ministry"],
  gender: 'Female',
  localArea: 'Moving Here',
  wantsPrayer: false,
  newReturnTokenHash: browserTokenHash
};
const prayerFromNotes = {
  requestId: randomUUID(), firstName: 'Notes', lastName: 'Fixture',
  notes: 'Please pray for my synthetic family this week.', wantsPrayer: true
};
const ordinaryNotes = {
  requestId: randomUUID(), firstName: 'Ordinary', lastName: 'Fixture',
  email: 'ordinary@example.test', notes: 'I found the church through a neighbor.', wantsPrayer: false
};
const clean = { requestId: randomUUID(), firstName: 'Minimum', lastName: 'Fixture' };

try {
  await db.exec(read('tools/backend-tests/fixtures/supabase-test-bootstrap.sql'));
  await db.exec(read('supabase/bootstrap/automatic-rls.sql'));
  for (const migration of nmiMigrationOrder) await db.exec(read(`supabase/migrations/${migration}`));

  const organization = await first("select id from public.organizations where slug = 'champion-life'");
  const other = await first("select id from public.organizations where slug = 'sowgo'");
  const privateTables = [
    'guest_intake_profiles', 'guest_registrations', 'guest_prayer_requests', 'guest_prayer_routes', 'guest_team_notifications'
  ];
  const boundaryCounts = () => first(`select
    (select count(*)::integer from private.nmi_giving_checkouts) as checkouts,
    (select count(*)::integer from private.nmi_giving_receipt_outbox) as receipts,
    (select count(*)::integer from private.payment_ops_events) as payment_events`);
  const paymentBefore = await boundaryCounts();

  for (const role of ['anon', 'authenticated']) {
    await db.exec(`set role ${role}`);
    await assert.rejects(() => record(firstGuest), { code: '42501' });
    await assert.rejects(() => prefill(browserTokenHash), { code: '42501' });
    for (const table of privateTables) {
      await assert.rejects(() => rows(`select * from private.${table}`), { code: '42501' });
    }
    await db.exec('reset role');
  }

  await db.exec('set role service_role');
  const checked = await record(firstGuest);
  assert.equal(checked.visitNumber, 1);
  assert.equal(checked.issueReturnToken, true);
  const replay = await record(firstGuest);
  assert.deepEqual(replay, { ...checked, replayed: true }, 'retry returns the same receipt and writes no duplicate rows');
  await assert.rejects(() => record({ ...firstGuest, lastName: 'Changed' }), { code: '23505' });
  assert.equal(await prefill(null), null);
  assert.equal(await prefill(hashedToken('wrong synthetic token')), null);
  const initialProfile = await prefill(browserTokenHash);
  assert.deepEqual(initialProfile, Object.fromEntries(
    ['firstName', 'lastName', 'email', 'phone', 'street', 'city', 'state', 'zip', 'gender', 'localArea']
      .map((field) => [field, firstGuest[field]])
  ), 'the bound token returns only editable fields');

  const secondFields = {
    visitNumber: 2, requestId: randomUUID(), returnTokenHash: browserTokenHash,
    phone: '850-555-0193', city: 'Destin', street: ' ', interests: ['Small Groups']
  };
  const second = await record(secondFields);
  assert.equal(second.personId, checked.personId, 'bound return matches with optional names left blank');
  assert.notEqual(second.registrationId, checked.registrationId, 'the second visit gets its own registration');
  assert.equal(second.visitNumber, 2);
  assert.equal(second.guestTeamNotificationId, null);
  assert.deepEqual(await record(secondFields), { ...second, replayed: true }, 'replaying the second visit leaves the count unchanged');
  assert.deepEqual(await prefill(browserTokenHash), { ...initialProfile, phone: secondFields.phone, city: secondFields.city },
    'new details update the known person and empty fields preserve saved values');

  await assert.rejects(() => record({
    visitNumber: 3, requestId: randomUUID(), firstName: firstGuest.firstName, lastName: firstGuest.lastName
  }), { code: '42501' }, 'a return without token or established matching contact cannot update or create a person');
  await assert.rejects(() => record({
    visitNumber: 3, requestId: randomUUID(), firstName: firstGuest.firstName, lastName: firstGuest.lastName,
    email: firstGuest.email, phone: firstGuest.phone
  }), { code: '42501' }, 'a supplied conflicting phone prevents a manual match');

  const third = await record({
    visitNumber: 3, requestId: randomUUID(), firstName: firstGuest.firstName, lastName: firstGuest.lastName,
    email: firstGuest.email.toUpperCase(), phone: '(850) 555-0193', localArea: 'Yes',
    notes: 'Please pray for our synthetic community.', wantsPrayer: true
  });
  assert.equal(third.personId, checked.personId, 'normalized email, phone and name match the existing person');
  assert.equal(third.visitNumber, 3);
  assert.equal(third.guestTeamNotificationId, null);
  assert.equal(third.issueReturnToken, false, 'a manual match cannot issue a profile token');
  assert.equal((await prefill(browserTokenHash)).localArea, 'Yes');

  const reportedSecond = await record({ visitNumber: 2, requestId: randomUUID(), returnTokenHash: browserTokenHash });
  assert.equal(reportedSecond.visitNumber, 3, 'a lower reported visit cannot downgrade a known guest');
  assert.equal(reportedSecond.personId, checked.personId);
  assert.equal(reportedSecond.guestTeamNotificationId, null);

  const otherBrowserHash = hashedToken('another-synthetic-browser-token');
  const reportedFirst = await record({
    visitNumber: 1, requestId: randomUUID(), firstName: firstGuest.firstName, lastName: firstGuest.lastName,
    email: firstGuest.email, newReturnTokenHash: otherBrowserHash
  });
  assert.equal(reportedFirst.personId, checked.personId);
  assert.equal(reportedFirst.guestTeamNotificationId, null, 'an existing registered guest gets no duplicate first-visit notice');
  assert.equal(reportedFirst.issueReturnToken, false, 'knowledge of name and email cannot gain access to prefill');
  assert.equal(await prefill(otherBrowserHash), null);
  assert.equal((await prefill(browserTokenHash)).email, firstGuest.email);

  const notes = await record(prayerFromNotes);
  const ordinary = await record({ ...ordinaryNotes, returnTokenHash: browserTokenHash });
  assert.notEqual(ordinary.personId, checked.personId, 'a shared browser can register a different first-time guest');
  const ordinaryReturn = await record({
    visitNumber: 2, requestId: randomUUID(), firstName: ordinaryNotes.firstName, lastName: ordinaryNotes.lastName,
    email: ordinaryNotes.email, phone: '850-555-0194'
  });
  assert.equal(ordinaryReturn.personId, ordinary.personId, 'manual return can complete an empty, unclaimed contact field');
  assert.equal(ordinaryReturn.guestTeamNotificationId, null);
  const minimum = await record(clean);
  await assert.rejects(() => record({ ...clean, requestId: randomUUID(), firstName: ' ' }));
  await assert.rejects(() => record({ ...clean, requestId: randomUUID(), interests: ['Unlisted interest'] }));
  await assert.rejects(() => record({ ...clean, requestId: randomUUID(), visitNumber: 4 }));
  await assert.rejects(() => rows('select * from private.guest_intake_profiles'), { code: '42501' });
  await db.exec('reset role');

  // Fail the last write inside the SQL transaction and ensure earlier writes roll back.
  await db.exec('alter table private.guest_team_notifications add constraint fixture_reject_notification check (false) not valid');
  await db.exec('set role service_role');
  await assert.rejects(() => record({
    requestId: randomUUID(), firstName: 'Rollback', lastName: 'Fixture',
    email: 'rollback@example.test', interests: ['Prayer Request']
  }), { code: '23514' });
  await db.exec('reset role');
  await db.exec('alter table private.guest_team_notifications drop constraint fixture_reject_notification');
  assert.equal(await first("select id from public.organization_people where email = 'rollback@example.test'"), undefined);
  assert.equal((await first('select count(*)::integer n from private.guest_intake_write_context')).n, 0);

  const person = await first(`
    select p.id, p.first_name, p.last_name, lower(p.email) as email, a.id as human_id
    from public.organization_people p join private.people a on a.id = p.human_id
    where p.id = $1 and p.organization_id = $2
  `, [checked.personId, organization.id]);
  assert.ok(person.human_id, 'guest is anchored to the canonical People system');
  assert.deepEqual([person.first_name, person.last_name, person.email], [firstGuest.firstName, firstGuest.lastName, firstGuest.email]);
  assert.equal((await first(`select count(*)::integer n from public.organization_people
    where organization_id = $1 and lower(email) = $2`, [organization.id, firstGuest.email])).n, 1);
  assert.equal((await first(`select count(*)::integer n from public.organization_people
    where organization_id = $1 and lower(email) = $2`, [other.id, firstGuest.email])).n, 0);
  assert.deepEqual(await rows(`select relationship from public.person_organization_relationships
    where organization_id = $1 and person_id = $2 and active`, [organization.id, checked.personId]), [{ relationship: 'guest' }]);
  assert.deepEqual(await first('select phone from public.organization_people where id = $1', [ordinary.personId]), { phone: '850-555-0194' });

  const userTags = await rows(`
    select t.name from public.organization_person_tags a
    join public.organization_tags t on t.organization_id = a.organization_id and t.id = a.tag_id
    where a.organization_id = $1 and a.person_id = $2 and a.active and t.active
  `, [organization.id, checked.personId]);
  assert.deepEqual(userTags.map(({ name }) => name).sort(), [...firstGuest.interests].sort());

  const registration = await first(`
    select person_id, classification, visit_classification, requested_visit, visit_number,
      street_address, city, state, postal_code, gender, local_area, interests
    from private.guest_registrations where id = $1 and organization_id = $2
  `, [checked.registrationId, organization.id]);
  assert.deepEqual(registration, {
    person_id: person.id, classification: 'first_time_guest', visit_classification: 'first_visit', requested_visit: 1, visit_number: 1,
    street_address: firstGuest.street, city: firstGuest.city, state: firstGuest.state, postal_code: firstGuest.zip,
    gender: firstGuest.gender, local_area: firstGuest.localArea, interests: firstGuest.interests
  });
  assert.deepEqual(await rows(`
    select person_id, classification, visit_classification, requested_visit, visit_number
    from private.guest_registrations where id in ($1, $2) order by visit_number
  `, [second.registrationId, third.registrationId]), [
    { person_id: person.id, classification: 'returning_guest', visit_classification: 'second_visit', requested_visit: 2, visit_number: 2 },
    { person_id: person.id, classification: 'returning_guest', visit_classification: 'third_visit', requested_visit: 3, visit_number: 3 }
  ]);
  assert.deepEqual(await first(`
    select visit_number, city, postal_code, local_area from private.guest_intake_profiles
    where organization_id = $1 and person_id = $2
  `, [organization.id, person.id]), { visit_number: 3, city: 'Destin', postal_code: firstGuest.zip, local_area: 'Yes' });

  assert.ok(checked.prayerRequestId, 'checking Prayer Request fires even when the notes field is empty');
  assert.ok(notes.prayerRequestId, 'a prayer request in the notes fires without a checked interest');
  assert.deepEqual(await prayerRoutes(checked.prayerRequestId), expectedRoutes);
  assert.deepEqual(await prayerRoutes(notes.prayerRequestId), expectedRoutes);
  assert.deepEqual(await prayerRoutes(third.prayerRequestId), expectedRoutes);
  assert.deepEqual(await first('select registration_id, request_text from private.guest_prayer_requests where id = $1', [notes.prayerRequestId]), {
    registration_id: notes.registrationId, request_text: prayerFromNotes.notes
  });
  assert.equal((await first('select notes from private.guest_registrations where id = $1', [notes.registrationId])).notes, null);
  assert.equal(ordinary.prayerRequestId, null);
  assert.equal(minimum.prayerRequestId, null);
  assert.equal((await first('select notes from private.guest_registrations where id = $1', [ordinary.registrationId])).notes, ordinaryNotes.notes);
  assert.equal((await first('select count(*)::integer n from private.guest_prayer_requests')).n, 3);

  for (const { registrationId, guestTeamNotificationId } of [checked, notes, ordinary, minimum]) {
    assert.deepEqual(await first(`
      select recipient_key, status from private.guest_team_notifications
      where id = $1 and organization_id = $2 and registration_id = $3
    `, [guestTeamNotificationId, organization.id, registrationId]), { recipient_key: 'guest_team', status: 'pending' });
  }
  assert.equal((await first('select count(*)::integer n from private.guest_registrations')).n, 9);
  assert.equal((await first('select count(*)::integer n from private.guest_team_notifications')).n, 4);
  assert.deepEqual(await boundaryCounts(), paymentBefore, 'guest intake leaves checkout, receipts, and payment operations untouched');

  console.log(`PASS guest intake (${native ? 'native PostgreSQL' : 'PGlite'}). First through third visit classification, one canonical person, authorized prefill and contact updates, all eight interest tags, three named prayer routes, first-visit notifications, retry and access boundaries.`);
} finally {
  await db.close();
}
