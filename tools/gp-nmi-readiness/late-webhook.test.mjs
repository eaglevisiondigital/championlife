// Offline only. The hosted regression uses the same SQL against the held acceptance project.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { nmiOrder } from '../backend-tests/migration-order.mjs';

const { PGlite } = createRequire(new URL('../backend-tests/package.json', import.meta.url))('@electric-sql/pglite');
const db = new PGlite();
const read = file => readFileSync(new URL(file, import.meta.url), 'utf8');
const patch = read('./late-webhook.sql');
const cases = read('./late-webhook.test.sql');
const signature = 'private.nmi_giving_execution(text,uuid,jsonb)';
const bodyHash = async () => (await db.query(
  "select encode(sha256(convert_to(prosrc,'UTF8')),'hex') as hash from pg_proc where oid=$1::regprocedure",
  [signature]
)).rows[0].hash;

try {
  await db.exec(read('../backend-tests/fixtures/supabase-test-bootstrap.sql'));
  await db.exec(read('../../supabase/bootstrap/automatic-rls.sql'));
  for (const file of nmiOrder) await db.exec(read('../../supabase/migrations/' + file));
  await assert.rejects(db.exec(patch), /Expected held Champion Life Giving TEST fixture/);
  await db.exec(`
    insert into auth.users(id,email,email_confirmed_at)
      values(gen_random_uuid(),'gp-item2-audit@example.invalid',now());
    insert into public.organizations(id,slug,name,kind)
      values('4e248565-53a4-4d16-a63a-bbbb88369100','gp-giving-item2-acceptance','SYNTHETIC ancestry','church');
    insert into private.nmi_giving_forms(id,organization_id,slug,label)
      values('4e248565-53a4-4d16-a63a-bbbb88369102','4e248565-53a4-4d16-a63a-bbbb88369100','gp-giving-item2','SYNTHETIC ancestry');
  `);
  await db.exec(read('./stage-test.sql'));
  await assert.rejects(db.exec(cases), /refunded \+ settled failed state/);
  await db.exec(patch);
  assert.equal(await bodyHash(), '33fad0b69d49a3f7bce703a33bb35be1a423855b8eee9321117e5b53fa0fd700');
  await assert.rejects(db.exec(patch), /Unexpected NMI execution function or guard already applied/);
  const report = (await db.exec(cases)).at(-1).rows[0].regression;
  assert.equal(report.passed, 10);
  assert.equal(new Set(report.cases).size, 10);
  assert.equal(report.fixtures_rolled_back, true);
  assert.equal((await db.query('select count(*)::int as sessions from public.giving_sessions')).rows[0].sessions, 0);
  console.log('PASS local baseline failure, guarded function hash, duplicate install refusal, 10 cases and rollback');
} finally {
  await db.close();
}
