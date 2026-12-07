import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { migrationOrder } from './migration-order.mjs';
import { createInviteSetupConfirmationWorker } from '../../supabase/functions/invite-setup-confirmations/worker.mjs';

const db = new PGlite();
const query = (sql, params) => db.query(sql, params);
const value = async (sql, params) => (await query(sql, params)).rows[0]?.value;
const load = path => db.exec(readFileSync(new URL(path, import.meta.url), 'utf8'));
const preview = 'https://deploy-preview-123--championlifechurch.netlify.app';
const production = 'https://championlifefwb.com';
const claim = (origin = preview) => value('select public.global_propel_invite_confirmation_claim($1) as value', [origin]);
const finish = (job, state, id = null) => value(
  'select public.global_propel_invite_confirmation_finish($1, $2, $3, $4) as value', [job.id, job.lease, state, id]);
const state = id => value('select state as value from private.global_propel_invite_confirmations where user_id = $1', [id]);
const addUser = (id, localPart, invited, verified = false) => query(`
  insert into auth.users (id, email, invited_at, email_confirmed_at, raw_user_meta_data)
  values ($1, $2, case when $3 then now() end, case when $4 then now() end, '{"first_name":"Auth fallback"}')`,
  [id, `${localPart}@example.test`, invited, verified]);
// GoTrue writes a temporary password and confirms email in separate updates.
const initPassword = id => query("update auth.users set encrypted_password = 'placeholder-test-hash', confirmation_sent_at = null where id = $1", [id]);
const verifyEmail = id => query('update auth.users set email_confirmed_at = now() where id = $1', [id]);
const setPassword = (id, hash) => query(
  'update auth.users set encrypted_password = $2, confirmation_sent_at = null where id = $1', [id, hash]);

