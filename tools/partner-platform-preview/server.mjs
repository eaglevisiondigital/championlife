import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { pathToFileURL } from 'node:url';

const prefix = '/tools/partner-platform-preview/';
const bucket = 'partner-platform-preview-private';
const slug = '[a-z0-9]+(?:-[a-z0-9]+)*';
const uuid = '[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}';
const segment = 'segment-[0-9]{1,12}[.]ts';
const filePath = `/(${slug})/(${uuid})/(document[.]pdf|video[.]mp4|stream[.]m3u8|${segment})$`;
const asset = new RegExp('^/api/partner-content' + filePath);
const upload = new RegExp('^/api/partner-authoring' + filePath);
const objectId = new RegExp(`^${uuid}$`);
const segmentFile = new RegExp(`^${segment}$`);
const allowedMediaTypes = new Map([
  ['pdf', 'application/pdf'],
  ['mp4', 'video/mp4'],
  ['m3u8', 'application/vnd.apple.mpegurl'],
  ['ts', 'video/mp2t']
]);

const files = new Map([
  [prefix, ['index.html', 'text/html; charset=utf-8']],
  [prefix + 'index.html', ['index.html', 'text/html; charset=utf-8']],
  [prefix + 'preview.css', ['preview.css', 'text/css; charset=utf-8']],
  [prefix + 'authoring.js', ['authoring.js', 'text/javascript; charset=utf-8']],
  [prefix + 'preview.js', ['preview.js', 'text/javascript; charset=utf-8']],
  ['/assets/js/champion-life-auth.js', ['../../assets/js/champion-life-auth.js', 'text/javascript; charset=utf-8']]
]);

function playlistSegments(playlist) {
  const lines = playlist.trim().split(/\r?\n/);
  if (lines[0] !== '#EXTM3U' || lines.some(line => line && (
    line.startsWith('#') ? /URI\s*=/i.test(line) : !segmentFile.test(line)
  ))) return null;
  const segments = [...new Set(lines.filter(line => segmentFile.test(line)))];
  return segments.length && segments.length <= 1000 ? segments : null;
}

function validUpload(extension, bytes) {
  switch (extension) {
    case 'pdf': return bytes.subarray(0, 5).toString() === '%PDF-';
    case 'mp4': return bytes.length >= 12 && bytes.subarray(4, 8).toString() === 'ftyp';
    case 'ts': return bytes.length >= 188 && bytes.length % 188 === 0 &&
      bytes.every((byte, index) => index % 188 !== 0 || byte === 0x47);
    default: return false;
  }
}

async function readUpload(req, limit) {
  if (Number(req.headers['content-length']) > limit) return null;
  req.setTimeout(15_000, () => req.destroy());
  const chunks = [];
  let total = 0;
  for await (const chunk of req.iterator({ destroyOnReturn: false })) {
    total += chunk.length;
    if (total > limit) return null;
    chunks.push(chunk);
  }
  return Buffer.concat(chunks, total);
}

