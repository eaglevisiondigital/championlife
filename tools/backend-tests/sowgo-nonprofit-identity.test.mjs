import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {PGlite} from '@electric-sql/pglite';
import {nmiMigrationOrder} from './migration-order.mjs';

const db = new PGlite();
const load = path => db.exec(readFileSync(new URL(path, import.meta.url), 'utf8'));
const value = async (sql, args = []) => (await db.query(sql, args)).rows[0].value;
async function as(role = null, actor = '') {
  await db.exec('reset role');
  await db.query("select set_config('request.jwt.claim.sub', $1, false)", [actor]);
  if (role) await db.exec('set role ' + role);
}

const actor = randomUUID();
const outreachCoordinator = randomUUID();
const churchFinance = randomUUID();
const unverified = randomUUID();
let sowgo, church;
const rpc = (action = 'get', payload = {}, org = sowgo) =>
  value('select sowgo_nonprofit_identity($1, $2, $3) as value', [org, action, payload]);
const denied = (callback, code = '42501') => assert.rejects(callback, {code});
const candidate = {
  revision: 0,
  reason: 'Synthetic review of the registration and receipt evidence',
  identity: {
    legal_name: 'Synthetic Registered Nonprofit',
    receipt_name: 'Synthetic Receipt Name',
    registration_jurisdiction: 'Synthetic registry',
    registration_reference: 'SYNTHETIC-REGISTRY-REFERENCE',
    evidence_reference: 'SYNTHETIC-REVIEW-REFERENCE'
  }
};

try {
  await load('fixtures/supabase-test-bootstrap.sql');
  await db.exec('alter table auth.users add column banned_until timestamptz, add column deleted_at timestamptz');
  await load('../../supabase/bootstrap/automatic-rls.sql');
  for (const name of nmiMigrationOrder) await load('../../supabase/migrations/' + name);
  await load('../../supabase/release/sowgo-nonprofit-identity-forward-candidate.sql');
  sowgo = await value("select id as value from organizations where slug = 'sowgo'");
  church = await value("select id as value from organizations where slug = 'champion-life'");
  await db.query(
    "insert into auth.users(id,email,email_confirmed_at) select x, x || '@example.test', case when x = $2 then null else now() end from unnest($1::uuid[]) x",
    [[actor, outreachCoordinator, churchFinance, unverified], unverified]
  );
  for (const [org, user, permissions] of [
    [sowgo, actor, ['finance.merchant.configure']],
    [sowgo, outreachCoordinator, ['outreach.view', 'outreach.manage', 'finance.read']],
    [church, churchFinance, ['finance.merchant.configure']],
    [sowgo, unverified, ['finance.merchant.configure']]
  ]) {
    await db.query("insert into organization_staff_directory(organization_id,user_id,display_name) values($1,$2,'Synthetic staff')", [org, user]);
    await db.query('insert into organization_staff_permissions(organization_id,user_id,permission) select $1,$2,k from unnest($3::text[]) k', [org, user, permissions]);
  }
  const financialState = async () => value(`select jsonb_build_object(
    'organizations', (select jsonb_agg(to_jsonb(o) order by id) from organizations o),
    'destinations', (select jsonb_agg(to_jsonb(d) order by id) from giving_destinations d),
    'gateways', (select jsonb_agg(to_jsonb(g) order by id) from giving_gateway_accounts g),
    'funds', (select jsonb_agg(to_jsonb(f) order by id) from giving_funds f),
    'sessions', (select count(*) from giving_sessions)
  ) as value`);
  const baseline = await financialState();

  for (const role of ['anon', 'service_role']) {
    await as(role);
    await denied(() => rpc());
  }
  for (const user of [outreachCoordinator, churchFinance, unverified]) {
    await as('authenticated', user);
    await denied(() => rpc());
    await denied(() => rpc('record', candidate));
  }
  console.log('PASS finance-only access denies other organizations, Outreach coordinators and unverified sessions');

  await as('authenticated', actor);
  await denied(() => rpc('get', {}, church));
  await denied(() => value('select count(*) as value from private.sowgo_nonprofit_identity_revisions'));
  assert.deepEqual(await rpc(), {organization_id: sowgo, revision: 0, identity: null, status: 'unrecorded', reason: null, reviewed_at: null});
  await denied(() => rpc('get', {include_private: true}), '22023');
  await denied(() => rpc('record', {...candidate, identity: {...candidate.identity, receipt_name: ' '}}), '22023');
  await denied(() => rpc('record', {...candidate, identity: {...candidate.identity, provider: 'synthetic'}}), '22023');
  await denied(() => rpc('record', {...candidate, reviewed_by: randomUUID()}), '22023');

  const recorded = await rpc('record', candidate);
  assert.equal(recorded.revision, 1);
  assert.equal(recorded.status, 'review_recorded');
  assert.deepEqual(recorded.identity, candidate.identity);
  assert.deepEqual(await rpc(), recorded);
  await denied(() => rpc('record', candidate), '40001');
  console.log('PASS no default legal claim, exact reviewed evidence, payload restrictions and stale revision protection');

  const withdrawn = await rpc('withdraw', {revision: 1, reason: 'Synthetic evidence withdrawn'});
  assert.equal(withdrawn.revision, 2);
  assert.equal(withdrawn.status, 'withdrawn');
  assert.equal(withdrawn.identity, null);
  await denied(() => rpc('withdraw', {revision: 2, reason: 'No identity remains'}), '22023');

  await as();
  const history = await value('select jsonb_agg(identity order by revision) as value from private.sowgo_nonprofit_identity_revisions');
  assert.deepEqual(history, [candidate.identity, null]);
  await denied(() => db.exec('delete from private.sowgo_nonprofit_identity_revisions'));
  const audit = await value("select jsonb_agg(jsonb_build_object('actor',actor_user_id,'action',action,'detail',safe_detail) order by created_at) as value from giving_audit where action like 'sowgo_nonprofit_identity.%'");
  assert.deepEqual(audit, [
    {actor, action: 'sowgo_nonprofit_identity.record', detail: {revision: 1}},
    {actor, action: 'sowgo_nonprofit_identity.withdraw', detail: {revision: 2}}
  ]);
  assert.deepEqual(await financialState(), baseline);
  for (const [denySql, restoreSql] of [
    ["update auth.users set banned_until = now() + interval '1 day' where id = $1", "update auth.users set banned_until = null where id = $1"],
    ["update auth.users set deleted_at = now() where id = $1", "update auth.users set deleted_at = null where id = $1"]
  ]) {
    await db.query(denySql, [actor]);
    await as('authenticated', actor);
    await denied(() => rpc());
    await as();
    await db.query(restoreSql, [actor]);
  }
  await db.query("update organization_staff_permissions set revoked_at=now() where user_id=$1 and organization_id=$2", [actor, sowgo]);
  await as('authenticated', actor);
  await denied(() => rpc());
  console.log('PASS current ban, deleted account and permission revocation deny the same session');
  console.log('PASS withdrawal preserves history and real actor audit with no changes to organizations, routes, funds or payment sessions');
} finally {
  await db.close();
}
