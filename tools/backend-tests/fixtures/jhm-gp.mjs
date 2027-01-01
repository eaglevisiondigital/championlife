// Local compatibility fixture. GP acceptance has the People and participant
// portal tables but lacks these four later tenant and Partner migrations.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

const root = new URL('../../../', import.meta.url);
const read = path => readFileSync(new URL(path,root),'utf8');
const absent = new Set([
  '20261203160000_tenant_provisioning.sql',
  '20261203160100_tenant_legacy_isolation.sql',
  '20261203160200_partner_platform.sql',
  '20261203160300_partner_courses.sql'
]);
export async function loadJhmFixture(db, withTenantMigrations = false) {
  await db.exec(read('tools/backend-tests/fixtures/supabase-test-bootstrap.sql'));
  await db.exec(read('supabase/bootstrap/automatic-rls.sql'));
  const migrations = readdirSync(new URL('supabase/migrations/',root)).filter(f => f.endsWith('.sql')).sort();
  for (const file of migrations) {
    if (withTenantMigrations || !absent.has(file)) await db.exec(read('supabase/migrations/' + file));
  }
  if (!withTenantMigrations) {
    const {rows} = await db.query(`select
      to_regclass('private.tenant_configurations') is null and
      to_regclass('private.partner_platform_settings') is null and
      to_regprocedure('public.partner_platform_context()') is null and
      to_regprocedure('public.partner_course_catalog(uuid)') is null and
      not exists (select from information_schema.columns where table_schema='public'
        and table_name='courses' and column_name='organization_id') as compatible`);
    assert.equal(rows[0].compatible,true);
  }
}
