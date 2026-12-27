// Run the real intake, migration, guest queues, task guards and delivery worker
// against disposable Postgres. All provider calls terminate in this test.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { localPostgres } from './local-postgres.mjs';
import { createGuestDeliveryHandler } from '../../supabase/functions/guest-flow-delivery/worker.mjs';

const db = process.env.TEST_NATIVE_PG === '1' ? await localPostgres() : new PGlite();
const root = new URL('../../', import.meta.url);
const read = file => readFileSync(new URL(file, root), 'utf8');
const rows = async (sql, args) => (await db.query(sql, args)).rows;
const value = async (sql, args) => (await rows(sql, args))[0]?.value;
const staff = randomUUID();
const admin = randomUUID();
const outsider = randomUUID();
const address = 'guest-team@example.test';
const inbox = [];
const rpc = (action, id, lease, data) => value(
  'select public.guest_flow_delivery($1,$2,$3,$4) as value', [action, id, lease, data]);
const invokeSecret = 'guest-contact-fixture-only-secret';
const handler = createGuestDeliveryHandler({
  enabled: true, supabaseUrl: 'https://db.example.test', serviceKey: 'fixture',
  invokeSecret, siteOrigin: 'https://site.example.test', resendKey: 'fixture', emailFrom: address,
  twilioAccount: 'AC' + 'a'.repeat(32), twilioToken: 'fixture', twilioMessagingService: 'MG' + 'b'.repeat(32)
}, {
  rpc,
  fetcher: async (url, { body }) => {
    if (url === 'https://api.resend.com/emails') {
      const { to, subject, text } = JSON.parse(body);
      if (to[0] === 'uncertain@example.test') throw new Error('Lost provider response');
      inbox.push({ to: to[0], subject, text });
      return Response.json({ id: randomUUID() });
    }
    assert.ok(url.startsWith('https://api.twilio.com/'));
    inbox.push({ to: body.get('To'), text: body.get('Body') });
    return Response.json({ sid: 'SM' + '1'.repeat(32), status: 'queued' });
  }
});
async function actor(id, role = 'postgres') {
  await db.exec('reset role');
  await rows("select set_config('request.jwt.claim.sub',$1,false)", [id ?? '']);
  if (role !== 'postgres') await db.exec('set role ' + role);
}
async function deliver() {
  await actor(null, 'service_role');
  const start = inbox.length;
  const response = await handler(new Request('https://worker.example.test', {
    method: 'POST', headers: { Authorization: 'Bearer ' + invokeSecret }
  }));
  assert.equal(response.status, 200);
  await actor(staff);
  return inbox.slice(start);
}

