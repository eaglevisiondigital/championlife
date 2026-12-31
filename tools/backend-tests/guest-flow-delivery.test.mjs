import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { localPostgres } from './local-postgres.mjs';
import { createGuestDeliveryHandler, guestDeliverySender } from '../../supabase/functions/guest-flow-delivery/worker.mjs';

const db = process.env.TEST_NATIVE_PG === '1' ? await localPostgres() : new PGlite();
const project = new URL('../../', import.meta.url);
const read = name => readFileSync(new URL(name, project), 'utf8');
const query = (sql, params) => db.query(sql, params);
const row = async (sql, params) => (await query(sql, params)).rows[0];
const value = async (sql, params) => (await row(sql, params)).value;
const config = {
  enabled: true,
  supabaseUrl: 'https://synthetic.supabase.co',
  serviceKey: 'synthetic-service-key',
  invokeSecret: 'synthetic-invocation-key-for-test-only',
  siteOrigin: 'https://champion-life.example.test',
  resendKey: 'synthetic-email-key',
  emailFrom: 'Connect Team <connect@championlifefwb.com>',
  twilioAccount: 'AC' + 'a'.repeat(32),
  twilioToken: 'synthetic-sms-credential',
  twilioMessagingService: 'MG' + 'b'.repeat(32)
};
const transport = [];
const fetcher = async (url, options) => {
  if (url instanceof URL && url.origin === config.supabaseUrl) {
    assert.equal(options.headers.Authorization, `Bearer ${config.serviceKey}`);
    const { p_action, p_id, p_lease, p_data } = JSON.parse(options.body);
    const current = await value('select public.guest_flow_delivery($1,$2,$3,$4) as value', [p_action, p_id, p_lease, p_data]);
    return Response.json(current);
  }
  if (url === 'https://api.resend.com/emails') {
    transport.push({ channel: 'email', ...JSON.parse(options.body), key: options.headers['Idempotency-Key'] });
    return Response.json({ id: randomUUID() });
  }
  assert.equal(url, `https://api.twilio.com/2010-04-01/Accounts/${config.twilioAccount}/Messages.json`);
  transport.push({ channel: 'sms', to: [options.body.get('To')], text: options.body.get('Body') });
  return Response.json({ sid: 'SM' + '1'.repeat(32), status: 'queued' }, { status: 201 });
};
const handler = createGuestDeliveryHandler(config, { fetcher });
const invoke = secret => handler(new Request('https://worker.example.test', {
  method: 'POST', headers: { Authorization: `Bearer ${secret}` }
}));

const submit = (kind, request, payload) => value('select public.guest_flow_submit($1,$2,$3,$4) as value',
  [kind, request, payload, 'a'.repeat(64)]);
const targets = id => query('select recipient_key,channel,state from private.guest_delivery_targets where event_id=$1 order by recipient_key,channel', [id]).then(result => result.rows);
const setActor = async (id, role = 'authenticated') => {
  await db.exec('reset role');
  await query("select set_config('request.jwt.claim.sub',$1,false)", [id ?? '']);
  if (role !== 'postgres') await db.exec(`set role ${role}`);
};

