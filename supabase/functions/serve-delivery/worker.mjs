const UUID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const NO_SEND_DOMAIN = /\.(?:invalid|test|example)$/i;
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const DISPLAY = {
  request: {
    subject: 'New serving request',
    intro: 'You have a new serving request. Please accept or decline it in My Serving.',
    action: 'Respond in My Serving'
  },
  confirmed: {
    subject: 'Serving assignment confirmed',
    intro: 'Your team leader confirmed the following serving assignment.',
    action: 'Open My Serving'
  },
  week_reminder: {
    subject: 'Week-ahead serving summary',
    intro: 'Here are your confirmed serving assignments for the service day ahead.',
    action: 'Open My Serving'
  },
  day_reminder: {
    subject: 'Day-before serving reminder',
    intro: 'You are confirmed to serve. Your assignment details are below.',
    action: 'Open My Serving'
  }
};

export function serveDeliveryConfig(env) {
  return {
    enabled: env('SERVE_DELIVERY_MODE') === 'live',
    supabaseUrl: env('SUPABASE_URL'),
    serviceKey: env('SUPABASE_SERVICE_ROLE_KEY'),
    invokeSecret: env('SERVE_DELIVERY_INVOKE_SECRET'),
    siteOrigin: env('SERVE_DELIVERY_SITE_ORIGIN'),
    resendKey: env('SERVE_RESEND_API_KEY'),
    emailFrom: env('SERVE_EMAIL_FROM')
  };
}

