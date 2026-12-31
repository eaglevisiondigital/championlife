import { brandedEmail, directions } from './email.mjs';

const UUID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE = /^\+[1-9]\d{7,14}$/;
const TWILIO_MESSAGE_ID = /^SM[0-9a-f]{32}$/i;
const STAFF_HREF = /^\/staff-guests\.html#(?:first-time|second-time|decision-cards|prayer-requests)$/;
const SIGNUP_PATH = '/guest-dream-track.html';
const GUEST_KINDS = ['second-visit', 'third-visit', 'manual-follow-up'];

export function guestDeliveryConfig(env) {
  return {
    enabled: env('GUEST_DELIVERY_MODE') === 'live',
    supabaseUrl: env('SUPABASE_URL'),
    serviceKey: env('SUPABASE_SERVICE_ROLE_KEY'),
    invokeSecret: env('GUEST_DELIVERY_INVOKE_SECRET'),
    siteOrigin: env('GUEST_FLOW_SITE_ORIGIN'),
    resendKey: env('GUEST_RESEND_API_KEY'),
    emailFrom: env('GUEST_EMAIL_FROM'),
    twilioAccount: env('GUEST_TWILIO_ACCOUNT_SID'),
    twilioToken: env('GUEST_TWILIO_AUTH_TOKEN'),
    twilioMessagingService: env('GUEST_TWILIO_MESSAGING_SERVICE_SID')
  };
}

function origin(value) {
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'https:' && parsed.origin === value ? parsed.origin : null;
  } catch {
    return null;
  }
}

function equalSecret(received, expected) {
  if (received.length !== expected.length) return false;
  let difference = 0;
  for (let index = 0; index < expected.length; index++) {
    difference |= received.charCodeAt(index) ^ expected.charCodeAt(index);
  }
  return difference === 0;
}

