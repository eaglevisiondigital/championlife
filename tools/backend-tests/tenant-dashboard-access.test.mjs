import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { localPostgres } from './local-postgres.mjs';
import { nmiMigrationOrder } from './migration-order.mjs';

// Optional files supply the reviewed Classroom and Serve Teams foundations.
// All runs use a disposable database and fictional Auth claims.
const [classroomFoundation, serveTeamsFoundation] = process.argv.slice(2);
const db = process.env.TEST_NATIVE_PG === '1' ? await localPostgres() : new PGlite();
const read = path => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8');
const query = (sql, values = []) => db.query(sql, values);
const scalar = async (sql, values) => (await query(sql, values)).rows[0]?.value;
const denied = operation => assert.rejects(operation, { code: '42501' });

async function as(user, role = 'authenticated') {
  await db.exec('reset role');
  await query("select set_config('request.jwt.claim.sub', $1, false)", [user ?? '']);
  if (role !== 'owner') await db.exec(`set role ${role}`);
}

async function seedUser(name, verified = true) {
  return scalar(`insert into auth.users (id, email, email_confirmed_at)
    values ($1, $2, case when $3::boolean then now() end) returning id as value`,
  [randomUUID(), `${name}@example.test`, verified]);
}

const noFinance = { personal: false, household: false, staff: false };
const expected = (ids, finance = noFinance, initial = null) => ({
  dashboard_ids: ids,
  initial_dashboard_id: initial,
  finance,
});

