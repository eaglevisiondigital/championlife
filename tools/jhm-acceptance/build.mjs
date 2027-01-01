// A separate acceptance artifact. The normal site build and its publication manifest never include these pages.
import { copyFile, mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url));
const branch = 'codex/gp-login-unification-phase-b-20261207';
const prefix = '/tenants/jim-hockaday-ministries/';
const name = 'Jim Hockaday Ministries';
const pages = { 'index.html': 'Sign in', 'partner.html': 'Partner Only', 'giving.html': 'Partner Giving', 'people.html': 'People' };

export async function buildJhm(env = process.env) {
  const targets = JSON.parse(await readFile(join(root,'config/platform/acceptance-targets.json'),'utf8'));
  const project = targets.branches[branch];
  const key = targets.previewBuilds[branch]?.publishableKey;
  if (env.CONTEXT !== 'jhm-acceptance' || env.JHM_ACCEPTANCE_PROJECT !== project ||
      !/^[a-z]{20}$/.test(project || '') || targets.denied.includes(project) ||
      !/^sb_publishable_[A-Za-z0-9_-]{20,100}$/.test(key || '')) {
    throw Error('The Jim Hockaday Ministries build requires the approved GP acceptance project and its public browser key.');
  }
  const source = join(root, 'tools/jhm-acceptance');
  const brand = JSON.parse(await readFile(join(source, 'brand.json'), 'utf8'));
  let logo;
  if (brand.logo !== null || brand.logoSha256 !== null) {
    if (!/^[a-zA-Z0-9_-]+\.(png|webp|jpg|jpeg)$/.test(brand.logo)) throw Error('Use a reviewed logo file.');
    logo = await readFile(join(source, brand.logo));
    if (createHash('sha256').update(logo).digest('hex') !== brand.logoSha256) throw Error('Approved logo differs.');
  }
  const common = ['assets/js/champion-life-auth.js', 'assets/js/partner-platform-access.js',
    'assets/js/contact-communications.js', 'assets/css/contact-communications.css'];
  await mkdir(join(root, '.supabase'), {recursive:true});
  const output = await mkdtemp(join(root, '.supabase/jhm-acceptance-'));
  const folder = join(output, prefix);
  await mkdir(folder, {recursive:true});
  for (const item of common) await copyFile(join(root, item), join(folder, item.split('/').at(-1)));
  for (const file of ['theme.css','workspace.js']) await copyFile(join(source, file), join(folder, file));
  if (logo) await writeFile(join(folder, brand.logo), logo);
  const config = {url:'https://' + project + '.supabase.co', publishableKey:key, contactCommunicationsAcceptance:true};
  await writeFile(join(folder, 'acceptance.js'),
    "if (location.protocol === 'http:' && location.hostname === '127.0.0.1') window.CHAMPION_LIFE_SUPABASE = " +
    JSON.stringify(config) + ';\n');
  for (const [page, title] of Object.entries(pages)) {
    const staff = page === 'people.html';
    const html = `<!doctype html>
<html lang="en"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow">
<meta name="referrer" content="no-referrer">
<meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self' https://cdn.jsdelivr.net; connect-src ${config.url}; form-action 'none'; base-uri 'none'; object-src 'none'">
<title>${title} | ${name}</title>
<link rel="stylesheet" href="theme.css">
${staff ? '<link rel="stylesheet" href="contact-communications.css">' : ''}
</head><body>
<header>${logo ? '<img src="' + brand.logo + '" alt="' + name + '">' : '<strong>' + name + '</strong>'}
<button type="button" id="logout" hidden>Sign out</button></header>
<p class="preview">Acceptance only. Messages are simulated. Payments are off.</p>
<nav aria-label="Workspace"></nav>
<main><h1>${title}</h1><div id="workspace" aria-live="polite">Checking access…</div></main>
<script src="acceptance.js"></script>
<script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2"></script>
<script src="champion-life-auth.js"></script>
<script src="partner-platform-access.js"></script>
${staff ? '<script src="contact-communications.js"></script>' : ''}
<script src="workspace.js"></script>
</body></html>\n`;
    await writeFile(join(folder, page), html);
  }
  return {output, prefix, pages:Object.keys(pages)};
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  console.log(JSON.stringify(await buildJhm()));
}
