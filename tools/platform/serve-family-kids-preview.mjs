// A local build of the dedicated Kids Deploy Preview. Only public TEST
// configuration is used. Never read or embed any service credential.
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { extname, join } from 'node:path';
import { buildSite } from '../site-build/build.mjs';
import { kidsBranch } from '../site-build/family-kids.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));
const targets = JSON.parse(await readFile(join(root, 'config/platform/acceptance-targets.json')));
const dedicated = 'codex/gp-kids-checkin-full-build-20261206';
const ref = targets.branches[kidsBranch];
if (ref !== 'eoaewbocjejdiljemoht' || ref !== targets.branches[dedicated] || targets.denied.includes(ref)) {
  throw new Error('Kids TEST pin is missing or invalid.');
}
const { backend, output } = await buildSite({root, env: {
  CONTEXT: 'deploy-preview', HEAD: kidsBranch,
  CHAMPION_PREVIEW_SUPABASE_URL: 'https://' + ref + '.supabase.co',
  CHAMPION_PREVIEW_SUPABASE_PUBLISHABLE_KEY: targets.previewBuilds[dedicated].publishableKey
}});
if (backend !== 'isolated-preview') throw new Error('Kids TEST backend was not selected.');
const redirects = new Map();
for (const rule of (await readFile(join(output, '_redirects'), 'utf8')).split('\n')) {
  const [from, to, code] = rule.trim().split(/\s+/);
  if (/^200!?$/.test(code) && /^\/tenant-account-[a-z-]+\.html$/.test(to)) redirects.set(from, to);
}
const types = {'.html':'text/html', '.js':'application/javascript', '.css':'text/css', '.json':'application/json',
  '.png':'image/png', '.jpg':'image/jpeg', '.webp':'image/webp', '.svg':'image/svg+xml'};
const server = createServer(async (req, res) => {
  const name = req.url.split('?')[0];
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  res.setHeader('Referrer-Policy', 'no-referrer');
  if (!['GET','HEAD'].includes(req.method) || !/^\/[\w./-]*$/.test(name) ||
      name.split('/').some(s => s.startsWith('.'))) return res.writeHead(404).end();
  if (name === '/') return res.writeHead(302, { Location: '/family-hub.html' }).end();
  const file = redirects.get(name) || name;
  const type = types[extname(file)];
  if (!type) return res.writeHead(404).end();
  try {
    const path = join(output, file);
    if (!(await stat(path)).isFile()) return res.writeHead(404).end();
    const data = await readFile(path);
    res.writeHead(200, {'Content-Type':type}).end(req.method === 'HEAD' ? undefined : data);
  } catch { res.writeHead(404).end(); }
});
server.listen(4178, '127.0.0.1', () => console.log('Kids TEST at http://127.0.0.1:4178/family-hub.html'));
