const PRODUCTION_PROJECT = 'https://exdocjbmylgxssanymjk.supabase.co';
const PRODUCTION_ORIGIN = 'https://championlifefwb.com';
const NO_PREVIEW_PROJECTS = new Set([
  PRODUCTION_PROJECT,
  'https://bkbmjisprwmkptywtmih.supabase.co',
  'https://niyovbgoalulzkhbvebt.supabase.co',
  'https://unyjjdymahfsbwmravbk.supabase.co'
]);
const PREVIEW_ORIGIN = /^https:\/\/deploy-preview-[1-9]\d*--championlifechurch\.netlify\.app$/;
const PROJECT = /^https:\/\/[a-z0-9]{20}\.supabase\.co$/;
const UUID = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const EMAIL = /^[^\s\p{Cc},<>@]+@[^\s\p{Cc},<>@]+\.[^\s\p{Cc},<>@]+$/u;
const JWT = /^[\w-]+\.[\w-]+\.[\w-]+$/;
const TEST_RECIPIENT = 'dt-58@muse.ai';
const SENDER = 'SowGo Outreach <outreach@auth.championlifefwb.com>';
const LOGO = `${PRODUCTION_ORIGIN}/assets/images/sowgo-logo.png`;
const DEDUPE_PREFIX = 'sowgo-campaign-email-v1/';
const CHUNK_SIZE = 5;
const pause = milliseconds => new Promise(resolve => setTimeout(resolve, milliseconds));

class RequestError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export function campaignEmailConfig(env) {
  return {
    url: env('SUPABASE_URL'),
    anonKey: env('SUPABASE_ANON_KEY'),
    serviceKey: env('SUPABASE_SERVICE_ROLE_KEY'),
    resendKey: env('MINDEN_RESEND_API_KEY'),
    previewOrigin: env('SOWGO_CAMPAIGN_EMAIL_PREVIEW_ORIGIN')
  };
}

function draft(input) {
  const { subject, body, html } = input ?? {};
  if (typeof subject !== 'string' || !subject.trim() || subject.length > 200 || /[\p{Cc}\u2028\u2029]/u.test(subject) ||
      typeof body !== 'string' || !body.trim() || body.length > 8000 || /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/u.test(body)) {
    throw new RequestError(400, 'Enter a subject up to 200 characters and a message up to 8,000 characters.');
  }
  const copy = { subject, body: body.replace(/\r\n?/g, '\n') };
  if (html !== undefined) {
    if (typeof html !== 'string' || !html.trim() || html.length > 90000 ||
        /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f]/u.test(html)) {
      throw new RequestError(400, 'Enter an HTML body of up to 90,000 characters or leave it blank for plain text.');
    }
    copy.html = html;
  }
  return copy;
}

const escapeHtml = value => value.replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
})[char]);

