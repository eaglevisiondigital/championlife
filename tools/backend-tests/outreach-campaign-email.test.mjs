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
        ($1, $3, 'communications.send'), ($4, $5, 'communications.send')`, [sowgo, staff, viewer, outside, other]);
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
    const message = { subject: 'Your free book and discipleship videos are waiting', body: 'Hi [FIRST NAME],\n\nFixture.' };
    const prepare = (mode, approved, copy = message) => workspace(Object.hasOwn(copy, 'html') ? 'prepare_html' : 'prepare', campaign, {
      ...copy, mode, expected_recipient_count: approved.eligible, expected_snapshot: approved.snapshot
    });

    // Leave a text-only batch pending across the upgrade to check deduplication and delivery.
    await asRole('authenticated', staff);
    const beforeUpgrade = await workspace('audience', campaign, { mode: 'live' });
    await assert.rejects(prepare('live', beforeUpgrade, { ...message, html: '<p>Hi</p>' }), { code: '22023' });
    const originalBatch = await prepare('live', beforeUpgrade);
    await asRole(null);
    await load('../../supabase/release/outreach-campaign-email-html-forward.sql');

    const staffEmail = 'user-0@example.test';
    const canTest = email => value('select public.outreach_campaign_email_test_allowed($1) as value', [email]);
    await asRole('anon');
    await assert.rejects(canTest(staffEmail), { code: '42501' });
    await assert.rejects(workspace('campaigns', null), { code: '42501' });
    await assert.rejects(claim(originalBatch.batch_id, 'live'), { code: '42501' });
    await asRole('authenticated', viewer);
    assert.deepEqual(await workspace('campaigns', null), []);
    await assert.rejects(workspace('audience', campaign, { mode: 'live' }), { code: '42501' });
    await asRole('authenticated', other);
    assert.deepEqual(await workspace('campaigns', null), []);
    await assert.rejects(workspace('audience', outsideCampaign, { mode: 'live' }), { code: '42501' });

    await asRole('authenticated', staff);
    await assert.rejects(canTest(staffEmail), { code: '42501' });
    assert.deepEqual((await workspace('campaigns', null)).map(({ id }) => id), [campaign, otherCampaign]);
    await assert.rejects(claim(randomUUID(), 'live'), { code: '42501' });
    await assert.rejects(query('select * from private.outreach_campaign_email_deliveries'), { code: '42501' });
    await assert.rejects(query('select html from private.outreach_campaign_email_batches'), { code: '42501' });
    const audience = await workspace('audience', campaign, { mode: 'live' });
    assert.deepEqual(audience, beforeUpgrade);
    assert.deepEqual(audience, { linked: 12, eligible: 3, excluded: 6, duplicates: 3, snapshot: audience.snapshot });
    assert.match(audience.snapshot, /^[a-f0-9]{64}$/);
    const preview = await workspace('audience', campaign, { mode: 'preview' });
    assert.equal(preview.eligible, 1);
    assert.equal(preview.recipients, undefined);

    await assert.rejects(prepare('live', { ...audience, snapshot: undefined }), { code: '22023' });
    await assert.rejects(prepare('live', audience, { ...message, body: 'x'.repeat(8001) }), { code: '22023' });
    const branded = {
      ...message,
      html: '<h1 style="background:#963a20">Christmas</h1>\r\n\t<p>Hi [FIRST NAME]</p>\r\n' +
        '<a href="https://church.invalid/" style="display:inline-block;padding:12px">Visit</a>'
    };
    for (const html of [null, 1, {}, [], '', ' \t\r\n', 'x\u000b', 'x\u007f', 'x'.repeat(90001)]) {
      await assert.rejects(prepare('live', audience, { ...message, html }), { code: '22023' });
    }
    await assert.rejects(prepare('live', audience, { ...branded, body: '' }), { code: '22023' });
    await assert.rejects(prepare('live', { ...audience, eligible: 46 }, branded), { code: '40001' });
    await assert.rejects(prepare('live', { ...audience, snapshot: 'f'.repeat(64) }, branded), { code: '40001' });
    const { batch_id: liveBatch } = await prepare('live', audience);
    assert.equal(liveBatch, originalBatch.batch_id);
    const { batch_id: previewBatch } = await prepare('preview', preview);
    assert.notEqual(liveBatch, previewBatch);
    assert.deepEqual(await prepare('live', audience), { batch_id: liveBatch });
    await assert.rejects(workspace('batch', otherCampaign, { mode: 'live', batch_id: liveBatch }), { code: '42501' });

    const { batch_id: htmlBatch } = await prepare('preview', preview, branded);
    assert.notEqual(htmlBatch, previewBatch);
    assert.deepEqual(await prepare('preview', preview, branded), { batch_id: htmlBatch });
    const revised = { ...branded, html: branded.html.replace('Visit', 'Join us').padEnd(90000) };
    const { batch_id: revisedBatch } = await prepare('preview', preview, revised);
    assert.notEqual(revisedBatch, htmlBatch);
    assert.notEqual(revisedBatch, previewBatch);

    await asRole('service_role');
    assert.equal(await canTest(staffEmail), true);
    for (const address of [null, staffEmail.toUpperCase(), 'user-2@example.test', 'user-3@example.test']) {
      assert.equal(await canTest(address), false);
    }
    await assert.rejects(workspace('campaigns', null), { code: '42501' });
    await assert.rejects(claim(liveBatch, 'preview'), { code: '42501' });
    const proof = await claim(previewBatch, 'preview');
    assert.equal(proof.email, 'dt-58@muse.ai');
    assert.equal(proof.first_name, null);
    assert.equal(proof.subject, message.subject);
    assert.equal(proof.body, message.body);
    assert.equal(Object.hasOwn(proof, 'html'), false);
    await result(proof, 'sent', 'preview-provider-id');
    assert.deepEqual(await claim(previewBatch, 'preview'), { state: 'empty' });

    const htmlProof = await claim(htmlBatch, 'preview');
    assert.equal(htmlProof.html, branded.html);
    assert.equal(htmlProof.body, message.body);
    assert.equal(htmlProof.email, proof.email);
    await result(htmlProof, 'pending', null, 'provider_rate_limit');
    await asRole(null);
    await query('update private.outreach_campaign_email_deliveries set available_at = now() where id = $1',
      [htmlProof.delivery_id]);
    await asRole('service_role');
    const htmlRetry = await claim(htmlBatch, 'preview');
    assert.notEqual(htmlRetry.lease, htmlProof.lease);
    assert.deepEqual(htmlRetry, { ...htmlProof, lease: htmlRetry.lease });
    await result(htmlRetry, 'sent', 'html-provider-id');
    assert.deepEqual(await claim(htmlBatch, 'preview'), { state: 'empty' });
    assert.equal((await claim(revisedBatch, 'preview')).html, revised.html);

    const deliveries = new Map();
    for (let index = 0; index < audience.eligible; index++) {
      const job = await claim(liveBatch, 'live');
      assert.equal(job.state, 'claimed');
      assert.equal(job.body, message.body);
      assert.equal(Object.hasOwn(job, 'html'), false);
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

    // Each change independently removes eligibility for an isolated test send.
    await asRole(null);
    for (const change of [
      'update auth.users set email_confirmed_at = null where id = $1',
      'update public.organization_staff_directory set active = false where user_id = $1',
      "update public.organization_staff_directory set effective_at = now() + interval '1 day' where user_id = $1",
      "update public.organization_staff_directory set effective_at = now() - interval '1 day', expires_at = now() where user_id = $1",
      "update public.organization_staff_permissions set revoked_at = now() where user_id = $1 and permission = 'communications.send'",
      "update public.organization_staff_permissions set effective_at = now() + interval '1 day' where user_id = $1",
      "update public.organization_staff_permissions set effective_at = now() - interval '1 day', expires_at = now() where user_id = $1"
    ]) {
      await db.exec('begin');
      await query(change, [staff]);
      await db.exec('set local role service_role');
      assert.equal(await canTest(staffEmail), false, change);
      await db.exec('rollback');
    }
  } finally {
    await db.close();
  }
});
