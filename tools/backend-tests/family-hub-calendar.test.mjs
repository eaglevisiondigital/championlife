import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { openServeFixture, syntheticTenant } from './serve-teams.fixture.mjs';

const sql = file => readFile(new URL('../../supabase/' + file, import.meta.url), 'utf8');
const install = async db => db.exec(await sql('release/family-hub-calendar-forward-candidate.sql'));
const starts = '2027-01-03T16:00:00Z';
const ends = '2027-01-03T17:00:00Z';

function hubReader({ as, scalar }) {
  return (actor, tenant = syntheticTenant) => as(actor.user, 'authenticated', () =>
    scalar('select public.family_hub($1) as result', [tenant]));
}

async function platformEvent({ query, org, members }, name, household, person) {
  const id = randomUUID();
  await query(`insert into private.platform_events (organization_id,id,name,starts_at,ends_at,created_by,updated_by)
    values ($1,$2,$3,$4,$5,$6,$6)`, [org, id, name, starts, ends, members.admin.user]);
  await query(`insert into private.platform_event_registrations
    (organization_id,event_id,household_id,person_id,status,updated_by)
    values ($1,$2,$3,$4,'registered',$5)`, [org, id, household, person, members.admin.user]);
  return id;
}

test('Family Hub reads linked events without any staff event access', async t => {
  const fixture = await openServeFixture();
  const { as, db, query, scalar, members, org, otherOrg, households, serving, plans, positions } = fixture;
  t.after(() => db.close());
  const { admin, firstParent: parent, worshipLeader: spouse, worshipMember: child, secondMember: outsider } = members;
  const hub = hubReader(fixture);
  const events = async (actor, person = actor) => {
    const [family] = await hub(actor);
    return family.members.find(member => member.id === person.person).events;
  };
  const names = async (actor, person) => (await events(actor, person)).map(event => event.name).sort();
  await serving(admin, 'assign', {
    person_id: child.person, position_id: positions.vocals, plan_id: plans[0].id, confirmed: true
  });
  const [before] = await hub(parent);
  const recital = await platformEvent(fixture, 'Winter recital', households.Arden, child.person);
  const classId = await platformEvent(fixture, 'Parent class', households.Arden, parent.person);
  await platformEvent(fixture, 'Another household', households.Brooks, outsider.person);
  // The composite event key allows the same UUID in another organization.
  await query(`insert into private.platform_events (organization_id,id,name,starts_at,ends_at,created_by,updated_by)
    values ($1,$2,'Another organization',$3,$4,$5,$5)`, [otherOrg, recital, starts, ends, admin.user]);
  await install(db);

  await t.test('the manager sees each person’s registrations and the same Dream Team assignments', async () => {
    const [family] = await hub(parent, org);
    assert.equal(family.family_hub_eligible, true);
    assert.deepEqual(family.upcoming_serving, before.upcoming_serving);
    assert.equal(family.upcoming_serving.length, 1);
    assert.deepEqual(await names(parent), ['Parent class']);
    assert.deepEqual(await names(parent, child), ['Winter recital']);
    const [event] = await events(parent, child);
    assert.deepEqual(Object.keys(event).sort(), ['ends_at', 'key', 'name', 'starts_at', 'time_zone']);
    assert.equal(event.key, 'platform:' + recital);
    assert.equal(Date.parse(event.starts_at), Date.parse(starts));
    assert.equal(Date.parse(event.ends_at), Date.parse(ends));
  });

  await t.test('a child cannot open the event feed and other households and tenants stay separate', async () => {
    const [own] = await hub(child);
    assert.deepEqual(own.members.map(member => member.id), [child.person]);
    assert.equal(own.family_hub_eligible, false);
    assert.deepEqual(own.members[0].events, []);
    assert.doesNotMatch(JSON.stringify(own), /Parent class|Another household|Another organization/);
    assert.deepEqual(await names(outsider), ['Another household']);
    await assert.rejects(() => hub(parent, otherOrg), { code: '42501' });
    await assert.rejects(() => as(parent.user, 'authenticated', () =>
      query('select * from private.platform_event_registrations')), { code: '42501' });
  });

  await t.test('a linked spouse without manager rights sees only their own registered events', async () => {
    await as(admin.user, 'postgres', () => query(`update public.household_members set is_family_manager=false
      where organization_id=$1 and household_id=$2 and person_id=$3`, [org, households.Arden, spouse.person]));
    await platformEvent(fixture, 'Music rehearsal', households.Arden, spouse.person);
    assert.deepEqual(await names(spouse), []);
    await query(`insert into private.member_intake_spouses
      (organization_id,household_id,primary_person_id,spouse_person_id) values ($1,$2,$3,$4)`,
    [org, households.Arden, parent.person, spouse.person]);
    const [own] = await hub(spouse);
    assert.equal(own.family_hub_eligible, true);
    assert.deepEqual(own.members.map(member => member.id), [spouse.person]);
    assert.deepEqual(await names(spouse), ['Music rehearsal']);
    assert.doesNotMatch(JSON.stringify(own), /Parent class|Winter recital/);
    assert.deepEqual(await names(parent, spouse), ['Music rehearsal']);
  });

  const campus = await scalar(`insert into private.classroom_campuses (organization_id,name)
    values ($1,'Central campus') returning id as result`, [org]);
  const session = (name, key) => scalar(`insert into private.classroom_sessions
    (organization_id,campus_id,name,event_key,starts_at,ends_at)
    values ($1,$2,$3,$4,now(),now()+interval '1 hour') returning id as result`, [org, campus, name, key]);

  await t.test('a linked classroom does not duplicate an event or restore a cancellation', async () => {
    await session('Recital check-in', 'platform:' + recital);
    assert.deepEqual(await names(parent, child), ['Winter recital']);
    await query("update private.platform_event_registrations set status='cancelled' where event_id=$1", [recital]);
    await query("update private.platform_events set status='cancelled' where id=$1", [classId]);
    assert.deepEqual(await names(parent, child), []);
    assert.deepEqual(await names(parent), []);
  });

  await t.test('outreach needs a linked attendee, active registration and dated campaign', async () => {
    const campaign = randomUUID(), registrant = randomUUID(), registration = randomUUID();
    await query(`insert into public.outreach_campaigns
      (id,organization_id,code,name,city,country,timezone,event_start,event_end,status)
      values ($1,$2,'synthetic_family_event','Family concert','Test City','US','America/Chicago',$3,$4,'ready')`,
    [campaign, org, starts, ends]);
    await query(`insert into public.outreach_campaign_registrants(id,campaign_id,organization_id,person_id)
      values ($1,$2,$3,$4)`, [registrant, campaign, org, child.person]);
    await query(`insert into public.outreach_event_registrations
      (id,campaign_id,organization_id,request_key,request_snapshot,first_name,last_name,email,phone,source,status,household_id)
      values ($1,$2,$3,gen_random_uuid(),'{}','Riley','Arden',$4,'2025550123','public','confirmed',$5)`,
    [registration, campaign, org, parent.email, households.Brooks]);
    await query(`insert into public.outreach_event_attendees
      (campaign_id,registration_id,client_key,first_name,last_name,age,relationship,guardian_relationship,registrant_id)
      values ($1,$2,gen_random_uuid(),'Rowan','Arden',8,'child','parent',$3),
             ($1,$2,gen_random_uuid(),'Riley','Arden',35,'self','',null)`, [campaign, registration, registrant]);
    assert.deepEqual(await names(parent, child), []);
    assert.deepEqual(await names(outsider), ['Another household']);
    await query('update public.outreach_event_registrations set household_id=$2 where id=$1', [registration, households.Arden]);
    assert.deepEqual(await names(parent, child), ['Family concert']);
    const [event] = await events(parent, child);
    assert.equal(event.time_zone, 'America/Chicago');
    assert.equal(event.key, 'outreach:' + campaign);
    assert.deepEqual(await names(parent), []);
    await session('Concert check-in', 'outreach:' + campaign);
    assert.deepEqual(await names(parent, child), ['Family concert']);
    await query('update public.outreach_campaigns set event_start=null, event_end=null where id=$1', [campaign]);
    assert.deepEqual(await names(parent, child), []);
    await query('update public.outreach_campaigns set event_start=$2, event_end=$3 where id=$1', [campaign, starts, ends]);
    assert.deepEqual(await names(parent, child), ['Family concert']);
    for (const [active, attending] of [[true, false], [false, true]]) {
      await query('update public.outreach_event_attendees set active=$2, attending=$3 where registrant_id=$1',
        [registrant, active, attending]);
      assert.deepEqual(await names(parent, child), []);
    }
    await query('update public.outreach_event_attendees set active=true, attending=true where registrant_id=$1', [registrant]);
    for (const status of ['cancelled', 'no_show', 'closed']) {
      await query('update public.outreach_event_registrations set status=$2 where id=$1', [registration, status]);
      assert.deepEqual(await names(parent, child), []);
    }
  });

  await t.test('only assigned or prechecked classroom sessions appear and receipt details stay private', async () => {
    const workshop = await session('Choir workshop', 'choir');
    await session('Unregistered session', 'music');
    await query(`insert into private.classroom_event_registrations (organization_id,session_id,household_id,participant_id)
      values ($1,$2,$3,$4)`, [org, workshop, households.Arden, child.person]);
    assert.deepEqual(await names(parent, child), ['Choir workshop']);
    const service = await session('Sunday service', null);
    const room = await scalar(`insert into private.classroom_rooms (organization_id,campus_id,name,min_grade,max_grade)
      values ($1,$2,'Elementary',1,5) returning id as result`, [org, campus]);
    const classroom = (action, payload) => as(parent.user, 'authenticated', () =>
      scalar('select public.classroom_checkin_family($1,$2,$3) as result', [action, payload, org]));
    const profiles = await classroom('profiles', { household_ids: [households.Arden] });
    const student = profiles.households[0].participants.find(row => row.id === child.person);
    await classroom('update_profile', {
      household_id: households.Arden, person_id: child.person, version: student.version,
      grade: '4th', allergies: ['Synthetic pecans'], confirm_allergies: true
    });
    await classroom('precheck', {
      household_id: households.Arden, session_id: service, print_mode: 'arrival',
      participants: [{ participant_id: child.person, room_id: room }]
    });
    assert.deepEqual(await names(parent, child), ['Choir workshop', 'Sunday service']);
    assert.deepEqual((await events(parent, child)).map(event => event.key).sort(),
      ['classroom:' + workshop, 'classroom:' + service].sort());
    assert.doesNotMatch(JSON.stringify(await hub(parent)), /Synthetic pecans|security_code|scan_token|receipt_id/);
    await query("update private.classroom_attendance set status='no_show',closed_at=now() where session_id=$1", [service]);
    assert.deepEqual(await names(parent, child), ['Choir workshop']);
    // Removing the source event leaves the old registration in the table.
    await query('update private.classroom_sessions set event_key=null where id=$1', [workshop]);
    assert.deepEqual(await names(parent, child), []);
  });
});