function secureOrigin(value) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && url.origin === value;
  } catch {
    return false;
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

function htmlText(value) {
  return String(value).replace(/[&<>"']/g, char => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[char]);
}

function label(value, maxLength = 150) {
  if (typeof value !== 'string') throw new Error('Serving email details unavailable');
  const result = value.replace(/[\u0000-\u001f\u007f]/g, ' ').trim();
  if (!result || result.length > maxLength) throw new Error('Serving email details unavailable');
  return result;
}

function formatServing(entry) {
  const date = new Date(entry.starts_at);
  const time = new Intl.DateTimeFormat('en-US', {
    weekday: 'long', month: 'long', day: 'numeric', year: 'numeric',
    hour: 'numeric', minute: '2-digit', timeZoneName: 'short', timeZone: entry.time_zone
  }).format(date);
  return {
    title: `${label(entry.team)} · ${label(entry.position)}`,
    detail: `${label(entry.service)} · ${time}`
  };
}

export function serveDeliveryMessage(intent, siteOrigin) {
  if (!secureOrigin(siteOrigin) || !SLUG.test(intent.tenant_slug) || !Object.hasOwn(DISPLAY, intent.kind)
      || !Array.isArray(intent.assignments) || !intent.assignments.length) {
    throw new Error('Serving email details unavailable');
  }

  const display = DISPLAY[intent.kind];
  const link = new URL('/my-serving.html', siteOrigin);
  link.searchParams.set('organization', intent.tenant_slug);
  if (intent.kind === 'request' && UUID.test(intent.assignments[0].id)) {
    link.hash = `request-${intent.assignments[0].id}`;
  }
  const firstName = label(intent.first_name, 100);
  const tenant = label(intent.tenant_name);
  const module = label(intent.label, 100);
  const assignments = intent.assignments.map(formatServing);
  let subject = display.subject;
  if (intent.kind === 'week_reminder' && intent.reminder_days !== 7) subject = 'Upcoming serving summary';
  if (intent.kind === 'day_reminder' && intent.reminder_days !== 1) subject = 'Upcoming serving reminder';

  const text = [
    `Hi ${firstName},`, display.intro,
    assignments.map(entry => `${entry.title}\n${entry.detail}`).join('\n\n'),
    `${display.action}: ${link.href}`, `${tenant} · ${module}`
  ].join('\n\n');
  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${htmlText(subject)}</title>
</head>
<body style="margin:0;background:#eff3f3;color:#203332;font:16px/1.55 Arial,sans-serif">
<main style="box-sizing:border-box;max-width:620px;width:100%;margin:28px auto;padding:28px;background:#fff;border:1px solid #cad8d6">
<p style="color:#3e615e;margin:0">${htmlText(tenant)} · ${htmlText(module)}</p>
<h1 style="font-size:27px;line-height:1.2;margin:10px 0 20px">${htmlText(subject)}</h1>
<p>Hi ${htmlText(firstName)},</p>
<p>${htmlText(display.intro)}</p>
<ul style="padding:0 0 0 24px;margin:24px 0">
${assignments.map(entry => `<li style="padding-bottom:12px"><strong>${htmlText(entry.title)}</strong><br>${htmlText(entry.detail)}</li>`).join('\n')}
</ul>
<p><a href="${htmlText(link.href)}" style="display:inline-block;background:#146258;color:#fff;padding:12px 18px;border-radius:5px;text-decoration:none;font-weight:bold">${htmlText(display.action)}</a></p>
</main>
</body>
</html>`;
  return { subject, text, html };
}

export function serveDeliveryRpc(config, fetcher = fetch) {
  return async (action, id = null, lease = null, data = {}) => {
    const response = await fetcher(new URL('/rest/v1/rpc/serve_delivery', config.supabaseUrl), {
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
    if (!response.ok) throw new Error('Serving delivery persistence unavailable');
    return response.json();
  };
}

export function serveDeliverySender(config, fetcher = fetch) {
  return async (id, body) => {
    const recipient = JSON.parse(body).to?.[0];
    if (!EMAIL.test(recipient ?? '') || (!config.syntheticTransport && NO_SEND_DOMAIN.test(recipient))) {
      return { state: 'failed', code: 'recipient_unavailable' };
    }
    try {
      const response = await fetcher('https://api.resend.com/emails', {
        method: 'POST',
        redirect: 'error',
        headers: {
          Authorization: `Bearer ${config.resendKey}`,
          'Content-Type': 'application/json',
          'Idempotency-Key': `serve-teams-v1/${id}`
        },
        body,
        signal: AbortSignal.timeout(8000)
      });
      const receipt = await response.json().catch(() => null);
      if (response.ok && typeof receipt?.id === 'string' && UUID.test(receipt.id)) {
        return { state: 'accepted', provider_id: receipt.id };
      }
      const code = `provider_http_${response.status}`;
      if (response.status === 409 && receipt?.name !== 'concurrent_idempotent_requests') return { state: 'held', code };
      if (response.ok || [408, 409, 429].includes(response.status) || response.status >= 500) {
        return { state: 'retry', code };
      }
      return { state: 'failed', code };
    } catch {
      return { state: 'retry', code: 'provider_response_unconfirmed' };
    }
  };
}

export function createServeDeliveryHandler(config, { fetcher = fetch, rpc, send } = {}) {
  const ready = config.enabled && secureOrigin(config.supabaseUrl) && config.serviceKey
    && typeof config.invokeSecret === 'string' && config.invokeSecret.length >= 32;
  const mailReady = secureOrigin(config.siteOrigin) && config.resendKey && config.emailFrom;
  const reply = (status, data) => Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } });

  return async request => {
    if (request.method !== 'POST') return reply(405, { state: 'unavailable' });
    if (!ready) return reply(503, { state: 'disabled' });
    const auth = request.headers.get('authorization') ?? '';
    if (!equalSecret(auth, `Bearer ${config.invokeSecret}`)) return reply(403, { state: 'unavailable' });
    const persist = rpc ?? serveDeliveryRpc(config, fetcher);
    const deliver = send ?? serveDeliverySender(config, fetcher);
    const counts = {};
    const tally = state => { counts[state] = (counts[state] ?? 0) + 1; };

    async function drain() {
      for (let index = 0; index < 4; index++) {
        const claim = await persist('claim');
        if (claim.state === 'empty') return;
        if (['held', 'cancelled'].includes(claim.state)) {
          tally(claim.state);
          continue;
        }
        if (claim.state !== 'sending' || !UUID.test(claim.id) || !UUID.test(claim.lease)) {
          throw new Error('Serving delivery claim unavailable');
        }
        let message;
        try {
          message = serveDeliveryMessage(claim, config.siteOrigin);
        } catch {
          const result = await persist('result', claim.id, claim.lease, { state: 'held', code: 'invalid_message' });
          tally(result.state);
          continue;
        }
        const body = JSON.stringify({ from: config.emailFrom, to: [claim.destination], ...message });
        const start = await persist('start', claim.id, claim.lease, { body });
        if (start.state !== 'started') {
          tally(start.state);
          continue;
        }
        const outcome = await deliver(claim.id, start.body);
        const result = await persist('result', claim.id, claim.lease, outcome);
        tally(result.state);
      }
    }

    try {
      const queued = await persist('queue');
      if (!mailReady) return reply(200, { state: 'notices_queued', reminders: queued.count });
      const batches = await Promise.allSettled([drain(), drain()]);
      if (batches.some(result => result.status === 'rejected')) throw new Error('Serving delivery batch unconfirmed');
      return reply(200, { state: 'processed', reminders: queued.count, counts });
    } catch {
      return reply(503, { state: 'unconfirmed', counts });
    }
  };
}
