import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {PGlite} from '@electric-sql/pglite';
import {outreachOperationalOrder} from './outreach-operational-fixture-order.mjs';

const read = path => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8');
const migration = read('supabase/release/outreach-registration-legacy-campaigns-forward-candidate.sql');
const db = new PGlite();
const query = (sql, params = []) => db.query(sql, params).then(result => result.rows);
const huntsville = 'huntsville_al_2026';
const stLucia = 'st_lucia_2026';
const bessemer = 'bessemer_al_2026';

const register = (source, contact, consent = true) => query(`
  insert into public.outreach_registrations (
    source, first_name, last_name, email, phone, decision, prayer_request, consent
  ) values ($1, $2, 'Contact', 'synthetic@example.test', '555-555-0100', 'salvation', 'Synthetic private request', $3)
`, [source, contact, consent]);

const readLinks = () => query(`
  select legacy.source, legacy.first_name, legacy.consent, campaign.code, owner.slug,
    bridge.registered_at = legacy.created_at as same_timestamp
  from public.outreach_campaign_registrants bridge
  join public.outreach_registrations legacy on legacy.id = bridge.legacy_registration_id
  join public.outreach_campaigns campaign on campaign.id = bridge.campaign_id
  join public.organizations owner on owner.id = bridge.organization_id
  order by legacy.source, legacy.first_name
`);

const expectedLink = (source, first_name) => ({
  source, first_name, consent:true, code:source, slug:'sowgo', same_timestamp:true
});

try {
  await db.exec(read('tools/backend-tests/fixtures/supabase-test-bootstrap.sql'));
  await db.exec(read('supabase/bootstrap/automatic-rls.sql'));
  for (const path of outreachOperationalOrder) await db.exec(read(`supabase/migrations/${path}`));

  for (const source of [huntsville, stLucia, bessemer]) await register(source, 'Historical');
  const originals = await query('select * from public.outreach_registrations order by source');
  await db.exec(migration);
  await db.exec(migration);
  assert.deepEqual(await query('select * from public.outreach_registrations order by source'), originals);
  assert.deepEqual(await readLinks(), [expectedLink(huntsville,'Historical'), expectedLink(stLucia,'Historical')]);

  assert.deepEqual(await query(`
    select city, country, timezone, public_page, status, event_start, event_end, registration_start, venue, host_organization_id
    from public.outreach_campaigns where code = $1
  `, [stLucia]), [{
    city:'St. Lucia', country:'LC', timezone:'America/St_Lucia', public_page:'/stlucia/', status:'draft',
    event_start:null, event_end:null, registration_start:null, venue:{}, host_organization_id:null
  }]);
  assert.deepEqual(await query('select count(*)::int as count from public.outreach_campaign_assignments'), [{count:0}]);
  assert.deepEqual(await query(`
    select has_function_privilege(role, 'private.outreach_link_huntsville_st_lucia_decision()', 'execute') as allowed
    from unnest(array['anon','authenticated','service_role']) role
  `), [{allowed:false}, {allowed:false}, {allowed:false}]);

  await db.exec('set role anon');
  await assert.rejects(() => register(stLucia, 'Unconsented', false), {code:'42501'});
  for (const source of [huntsville, stLucia, bessemer]) await register(source, 'Later');
  await db.exec('reset role');
  const expected = [huntsville, stLucia].flatMap(source => ['Historical', 'Later'].map(name => expectedLink(source, name)));
  assert.deepEqual(await readLinks(), expected);
  await db.exec(migration);
  assert.deepEqual(await readLinks(), expected);

  await query(`
    update public.outreach_campaign_registrants bridge set campaign_id = campaign.id
    from public.outreach_campaigns campaign, public.outreach_registrations legacy
    where campaign.code = $1 and legacy.source = $2 and bridge.legacy_registration_id = legacy.id
  `, [huntsville, stLucia]);
  const beforeConflict = await readLinks();
  await assert.rejects(() => db.exec(migration), /bridge conflicts/);
  await db.exec('rollback');
  assert.deepEqual(await readLinks(), beforeConflict);

  console.log('PASS historical and later decision bridges, unchanged RLS, draft facts, no grants, and conflict rollback');
} finally {
  await db.close();
}
