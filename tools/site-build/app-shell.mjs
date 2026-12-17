import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

// Use the same first-party, pre-paint check on account redirects, Family Hub,
// staff pages and generated tenant sites, including pages with a strict CSP.
const shell = '<script src="/assets/js/app-shell.js"></script><link rel="stylesheet" href="/assets/css/app-shell.css">';

export async function applyAppShell(output, files) {
  for (const file of files) {
    if (!file.endsWith('.html')) continue;
    const destination = path.join(output, file);
    const html = await readFile(destination, 'utf8');
    if (html.includes(shell)) continue;
    const page = html.replace(/<meta\s+charset\s*=[^>]*>/i, match => match + shell);
    if (page === html) throw new Error(`Missing charset in shell page ${file}`);
    await writeFile(destination, page);
  }
}
