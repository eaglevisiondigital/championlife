// Synthetic, in-memory database for this PR only. Nothing is written to the public site.
import assert from 'node:assert/strict';
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';

const { CONTEXT, REVIEW_ID, HEAD, BRANCH, DEPLOY_PRIME_URL, NETLIFY } = process.env;
if (NETLIFY !== 'true' || CONTEXT !== 'deploy-preview' || REVIEW_ID !== '247' ||
    (HEAD || BRANCH) !== 'codex/connection-card-family-20261218' ||
    DEPLOY_PRIME_URL !== 'https://deploy-preview-247--championlifechurch.netlify.app') {
  throw new Error('Connection Card database fixtures are limited to Deploy Preview 247.');
}

const root = new URL('../../', import.meta.url);
const output = new URL('.netlify/connection-card/', root);
const sql = path => readFile(new URL(path, root), 'utf8');
const db = new PGlite();
const first = async (query, params) => (await db.query(query, params)).rows[0];

try {
  await db.exec(await sql('tools/backend-tests/fixtures/supabase-test-bootstrap.sql'));
  await db.exec(await sql('supabase/bootstrap/automatic-rls.sql'));
  // Use the checked-out SQL directly. Netlify does not need a complete Git history.
  // The foundation supplies the portal verification helper. Follow it with
  // People, guest flow, child identification, and the card changes only.
  const files = (await readdir(new URL('supabase/migrations/', root))).filter(file =>
    /^\d{14}_.*\.sql$/.test(file) && (
      file <= '20261016201932_huntsville_registration_foundation.sql' ||
      file.startsWith('20261203000') || file.startsWith('20261204') ||
      file === '20261206000100_classroom_checkin.sql' || file.includes('_guest_card_')
    )
  ).sort();
  for (const file of files) {
    try { await db.exec(await sql('supabase/migrations/' + file)); }
    catch (error) { throw Error(file + ' failed: ' + error.message); }
  }

  // No real auth account, credentials, messages, or external requests. Exercise
  // the same access check as the staff dashboard under a local fixture identity.
  const { id: org } = await first("select id from public.organizations where slug='champion-life'");
  const account = async email => (await first(
    'insert into auth.users(id,email,email_confirmed_at) values(gen_random_uuid(),$1,now()) returning id', [email]
  )).id;
  const actor = await account('operator@example.test');
  await db.query(`insert into public.organization_staff_directory(organization_id,user_id,display_name)
    values($1,$2,'TEST operator')`, [org, actor]);
  await db.query(`insert into public.organization_staff_permissions(organization_id,user_id,permission)
    select $1,$2,unnest(private.staff_permission_keys())`, [org, actor]);
  const email = 'guest-staff@example.test';
  const staff = await account(email);
  const { access } = await first("select public.guest_staff_access('lynn-breyfogle','champion-life',$1,$2,null,true) as access", [email, actor]);
  assert.equal(access.guest_team_access, true);
  await db.transaction(async tx => {
    await tx.query("select set_config('request.jwt.claim.sub',$1,true)", [staff]);
    await tx.exec('set local role authenticated');
    const { rows } = await tx.query('select public.guest_flow_dashboard($1) as board', [org]);
    assert.deepEqual(rows[0].board.guests, []);
  });
  const { available } = await first("select has_function_privilege('service_role','public.record_guest_card_family(jsonb)','execute') as available");
  assert.equal(available, true);
  const data = await db.dumpDataDir('gzip');
  await mkdir(output, { recursive: true });
  await writeFile(new URL('staff-id.txt', output), staff);
  await writeFile(new URL('db.tar.gz', output), new Uint8Array(await data.arrayBuffer()));
  console.log('Prepared isolated Connection Card fixture with', files.length, 'migrations,', data.size, 'bytes.');
} finally {
  await db.close();
}