try {
  await db.exec(read('tools/backend-tests/fixtures/supabase-test-bootstrap.sql'));
  await db.exec(read('supabase/bootstrap/automatic-rls.sql'));
  await db.exec('alter table auth.users add column deleted_at timestamptz, add column banned_until timestamptz');
  for (const file of nmiMigrationOrder) await db.exec(read(`supabase/migrations/${file}`));
  if (classroomFoundation) await db.exec(readFileSync(classroomFoundation, 'utf8'));
  if (serveTeamsFoundation) await db.exec(readFileSync(serveTeamsFoundation, 'utf8'));
  await db.exec(read('supabase/release/tenant-identity-forward-candidate.sql'));
  await db.exec(read('supabase/release/tenant-dashboard-access-forward-candidate.sql'));
  await db.exec(read('supabase/release/tenant-account-home-forward-candidate.sql'));
  await db.exec(read('supabase/release/tenant-dashboard-access-forward-candidate.sql'));

  const organization = await scalar("select id as value from public.organizations where slug = 'champion-life'");
  const foreign = await scalar("select id as value from public.organizations where slug = 'sowgo'");
  const admin = await seedUser('dashboard-fixture-administrator');
  await query(`insert into public.organization_staff_directory (organization_id, user_id, display_name)
    values ($1, $2, 'Fixture Administrator')`, [organization, admin]);
  await query(`insert into public.organization_staff_permissions (organization_id, user_id, permission)
    select $1, $2, unnest($3::text[])`, [organization, admin, [
    'staff.manage', 'people.read', 'people.create', 'portal.manage', 'tags.read', 'tags.manage',
    'households.read', 'households.manage',
  ]]);

  async function person(name, { link = true, direct = true, verified = true } = {}) {
    await as(null, 'owner');
    const user = await seedUser(name, verified);
    await as(admin, 'owner');
    const id = await scalar(`insert into public.organization_people
      (organization_id, user_id, first_name, last_name) values ($1, $2, $3, 'Fixture') returning id as value`,
    [organization, direct ? user : null, name]);
    await as(null, 'owner');
    if (link) await query(`insert into public.portal_account_links
      (organization_id, person_id, user_id, verification_note) values ($1, $2, $3, 'Fictional reviewed link')`,
    [organization, id, user]);
    return { user, id };
  }

  async function makeStaff(actor, permissions) {
    await query(`insert into public.organization_staff_directory
      (organization_id, user_id, person_id, display_name) values ($1, $2, $3, 'Fixture Staff')`,
    [organization, actor.user, actor.id]);
    await query(`insert into public.organization_staff_permissions (organization_id, user_id, permission)
      select $1, $2, unnest($3::text[])`, [organization, actor.user, permissions]);
  }

  async function household(actor, manager) {
    await as(admin);
    const id = await scalar(`insert into public.households (organization_id, name)
      values ($1, 'Fixture Household') returning id as value`, [organization]);
    await as(admin, 'owner');
    await query(`insert into public.household_members
      (organization_id, household_id, person_id, relationship, is_family_manager)
      values ($1, $2, $3, 'adult', $4)`, [organization, id, actor.id, manager]);
    await as(null, 'owner');
  }

  async function classroom(actor, role) {
    if (!classroomFoundation) return;
    await as(admin);
    await query('select public.classroom_checkin_set_access($1, $2, $3)', [organization, actor.user, role]);
    await as(null, 'owner');
  }

  const access = (tenant = organization) => scalar('select public.tenant_dashboard_access($1) as value', [tenant]);
  const home = (slug = 'champion-life') => scalar('select public.tenant_account_home_access($1) as value', [slug]);
  const group = (name, tenant = organization) => scalar(`insert into private.tenant_groups (organization_id, name)
    values ($1, $2) returning id as value`, [tenant, name]);
  const enroll = (actor, groupId, tenant = organization) => query(`insert into private.tenant_group_memberships
    (organization_id, group_id, person_id) values ($1, $2, $3)`, [tenant, groupId, actor.id]);
  async function proof(actor, want) {
    await as(actor.user);
    assert.deepEqual(await access(), want);
  }

  const staffPerms = [
    'discipleship.read', 'people.read', 'followup.read',
    'dream_team.application.read', 'dream_team.application.manage',
  ];
  const allDashboardIds = [
    ...(classroomFoundation ? ['kids'] : []), 'church', 'serve-teams', 'family-hub',
    'connect-follow-up', 'groups', 'my-account',
  ];
  const approvedGroup = await group('Fixture Ministry Group');
  for (const number of [1, 2, 3, 4]) {
    const full = await person(`full-access-${number}`);
    await makeStaff(full, [...staffPerms, 'finance.reports.read']);
    await household(full, true);
    await classroom(full, 'admin');
    await enroll(full, approvedGroup);
    await query(`insert into private.giving_donor_account_links
      (organization_id, person_id, user_id, active, verification_reference)
      values ($1, $2, $3, true, 'Fixture donor verification')`, [organization, full.id, full.user]);
    await proof(full, expected(allDashboardIds, { personal: true, household: true, staff: true }));
    const homeAccess = await home();
    assert.deepEqual(homeAccess.dashboard_ids, allDashboardIds);
    assert.equal(homeAccess.organization_id, organization);
    assert.deepEqual(homeAccess.groups, ['Fixture Ministry Group']);
    assert.equal(homeAccess.features.finance_overview, true);
    assert.equal(homeAccess.features.follow_up, true);
    if (classroomFoundation) assert.equal(homeAccess.features.classroom_role, 'admin');
    await denied(() => access(foreign));
    await denied(() => home('sowgo'));
  }

  const financeExcluded = await person('full-ministry-no-finance');
  await makeStaff(financeExcluded, staffPerms);
  await household(financeExcluded, false);
  await classroom(financeExcluded, 'admin');
  await enroll(financeExcluded, approvedGroup);
  await proof(financeExcluded, expected(allDashboardIds));
  assert.equal((await home()).features.finance_overview, false);

  const kidsOnly = await person('kids-station-only');
  await makeStaff(kidsOnly, ['checkin.view']);
  await classroom(kidsOnly, 'station');
  if (classroomFoundation) {
    await proof(kidsOnly, expected(['kids', 'my-account']));
    assert.equal((await home()).features.classroom_role, 'station');
  } else {
    await as(kidsOnly.user);
    await denied(home);
  }
  await as(null, 'owner');
  await classroom(kidsOnly, 'revoke');
  await as(kidsOnly.user);
  await denied(home);

  const partnerOnly = await person('partner-only', { direct: false });
  await as(admin);
  const department = await scalar(`insert into public.organization_departments (organization_id, name)
    values ($1, 'Dashboard Fixture Access') returning id as value`, [organization]);
  const partnerTag = await scalar(`insert into public.organization_tags (organization_id, department_id, name)
    values ($1, $2, 'Partner Access') returning id as value`, [organization, department]);
  const interestTag = await scalar(`insert into public.organization_tags (organization_id, department_id, name)
    values ($1, $2, 'Small Groups Interest') returning id as value`, [organization, department]);
  const partnerArea = await scalar(`select id as value from public.portal_areas
    where organization_id = $1 and area_key = 'partner_platform'`, [organization]);
  await query('select public.set_portal_tag_rule($1, $2, $3, true, 0)', [organization, partnerArea, partnerTag]);
  await query('insert into public.organization_person_tags (organization_id, person_id, tag_id) values ($1, $2, $3)',
    [organization, partnerOnly.id, partnerTag]);
  await proof(partnerOnly, expected(['connect-follow-up'], noFinance, 'connect-follow-up'));
  const partnerHome = await home();
  assert.deepEqual(partnerHome.groups, []);
  assert.deepEqual(partnerHome.serving_teams, []);
  assert.equal(partnerHome.features.sowgo_partner, true);
  assert.equal(partnerHome.features.follow_up, false);
  assert.equal(partnerHome.features.outreach, false);
  await as(admin);
  await query('update public.organization_person_tags set active = false where person_id = $1 and tag_id = $2',
    [partnerOnly.id, partnerTag]);
  await as(partnerOnly.user);
  await denied(access);

  const member = await person('church-member');
  await query(`insert into public.organization_affiliations (organization_id, user_id, affiliation)
    values ($1, $2, 'church_member')`, [organization, member.user]);
  await household(member, false);
  await proof(member, expected(['church', 'family-hub', 'my-account']));

  const guest = await person('church-guest');
  await as(admin);
  await query('insert into public.organization_person_tags (organization_id, person_id, tag_id) values ($1, $2, $3)',
    [organization, guest.id, interestTag]);
  await as(guest.user);
  await denied(home);
  await denied(access);
  await denied(() => access(foreign));
  await denied(() => access(null));
  await denied(() => query('select private.tenant_dashboard_person($1, $2)', [organization, member.user]));

  const groupMember = await person('approved-group-member');
  const inactiveGroup = await group('Fixture Inactive Group');
  const unrelatedGroup = await group('Fixture Unrelated Group');
  const foreignGroup = await group('Fixture Foreign Group', foreign);
  await enroll(groupMember, approvedGroup);
  await enroll(groupMember, inactiveGroup);
  await enroll(member, unrelatedGroup);
  await query('update private.tenant_groups set active = false where id = $1', [inactiveGroup]);
  await assert.rejects(enroll(groupMember, foreignGroup), { code: '23503' });
  await assert.rejects(enroll(groupMember, foreignGroup, foreign), { code: '23503' });
  await proof(groupMember, expected(['groups', 'my-account']));
  assert.deepEqual((await home()).groups, ['Fixture Ministry Group']);
  await denied(() => query('select * from private.tenant_group_memberships'));
  await denied(() => enroll(guest, approvedGroup));
  await denied(() => home('sowgo'));
  await as(null, 'owner');
  await query('update private.tenant_group_memberships set active = false where group_id = $1 and person_id = $2',
    [approvedGroup, groupMember.id]);
  await as(groupMember.user);
  await denied(home);

  if (serveTeamsFoundation) {
    await as(null, 'owner');
    const team = await scalar(`insert into private.serve_teams (organization_id, name)
      values ($1, 'Fixture Serve Team') returning id as value`, [organization]);
    const position = await scalar(`insert into private.serve_positions (organization_id, team_id, name, needed_count)
      values ($1, $2, 'Fixture Position', 1) returning id as value`, [organization, team]);
    await query(`insert into private.serve_memberships (organization_id, team_id, position_id, person_id)
      values ($1, $2, $3, $4)`, [organization, team, position, guest.id]);
    await proof(guest, expected(['serve-teams', 'my-account']));
    assert.deepEqual((await home()).serving_teams, ['Fixture Serve Team']);
    await as(null, 'owner');
    await query('update private.serve_memberships set active = false where position_id = $1', [position]);
    await as(guest.user);
    await denied(home);
  }

  const campaignStaff = await person('outreach-campaign-checkin');
  const campaign = await scalar(`insert into public.outreach_campaigns
    (organization_id, code, name, city, country, timezone)
    values ($1, 'dashboard_test', 'Fixture Outreach', 'Fixture City', 'US', 'UTC') returning id as value`,
  [organization]);
  await query(`insert into public.outreach_campaign_assignments (campaign_id, user_id, role_key, capabilities, reason)
    values ($1, $2, 'local_leader', array['view','registration.view','checkin.manage'], 'Fixture outreach check-in')`,
  [campaign, campaignStaff.user]);
  await proof(campaignStaff, expected(['connect-follow-up', 'my-account']));
  assert.equal((await home()).features.outreach_registration, true);
  assert.equal((await home()).features.sowgo_partner, false);
  await as(null, 'owner');
  await query('update public.outreach_campaign_assignments set active = false where campaign_id = $1', [campaign]);
  await as(campaignStaff.user);
  await denied(home);

  const unlinked = await person('unlinked', { link: false });
  const unverified = await person('unverified', { verified: false });
  for (const actor of [unlinked, unverified]) {
    await as(actor.user);
    await denied(access);
  }
  await as(null, 'owner');
  await query('update public.portal_account_links set active = false where user_id = $1', [member.user]);
  await as(member.user);
  await denied(access);
  await as(null, 'anon');
  await denied(access);
  await as(null, 'service_role');
  await denied(access);

  console.log('PASS four full-access profiles, finance exclusion, partner-only landing, campaign access, and tenant boundaries.');
  console.log('PASS Groups membership, revocation, roster isolation, and denial for interest-only and no-grant accounts.');
  console.log(classroomFoundation ? 'PASS Kids grant pins Kids first and revocation removes it.' :
    'PASS Kids stays closed without the reviewed Classroom grant schema.');
  if (serveTeamsFoundation) console.log('PASS Serve Teams membership and revocation.');
} finally {
  await db.close();
}
