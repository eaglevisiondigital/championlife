const chargedStates = new Set(['submitted', 'settled']);
const statuses = {
  submitted: 'Submitted',
  settled: 'Settled',
  failed: 'Failed (no charge)',
  voided: 'Voided (no charge)',
  refunded: 'Refunded',
};

function receiptValue(value) {
  if (typeof value !== 'string' || !value.trim() || /[\u0000-\u001f\u007f\u0085\u2028\u2029]/u.test(value)) {
    throw new Error('Receipt line is missing valid payment evidence');
  }
  return value;
}

export function formatGpGivingReceipt(checkout) {
  const money = new Intl.NumberFormat('en-US', {
    style: 'currency', currency: checkout.currency, minimumFractionDigits: 2, maximumFractionDigits: 2,
  });
  let chargedMinor = 0;
  const lines = checkout.legs.map(({ fundName, amountMinor, state, transactionReference, statementDescriptor }) => {
    if (!Number.isSafeInteger(amountMinor) || amountMinor < 1 || !Object.hasOwn(statuses, state)) {
      throw new Error('Receipt line is missing a finalized amount and status');
    }
    const line = `${receiptValue(fundName)} · ${money.format(amountMinor / 100)} · ${statuses[state]}`;
    if (state === 'failed') return line;
    if (chargedStates.has(state)) chargedMinor += amountMinor;
    return `${line} · Statement descriptor ${receiptValue(statementDescriptor)} · Transaction ID ${receiptValue(transactionReference)}`;
  });
  if (chargedMinor === 0 || chargedMinor !== checkout.chargedMinor) {
    throw new Error('Receipt total does not match the completed charges');
  }
  return {
    subject: 'Your giving rehearsal receipt',
    text: [
      `Checkout ${receiptValue(checkout.id)}`,
      '',
      ...lines,
      '',
      `Total charged ${money.format(chargedMinor / 100)}`,
      'This rehearsal receipt is for testing only.',
    ].join('\n'),
  };
}
