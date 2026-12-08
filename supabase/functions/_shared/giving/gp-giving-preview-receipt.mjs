import { gpUuid } from './gp-giving-rehearsal.mjs';

export function readGpGivingPreviewReceipt(env, fetcher = fetch) {
  const key = env('GP_GIVING_PREVIEW_RESEND_API_KEY');
  const from = env('GP_GIVING_PREVIEW_RECEIPT_FROM');
  const recipient = env('GP_GIVING_PREVIEW_RECEIPT_TO');
  if (!key || !from || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipient ?? '') ||
      /\.(?:invalid|test|example|localhost)$/i.test(recipient)) return null;

  return {
    recipient,
    messaging: {
      async sendEmail({ to, subject, text, idempotencyKey }) {
        // A preview checkout can only send to the configured proof inbox.
        if (to !== recipient) throw new Error('Preview receipt recipient changed');
        const response = await fetcher('https://api.resend.com/emails', {
          method: 'POST',
          redirect: 'error',
          signal: AbortSignal.timeout(8000),
          headers: {
            Authorization: `Bearer ${key}`,
            'Content-Type': 'application/json',
            'Idempotency-Key': idempotencyKey,
          },
          body: JSON.stringify({ from, to: [to], subject, text }),
        });
        if (!response.ok) throw new Error('Preview receipt dispatch unavailable');
        const { id } = await response.json();
        if (typeof id !== 'string' || !gpUuid.test(id)) throw new Error('Preview receipt dispatch unconfirmed');
        return { recipient: to, messageId: id };
      },
    },
  };
}
