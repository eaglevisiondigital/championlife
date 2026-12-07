import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { outreachOperationalOrder } from './outreach-operational-fixture-order.mjs';

const db = new PGlite();
const load = path => db.exec(readFileSync(new URL('../../' + path, import.meta.url), 'utf8'));
const query = (sql, args = []) => db.query(sql, args);
const value = async (sql, args) => (await query(sql, args)).rows[0].value;
const signIn = async (id = '', role = 'authenticated') => {
  await db.exec('reset role');
  await query("select set_config('request.jwt.claim.sub',$1,false)", [id]);
  await db.exec('set role ' + role);
};
const exportRows = (campaign, kind) => value('select public.outreach_registration_exports($1,$2) as value', [campaign, kind]);
const denied = action => assert.rejects(action, { code: '42501' });
const email = slug => slug + '@example.test';

try {
  await load('tools/backend-tests/fixtures/supabase-test-bootstrap.sql');
  await db.exec('alter table auth.users add column banned_until timestamptz, add column deleted_at timestamptz');
  await load('supabase/bootstrap/automatic-rls.sql');
  for (const file of outreachOperationalOrder) await load('supabase/migrations/' + file);
  await db.exec('alter table public.courses add column organization_id uuid references public.organizations(id)');
  await load('supabase/release/outreach-registration-export-forward-candidate.sql');

  const org = await value("select id as value from public.organizations where slug='sowgo'");
  const otherOrg = await value("select id as value from public.organizations where slug='champion-life'");
  const huntsville = await value("select id as value from public.outreach_campaigns where code='huntsville_al_2026'");
  const makeCampaign = (organization, code, city) => value(
    `insert into public.outreach_campaigns(organization_id,code,name,city,country,timezone,status)
     values($1,$2,$3,$3,'US','America/Chicago','completed') returning id as value`, [organization, code, city]
  );
  const minden = await makeCampaign(org, 'minden_la_2026', 'Minden');
  const bessemer = await makeCampaign(org, 'bessemer_al_2026', 'Bessemer');
  const foreignHuntsville = await makeCampaign(otherOrg, 'huntsville_al_2026', 'Other tenant');
  const newCity = await makeCampaign(org, 'future_city_2027', 'Future City');

  async function user(slug) {
    const id = randomUUID();
    await query('insert into auth.users(id,email,email_confirmed_at) values($1,$2,now())', [id, email(slug)]);
    return id;
  }
  const partner = await user('partner');
  const viewOnly = await user('viewer');
  const staff = await user('staff');
  const learner = await user('learner');
  const grant = (campaign, subject, caps) => query(
    `insert into public.outreach_campaign_assignments(campaign_id,user_id,role_key,capabilities,reason)
     values($1,$2,'local_coordinator',$3,'Synthetic campaign export access')`, [campaign, subject, caps]
  );
  const exportCaps = ['view', 'registration.view', 'registration.export'];
  await grant(huntsville, partner, exportCaps);
  await grant(huntsville, viewOnly, ['view', 'registration.view']);
  for (const campaign of [huntsville, minden, bessemer, foreignHuntsville, newCity]) await grant(campaign, staff, exportCaps);
  await query(
    "insert into public.organization_staff_directory(organization_id,user_id,display_name) values($1,$2,'Synthetic exporter')",
    [org, staff]
  );
  for (const permission of ['people.read', 'people.export', 'discipleship.read']) {
    await query('insert into public.organization_staff_permissions(organization_id,user_id,permission) values($1,$2,$3)', [org, staff, permission]);
  }

  async function family(campaign, first, { source = 'public', status = 'submitted', address = {}, created = '2026-10-03T14:00:00Z' } = {}) {
    const registration = randomUUID();
    await query(
      `insert into public.outreach_event_registrations(
        id, campaign_id, organization_id, request_key, request_snapshot, first_name, last_name, email, phone, source,
        status, address_details, submitted_at, notes
      ) select $1, id, organization_id, $1, '{"medical":"private household data"}', $3, 'Sample', $4,
        '555-555-0100', $5, $6, $7, $8, 'private household note'
      from public.outreach_campaigns where id = $2`,
      [registration, campaign, first, email(first.toLowerCase()), source, status, address, created]
    );
    return registration;
  }
  async function attendee(campaign, registration, first, age, { relation = 'self', active = true, attending = true, inAt = null, registrant = null } = {}) {
    const id = randomUUID(), guardian = age < 18 ? 'parent' : '';
    await query(
      `insert into public.outreach_event_attendees(
        id, campaign_id, registration_id, client_key, first_name, last_name, age, relationship,
        guardian_relationship, active, attending, checked_in_at, checked_in_by, registrant_id, notes
      ) values($1,$2,$3,$1,$4,'Sample',$5,$6,$7,$8,$9,$10,$11,$12,'private attendee note')`,
      [id, campaign, registration, first, age, relation, guardian, active, attending, inAt, inAt ? staff : null, registrant]
    );
    return { id, age, first_name: first, last_name: 'Sample', relationship: relation, guardian_relationship: guardian };
  }

  const primary = await family(huntsville, 'Alex', { address: { street: '100 Example St', city: 'Madison', state: 'AL', postal: '35000' } });
  const names = [
    await attendee(huntsville, primary, 'Alex', 33, { inAt: '2026-10-03T15:00:00Z' }),
    await attendee(huntsville, primary, 'Rowan', 13, { relation: 'child' }),
    await attendee(huntsville, primary, 'Finn', 12, { relation: 'child' })
  ];
  await attendee(huntsville, primary, 'NotAttending', 27, { relation: 'spouse', attending: false });
  await attendee(huntsville, primary, 'Inactive', 16, { relation: 'child', active: false });
  const childrenOnly = await family(huntsville, 'Jordan', { status: 'no_show' });
  const child = await attendee(huntsville, childrenOnly, 'Lee', 7, { relation: 'child' });
  const empty = await family(huntsville, 'River', { status: 'closed' });
  const emptySigned = await family(huntsville, 'Sky');
  const nonAttendingSigner = await attendee(huntsville, emptySigned, 'Sky', 51, { attending: false });
  const partial = await family(huntsville, 'Cameron');
  const partialPrimary = await attendee(huntsville, partial, 'Cameron', 46);
  const linkedTaylor = await attendee(huntsville, partial, 'Taylor', 17, { relation: 'child' });
  const walkup = await family(huntsville, 'Walker', { source: 'walkup' });
  await attendee(huntsville, walkup, 'Walker', 31);
  const cancelled = await family(huntsville, 'Withdrawn', { status: 'cancelled' });
  await attendee(huntsville, cancelled, 'Withdrawn', 32);

  const person = randomUUID();
  await db.exec('alter table public.organization_people disable trigger user');
  await query('insert into private.people(id) values($1)', [person]);
  await query(
    "insert into public.organization_people(id,human_id,organization_id,user_id,first_name,last_name,email,phone) values($1,$1,$2,$3,'Linked','Sample',$4,'555-555-0189')",
    [person, org, learner, email('linked')]
  );
  await db.exec('alter table public.organization_people enable trigger user');
  await query(
    "insert into public.portal_account_links(organization_id,person_id,user_id,verification_note) values($1,$2,$3,'Synthetic verified same-organization link')",
    [org, person, learner]
  );
  const registrant = await value(
    'insert into public.outreach_campaign_registrants(campaign_id,organization_id,person_id) values($1,$2,$3) returning id as value',
    [minden, org, person]
  );
  const linkedFamily = await family(minden, 'Parent');
  await attendee(minden, linkedFamily, 'Linked', 15, { relation: 'child', registrant });
  await attendee(minden, linkedFamily, 'Linked', 15, { relation: 'child', registrant });
  for (const [scope, title] of [[org, 'Course A'], [otherOrg, 'Other tenant private course']]) {
    const course = await value('insert into public.courses(slug,title,organization_id,total_lessons) values($1,$1,$2,3) returning id as value', [title, scope]);
    await query('insert into public.course_enrollments(user_id,course_id) values($1,$2)', [learner, course]);
    await query("insert into public.lesson_progress(user_id,course_id,lesson_number,status) values($1,$2,1,'completed')", [learner, course]);
  }

  const legacy = async (first, source) => value(
    `insert into public.outreach_registrations(source,first_name,last_name,email,phone,decision,prayer_request,consent)
     values($1,$2,'Sample',$3,'555-555-0190','prayer_followup','private prayer request',true) returning id as value`,
    [source, first, email(first.toLowerCase())]
  );
  await legacy('OldHuntsville', 'huntsville_al_2026');
  await legacy('OldHuntsville', 'huntsville_al_2026');
  const historicalTaylor = await legacy('LinkedTaylor', 'huntsville_al_2026');
  const exactBridge = await value(
    'insert into public.outreach_campaign_registrants(campaign_id,organization_id,legacy_registration_id) values($1,$2,$3) returning id as value',
    [huntsville, org, historicalTaylor]
  );
  await query('update public.outreach_event_attendees set registrant_id=$1 where id=$2', [exactBridge, linkedTaylor.id]);
  const bessemerDecision = await legacy('OldBessemer', 'bessemer_al_2026');
  await query('insert into public.outreach_campaign_registrants(campaign_id,organization_id,legacy_registration_id) values($1,$2,$3)', [bessemer, org, bessemerDecision]);

  const waiver = await value(
    `insert into public.outreach_waiver_versions(campaign_id,template_key,version,effective_at,text_snapshot,created_by)
     values($1,'synthetic',1,now(),'Reviewed synthetic waiver text',$2) returning id as value`, [huntsville, staff]
  );
  async function sign(registration, covers) {
    return value(
      `insert into public.outreach_waiver_signatures(campaign_id,registration_id,request_key,version_id,version,text_snapshot,
       signer_name,signer_relationship,authority_acknowledged,acknowledged,coverage_snapshot)
       values($1,$2,$3,$4,1,'Reviewed synthetic waiver text','Synthetic Signer','parent',true,true,$5) returning id as value`,
      [huntsville, registration, randomUUID(), waiver, JSON.stringify(covers)]
    );
  }
  await sign(primary, names);
  await sign(emptySigned, [nonAttendingSigner]);
  await sign(partial, [partialPrimary]);
  const corrected = await sign(childrenOnly, [child]);
  await query('insert into public.outreach_waiver_corrections(signature_id,reason,recorded_by) values($1,$2,$3)', [corrected, 'Synthetic revoked signature', staff]);

  await signIn(partner);
  const roster = await exportRows(huntsville, 'households');
  assert.deepEqual(roster.totals, {
    families: 5, adults: 2, teens: 2, kids: 2, teens_by_age: { 13: 1, 17: 1 }, kids_by_age: { 7: 1, 12: 1 }
  });
  assert.equal(roster.totals.families, roster.households.length);
  const byId = Object.fromEntries(roster.households.map(row => [row.family_id, row]));
  assert.deepEqual(byId[primary], {
    family_id: primary, registration_status: 'submitted', primary_name: 'Alex Sample',
    adults: ['Alex Sample'], teens: ['Rowan Sample'], kids: ['Finn Sample'],
    email: email('alex'), phone: '555-555-0100', address: '100 Example St, Madison, AL 35000',
    waiver_signed: true, attendance: true
  });
  assert.equal(byId[childrenOnly].attendance, false);
  assert.equal(byId[childrenOnly].waiver_signed, false);
  assert.deepEqual(byId[childrenOnly].adults, []);
  assert.equal(byId[childrenOnly].primary_name, 'Jordan Sample');
  assert.equal(byId[partial].waiver_signed, false);
  assert.equal(byId[partial].attendance, null);
  assert.equal(byId[empty].waiver_signed, false);
  assert.equal(byId[empty].attendance, null);
  assert.equal(byId[emptySigned].waiver_signed, true);
  assert.deepEqual(byId[emptySigned].adults, []);

  const followup = await exportRows(huntsville, 'individuals');
  const block = name => followup.individuals.find(row => row.name === name + ' Sample');
  assert.equal(block('Alex').address, '100 Example St, Madison, AL 35000');
  for (const name of ['Rowan', 'Finn', 'Lee', 'NotAttending']) {
    assert.equal(block(name).email, null);
    assert.equal(block(name).phone, null);
    assert.equal(block(name).address, null);
  }
  assert.equal(block('Jordan').email, email('jordan'));
  assert.equal(block('Jordan').age, null);
  assert.equal(block('OldHuntsville').age, null);
  assert.equal(block('OldHuntsville').follow_up_notes, null);
  assert.equal(followup.individuals.filter(row => row.name === 'OldHuntsville Sample').length, 2);
  assert.equal(block('LinkedTaylor'), undefined);
  assert.equal(block('Taylor').email, email('linkedtaylor'));
  assert.equal(block('Taylor').age, 17);
  assert.equal(block('Walker').age, 31);
  assert.equal(block('Inactive'), undefined);
  assert.equal(block('Withdrawn'), undefined);
  assert.ok(!JSON.stringify([roster, followup]).includes('private'));
  await denied(() => exportRows(minden, 'households'));
  await denied(() => exportRows(minden, 'individuals'));
  await denied(() => exportRows(bessemer, 'individuals'));

  await signIn(viewOnly);
  await denied(() => exportRows(huntsville, 'households'));
  await denied(() => exportRows(huntsville, 'individuals'));
  await signIn(partner, 'service_role');
  await denied(() => exportRows(huntsville, 'households'));
  await signIn('', 'anon');
  await denied(() => exportRows(huntsville, 'individuals'));
  await signIn(staff);
  await assert.rejects(() => exportRows(huntsville, null), { code: '22023' });
  assert.deepEqual((await exportRows(foreignHuntsville, 'individuals')).individuals, []);
  assert.deepEqual((await exportRows(newCity, 'households')).totals, {
    families: 0, adults: 0, teens: 0, kids: 0, teens_by_age: {}, kids_by_age: {}
  });
  const oldCity = await exportRows(bessemer, 'individuals');
  assert.equal(oldCity.individuals.length, 1);
  assert.equal(oldCity.individuals[0].name, 'OldBessemer Sample');
  assert.equal((await exportRows(bessemer, 'households')).totals.families, 0);
  const linkedRows = (await exportRows(minden, 'individuals')).individuals.filter(row => row.name === 'Linked Sample');
  assert.equal(linkedRows.length, 1);
  const [linked] = linkedRows;
  assert.equal(linked.email, email('linked'));
  assert.equal(linked.course_progress, 'Course A — 1 of 3 lessons completed');
  assert.equal(linked.follow_up_notes, null);

  await db.exec('reset role');
  await query("update public.organization_staff_permissions set revoked_at=now() where user_id=$1 and permission='discipleship.read'", [staff]);
  await signIn(staff);
  assert.equal((await exportRows(minden, 'individuals')).individuals.find(row => row.name === 'Linked Sample').course_progress, null);
  await db.exec('reset role');
  await query('update public.outreach_campaign_assignments set active=false where user_id=$1', [partner]);
  await signIn(partner);
  await denied(() => exportRows(huntsville, 'individuals'));
  await db.exec('reset role');
  const audit = await value(
    `select count(*)::int as value from public.outreach_campaign_audit
     where actor_user_id=$1 and campaign_id=$2 and kind='registration.exported'`, [partner, huntsville]
  );
  assert.equal(audit, 2);
  console.log('Campaign exports reconcile exact roster rows, preserve missing fields, and enforce scope and enrichment access.');
} finally {
  await db.close();
}
