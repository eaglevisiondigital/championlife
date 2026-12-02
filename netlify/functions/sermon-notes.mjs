import acceptanceTargets from '../../config/platform/acceptance-targets.json' with { type: 'json' };

const PRODUCTION_PROJECT = 'https://exdocjbmylgxssanymjk.supabase.co';
const BOOKLET_PATH = /^\/booklets\/([a-z0-9]+(?:-[a-z0-9]+)*)(?:\/index\.html|\/)?$/;
const BOOKLET_POLICY = "sandbox allow-scripts allow-modals; default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline' https://fonts.googleapis.com; img-src data: blob: https://championlifefwb.com/assets/images/mobile-hero-crown-logo.png; font-src data: https://fonts.gstatic.com; frame-src about:; base-uri 'none'; form-action 'none'; frame-ancestors 'self'";

function projectFor(deployContext, env, targets) {
  const production = deployContext === 'production';
  if (!production && !['deploy-preview', 'branch-deploy'].includes(deployContext)) return null;
  const url = production ? env.CHAMPION_SERMON_SUPABASE_URL : env.CHAMPION_PREVIEW_SUPABASE_URL;
  const key = production ? env.CHAMPION_SERMON_SUPABASE_PUBLISHABLE_KEY : env.CHAMPION_PREVIEW_SUPABASE_PUBLISHABLE_KEY;
  const branch = env.CHAMPION_SERMON_PREVIEW_BRANCH || env.HEAD || env.BRANCH;
  const ref = targets.branches[branch];
  const validPreview = /^[a-z0-9]{20}$/.test(ref) && !targets.denied.includes(ref) &&
    url === `https://${ref}.supabase.co` && url !== PRODUCTION_PROJECT;
  const validProject = production ? url === PRODUCTION_PROJECT : validPreview;
  return validProject && /^sb_publishable_[A-Za-z0-9_-]+$/.test(key ?? '') ? { url, key } : null;
}

function reply(body, status, headers) {
  return new Response(body, {
    status,
    headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', ...headers }
  });
}

export function createSermonNotesHandler({ fetcher = fetch, env = process.env, targets = acceptanceTargets } = {}) {
  return async (request, context) => {
    const pathname = new URL(request.url).pathname;
    const catalog = pathname === '/api/sermon-notes/catalog';
    const slug = pathname.length <= 181 && BOOKLET_PATH.exec(pathname)?.[1];
    const head = request.method === 'HEAD';
    if (!catalog && (!slug || slug.length > 160)) return reply(null, 404);
    if (request.method !== 'GET' && !head) return reply(null, 405, { Allow: 'GET, HEAD' });

    const project = projectFor(context?.deploy?.context ?? env.CONTEXT, env, targets);
    if (!project) return reply(null, 503);
    try {
      const rpc = catalog ? 'sermon_notes_catalog' : 'sermon_notes_booklet';
      const response = await fetcher(`${project.url}/rest/v1/rpc/${rpc}`, {
        method: 'POST',
        headers: { apikey: project.key, 'Content-Type': 'application/json' },
        body: JSON.stringify(catalog ? {} : { p_slug: slug }),
        redirect: 'error',
        signal: AbortSignal.timeout(8000)
      });
      if (!response.ok) return reply(null, 502);

      const data = await response.json();
      if (catalog) {
        return reply(head ? null : JSON.stringify(data), 200, { 'Content-Type': 'application/json; charset=utf-8' });
      }
      if (data === null) return reply(null, 404);
      if (typeof data !== 'string') return reply(null, 502);

      const bytes = Buffer.from(data, 'base64');
      const utf8Bom = bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf;
      const utf16Bom = (bytes[0] === 0xff && bytes[1] === 0xfe) || (bytes[0] === 0xfe && bytes[1] === 0xff);
      const contentType = utf8Bom || utf16Bom || /<meta\s+[^>]*charset\s*=/i.test(bytes.subarray(0, 1024).toString('latin1'))
        ? 'text/html'
        : 'text/html; charset=utf-8';
      return reply(head ? null : bytes, 200, {
        'Content-Type': contentType,
        'Content-Security-Policy': BOOKLET_POLICY,
        'Referrer-Policy': 'no-referrer',
        'X-Frame-Options': 'SAMEORIGIN'
      });
    } catch {
      return reply(null, 502);
    }
  };
}

export default createSermonNotesHandler();
export const config = {
  path: ['/api/sermon-notes/catalog', '/booklets/:slug', '/booklets/:slug/', '/booklets/:slug/index.html'],
  preferStatic: true
};
