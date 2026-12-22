import assert from 'node:assert/strict';
import { test } from 'node:test';
import { guestDeliveryMessage, guestDeliverySender } from '../../supabase/functions/guest-flow-delivery/worker.mjs';

const site = 'https://champion-life.example.test';
const config = { emailFrom: 'Champion Life Church <staff@example.test>', resendKey: 'synthetic' };
const staff = {
  id: '7e1225e3-7c10-43cf-8ab9-7808fc7baef5',
  recipient: 'staff', destination: 'recipient@example.test', channel: 'email',
  notes: 'Confidential prayer', name: 'DTTEST Name', email: 'guest@example.test'
};

test('Staff notices include a branded button and matching plain text link', async () => {
  for (const [kind, title, section] of [
    ['first-visit', 'A first-time guest registered', 'first-time'],
    ['second-visit', 'A second-time guest checked in', 'second-time'],
    ['third-visit', 'A third-time guest checked in', 'second-time'],
    ['manual-follow-up', 'A Connection Card needs follow-up', 'follow-up'],
    ['prayer-request', 'A prayer request was submitted', 'prayer-requests'],
    ['decision-card', 'A Decision Card needs follow-up', 'decision-cards']
  ]) {
    const claim = { ...staff, title, kind, href: '/staff-guests.html#' + section };
    let payload;
    const send = guestDeliverySender(config, async (url, options) => {
      assert.equal(url, 'https://api.resend.com/emails');
      assert.equal(options.headers['Idempotency-Key'], 'guest-flow-v1/' + claim.id);
      payload = JSON.parse(options.body);
      return Response.json({ id: '309f0bf1-6778-4683-a8c2-de748a4606ff' });
    });
    const result = await send(claim, guestDeliveryMessage(claim, site));
    assert.equal(result.state, 'accepted');
    assert.equal(payload.from, config.emailFrom);
    assert.deepEqual(payload.to, [staff.destination]);
    assert.equal(payload.subject, title);
    assert.ok(payload.html.includes('src="https://championlifefwb.com/assets/images/logo-gold.png"'));
    assert.ok(payload.html.includes('href="' + site + claim.href + '"'));
    assert.ok(payload.html.includes('<h1>' + title + '</h1>'));
    assert.ok(payload.text.includes(site + claim.href));
    for (const privateValue of [staff.notes, staff.name, staff.email]) {
      assert.ok(!JSON.stringify(payload).includes(privateValue));
    }
  }
});

test('Only protected Guest Team anchors are accepted in staff mail', () => {
  const card = { ...staff, kind: 'manual-follow-up', title: 'A Connection Card needs follow-up', href: '/staff-guests.html#follow-up' };
  for (const invalid of [{ href: 'https://other.example.test/staff-guests.html#follow-up' },
    { href: card.href + '?name=DTTEST' }, { title: '<script>alert(1)</script>' }, { channel: 'sms' }]) {
    assert.throws(() => guestDeliveryMessage({ ...card, ...invalid }, site));
  }
});

test('Guest invitations still use the public Dream Track link and plain text', () => {
  for (const channel of ['email', 'sms']) {
    const message = guestDeliveryMessage({ recipient: 'guest', kind: 'second-visit', channel,
      signup_path: '/guest-dream-track.html', gift_reminder: true }, site);
    assert.equal(message.html, undefined);
    assert.ok(message.text.includes(site + '/guest-dream-track.html'));
    assert.ok(message.text.includes('Connect Table'));
    assert.ok(!message.text.includes('staff-guests'));
  }
});
