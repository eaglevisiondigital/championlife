import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { localPostgres } from './local-postgres.mjs';
import { nmiMigrationOrder } from './migration-order.mjs';

const db = process.env.TEST_NATIVE_PG === '1' ? await localPostgres() : new PGlite();
const root = new URL('../../', import.meta.url);
const migrations = new URL('supabase/migrations/', root);
const provisionScript = process.argv[2];
const read = (path, base = root) => readFileSync(new URL(path, base), 'utf8');
const query = (sql, args) => db.query(sql, args);
const row = async (sql, args) => (await query(sql, args)).rows[0];
const denied = operation => assert.rejects(operation, { code: '42501' });
const starts = '2027-01-03T16:00:00Z';

async function actor(user, role = user ? 'authenticated' : 'postgres') {
  await db.exec('reset role');
  await query("select set_config('request.jwt.claim.sub', $1, false)", [user || '']);
  if (role !== 'postgres') await db.exec('set role ' + role);
}

async function makePerson(org, name, user = null) {
  const person = randomUUID();
  await query('insert into private.people(id) values ($1)', [person]);
  await query(`insert into public.organization_people(id, human_id, organization_id, user_id, first_name, last_name)
    values ($1, $1, $2, $3, $4, 'Fixture')`, [person, org, user, name]);
  return person;
}

