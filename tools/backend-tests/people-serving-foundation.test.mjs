import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { localPostgres } from './local-postgres.mjs';

const native = process.env.TEST_NATIVE_PG === '1';
const db = native ? await localPostgres() : new PGlite();
const root = new URL('../../', import.meta.url);
const migrationPath = new URL('supabase/migrations/', root);
const foundation = '20261203000100_global_propel_people_serving_foundation.sql';
const query = (sql, params = []) => db.query(sql, params);
const first = async (sql, params) => (await query(sql, params)).rows[0];
const read = (path, base = root) => readFileSync(new URL(path, base), 'utf8');
let count = 0;
function ok(value, label) {
  assert.ok(value, label);
  count++;
  console.log('PASS ' + label);
}

async function reject(operation, code, label) {
  await assert.rejects(operation, error => error.code === code, label);
  ok(true, label);
}

async function actor(user, role = 'authenticated') {
  await db.exec('reset role');
  await query("select set_config('request.jwt.claim.sub',$1,false)", [user || '']);
  if (role !== 'postgres') await db.exec('set role ' + role);
}

async function makePerson(organization, name, user) {
  const person = randomUUID();
  await query('insert into private.people(id) values ($1)', [person]);
  await query(`insert into organization_people(id,human_id,organization_id,user_id,first_name,last_name)
    values ($1,$1,$2,$3,$4,'Fixture')`, [person, organization, user, name]);
  return person;
}

async function link(org, person, user) {
  await query(`insert into portal_account_links(organization_id,person_id,user_id,verification_note)
    values ($1,$2,$3,'Synthetic verified serving fixture')`, [org, person, user]);
}

async function staff(org, user, person, keys) {
  await query(`insert into organization_staff_directory(organization_id,user_id,person_id,display_name)
    values ($1,$2,$3,'Synthetic scheduler')`, [org, user, person]);
  for (const key of keys) {
    await query('insert into organization_staff_permissions(organization_id,user_id,permission) values ($1,$2,$3)', [org, user, key]);
  }
}

