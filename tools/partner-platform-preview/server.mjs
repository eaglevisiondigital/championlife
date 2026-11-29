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
const asset = new RegExp(`^/api/partner-content/(${slug})/(${uuid})/(document[.]pdf|video[.]mp4|stream[.]m3u8|${segment})$`);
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
  [prefix + 'preview.js', ['preview.js', 'text/javascript; charset=utf-8']],
  ['/assets/js/champion-life-auth.js', ['../../assets/js/champion-life-auth.js', 'text/javascript; charset=utf-8']]
]);

export function createPartnerPreviewHandler({ backend, publishableKey, storageKey, request = fetch }) {
  const send = (res, status, body = '') => {
    res.writeHead(status, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end(body);
  };

  return async (req, res) => {
    res.setHeader('Cache-Control', 'private, no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'no-referrer');
    if (req.method !== 'GET') return send(res, 405);
    const path = req.url.split('?')[0];
    try {
      if (path === prefix + 'preview-config.js') {
        const config = JSON.stringify({ url: backend, publishableKey });
        res.writeHead(200, { 'Content-Type': 'text/javascript; charset=utf-8' });
        return res.end(`window.CHAMPION_LIFE_SUPABASE = ${config};`);
      }
      if (files.has(path)) {
        const [file, type] = files.get(path);
        const bytes = await readFile(new URL(file, import.meta.url));
        res.writeHead(200, { 'Content-Type': type });
        return res.end(bytes);
      }

      const match = path.match(asset);
      if (!match || match[1].length > 150) return send(res, 404);
      const authorization = req.headers.authorization;
      if (!/^Bearer [A-Za-z0-9._~-]+$/.test(authorization ?? '')) return send(res, 401);
      const [, p_tenant, p_resource, p_file] = match;
      const verdict = await request(backend + '/rest/v1/rpc/partner_platform_asset', {
        method: 'POST',
        headers: { apikey: publishableKey, authorization, 'Content-Type': 'application/json' },
        body: JSON.stringify({ p_tenant, p_resource, p_file }),
        redirect: 'error',
        cache: 'no-store',
        signal: AbortSignal.timeout(10_000)
      });
      if ([401, 403].includes(verdict.status)) return send(res, 403);
      if (!verdict.ok) return send(res, 502);
      const key = await verdict.json();
      const parts = typeof key === 'string' ? key.split('/') : [];
      if (!objectId.test(parts[0] ?? '') ||
          parts[1] !== p_resource || parts[2] !== p_file || parts.length !== 3) return send(res, 404);

      const extension = p_file.split('.').at(-1);
      const headers = { apikey: storageKey, authorization: 'Bearer ' + storageKey };
      if (extension === 'mp4' && /^bytes=\d*-\d*$/.test(req.headers.range ?? '')) headers.Range = req.headers.range;
      const bytes = await request(backend + '/storage/v1/object/authenticated/' + bucket + '/' + key, {
        headers, redirect: 'error', cache: 'no-store', signal: AbortSignal.timeout(60_000)
      });
      if (bytes.status === 404) return send(res, 404);
      if ([401, 403].includes(bytes.status) || !bytes.ok || !bytes.body) return send(res, 502);

      if (extension === 'm3u8') {
        const playlist = await bytes.text();
        // The preview supports a single MPEG-TS rendition with local segments. Reject
        // URI-bearing directives, external segment paths, and malformed playlists.
        const lines = playlist.trim().split(/\r?\n/);
        if (lines[0] !== '#EXTM3U' || lines.some(line => line && (
          line.startsWith('#') ? /URI\s*=/i.test(line) : !segmentFile.test(line)
        ))) return send(res, 502);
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

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const backend = process.env.PARTNER_PREVIEW_SUPABASE_URL;
  const publishableKey = process.env.PARTNER_PREVIEW_PUBLISHABLE_KEY;
  const storageKey = process.env.PARTNER_PREVIEW_STORAGE_KEY;
  const allowed = new Set([
    'http://127.0.0.1:54321', 'http://localhost:54321',
    'https://bkbmjisprwmkptywtmih.supabase.co'
  ]);
  if (!allowed.has(backend) || !publishableKey || !storageKey ||
      publishableKey === storageKey || publishableKey.startsWith('sb_secret_')) {
    throw new Error('Use the isolated preview Supabase URL and separate browser and server credentials.');
  }
  const preview = createPartnerPreviewHandler({ backend, publishableKey, storageKey });
  createServer(preview).listen(8080, '127.0.0.1', () => {
    console.log('Partner Platform preview listening at http://127.0.0.1:8080' + prefix);
  });
}