try {
  await db.exec(read('tools/backend-tests/fixtures/supabase-test-bootstrap.sql'));
  await db.exec(read('supabase/bootstrap/automatic-rls.sql'));
  const migration = '20261227000100_guest_contact_workflow.sql';
  for (const file of readdirSync(new URL('supabase/migrations/', root)).sort()) {
    if (file.endsWith('.sql') && file < migration) await db.exec(read('supabase/migrations/' + file));
  }
  const org = await value("select id as value from public.organizations where slug='champion-life'");
  const other = await value("select id as value from public.organizations where slug='sowgo'");
  await rows(`insert into auth.users(id,email,email_confirmed_at)
    values ($1,'admin@example.test',now()),($2,$3,now()),($4,'outsider@example.test',now())`, [admin, staff, address, outsider]);
  await rows(`insert into public.organization_staff_directory(organization_id,user_id,display_name)
    values ($1,$2,'Test admin'),($1,$3,'Ordinary staff')`, [org, admin, outsider]);
  await rows(`insert into public.organization_staff_permissions(organization_id,user_id,permission)
    select $1::uuid,$2::uuid,unnest(private.staff_permission_keys())
    union all select $1::uuid,$3::uuid,unnest(array['people.read','followup.read'])`, [org, admin, outsider]);
  await rows("select public.guest_staff_access('roddy-shaffer','champion-life',$1,$2,null,true)", [address, admin]);

  // Reproduce the existing, already-notified phone-only guest before upgrade.
  await actor(null, 'service_role');
  const guest = (await value('select public.record_guest_intake($1) as value', [{
    requestId: randomUUID(), visitNumber: 1, firstName: 'Test', lastName: 'Contact',
    phone: '850-555-0110', interests: [], wantsPrayer: false, newReturnTokenHash: 'a'.repeat(64)
  }])).personId;
  assert.deepEqual((await deliver()).map(m => m.subject), ['A first-time guest registered']);
  await db.exec(read('supabase/migrations/' + migration));
  assert.deepEqual(await deliver(), [], 'installing the migration must not trigger a mailing');

  const workflow = (person = guest) => value('select private.guest_contact_workflow($1,$2) as value', [org, person]);
  const action = (name, id = randomUUID(), person = guest, tenant = org) => rows(
    'select private.guest_contact_action($1,$2,$3,$4)', [tenant, person, name, id]);
  const update = async (person, email, phone) => {
    // Match the definer RPC's database role. Its authenticated actor still
    // passes the existing People trigger and supplies the audit identity.
    await actor(staff);
    assert.equal(await value(`update public.organization_people set email=$3,phone=$4
      where organization_id=$1 and id=$2 returning id as value`, [org, person, email, phone]), person);
  };
  const before = await workflow();
  assert.equal(before.can_email, false);
  assert.equal(before.can_text, false);
  assert.equal(before.task, null);
  assert.equal(before.history[0].state, 'accepted');
  assert.equal(before.history[0].accepted_at, null, 'no invented historical send time');
  await assert.rejects(() => action('resend'), { code: '22023' });
  await assert.rejects(() => action('restart', randomUUID(), guest, other), { code: '42501' });
  await actor(outsider);
  await assert.rejects(() => action('restart'), { code: '42501' });
  assert.equal(await workflow(), null);
  await actor(staff, 'authenticated');
  await assert.rejects(() => action('text'), { code: '42501' });

  await update(guest, 'initial@example.test', '850-555-0110');
  await update(guest, 'edited@example.test', '850-555-0110');
  const queued = await workflow();
  assert.equal(queued.can_email, true);
  assert.equal(queued.task.status, 'open');
  assert.equal(queued.task.assigned_user_id, staff);
  assert.equal(queued.history.filter(h => h.recipient === 'guest' && h.state === 'pending').length, 1);
  const sent = await deliver();
  assert.deepEqual(sent.map(m => m.to).sort(), ['edited@example.test', address]);
  assert.equal(sent.find(m => m.to === address).subject, 'A guest needs follow-up');
  assert.equal(sent.find(m => m.to !== address).subject, 'Thanks for visiting Champion Life');
  const after = await workflow();
  assert.ok(after.history.some(h => h.recipient === 'guest' && h.state === 'accepted' &&
    h.destination === 'edited@example.test' && Date.parse(h.accepted_at)));
  assert.ok(after.history.filter(h => h.recipient === 'staff').every(h => h.destination === null));
  await actor(outsider, 'authenticated');
  assert.deepEqual(await rows('select * from public.followup_tasks where id=$1', [queued.task.id]), []);
  assert.deepEqual(await rows('select * from public.followup_task_events where task_id=$1', [queued.task.id]), []);

  await update(guest, 'new@example.test', null);
  await update(guest, 'new@example.test', '850-555-0111');
  assert.deepEqual(await deliver(), [], 'accepted welcome is never repeated by edits');
  await assert.rejects(() => action('text'), { code: '22023' });
  const request = randomUUID();
  await action('resend', request);
  await action('resend');
  assert.deepEqual((await deliver()).map(m => m.to), ['new@example.test']);
  await action('resend', request);
  assert.deepEqual(await deliver(), [], 'a replay does not send again');
  await assert.rejects(() => action('restart', request), { code: '22023' });
  await actor(staff, 'authenticated');
  await rows("update public.followup_tasks set status='completed' where id=$1", [queued.task.id]);
  await actor(staff);
  await action('restart');
  assert.deepEqual((await deliver()).map(m => m.to), [address]);
  assert.notEqual((await workflow()).task.id, queued.task.id);
  assert.equal((await workflow()).task.status, 'open');

  const visit = randomUUID();
  const phoneGuest = { first_name: 'Test', last_name: 'Text', email: 'text@example.test',
    phone: '(850) 555-0112', communications_consent: true };
  await actor(null, 'service_role');
  await rows("select public.guest_flow_submit('visit',$1,$2,$3)", [visit, phoneGuest, 'b'.repeat(64)]);
  await deliver();
  const phonePerson = await value('select person_id as value from private.guest_flow_submissions where id=$1', [visit]);
  assert.equal((await workflow(phonePerson)).can_text, true);
  await action('text', randomUUID(), phonePerson);
  assert.deepEqual((await deliver()).map(m => m.to), ['+18505550112']);
  await action('text', randomUUID(), phonePerson);
  await update(phonePerson, phoneGuest.email, '850-555-0113');
  assert.equal((await workflow(phonePerson)).can_text, false);
  await assert.rejects(() => action('text', randomUUID(), phonePerson), { code: '22023' });
  assert.deepEqual(await deliver(), [], 'an old phone must not receive a queued text');
  // In-flight delivery and uncertain provider outcomes must not create two
  // messages even when contact edits race the scheduled worker.
  await action('resend');
  const claimed = await rpc('claim', null, null, { email: true });
  assert.equal(claimed.destination, 'new@example.test');
  await assert.rejects(() => update(guest, 'during-send@example.test', null), { code: '55P03' });
  assert.equal((await rpc('result', claimed.id, claimed.lease, { state: 'failed', code: 'rejected' })).state, 'failed');
  await actor(null, 'service_role');
  const uncertain = (await value('select public.record_guest_intake($1) as value', [{
    requestId: randomUUID(), visitNumber: 1, firstName: 'Test', lastName: 'Retry',
    email: 'uncertain@example.test', interests: [], wantsPrayer: false, newReturnTokenHash: 'c'.repeat(64)
  }])).personId;
  await deliver();
  await update(uncertain, 'fixed@example.test', null);
  assert.ok((await workflow(uncertain)).history.some(h => h.recipient === 'guest' && h.state === 'held'));
  assert.deepEqual(await deliver(), [], 'a lost provider response cannot authorize a second automated email');
  await action('resend', randomUUID(), uncertain);
  assert.deepEqual((await deliver()).map(m => m.to), ['fixed@example.test']);
  console.log('PASS isolated contact upgrade, queued retarget, task privacy, notice, welcome, resend, restart and SMS consent');
} finally {
  await db.close();
}