try {
  await db.exec(read('tools/backend-tests/fixtures/supabase-test-bootstrap.sql'));
  await db.exec(read('supabase/bootstrap/automatic-rls.sql'));
  for (const file of readdirSync(migrationPath).filter(file => file.endsWith('.sql') && file < foundation).sort()) {
    await db.exec(read(file, migrationPath));
  }
  const org = (await first("select id from organizations where slug = 'champion-life'")).id;
  const other = (await first("select id from organizations where slug = 'sowgo'")).id;
  const [scheduler, editor, reader, manager, spouse, mismatched] = Array.from({ length: 6 }, () => randomUUID());
  for (const user of [scheduler, editor, reader, manager, spouse, mismatched]) {
    await query('insert into auth.users(id,email,email_confirmed_at) values ($1,$2,now())', [user, user + '@example.test']);
  }
  await db.exec('alter table organization_people disable trigger user');
  const schedulerPerson = await makePerson(org, 'Scheduler', scheduler);
  const mismatchPerson = await makePerson(org, 'Conflicting staff', null);
  const managerPerson = await makePerson(org, 'Family manager', manager);
  const spousePerson = await makePerson(org, 'Spouse', spouse);
  const child = await makePerson(org, 'Child', null);
  const otherAdult = await makePerson(org, 'Other adult', null);
  const otherPerson = await makePerson(other, 'Different tenant', null);
  await db.exec('alter table organization_people enable trigger user');
  for (const [person, user] of [
    [schedulerPerson, scheduler], [mismatchPerson, mismatched], [managerPerson, manager], [spousePerson, spouse]
  ]) await link(org, person, user);
  const peopleKeys = ['people.read', 'people.update'];
  await staff(org, scheduler, schedulerPerson, [...peopleKeys, 'care.read', 'households.read', 'households.manage']);
  await staff(org, editor, null, peopleKeys);
  await staff(org, reader, null, ['people.read']);
  await staff(org, mismatched, mismatchPerson, [...peopleKeys, 'care.read']);
  await actor(scheduler, 'postgres');
  const house = (await first("insert into households(organization_id,name) values ($1,'Test household') returning id", [org])).id;
  for (const [person, relationship] of [
    [managerPerson, 'adult'], [spousePerson, 'adult'], [child, 'child'], [otherAdult, 'adult']
  ]) {
    await query(`insert into household_members(organization_id,household_id,person_id,relationship)
      values ($1,$2,$3,$4)`, [org, house, person, relationship]);
  }

  await db.exec(read(foundation, migrationPath));

  const household = await first('select * from households where id = $1', [house]);
  ok(household.anniversary === null && household.home_address === null && household.marital_status === null,
    'legacy household remains readable with optional family fields');
  ok((await first('select count(*)::integer n from household_members where is_family_manager')).n === 0,
    'migration creates no implicit family manager permissions');
  await query(`update households set marital_status = 'married', anniversary = '2012-04-01',
    home_address = '27 Example Ave' where id = $1`, [house]);
  const updated = await first('select anniversary::text, home_address, marital_status from households where id = $1', [house]);
  ok(updated.anniversary === '2012-04-01' && updated.marital_status === 'married' && updated.home_address === '27 Example Ave',
    'tenant household stores marital status, anniversary and home address');

  const designate = person => query('update household_members set is_family_manager = true where household_id = $1 and person_id = $2', [house, person]);
  await designate(managerPerson);
  await designate(spousePerson);
  const managers = (await query(`select family_manager_slot from household_members
    where household_id = $1 and is_family_manager order by family_manager_slot`, [house])).rows;
  ok(managers.map(row => row.family_manager_slot).join(',') === '1,2', 'both active spouses can be managers');
  await reject(() => designate(child), '23514', 'child cannot be designated as a manager');
  await reject(() => designate(otherAdult), '23514', 'third household manager denied');
  await actor(scheduler);
  await query('update household_members set active = false where household_id = $1 and person_id = $2', [house, spousePerson]);
  const former = await first('select is_family_manager, family_manager_slot from household_members where household_id = $1 and person_id = $2', [house, spousePerson]);
  ok(!former.is_family_manager && former.family_manager_slot === null, 'legacy membership deactivation also clears manager access');

  await actor(scheduler, 'postgres');
  await query(`insert into private.member_intake_person_details(organization_id,person_id,birth_date,age,grade)
    values ($1,$2,'2018-09-05',8,'3')`, [org, child]);
  const childDetails = await first('select birth_date::text,age,grade from private.member_intake_person_details where person_id = $1', [child]);
  ok(childDetails.birth_date === '2018-09-05' && childDetails.age === 8 && childDetails.grade === '3',
    'child details are keyed to the tenant Person');
  await reject(() => query('insert into private.member_intake_person_details(organization_id,person_id,age) values ($1,$2,8)', [other, child]),
    '23503', 'child data cannot reference a Person in another tenant');

  const serving = async (person, action = 'read', payload = {}, organization = org) =>
    (await first('select public.staff_person_serving($1,$2,$3,$4) result', [organization, person, action, payload])).result;
  const begins = '2026-12-06T10:00:00-06:00';
  const kids = { area: 'kids', role: 'Classroom assistant', starts_at: begins };
  const youth = { area: 'youth', role: 'Welcome desk', starts_at: begins };

  await actor(null, 'anon');
  await reject(() => serving(managerPerson), '42501', 'anonymous serving read denied');
  await actor(manager);
  await reject(() => serving(managerPerson), '42501', 'Household manager account cannot use staff serving write or read endpoint');
  await actor(spouse);
  await reject(() => serving(managerPerson), '42501', 'spouse account cannot fetch the other member through staff serving RPC');
  await actor(mismatched);
  await reject(() => serving(managerPerson), '42501', 'inconsistent staff contact, portal and directory chain denied');

  await actor(scheduler);
  await reject(() => serving(otherPerson, 'read', {}, other), '42501', 'serving read denied in another tenant');
  await reject(() => serving(otherPerson), '42501', 'another tenant Person ID cannot be used in a permitted tenant');
  await reject(() => serving(managerPerson, 'assign', kids), '23514', 'Kids assignment requires acknowledgement when clearance is missing');
  await reject(() => serving(managerPerson, 'assign', { ...kids, acknowledge_warning: 'true' }),
    '23514', 'assignment requires a real acknowledgement boolean');
  await reject(() => serving(managerPerson, 'assign', { ...kids, area: 'other', area_name: 'Champion Youth' }),
    '22023', 'Kids or Youth alias cannot use the unrestricted serving-area category');
  await reject(() => serving(managerPerson, 'assign', { ...kids, starts_at: '2026-12-06T10:00:00' }),
    '22023', 'serving time must include a timezone');

  let response = await serving(managerPerson, 'assign', { ...kids, acknowledge_warning: true });
  ok(response.entries.length === 1 && response.entries[0].warning && response.entries[0].background_check_passed === false,
    'acknowledged Kids assignment retains its display warning');
  response = await serving(managerPerson, 'assign', { ...kids, acknowledge_warning: true });
  ok(response.entries.length === 1, 'assignment retry does not duplicate an entry');
  const personAssignment = response.entries[0];
  ok(new Date(personAssignment.starts_at).toISOString() === '2026-12-06T16:00:00.000Z', 'serving time preserves the submitted instant');

  response = await serving(managerPerson, 'record_check', {
    area: 'kids', passed: true, set_by: spouse, set_at: '1910-01-01T00:00:00Z'
  });
  const check = response.background_checks[0];
  ok(check.set_by === scheduler && Date.parse(check.set_at) > Date.parse('2026-01-01T00:00:00Z'),
    'background-check audit uses the verified staff actor and server time');
  ok(response.entries[0].background_check_passed === true && response.entries[0].warning === null,
    'recording area clearance refreshes the warning on existing assignments');
  ok((await serving(managerPerson, 'assign', kids)).entries.length === 1,
    'recorded clearance permits the matching Kids assignment without a warning acknowledgement');
  await reject(() => serving(managerPerson, 'assign', youth),
    '23514', 'Kids clearance never covers Youth serving');
  await reject(() => serving(spousePerson, 'assign', kids),
    '23514', 'one spouse’s clearance never covers the other spouse');
  ok((await serving(spousePerson)).entries.length === 0, 'an assignment stays with the individual Person');

  response = await serving(spousePerson, 'assign', { ...kids, area: 'other', area_name: 'Hospitality' });
  ok(response.entries[0].background_check_passed === null && response.entries[0].warning === null,
    'other serving areas carry no background-check notation');
  const entries = (await serving(managerPerson)).entries;
  ok(entries.length === 1 && entries[0].id === personAssignment.id && entries[0].area === 'kids',
    'spouse serving assignment never appears on the manager Person schedule');

  response = await serving(managerPerson, 'record_check', { area: 'kids', passed: false });
  ok(response.entries[0].warning && response.background_checks[0].passed === false,
    'removing the recorded pass restores the live assignment warning');
  await reject(() => serving(managerPerson, 'record_check', { area: 'other', passed: true }),
    '22023', 'background check cannot be recorded for a general serving area');

  await actor(editor);
  response = await serving(managerPerson);
  ok(response.can_assign && !response.can_record_check && !('background_checks' in response),
    'scheduler without care permission sees assignment warnings without clearance audit metadata');
  await reject(() => serving(managerPerson, 'record_check', { area: 'kids', passed: true }),
    '42501', 'ordinary People editor cannot record background checks');
  await actor(reader);
  ok(!(await serving(managerPerson)).can_assign, 'People reader can monitor schedules without assignments permission');
  await reject(() => serving(managerPerson, 'assign', { ...kids, acknowledge_warning: true }),
    '42501', 'People reader cannot assign an entry');
  for (const table of ['member_intake_person_details', 'person_serving_background_checks', 'person_serving_entries']) {
    await reject(() => query('select * from private.' + table), '42501', 'authenticated role cannot read private ' + table);
  }

  await actor(scheduler, 'postgres');
  const stored = await first('select created_by,warning_acknowledged_at from private.person_serving_entries where id = $1', [personAssignment.id]);
  ok(stored.created_by === scheduler && stored.warning_acknowledged_at, 'warning acknowledgement is recorded with the staff assignment');
  await query('update portal_account_links set active = false where organization_id = $1 and user_id = $2', [org, scheduler]);
  await actor(scheduler);
  await reject(() => serving(managerPerson), '42501', 'revoked portal link immediately stops person-bound staff serving access');
  console.log(count + ' household foundation and serving checks passed (' + (native ? 'native PostgreSQL' : 'PGlite') + ')');
} finally {
  await db.close();
}