export function createPartnerPreviewHandler({ backend, publishableKey, storageKey, request = fetch }) {
  const send = (res, status, body = '') => {
    res.writeHead(status, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end(body);
  };

  return async (req, res) => {
    res.setHeader('Cache-Control', 'private, no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'no-referrer');
    const path = req.url.split('?')[0];
    const writing = req.method === 'PUT';
    if (req.method !== 'GET' && !writing) return send(res, 405);
    try {
      if (!writing && path === prefix + 'preview-config.js') {
        const config = JSON.stringify({ url: backend, publishableKey });
        res.writeHead(200, { 'Content-Type': 'text/javascript; charset=utf-8' });
        return res.end(`window.CHAMPION_LIFE_SUPABASE = ${config};`);
      }
      if (!writing && files.has(path)) {
        const [file, type] = files.get(path);
        const bytes = await readFile(new URL(file, import.meta.url));
        res.writeHead(200, { 'Content-Type': type });
        return res.end(bytes);
      }

      const match = path.match(writing ? upload : asset);
      if (!match || match[1].length > 150) return send(res, 404);
      const authorization = req.headers.authorization;
      if (!/^Bearer [A-Za-z0-9._~-]+$/.test(authorization ?? '')) return send(res, 401);
      const [, p_tenant, p_resource, p_file] = match;
      const params = { p_tenant, p_resource, p_file };
      const rpc = writing ? 'partner_authoring_upload' : 'partner_platform_asset';
      const resolve = extra => request(backend + '/rest/v1/rpc/' + rpc, {
        method: 'POST',
        headers: { apikey: publishableKey, authorization, 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...params, ...extra }),
        redirect: 'error',
        cache: 'no-store',
        signal: AbortSignal.timeout(10_000)
      });
      const verdict = await resolve(writing ? { p_segments: null } : {});
      if ([401, 403].includes(verdict.status)) return send(res, 403);
      if (!verdict.ok) return send(res, 502);
      const key = await verdict.json();
      const parts = typeof key === 'string' ? key.split('/') : [];
      if (!objectId.test(parts[0] ?? '') ||
          parts[1] !== p_resource || parts[2] !== p_file || parts.length !== 3) return send(res, 404);

      const extension = p_file.split('.').at(-1);
      const headers = { apikey: storageKey, authorization: 'Bearer ' + storageKey };
      const storage = backend + '/storage/v1/object/';
      if (writing) {
        const bytes = await readUpload(req, extension === 'm3u8' ? 64 * 1024 : 32 * 1024 * 1024);
        if (!bytes) {
          res.setHeader('Connection', 'close');
          return send(res, 413);
        }
        const segments = extension === 'm3u8' ? playlistSegments(bytes.toString('utf8')) : null;
        if (extension === 'm3u8' ? !segments : !validUpload(extension, bytes)) return send(res, 415);
        // Recheck the current staff grant after receiving the body. Playlist segment
        // names resolve only within this resource, and all segments must exist first.
        const confirmed = await resolve({ p_segments: segments });
        if ([401, 403].includes(confirmed.status)) return send(res, 403);
        if (!confirmed.ok) return send(res, 502);
        if (await confirmed.json() !== key) return send(res, segments ? 422 : 404);

        const stored = await request(storage + bucket + '/' + key, {
          method: 'POST', body: bytes,
          headers: { ...headers, 'Content-Type': allowedMediaTypes.get(extension), 'x-upsert': 'false' },
          redirect: 'error', cache: 'no-store', signal: AbortSignal.timeout(60_000)
        });
        if ([400, 409].includes(stored.status)) return send(res, 409);
        return send(res, stored.ok ? 201 : 502);
      }

      if (extension === 'mp4' && /^bytes=\d*-\d*$/.test(req.headers.range ?? '')) headers.Range = req.headers.range;
      const bytes = await request(storage + 'authenticated/' + bucket + '/' + key, {
        headers, redirect: 'error', cache: 'no-store', signal: AbortSignal.timeout(60_000)
      });
      if (bytes.status === 404) return send(res, 404);
      if ([401, 403].includes(bytes.status) || !bytes.ok || !bytes.body) return send(res, 502);

      if (extension === 'm3u8') {
        const playlist = await bytes.text();
        if (!playlistSegments(playlist)) return send(res, 502);
        res.writeHead(200, { 'Content-Type': allowedMediaTypes.get(extension) });
        return res.end(playlist);
      }

      const responseHeaders = { 'Content-Type': allowedMediaTypes.get(extension) };
      for (const header of ['content-range', 'accept-ranges']) {
        if (bytes.headers.has(header)) responseHeaders[header] = bytes.headers.get(header);
      }
      res.writeHead(bytes.status, responseHeaders);
      await pipeline(Readable.fromWeb(bytes.body), res);
    } catch {
      if (!res.headersSent) send(res, 502);
      else res.destroy();
    }
  };
}

function configuredKeyRole(key) {
  if (key?.startsWith('sb_publishable_')) return 'anon';
  try {
    if (key?.split('.').length !== 3) return null;
    return JSON.parse(Buffer.from(key.split('.')[1], 'base64url')).role;
  } catch {
    return null;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const backend = process.env.PARTNER_PREVIEW_SUPABASE_URL;
  const publishableKey = process.env.PARTNER_PREVIEW_PUBLISHABLE_KEY;
  const storageKey = process.env.PARTNER_PREVIEW_STORAGE_KEY;
  const allowed = new Set([
    'http://127.0.0.1:54321', 'http://localhost:54321',
    'https://bkbmjisprwmkptywtmih.supabase.co'
  ]);
  // This is a configuration check. Supabase validates JWT signatures on requests.
  if (!allowed.has(backend) || configuredKeyRole(publishableKey) !== 'anon' ||
      configuredKeyRole(storageKey) !== 'service_role') {
    throw new Error('Use the isolated preview Supabase URL and separate browser and server credentials.');
  }
  const preview = createPartnerPreviewHandler({ backend, publishableKey, storageKey });
  createServer(preview).listen(8080, '127.0.0.1', () => {
    console.log('Partner Platform preview listening at http://127.0.0.1:8080' + prefix);
  });
}
