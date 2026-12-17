import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { PGlite } from '@electric-sql/pglite';
import { outreachOperationalOrder } from './outreach-operational-fixture-order.mjs';

test('campaign email is staff scoped, snapshots eligible recipients and records each provider outcome', async () => {
  const db = new PGlite();
  const load = path => db.exec(readFileSync(new URL(path, import.meta.url), 'utf8'));
  const query = (sql, args = []) => db.query(sql, args);
  const value = async (sql, args = []) => (await query(sql, args)).rows[0].value;
  const workspace = (action, campaign, payload = {}) => value(
    'select public.outreach_campaign_email_workspace($1, $2, $3) as value', [action, campaign, payload]
  );
  const claim = (batch, mode) => value(
    'select public.outreach_campaign_email_claim($1, $2) as value', [batch, mode]
  );
  const result = ({ delivery_id, lease }, state, providerId = null, reason = null) => value(
    'select public.outreach_campaign_email_result($1, $2, $3, $4, $5) as value',
    [delivery_id, lease, state, providerId, reason]
  );
  const asRole = async (role, subject = '') => {
    await db.exec('reset role');
    await query("select set_config('request.jwt.claim.sub', $1, false)", [subject]);
    if (role) await db.exec('set role ' + role);
  };

  try {
    await load('fixtures/supabase-test-bootstrap.sql');
    await load('../../supabase/bootstrap/automatic-rls.sql');
    for (const name of outreachOperationalOrder) await load('../../supabase/migrations/' + name);
    await load('../../supabase/release/outreach-campaign-email-forward.sql');

    const staff = randomUUID();
    const viewer = randomUUID();
    const other = randomUUID();
    const member = randomUUID();
    const sowgo = await value("select id as value from public.organizations where slug = 'sowgo'");
    const outside = await value(`insert into public.organizations (slug, name, kind)
      values ('campaign-email-outside', 'Outside organization', 'church') returning id as value`);
    const newCampaign = (organization, code) => value(`
      insert into public.outreach_campaigns (organization_id, code, name, city, country, timezone, status)
      values ($1, $2, $2, 'Fixture City', 'US', 'UTC', 'completed') returning id as value`, [organization, code]);
    const campaign = await newCampaign(sowgo, 'campaign_email_fixture');
    const otherCampaign = await newCampaign(sowgo, 'campaign_email_other');
    const outsideCampaign = await newCampaign(outside, 'campaign_email_outside');
    for (const [index, actor] of [staff, viewer, other, member].entries()) {
      await query('insert into auth.users (id, email, email_confirmed_at) values ($1, $2, now())',
        [actor, 'user-' + index + '@example.test']);
    }
    for (const [organization, actor] of [[sowgo, staff], [sowgo, viewer], [outside, other]]) {
      await query(`insert into public.organization_staff_directory (organization_id, user_id, display_name)
        values ($1, $2, 'Fixture staff')`, [organization, actor]);
    }
    for (const [id, actor, capabilities] of [
      [campaign, staff, ['view', 'registration.view', 'registration.manage']],
      [otherCampaign, staff, ['view', 'registration.view', 'registration.manage']],
      [campaign, viewer, ['view', 'registration.view']],
      [outsideCampaign, other, ['view', 'registration.view', 'registration.manage']]
    ]) {
      await query(`insert into public.outreach_campaign_assignments (campaign_id, user_id, role_key, capabilities, reason)
        values ($1, $2, 'local_coordinator', $3, 'Campaign email fixture')`, [id, actor, capabilities]);
    }
    await query(`insert into public.organization_staff_permissions (organization_id, user_id, permission)
      values ($1, $2, 'communications.send'), ($1, $2, 'people.read'), ($1, $2, 'people.create'),
        ($1, $3, 'communications.send')`, [sowgo, staff, viewer]);
    await asRole(null, staff);
    const person = await value(`insert into public.organization_people (organization_id, user_id, first_name, last_name)
      values ($1, $2, 'Jordan', 'Fixture') returning id as value`, [sowgo, member]);
    await asRole(null);

    const legacyRegistrant = async (email, name, { consent = true, userId = null, date = '2026-01-01' } = {}) => {
      const registration = await value(`insert into public.outreach_registrations
        (source, first_name, last_name, email, phone, decision, consent, user_id)
        values ('bessemer_al_2026', $1, 'Fixture', $2, '2055550100', 'learn_more', $3, $4)
        returning id as value`, [name, email, consent, userId]);
      return value(`insert into public.outreach_campaign_registrants
        (campaign_id, organization_id, legacy_registration_id, registered_at)
        values ($1, $2, $3, $4) returning id as value`, [campaign, sowgo, registration, date]);
    };
    await legacyRegistrant('  Avery@district-mail.org ', 'Avery', { date: '2026-01-01' });
    await legacyRegistrant('avery@district-mail.org', 'Avie', { date: '2026-01-02' });
    await legacyRegistrant('test+outreach@district-mail.org', 'Fixture');
    await legacyRegistrant('contact@sub.example.net', 'Fixture');
    await legacyRegistrant('dt-58@muse.ai', 'Fixture');
    await legacyRegistrant('bad-address', 'Fixture');
    await legacyRegistrant('withdrawn@district-mail.org', 'Fixture', { consent: false });
    await legacyRegistrant('former@district-mail.org', 'Jordan', { userId: member, date: '2026-01-01' });
    const linked = await legacyRegistrant('current@district-mail.org', 'Jordan', { userId: member, date: '2026-01-05' });
    await query('update public.outreach_campaign_registrants set person_id = $1 where id = $2', [person, linked]);
    const addEventRegistration = (email, status, date = '2026-01-02') => value(`
      insert into public.outreach_event_registrations
        (campaign_id, organization_id, request_key, request_snapshot, first_name, last_name, email, phone, source, status, submitted_at)
      values ($1, $2, gen_random_uuid(), '{}', 'Casey', 'Fixture', $3, '2055550100', 'walkup', $4, $5)
      returning id as value`, [campaign, sowgo, email, status, date]);
    await addEventRegistration('casey@district-mail.org', 'confirmed');
    await addEventRegistration('cancelled@district-mail.org', 'cancelled');
    const linkedEvent = await addEventRegistration('profile-alias@district-mail.org', 'confirmed');
    await query(`insert into public.outreach_event_attendees
      (campaign_id, registration_id, client_key, first_name, last_name, age, relationship, registrant_id)
      values ($1, $2, gen_random_uuid(), 'Jordan', 'Fixture', 40, 'self', $3)`, [campaign, linkedEvent, linked]);

    assert.equal(await value('select count(*)::int as value from private.outreach_campaign_email_batches'), 0);
    await asRole('anon');
    await assert.rejects(workspace('campaigns', null), { code: '42501' });
    await asRole('authenticated', viewer);
    assert.deepEqual(await workspace('campaigns', null), []);
    await assert.rejects(workspace('audience', campaign, { mode: 'live' }), { code: '42501' });
    await asRole('authenticated', other);
    assert.deepEqual(await workspace('campaigns', null), []);
    await assert.rejects(workspace('audience', outsideCampaign, { mode: 'live' }), { code: '42501' });

    await asRole('authenticated', staff);
    assert.deepEqual((await workspace('campaigns', null)).map(({ id }) => id), [campaign, otherCampaign]);
    await assert.rejects(claim(randomUUID(), 'live'), { code: '42501' });
    await assert.rejects(query('select * from private.outreach_campaign_email_deliveries'), { code: '42501' });
    const audience = await workspace('audience', campaign, { mode: 'live' });
    assert.deepEqual(audience, { linked: 12, eligible: 3, excluded: 6, duplicates: 3, snapshot: audience.snapshot });
    assert.match(audience.snapshot, /^[a-f0-9]{64}$/);
    const preview = await workspace('audience', campaign, { mode: 'preview' });
    assert.equal(preview.eligible, 1);
    assert.equal(preview.recipients, undefined);

    const message = { subject: 'Your free book and discipleship videos are waiting', body: 'Hi [FIRST NAME],\n\nFixture.' };
    const prepare = (mode, approved) => workspace('prepare', campaign, {
      ...message, mode, expected_recipient_count: approved.eligible, expected_snapshot: approved.snapshot
    });
    await assert.rejects(prepare('live', { ...audience, snapshot: undefined }), { code: '22023' });
    await assert.rejects(workspace('prepare', campaign, {
      ...message, body: 'x'.repeat(8001), mode: 'live', expected_recipient_count: audience.eligible,
      expected_snapshot: audience.snapshot
    }), { code: '22023' });
    await assert.rejects(prepare('live', { ...audience, eligible: 46 }), { code: '40001' });
    await assert.rejects(prepare('live', { ...audience, snapshot: 'f'.repeat(64) }), { code: '40001' });
    await assert.rejects(prepare('live', { ...audience, snapshot: undefined }), { code: '22023' });
    const { batch_id: liveBatch } = await prepare('live', audience);
    const { batch_id: previewBatch } = await prepare('preview', preview);
    assert.notEqual(liveBatch, previewBatch);
    assert.deepEqual(await prepare('live', audience), { batch_id: liveBatch });
    await assert.rejects(workspace('batch', otherCampaign, { mode: 'live', batch_id: liveBatch }), { code: '42501' });

    await asRole('service_role');
    await assert.rejects(workspace('campaigns', null), { code: '42501' });
    await assert.rejects(claim(liveBatch, 'preview'), { code: '42501' });
    const proof = await claim(previewBatch, 'preview');
    assert.equal(proof.email, 'dt-58@muse.ai');
    assert.equal(proof.first_name, null);
    assert.equal(proof.subject, message.subject);
    assert.equal(proof.body, message.body);
    await result(proof, 'sent', 'preview-provider-id');
    assert.deepEqual(await claim(previewBatch, 'preview'), { state: 'empty' });

    const deliveries = new Map();
    for (let index = 0; index < audience.eligible; index++) {
      const job = await claim(liveBatch, 'live');
      assert.equal(job.state, 'claimed');
      assert.match(job.key, new RegExp(job.delivery_id + '$'));
      deliveries.set(job.email, job);
    }
    assert.deepEqual([...deliveries.values()].map(({ email, first_name }) => [email, first_name]).sort(), [
      ['avery@district-mail.org', 'Avie'],
      ['casey@district-mail.org', 'Casey'],
      ['current@district-mail.org', 'Jordan']
    ]);
    assert.deepEqual(await claim(liveBatch, 'live'), { state: 'empty' });

    const sent = deliveries.get('avery@district-mail.org');
    const failed = deliveries.get('casey@district-mail.org');
    const retry = deliveries.get('current@district-mail.org');
    await assert.rejects(result({ ...sent, lease: randomUUID() }, 'sent', 'stale'), { code: '22023' });
    await result(sent, 'sent', 'accepted-provider-id');
    await result(failed, 'failed', null, 'provider_rejected');
    await asRole(null);
    await query(`update private.outreach_campaign_email_deliveries
      set available_at = now() - interval '1 second' where id = $1`, [retry.delivery_id]);
    await asRole('service_role');
    const resumed = await claim(liveBatch, 'live');
    assert.equal(resumed.delivery_id, retry.delivery_id);
    assert.equal(resumed.key, retry.key);
    assert.notEqual(resumed.lease, retry.lease);
    await assert.rejects(result(retry, 'sent', 'obsolete-provider-id'), { code: '22023' });
    await result(resumed, 'pending', null, 'provider_rate_limit');
    await asRole(null);
    await query(`update private.outreach_campaign_email_deliveries
      set available_at = now() - interval '1 second' where id = $1`, [retry.delivery_id]);
    await asRole('service_role');
    const lastAttempt = await claim(liveBatch, 'live');
    assert.equal(lastAttempt.key, retry.key);
    assert.deepEqual(await result(lastAttempt, 'pending', null, 'provider_rate_limit'), { state: 'held' });
    assert.deepEqual(await claim(liveBatch, 'live'), { state: 'empty' });

    await asRole('authenticated', staff);
    const { batches: [logged] } = await workspace('history', campaign, { mode: 'live', batch_id: liveBatch });
    assert.deepEqual([logged.eligible, logged.sent, logged.failed, logged.held, logged.pending], [3, 1, 1, 1, 0]);
    assert.deepEqual(logged.deliveries.map(({ email, state, provider_id, reason }) => [email, state, provider_id, reason]), [
      ['avery@district-mail.org', 'sent', 'accepted-provider-id', null],
      ['casey@district-mail.org', 'failed', null, 'provider_rejected'],
      ['current@district-mail.org', 'held', null, 'provider_outcome_unconfirmed']
    ]);
    const cancelledHistory = await workspace('history', campaign, { mode: 'preview', batch_id: liveBatch });
    assert.deepEqual(cancelledHistory, { batches: [] });

    // Minden family preregistration requires media permission. That permission does
    // not authorize a ministry follow-up, even if a Person is also linked.
    await asRole(null);
    const minden = await newCampaign(sowgo, 'minden_la_2026');
    await query(`insert into public.outreach_campaign_assignments (campaign_id, user_id, role_key, capabilities, reason)
      values ($1, $2, 'local_coordinator', array['view','registration.view','registration.manage'], 'Minden fixture')`,
    [minden, staff]);
    const household = (local, consents, status = 'submitted') => value(`
      insert into public.outreach_event_registrations
        (campaign_id, organization_id, request_key, request_snapshot, first_name, last_name, email, phone, source, status, consents)
      values ($1, $2, gen_random_uuid(), '{}', 'Morgan', 'Fixture', $3, '2055550100', 'public', $4, $5)
      returning id as value`, [minden, sowgo, local + '@district-mail.org', status, consents]);
    const mediaOnly = { media: true, ministry_followup: false, marketing: false, communications: false };
    const optedIn = { ...mediaOnly, ministry_followup: true };
    const excluded = await household('family', mediaOnly);
    await household('missing', { media: true, communications: true, marketing: true });
    await household('malformed', { ministry_followup: 'true' });
    await household('cancelled', optedIn, 'cancelled');
    await asRole(null, staff);
    const profile = await value(`insert into public.organization_people (organization_id, first_name, last_name, email)
      values ($1, 'Morgan', 'Fixture', 'family@district-mail.org') returning id as value`, [sowgo]);
    await asRole(null);
    const registrant = await value(`insert into public.outreach_campaign_registrants (organization_id, campaign_id, person_id)
      values ($1, $2, $3) returning id as value`, [sowgo, minden, profile]);
    await query(`insert into public.outreach_event_attendees
      (campaign_id, registration_id, client_key, first_name, last_name, age, relationship, registrant_id)
      values ($1, $2, gen_random_uuid(), 'Morgan', 'Fixture', 42, 'self', $3)`, [minden, excluded, registrant]);
    const prepareMinden = (mode, approved) => workspace('prepare', minden, {
      ...message, mode, expected_recipient_count: approved.eligible, expected_snapshot: approved.snapshot
    });
    await asRole('authenticated', staff);
    const empty = await workspace('audience', minden, { mode: 'live' });
    assert.equal(empty.eligible, 0, 'No Minden follow-up without affirmative permission');
    assert.equal(empty.excluded, 5);
    await assert.rejects(prepareMinden('live', { ...empty, eligible: 1 }), { code: '40001' });
    const restricted = await workspace('audience', minden, { mode: 'preview' });
    assert.equal(restricted.eligible, 1);
    const testBatch = await prepareMinden('preview', restricted);
    await asRole('service_role');
    assert.equal((await claim(testBatch.batch_id, 'preview')).email, 'dt-58@muse.ai');
    assert.deepEqual(await claim(testBatch.batch_id, 'preview'), { state: 'empty' });
    await asRole(null);
    await household('permitted', optedIn);
    const changed = await household('changed', optedIn);
    await asRole('authenticated', staff);
    const approved = await workspace('audience', minden, { mode: 'live' });
    assert.equal(approved.eligible, 2);
    await asRole(null);
    await query('update public.outreach_event_registrations set consents = $2 where id = $1', [changed, mediaOnly]);
    await asRole('authenticated', staff);
    await assert.rejects(prepareMinden('live', approved), { code: '40001' });
    await asRole(null);
    await query('update public.outreach_event_registrations set consents = $2 where id = $1', [changed, optedIn]);
    await asRole('authenticated', staff);
    const { batch_id } = await prepareMinden('live', approved);
    await asRole(null);
    await query('update public.outreach_event_registrations set consents = $2 where id = $1', [changed, mediaOnly]);
    await asRole('service_role');
    assert.equal((await claim(batch_id, 'live')).email, 'permitted@district-mail.org');
    assert.deepEqual(await claim(batch_id, 'live'), { state: 'empty' });
    await asRole('authenticated', staff);
    const { batches: [checked] } = await workspace('history', minden, { mode: 'live', batch_id });
    assert.deepEqual(checked.deliveries.map(row => [row.email, row.state, row.reason]), [
      ['changed@district-mail.org', 'held', 'followup_permission_unconfirmed'],
      ['permitted@district-mail.org', 'sending', null]
    ]);
    assert.deepEqual(await workspace('audience', campaign, { mode: 'live' }), audience);
  } finally {
    await db.close();
  }
});
