import { deepStrictEqual } from 'node:assert';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { JSDOM } from 'jsdom';

const [baseDirectory, hostedDirectory, previewOrigin, surface = 'public'] = process.argv.slice(2);
if (!baseDirectory || !hostedDirectory) throw new Error('Pass the built base and downloaded hosted directories.');
const kidsCheckIn = surface === 'kids-check-in';
if (!kidsCheckIn && surface !== 'public') throw new Error('Choose public or kids-check-in surfaces.');
const expectedOrigin = kidsCheckIn
  ? /^https:\/\/[a-f0-9]{24}--championlifechurch\.netlify\.app$/
  : /^https:\/\/deploy-preview-[1-9]\d*--championlifechurch\.netlify\.app$/;
if (previewOrigin && !expectedOrigin.test(previewOrigin)) {
  throw new Error('Asset comparison requires the exact Netlify Deploy Preview origin.');
}
const origin = previewOrigin || 'https://preview.fixture.invalid';
const pages = kidsCheckIn
  ? ['kids-check-in.html', 'staff-kids-check-in.html', 'staff-kids-import.html']
  : ['connection-card.html', 'watch.html', 'sermon-notes.html', 'kids.html'];
const digest = source => createHash('sha256').update(source).digest('hex');
const assets = new Set();

function canonicalLink(href, pageUrl) {
  if (!href || href.startsWith('#') || /^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(href)) return href;
  const link = new URL(href, pageUrl);
  const path = link.pathname.endsWith('/index.html') ? link.pathname.slice(0, -'index.html'.length) : link.pathname.replace(/\.html$/, '');
  return path + link.search + link.hash;
}

function removeNetlifyToolbar(document) {
  const tooltip = document.body.lastElementChild;
  if (!tooltip?.matches('div[data-netlify-deploy-id][data-netlify-site-id][data-vcs="github"][style="position:fixed"]') || tooltip.attributes.length !== 4) return;
  if (!/^[a-f0-9]{24}$/.test(tooltip.dataset.netlifyDeployId) || !/^[a-f0-9-]{36}$/.test(tooltip.dataset.netlifySiteId)) return;
  const meaningful = [...tooltip.childNodes].filter(node => node.nodeType !== 3 || node.textContent.trim());
  if (meaningful.length !== 2 || meaningful[0].nodeType !== 8 ||
      meaningful[0].textContent.trim() !== 'This div is automatically inserted by Netlify for all Deploy Preview URLs.' ||
      !meaningful[1].matches?.('script[async][src="/.netlify/scripts/cdp"]') || meaningful[1].attributes.length !== 2 || meaningful[1].textContent.trim()) return;
  tooltip.remove();
}

function domValue(node, pageUrl) {
  if (node.nodeType === 10) return ['doctype', node.name, node.publicId, node.systemId];
  if (node.nodeType === 3 || node.nodeType === 8) return [node.nodeType, node.textContent];
  const attributes = [...(node.attributes || [])].map(({ name, value }) =>
    [name, node.localName === 'a' && name === 'href' ? canonicalLink(value, pageUrl) : value]);
  attributes.sort(([left], [right]) => left.localeCompare(right));
  return [node.nodeName, attributes, [...node.childNodes].map(child => domValue(child, pageUrl))];
}

function comparePage(source, hosted, pageUrl) {
  const base = new JSDOM(source, { url: pageUrl });
  const actual = new JSDOM(hosted, { url: pageUrl });
  try {
    removeNetlifyToolbar(actual.window.document);
    for (const { window: { document } } of [base, actual]) {
      while (document.body.lastChild?.nodeType === 3 && !document.body.lastChild.textContent.trim()) document.body.lastChild.remove();
    }
    deepStrictEqual(domValue(actual.window.document, pageUrl), domValue(base.window.document, pageUrl));
    for (const node of base.window.document.querySelectorAll('script[src], img[src], source[src], link[rel="stylesheet"][href]')) {
      const asset = new URL(node.getAttribute('src') ?? node.getAttribute('href'), pageUrl);
      // The sibling preview's build pins its own isolated backend. Its generated
      // browser config is verified against that pin separately from static assets.
      if (kidsCheckIn && asset.pathname === '/assets/js/supabase-config.js') continue;
      if (asset.origin === origin) {
        asset.hash = '';
        assets.add(asset.href);
      }
    }
  } finally {
    base.window.close();
    actual.window.close();
  }
}

let failures = 0;
for (const page of pages) {
  try {
    const [source, hosted] = await Promise.all([readFile(resolve(baseDirectory, page)), readFile(resolve(hostedDirectory, page))]);
    comparePage(source.toString('utf8'), hosted.toString('utf8'), `${origin}/${page}`);
    console.log(`Equivalent parsed HTML: ${page}`);
    console.log(`Base SHA-256 ${digest(source)}; hosted SHA-256 ${digest(hosted)}`);
  } catch (error) {
    failures++;
    console.error(`Hosted comparison failed: ${page}\n${error.message.slice(0, 1800)}`);
  }
}

if (previewOrigin) {
  for (const asset of assets) {
    const url = new URL(asset);
    try {
      const basePath = resolve(baseDirectory, `.${decodeURIComponent(url.pathname)}`);
      if (!basePath.startsWith(resolve(baseDirectory) + '/')) throw new Error('Asset path is outside the base build.');
      const [expected, response] = await Promise.all([
        readFile(basePath),
        fetch(url, { redirect: 'error', signal: AbortSignal.timeout(10000) }),
      ]);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const actual = Buffer.from(await response.arrayBuffer());
      if (!expected.equals(actual)) throw new Error(`Base SHA-256 ${digest(expected)} differs from hosted SHA-256 ${digest(actual)}.`);
      console.log(`Identical asset bytes: ${url.pathname} ${digest(actual)}`);
    } catch (error) {
      failures++;
      console.error(`Hosted asset comparison failed: ${url.pathname} · ${error.message}`);
    }
  }
}
if (failures) process.exitCode = 1;