function buttonUrl(line) {
  if (!/^https:\/\/[^\s<>"']+$/i.test(line)) return null;
  try {
    const url = new URL(line);
    return url.hostname && !url.username && !url.password ? url.href : null;
  } catch {
    return null;
  }
}

function textSections(body, personalize) {
  const sections = [];
  let paragraph = [];
  function flush() {
    if (paragraph.length) sections.push(`<p style="margin:0 0 16px;">${paragraph.join('<br>')}</p>`);
    paragraph = [];
  }
  for (const line of body.split('\n')) {
    const link = buttonUrl(line.trim());
    if (link) {
      flush();
      sections.push('<table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 0 20px;max-width:100%;">' +
        '<tr><td bgcolor="#963a20" style="border-radius:6px;">' +
        `<a href="${escapeHtml(link)}" style="display:inline-block;padding:12px 18px;color:#fff;font-weight:bold;text-decoration:none;overflow-wrap:anywhere;">${escapeHtml(line.trim())}</a>` +
        '</td></tr></table>');
    } else if (line.trim()) {
      paragraph.push(escapeHtml(personalize(line)));
    } else {
      flush();
    }
  }
  flush();
  return sections.join('');
}

// Parse fragments and complete documents in the same way. Reject active content
// before queueing, and only substitute names into text nodes, never markup or CSS.
function brandedSections(source, personalize, parser) {
  const document = parser.parse(source);
  const root = document.childNodes.find(node => node.tagName === 'html');
  const head = root.childNodes.find(node => node.tagName === 'head');
  const body = root.childNodes.find(node => node.tagName === 'body');
  const unsupported = /^(script|iframe|frame|frameset|object|embed|applet|base|form|input|button|textarea|select|template|noscript|plaintext|xmp|noembed|noframes|link)$/;
  const activeError = () => new RequestError(400, 'Use email HTML with inline styles or style blocks. Remove scripts, forms, embedded pages and active content.');
  function visit(node, depth) {
    if (depth > 100) throw new RequestError(400, 'The HTML body is nested too deeply.');
    if (node.tagName && (node.namespaceURI !== 'http://www.w3.org/1999/xhtml' || unsupported.test(node.tagName))) {
      throw activeError();
    }
    for (const { name, value } of node.attrs ?? []) {
      if (/^(on|srcdoc$|formaction$)/.test(name) ||
          (name === 'http-equiv' && !/^(content-type|x-ua-compatible)$/i.test(value))) throw activeError();
      if (name === 'href' && !buttonUrl(value.trim()) && !/^(mailto:|tel:|#)\S+$/i.test(value.trim())) {
        throw new RequestError(400, 'Use complete HTTPS links for buttons, or mailto:, tel: or # links.');
      }
      if (['src', 'background'].includes(name) && !buttonUrl(value.trim()) && !/^cid:\S+$/i.test(value.trim())) {
        throw new RequestError(400, 'Use complete HTTPS URLs for email images.');
      }
    }
    if (node.tagName === 'style') return;
    if (node.nodeName === '#text') node.value = personalize(node.value);
    for (const child of node.childNodes ?? []) visit(child, depth + 1);
  }
  visit(root, 0);
  if (!body || !body.childNodes.some(node => node.tagName || node.value?.trim())) {
    throw new RequestError(400, 'Include visible content in your HTML body.');
  }
  const styles = head.childNodes.filter(node => node.tagName === 'style').map(node => parser.serializeOuter(node)).join('');
  // Keep body attributes (notably style, class and dir) without nesting documents.
  body.tagName = body.nodeName = 'div';
  return { styles, content: body.attrs.length ? parser.serializeOuter(body) : parser.serialize(body) };
}

export function messageHtml(subject, content, styles = '') {
  return '<!doctype html><html lang="en" dir="ltr"><head><meta charset="utf-8">' +
    '<meta name="viewport" content="width=device-width,initial-scale=1">' + styles +
    `<title>${escapeHtml(subject)}</title></head><body style="margin:0;background:#eef2f5;color:#162638;font:16px/1.5 Arial,sans-serif;">` +
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#eef2f5;">' +
    '<tr><td align="center" style="padding:24px 12px;">' +
    '<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:100%;max-width:600px;background:#fff;">' +
    '<tr><td bgcolor="#fff8f2" style="padding:24px 28px;border-bottom:4px solid #963a20;">' +
    `<img src="${LOGO}" width="180" alt="SowGo Outreach" style="display:block;width:180px;max-width:100%;height:auto;border:0;"></td></tr>` +
    `<tr><td style="padding:28px;overflow-wrap:anywhere;">${content}</td></tr>` +
    '</table></td></tr></table></body></html>';
}

// Keep this version stable for messages retried with the same provider key.
export function campaignEmailV1(input, firstName = null, parser) {
  const { subject, body, html } = draft(input);
  const name = typeof firstName === 'string' ? firstName.replace(/[\s\p{Cc}]+/gu, ' ').trim() : '';
  const personalize = value => value.replaceAll('[FIRST NAME]', () => name || 'friend');
  const { content, styles } = html ? brandedSections(html, personalize, parser) : { content: textSections(body, personalize) };
  return { subject, text: personalize(body), html: messageHtml(subject, content, styles) };
}

async function readPayload(request) {
  if (!/^application\/json(?:\s*;\s*charset=utf-8)?$/i.test(request.headers.get('content-type') ?? '')) {
    throw new RequestError(415, 'Send an application/json request.');
  }
  const reader = request.body?.getReader();
  if (!reader) throw new RequestError(400, 'Missing request data.');
  const decoder = new TextDecoder('utf-8', { fatal: true });
  const timeout = setTimeout(() => { void reader.cancel().catch(() => {}); }, 5000);
  let size = 0;
  let raw = '';
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > 600000) throw new RequestError(413, 'Request data is too large.');
      raw += decoder.decode(value, { stream: true });
    }
    const input = JSON.parse(raw + decoder.decode());
    if (!input || typeof input !== 'object' || Array.isArray(input)) throw new Error('Invalid request');
    return input;
  } catch (error) {
    if (error instanceof RequestError) throw error;
    throw new RequestError(400, 'Invalid request data.');
  } finally {
    clearTimeout(timeout);
    void reader.cancel().catch(() => {});
    reader.releaseLock();
  }
}

