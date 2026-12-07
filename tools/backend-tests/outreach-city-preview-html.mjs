import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';

// Netlify prettifies links to root HTML pages and may reorder their attributes.
// Compare the rest of the page, including inline scripts and all asset links.
function normalizedHtml(file) {
  const dom = new JSDOM(readFileSync(file, 'utf8'));
  const { window } = dom;
  try {
    for (const anchor of window.document.querySelectorAll('a[href]')) {
      const href = anchor.getAttribute('href');
      const rootPage = href.match(/^\/?([a-z0-9_-]+)\.html$/i);
      if (rootPage) anchor.setAttribute('href', rootPage[1] === 'index' ? '/' : `/${rootPage[1]}`);
      const attributes = [...anchor.attributes].map(({ name, value }) => [name, value]);
      attributes.sort(([first], [second]) => first.localeCompare(second));
      for (const [name] of attributes) anchor.removeAttribute(name);
      for (const [name, value] of attributes) anchor.setAttribute(name, value);
    }
    return dom.serialize();
  } finally {
    window.close();
  }
}

const [expected, hosted] = process.argv.slice(2);
process.exitCode = normalizedHtml(expected) === normalizedHtml(hosted) ? 0 : 1;