try {
  await load('fixtures/supabase-test-bootstrap.sql');
  await db.exec(`alter table auth.users add column invited_at timestamptz,
    add column encrypted_password text, add column confirmation_sent_at timestamptz,
    add column last_sign_in_at timestamptz, add column deleted_at timestamptz,
    add column raw_user_meta_data jsonb, add column raw_app_meta_data jsonb,
    add column banned_until timestamptz;`);
  await load('../../supabase/bootstrap/automatic-rls.sql');
  for (const file of migrationOrder) await load('../../supabase/migrations/' + file);

  const invited = randomUUID();
  const existing = randomUUID();
  const normal = randomUUID();
  await addUser(invited, 'invite', true);
  await addUser(existing, 'pre-existing', true, true);
  await addUser(normal, 'ordinary-signup', false);
  await query("insert into public.profiles (user_id, first_name) values ($1, 'Preview')", [invited]);
  await load('../../supabase/release/global-propel-invite-confirmation-forward.sql');
  const org = await value("select id as value from public.organizations where slug = 'sowgo'");
  const first = randomUUID();
  const firstName = 'Synthetic Minden Outreach';
  const second = randomUUID();
  await query(`insert into public.outreach_campaigns (id, organization_id, code, name, city, country, timezone)
    values ($1, $2, 'invite_setup_proof_minden', $3, 'Minden', 'US', 'UTC'),
           ($4, $2, 'invite_setup_proof_harbor', 'Harbor Outreach', 'Harbor', 'US', 'UTC')`, [first, org, firstName, second]);
  await query(`insert into public.outreach_campaign_assignments (campaign_id, user_id, role_key, capabilities, active, reason)
    values ($1, $3, 'outreach_coordinator', array['view', 'registration.view', 'registration.manage', 'registration.export', 'checkin.manage'], true, 'Synthetic invite test'),
           ($2, $3, 'outreach_coordinator', array['view', 'registration.view'], false, 'Synthetic inactive grant')`,
  [first, second, invited]);

  for (const role of ['anon', 'authenticated']) {
    await db.exec(`set role ${role}`);
    await assert.rejects(claim(), { code: '42501' });
    await assert.rejects(finish({ id: invited, lease: randomUUID() }, 'sent', randomUUID()), { code: '42501' });
    await db.exec('reset role');
  }

  await initPassword(invited);
  assert.equal(await state(invited), undefined);
  await verifyEmail(invited);
  assert.equal(await state(invited), 'awaiting_password');
  await query("update auth.users set encrypted_password = 'rotated-test-hash', last_sign_in_at = now() where id = $1", [invited]);
  assert.equal(await claim(), null);
  await verifyEmail(normal);
  await setPassword(normal, 'ordinary-test-hash');
  await setPassword(existing, 'reset-existing-test-hash');
  assert.equal(await state(normal), undefined);
  assert.equal(await state(existing), undefined);
  console.log('PASS only an enrolled invite reaches setup, with no email on invite click, signup, sign-in or legacy password reset');

  await setPassword(invited, 'chosen-test-hash');
  assert.equal(await state(invited), 'ready');
  await db.exec('set role service_role');
  const original = await claim();
  assert.equal(original.id, invited);
  assert.equal(original.first_name, 'Preview');
  assert.equal(original.login_origin, preview);
  assert.equal(original.brand, 'sowgo');
  assert.deepEqual(original.campaigns, [{ name: firstName, capabilities: [
    'checkin.manage', 'registration.export', 'registration.manage', 'registration.view', 'view'
  ] }]);
  assert.equal(await claim(), null);
  assert.equal(await finish({ ...original, lease: randomUUID() }, 'sent', randomUUID()), false);
  assert.equal(await finish(original, 'retry'), true);
  await db.exec('reset role');
  console.log('PASS service-only claims, verified recipient and active campaign grants, plus compare-and-set receipt');

  // A retry keeps the original access snapshot and provider key even if grants subsequently change.
  await query(`update private.global_propel_invite_confirmations set next_attempt_at = now() where user_id = $1`, [invited]);
  await query(`update public.outreach_campaign_assignments set active = not active where user_id = $1`, [invited]);
  const providerId = randomUUID();
  const calls = [];
  const config = { supabaseUrl: 'https://abcdefghijklmnopqrst.supabase.co', serviceKey: 'worker-test-role',
    loginOrigin: preview, invokeSecret: 'test-invocation-secret-at-least-32-characters', resendKey: 'resend-test-key' };
  const worker = createInviteSetupConfirmationWorker(config, async (url, options) => {
    const body = JSON.parse(options.body);
    if (url === 'https://api.resend.com/emails') {
      calls.push({ body, key: options.headers['Idempotency-Key'] });
      return Response.json({ id: providerId });
    }
    assert.equal(options.headers.Authorization, 'Bearer worker-test-role');
    if (url.endsWith('/global_propel_invite_confirmation_claim')) return Response.json(await claim(body.p_login_origin));
    assert.match(url, /\/global_propel_invite_confirmation_finish$/);
    return Response.json(await finish({ id: body.p_id, lease: body.p_lease }, body.p_state, body.p_provider_id));
  });
  const invoke = () => worker(new Request('https://example.test/worker', { method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${config.invokeSecret}` }, body: '{}' }));
  assert.equal((await invoke()).status, 200);
  assert.equal(await state(invited), 'sent');
  assert.equal(calls.length, 1);
  assert.equal(calls[0].key, `global-propel-invite-setup-v1/${invited}`);
  assert.ok(calls[0].body.text.includes(firstName));
  assert.ok(calls[0].body.text.includes(preview + '/account/champion-life/sign-in?brand=sowgo&next=%2Fstaff-outreach-registration.html'));
  assert.ok(calls[0].body.html.includes('src="https://championlifefwb.com/assets/images/sowgo-logo.png"'));
  assert.ok(!calls[0].body.text.includes('Harbor Outreach'));
  await setPassword(invited, 'another-test-hash');
  await query('update auth.users set last_sign_in_at = now() where id = $1', [invited]);
  assert.equal((await invoke()).status, 200);
  assert.equal(calls.length, 1);
  console.log('PASS the actual SQL and worker send the original scoped message once across a retry and later sign-in');

  const changedEmail = randomUUID();
  await addUser(changedEmail, 'old-address', true);
  await initPassword(changedEmail);
  await verifyEmail(changedEmail);
  await setPassword(changedEmail, 'chosen-test-hash');
  await query("update auth.users set email = 'replacement@example.test' where id = $1", [changedEmail]);
  assert.equal(await claim(), null);
  assert.equal(await state(changedEmail), 'held');

  const oldLease = randomUUID();
  await addUser(oldLease, 'old-lease', true);
  await query(`update auth.users set raw_app_meta_data = '{"gp_invite_brand":"sowgo"}' where id = $1`, [oldLease]);
  await initPassword(oldLease);
  await verifyEmail(oldLease);
  await setPassword(oldLease, 'chosen-test-hash');
  const expiring = await claim(production);
  assert.equal(expiring.brand, 'sowgo');
  assert.equal(expiring.login_origin, production);
  await query(`update private.global_propel_invite_confirmations set first_attempt_at = now() - interval '24 hours',
    lease_until = now() - interval '1 second' where user_id = $1`, [oldLease]);
  assert.equal(await claim(production), null);
  assert.equal(await state(oldLease), 'held');
  console.log('PASS changed recipients and expired ambiguous provider attempts stay held');
} finally {
  await db.close();
}
