const UUID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const INVOKE_SECRET = /^gpk_[A-Za-z0-9_-]{32}(?:\.[A-Za-z0-9_-]{32}){3}$/;
const EMAIL = /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/;
const RESEND = 'https://api.resend.com/emails';
const DATABASE_ORIGIN = /^https:\/\/[a-z0-9]{20}\.supabase\.co$/;

export function classroomContactEmailConfig(env) {
  return {
    enabled: env('CLASSROOM_CONTACT_EMAIL_MODE') === 'live',
    databaseOrigin: env('SUPABASE_URL'),
    serviceKey: env('SUPABASE_SERVICE_ROLE_KEY'),
    invokeSecret: env('CLASSROOM_CONTACT_EMAIL_INVOKE_SECRET'),
    resendKey: env('CLASSROOM_CONTACT_RESEND_API_KEY'),
    sender: env('CLASSROOM_CONTACT_RESEND_FROM'),
  };
}

function matchesSecret(expected, authorization) {
  if (!authorization.startsWith('Bearer ')) return false;
  const presented = authorization.slice(7);
  if (!INVOKE_SECRET.test(presented)) return false;
  let difference = 0;
  for (let index = 0; index < expected.length; index++) {
    difference |= expected.charCodeAt(index) ^ presented.charCodeAt(index);
  }
  return difference === 0;
}

function validRecipient(email) {
  if (typeof email !== 'string' || email.length > 254 || !EMAIL.test(email)) return false;
  const domain = email.slice(email.lastIndexOf('@') + 1).toLowerCase();
  return !/(?:\.(?:test|invalid|example|localhost)|(?:^|\.)example\.(?:com|net|org))$/.test(domain);
}

function response(status, body) {
  return new Response(JSON.stringify(body), {
    status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });
}

export function createClassroomContactEmailWorker(config, fetcher = fetch) {
  const ready = config.enabled && DATABASE_ORIGIN.test(config.databaseOrigin) && config.serviceKey &&
    INVOKE_SECRET.test(config.invokeSecret) && config.resendKey && config.sender;

  async function rpc(endpoint, body) {
    const result = await fetcher(`${config.databaseOrigin}/rest/v1/rpc/${endpoint}`, {
      method: 'POST',
      redirect: 'error',
      headers: {
        apikey: config.serviceKey,
        Authorization: `Bearer ${config.serviceKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(5000),
    });
    if (!result.ok) throw new Error('Classroom contact persistence unavailable');
    return result.json();
  }

  async function send(lease) {
    if (!validRecipient(lease.email)) return { status: 'failed' };
    try {
      const result = await fetcher(RESEND, {
        method: 'POST',
        redirect: 'error',
        headers: {
          Authorization: `Bearer ${config.resendKey}`,
          'Content-Type': 'application/json',
          'Idempotency-Key': `classroom-contact/${lease.id}`,
        },
        body: JSON.stringify({
          from: config.sender,
          to: [lease.email],
          subject: 'The check-in room is requesting you',
          text: 'Please return to the classroom or speak with the check-in team. You can also view this notice in your account.',
        }),
        signal: AbortSignal.timeout(5000),
      });
      const data = await result.json().catch(() => null);
      if (result.ok && typeof data?.id === 'string' && UUID.test(data.id)) {
        return { status: 'accepted', providerId: data.id };
      }
      if (result.ok || result.status === 408 || result.status === 429 || result.status >= 500 ||
          (result.status === 409 && data?.name === 'concurrent_idempotent_requests')) {
        return { status: 'retry' };
      }
      return { status: 'failed' };
    } catch {
      // The next attempt keeps the same provider key if the first response was lost.
      return { status: 'retry' };
    }
  }

  return async request => {
    if (request.method !== 'POST') return response(405, { state: 'unavailable' });
    if (!ready) return response(503, { state: 'disabled' });
    if (!matchesSecret(config.invokeSecret, request.headers.get('authorization') ?? '')) {
      return response(403, { state: 'unavailable' });
    }

    // Only leased database records select recipients. Invocation input is ignored.
    const counts = {};
    try {
      for (let index = 0; index < 3; index++) {
        const claim = await rpc('classroom_claim_contact_email', {});
        if (claim?.state === 'empty') break;
        if (claim?.state === 'unavailable') {
          counts.unavailable = (counts.unavailable ?? 0) + 1;
          continue;
        }
        if (claim?.state !== 'leased' || ![claim.id, claim.lease, claim.organization_id].every(
          value => typeof value === 'string' && UUID.test(value),
        )) throw new Error('Invalid classroom contact lease');
        const result = await send(claim);
        const recorded = await rpc('classroom_record_contact_email', {
          p_id: claim.id,
          p_lease: claim.lease,
          p_status: result.status,
          p_provider_id: result.providerId ?? null,
        });
        if (recorded !== true) throw new Error('Kids contact result was unconfirmed');
        counts[result.status] = (counts[result.status] ?? 0) + 1;
        if (result.status === 'retry') break;
      }
      return response(200, { state: 'processed', counts });
    } catch {
      return response(503, { state: 'unconfirmed', counts });
    }
  };
}
