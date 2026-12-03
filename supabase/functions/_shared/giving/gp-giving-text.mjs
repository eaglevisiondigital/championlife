const encoder = new TextEncoder();
const hex = (buffer) => Array.from(new Uint8Array(buffer), (byte) => byte.toString(16).padStart(2, '0')).join('');

export function parseGpGivingText(body) {
  const command = body.trim();
  if (/^give$/i.test(command)) return { command: 'give', amountCents: null };
  const amount = /^give[ \t]+\$?([0-9]{1,6})(?:\.([0-9]{1,2}))?$/i.exec(command);
  if (amount) {
    const amountCents = Number(amount[1]) * 100 + Number((amount[2] ?? '').padEnd(2, '0'));
    if (amountCents >= 1 && amountCents <= 99_999_999) return { command: 'amount', amountCents };
  }
  return { command: 'usage', amountCents: null };
}

/**
 * @typedef {{idempotencyKey: string, to: string, text: string}} TextDelivery
 * @typedef {TextDelivery & {subject: string}} ReceiptDelivery
 * @typedef {{sendSms: (message: TextDelivery) => Promise<void>, sendEmail: (message: ReceiptDelivery) => Promise<void>}} GivingMessagingProvider
 */

/** @returns {GivingMessagingProvider & {messages: () => Array<TextDelivery & {channel: string, subject?: string}>}} */
export function createFakeGpGivingMessaging() {
  const captures = new Map();
  async function capture(channel, { idempotencyKey, to, text, subject }) {
    const message = { channel, idempotencyKey, to, text, ...(subject === undefined ? {} : { subject }) };
    if (!captures.has(idempotencyKey)) captures.set(idempotencyKey, message);
  }
  return {
    sendSms: (message) => capture('sms', message),
    sendEmail: (message) => capture('email', message),
    messages: () => Array.from(captures.values(), (message) => ({ ...message })),
  };
}

async function setupTokenFor(key, organizationId, messageId, phone) {
  // Scoped deterministic tokens allow a provider retry to reproduce the same link.
  // Only the token hash is persisted by the store.
  const signingKey = await crypto.subtle.importKey('raw', encoder.encode(key), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const data = encoder.encode(JSON.stringify(['gp-giving-text-setup-v1', organizationId, messageId, phone]));
  return hex(await crypto.subtle.sign('HMAC', signingKey, data));
}

function setupLink(origin, token) {
  const url = new URL('/gp-giving-enrollment.html', origin);
  url.hash = new URLSearchParams({ setup: token }).toString();
  return url.href;
}

const usage = 'Text GIVE followed by an amount, such as GIVE 25, to rehearse a gift.';

export function createGpGivingText({ store, ledger, messaging, organizationId, fundId, setupKey, enrollmentOrigin }) {
  return {
    async receive({ messageId, from, body }) {
      const { command, amountCents } = parseGpGivingText(body);
      const token = await setupTokenFor(setupKey, organizationId, messageId, from);
      const setupHash = hex(await crypto.subtle.digest('SHA-256', encoder.encode(token)));
      const event = await store.begin({ organizationId, messageId, from, command, amountCents, fundId, setupHash });
      // All message attempts use delivery-specific keys tied to the ingress record.
      const idempotencyKey = `gp-giving:sms:${event.requestId}`;
      const sendSms = (text) => messaging.sendSms({ idempotencyKey, to: from, text });

      switch (event.kind) {
        case 'usage':
        case 'amount':
          await sendSms(usage);
          return { outcome: 'amount_required' };
        case 'unavailable':
          await sendSms('Text giving rehearsal is unavailable for this number. Use the regular giving page.');
          return { outcome: 'unavailable' };
        case 'setup_inactive':
          return { outcome: 'setup_inactive' };
        case 'setup': {
          const link = setupLink(enrollmentOrigin, token);
          await sendSms(`Set up text giving rehearsal within 15 minutes at ${link}. Text GIVE with an amount after setup.`);
          return { outcome: 'setup_required' };
        }
        case 'charge':
          break;
        default:
          throw new Error('Invalid GP giving text event result');
      }

      const checkout = await ledger.createCheckout({
        organizationId,
        personId: event.personId,
        householdId: event.householdId,
        requestKey: `gp-text:${event.requestId}`,
        designations: [{ fundId: event.fundId, amountCents: event.amountCents }],
        source: 'sms',
      });
      const submitted = await ledger.submitCheckout({
        organizationId,
        personId: event.personId,
        checkoutId: checkout.id,
        vaultReference: event.vaultReference,
      });
      const [leg] = submitted.legs;
      if (submitted.legs.length !== 1 || leg.fundId !== event.fundId || leg.amountMinor !== event.amountCents) {
        throw new Error('Invalid GP giving text checkout');
      }

      if (leg.state === 'failed') {
        await sendSms('The gift could not be submitted during rehearsal.');
        return { outcome: 'failed', checkoutId: submitted.id };
      }
      if (!['submitted', 'settled'].includes(leg.state)) return { outcome: leg.state, checkoutId: submitted.id };

      const amount = new Intl.NumberFormat('en-US', { style: 'currency', currency: submitted.currency }).format(leg.amountMinor / 100);
      const detail = `${amount} to ${leg.fundName}`;
      await sendSms(`Your rehearsal gift of ${detail} was ${leg.state}. This message records a rehearsal only.`);
      await messaging.sendEmail({
        idempotencyKey: `gp-giving:email:${event.requestId}`,
        to: event.email,
        subject: 'Your text giving rehearsal receipt',
        text: [
          `Your rehearsal gift of ${detail} was ${leg.state}.`,
          `Reference ${submitted.id}.`,
          'This rehearsal receipt is for testing only.',
        ].join('\n\n'),
      });
      return { outcome: leg.state, checkoutId: submitted.id };
    },
  };
}
