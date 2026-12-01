export const mindenRegistrationSlug = 'minden-2026';
const sender = 'Champion Life <outreach@auth.championlifefwb.com>';
const referencePattern = /^R-[A-F0-9]{16}$/;
const uuidPattern = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const dateFormat = new Intl.DateTimeFormat('en-US', {dateStyle: 'full', timeZone: 'UTC'});
const escapeHtml = value => value.replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
})[char]);

function line(value) {
  if (typeof value !== 'string' || !value.trim()) throw Error('Incomplete confirmation');
  return value.trim().replace(/\s+/gu, ' ');
}

// Keep v1 rendering stable while a receipt can be retried with the same provider key.
export function confirmationV1(payload) {
  if (payload?.version !== 1 || !referencePattern.test(payload.reference)
      || !Array.isArray(payload.attendees) || payload.attendees.length < 1
      || payload.attendees.length > 30 || !/^\d{4}-\d{2}-\d{2}$/.test(payload.event_date)) {
    throw Error('Invalid confirmation');
  }
  const date = dateFormat.format(new Date(payload.event_date + 'T00:00:00Z'));
  const primary = line(payload.primary_name);
  const email = line(payload.email);
  const phone = line(payload.phone);
  const attendees = payload.attendees.map(line);
  const event = line(payload.event_name);
  const city = line(payload.city);
  const host = payload.host_church ? line(payload.host_church) : null;
  const subject = 'Outreach registration confirmed · ' + payload.reference;
  const eventDetails = [event, city, date, ...(host ? ['Host church: ' + host] : [])];
  if (payload.host_pastor) {
    const address = payload.host_pastor_email ? ' · ' + line(payload.host_pastor_email) : '';
    eventDetails.push('Host pastor: ' + line(payload.host_pastor) + address);
  }
  if (payload.local_coordinator) {
    const address = payload.local_coordinator_email ? ' · ' + line(payload.local_coordinator_email) : '';
    eventDetails.push('Local coordinator: ' + line(payload.local_coordinator) + address);
  }
  const registrationDetails = ['Registration reference: ' + payload.reference, 'Primary adult: ' + primary,
    'Email: ' + email, 'Phone: ' + phone];
  const instructions = 'Show this email on your phone or bring a printed copy to check-in.';
  const paragraphs = values => values.map(value => '<p>' + escapeHtml(value) + '</p>').join('');

  return {
    from: sender,
    to: [email],
    subject,
    text: [
      'Your household is registered.', eventDetails.join('\n'), registrationDetails.join('\n'),
      ['Registered attendees:', ...attendees.map(name => '- ' + name)].join('\n'), instructions
    ].join('\n\n'),
    html: '<!doctype html><html lang="en" dir="ltr"><head><meta charset="utf-8">' +
      '<meta name="viewport" content="width=device-width, initial-scale=1"><title>' + escapeHtml(subject) +
      '</title></head><body><main style="max-width:600px;margin:auto;padding:20px;' +
      'font:16px/1.5 Arial,sans-serif;color:#162638;background:#fff;overflow-wrap:anywhere">' +
      '<h1>Your household is registered</h1><h2>Event</h2>' + paragraphs(eventDetails) +
      '<h2>Registration details</h2>' + paragraphs(registrationDetails) + '<h2>Registered attendees</h2><ul>' +
      attendees.map(name => '<li>' + escapeHtml(name) + '</li>').join('') + '</ul>' +
      paragraphs([instructions]) + '</main></body></html>'
  };
}

export function createConfirmationDelivery(config, fetcher = fetch) {
  if (config.confirmationMode !== 'live' || !config.resendKey || !config.serviceKey
      || !/^https:\/\/[a-z0-9]{20}\.supabase\.co$/.test(config.url || '')) return null;

  async function rpc(name, args) {
    const response = await fetcher(config.url + '/rest/v1/rpc/' + name, {
      method: 'POST',
      headers: {apikey: config.serviceKey, Authorization: 'Bearer ' + config.serviceKey, 'Content-Type': 'application/json'},
      body: JSON.stringify(args),
      signal: AbortSignal.timeout(5000)
    });
    if (!response.ok) throw Error('Registration confirmation database operation unavailable');
    return response.json();
  }

  return async (slug = null, reference = null) => {
    const claim = await rpc('outreach_registration_confirmation_claim', {p_slug: slug, p_reference: reference});
    if (claim.state !== 'claimed') return claim.state;
    if (!uuidPattern.test(claim.registration_id) || !uuidPattern.test(claim.lease)
        || claim.key !== 'outreach-registration-v1/' + claim.registration_id) {
      throw Error('Invalid registration confirmation claim');
    }
    let result = 'failed', providerId = null, body;
    try {
      body = JSON.stringify(confirmationV1(claim.payload));
    } catch {
      // A malformed immutable snapshot requires operator review before any send.
    }
    if (body) {
      result = 'pending';
      try {
        const response = await fetcher('https://api.resend.com/emails', {
          method: 'POST',
          headers: {Authorization: 'Bearer ' + config.resendKey, 'Content-Type': 'application/json', 'Idempotency-Key': claim.key},
          body,
          redirect: 'error',
          signal: AbortSignal.timeout(8000)
        });
        const data = await response.json().catch(() => null);
        if (response.ok && typeof data?.id === 'string' && uuidPattern.test(data.id)) {
          result = 'accepted';
          providerId = data.id;
        } else if (!response.ok && response.status < 500 && ![408, 429].includes(response.status)
                   && !(response.status === 409 && data?.name === 'concurrent_idempotent_requests')) {
          result = 'failed';
        }
      } catch {
        // A timeout leaves provider acceptance unknown. Use the original key within its deduplication window.
      }
    }
    return (await rpc('outreach_registration_confirmation_result', {
      p_registration_id: claim.registration_id, p_lease: claim.lease, p_state: result, p_provider_id: providerId
    })).state;
  };
}

const digest = value => crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));

export function createConfirmationWorker(config, fetcher = fetch) {
  const deliver = createConfirmationDelivery(config, fetcher);
  const knownSecret = /^[^\s]{32,512}$/.test(config.invokeSecret || '') ? digest(config.invokeSecret) : null;
  const reply = (status, data) => new Response(JSON.stringify(data), {
    status, headers: {'Content-Type': 'application/json', 'Cache-Control': 'no-store'}
  });

  return async request => {
    if (request.method !== 'POST') return reply(405, {state: 'unavailable'});
    if (!deliver || !knownSecret) return reply(503, {state: 'unavailable'});
    const bearer = /^Bearer ([^\s]{32,512})$/.exec(request.headers.get('authorization') || '');
    if (!bearer) return reply(403, {state: 'unavailable'});
    const expected = new Uint8Array(await knownSecret);
    const presented = new Uint8Array(await digest(bearer[1]));
    let mismatch = 0;
    for (let index = 0; index < expected.length; index++) mismatch |= expected[index] ^ presented[index];
    if (mismatch) return reply(403, {state: 'unavailable'});

    const counts = {accepted: 0, pending: 0, failed: 0, held: 0, uncertain: 0};
    for (let index = 0; index < 5; index++) {
      try {
        const state = await deliver();
        if (state === 'empty') break;
        if (Object.hasOwn(counts, state)) counts[state]++;
        else counts.uncertain++;
      } catch {
        counts.uncertain++;
        break;
      }
    }
    return reply(counts.uncertain ? 503 : 200, {counts});
  };
}