try {
  await db.exec(read('tools/backend-tests/fixtures/supabase-test-bootstrap.sql'));
  await db.exec('alter table auth.users add column banned_until timestamptz, add column deleted_at timestamptz');
  await db.exec(read('supabase/bootstrap/automatic-rls.sql'));
  for (const file of nmiMigrationOrder) {
    await db.exec(read(file, migrations));
  }
  await db.exec(read('supabase/release/tenant-identity-forward-candidate.sql'));
  await db.exec(read('supabase/release/tenant-dashboard-access-forward-candidate.sql'));
  await db.exec(read('supabase/release/tenant-account-home-forward-candidate.sql'));

  const org = (await row("select id from public.organizations where slug = 'champion-life'")).id;
  const other = (await row("select id from public.organizations where slug = 'sowgo'")).id;
  const [administrator, manager, reader] = Array.from({ length: 3 }, () => randomUUID());
  for (const user of [administrator, manager, reader]) {
    await query('insert into auth.users(id, email, email_confirmed_at) values ($1, $2, now())', [user, user + '@example.test']);
  }
  await db.exec('alter table public.organization_people disable trigger user');
  const managerPerson = await makePerson(org, 'Manager', manager);
  const readerPerson = await makePerson(org, 'Reader', reader);
  const youth = await makePerson(org, 'Youth');
  const worship = await makePerson(org, 'Worship');
  const inactive = await makePerson(org, 'Inactive');
  const outOfTenant = await makePerson(other, 'Other tenant');
  await db.exec('alter table public.organization_people enable trigger user');
  for (const [person, user] of [[managerPerson, manager], [readerPerson, reader]]) {
    await query(`insert into public.portal_account_links(organization_id, person_id, user_id, verification_note)
      values ($1, $2, $3, 'Verified synthetic fixture')`, [org, person, user]);
    await query(`insert into public.organization_staff_directory(organization_id, user_id, person_id, display_name)
      values ($1, $2, $3, 'Scoped fixture')`, [org, user, person]);
  }

  await db.exec(read('supabase/release/team-serving-access-forward-candidate.sql'));
  if (provisionScript) {
    await query(`insert into public.organization_staff_directory (organization_id, user_id, display_name)
      values ($1, $2, 'Fixture Operator')`, [org, administrator]);
    await query(`insert into public.organization_staff_permissions (organization_id, user_id, permission)
      select $1, $2, unnest(array['staff.manage', 'people.read', 'tags.read', 'tags.manage'])`, [org, administrator]);
    const fixtureProvision = readFileSync(provisionScript, 'utf8')
      .replace('owner_id uuid := null', `owner_id uuid := '${administrator}'`)
      .replace("recipient_email text := ''", `recipient_email text := '${manager}@example.test'`);
    await db.exec(fixtureProvision);
    await db.exec(fixtureProvision);
    const provisioned = (await query(`select count(*)::integer as count from private.team_serving_grants
      where organization_id = $1 and user_id = $2 and person_id = $3 and granted_by = $4 and can_manage`,
    [org, manager, managerPerson, administrator])).rows[0];
    assert.equal(provisioned.count, 2);
  }
  await db.exec('alter table public.organization_departments disable trigger user');
  for (const [team, name] of [['youth', 'Champion Youth'], ['worship', 'Worship']]) {
    const department = (await row(provisionScript
      ? 'select id from public.organization_departments where organization_id = $1 and name = $2'
      : 'insert into public.organization_departments(organization_id, name) values ($1, $2) returning id', [org, name])).id;
    if (!provisionScript) await query('insert into private.team_serving_departments values ($1, $2, $3)', [org, team, department]);
    for (const [user, person, manages] of [[manager, managerPerson, true], [reader, readerPerson, false]]) {
      if (!manages && team === 'worship') continue;
      if (provisionScript && manages) continue;
      await query(`insert into private.team_serving_grants
        (organization_id, user_id, person_id, team_key, department_id, can_manage, reason, granted_by)
        values ($1, $2, $3, $4, $5, $6, 'Synthetic test grant', $7)`, [org, user, person, team, department, manages, administrator]);
    }
    for (const [person, active] of [[team === 'youth' ? youth : worship, true], [inactive, false]]) {
      await query(`insert into public.person_department_affiliations(organization_id, person_id, department_id, active)
        values ($1, $2, $3, $4)`, [org, person, department, active]);
    }
  }
  await db.exec('alter table public.organization_departments enable trigger user');

  const initialAssignments = [
    [org, youth, 'youth', 'Champion Youth', 'Check-in'], [org, youth, 'kids', 'Champion Kids', 'Nursery'],
    [org, worship, 'other', 'Worship', 'Vocals'], [org, worship, 'other', 'Worship setup', 'Setup'],
    [org, worship, 'other', 'worship', 'Alternate spelling'], [other, outOfTenant, 'youth', 'Champion Youth', 'Other tenant']
  ];
  const assignmentIds = [];
  for (const [tenant, volunteer, area, name, role] of initialAssignments) {
    const { id } = await row(`insert into private.person_serving_entries
      (organization_id, person_id, area, area_name, role, starts_at, created_by)
      values ($1, $2, $3, $4, $5, $6, $7) returning id`, [tenant, volunteer, area, name, role, starts, administrator]);
    assignmentIds.push(id);
  }

  const workspace = async (action, team, payload = {}, organization = org) =>
    (await row('select public.team_serving_workspace($1, $2, $3, $4) as data', [action, organization, team, payload])).data;
  const context = () => workspace('context', null, {}, null);
  const newAssignment = { person_id: youth, role: 'Serving desk', starts_at: starts };
  await actor(null, 'anon');
  await denied(context);
  await actor(reader);
  assert.deepEqual((await context()).teams.map(team => [team.team_key, team.can_manage]), [['youth', false]]);
  assert.deepEqual((await workspace('list', 'youth')).items.map(item => item.id), [assignmentIds[0]]);
  await denied(() => workspace('list', 'worship'));
  await denied(() => workspace('roster', 'youth'));
  await denied(() => workspace('add', 'youth', newAssignment));

  await actor(manager);
  assert.deepEqual((await context()).teams.map(team => [team.team_key, team.can_manage]), [['worship', true], ['youth', true]]);
  const home = (await row("select public.tenant_account_home_access('champion-life') as data")).data;
  assert.ok(home.dashboard_ids.includes('serve-teams'));
  assert.equal(home.finance.staff, false);
  assert.equal(home.features.outreach_finance, false);
  assert.deepEqual((await workspace('list', 'worship')).items.map(item => item.id), [assignmentIds[2]]);
  assert.deepEqual((await workspace('roster', 'youth')).items, [{ id: youth, person_name: 'Youth Fixture' }]);
  assert.deepEqual((await workspace('roster', 'worship')).items, [{ id: worship, person_name: 'Worship Fixture' }]);
  await denied(() => workspace('list', 'youth', {}, other));
  await denied(() => workspace('list', 'Worship'));
  await denied(() => workspace('add', 'youth', { ...newAssignment, person_id: worship }));
  await denied(() => workspace('remove', 'worship', { id: assignmentIds[0], revision: 1 }));
  await denied(() => workspace('remove', 'youth', { id: assignmentIds[1], revision: 1 }));
  await denied(() => query('select public.staff_person_serving($1, $2, $3)', [org, youth, 'read']));
  await denied(() => query('select * from private.team_serving_grants'));
  await assert.rejects(() => workspace('add', 'youth', newAssignment), { code: '23514' });
  await assert.rejects(() => workspace('add', 'youth', { ...newAssignment, acknowledge_warning: 'true' }), { code: '23514' });
  const added = await workspace('add', 'youth', { ...newAssignment, acknowledge_warning: true });
  assert.equal((await workspace('add', 'youth', { ...newAssignment, acknowledge_warning: true })).saved, true);
  const addedEntry = (await workspace('list', 'youth')).items.find(item => item.id === added.id);
  assert.equal(addedEntry.background_warning, true);
  assert.equal(addedEntry.revision, 1);
  await assert.rejects(() => workspace('edit', 'youth', {
    id: added.id, revision: 2, role: 'Activity', starts_at: starts
  }), { code: '40001' });
  assert.equal((await workspace('edit', 'youth', {
    id: added.id, revision: 1, role: 'Activity', starts_at: starts, acknowledge_warning: true
  })).saved, true);
  assert.equal((await workspace('remove', 'youth', { id: added.id, revision: 2 })).saved, true);
  assert.deepEqual((await workspace('list', 'youth')).items.map(item => item.id), [assignmentIds[0]]);

  await actor(null);
  const changes = (await query('select * from private.team_serving_changes order by id')).rows;
  assert.deepEqual(changes.map(item => [item.before_state?.role, item.after_state?.role]), [
    [undefined, 'Serving desk'], ['Serving desk', 'Activity'], ['Activity', undefined]
  ]);
  assert.ok(changes.every(item => item.team_key === 'youth' && item.actor_id === manager));
  for (const [change, reverse] of [
    ['update public.portal_account_links set active = false where user_id = $1', 'update public.portal_account_links set active = true where user_id = $1'],
    ['update public.organization_staff_directory set person_id = null where user_id = $1', 'update public.organization_staff_directory set person_id = person.id from public.organization_people person where person.user_id = $1 and public.organization_staff_directory.user_id = $1'],
    ["update auth.users set banned_until = now() + interval '1 day' where id = $1", 'update auth.users set banned_until = null where id = $1'],
    ['update auth.users set deleted_at = now() where id = $1', 'update auth.users set deleted_at = null where id = $1'],
    ['update auth.users set email_confirmed_at = null where id = $1', 'update auth.users set email_confirmed_at = now() where id = $1'],
    ['update private.team_serving_grants set revoked_at = now() where user_id = $1', 'update private.team_serving_grants set revoked_at = null where user_id = $1']
  ]) {
    await query(change, [manager]);
    await actor(manager);
    assert.deepEqual((await context()).teams, []);
    await denied(() => workspace('list', 'youth'));
    await actor(null);
    await query(reverse, [manager]);
  }
  console.log('Team schedule scope, readback, management, clearance, and revocation checks passed.');
} finally {
  await db.close();
}
