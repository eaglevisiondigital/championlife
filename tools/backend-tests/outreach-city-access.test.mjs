import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { localPostgres } from './local-postgres.mjs';
import { outreachOperationalOrder } from './outreach-operational-fixture-order.mjs';

const read = path => readFileSync(new URL('../../' + path, import.meta.url), 'utf8');
const db = process.env.TEST_NATIVE_PG === '1' ? await localPostgres() : new PGlite();
const query = (sql, args = []) => db.query(sql, args);
const value = async (sql, args) => (await query(sql, args)).rows[0].value;
const executeFile = path => db.exec(read(path));
const reset = () => db.exec('reset role');
const signIn = async (id, role = 'authenticated') => {
  await reset();
  await query("select set_config('request.jwt.claim.sub',$1,false)", [id]);
  await db.exec('set role ' + role);
};
const scope = campaign => value('select public.outreach_city_scope($1) as value', [campaign]);
const registration = (action, id, payload = {}) => value(
  'select public.outreach_registration_workspace($1,$2,$3) as value', [action, id, payload]
);
const team = (action, id, payload = {}) => value(
  'select public.outreach_team_workspace($1,$2,$3) as value', [action, id, payload]
);
const denied = callback => assert.rejects(callback, { code: '42501' });
const registrationCapabilities = ['view', 'registration.view', 'registration.manage', 'registration.export', 'checkin.manage'];
const teamCapabilities = ['team.view', 'team.manage', 'team.export', 'travel.view', 'travel.manage', 'travel.export'];

