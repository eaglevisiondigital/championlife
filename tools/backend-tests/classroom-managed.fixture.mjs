import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { attachStation } from './classroom-station.mjs';

// Exercise the launcher on the real staff page. Only the CUPS process is simulated.
export async function managedStation(page, artifact) {
  const name = 'TEST_Kids';
  const jobs = [];
  let enabled = true;
  assert.equal(new URL(page.url()).hostname, '127.0.0.1');
  await attachStation(page, page.url(), [name], async (program, args, data) => {
    if (program === 'lpstat') {
      assert.equal(args[1], name);
      if (args[0] === '-a') return name + ' accepting requests';
      return 'printer ' + name + (enabled ? ' is idle.' : ' disabled');
    }
    assert.equal(program, 'lp');
    assert.deepEqual(args.slice(0, 2), ['-d', name]);
    jobs.push(data);
  });
  await page.reload();
  const picker = page.getByLabel('Label printer for this tab', { exact: true });
  return {
    async choose() {
      await picker.selectOption(name);
      await page.getByText(/Queue accepting labels directly/).waitFor();
    },
    async cycle() {
      enabled = false;
      await page.getByRole('button', { name: 'Check printer', exact: true }).click();
      await page.getByText(/Queue unavailable/).waitFor();
      enabled = true;
      await page.getByText(/Queue accepting labels directly/).waitFor({ timeout: 20000 });
      assert.equal(await picker.inputValue(), name);
      await picker.selectOption('');
    },
    async verify(file, expected) {
      await page.waitForFunction(() => !document.body.classList.contains('classroom-printing'));
      assert.equal(await page.evaluate(() => window.kidsPrintCalls), 0);
      assert.equal(jobs.length, 1);
      const input = jobs[0];
      const info = execFileSync('pdfinfo', ['-'], { input, encoding: 'utf8' });
      assert.match(info, /Pages:\s+1\b/);
      assert.match(info, /Page size:\s+288 x 162 pts/);
      assert.match(execFileSync('pdftotext', ['-', '-'], { input, encoding: 'utf8' }), expected);
      if (artifact) await writeFile(resolve(dirname(artifact), 'classroom-local-' + file), input);
    }
  };
}
