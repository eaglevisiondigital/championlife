import { randomUUID } from 'node:crypto';
import { readFile, readdir } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';

const root = new URL('../../', import.meta.url);
const migrations = new URL('supabase/migrations/', root);

export const syntheticTenant = 'synthetic-serve-teams';

const people = [
  ['admin', 'Jamie', 'Quinn', 'adult', true],
  ['worshipLeader', 'Casey', 'Arden', 'adult', true],
  ['ushersLeader', 'Morgan', 'Brooks', 'adult', true],
  ['firstParent', 'Riley', 'Arden', 'adult', true],
  ['worshipMember', 'Rowan', 'Arden', 'child', false],
  ['secondMember', 'Alex', 'Brooks', 'adult', true],
  ['usherMember', 'Sky', 'Brooks', 'child', false],
  ['pendingMember', 'Sam', 'Quinn', 'adult', true],
];

export function scheduleMonth(now = new Date()) {
  const first = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1));
  const last = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 2, 0));
  const iso = date => date.toISOString().slice(0, 10);
  const sunday = new Date(first);
  sunday.setUTCDate(sunday.getUTCDate() + (7 - sunday.getUTCDay()) % 7);
  const sundays = [];
  while (sunday <= last) {
    sundays.push(iso(sunday));
    sunday.setUTCDate(sunday.getUTCDate() + 7);
  }
  return { start_date: iso(first), end_date: iso(last), sundays };
}

export async function openServeFixture({ setupSchedule = true, database = new PGlite(), excludeMigrations = [] } = {}) {
  const db = database;
  const org = randomUUID();
  const otherOrg = randomUUID();
  const members = Object.fromEntries(people.map(([key, firstName, lastName, relationship, manager]) => [key, {
    user: randomUUID(), person: randomUUID(), firstName, lastName, relationship, manager,
    email: `${firstName.toLowerCase()}.${lastName.toLowerCase()}@example.invalid`,
  }]));
  const households = Object.fromEntries(['Arden', 'Brooks', 'Quinn'].map(name => [name, randomUUID()]));
  const month = scheduleMonth();

  const query = async (sql, parameters = []) => (await db.query(sql, parameters)).rows;
  const scalar = async (sql, parameters = []) => (await query(sql, parameters))[0]?.result;

  async function as(user, role, operation) {
    try {
      await query("select set_config('request.jwt.claim.sub', $1, false)", [user || '']);
      if (role === 'authenticated') await db.exec('set role authenticated');
      if (role === 'anon') await db.exec('set role anon');
      if (role === 'service_role') await db.exec('set role service_role');
      return await operation();
    } finally {
      await db.exec('reset role');
      await query("select set_config('request.jwt.claim.sub', '', false)");
    }
  }

  const serving = (actor, action, payload = {}, organization = org) => as(actor?.user, actor ? 'authenticated' : 'anon', () =>
    scalar('select public.serve_teams($1::uuid, $2::text, $3::jsonb) as result', [organization, action, payload]));

  try {
    await db.exec(await readFile(new URL('tools/backend-tests/fixtures/supabase-test-bootstrap.sql', root), 'utf8'));
    await db.exec(await readFile(new URL('supabase/bootstrap/automatic-rls.sql', root), 'utf8'));
    for (const migration of (await readdir(migrations)).filter(file => file.endsWith('.sql')).sort()) {
      if (excludeMigrations.includes(migration)) continue;
      try {
        await db.exec(await readFile(new URL(migration, migrations), 'utf8'));
      } catch (error) {
        throw new Error(`Could not apply the ${migration} migration`, { cause: error });
      }
    }
    await query(`insert into public.organizations(id, slug, name, kind) values
      ($1, $2, 'Synthetic Serving Community', 'church'),
      ($3, 'synthetic-other-serve-teams', 'Synthetic Separate Tenant', 'church')`, [org, syntheticTenant, otherOrg]);
    for (const member of Object.values(members)) {
      await query('insert into auth.users(id, email, email_confirmed_at) values ($1, $2, now())', [member.user, member.email]);
    }
    await query(`insert into public.organization_staff_directory (organization_id, user_id, display_name)
      values ($1, $2, 'Synthetic Tenant Administrator')`, [org, members.admin.user]);
    for (const permission of ['staff.manage', 'people.read', 'people.create', 'people.update', 'households.read', 'households.manage']) {
      await query('insert into public.organization_staff_permissions (organization_id, user_id, permission) values ($1, $2, $3)',
        [org, members.admin.user, permission]);
    }
    await as(members.admin.user, 'postgres', async () => {
      for (const member of Object.values(members)) {
        await query(`insert into public.organization_people (organization_id, id, user_id, first_name, last_name, email)
          values ($1, $2, $3, $4, $5, $6)`, [org, member.person, member.user, member.firstName, member.lastName, member.email]);
        await query(`insert into public.portal_account_links (organization_id, person_id, user_id, verification_note)
          values ($1, $2, $3, 'Synthetic verified serving test account')`, [org, member.person, member.user]);
      }
      await query('update public.organization_staff_directory set person_id = $3 where organization_id = $1 and user_id = $2',
        [org, members.admin.user, members.admin.person]);
      for (const [name, household] of Object.entries(households)) {
        await query('insert into public.households (organization_id, id, name) values ($1, $2, $3)', [org, household, `${name} household`]);
      }
      for (const member of Object.values(members)) {
        await query(`insert into public.household_members (organization_id, household_id, person_id, relationship, is_family_manager)
          values ($1, $2, $3, $4, $5)`, [org, households[member.lastName], member.person, member.relationship, member.manager]);
      }
    });

    const fixture = { db, org, otherOrg, households, members, month, query, scalar, as, serving };
    if (setupSchedule) Object.assign(fixture, await configureSchedule(fixture));
    return fixture;
  } catch (error) {
    await db.close();
    throw error;
  }
}

