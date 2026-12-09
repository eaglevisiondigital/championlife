import { access, readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { readTenantPreviewSites } from '../site-build/tenant-preview-sites.mjs';
import { detectTenantYouTube } from './tenant-youtube-live.mjs';

const repository = fileURLToPath(new URL('../../', import.meta.url));
const contentTypes = {
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.pdf': 'application/pdf',
  '.png': 'image/png',
  '.txt': 'text/plain; charset=utf-8'
};

export async function createTenantPreviewServer({ root = repository, detector = detectTenantYouTube } = {}) {
  const sites = await readTenantPreviewSites(root);
  const output = path.join(root, '.supabase', 'tenant-preview');
  await access(path.join(output, 'assets/js/supabase-config.js'));
  const redirects = await readFile(path.join(output, '_redirects'), 'utf8');
  const accountRoutes = new Map();
  for (const line of redirects.split('\n')) {
    const [from, to, status] = line.trim().split(/\s+/);
    if (/^\/tenant-account-[a-z-]+\.html$/.test(to) && /^200!?$/.test(status)) accountRoutes.set(from, to);
  }

  return createServer(async (request, response) => {
    response.setHeader('Cache-Control', 'no-store');
    response.setHeader('X-Robots-Tag', 'noindex, nofollow');
    response.setHeader('X-Content-Type-Options', 'nosniff');
    response.setHeader('Referrer-Policy', 'no-referrer');
    const send = (status, body, type = 'text/plain; charset=utf-8') => {
      response.writeHead(status, { 'Content-Type': type });
      response.end(request.method === 'HEAD' ? undefined : body);
    };
    if (!['GET', 'HEAD'].includes(request.method)) return send(405, 'Method not allowed');
    const [pathname] = (request.url || '').split('?');
    if (!/^\/(?:[a-zA-Z0-9_./-]*)$/.test(pathname) || pathname.split('/').some(part => part.startsWith('.'))) {
      return send(404, 'Page not found');
    }

    const detection = /^\/tenants\/([a-z0-9-]+)\/youtube-live$/.exec(pathname);
    if (detection) {
      const site = sites.get(detection[1]);
      if (!site) return send(404, 'Page not found');
      if (request.method === 'HEAD') return send(200, '', contentTypes['.json']);
      try {
        const result = await detector(site.watch);
        return send(200, JSON.stringify(result), contentTypes['.json']);
      } catch {
        return send(502, 'Live detection is temporarily unavailable');
      }
    }

    const file = accountRoutes.get(pathname) ?? (pathname.endsWith('/') ? `${pathname}index.html` : pathname);
    const contentType = contentTypes[path.extname(file)];
    if (!contentType) return send(404, 'Page not found');
    try {
      return send(200, await readFile(path.join(output, file.slice(1))), contentType);
    } catch (error) {
      return ['ENOENT', 'EISDIR', 'ENOTDIR'].includes(error.code)
        ? send(404, 'Page not found') : send(500, 'Preview asset unavailable');
    }
  });
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const { values } = parseArgs({ options: { port: { type: 'string', default: '4177' } } });
    const port = Number(values.port);
    if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Use a port from 1 to 65535.');
    const server = await createTenantPreviewServer();
    server.on('error', error => { console.error(error.message); process.exitCode = 1; });
    server.listen(port, '127.0.0.1', () => console.log(`Tenant preview is listening at http://127.0.0.1:${port}`));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
