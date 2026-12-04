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

async function testRuledChildrensMinistryGrants() {
  const publisher = "Children's Curriculum Publisher";
  const team = "Children's Ministry Team";
  const accounts = [
    { profile: 'katie-fowler', email: 'publisher@example.test', tags: [publisher] },
    { profile: 'danielle-shaffer', email: 'team@example.test', tags: [team] },
    { profile: 'jackson-shared', email: 'shared-jackson@example.test', tags: [team, publisher] },
    { profile: 'ungranted', email: 'no-kids@example.test', tags: [] }
  ];
  const { id: church } = await first("select id from organizations where slug = 'champion-life'");
  const setClaim = user => query("select set_config('request.jwt.claim.sub', $1, false)", [user]);
  const grantRuled = ({ profile }) => first(`
    select pg_temp.grant_ruled_childrens_ministry_access(
      $1, $2, 'Synthetic ruling for Kids only'
    ) payload`, [operator, profile]);
  const bindRuled = ({ profile, user, email, person }) => query(`
    insert into pg_temp.childrens_ministry_reviewed_accounts (profile, user_id, email, person_id)
    values ($1, $2, $3, $4)`, [profile, user, email, person]);

  // Set up reviewed account chains independently of the Kids grants.
  await setClaim(operator);
  for (const account of accounts) {
    account.user = randomUUID();
    await query('insert into auth.users (id, email, email_confirmed_at) values ($1,$2,now())',
      [account.user, account.email]);
    account.person = (await first(`select pg_temp.reviewed_kids_contact(
      $1, $2, null, null, $3, 'Test', $4, 'Synthetic reviewed chain'
    ) id`, [church, account.user, account.profile, account.email])).id;
  }
  await setClaim('');

  const [katie, danielle, jacksons, ungranted] = accounts;
  await assert.rejects(grantRuled(ungranted), /reviewed Kids profile/);
  await assert.rejects(grantRuled(katie), /private reviewed account binding/);
  await bindRuled({ ...katie, email: ungranted.email });
  await assert.rejects(grantRuled(katie), /verified Auth account/);
  await query(`update pg_temp.childrens_ministry_reviewed_accounts set email = $1, person_id = $2 where profile = $3`,
    [katie.email, danielle.person, katie.profile]);
  await assert.rejects(grantRuled(katie), /must already agree/);
  await query('update pg_temp.childrens_ministry_reviewed_accounts set person_id = $1 where profile = $2',
    [katie.person, katie.profile]);
  await bindRuled(danielle);
  await bindRuled(jacksons);
  await setClaim(ungranted.user);
  await db.exec('set role authenticated');
  await assert.rejects(grantRuled(katie));
  await assert.rejects(bindRuled({ ...ungranted, profile: jacksons.profile }));
  await db.exec('reset role');
  await setClaim('');

  for (const account of [katie, danielle, jacksons]) {
    const { payload } = await grantRuled(account);
    assert.deepEqual(payload, { profile: account.profile, person_id: account.person, tags: account.tags,
      can_publish: account.tags.includes(publisher) });
  }
  assert.deepEqual((await grantRuled(jacksons)).payload.tags, [team, publisher], 'the shared login is replayable');
  assert.equal((await first('select auth.uid() actor')).actor, null);

  for (const { user, person, profile, tags } of accounts) {
    const assignments = (await query(`select tag.name from organization_person_tags assignment
      join organization_tags tag on (tag.organization_id, tag.id) = (assignment.organization_id, assignment.tag_id)
      where assignment.person_id = $1 and assignment.active`, [person])).rows.map(row => row.name);
    assert.deepEqual(assignments.sort(), [...tags].sort(), `${profile} receives only its ruled tags`);
    assert.equal((await first('select count(*)::integer n from organization_people where user_id = $1', [user])).n, 1);
    assert.equal((await first('select count(*)::integer n from organization_staff_permissions where user_id = $1', [user])).n, 0);
    assert.equal((await first('select count(*)::integer n from organization_affiliations where user_id = $1', [user])).n, 0);

    await setClaim(user);
    await db.exec('set role authenticated');
    const { value } = await first('select public.childrens_ministry_context() value');
    assert.deepEqual(value.map(({ id, can_publish }) => ({ id, can_publish })),
      tags.length ? [{ id: church, can_publish: tags.includes(publisher) }] : [], profile);
    const areas = (await query('select area_key from portal_areas')).rows.map(row => row.area_key);
    assert.deepEqual(areas, tags.length ? ['childrens_ministry'] : [], `${profile} portal scope`);
    await db.exec('reset role');
  }
  await setClaim('');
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
  await testRuledChildrensMinistryGrants();
  console.log('Children’s Ministry operator grants passed verified chains, ruled Kids-only tags, denial and replay.');
} finally {
  await db.close();
}