async function rpc(config, fetcher, name, data, token) {
  const response = await fetcher(`${config.url}/rest/v1/rpc/${name}`, {
    method: 'POST', redirect: 'error', signal: AbortSignal.timeout(5000),
    headers: {
      apikey: token ? config.anonKey : config.serviceKey,
      Authorization: token ?? `Bearer ${config.serviceKey}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(data)
  });
  const result = await response.json().catch(() => null);
  if (response.ok) return result;
  if (token) {
    if (response.status === 401) throw new RequestError(401, 'Sign in again to continue.');
    if (response.status === 403 || result?.code === '42501') throw new RequestError(403, 'Campaign email access is unavailable for this account.');
    if (result?.code === '40001' || response.status === 409) throw new RequestError(409, 'The audience changed. Refresh the audience before sending.');
    if (result?.code === '22023') throw new RequestError(400, 'The campaign email request is invalid.');
  }
  throw new Error('Campaign email database operation unavailable');
}

function claimError(claim, mode) {
  if (typeof claim.email !== 'string' || claim.email.length > 320 || !EMAIL.test(claim.email)) return 'invalid_recipient';
  const inbox = claim.email.toLowerCase();
  if ((mode === 'preview' && inbox !== TEST_RECIPIENT) || (mode === 'live' && inbox === TEST_RECIPIENT)) return 'recipient_outside_send_mode';
  if (claim.key !== DEDUPE_PREFIX + claim.delivery_id) return 'invalid_provider_key';
  return null;
}

async function submit(config, fetcher, claim, mode) {
  const reason = claimError(claim, mode);
  if (reason) return { state: 'failed', reason };
  let message;
  try {
    message = campaignEmailV1(claim, claim.first_name, config.parser);
  } catch {
    return { state: 'failed', reason: 'invalid_message' };
  }
  return deliver(config, fetcher, claim.email, claim.key, message);
}

async function deliver(config, fetcher, email, key, message) {
  try {
    const response = await fetcher('https://api.resend.com/emails', {
      method: 'POST', redirect: 'error', signal: AbortSignal.timeout(8000),
      headers: {
        Authorization: `Bearer ${config.resendKey}`, 'Content-Type': 'application/json', 'Idempotency-Key': key
      },
      body: JSON.stringify({ from: SENDER, to: [email], ...message })
    });
    const body = await response.json().catch(() => null);
    if (response.ok && UUID.test(body?.id ?? '')) return { state: 'sent', providerId: body.id };
    if (response.status === 429) return { state: 'pending', reason: 'provider_http_429' };
    if (response.ok || response.status === 408 || response.status === 409 || response.status >= 500) {
      return { state: 'held', reason: 'provider_response_unconfirmed' };
    }
    return { state: 'failed', reason: `provider_http_${response.status}` };
  } catch {
    return { state: 'held', reason: 'provider_response_unconfirmed' };
  }
}

export function createCampaignEmailHandler(config, { fetcher = fetch, wait = pause } = {}) {
  const { parser } = config;
  const mode = config.url === PRODUCTION_PROJECT ? 'live' : 'preview';
  const allowedOrigin = mode === 'live' ? PRODUCTION_ORIGIN : config.previewOrigin;
  const ready = PROJECT.test(config.url ?? '') && config.anonKey && config.serviceKey &&
    (mode === 'live' || (!NO_PREVIEW_PROJECTS.has(config.url) && PREVIEW_ORIGIN.test(allowedOrigin ?? '')));

  return async request => {
    const origin = request.headers.get('origin');
    const headers = { 'Cache-Control': 'no-store', Vary: 'Origin' };
    const reply = (status, value) => new Response(JSON.stringify(value), {
      status, headers: { ...headers, 'Content-Type': 'application/json' }
    });
    if (!ready) return reply(503, { error: 'Campaign email is unavailable on this deployment.' });
    if (origin !== allowedOrigin) return reply(403, { error: 'Campaign email is unavailable from this site.' });
    headers['Access-Control-Allow-Origin'] = allowedOrigin;
    if (request.method === 'OPTIONS') return new Response(null, {
      status: 204,
      headers: { ...headers, 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Allow-Headers': 'authorization, content-type, apikey' }
    });
    if (request.method !== 'POST') return reply(405, { error: 'Use POST for campaign email requests.' });
    const token = request.headers.get('authorization');
    if (!token || token.length > 8192 || !token.startsWith('Bearer ') || !JWT.test(token.slice(7))) {
      return reply(401, { error: 'Sign in to open campaign email.' });
    }

    try {
      const input = await readPayload(request);
      const { action, campaign_id: campaign, batch_id: batch } = input;
      // Operational proof only. Never resolve an audience, create a batch, or
      // touch an existing delivery. The staff UI cannot supply a service token.
      if (action === 'render_test' || action === 'send_test') {
        if (mode !== 'live') {
          throw new RequestError(403, 'Service authorization required.');
        }
        const { test_recipient: email, test_id: id } = input;
        if (Object.keys(input).some(key => !['action', 'test_recipient', 'test_id', 'subject', 'body', 'html'].includes(key)) ||
            typeof email !== 'string' || email.length > 254 || !EMAIL.test(email) || typeof id !== 'string' || !UUID.test(id) ||
            typeof input.subject !== 'string' || !input.subject.startsWith('[TEST] ')) {
          throw new RequestError(400, 'Provide one staff inbox, a test ID and a [TEST] subject.');
        }
        // Forward the caller's JWT. Only service_role has EXECUTE on this RPC.
        // Do not replace it with the worker's own elevated credentials.
        if (await rpc(config, fetcher, 'outreach_campaign_email_test_allowed', { p_email: email }, token) !== true) {
          throw new RequestError(403, 'A verified SowGo email sender is required.');
        }
        const copy = campaignEmailV1(input, null, parser);
        if (action === 'render_test') return reply(200, { ...copy, test_recipient: email });
        if (!config.resendKey) throw new RequestError(503, 'The platform email sender is unavailable.');
        const result = await deliver(config, fetcher, email, 'sowgo-campaign-test/' + id, copy);
        return reply(result.state === 'sent' ? 200 : 502, { test_id: id, test_recipient: email, ...result });
      }
      const staff = (operation, payload = {}) => rpc(config, fetcher, 'outreach_campaign_email_workspace', {
        p_action: operation, p_campaign_id: campaign ?? null, p_payload: { ...payload, mode }
      }, token);

      if (action === 'campaigns') {
        const campaigns = await staff('campaigns');
        return reply(200, { campaigns, mode: mode === 'preview' ? 'test' : 'live', test_recipient: mode === 'preview' ? TEST_RECIPIENT : null });
      }
      if (!UUID.test(campaign ?? '')) throw new RequestError(400, 'Choose a campaign.');
      if (action === 'audience' || action === 'history') return reply(200, await staff(action));
      if (action === 'render') {
        const copy = campaignEmailV1(input, null, parser);
        await staff('audience');
        return reply(200, { html: copy.html, format: input.html ? 'html' : 'text' });
      }
      if (!['send', 'process'].includes(action)) throw new RequestError(400, 'Invalid campaign email action.');
      if (!config.resendKey) throw new RequestError(503, 'The platform email sender is unavailable.');
      if (action === 'send') {
        if (!Number.isInteger(input.expected_count) || input.expected_count < 1 || input.expected_count > 10000 ||
            typeof input.expected_snapshot !== 'string' || !/^[a-f0-9]{64}$/.test(input.expected_snapshot)) {
          throw new RequestError(400, 'Refresh the audience before sending.');
        }
        const copy = draft(input);
        if (copy.html) brandedSections(copy.html, value => value, parser);
        // A database without HTML support must reject this rather than queue only the fallback.
        return reply(200, await staff(copy.html ? 'prepare_html' : 'prepare', {
          ...copy, expected_recipient_count: input.expected_count, expected_snapshot: input.expected_snapshot
        }));
      }
      if (!UUID.test(batch ?? '')) throw new RequestError(400, 'Choose a recorded campaign email.');
      let summary = await staff('batch', { batch_id: batch });
      let processed = 0;
      for (let index = 0; index < CHUNK_SIZE && summary.pending > 0; index++) {
        if (index > 0) await wait(600);
        const claim = await rpc(config, fetcher, 'outreach_campaign_email_claim', { p_batch_id: batch, p_mode: mode });
        if (claim?.state === 'empty') break;
        if (claim?.state !== 'claimed' || !UUID.test(claim.delivery_id) || !UUID.test(claim.lease)) {
          throw new Error('Campaign email delivery claim is invalid');
        }
        const result = await submit(config, fetcher, claim, mode);
        const stored = await rpc(config, fetcher, 'outreach_campaign_email_result', {
          p_delivery_id: claim.delivery_id, p_lease: claim.lease, p_state: result.state,
          p_provider_id: result.providerId ?? null, p_error: result.reason ?? null
        });
        if (!['sent', 'failed', 'held', 'pending'].includes(stored?.state ?? stored)) {
          throw new Error('Campaign email receipt is unconfirmed');
        }
        if (result.state === 'pending') break;
        processed++;
      }
      summary = await staff('batch', { batch_id: batch });
      return reply(200, { processed, more: summary.pending > 0 });
    } catch (error) {
      if (error instanceof RequestError) return reply(error.status, { error: error.message });
      return reply(503, { error: 'The operation could not be confirmed. Check delivery history before continuing.' });
    }
  };
}