try {
  await executeFile('tools/backend-tests/fixtures/supabase-test-bootstrap.sql');
  await db.exec('alter table auth.users add column banned_until timestamptz, add column deleted_at timestamptz');
  await executeFile('supabase/bootstrap/automatic-rls.sql');
  for (const filename of outreachOperationalOrder) await executeFile('supabase/migrations/' + filename);
  await executeFile('supabase/release/dream-track-v1-forward-candidate.sql');
  await executeFile('supabase/migrations/20261117190320_outreach_volunteer_applications_v1.sql');
  await executeFile('supabase/migrations/20261117191223_outreach_volunteer_review_list_fix.sql');
  await executeFile('supabase/release/outreach-team-travel-v1-forward-candidate.sql');
  await executeFile('supabase/release/outreach-staff-access-v1-forward-candidate.sql');
  await executeFile('supabase/release/outreach-city-access-forward-candidate.sql');

  const champion = await value("select id as value from public.organizations where slug='champion-life'");
  const sowgo = await value("select id as value from public.organizations where slug='sowgo'");
  const huntsville = await value("select id as value from public.outreach_campaigns where code='huntsville_al_2026'");
  const makeCampaign = (code, city, state, settings = {}) => value(
    `insert into public.outreach_campaigns(organization_id,code,name,city,state_province,country,timezone,status,settings)
     values($1,$2,$2,$3,$4,'US','America/Chicago','approved',$5) returning id as value`,
    [sowgo, code, city, state, settings]
  );
  const minden = await value("select id as value from public.outreach_campaigns where code='minden_la_2026'");
  const futureMinden = await makeCampaign('minden_la_future', 'minden', 'LA');
  const futureHuntsville = await makeCampaign('huntsville_al_future', 'Huntsville', 'AL');
  const bessemer = await makeCampaign('bessemer_al_2026', 'Bessemer', 'AL');
  const releaseFixture = await makeCampaign('synthetic_acceptance', 'Test only', 'AL', { release_fixture: true });
  const makeAuthUser = async alias => {
    const id = randomUUID();
    await query('insert into auth.users(id,email,email_confirmed_at) values($1,$2,now())', [id, alias + '@example.test']);
    return id;
  };
  const kelsea = await makeAuthUser('kelsea-fixture');
  const partner = await makeAuthUser('minden-partner-fixture');
  const robert = await makeAuthUser('robert-fixture');
  const owner = await makeAuthUser('platform-owner-fixture');
  const outsider = await makeAuthUser('unassigned-fixture');
  const grant = (id, campaign, role, capabilities = registrationCapabilities) => query(
    `insert into public.outreach_campaign_assignments(user_id,campaign_id,role_key,capabilities,reason)
     values($1,$2,$3,$4,'Current synthetic city assignment')`,
    [id, campaign, role, capabilities]
  );

  for (const subject of [kelsea, owner]) {
    await query(
      `insert into public.organization_staff_directory(organization_id,user_id,display_name)
       values($1,$3,'Synthetic Champion Life operator'),($2,$3,'Synthetic SOWGO operator')`,
      [champion, sowgo, subject]
    );
  }
  for (const id of [huntsville, minden]) await grant(kelsea, id, 'outreach_coordinator', [...registrationCapabilities, 'team.view']);
  await grant(partner, minden, 'outreach_coordinator');
  await grant(robert, huntsville, 'local_leader', [...registrationCapabilities, ...teamCapabilities]);
  await query(
    `insert into public.outreach_campaign_admins(organization_id,user_id,capability,reason)
     values($1,$2,'manage','Synthetic organization-wide administrator')`,
    [sowgo, owner]
  );
  await query(
    `insert into public.organization_staff_permissions(organization_id,user_id,permission)
     values($1,$2,'staff.manage')`,
    [sowgo, owner]
  );

  await signIn(kelsea);
  await db.exec('begin read only');
  const staffScope = await scope(null);
  await db.exec('commit');
  assert.equal(staffScope.can_switch, true);
  assert.deepEqual(new Set(staffScope.campaigns.map(c => c.id)), new Set([huntsville, minden]));
  assert.equal(staffScope.campaigns.some(c => c.modules.includes('volunteers')), false);
  assert.equal((await registration('context', huntsville)).name, staffScope.campaigns.find(c => c.id === huntsville).name);
  assert.equal((await registration('context', minden)).name, staffScope.campaigns.find(c => c.id === minden).name);
  await denied(() => scope(bessemer));
  await denied(() => registration('list', bessemer));
  console.log('PASS Kelsea profile switches within its two current city grants');

  await signIn(partner);
  const partnerScope = await scope(null);
  assert.equal(partnerScope.can_switch, false);
  assert.deepEqual(partnerScope.campaigns.map(c => [c.id, c.modules]), [[minden, ['registration']]]);
  assert.equal((await registration('context', minden)).name, partnerScope.campaigns[0].name);
  for (const other of [huntsville, bessemer]) {
    await denied(() => scope(other));
    await denied(() => registration('list', other));
  }
  await denied(() => team('context', minden));
  console.log('PASS Living Word Minden profile has a single city and direct cross-city requests fail');

  await signIn(robert);
  const localScope = await scope(null);
  assert.equal(localScope.can_switch, false);
  assert.deepEqual(localScope.campaigns.map(c => [c.id, c.modules]), [[huntsville, ['registration', 'team']]]);
  assert.deepEqual((await team('context', huntsville)).capabilities, teamCapabilities);
  assert.equal((await team('leg_save', huntsville, { label: 'Local route', itinerary_confirmed: false })).saved, true);
  for (const other of [minden, bessemer]) {
    await denied(() => registration('list', other));
    await denied(() => team('context', other));
  }
  await denied(() => registration('assignments', huntsville));
  await denied(() => registration('waiver_publish', huntsville));
  console.log('PASS Robert profile has Huntsville registration and explicit Team/Travel only');

  await signIn(owner);
  const ownerScope = await scope(null);
  assert.equal(ownerScope.can_switch, true);
  assert.equal(ownerScope.campaigns.some(c => c.id === bessemer), true);
  assert.equal(ownerScope.campaigns.some(c => c.id === releaseFixture), false);
  assert.equal((await registration('context', releaseFixture)).name, 'synthetic_acceptance');
  assert.equal((await team('context', bessemer)).capabilities.length, teamCapabilities.length);
  console.log('PASS organization-wide administration retains direct fixture and new-city access');

  await reset();
  await grant(kelsea, releaseFixture, 'outreach_coordinator', [...registrationCapabilities, 'team.view']);
  await query(
    'update public.organization_staff_directory set active=false where user_id=$1 and organization_id=$2',
    [kelsea, champion]
  );
  await signIn(kelsea);
  assert.deepEqual(await scope(null), { campaigns: [], can_switch: false });
  for (const city of [huntsville, minden]) {
    await denied(() => registration('context', city));
    await denied(() => team('context', city));
  }
  assert.equal((await registration('context', releaseFixture)).name, 'synthetic_acceptance');
  assert.equal((await team('context', releaseFixture)).name, 'synthetic_acceptance');

  // Removing the remaining SOWGO affiliation also exercises the role-specific
  // local Team path, which cannot use the former staff affiliation.
  await reset();
  await query(
    "update public.outreach_campaign_assignments set role_key='local_leader' where user_id=$1 and campaign_id=$2",
    [kelsea, huntsville]
  );
  await query(
    'update public.organization_staff_directory set active=false where user_id=$1 and organization_id=$2',
    [kelsea, sowgo]
  );
  await signIn(kelsea);
  await denied(() => registration('context', huntsville));
  await denied(() => team('context', huntsville));

  await reset();
  await query(
    'update public.organization_staff_directory set active=true where user_id=$1 and organization_id=$2',
    [kelsea, sowgo]
  );
  await query(
    `insert into public.outreach_campaign_admins(organization_id,user_id,capability,reason)
     values($1,$2,'manage','Synthetic independent organization administrator')`,
    [sowgo, kelsea]
  );
  await query(
    `insert into public.organization_staff_permissions(organization_id,user_id,permission)
     values($1,$2,'staff.manage')`,
    [sowgo, kelsea]
  );
  await signIn(kelsea);
  const independentScope = await scope(null);
  assert.equal(independentScope.can_switch, false);
  for (const city of [huntsville, minden]) {
    assert.ok(independentScope.campaigns.some(c => c.id === city));
    assert.ok(await registration('context', city));
    assert.ok(await team('context', city));
  }
  console.log('PASS lost Champion Life affiliation denies both ambiguous explicit cities and retains independent access');

  await reset();
  await assert.rejects(() => grant(partner, huntsville, 'outreach_coordinator'), { code: '23514' });
  await grant(partner, futureMinden, 'outreach_coordinator');
  await signIn(partner);
  assert.equal((await scope(null)).can_switch, false);
  assert.deepEqual(new Set((await scope(null)).campaigns.map(c => c.id)), new Set([minden, futureMinden]));
  await reset();
  await query(
    `insert into public.outreach_campaign_assignments(
       user_id,campaign_id,role_key,capabilities,effective_at,expires_at,reason
     ) values($1,$2,'outreach_coordinator',$3,now()-interval '4 days',now()-interval '3 days','Historical synthetic city scope')`,
    [partner, huntsville, registrationCapabilities]
  );
  await assert.rejects(
    () => query('update public.outreach_campaign_assignments set expires_at=null where user_id=$1 and campaign_id=$2', [partner, huntsville]),
    { code: '23514' }
  );
  await grant(robert, futureHuntsville, 'local_leader');
  await signIn(robert);
  const sameCityScope = await scope(null);
  assert.equal(sameCityScope.can_switch, false);
  assert.deepEqual(new Set(sameCityScope.campaigns.map(c => c.id)), new Set([huntsville, futureHuntsville]));
  await reset();
  await query('update public.outreach_campaign_assignments set active=false where user_id=$1', [robert]);
  await signIn(robert);
  assert.deepEqual((await scope(null)).campaigns, []);
  await denied(() => team('context', huntsville));
  await denied(() => registration('list', huntsville));
  await signIn(outsider);
  assert.deepEqual(await scope(null), { campaigns: [], can_switch: false });
  await signIn('', 'anon');
  await denied(() => scope(null));
  console.log('PASS provisioning rejects overlapping cross-city grants and respects current grant validity');
} finally {
  await db.close();
}
