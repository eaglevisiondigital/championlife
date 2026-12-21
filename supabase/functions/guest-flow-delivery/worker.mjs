const UUID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE = /^\+[1-9]\d{7,14}$/;
const TWILIO_MESSAGE_ID = /^SM[0-9a-f]{32}$/i;
const STAFF_HREF = /^\/staff-guests\.html#(?:first-time|second-time|follow-up|decision-cards|prayer-requests)$/;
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

// Use the Champion Life account email layout. Guest names and requests stay in the staff dashboard.
function staffNotice(title, url) {
  const instruction = 'Sign in to the Guest Team dashboard to view the details.';
  return {
    subject: title,
    text: [title + '.', instruction, url, 'Champion Life Church'].join('\n\n'),
    html: '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
      `<title>${title}</title></head><body style="margin:0;background:#eef2f5;color:#162638;font:16px/1.5 Arial,sans-serif;">` +
      '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#eef2f5;"><tr><td align="center" style="padding:24px 12px;">' +
      '<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:100%;max-width:600px;background:#fff;">' +
      '<tr><td bgcolor="#152438" style="padding:24px 28px;border-bottom:4px solid #bd965d;">' +
      '<img src="https://championlifefwb.com/assets/images/logo-gold.png" width="180" alt="Champion Life Church" style="display:block;width:180px;max-width:100%;height:auto;border:0;"></td></tr>' +
      `<tr><td style="padding:28px;"><h1>${title}</h1><p>${instruction}</p>` +
      '<table role="presentation" cellpadding="0" cellspacing="0" style="margin:24px 0;"><tr><td bgcolor="#233b5a" style="border-radius:6px;">' +
      `<a href="${url.replaceAll('&', '&amp;').replaceAll('"', '&quot;')}" style="display:inline-block;padding:12px 18px;color:#fff;font-weight:bold;text-decoration:none;">Open Guest Team</a>` +
      '</td></tr></table><p>Champion Life Church</p></td></tr></table></td></tr></table></body></html>'
  };
}

export function guestDeliveryMessage(claim, siteOrigin) {
  if (!origin(siteOrigin)) throw new Error('Guest delivery origin unavailable');
  if (claim.recipient === 'staff' && typeof claim.href === 'string' && STAFF_HREF.test(claim.href) && claim.channel === 'email' &&
      typeof claim.title === 'string' && /^[a-z -]{1,100}$/i.test(claim.title)) {
    return staffNotice(claim.title, siteOrigin + claim.href);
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
  return {
    subject: gift ? 'Your second-visit gift and Dream Track' : 'Your invitation to Dream Track',
    text: [
      manual ? 'Thank you for connecting with Champion Life!' : 'Thank you for coming back to Champion Life!',
      ...(gift ? [reminder] : []),
      'Dream Track is a seven-lesson course that helps you learn about Champion Life and take your next step toward serving.',
      `Learn more and sign up: ${signupUrl}`
    ].join('\n\n')
  };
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
      from: config.emailFrom, to: [claim.destination], subject: message.subject, text: message.text, html: message.html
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
  const email = Boolean(config.resendKey && config.emailFrom);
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
