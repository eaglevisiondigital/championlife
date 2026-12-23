// Disposable local fixtures only. No hosted connections, messages or real users.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { outreachOperationalOrder } from './outreach-operational-fixture-order.mjs';
import { localPostgres } from './local-postgres.mjs';

const native = process.env.TEST_NATIVE_PG === '1';
const db = native ? await localPostgres() : new PGlite();
const read = path => readFileSync(new URL('../../' + path, import.meta.url), 'utf8');
const migrate = file => db.exec(read('supabase/migrations/' + file));
const install = read('supabase/release/staff-volunteer-application-decisions.sql');
const rollback = read('supabase/release/staff-volunteer-application-decisions-rollback.sql');
const checkSQL = read('supabase/release/staff-volunteer-application-decisions-check.sql');

async function definitions(stage) {
  const { rows } = await db.query(checkSQL);
  assert.equal(rows.length, 1);
  const { captured_at, ...state } = rows[0];
  assert.ok(captured_at);
  assert.notEqual(state.outstanding_approvals, null);
  if (stage) {
    console.log(`${stage}  workspace=${state.function_md5}  check=${state.constraint_md5}  validated=${state.convalidated}  approvals=${state.outstanding_approvals}`);
  }
  return state;
}

async function expectBlockedRollback(reason) {
  const installed = await definitions();
  await assert.rejects(db.exec(rollback), reason);
  await db.exec('rollback');
  assert.deepEqual(await definitions(), installed);
}
const name = 'St Thomas — February 25 to March 1, 2027';
const slug = 'st-thomas-2027';
const code = 'st_thomas_2027';
const partner = 'Outreach Partner';
const member = 'Champion Life Church Member';
const oldTime = '2026-12-20T11:15:25.000Z';

async function signIn(user) {
  await db.exec('reset role');
  await db.query("select set_config('request.jwt.claim.sub',$1,false)", [user]);
  await db.exec('set role authenticated');
}

