import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';

const db = new PGlite();
const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');
const book = 'king-kind/king-kind-english.pdf';
const mindenId = 'd26b8337-d215-42d3-ac3b-c771f7f07db7';

async function signIn(role, user = null) {
  await db.exec('reset role');
  await db.query("select set_config('request.jwt.claim.sub', $1, false)", [user?.id ?? '']);
  await db.exec(`set role ${role}`);
}

async function createUser(name, { confirmed = true, authEmail = `${name}@example.test` } = {}) {
  const id = randomUUID();
  await db.query('insert into auth.users(id, email, email_confirmed_at) values ($1, $2, $3)',
    [id, authEmail, confirmed ? '2026-11-30T00:00:00Z' : null]);
  return { id, email: `${name}@example.test` };
}

async function createCampaign(id, organization, code, slug) {
  await db.query(`insert into public.outreach_campaigns
    (id, organization_id, code, public_slug, name, city, country, timezone, status)
    values ($1, $2, $3, $4, 'Synthetic event', 'Minden', 'US', 'America/Chicago', 'registration_open')`,
  [id, organization, code, slug]);
  return { id, organization };
}

async function registerHousehold(campaign, user, { status = 'submitted', source = 'public' } = {}) {
  const id = randomUUID();
  await db.query(`insert into public.outreach_event_registrations
    (id, campaign_id, organization_id, request_key, request_snapshot, first_name, last_name, email, phone, source, status)
    values ($1, $2, $3, $4, '{}'::jsonb, 'Synthetic', 'Contact', $5, '+15555550100', $6, $7)`,
  [id, campaign.id, campaign.organization, randomUUID(), user.email, source, status]);
  return id;
}

async function addAttendee(campaign, registration, { active = true, attending = true } = {}) {
  await db.query(`insert into public.outreach_event_attendees
    (campaign_id, registration_id, client_key, first_name, last_name, age, relationship, active, attending)
    values ($1, $2, $3, 'Synthetic', 'Attendee', 25, 'self', $4, $5)`,
  [campaign.id, registration, randomUUID(), active, attending]);
}

async function createDecision(name, source, consent) {
  const user = await createUser(name);
  await db.query(`insert into public.outreach_registrations
    (source, first_name, last_name, email, phone, decision, consent)
    values ($1, 'Synthetic', 'Guest', $2, '+15555550100', 'learn_more', $3)`, [source, user.email, consent]);
  return user;
}

async function expectBook(user, allowed, description) {
  await signIn('authenticated', user);
  const { rows: eligibility } = await db.query('select app_private.can_read_king_kind() as allowed');
  assert.equal(eligibility[0].allowed, allowed, description);
  const { rows: objects } = await db.query('select bucket_id, name from storage.objects');
  assert.deepEqual(objects, allowed ? [{ bucket_id: 'king-kind-books', name: book }] : [], description);
}

