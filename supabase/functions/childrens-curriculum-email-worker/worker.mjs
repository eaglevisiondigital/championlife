const uuid = value => typeof value === 'string' && /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(value);
const secret = value => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value);
const email = value => typeof value === 'string' && value.length <= 254 && /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(value);
const response = (status, result) => new Response(JSON.stringify(result), {
  status,
  headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
});

function matchesSecret(expected, presented) {
  if (!secret(presented)) return false;
  let different = 0;
  for (let index = 0; index < expected.length; index++) {
    different |= expected.charCodeAt(index) ^ presented.charCodeAt(index);
  }
  return different === 0;
}

function httpsOrigin(value) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.username && !url.password && url.pathname === '/'
      && !url.search && !url.hash ? url.origin : null;
  } catch {
    return null;
  }
}

export function createCurriculumEmailWorker(config, fetcher = fetch) {
  const siteOrigin = httpsOrigin(config.siteUrl);
  const databaseOrigin = httpsOrigin(config.databaseUrl);
  const ready = !!siteOrigin && /^https:\/\/[a-z0-9]{20}\.supabase\.co$/.test(databaseOrigin || '')
    && !!config.serviceKey && !!config.resendKey && secret(config.invokeSecret) && !!config.sender;

  async function rpc(name, payload) {
    const result = await fetcher(`${databaseOrigin}/rest/v1/rpc/childrens_curriculum_${name}`, {
      method: 'POST',
      headers: {
        apikey: config.serviceKey,
        Authorization: `Bearer ${config.serviceKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(6000),
    });
    if (!result.ok) throw new Error('Curriculum email operation unavailable');
    return result.json();
  }

  async function send(lease) {
    if (!email(lease.email)) return { status: 'failed', providerId: null };
    const url = new URL('/childrens-ministry', siteOrigin);
    url.searchParams.set('organization', lease.organization_id);
    url.hash = `week-${lease.week_id}`;
    try {
      const delivery = await fetcher('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${config.resendKey}`,
          'Content-Type': 'application/json',
          'Idempotency-Key': `childrens-curriculum/${lease.id}`,
        },
        body: JSON.stringify({
          from: config.sender,
          to: [lease.email],
          subject: 'Children’s Ministry curriculum is ready',
          text: `A week of curriculum is ready. Sign in to view the materials and mark yourself prepared.\n\n${url.href}`,
        }),
        signal: AbortSignal.timeout(6000),
      });
      if (delivery.ok) {
        const providerId = (await delivery.json())?.id;
        if (uuid(providerId)) return { status: 'sent', providerId };
      }
      if ([400, 422].includes(delivery.status)) return { status: 'failed', providerId: null };
    } catch {
      // A lost response may already have reached the provider. The next lease
      // keeps the same provider key within its idempotency window.
    }
    return { status: 'retry', providerId: null };
  }

  return async request => {
    if (request.method !== 'POST') return response(405, { state: 'unavailable' });
    if (!ready) return response(503, { state: 'disabled' });
    const authorization = request.headers.get('authorization') || '';
    if (!authorization.startsWith('Bearer ') || !matchesSecret(config.invokeSecret, authorization.slice(7))) {
      return response(403, { state: 'unavailable' });
    }

    // Request bodies never select recipients or provide message content.
    const counts = {};
    try {
      for (let index = 0; index < 3; index++) {
        const lease = await rpc('claim_email', {});
        if (lease.state === 'empty') break;
        if (['skipped', 'failed'].includes(lease.state)) {
          counts[lease.state] = (counts[lease.state] || 0) + 1;
          continue;
        }
        if (lease.state !== 'leased' || ![lease.id, lease.lease, lease.organization_id, lease.week_id].every(uuid)) {
          throw new Error('Invalid curriculum email lease');
        }
        const { status, providerId } = await send(lease);
        const recorded = await rpc('record_email', {
          p_id: lease.id, p_lease: lease.lease, p_status: status, p_provider_id: providerId,
        });
        if (recorded !== true) throw new Error('Curriculum email lease result was unconfirmed');
        counts[status] = (counts[status] || 0) + 1;
        if (status === 'retry') break;
      }
      return response(200, { state: 'processed', counts });
    } catch {
      return response(503, { state: 'unconfirmed' });
    }
  };
}