export async function configureSchedule({ members, month, serving }) {
  const admin = (action, payload) => serving(members.admin, action, payload);
  await admin('save_config', { label: 'Community Volunteers', time_zone: 'America/Chicago', week_reminder_days: 7, day_reminder_days: 1 });
  const teams = {
    worship: (await admin('save_team', {
      name: 'Worship', leader_id: members.worshipLeader.person, requirement_note: 'Synthetic orientation completed',
    })).id,
    ushers: (await admin('save_team', { name: 'Ushers', leader_id: members.ushersLeader.person })).id,
  };

  const positions = {};
  for (const [key, team, name, count, qualified] of [
    ['vocals', 'worship', 'Vocals', 2, ['worshipLeader', 'worshipMember', 'secondMember', 'pendingMember']],
    ['keys', 'worship', 'Keys', 1, ['firstParent']],
    ['sound', 'worship', 'Sound', 1, ['secondMember']],
    ['captain', 'ushers', 'Captain', 1, ['ushersLeader']],
    ['greeter', 'ushers', 'Greeter', 4, ['firstParent', 'usherMember']],
  ]) {
    positions[key] = (await admin('save_position', { team_id: teams[team], name, needed_count: count })).id;
    for (const member of qualified) {
      await admin('set_membership', { position_id: positions[key], person_id: members[member].person, active: true });
    }
  }
  await admin('set_requirement', { team_id: teams.worship, person_id: members.worshipLeader.person, requirement_met: true });

  const { id: serviceType } = await admin('save_service_type', { name: 'Sunday Morning' });
  const { id: template } = await admin('save_template', {
    service_type_id: serviceType, name: 'Weekly Sunday Morning', day_of_week: 0, service_time: '10:00',
  });
  await admin('generate_plans', { template_id: template, start_date: month.start_date, end_date: month.end_date });
  const { plans } = await admin('snapshot', { start_date: month.start_date, end_date: month.end_date });
  return { teams, positions, serviceType, template, plans };
}
