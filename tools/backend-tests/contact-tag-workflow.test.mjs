// Offline PGlite only. Supply #292 as a reviewed local file, never fetched here.
import { PGlite } from '@electric-sql/pglite';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
const db = new PGlite();
const root = new URL('../../',import.meta.url);
const read = path => readFileSync(new URL(path,root),'utf8');
const connector = read('supabase/release/contact-tag-workflow-simulation.sql');
const core = readFileSync(process.argv[2] || new URL('supabase/release/contact-communication-forward-candidate.sql',root),'utf8');
const check = read('tools/backend-tests/fixtures/contact-tag-workflow-acceptance.sql');
const value = async sql => (await db.query(sql)).rows[0].v;
try {
  await db.exec(read('tools/backend-tests/fixtures/supabase-test-bootstrap.sql'));
  await db.exec(read('supabase/bootstrap/automatic-rls.sql'));
  const files = readdirSync(new URL('supabase/migrations/',root)).filter(f=>f.endsWith('.sql')).sort();
  for (const file of files) {
    if (process.argv.includes('--without-tenant-and-partner') && file.startsWith('2026120316')) continue;
    await db.exec(read('supabase/migrations/'+file));
  }
  await assert.rejects(db.exec(connector),/Confirm the GP acceptance target/);
  const enabled = await value('select count(*) v from public.organization_tags where workflow_enabled');
  await db.exec("begin; set local gp.communication_environment='offline';");
  await db.exec(connector);
  assert.equal(await value('select count(*) v from private.contact_tag_simulations'),0);
  assert.equal(await value('select count(*) v from public.organization_tags where workflow_enabled'),enabled);
  await db.exec('commit');
  console.log('PASS independent installation before #292, empty rules, no tag activation');
  for (const role of ['anon','authenticated','service_role']) {
    await db.exec('set role '+role);
    await assert.rejects(db.query('select * from private.contact_tag_simulations'),{code:'42501'});
    await db.exec('reset role');
  }
  await db.exec("begin; set local gp.communication_environment='offline';");
  await db.exec(core);
  await db.exec(check);
  const proof = await value("select current_setting('gp.tag_communication_proof')::jsonb v");
  assert.equal(proof.simulated,3);
  assert.equal(proof.delivered,0);
  assert.equal(await value('select count(*) v from private.contact_communication_log'),0);
  assert.equal(await value('select count(*) v from private.contact_tag_simulations'),0);
  await db.exec('rollback');
  console.log('PASS',proof);
} catch (err) {
  console.error(err.message,err.where||'',err.detail||'',err.stack?.split('\n').slice(-3).join('\n'));
  process.exitCode=1;
} finally { await db.close(); }