try {
  await db.exec(read('tools/backend-tests/fixtures/supabase-test-bootstrap.sql'));
  await db.exec(read('supabase/bootstrap/automatic-rls.sql'));
  for (const file of readdirSync(new URL('supabase/migrations/', project)).filter(name => name.endsWith('.sql')).sort()) {
    await db.exec(read('supabase/migrations/' + file));
  }
  await db.exec(read('supabase/release/guest-card-welcome-forward-candidate.sql'));
  const org = await value("select id as value from public.organizations where slug='champion-life'");
  const otherOrg = await value("select id as value from public.organizations where slug='sowgo'");
  const admin = randomUUID();
  const outsider = randomUUID();
  const roster = new Map();
  const rosterKey = ['david-fowler', 'danielle-shaffer', 'roddy-shaffer', 'lynn-breyfogle', 'lauren-mulgrew', 'tania-deer', 'katie-fowler', 'rhonda-dees'];
  for (const key of rosterKey) roster.set(key, randomUUID());
  for (const [key, id] of [...roster, ['admin', admin], ['outsider', outsider]]) {
    if (key !== 'lauren-mulgrew') {
      await query('insert into auth.users(id,email,email_confirmed_at) values($1,$2,now())', [id, `${key}@example.test`]);
    }
  }
  await query("insert into public.organization_staff_directory(organization_id,user_id,display_name) values($1,$2,'Synthetic admin'),($1,$3,'Synthetic general follow-up staff')", [org, admin, outsider]);
  await query('insert into public.organization_staff_permissions(organization_id,user_id,permission) select $1,$2,unnest(private.staff_permission_keys())', [org, admin]);
  await query("insert into public.organization_staff_permissions(organization_id,user_id,permission) select $1,$2,unnest(array['people.read','followup.read','followup.manage'])", [org, outsider]);
  const applyRoster = key => value("select public.guest_staff_access($1,'champion-life',$2,$3,null,true) as value", [key, `${key}@example.test`, admin]);
  for (const key of rosterKey.filter(key => key !== 'lauren-mulgrew')) {
    assert.equal((await applyRoster(key)).guest_team_access, true, key);
  }

  await setActor(null, 'anon');
  await assert.rejects(() => query("select public.guest_flow_delivery('claim')"), { code: '42501' });
  await setActor(null, 'service_role');
  const guest = { first_name: 'Synthetic', last_name: 'Guest', email: 'guest@example.test', phone: '(850) 555-0198', communications_consent: true };
  const visit = randomUUID();
  assert.equal((await submit('visit', visit, guest)).accepted, true);
  assert.equal((await submit('visit', visit, guest)).accepted, true);
  const decision = randomUUID();
  assert.equal((await submit('decision', decision, { ...guest, decision: 'Salvation', water_baptism_interest: 'yes' })).accepted, true);
  assert.equal((await submit('decision', decision, { ...guest, decision: 'Salvation', water_baptism_interest: 'yes' })).accepted, true);
  const prayer = randomUUID();
  const prayerTwo = randomUUID();
  for (const id of [prayer, prayer, prayerTwo]) {
    assert.equal((await submit('prayer', id, { name: 'Synthetic care requester', message: 'Private synthetic prayer details' })).accepted, true);
  }
  await setActor(null, 'postgres');
  const firstVisit = await value("select id as value from private.guest_delivery_events where kind='first-visit'");
  const person = await value('select person_id as value from private.guest_flow_submissions where id=$1', [visit]);
  assert.deepEqual((await targets(firstVisit)).map(item => item.recipient_key), rosterKey.slice(0, 6).sort());
  assert.deepEqual((await targets(prayer)).map(item => item.recipient_key), ['danielle-shaffer', 'roddy-shaffer', 'tania-deer']);
  assert.deepEqual((await targets(prayerTwo)).map(item => item.recipient_key), ['danielle-shaffer', 'roddy-shaffer', 'tania-deer']);
  const task = await row('select id, person_id, assigned_user_id, created_by, status from public.followup_tasks where guest_decision_event_id=$1', [decision]);
  assert.equal(task.person_id, person);
  assert.equal(task.assigned_user_id, roster.get('lynn-breyfogle'));
  assert.equal(task.created_by, null);
  assert.equal(task.status, 'open');
  assert.equal(await value('select count(*)::int as value from public.followup_task_events where guest_decision_event_id=$1 and actor_user_id is null', [decision]), 1);

  await setActor(outsider);
  assert.equal(await value('select count(*)::int as value from public.followup_tasks where person_id=$1', [person]), 0);
  assert.equal(await value('select count(*)::int as value from public.followup_task_events where task_id=$1', [task.id]), 0);
  await assert.rejects(() => query('select public.guest_flow_dashboard($1)', [org]), { code: '42501' });
  await setActor(roster.get('lynn-breyfogle'));
  const notices = (await value('select public.guest_flow_dashboard($1) as value', [org])).notifications;
  assert.deepEqual(notices.map(item => item.kind).sort(), ['decision-card', 'first-visit']);
  await assert.rejects(() => query('select public.guest_flow_dashboard($1)', [otherOrg]), { code: '42501' });
  assert.equal(await value('select count(*)::int as value from public.followup_tasks where id=$1', [task.id]), 1);
  await query("update public.followup_tasks set status='completed' where id=$1", [task.id]);
  const sixDaysAgo = (await row("select (now() at time zone 'America/Chicago')::date - 6 as date")).date.toISOString().slice(0, 10);
  const threeDaysAgo = (await row("select (now() at time zone 'America/Chicago')::date - 3 as date")).date.toISOString().slice(0, 10);
  const staffAction = (action, payload) => value('select public.guest_flow_action($1,$2,$3,$4) as value', [org, person, action, payload]);
  assert.equal((await staffAction('visit', { service_date: sixDaysAgo })).visit_classification, 'second');
  assert.equal((await staffAction('visit', { service_date: threeDaysAgo })).visit_classification, 'third');
  const manual = randomUUID();
  assert.equal((await staffAction('followup', { request_id: manual })).saved, true);
  assert.equal((await staffAction('followup', { request_id: manual })).saved, true);
  await setActor(roster.get('tania-deer'));
  const tania = (await value('select public.guest_flow_dashboard($1) as value', [org])).notifications;
  assert.equal(tania.filter(item => item.kind === 'prayer-request').length, 2);
  await setActor(roster.get('rhonda-dees'));
  assert.deepEqual((await value('select public.guest_flow_dashboard($1) as value', [org])).notifications, []);
  await setActor(null, 'postgres');
  assert.equal(await value('select count(*)::int as value from public.followup_task_events where guest_decision_event_id=$1', [decision]), 2);
  assert.equal((await invoke('incorrect')).status, 403);
  await setActor(null, 'service_role');
  for (let batch = 0; batch < 4; batch++) {
    const response = await invoke(config.invokeSecret);
    assert.equal(response.status, 200, JSON.stringify(await response.json()));
  }
  await setActor(null, 'postgres');
  assert.equal(transport.filter(item => item.text.includes('Connect Table')).length, 2);
  const guestMessages = transport.filter(item => item.to.some(to => ['guest@example.test', '+18505550198'].includes(to)));
  assert.equal(guestMessages.length, 6);
  assert.equal(guestMessages.filter(item => item.channel === 'sms').length, 3);
  assert.ok(guestMessages.every(item => item.text.includes('https://champion-life.example.test/guest-dream-track.html')));
  assert.equal(await value('select count(*)::int as value from private.guest_dream_track_invites where person_id=$1', [person]), 3);
  const prayerMessages = transport.filter(item => item.text.includes('#prayer-requests'));
  assert.deepEqual(prayerMessages.map(item => item.to[0]).sort(), Array.from({ length: 2 }, () =>
    ['danielle-shaffer@example.test', 'roddy-shaffer@example.test', 'tania-deer@example.test']).flat().sort());
  assert.ok(prayerMessages.every(item => !item.text.includes('Private synthetic prayer details')));
  assert.equal(transport.filter(item => item.text.includes('#decision-cards'))[0].to[0], 'lynn-breyfogle@example.test');
  assert.equal(transport.filter(item => item.text.includes('#first-time')).length, 5);
  assert.equal((await targets(firstVisit)).find(item => item.recipient_key === 'lauren-mulgrew').state, 'pending');
  await query('insert into auth.users(id,email,email_confirmed_at) values($1,$2,now())', [roster.get('lauren-mulgrew'), 'lauren-mulgrew@example.test']);
  assert.equal((await applyRoster('lauren-mulgrew')).guest_team_access, true);
  await setActor(null, 'service_role');
  assert.equal((await invoke(config.invokeSecret)).status, 200);
  await setActor(null, 'postgres');
  assert.equal(transport.filter(item => item.text.includes('#first-time')).length, 6);
  assert.equal((await targets(firstVisit)).find(item => item.recipient_key === 'lauren-mulgrew').state, 'accepted');
  assert.equal(new Set(transport.filter(item => item.channel === 'email').map(item => item.key)).size,
    transport.filter(item => item.channel === 'email').length);

  const giftGuest = { ...guest, email: 'service-gift@example.test', phone: '850-555-0197', communications_consent: false };
  const giftVisit = randomUUID();
  await setActor(null, 'service_role');
  assert.equal((await submit('visit', giftVisit, giftGuest)).accepted, true);
  await setActor(null, 'postgres');
  const giftPerson = await value('select person_id as value from private.guest_flow_submissions where id=$1', [giftVisit]);
  const previousSunday = (await row("select (date_trunc('week', now() at time zone 'America/Chicago')::date - 1) as date")).date.toISOString().slice(0, 10);
  await setActor(roster.get('lynn-breyfogle'));
  const gift = await value('select public.guest_flow_action($1,$2,$3,$4) as value', [org, giftPerson, 'gift', {
    received: true, service_date: previousSunday
  }]);
  assert.equal(gift.visit_classification, 'second');
  await setActor(null, 'service_role');
  for (let batch = 0; batch < 2; batch++) assert.equal((await invoke(config.invokeSecret)).status, 200);
  const giftMessages = transport.filter(item => item.to.some(to => ['service-gift@example.test', '+18505550197'].includes(to)));
  assert.equal(giftMessages.length, 1);
  assert.equal(giftMessages[0].channel, 'email');
  assert.doesNotMatch(giftMessages[0].text, /Connect Table/);

  const sendFailure = guestDeliverySender(config, async () => { throw new Error('Synthetic network loss'); });
  assert.equal((await sendFailure({ channel: 'sms', destination: '+18505550198' }, { text: 'Test' })).state, 'held');
  assert.equal((await sendFailure({ channel: 'email', destination: 'guest@example.test' }, { text: 'Test' })).state, 'retry');

  // /connection-card uses record_guest_intake, unlike the standalone prayer page.
  const accessRoster = async () => (await query('select * from public.guest_team_access_roster()')).rows;
  await setActor(outsider);
  assert.deepEqual(await accessRoster(), []);
  await setActor(admin);
  const access = await accessRoster();
  assert.deepEqual(access.map(entry => entry.display_name).sort(), ['Danielle Shaffer', 'Roddy Shaffer', 'Tania Deer']);
  assert.ok(access.every(entry => entry.organization_id === org && entry.active && entry.assignment_id));
  const guestTag = await row(`select t.id, t.name, d.name as department
    from public.organization_tags t join public.organization_departments d
      on (d.organization_id, d.id) = (t.organization_id, t.department_id)
    where t.organization_id = $1 and t.id = $2`, [org, access[0].tag_id]);
  assert.deepEqual(guestTag, { id: access[0].tag_id, name: 'Guest Team Access', department: 'Connect' });
  assert.ok(access.every(entry => entry.tag_id === guestTag.id));
  const setAccess = async active => {
    for (const entry of access) {
      const changed = await query(`update public.organization_person_tags set active=$1
        where organization_id=$2 and person_id=$3 and tag_id=$4 and id=$5 returning active`,
        [active, org, entry.person_id, entry.tag_id, entry.assignment_id]);
      assert.deepEqual(changed.rows, [{ active }]);
    }
    assert.deepEqual((await accessRoster()).map(entry => entry.active), [active, active, active]);
  };
  await setAccess(false);
  const intake = payload => value('select public.record_guest_intake($1) as value', [payload]);
  const card = {
    requestId: randomUUID(), visitNumber: 1, firstName: 'Synthetic', lastName: 'Card',
    email: 'card@example.test', phone: '850-555-0196', newReturnTokenHash: 'd'.repeat(64),
    interests: ["I'm New", 'Prayer Request'], wantsPrayer: true, notes: 'Confidential card prayer'
  };
  const teamKeys = rosterKey.slice(0, 6).sort();
  const prayerKeys = ['danielle-shaffer', 'roddy-shaffer', 'tania-deer'];
  const start = transport.length;
  await setActor(null, 'service_role');
  const firstCard = await intake(card);
  assert.equal(firstCard.issueReturnToken, true);
  assert.deepEqual(await intake(card), { ...firstCard, replayed: true });
  assert.equal((await invoke(config.invokeSecret)).status, 200);
  await setActor(null, 'postgres');
  assert.equal(await value('select count(*)::int as value from private.guest_registrations where person_id=$1',
    [firstCard.personId]), 1);
  assert.deepEqual((await targets(firstCard.registrationId)).map(item => item.recipient_key), [...teamKeys, 'guest'].sort());
  assert.equal(await value(`select count(*)::int as value from public.followup_tasks t
    join public.followup_task_events e on e.task_id=t.id and e.action='created'
    where t.guest_decision_event_id=$1 and t.person_id=$2 and t.title='Follow up on a Connection Card'`,
    [firstCard.registrationId, firstCard.personId]), 1);
  const welcome = transport.slice(start).filter(item => item.to.includes(card.email));
  assert.equal(welcome.length, 1);
  assert.equal(welcome[0].subject, 'Welcome to Champion Life');
  assert.equal(welcome[0].from, 'Champion Life <connect@championlifefwb.com>');
  assert.ok(welcome[0].html.includes('Sunday at 10:30 AM'));
  assert.ok(welcome[0].html.includes('https://maps.google.com/?q=650+Denton'));
  assert.ok(welcome[0].html.includes('Get Directions'));
  assert.ok(!welcome[0].html.includes(card.notes));
  const invalidSender = guestDeliverySender({ ...config, emailFrom: 'someone@gmail.com' }, fetcher);
  assert.deepEqual(await invalidSender({ channel: 'email', destination: card.email }, welcome[0]),
    { state: 'held', code: 'sender_invalid' });
  assert.deepEqual(await targets(firstCard.prayerRequestId),
    prayerKeys.map(recipient_key => ({ recipient_key, channel: 'email', state: 'pending' })));
  assert.deepEqual(transport.slice(start).map(item => item.to[0]).sort(),
    [card.email, ...teamKeys.filter(key => !prayerKeys.includes(key)).map(key => key + '@example.test')].sort());

  // Exercise the same three synthetic identities on both sides of the single tag change.
  const cardDashboard = () => value('select public.guest_flow_dashboard($1) as value', [org]);
  const context = () => value('select public.guest_team_context() as value');
  for (const key of prayerKeys) {
    await setActor(roster.get(key));
    assert.deepEqual(await context(), [], key);
    await assert.rejects(cardDashboard, { code: '42501' }, key);
  }

  // Re-enable through the same guarded update as staff. Pending work must become claimable.
  await setActor(admin);
  await setAccess(true);
  await setActor(null, 'service_role');
  assert.equal((await invoke(config.invokeSecret)).status, 200);
  await setActor(null, 'postgres');
  assert.deepEqual(await targets(firstCard.prayerRequestId),
    prayerKeys.map(recipient_key => ({ recipient_key, channel: 'email', state: 'accepted' })));
  for (const key of prayerKeys) {
    await setActor(roster.get(key));
    assert.deepEqual((await context()).map(item => item.id), [org], key);
    const board = await cardDashboard();
    assert.deepEqual(board.guests.filter(item => item.person_id === firstCard.personId).map(item => item.visit_classification), ['first'], key);
    assert.ok(board.prayers.some(item => item.id === firstCard.prayerRequestId && item.message === card.notes), key);
    assert.ok(board.notifications.some(item => item.id === firstCard.prayerRequestId && item.kind === 'prayer-request'), key);
  }
  console.log('PASS Connect / Guest Team Access gates all three synthetic prayer staff dashboards and mock deliveries');

  // A returning browser omits the unchanged prefilled fields, including the email.
  const returning = {
    requestId: randomUUID(), visitNumber: 2, returnTokenHash: card.newReturnTokenHash,
    interests: [], wantsPrayer: false
  };
  await setActor(null, 'service_role');
  const secondCard = await intake(returning);
  assert.equal(secondCard.personId, firstCard.personId);
  assert.deepEqual(await intake(returning), { ...secondCard, replayed: true });
  const repeated = await intake({ ...returning, requestId: randomUUID() });
  assert.equal(repeated.personId, firstCard.personId);
  for (let batch = 0; batch < 2; batch++) assert.equal((await invoke(config.invokeSecret)).status, 200);
  await setActor(roster.get('tania-deer'));
  const guests = (await cardDashboard()).guests.filter(item => item.email === card.email);
  assert.deepEqual(guests.map(item => [item.person_id, item.visit_classification]), [[firstCard.personId, 'second']]);
  await setActor(null, 'postgres');
  assert.equal(await value('select count(*)::int as value from public.organization_people where organization_id=$1 and email=$2',
    [org, card.email]), 1);
  assert.deepEqual(await targets(repeated.registrationId), []);
  assert.deepEqual(await targets(secondCard.registrationId), [...teamKeys, 'guest'].sort()
    .map(recipient_key => ({ recipient_key, channel: 'email', state: 'accepted' })));
  assert.equal(await value('select count(*)::int as value from private.guest_dream_track_invites where person_id=$1',
    [firstCard.personId]), 1);
  const cardMail = transport.slice(start);
  const recipients = subject => cardMail.filter(item => item.subject === subject).flatMap(item => item.to).sort();
  assert.equal(cardMail.length, teamKeys.length * 2 + prayerKeys.length + 2);
  assert.ok(cardMail.every(item => item.channel === 'email' && !item.text.includes(card.notes)));
  assert.deepEqual(recipients('A prayer request was submitted'), prayerKeys.map(key => key + '@example.test'));
  assert.deepEqual(recipients('A first-time guest registered'), teamKeys.map(key => key + '@example.test'));
  assert.deepEqual(recipients('A second-time guest checked in'), teamKeys.map(key => key + '@example.test'));
  assert.deepEqual(recipients('Your second-visit gift and Dream Track'), [card.email]);
  const actor = roster.get('tania-deer');
  const edit = { previous: card.email, email: 'corrected@example.test' };
  const cardAction = (kind, payload) => value('select public.guest_flow_action($1,$2,$3,$4) as value',
    [org, firstCard.personId, kind, payload]);
  await setActor(actor);
  await assert.rejects(cardAction('email', edit), { code: '42501' });
  await setActor(null, 'postgres');
  await query("insert into public.organization_staff_permissions(organization_id,user_id,permission) values ($1,$2,'people.read'),($1,$2,'people.update')", [org, actor]);
  await setActor(actor);
  const contact = async () => (await cardDashboard()).guests.find(item => item.person_id === firstCard.personId);
  assert.equal((await contact()).can_edit_email, true);
  assert.equal((await contact()).has_card, true);
  assert.equal((await contact()).can_resend, true);
  assert.equal((await cardAction('email', edit)).saved, true);
  assert.equal((await contact()).email, edit.email);
  await assert.rejects(cardAction('email', edit), { code: '22023' });
  const resend = { request_id: randomUUID(), email: edit.email };
  await assert.rejects(cardAction('resend', { ...resend, email: card.email }), { code: '22023' });
  for (let i = 0; i < 2; i++) assert.equal((await cardAction('resend', resend)).saved, true);
  assert.equal((await cardAction('followup', { request_id: randomUUID() })).saved, true);
  const before = transport.length;
  await setActor(null, 'service_role');
  assert.equal((await invoke(config.invokeSecret)).status, 200);
  assert.deepEqual(transport.slice(before).map(m => m.subject).sort(),
    ['Welcome to Champion Life', 'Your invitation to Dream Track']);
  assert.ok(transport.slice(before).every(m => m.to[0] === edit.email && m.html.includes('Champion Life')));
  const emails = transport.filter(item => item.channel === 'email');
  assert.ok(emails.some(item => item.subject === 'A first-time guest registered' &&
    item.html.includes(config.siteOrigin + '/staff-guests.html#first-time')));
  for (const email of emails) {
    assert.equal(email.attachments.length, 2);
    for (const {content_id, content, content_type} of email.attachments) {
      assert.ok(email.html.includes('src="cid:' + content_id + '"'));
      const bytes = Buffer.from(content, 'base64');
      assert.ok(bytes.length > 1000);
      assert.equal(bytes.readUInt16BE(), content_type === 'image/png' ? 0x8950 : 0xffd8);
    }
    assert.ok(email.html.includes('font-family:Inter,ui-sans-serif,system-ui'));
    assert.ok(email.html.includes('background:#c8a54b;color:#111'));
    assert.ok(email.html.includes('border-radius:999px'));
    assert.ok(email.html.includes('650 Denton Blvd NW<br>Fort Walton Beach, FL 32547'));
    assert.ok(!email.html.includes(card.notes));
    assert.ok(!email.html.includes('Private synthetic prayer details'));
    assert.ok(email.text.includes('Champion Life Church'));
  }
  console.log('PASS embedded logo and photo, site palette, typography, footer and private staff links');
  console.log('PASS guest workflow transactional notices, exact routing, mock email/SMS and Dream Track invitation delivery');
} finally {
  await db.close();
}
