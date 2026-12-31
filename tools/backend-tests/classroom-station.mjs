// Optional local operator tool. No HTTP listener, remote driver or saved PDFs.
import { execFile } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright';

export function command(program, args, input) {
  return new Promise((resolve, reject) => {
    const child = execFile(program, args, { timeout: 8000, env: { ...process.env, LC_ALL: 'C' } },
      (error, output) => error ? reject(error) : resolve(output));
    child.stdin.on('error', reject);
    child.stdin.end(input);
  });
}

export async function attachStation(page, address, names, run = command) {
  const target = new URL(address);
  const allowed = url => url.origin === target.origin && url.pathname === '/staff-classroom-check-in.html';
  if (!allowed(target) || !(target.protocol === 'https:' ||
      (target.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(target.hostname)))) {
    throw new Error('Specify an HTTPS or loopback staff check-in page.');
  }
  if (!names.length || names.some(name => !/^[a-zA-Z0-9_][a-zA-Z0-9_.-]{0,126}$/.test(name))) {
    throw new Error('Supply approved CUPS queue names.');
  }
  let printing = false;
  async function ready(name) {
    const [device, queue] = await Promise.all([run('lpstat', ['-p', name]), run('lpstat', ['-a', name])]);
    return ['is idle', 'now printing'].some(status => device.startsWith('printer ' + name + ' ' + status)) &&
      queue.startsWith(name + ' accepting requests');
  }
  await page.exposeBinding('kidsPrinter', async ({ frame }, action, name) => {
    const trusted = () => frame === page.mainFrame() && allowed(new URL(frame.url()));
    if (!trusted()) throw new Error('Station page required.');
    if (action === 'list') return names;
    if (!names.includes(name)) throw new Error('Unknown printer.');
    if (action === 'status') return ready(name).catch(() => false);
    if (action !== 'print' || printing) throw new Error('Printing unavailable.');
    printing = true;
    try {
      if (!await ready(name)) throw new Error('Printer unavailable.');
      const selector = 'body.classroom-printing > .classroom-print-surface > .classroom-print-labels';
      const sheet = await page.$(selector);
      const count = await sheet?.evaluate(node => {
        const stray = [...document.body.childNodes].some(child => child.nodeType === 3 && child.textContent.trim());
        return stray ? 0 : node.querySelectorAll(":scope > .classroom-print-label").length;
      });
      if (!count || count > 21) throw new Error('Label sheet required.');
      const pdf = await page.pdf({ preferCSSPageSize: true, printBackground: true, width: '4in', height: '2.25in' });
      if (!trusted() || !await sheet.evaluate(node => node.matches("body.classroom-printing > .classroom-print-surface > .classroom-print-labels")) ||
          pdf.length > 8000000 || pdf.toString('latin1').match(/\/Type\s*\/Page\b/g)?.length !== count) {
        throw new Error('Check label layout or station selection.');
      }
      await run('lp', ['-d', name, '-t', 'Kids labels', '-o', 'media=Custom.4x2.25in', '-o', 'sides=one-sided'], pdf);
      return true;
    } finally {
      printing = false;
    }
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [, , address, ...queues] = process.argv;
  const browser = await chromium.launch({ headless: false });
  try {
    const page = await browser.newPage();
    await attachStation(page, address, queues);
    await page.goto(address);
    await page.waitForEvent('close', { timeout: 0 });
  } finally {
    await browser.close();
  }
}
