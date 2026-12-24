import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {PGlite} from '@electric-sql/pglite';
import {createGuestFlowHandler} from '../../supabase/functions/guest-flow-submit/gateway.mjs';
import {localPostgres} from './local-postgres.mjs';
import {nmiMigrationOrder} from './migration-order.mjs';

const db = process.env.TEST_NATIVE_PG === '1' ? await localPostgres() : new PGlite();
const file = path => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8');
const query = (sql, parameters = []) => db.query(sql, parameters);
const value = async (sql, parameters) => (await query(sql, parameters)).rows[0]?.value;
const network = 'a'.repeat(64);
const sample = (first_name, number, consent = true) => ({
  first_name, last_name: 'Fixture', email: `guest-${number}@example.test`,
  phone: `205555${number}`, communications_consent: consent
});

async function as(role, actor = '') {
  await db.exec('reset role');
  await query("select set_config('request.jwt.claim.sub', $1, false)", [actor]);
  if (role !== 'postgres') await db.exec(`set role ${role}`);
}

async function account(email) {
  return value('insert into auth.users(id, email, email_confirmed_at) values(gen_random_uuid(), $1, now()) returning id as value', [email]);
}

try {
  await db.exec(file('tools/backend-tests/fixtures/supabase-test-bootstrap.sql'));
  await db.exec(file('supabase/bootstrap/automatic-rls.sql'));
  for (const migration of nmiMigrationOrder) await db.exec(file(`supabase/migrations/${migration}`));

  const org = await value("select id as value from public.organizations where slug = 'champion-life'");
  const other = await value("select id as value from public.organizations where slug = 'sowgo'");
  const operator = await account('guest-operator@example.test');
  await query(`insert into public.organization_staff_directory(organization_id,user_id,display_name)
    values($1,$2,'Guest access operator fixture')`, [org, operator]);
  await query(`insert into public.organization_staff_permissions(organization_id,user_id,permission)
    select $1,$2,unnest(private.staff_permission_keys())`, [org, operator]);
  const team = new Map();
  const keys = ['david-fowler', 'danielle-shaffer', 'roddy-shaffer', 'lynn-breyfogle', 'lauren-mulgrew', 'tania-deer'];
  for (const key of keys) {
    const email = `${key}@example.test`;
    team.set(key, await account(email));
    const result = await value("select public.guest_staff_access($1,'champion-life',$2,$3,null,true) as value", [key, email, operator]);
    assert.equal(result.guest_team_access, true, `${key} is tagged on the matching CRM person, portal link and staff directory`);
  }
  const member = await account('plain-member@example.test');
  const guestStaff = team.get('lynn-breyfogle');
  const prayerStaff = team.get('tania-deer');
  const submit = (kind, payload, requestId = randomUUID()) => value('select public.guest_flow_submit($1,$2,$3,$4) as value',
    [kind, requestId, JSON.stringify(payload), network]);
  const dashboard = (organization = org) => value('select public.guest_flow_dashboard($1) as value', [organization]);
  const action = (person, kind, payload, organization = org) => value('select public.guest_flow_action($1,$2,$3,$4) as value',
    [organization, person, kind, JSON.stringify(payload)]);
  const first = sample('First', '0131');
  const handoff = sample('Handoff', '0132', false);
  const decisionOnly = sample('Decision only', '0133');
  const firstRequest = randomUUID();
  const decisionRequest = randomUUID();
  const decisionOnlyRequest = randomUUID();
  const prayerRequest = randomUUID();
  const date = (offset, weekday) => value(`select max(day)::date::text as value from generate_series(
    (now() at time zone 'America/Chicago')::date - ($1::int + 6),
    (now() at time zone 'America/Chicago')::date - $1::int, interval '1 day') day
    where extract(isodow from day) = $2`, [offset, weekday]);
  const sunday = await date(1, 7);
  const wednesday = await date(1, 3);
  const monday = await date(1, 1);

  await as('anon');
  await assert.rejects(() => submit('visit', first), {code: '42501'});
  await assert.rejects(() => dashboard(), {code: '42501'});
  await as('authenticated', member);
  await assert.rejects(() => dashboard(), {code: '42501'});
  await assert.rejects(() => action(randomUUID(), 'gift', {received: true}), {code: '42501'});
  await assert.rejects(() => query('select * from private.guest_flow_people'), {code: '42501'});
  await as('service_role');
  assert.deepEqual(await submit('visit', first, firstRequest), {accepted: true});
  assert.deepEqual(await submit('visit', first, firstRequest), {accepted: true});
  assert.deepEqual(await submit('visit', {...first, first_name: 'Retry Changed'}, firstRequest), {accepted: false, reason: 'conflict'});
  assert.deepEqual(await submit('visit', {...first, email: first.email.toUpperCase(), phone: '(205) 555-0131'}), {accepted: true});
  assert.deepEqual(await submit('visit', {...first, phone: '2055550150'}), {accepted: false});
  assert.deepEqual(await submit('visit', handoff), {accepted: true});
  assert.deepEqual(await submit('decision', {...first, decision: 'Salvation, Rededication',
    water_baptism_interest: 'Not sure', message: 'Please follow up.'}, decisionRequest), {accepted: true});
  assert.deepEqual(await submit('decision', {...decisionOnly, decision: 'Rededication'}, decisionOnlyRequest), {accepted: true});
  assert.deepEqual(await submit('prayer', {name: 'Prayer Fixture', message: 'A confidential request.'}, prayerRequest), {accepted: true});
  assert.deepEqual(await submit('prayer', {name: 'Prayer Fixture', message: 'A different prayer.'}), {accepted: true});
  assert.deepEqual(await submit('prayer', {message: 'No stored identity.'}), {accepted: true});
  assert.deepEqual(await submit('prayer', {message: 'Contact malformed', phone: 'unavailable'}), {accepted: false});
  await assert.rejects(() => dashboard(), {code: '42501'});

  await as('postgres');
  const firstPerson = await value('select id as value from public.organization_people where organization_id = $1 and email = $2', [org, first.email]);
  const handoffPerson = await value('select id as value from public.organization_people where organization_id = $1 and email = $2', [org, handoff.email]);
  const decisionOnlyPerson = await value('select id as value from public.organization_people where organization_id = $1 and email = $2',
    [org, decisionOnly.email]);
  assert.ok(firstPerson && handoffPerson);
  assert.equal(await value(`select count(*)::int as value from public.organization_person_tags assignment
    join public.organization_tags tag on (tag.organization_id,tag.id) = (assignment.organization_id,assignment.tag_id)
    where assignment.organization_id = $1 and assignment.person_id = $2 and assignment.active and tag.name = 'First-Time Guest'`,
  [org, firstPerson]), 1);
  assert.equal(await value("select count(*)::int as value from private.guest_delivery_events where kind = 'first-visit'"), 2);
  const targets = async (event) => (await query(`select recipient_key from private.guest_delivery_targets
    where event_id = $1 order by recipient_key`, [event])).rows.map(row => row.recipient_key);
  const firstEvent = await value(`select event.id as value from private.guest_delivery_events event
    join private.guest_flow_visits visit on visit.id = event.id where event.kind = 'first-visit' and visit.person_id = $1`, [firstPerson]);
  assert.deepEqual(await targets(firstEvent), [...keys].sort());
  assert.deepEqual(await targets(prayerRequest), ['danielle-shaffer', 'roddy-shaffer', 'tania-deer']);
  assert.deepEqual(await targets(decisionRequest), ['assigned-staff']);
  console.log('PASS native intake deduplicates visits, identifies CRM people, and queues each named recipient');

  await as('authenticated', operator);
  assert.equal(await value('select count(*)::int as value from public.followup_tasks where guest_decision_event_id = $1', [decisionRequest]), 0);
  await as('authenticated', guestStaff);
  let board = await dashboard();
  assert.deepEqual(board.guests.map(guest => guest.visit_classification), ['first', 'first']);
  const firstDecision = board.decisions.find(row => row.id === decisionRequest);
  assert.equal(firstDecision.person_id, firstPerson);
  assert.equal(firstDecision.water_baptism_interest, 'not sure');
  assert.equal(firstDecision.task_status, 'open');
  assert.equal(firstDecision.assigned_to, 'Lynn Breyfogle');
  assert.equal(await value(`update public.followup_tasks set status = 'completed'
    where organization_id = $1 and person_id = $2 and id = $3 and revision = 1 returning id as value`,
  [org, firstPerson, firstDecision.task_id]), firstDecision.task_id);
  assert.equal(board.prayers.length, 3);
  assert.ok(board.notifications.some(event => event.id === decisionRequest));
  assert.equal(board.notifications.filter(event => event.kind === 'prayer-request').length, 0);
  await assert.rejects(() => dashboard(other), {code: '42501'});
  await assert.rejects(() => action(firstPerson, 'gift', {received: true}, other), {code: '42501'});
  await assert.rejects(() => action(firstPerson, 'gift', {received: true, service_date: monday}), {code: '22023'});
  assert.equal((await action(firstPerson, 'gift', {received: true})).gift_received, true);
  assert.equal((await action(firstPerson, 'gift', {received: false})).gift_received, false);
  assert.equal((await action(firstPerson, 'visit', {service_date: sunday})).visit_classification, 'second');
  assert.equal((await action(firstPerson, 'visit', {service_date: sunday})).visit_classification, 'second');
  assert.equal((await action(handoffPerson, 'gift', {received: true, service_date: sunday})).visit_classification, 'second');
  assert.equal((await action(firstPerson, 'visit', {service_date: wednesday})).visit_classification, 'third');
  const manualId = randomUUID();
  assert.equal((await action(firstPerson, 'followup', {request_id: manualId})).saved, true);
  assert.equal((await action(firstPerson, 'followup', {request_id: manualId})).saved, true);
  await assert.rejects(() => action(handoffPerson, 'followup', {request_id: manualId}), {code: '22023'});
  const decisionInviteId = randomUUID();
  assert.equal((await action(decisionOnlyPerson, 'followup', {request_id: decisionInviteId})).saved, true);
  board = await dashboard();
  assert.equal(board.decisions.find(row => row.id === decisionRequest).task_status, 'completed');
  assert.ok(!board.guests.some(guest => guest.person_id === decisionOnlyPerson));
  assert.equal(board.guests.find(guest => guest.person_id === firstPerson).visit_classification, 'third');
  assert.equal(board.guests.find(guest => guest.person_id === handoffPerson).gift_received, true);
  console.log('PASS guest-team dashboard, independent manual invite, gift toggle and Sunday/Wed return visits');

  await as('authenticated', prayerStaff);
  board = await dashboard();
  assert.equal(board.notifications.filter(event => event.kind === 'prayer-request').length, 3);
  await as('postgres');
  const events = (await query(`select event.id, event.kind, event.gift_reminder, event.guest_person_id
    from private.guest_delivery_events event where event.kind in ('second-visit','third-visit','manual-follow-up')`)).rows;
  assert.equal(events.length, 5);
  const second = events.find(event => event.kind === 'second-visit' && event.guest_person_id === firstPerson);
  assert.equal(second.gift_reminder, true);
  assert.equal(events.find(event => event.kind === 'second-visit' && event.guest_person_id === handoffPerson).gift_reminder, false);
  for (const event of [second, events.find(row => row.id === manualId), events.find(row => row.id === decisionInviteId),
    events.find(row => row.kind === 'third-visit')]) {
    const channels = await value(`select array_agg(channel order by channel) as value
      from private.guest_delivery_targets where event_id = $1 and recipient_key = 'guest'`, [event.id]);
    assert.deepEqual(channels, ['email', 'sms']);
  }
  assert.deepEqual(await value(`select array_agg(target.channel order by target.channel) as value
    from private.guest_delivery_targets target join private.guest_delivery_events event on event.id = target.event_id
    where event.guest_person_id = $1 and target.recipient_key = 'guest'`, [handoffPerson]), ['email']);
  assert.equal(await value(`select count(*)::int as value from public.followup_tasks where guest_decision_event_id = $1`, [decisionRequest]), 1);
  console.log('PASS second-only gift reminders and consent-aware email/SMS delivery intents');

  await as('service_role');
  const guest = {firstName: 'Rowan', lastName: 'TEST', email: 'guest-preview+class@example.invalid',
    interests: [], wantsPrayer: false};
  const checked = await value('select public.record_guest_card_family($1::jsonb) as value',
    [{...guest, requestId: randomUUID(), visitNumber: 1, attendedClassToday: true}]);
  const unchecked = await value('select public.record_guest_intake($1::jsonb) as value',
    [{...guest, requestId: randomUUID(), visitNumber: 2}]);
  assert.equal(checked.personId, unchecked.personId);
  // After UTC midnight, but still December 18 in Fort Walton Beach. A later
  // unchecked card must not erase the checked date or move it to the new visit.
  await as('postgres');
  await query("update private.guest_registrations set submitted_at = '2026-12-19 03:00:00+00' where id = $1", [checked.registrationId]);
  await query("update private.guest_registrations set submitted_at = '2026-12-20 17:00:00+00' where id = $1", [unchecked.registrationId]);
  await as('authenticated', member);
  await assert.rejects(() => dashboard(), {code: '42501'});
  await as('authenticated', guestStaff);
  board = await dashboard();
  assert.equal(board.guests.find(row => row.person_id === checked.personId).last_class_on, '2026-12-18');
  assert.equal(board.guests.find(row => row.person_id === handoffPerson).last_class_on, null);
  await assert.rejects(() => dashboard(other), {code: '42501'});
  console.log('PASS guest-team dashboard shows the last checked class date in Central Time');

  const origin = 'https://champion-life.example.test';
  const url = 'https://exampleprojectrefabc.supabase.co';
  let calls = [];
  let challengeAction = 'guest_flow_submit';
  let receipt = {accepted: true};
  const settings = {url, origins: [origin], hostnames: ['champion-life.example.test'],
    pepper: 'synthetic-local-network-pepper-value', turnstileSecret: 'synthetic-turnstile-secret', serviceKey: 'synthetic-service-role'};
  const fetchFixture = async (endpoint, request) => {
    calls.push({endpoint, options: request});
    return Response.json(endpoint.startsWith(url)
      ? receipt : {success: true, action: challengeAction, hostname: 'champion-life.example.test'});
  };
  const handler = createGuestFlowHandler(settings, fetchFixture);
  const input = {kind: 'visit', request_id: randomUUID(), payload: first, turnstile_token: 'fixture'};
  const request = (payload = input, source = origin) => new Request(`${url}/functions/v1/guest-flow-submit`, {
    method: 'POST', headers: {origin: source, 'content-type': 'application/json', 'cf-connecting-ip': '203.0.113.42'},
    body: JSON.stringify(payload)
  });
  assert.equal((await handler(request(input, 'https://other.example.test'))).status, 403);
  assert.equal((await handler(request({...input, bot_field: 'robot'}))).status, 200);
  const dummyHandler = createGuestFlowHandler({...settings, turnstileSecret: '1x' + '0'.repeat(32) + 'AA'}, fetchFixture);
  assert.equal((await dummyHandler(request())).status, 503);
  assert.equal(calls.length, 0);
  const preflight = await handler(new Request(`${url}/functions/v1/guest-flow-submit`, {method: 'OPTIONS', headers: {origin}}));
  assert.equal(preflight.status, 204);
  assert.equal(preflight.headers.get('access-control-allow-headers'), 'Content-Type, apikey');
  challengeAction = 'another-form';
  assert.equal((await handler(request())).status, 400);
  assert.equal(calls.length, 1);
  challengeAction = 'guest_flow_submit';
  calls = [];
  assert.deepEqual(await (await handler(request())).json(), {accepted: true});
  assert.equal(calls.length, 2);
  assert.equal(calls[1].endpoint, `${url}/rest/v1/rpc/guest_flow_submit`);
  assert.match(JSON.parse(calls[1].options.body).p_network, /^[a-f0-9]{64}$/);
  receipt = {accepted: false, reason: 'rate'};
  assert.equal((await handler(request())).status, 429);
  receipt = {accepted: false, reason: 'conflict'};
  assert.equal((await handler(request())).status, 409);
  console.log('PASS public HTTP gateway binds verification to the allowed origin, action and private RPC');
} finally {
  await db.close();
}