try {
  await db.exec(read('./fixtures/supabase-test-bootstrap.sql'));
  await db.exec(read('../../supabase/bootstrap/automatic-rls.sql'));
  const migrationDirectory = new URL('../../supabase/migrations/', import.meta.url);
  const registrationSchema = readdirSync(migrationDirectory)
    .filter(file => file.endsWith('.sql') && file.slice(0, 14) <= '20261018121900')
    .sort();
  for (const file of registrationSchema) await db.exec(read(`../../supabase/migrations/${file}`));
  await db.exec(read('../../supabase/release/king-kind-reader-private-storage-candidate.sql'));

  const { rows: organizations } = await db.query("select id, slug from public.organizations where slug in ('sowgo', 'champion-life')");
  const orgIds = Object.fromEntries(organizations.map(({ id, slug }) => [slug, id]));
  const minden = await createCampaign(mindenId, orgIds.sowgo, 'minden_la_2026', 'minden-2026');
  const otherCampaign = await createCampaign(randomUUID(), orgIds.sowgo, 'another_campaign', 'another-campaign');
  const otherOrganization = await createCampaign(randomUUID(), orgIds['champion-life'], 'minden_la_2026', 'other-minden');

  const mainContact = await createUser('minden-contact', { authEmail: ' MINDEN-CONTACT@EXAMPLE.TEST ' });
  const mainHousehold = await registerHousehold(minden, mainContact);
  await addAttendee(minden, mainHousehold);

  const legacy = [
    await createDecision('bessemer', 'bessemer_al_2026', true),
    await createDecision('huntsville', 'huntsville_al_2026', true),
  ];
  const noConsent = await createDecision('no-consent', 'huntsville_al_2026', false);
  const unsupported = await createDecision('unsupported', 'st_lucia_2026', true);

  await db.exec(`insert into storage.buckets(id, name) values ('other-books', 'other-books');
    insert into storage.objects(bucket_id, name) values
      ('king-kind-books', '${book}'),
      ('king-kind-books', 'king-kind/other.pdf'),
      ('other-books', '${book}');`);

  await expectBook(mainContact, false, 'deployed policy excludes Minden before the entitlement change');
  for (const user of legacy) await expectBook(user, true, `baseline preserves access for ${user.email}`);
  await db.exec('reset role');
  await db.exec(read('../../supabase/release/minden-king-kind-access.sql'));

  await expectBook(mainContact, true, 'confirmed Minden contact matches normalized email and active attendance');
  await assert.rejects(db.query('select email from public.outreach_event_registrations'), { code: '42501' });
  await assert.rejects(db.query('select first_name from public.outreach_event_attendees'), { code: '42501' });

  await db.exec('reset role');
  const registrationCases = [
    { name: 'walkup', source: 'walkup', status: 'checked_in', allowed: true },
    { name: 'confirmed', status: 'confirmed', allowed: true },
    { name: 'unconfirmed', confirmed: false, allowed: false },
    { name: 'wrong-campaign', campaign: otherCampaign, allowed: false },
    { name: 'wrong-organization', campaign: otherOrganization, allowed: false },
    { name: 'no-attendee', attendee: null, allowed: false },
    { name: 'inactive-attendee', attendee: { active: false }, allowed: false },
    { name: 'not-attending', attendee: { attending: false }, allowed: false },
    { name: 'cancelled', status: 'cancelled', allowed: false },
    { name: 'no-show', status: 'no_show', allowed: false },
    { name: 'closed', status: 'closed', allowed: false },
  ];
  for (const { name, campaign = minden, attendee = {}, allowed, ...fields } of registrationCases) {
    const user = await createUser(name, fields);
    const registration = await registerHousehold(campaign, user, fields);
    if (attendee) await addAttendee(campaign, registration, attendee);
    await expectBook(user, allowed, name);
    await db.exec('reset role');
  }

  const unrelated = await createUser('unrelated');
  await expectBook(unrelated, false, 'confirmed email without a matching registration');
  await expectBook(noConsent, false, 'legacy decision still requires its separate consent');
  await expectBook(unsupported, false, 'unsupported city decision');
  for (const user of legacy) await expectBook(user, true, `new policy preserves access for ${user.email}`);

  await db.exec('reset role');
  await db.query("update public.outreach_campaigns set code = 'different_code' where id = $1", [mindenId]);
  await expectBook(mainContact, false, 'campaign must retain the exact Minden code');
  await db.exec('reset role');
  await db.query("update public.outreach_campaigns set code = 'minden_la_2026', public_slug = 'renamed-minden' where id = $1", [mindenId]);
  await db.query("update public.outreach_campaigns set public_slug = 'minden-2026' where id = $1", [otherOrganization.id]);
  await expectBook(mainContact, false, 'campaign must retain the exact public slug');
  await db.exec('reset role');
  const wrongOrgContact = await createUser('wrong-org-exact-city');
  const wrongOrgRegistration = await registerHousehold(otherOrganization, wrongOrgContact);
  await addAttendee(otherOrganization, wrongOrgRegistration);
  await expectBook(wrongOrgContact, false, 'matching code and public slug cannot grant access from a different organization');

  await signIn('authenticated');
  assert.deepEqual((await db.query('select name from storage.objects')).rows, [], 'authenticated role without a verified identity');
  await signIn('anon');
  assert.deepEqual((await db.query('select name from storage.objects')).rows, [], 'anonymous role cannot read any book');
  await assert.rejects(db.query('select app_private.can_read_king_kind()'), { code: '42501' });

  await db.exec('reset role');
  const { rows: buckets } = await db.query("select public from storage.buckets where id = 'king-kind-books'");
  assert.deepEqual(buckets, [{ public: false }], 'approved book stays private');
  console.log('PASS: King Kind exact private object, Minden family registration and legacy eligibility, denied cases and registration isolation');

} finally {
  await db.close();
}