try {
  await db.exec(read('tools/backend-tests/fixtures/supabase-test-bootstrap.sql'));
  await db.exec(read('supabase/bootstrap/automatic-rls.sql'));
  for (const file of outreachOperationalOrder) await migrate(file);
  await db.exec(read('supabase/release/dream-track-v1-forward-candidate.sql'));
  await migrate('20261117190320_outreach_volunteer_applications_v1.sql');
  await migrate('20261117191223_outreach_volunteer_review_list_fix.sql');
  await db.exec(read('supabase/release/outreach-team-travel-v1-forward-candidate.sql'));
  await db.exec(read('supabase/release/outreach-staff-access-v1-forward-candidate.sql'));
  await db.exec(read('supabase/release/outreach-volunteer-coordinator-v1-forward-candidate.sql'));
  await migrate('20261220174416_st_thomas_mission_signup.sql');

  const { rows: [campaign] } = await db.query(
    'select id, organization_id from public.outreach_campaigns where public_slug=$1 and code=$2', [slug, code]);
  const owner = randomUUID(), outsider = randomUUID();
  await db.query(`insert into auth.users (id,email,email_confirmed_at)
    values ($1,'owner@example.test',now()),($2,'outsider@example.test',now())`, [owner, outsider]);
  // An active local queue would normally enqueue a message after an insert.
  await db.query(`insert into private.outreach_volunteer_coordinator_routes
    (organization_id,recipient_user_id,recipient_email,approval_reference,enabled)
    values ($1,$2,'owner@example.test','Synthetic local coordinator route',true)`, [campaign.organization_id, owner]);
  await db.exec(`update private.outreach_volunteer_coordinator_runtime
    set enabled=true,invoke_digest=repeat('a',64),project_url='https://abcdefghijklmnopqrst.supabase.co' where singleton`);

  const rpc = async (action, data = {}) => {
    const payload = action === 'campaigns' ? {} : { campaign_id: campaign.id, ...data };
    const { rows: [row] } = await db.query('select public.outreach_volunteer_workspace($1,$2) result', [action, payload]);
    return row.result;
  };
  await db.query(`insert into public.outreach_registrations
    (source, first_name, last_name, phone, email, signup_type, deposit_acknowledged, created_at)
    values ($1,'Earlier','Applicant','+12025550189','earlier@example.test',$2,true,$3)`, [slug, partner, oldTime]);
  await migrate('20261220175613_st_thomas_volunteer_applications.sql');

  const { rows: [renamed] } = await db.query(`select c.name from public.outreach_campaigns c
    join public.outreach_volunteer_settings s on s.campaign_id=c.id where c.id=$1`, [campaign.id]);
  assert.equal(renamed?.name, name);

  await db.exec('set role anon');
  const signup = type => db.query(`insert into public.outreach_registrations
    (source, first_name, last_name, phone, email, signup_type, deposit_acknowledged)
    values ($1,'New','Applicant','+12025550188','new@example.test',$2,true)`, [slug, type]);
  await signup(member);
  await signup(member); // An identical retry must not add a second volunteer application.
  await assert.rejects(signup(partner), { code: '23505' });
  await assert.rejects(rpc('list'), { code: '42501' });
  await assert.rejects(db.query('select * from public.outreach_volunteer_applications'), { code: '42501' });
  await db.exec('reset role');

  await db.query(`insert into public.organization_staff_directory (organization_id,user_id,display_name)
    values ($1,$2,'Synthetic authorized manager')`, [campaign.organization_id, owner]);
  await db.query(`insert into public.organization_staff_permissions (organization_id,user_id,permission)
    values ($1,$2,'staff.manage')`, [campaign.organization_id, owner]);

  await signIn(owner);
  const choices = await rpc('campaigns');
  assert.equal(choices.find(c => c.id === campaign.id)?.name, name);
  const list = await rpc('list');
  assert.equal(list.name, name);
  assert.equal(list.campaign_id, campaign.id);
  assert.equal(list.campaign_code, code);
  assert.equal(list.received, 2);
  assert.equal(list.applications.length, 2);
  for (const [first, type, phone] of [['Earlier', partner, '+12025550189'], ['New', member, '+12025550188']]) {
    const row = list.applications.find(r => r.first_name === first);
    assert.equal(row.last_name, 'Applicant');
    assert.equal(row.signup_type, type);
    assert.equal(row.deposit_acknowledged, true);
    assert.equal(row.status, 'pending');
    assert.equal(row.confirmation_state, 'not_requested');
    if (first === 'Earlier') assert.equal(new Date(row.submitted_at).toISOString(), oldTime);
    const detail = await rpc('detail', { id: row.id });
    assert.equal(detail.email, first.toLowerCase() + '@example.test');
    assert.equal(detail.phone, phone);
    assert.equal(detail.signup_type, type);
    assert.equal(detail.deposit_acknowledged, true);
    assert.equal(detail.submitted_at, row.submitted_at);
    assert.equal(detail.confirmation.state, 'not_requested');
    assert.equal(detail.confirmation.attempts, 0);
    assert.equal('request_snapshot' in detail, false);
  }

  const { id, revision } = list.applications.find(r => r.first_name === 'New');
  await assert.rejects(rpc('mail_authorize', { id }), { code: '42501' });
  await assert.rejects(rpc('settings', { enabled: false, revision: list.settings.revision }), { code: '42501' });
  const review = { id, revision, status: 'under_review', note: 'Synthetic review' };
  const reviewed = await rpc('review', review);
  assert.equal(reviewed.status, 'under_review');
  assert.equal(reviewed.revision, revision + 1);
  assert.equal(reviewed.signup_type, member);
  assert.equal(reviewed.deposit_acknowledged, true);
  await assert.rejects(rpc('review', review));
  // Install the forward candidate only on this disposable database. Older
  // workspaces reject the new action and never clear notes on unsupported calls.
  const approve = { id, revision: reviewed.revision, status: 'application_approved' };
  await assert.rejects(rpc('decision', approve), { code: '22023' });
  await db.exec('reset role');
  const {rows:[target]} = await db.query(`select current_setting('server_version') as version,
    current_setting('listen_addresses') as listeners, inet_server_addr() as addr`);
  assert.equal(target.addr, null);
  if (native) assert.equal(target.listeners, '');
  console.log('TEST', native ? 'PostgreSQL (private Unix socket, TCP disabled)' : 'PGlite (in memory)', target.version);
  const original = await definitions('BASELINE');
  const notes = read('docs/releases/staff-volunteer-application-decisions.md');
  assert.ok(original.convalidated);
  assert.equal(Number(original.outstanding_approvals), 0);
  assert.ok(notes.includes(original.workspace), 'release notes contain the exact original function');
  assert.ok(notes.includes(original.status_check), 'release notes contain the original constraint');
  console.log(`Wrapper=${original.wrapper_md5}  owner=${original.function_owner}  ACL=${original.function_acl}`);
  // Use the exact release files, without any intervening user decisions.
  await db.exec(install);
  const installed = await definitions('INSTALLED');
  assert.equal(installed.wrapper, original.wrapper);
  assert.match(installed.status_check, /application_approved/);
  await db.exec(rollback);
  assert.deepEqual(await definitions('RESTORED'), original);
  console.log('PASS clean install and rollback restore the captured definitions, function identities, owners and grants');
  await expectBlockedRollback(/Unexpected volunteer workspace/);
  console.log('PASS repeat rollback refuses the already restored baseline without changes');

  await db.exec(install);
  if (native) {
    const writer = await db.connect();
    try {
      await writer.query('begin');
      await writer.query('select id from public.outreach_volunteer_applications where id=$1 for update', [id]);
      await expectBlockedRollback({ code: '55P03' });
    } finally {
      await writer.query('rollback');
    }
    console.log('PASS competing review lock times out (55P03), leaving the installed state intact');
  }
  // Simulate a subsequent unrelated edit. The rollback must refuse to overwrite it.
  await db.exec(installed.workspace.replace('Access revoked', 'Access changed'));
  await expectBlockedRollback(/Unexpected volunteer workspace/);
  await db.exec(installed.workspace);
  const replaceCheck = check => db.exec(`alter table public.outreach_volunteer_applications
    drop constraint outreach_volunteer_applications_status_check,
    add constraint outreach_volunteer_applications_status_check ${check}`);
  await replaceCheck(original.status_check);
  await expectBlockedRollback(/Unexpected volunteer workspace or status constraint/);
  await replaceCheck(installed.status_check + ' not valid');
  await expectBlockedRollback(/Unexpected volunteer workspace or status constraint/);
  await db.exec('alter table public.outreach_volunteer_applications drop constraint outreach_volunteer_applications_status_check');
  assert.equal((await db.query(checkSQL)).rows.length, 0);
  await assert.rejects(db.exec(rollback), /Unexpected volunteer workspace or status constraint/);
  await db.exec('rollback');
  assert.equal((await db.query(checkSQL)).rows.length, 0);
  await db.exec(`alter table public.outreach_volunteer_applications
    add constraint outreach_volunteer_applications_status_check ${installed.status_check}`);
  await db.exec('alter function public.outreach_volunteer_workspace(text,jsonb) stable');
  await expectBlockedRollback(/Unexpected volunteer wrapper/);
  await db.exec(installed.wrapper);
  await db.exec('revoke execute on function private.outreach_volunteer_workspace(text,jsonb) from authenticated');
  await expectBlockedRollback(/Unexpected volunteer wrapper, owner or grants/);
  await db.exec('grant execute on function private.outreach_volunteer_workspace(text,jsonb) to authenticated');
  await db.exec('create role test_owner; alter function public.outreach_volunteer_workspace(text,jsonb) owner to test_owner');
  await expectBlockedRollback(/Unexpected volunteer wrapper, owner or grants/);
  await db.exec('alter function public.outreach_volunteer_workspace(text,jsonb) owner to postgres; drop role test_owner');
  assert.deepEqual(await definitions(), installed);
  console.log('PASS rollback refuses workspace, wrapper, owner and grant drift and a missing, changed or unvalidated constraint');

  // Force a failure after the function replacement in the unmodified release file.
  await db.exec(`create function private.fail_test_alter() returns event_trigger language plpgsql as $$
    begin
      if md5(pg_get_functiondef('private.outreach_volunteer_workspace(text,jsonb)'::regprocedure)) = '${original.function_md5}' then
        raise exception 'Synthetic failure after workspace restore';
      end if;
    end $$;
    create event trigger fail_test_alter on ddl_command_start when tag in ('ALTER TABLE')
    execute function private.fail_test_alter()`);
  await expectBlockedRollback(/Synthetic failure after workspace restore/);
  await db.exec('drop event trigger fail_test_alter; drop function private.fail_test_alter()');
  console.log('PASS error between DDL steps rolls back the function replacement too');
  await signIn(owner);
  assert.equal((await rpc('list')).application_decisions, true);
  await assert.rejects(rpc('decision', { ...approve, note: 'overwrite' }), { code: '22023' });
  await assert.rejects(rpc('decision', { ...approve, status: 'approved' }));
  await assert.rejects(rpc('decision', { ...approve, campaign_id: randomUUID() }), { code: '42501' });
  const approved = await rpc('decision', approve);
  assert.deepEqual(approved, { ...approve, campaign_id: campaign.id, revision: approve.revision + 1 });
  const approvedDetail = await rpc('detail', { id });
  await db.exec('reset role');
  assert.equal(Number((await definitions('BLOCKED')).outstanding_approvals), 1);
  // A restricted reader must never mistake an RLS-filtered count for zero.
  await db.exec(`begin;
    create role test_reader;
    grant usage on schema private to test_reader;
    grant select on public.outreach_volunteer_applications to test_reader;
    set local role test_reader`);
  assert.equal((await db.query(checkSQL)).rows[0].outstanding_approvals, null);
  await db.exec('rollback');
  console.log('PASS a row-filtered preflight returns an unknown count instead of zero');
  await expectBlockedRollback(/Reconcile application_approved/);
  await signIn(owner);
  assert.deepEqual(await rpc('detail', { id }), approvedDetail);
  console.log('PASS outstanding approvals block rollback without changing the decision, note or audit');
  await assert.rejects(rpc('decision', { ...approve, status: 'not_selected' }));
  const decline = { id, revision: approved.revision, status: 'not_selected' };
  const declined = await rpc('decision', decline);
  assert.equal(declined.status, 'not_selected');
  const detail = await rpc('detail', { id });
  assert.equal(detail.review_note, review.note);
  assert.equal(detail.revision, approved.revision + 1);
  assert.ok(detail.history.some(h => h.metadata.after === 'application_approved' && h.metadata.before === 'under_review'));
  assert.ok(detail.history.some(h => h.metadata.after === 'not_selected' && h.metadata.before === 'application_approved'));
  await signIn(outsider);
  assert.ok(!(await rpc('campaigns')).some(c => c.id === campaign.id));
  await assert.rejects(rpc('list'), { code: '42501' });
  await assert.rejects(rpc('detail', { id }), { code: '42501' });
  await assert.rejects(rpc('review', { ...review, revision: reviewed.revision }), { code: '42501' });
  await assert.rejects(rpc('decision', { ...approve, revision: declined.revision }), { code: '42501' });

  await db.exec('reset role');
  assert.equal((await db.query('select count(*)::int n from public.outreach_team_members')).rows[0].n, 0);
  const { rows: mail } = await db.query(`select m.state from private.outreach_volunteer_mail m
    join public.outreach_volunteer_applications a on a.id=m.application_id where a.campaign_id=$1`, [campaign.id]);
  assert.deepEqual(mail, []);
  const { rows: notices } = await db.query(`select m.id from private.outreach_volunteer_coordinator_outbox m
    join public.outreach_volunteer_applications a on a.id=m.application_id where a.campaign_id=$1`, [campaign.id]);
  assert.deepEqual(notices, []);
  assert.deepEqual(await definitions('RECONCILED'), installed);
  await db.exec(rollback);
  assert.deepEqual(await definitions('RESTORED'), original);
  await assert.rejects(db.query(`update public.outreach_volunteer_applications
    set status='application_approved' where id=$1`, [id]), { code: '23514' });
  await signIn(owner);
  assert.equal(Object.hasOwn(await rpc('list'), 'application_decisions'), false);
  await assert.rejects(rpc('decision', { ...approve, revision: declined.revision }), { code: '22023' });
  await assert.rejects(rpc('review', { ...approve, revision: declined.revision }), /Invalid or stale review/);
  assert.deepEqual(await rpc('detail', { id }), detail);
  const restored = await rpc('review', { ...review, revision: declined.revision });
  assert.equal(restored.status, 'under_review');
  assert.equal(restored.revision, declined.revision + 1);
  await signIn(outsider);
  await assert.rejects(rpc('list'), { code: '42501' });
  console.log('PASS rollback after reviewed decisions retains history and notes, removes approval and restores individual review');
  console.log('St Thomas volunteer applications passed backfill, new signup, campaign selection, review, access and no-mail checks.');
} finally {
  await db.close();
}
