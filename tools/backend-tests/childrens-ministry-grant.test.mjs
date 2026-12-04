import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { localPostgres } from './local-postgres.mjs';
import { childrensMinistryMigrationOrder } from './migration-order.mjs';

const db = process.env.TEST_NATIVE_PG === '1' ? await localPostgres() : new PGlite();
const root = new URL('../../', import.meta.url);
const migrations = new URL('supabase/migrations/', root);
const [accessMigration] = childrensMinistryMigrationOrder;
const read = (path, base = root) => readFileSync(new URL(path, base), 'utf8');
const query = (sql, args = []) => db.query(sql, args);
const first = async (sql, args) => (await query(sql, args)).rows[0];
const operator = randomUUID();
const fullPublisher = randomUUID();
const sharedMemberLogin = randomUUID();
const memberTeacher = randomUUID();
const unverified = randomUUID();
const keys = ['people.read', 'people.create', 'people.update', 'staff.manage',
  'portal.manage', 'tags.read', 'tags.manage', 'outreach.view'];

function grant(user, role, name, email, staff = [], churchPerson = null, outreachPerson = null) {
  return first(`select pg_temp.grant_childrens_ministry_access(
    $1, $2, $3, $4, 'Example', $5, $6, $7, $8, 'Synthetic access approval'
  ) payload`, [operator, user, email, name, churchPerson, outreachPerson, role, staff]);
}

try {
  await db.exec(read('tools/backend-tests/fixtures/supabase-test-bootstrap.sql'));
  await db.exec(`alter table auth.users add column deleted_at timestamptz,
    add column banned_until timestamptz`);
  await db.exec(read('supabase/bootstrap/automatic-rls.sql'));
  for (const migration of readdirSync(migrations)
    .filter(name => name.endsWith('.sql') && name <= accessMigration).sort()) {
    await db.exec(read(migration, migrations));
  }
  const people = [
    [operator, 'operator@example.test'],
    [fullPublisher, 'staff-publisher@example.test'],
    [sharedMemberLogin, 'shared-member@example.test'],
    [memberTeacher, 'member-teacher@example.test'],
    [unverified, 'unverified@example.test']
  ];
  for (const [id, email] of people) {
    await query('insert into auth.users (id, email, email_confirmed_at) values ($1,$2,$3)',
      [id, email, id === unverified ? null : new Date()]);
  }
  await query(`insert into organization_staff_directory (organization_id, user_id, display_name)
    select id, $1, 'Synthetic Operator' from organizations where slug in ('champion-life', 'sowgo')`, [operator]);
  await query(`insert into organization_staff_permissions (organization_id, user_id, permission)
    select id, $1, key from organizations cross join unnest($2::text[]) as key
    where slug in ('champion-life', 'sowgo')`, [operator, keys]);

  await db.exec(read('supabase/release/childrens-ministry-grant.sql'));
  assert.equal((await first('select count(*)::integer n from organization_person_tags')).n, 0,
    'loading the operator script grants nothing');
  await db.exec('set role authenticated');
  await assert.rejects(grant(fullPublisher, 'full_publisher', 'Staff', people[1][1], keys));
  await db.exec('reset role');
  await assert.rejects(grant(unverified, 'member_publisher', 'Pending', people[4][1]), /verified Auth account/);
  await assert.rejects(grant(memberTeacher, 'member_teacher', 'Teacher', people[2][1]), /verified Auth account/);
  await assert.rejects(grant(fullPublisher, 'full_publisher', 'Staff', people[1][1],
    [...keys, 'payments.provider.activate']), /explicit staff permission list/);

  const staff = (await grant(fullPublisher, 'full_publisher', 'Staff', people[1][1], keys)).payload;
  assert.equal(staff.can_publish, true);
  assert.equal(staff.verified_people_chain, true);
  assert.equal(staff.outreach_person_id, null);
  assert.deepEqual(staff.staff_permissions, keys.sort());

  const shared = (await grant(sharedMemberLogin, 'member_publisher', 'Shared Login', people[2][1])).payload;
  const teacher = (await grant(memberTeacher, 'member_teacher', 'Teacher', people[3][1])).payload;
  assert.equal(shared.can_publish, true);
  assert.equal(teacher.can_publish, false);
  for (const record of [shared, teacher]) {
    assert.deepEqual(record.staff_permissions, []);
    assert.equal(record.church_member, true);
    assert.equal(record.dream_team_member, true);
    assert.equal(record.dream_track_badge_tag, true);
    assert.equal(record.dream_track_course_badge, null, 'the course module is absent from this preview schema');
    assert.equal(record.outreach_partner, true);
    const anchors = (await query(`select distinct human_id from organization_people
      where user_id = $1`, [record.user_id])).rows;
    assert.equal(anchors.length, 1, 'dual relationships share the same reviewed Person anchor');
  }

  await query(`select set_config('request.jwt.claim.sub',$1,false)`, [memberTeacher]);
  await db.exec('set role authenticated');
  assert.equal((await first('select public.childrens_ministry_context() value')).value[0].can_publish, false);
  assert.equal((await first(`select count(*)::integer n from portal_areas
    where area_key in ('church_member','dream_team','sowgo_partner')`)).n, 3);
  await db.exec('reset role');
  await query(`select set_config('request.jwt.claim.sub','',false)`);
  await assert.rejects(grant(memberTeacher, 'member_teacher', 'Teacher', people[3][1]), /pass its exact ID/);
  assert.deepEqual((await grant(memberTeacher, 'member_teacher', 'Teacher', people[3][1], [],
    teacher.church_person_id, teacher.outreach_person_id)).payload, teacher);
  assert.equal((await first('select count(*)::integer n from organization_people')).n, 5);
  assert.equal((await first('select count(*)::integer n from tag_workflow_notifications')).n, 0);
  assert.equal((await first('select auth.uid() actor')).actor, null, 'the operator audit identity is scoped to the grant');
  console.log('Children’s Ministry operator grants passed verified chain, roles, shared-email refusal and replay.');
} finally {
  await db.close();
}
