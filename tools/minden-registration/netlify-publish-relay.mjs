const siteId = '2b2af9ba-7001-4e96-9aef-44f012cc4397';
const siteApi = `https://api.netlify.com/api/v1/sites/${siteId}`;
const dispatchApi = 'https://api.github.com/repos/eaglevisiondigital/championlife/dispatches';
const maxBodyBytes = 2 * 1024 * 1024;
const encoder = new TextEncoder();
const decoder = new TextDecoder('utf-8', { fatal: true });

async function readBody(request) {
  if (Number(request.headers.get('content-length')) > maxBodyBytes) return null;
  const reader = request.body?.getReader();
  if (!reader) return new Uint8Array();
  const chunks = [];
  let size = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maxBodyBytes) {
        void reader.cancel().catch(() => {});
        return null;
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return bytes;
}

const decodeBase64Url = (value) => Uint8Array.from(
  atob(value.replaceAll('-', '+').replaceAll('_', '/')),
  (character) => character.charCodeAt(0),
);

async function verifySignature(signature, bytes, signingKey) {
  if (!signature || signature.length > 2048 || !/^[\w-]+\.[\w-]+\.[\w-]{43}$/.test(signature)) return false;
  const [header, claims, mac] = signature.split('.');
  try {
    if (JSON.parse(decoder.decode(decodeBase64Url(header)))?.alg !== 'HS256') return false;
    if (!await crypto.subtle.verify('HMAC', await signingKey, decodeBase64Url(mac), encoder.encode(`${header}.${claims}`))) return false;
    const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
    const hex = Array.from(digest, (byte) => byte.toString(16).padStart(2, '0')).join('');
    const payload = JSON.parse(decoder.decode(decodeBase64Url(claims)));
    return payload?.iss === 'netlify' && payload.sha256 === hex;
  } catch {
    return false;
  }
}

export function createNetlifyPublishRelay({ signatureSecret, netlifyToken, githubToken, request = fetch }) {
  if (![signatureSecret, netlifyToken, githubToken].every((value) => typeof value === 'string' && value.length)) {
    throw new Error('The Netlify publication relay requires its signing secret and API credentials.');
  }
  const signingKey = crypto.subtle.importKey('raw', encoder.encode(signatureSecret), { name: 'HMAC', hash: 'SHA-256' }, false, ['verify']);

  async function getNetlify(url) {
    const response = await request(url, {
      headers: { Accept: 'application/json', Authorization: `Bearer ${netlifyToken}` },
      redirect: 'error',
      signal: AbortSignal.timeout(10000),
    });
    if (!response.ok) throw new Error('Netlify lookup failed.');
    return response.json();
  }

  return async function handlePublication(webRequest) {
    if (webRequest.method !== 'POST') return new Response(null, { status: 405, headers: { Allow: 'POST' } });
    const signature = webRequest.headers.get('x-webhook-signature');
    if (!signature) return new Response(null, { status: 401 });

    let payload;
    try {
      const bytes = await readBody(webRequest);
      if (!bytes) return new Response(null, { status: 413 });
      if (!await verifySignature(signature, bytes, signingKey)) return new Response(null, { status: 401 });
      payload = JSON.parse(decoder.decode(bytes));
    } catch {
      return new Response(null, { status: 400 });
    }
    if (payload?.site_id !== siteId) return new Response(null, { status: 403 });
    // The event header is not signed. Selected subscription events only wake the relay.
    const deployId = payload.id;
    if (typeof deployId !== 'string' || !/^[a-f0-9]{24}$/.test(deployId)) return new Response(null, { status: 400 });

    try {
      const site = await getNetlify(siteApi);
      if (site?.id !== siteId) throw new Error('Unexpected Netlify site.');
      if (site.published_deploy?.id !== deployId) return new Response(null, { status: 204 });
      const deploy = await getNetlify(`${siteApi}/deploys/${deployId}`);
      if (deploy?.id !== deployId || deploy.site_id !== siteId) throw new Error('Unexpected Netlify deploy.');
      // A manually promoted preview is live and needs the same check as a production build.
      if (deploy.state !== 'ready' || !deploy.published_at) return new Response(null, { status: 204 });

      const dispatch = await request(dispatchApi, {
        method: 'POST',
        headers: {
          Accept: 'application/vnd.github+json',
          Authorization: `Bearer ${githubToken}`,
          'Content-Type': 'application/json',
          'X-GitHub-Api-Version': '2022-11-28',
        },
        body: JSON.stringify({ event_type: 'championlife-production-published', client_payload: { deploy_id: deployId } }),
        redirect: 'error',
        signal: AbortSignal.timeout(10000),
      });
      if (!dispatch.ok) throw new Error('GitHub repository dispatch failed.');
      return new Response(null, { status: 202 });
    } catch {
      return new Response('Publication verification or dispatch failed.', { status: 502 });
    }
  };
}
