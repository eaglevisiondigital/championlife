import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { localPostgres } from './local-postgres.mjs';
import { nmiMigrationOrder } from './migration-order.mjs';

const db = process.env.TEST_NATIVE_PG === '1' ? await localPostgres() : new PGlite();
const root = new URL('../../', import.meta.url);
const read = path => readFileSync(new URL(path, root), 'utf8');
const query = (sql, args = []) => db.query(sql, args);
const value = async (sql, args) => (await query(sql, args)).rows[0]?.value;

async function as(role, uid = '') {
  await db.exec('reset role');
  await query("select set_config('request.jwt.claim.sub', $1, false)", [uid]);
  if (role !== 'postgres') await db.exec(`set role ${role}`);
}

const claim = () => value('select public.guest_flow_claim_dream_track() as value');
const issue = (org, event, email, person) =>
  value('select private.guest_flow_signup_path($1, $2, $3, $4) as value', [org, event, email, person]);

try {
  await db.exec(read('tools/backend-tests/fixtures/supabase-test-bootstrap.sql'));
  await db.exec('alter table auth.users add column deleted_at timestamptz, add column banned_until timestamptz');
  await db.exec(read('supabase/bootstrap/automatic-rls.sql'));
  for (const file of nmiMigrationOrder) {
    await db.exec(read(`supabase/migrations/${file}`));
    if (file === '20261018121900_allow_huntsville_decision_registrations.sql') {
      await db.exec(read('supabase/release/dream-track-v1-forward-candidate.sql'));
    }
  }

  const org = await value("select id as value from public.organizations where slug = 'champion-life'");
  const otherOrg = await value("select id as value from public.organizations where slug = 'sowgo'");
  const email = 'guest-signup@example.test';
  const guest = randomUUID();
  const other = randomUUID();
  const expired = randomUUID();
  const unverified = randomUUID();
  const target = randomUUID();
  await query(`insert into auth.users(id, email, email_confirmed_at)
    values ($1, $2, now()), ($3, 'different@example.test', now()),
    ($4, 'expired@example.test', now()), ($5, 'unverified@example.test', null)`,
  [guest, email, other, expired, unverified]);
  async function register(lastName, address, phone) {
    const request = randomUUID();
    const payload = { first_name: 'Fixture', last_name: lastName, email: address, phone, communications_consent: true };
    assert.deepEqual(await value("select public.guest_flow_submit('visit', $1, $2, $3) as value",
      [request, payload, 'a'.repeat(64)]), { accepted: true });
    return value('select person_id as value from private.guest_flow_submissions where id = $1', [request]);
  }
  const person = await register('Guest', email, '2565550101');
  const expiredPerson = await register('Expired', 'expired@example.test', '2565550102');
  const expiredEvent = randomUUID();
  await query(`insert into private.guest_delivery_events(id, organization_id, kind, title, href, guest_person_id)
    values ($1, $2, 'second-visit', 'Fixture', '/staff-guests.html', $3),
    ($4, $2, 'manual-follow-up', 'Fixture', '/staff-guests.html', $5)`,
  [target, org, person, expiredEvent, expiredPerson]);

  await assert.rejects(() => issue(otherOrg, target, email, person), { code: '22023' });
  assert.equal(await issue(org, target, 'other@example.test', person), '/guest-dream-track.html');
  assert.equal(await value('select count(*)::int as value from private.guest_dream_track_invites'), 0);
  assert.equal(await issue(org, target, email.toUpperCase(), person), '/guest-dream-track.html');
  await issue(org, target, email, person);
  await issue(org, expiredEvent, 'expired@example.test', expiredPerson);
  await query("update private.guest_dream_track_invites set expires_at = now() - interval '1 second' where event_id = $1", [expiredEvent]);
  await issue(org, expiredEvent, 'expired@example.test', expiredPerson);
  assert.equal(await value('select count(*)::int as value from private.guest_dream_track_invites'), 2);

  await as('anon');
  await assert.rejects(claim, { code: '42501' });
  await as('authenticated', other);
  await assert.rejects(() => issue(org, target, email, person), { code: '42501' });
  assert.equal(await claim(), false);
  await as('authenticated', expired);
  assert.equal(await claim(), false);
  await as('authenticated', unverified);
  await assert.rejects(claim, { code: '42501' });

  await as('authenticated', guest);
  assert.equal(await claim(), true);
  assert.equal(await claim(), true);
  const course = await value("select public.dream_track('dashboard', '{}'::jsonb) as value");
  assert.equal(course.enrolled, true);
  assert.equal(course.lessons[0].unlocked, true);
  await as('postgres');
  assert.equal(await value("select count(*)::int as value from public.course_audit where action = 'guest_verified_email_invite_accepted'"), 1);
  assert.equal(await value('select person_id as value from public.course_completions where enrollment_id = $1', [course.enrollment_id]), person);
  console.log('PASS guest Dream Track invitations require the intended verified email, expire, and enroll once in the existing course');
} finally {
  await db.close();
}
