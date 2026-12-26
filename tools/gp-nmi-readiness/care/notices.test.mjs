// Rendering checks only. No email transport, checkout or network access.
import { strict as assert } from 'node:assert';
import { readFileSync } from 'node:fs';
import { renderNotice } from './notices.mjs';

const original = readFileSync(new URL('../../../assets/images/logo-gold.png', import.meta.url));
const link = 'https://deploy-preview-237--championlifechurch.netlify.app/giving-care/';
const legal = 'Preview hosted by Living Faith Christian Center INC DBA Champion Life.';
const tax = 'Eligible gifts are tax-deductible to the extent allowed by law. Test gifts have no tax value.';
const sample = {
  kind: 'failed', brand: 'Champion Life', fund: "Children's & Youth", processor: '8548094',
  frequency: 'monthly', cents: 120009, currency: 'USD', occurredOn: '2026-12-26',
  last4: '0049', expiry: '2027-02', nextDue: '2027-01-26', retryOn: '2026-12-29',
  reference: '12345678-c88e-4e16-b0b5-123456789012',
  link: 'https://elsewhere.invalid', recipient: 'private@example.invalid', paymentHandle: 'do-not-display'
};
const required = {
  failed: ['did not go through', 'try again on 2026-12-29'],
  lapsed: ['last attempt did not go through', 'Automatic retries have stopped', 'give one time'],
  receipt: ['Recurring gift receipt', sample.reference, '2027-01-26', tax],
  expiry: ['ending in 0049', 'expires in 2027-02'],
  update_link: ['choose this recurring gift'],
  card_changed: ['If you did not make this change'],
  cancelled: ['no more payments on this schedule']
};
let rendered = 0;
for (const brand of ['Champion Life', 'Global Propel', 'SowGo Outreach']) {
  for (const currency of ['USD', 'CAD']) {
    for (const [frequency, label] of Object.entries({ monthly: 'Monthly', weekly: 'Weekly', biweekly: 'Every two weeks' })) {
      for (const [kind, expected] of Object.entries(required)) {
        const m = renderNotice({ ...sample, brand, currency, frequency, kind });
        assert.ok(m.subject.startsWith('[TEST] ' + brand + ' · '));
        assert.deepEqual(Object.keys(m).sort(), ['attachments', 'html', 'subject', 'text']);
        assert.equal(m.attachments.length, 1);
        assert.equal(m.attachments[0].contentId, 'champion-life-gold');
        assert.deepEqual(Buffer.from(m.attachments[0].content, 'base64'), original);
        assert.match(m.html, /src="cid:champion-life-gold"/);
        assert.match(m.html, /bgcolor="#10100f"/);
        assert.match(m.html, /#c59c60/);
        assert.match(m.html, /Children&#39;s &amp; Youth/);
        assert.doesNotMatch(m.html, /<form|<script|<iframe|filter:|transform:/i);
        assert.ok(m.text.includes(sample.fund));
        for (const body of [m.html, m.text]) {
          for (const word of [...expected, legal, label, 'TEST merchant 1376550', 'This is not a tax receipt.',
            brand, currency + ' 1,200.09', '2026-12-26']) assert.ok(body.includes(word), word);
          assert.deepEqual(body.match(/https?:\/\/[^\s"<]+/g), [link]);
          if (['failed', 'lapsed', 'expiry', 'update_link'].includes(kind)) assert.ok(body.includes('Sign in to update your card'));
          if (kind !== 'receipt') assert.ok(!body.includes(tax) && !body.includes(sample.reference));
          if (kind !== 'expiry') assert.doesNotMatch(body, /0049|2027-02/);
          if (kind !== 'failed') assert.doesNotMatch(body, /2026-12-29/);
          assert.doesNotMatch(body, /8548094|private@example|do-not-display|elsewhere|undefined|null/);
        }
        rendered++;
      }
    }
  }
}
assert.equal(rendered, 126);
assert.doesNotMatch(renderNotice({ ...sample, retryOn: null }).text, /try again/);
assert.doesNotMatch(renderNotice({ ...sample, kind: 'expiry', last4: null }).text, /ending in/);
assert.ok(renderNotice({ ...sample, reference: undefined, expiry: null, last4: null, cents: 1 }).text.includes('USD 0.01'));
const refuse = [
  { kind: 'unknown' }, { kind: 'constructor' }, { kind: ['failed'] }, { brand: 'Other' }, { brand: 'Champion Life\r\nBcc: example' },
  { fund: '' }, { fund: '<b>Gifts</b>' }, { fund: 'Gifts\nBcc' }, { fund: '1234 5678 1234 5678' },
  { currency: 'EUR' }, { frequency: 'once' }, { frequency: 'toString' }, { cents: 0 }, { cents: 1.5 },
  { occurredOn: '2026-02-29' }, { retryOn: '2026-10-34' }, { nextDue: 'tomorrow' },
  { kind: 'receipt', reference: '' }, { kind: 'receipt', reference: '1234567890123456' },
  { kind: 'receipt', reference: '<a href="/">' }, { kind: 'expiry', expiry: null },
  { expiry: '2027-13' }, { last4: '12345' }, { last4: 1234 }
];
for (const patch of refuse) assert.throws(() => renderNotice({ ...sample, ...patch }), /Invalid recurring TEST notice/);
console.log('PASS', rendered, 'recurring care templates across 7 events, 3 brands, 3 frequencies and 2 currencies.',
  refuse.length, 'malformed inputs rejected. Original PNG, single sign-in link, legal copy and TEST labels verified.');
