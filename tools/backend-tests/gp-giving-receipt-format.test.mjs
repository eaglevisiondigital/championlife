import assert from 'node:assert/strict';
import { test } from 'node:test';
import { formatGpGivingReceipt } from '../../supabase/functions/_shared/giving/gp-giving-receipt.mjs';

const online = {
  fundName: 'Main Church', amountMinor: 1050, state: 'submitted',
  transactionReference: 'gp_tx_fixture-online', statementDescriptor: 'CHAMPION LIFE ONLINE',
};
const youth = {
  fundName: 'Youth', amountMinor: 375, state: 'settled',
  transactionReference: 'gp_tx_fixture-youth', statementDescriptor: 'CHAMPION LIFE YOUTH',
};
const kids = { fundName: 'Children’s', amountMinor: 75, state: 'failed' };
const checkout = { id: 'checkout-fixture', currency: 'USD', totalMinor: 1500, chargedMinor: 1425, legs: [online, youth, kids] };

test('one receipt lists each designation and totals only the successful charges', () => {
  assert.deepEqual(formatGpGivingReceipt(checkout), {
    subject: 'Your giving rehearsal receipt',
    text: [
      'Checkout checkout-fixture',
      '',
      'Main Church · $10.50 · Submitted · Statement descriptor CHAMPION LIFE ONLINE · Transaction ID gp_tx_fixture-online',
      'Youth · $3.75 · Settled · Statement descriptor CHAMPION LIFE YOUTH · Transaction ID gp_tx_fixture-youth',
      'Children’s · $0.75 · Failed (no charge)',
      '',
      'Total charged $14.25',
      'This rehearsal receipt is for testing only.',
    ].join('\n'),
  });
});

test('receipt requires final states, independent processor evidence, and a matching charge total', () => {
  for (const update of [{ state: 'pending' }, { statementDescriptor: undefined }, { transactionReference: ' ' }]) {
    assert.throws(() => formatGpGivingReceipt({ ...checkout, legs: [{ ...online, ...update }, youth, kids] }));
  }
  assert.throws(() => formatGpGivingReceipt({ ...checkout, chargedMinor: 1500 }));
  assert.throws(() => formatGpGivingReceipt({ ...checkout, chargedMinor: 0, legs: [kids] }));
});

test('a reversed line retains its recorded transaction evidence on the receipt', () => {
  const receipt = formatGpGivingReceipt({ ...checkout, chargedMinor: 1050, legs: [online, { ...youth, state: 'refunded' }] });
  assert.match(receipt.text, /Youth · \$3\.75 · Refunded · Statement descriptor CHAMPION LIFE YOUTH · Transaction ID gp_tx_fixture-youth/);
  assert.match(receipt.text, /Total charged \$10\.50/);
});
