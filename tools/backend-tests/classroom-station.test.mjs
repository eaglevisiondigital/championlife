import assert from 'node:assert/strict';
import { test } from 'node:test';
import { chromium } from 'playwright';
import { attachStation } from './classroom-station.mjs';

const address = 'https://example.test/staff-classroom-check-in.html';

test('restrict launch to secure staff routes and simple printer names', async () => {
  await assert.rejects(attachStation({}, 'http://example.test/staff-classroom-check-in.html', ['Desk']), /HTTPS/);
  await assert.rejects(attachStation({}, address, ['-d']), /queue names/);
});

async function setup(t) {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
  t.after(() => browser.close());
  const page = await browser.newPage();
  const jobs = [];
  const device = { enabled: true, accepts: true };
  await attachStation(page, address, ['Desk'], async (command, args, pdf) => {
    if (command === 'lpstat') {
      if (args[0] === '-p') return device.enabled ? 'printer Desk is idle.' : 'printer Desk disabled';
      return device.accepts ? 'Desk accepting requests since Monday' : 'Desk not accepting requests';
    }
    assert.equal(command, 'lp');
    jobs.push({ args, pdf });
  });
  await page.route('**/*', route => route.fulfill({ contentType: 'text/html', body: '<body><main>Private roster</main></body>' }));
  await page.goto(address);
  await page.addStyleTag({ path: '../../assets/css/classroom-checkin.css' });
  for (const file of ['vendor/qrcode-generator', 'classroom-checkin-qr', 'classroom-checkin-print']) {
    await page.addScriptTag({ path: '../../assets/js/' + file + '.js' });
  }
  await page.evaluate(() => {
    window.sheet = () => ClassroomCheckinPrint.labels({
      scan_token: '00000000-0000-4000-8000-000000000001', security_code: 'A1234567',
      participants: ['Sky', 'Sam'].map(name => ({ name, room_name: 'Kids', allergies: ['Milk'] }))
    }, 'test', false);
  });
  return { page, jobs, device };
}

test('managed station sends one two-page job and clears the private sheet', async t => {
  const { page, jobs } = await setup(t);
  assert.deepEqual(await page.evaluate(() => kidsPrinter('list')), ['Desk']);
  assert.equal(await page.evaluate(() => kidsPrinter('status', 'Desk')), true);
  await page.evaluate(() => ClassroomCheckinPrint.print(sheet(), 'Desk'));
  assert.equal(jobs.length, 1);
  assert.equal(jobs[0].pdf.subarray(0, 5).toString(), '%PDF-');
  assert.equal(jobs[0].pdf.toString('latin1').match(/\/Type\s*\/Page\b/g).length, 2);
  assert.deepEqual(jobs[0].args.slice(0, 4), ['-d', 'Desk', '-t', 'Kids labels']);
  assert.equal(await page.locator('.classroom-print-surface').count(), 0);
});

test('disabled or rejecting queues never submit or silently fall back', async t => {
  const { page, jobs, device } = await setup(t);
  device.enabled = false;
  assert.equal(await page.evaluate(() => kidsPrinter('status', 'Desk')), false);
  device.enabled = true;
  device.accepts = false;
  await assert.rejects(page.evaluate(() => ClassroomCheckinPrint.print(sheet(), 'Desk')), /Check the printer/);
  assert.equal(await page.locator('.classroom-print-surface').count(), 0);
  assert.equal(jobs.length, 0);
});

test('reject unknown queue, non-label content and navigation away from desk', async t => {
  const { page, jobs } = await setup(t);
  await assert.rejects(page.evaluate(() => kidsPrinter('print', 'Other')), /Unknown printer/);
  await assert.rejects(page.evaluate(() => kidsPrinter('print', 'Desk')), /sheet required/);
  await page.goto('https://other.test/staff-classroom-check-in.html');
  await assert.rejects(page.evaluate(() => kidsPrinter('list')), /Station page/);
  assert.equal(jobs.length, 0);
});

test('browser mode keeps the dialog even on a managed device', async t => {
  const { page, jobs } = await setup(t);
  assert.equal(await page.evaluate(async () => {
    let count = 0;
    window.print = () => { count++; dispatchEvent(new Event('afterprint')); };
    await ClassroomCheckinPrint.print(sheet());
    return count;
  }), 1);
  assert.equal(jobs.length, 0);
});
