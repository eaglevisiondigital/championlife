import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { localPostgres } from './local-postgres.mjs';
import { nmiMigrationOrder } from './migration-order.mjs';

const db = await localPostgres();
const query = (sql, args) => db.query(sql, args);
const value = async (sql, args) => (await query(sql, args)).rows[0]?.value;
const as = async (actor, role = 'authenticated') => {
  await db.exec('reset role');
  await query("select set_config('request.jwt.claim.sub',$1,false)", [actor ?? '']);
  await db.exec('set role ' + role);
};
let checks = 0;
const check = (passed, description) => {
  assert.ok(passed, description);
  checks++;
};
const denied = async (run, description) => {
  await assert.rejects(run, { code: '42501' }, description);
  checks++;
};

try {
  const migrationFiles = nmiMigrationOrder.map(file => '../../supabase/migrations/' + file);
  for (const file of ['fixtures/supabase-test-bootstrap.sql', '../../supabase/bootstrap/automatic-rls.sql', ...migrationFiles]) {
    await db.exec(readFileSync(new URL(file, import.meta.url), 'utf8'));
  }
  const church = await value("select id value from public.organizations where slug='champion-life'");
  const otherTenant = await value("select id value from public.organizations where slug='sowgo'");
  const operator = randomUUID();
  const firstSpouse = randomUUID();
  const secondSpouse = randomUUID();
  const operatorContact = { first_name: 'Synthetic', last_name: 'Staff', email: 'staff@example.test' };
  const primary = { first_name: 'Avery', last_name: 'Example', email: 'avery@example.test', phone: '+15555550100' };
  const spouse = { first_name: 'Morgan', last_name: 'Example', email: 'morgan@example.test', phone: '+15555550101' };
  for (const [user, contact] of [[operator, operatorContact], [firstSpouse, primary], [secondSpouse, spouse]]) {
    await query('insert into auth.users(id,email,email_confirmed_at) values($1,$2,now())', [user, contact.email]);
  }
  await query('insert into public.organization_staff_directory(organization_id,user_id,display_name) values($1,$2,$3)', [church, operator, 'Synthetic Staff']);
  const grants = ['people.read', 'people.create', 'people.update', 'households.read', 'households.manage', 'care.read', 'dream_team.application.read'];
  await query('insert into public.organization_staff_permissions(organization_id,user_id,permission) select $1,$2,unnest($3::text[])', [church, operator, grants]);

  const intake = (org, action, payload = {}) => value('select public.member_household_intake($1,$2,$3) value', [org, action, payload]);
  const hub = (tenant = 'champion-life') => value('select public.family_hub($1) value', [tenant]);
  const saving = {
    primary, spouse,
    household: { name: 'Example Household', marital_status: 'married', anniversary: '2013-06-10', home_address: '123 Example Road' },
    children: [{ first_name: 'Charlie', last_name: 'Example', birth_date: '2017-05-06', grade: '4' }],
    manager_choice: 'primary'
  };
  await as(operator);
  check((await intake(church, 'staff_save', saving)).saved, 'Staff intake creates the household');
  await denied(() => intake(otherTenant, 'staff_save', saving), 'Staff intake denies a different tenant');
  for (const user of [firstSpouse, secondSpouse]) {
    await as(user);
    await denied(() => hub(), 'Invitation alone confers no Hub access');
    check((await intake(church, 'self_context')).has_invitation, 'Verified spouse finds their own invitation');
    check((await intake(church, 'self_save', { accept_invitation: true })).saved, 'Verified spouse claims their own record');
  }

  await db.exec('reset role');
  const pairs = (await query(`select p.id,p.user_id,l.user_id as portal_user
    from public.organization_people p join public.portal_account_links l
      on l.organization_id=p.organization_id and l.person_id=p.id and l.active
    where p.organization_id=$1 and p.user_id in ($2,$3)`, [church, firstSpouse, secondSpouse])).rows;
  check(pairs.length === 2 && pairs.every(pair => pair.user_id === pair.portal_user)
    && new Set(pairs.map(pair => pair.id)).size === 2, 'The spouses have separate canonical identities and matching portal links');
  const avery = pairs.find(pair => pair.user_id === firstSpouse).id;
  const morgan = pairs.find(pair => pair.user_id === secondSpouse).id;
  const serving = (person, action, payload) => value('select public.staff_person_serving($1,$2,$3,$4) value', [church, person, action, payload]);

  await as(operator);
  await serving(avery, 'assign', { area: 'other', area_name: 'Welcome', role: 'Greeter', starts_at: '2027-01-03T15:00:00Z' });
  const youth = { area: 'youth', role: 'Check-in', starts_at: '2027-01-03T16:00:00Z' };
  await assert.rejects(() => serving(morgan, 'assign', youth), { code: '23514' });
  checks++;
  await serving(morgan, 'record_check', { area: 'youth', passed: true });
  await serving(morgan, 'assign', youth);

  await as(firstSpouse);
  const [managerHub] = await hub();
  check(managerHub.is_family_manager && managerHub.anniversary === saving.household.anniversary
    && managerHub.members.find(member => member.relationship === 'child')?.grade === '4', 'Manager sees intake household and child details');
  const [averyView, morganView] = [primary, spouse].map(person => managerHub.members.find(member => member.email === person.email));
  check(averyView.serving.length === 1 && averyView.serving[0].role === 'Greeter'
    && morganView.serving.length === 1 && morganView.serving[0].background_check_passed === true, 'Manager sees separate schedules and area-specific clearance');
  await denied(() => hub('sowgo'), 'The household manager has no access in another tenant');

  await as(secondSpouse);
  const [standardHub] = await hub();
  check(!standardHub.is_family_manager && standardHub.members.length === 1
    && standardHub.members[0].email === spouse.email && standardHub.members[0].serving[0].role === 'Check-in'
    && !Object.hasOwn(standardHub, 'home_address') && !Object.hasOwn(standardHub, 'giving_totals'), 'Standard spouse sees only their own contact and schedule');

  await as(null, 'service_role');
  await query('select public.record_dream_team_application($1,$2)', ['synthetic-submission', {
    'first-name': spouse.first_name, 'last-name': spouse.last_name, email: spouse.email, phone: spouse.phone,
    'serve-area': 'Champion Youth', 'dream-track-understanding': 'Yes'
  }]);
  await as(operator);
  const applications = person => value('select public.dream_team_applications_workspace($1,$2,$3) value', [church, 'list', { person_id: person }]);
  const [application] = await applications(morgan);
  check(application?.status === 'submitted' && application.serving_area === 'Champion Youth'
    && (await applications(avery)).length === 0, 'Dream Team submission and status attach to the correct spouse only');
  console.log(`${checks} Round 1 integration checks passed (native PostgreSQL, ${nmiMigrationOrder.length} migrations).`);
} finally {
  await db.close();
}