export function guestDeliveryRpc(config, fetcher = fetch) {
  return async (action, id = null, lease = null, data = {}) => {
    const response = await fetcher(new URL('/rest/v1/rpc/guest_flow_delivery', config.supabaseUrl), {
      method: 'POST',
      redirect: 'error',
      headers: {
        apikey: config.serviceKey,
        Authorization: `Bearer ${config.serviceKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ p_action: action, p_id: id, p_lease: lease, p_data: data }),
      signal: AbortSignal.timeout(8000)
    });
    if (!response.ok) throw new Error('Guest delivery persistence unavailable');
    return response.json();
  };
}

// Accept a team mailbox only. Normalize the display name for every guest email.
function teamSender(value) {
  const match = /^(?:[^<>\r\n]+<)?((?:connect|welcome|guests|hello|info|no-?reply)@(?:[a-z0-9-]+\.)*championlifefwb\.com)>?$/i.exec(value ?? '');
  return match ? `Champion Life <${match[1]}>` : null;
}

export function guestDeliveryMessage(claim, siteOrigin) {
  if (!origin(siteOrigin)) throw new Error('Guest delivery origin unavailable');
  if (claim.recipient === 'staff' && STAFF_HREF.test(claim.href) && claim.channel === 'email' &&
      typeof claim.title === 'string' && /^[a-z -]{1,100}$/i.test(claim.title)) {
    const first = claim.kind === 'first-visit';
    return brandedEmail({
      subject: claim.title,
      eyebrow: 'Guest Team',
      heading: first ? 'A new guest is here.' : claim.title,
      paragraphs: first ? [
        'Someone filled out a Connection Card on their first visit to Champion Life.',
        'Open the Guest Team dashboard to see their card. Check who’s following up so one person can reach out and welcome them by name.'
      ] : ['Sign in to the Guest Team dashboard to review the details and coordinate the next step.'],
      label: 'Open Guest Team',
      href: siteOrigin + claim.href
    });
  }
  if (claim.recipient === 'guest' && claim.kind === 'first-visit' && claim.channel === 'email') {
    return brandedEmail({
      subject: 'Welcome to Champion Life',
      eyebrow: 'Welcome to Champion Life',
      heading: 'We’re glad you came.',
      paragraphs: [
        'Thank you for visiting Champion Life and filling out a Connection Card. We’d love to get to know you beyond the name on your card.',
        'Join us again this Sunday at 10:30 AM. Stop by the Connect Table and tell us what brought you here. We’ll be glad to introduce you to someone who shares your interests.'
      ],
      label: 'Get Directions',
      href: directions
    });
  }
  if (claim.recipient !== 'guest' || !GUEST_KINDS.includes(claim.kind)) throw new Error('Guest delivery intent unavailable');
  const signupPath = claim.signup_path;
  if (signupPath !== SIGNUP_PATH) throw new Error('Dream Track link unavailable');
  const signupUrl = siteOrigin + signupPath;
  const manual = claim.kind === 'manual-follow-up';
  const gift = claim.kind === 'second-visit' && claim.gift_reminder === true;
  const reminder = 'Please stop by the Connect Table to pick up your second-visit gift.';
  if (claim.channel === 'sms') {
    return {
      text: [
        manual ? 'Champion Life: Thanks for connecting with us.' : 'Champion Life: Thanks for visiting us again.',
        `Learn about Dream Track and sign up: ${signupUrl}`,
        gift ? reminder : '',
        'Reply STOP to opt out.'
      ].filter(Boolean).join(' ')
    };
  }
  return brandedEmail({
    subject: gift ? 'Your second-visit gift and Dream Track' : 'Your invitation to Dream Track',
    eyebrow: 'Dream Track',
    heading: manual ? 'Find your place to serve.' : 'Welcome back!',
    paragraphs: [
      manual ? 'Thank you for connecting with Champion Life!' : 'Thank you for coming back to Champion Life!',
      ...(gift ? [reminder] : []),
      'In seven short lessons, Dream Track introduces you to Champion Life and helps you find a way to serve that fits your gifts.'
    ],
    label: 'Explore Dream Track',
    href: signupUrl
  });
}

function providerOutcome(response, body, channel) {
  const code = `provider_http_${response.status}`;
  const id = channel === 'email' ? body?.id : body?.sid;
  if (response.ok && typeof id === 'string' && (channel === 'email' ? UUID : TWILIO_MESSAGE_ID).test(id)) {
    // A synchronous terminal failure is possible even with a created SMS record.
    if (channel === 'sms' && ['failed', 'undelivered', 'canceled'].includes(body.status)) {
      return { state: 'failed', code: 'provider_message_rejected' };
    }
    return { state: 'accepted', provider_id: id };
  }
  if (response.status === 429) return { state: 'retry', code };
  if (channel === 'email' && response.status === 409 && body?.name === 'concurrent_idempotent_requests') {
    return { state: 'retry', code };
  }
  if (response.status === 409) return { state: 'held', code };
  if (response.ok || response.status === 408 || response.status >= 500) {
    return { state: channel === 'email' ? 'retry' : 'held', code: 'provider_response_unconfirmed' };
  }
  return { state: 'failed', code };
}

export function guestDeliverySender(config, fetcher = fetch) {
  return async (claim, message) => {
    const email = claim.channel === 'email';
    if (email ? !EMAIL.test(claim.destination) : !PHONE.test(claim.destination)) {
      return { state: 'failed', code: 'recipient_invalid' };
    }
    if (email && !teamSender(config.emailFrom)) return { state: 'held', code: 'sender_invalid' };
    const endpoint = email ? 'https://api.resend.com/emails'
      : `https://api.twilio.com/2010-04-01/Accounts/${config.twilioAccount}/Messages.json`;
    const headers = email ? {
      Authorization: `Bearer ${config.resendKey}`,
      'Content-Type': 'application/json',
      'Idempotency-Key': `guest-flow-v1/${claim.id}`
    } : {
      Authorization: `Basic ${btoa(`${config.twilioAccount}:${config.twilioToken}`)}`,
      'Content-Type': 'application/x-www-form-urlencoded'
    };
    const body = email ? JSON.stringify({
      from: teamSender(config.emailFrom), html: message.html, attachments: message.attachments, to: [claim.destination], subject: message.subject, text: message.text
    }) : new URLSearchParams({
      To: claim.destination, MessagingServiceSid: config.twilioMessagingService, Body: message.text
    });
    try {
      const response = await fetcher(endpoint, { method: 'POST', redirect: 'error', headers, body, signal: AbortSignal.timeout(8000) });
      const result = await response.json().catch(() => null);
      return providerOutcome(response, result, claim.channel);
    } catch {
      // Resend can retry the exact same key. Twilio may already have created the
      // message when the POST loses its response, so leave it for review.
      return { state: email ? 'retry' : 'held', code: 'provider_response_unconfirmed' };
    }
  };
}

export function createGuestDeliveryHandler(config, { fetcher = fetch, rpc, send } = {}) {
  const configReady = config.enabled && origin(config.supabaseUrl) && config.serviceKey &&
    origin(config.siteOrigin) && typeof config.invokeSecret === 'string' && config.invokeSecret.length >= 32;
  const email = Boolean(config.resendKey && teamSender(config.emailFrom));
  const sms = /^AC[0-9a-f]{32}$/i.test(config.twilioAccount ?? '') && Boolean(config.twilioToken) &&
    /^MG[0-9a-f]{32}$/i.test(config.twilioMessagingService ?? '');
  const respond = (status, body) => new Response(JSON.stringify(body), {
    status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }
  });
  return async request => {
    if (request.method !== 'POST') return respond(405, { state: 'unavailable' });
    if (!configReady || (!email && !sms)) return respond(503, { state: 'disabled' });
    const authorization = request.headers.get('authorization') ?? '';
    if (!equalSecret(authorization, `Bearer ${config.invokeSecret}`)) return respond(403, { state: 'unavailable' });
    const persist = rpc ?? guestDeliveryRpc(config, fetcher);
    const deliver = send ?? guestDeliverySender(config, fetcher);
    const counts = {};
    async function drain() {
      for (let index = 0; index < 4; index++) {
        const claim = await persist('claim', null, null, { email, sms });
        if (claim.state === 'empty') return;
        if (claim.state !== 'sending' || !UUID.test(claim.id) || !UUID.test(claim.lease) ||
            !['email', 'sms'].includes(claim.channel)) throw new Error('Guest delivery claim unavailable');
        let message;
        try {
          message = guestDeliveryMessage(claim, config.siteOrigin);
        } catch {
          await persist('result', claim.id, claim.lease, { state: 'held', code: 'invalid_message' });
          counts.held = (counts.held ?? 0) + 1;
          continue;
        }
        const result = await deliver(claim, message);
        const { state } = await persist('result', claim.id, claim.lease, result);
        counts[state] = (counts[state] ?? 0) + 1;
      }
    }
    const results = await Promise.allSettled([drain(), drain(), drain()]);
    if (results.some(result => result.status === 'rejected')) return respond(503, { state: 'unconfirmed', counts });
    return respond(200, { state: 'processed', counts });
  };
}
