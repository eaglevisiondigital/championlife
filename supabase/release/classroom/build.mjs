// Offline only. Use the reviewed classroom group, never a global migration push.
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { classroomCheckinMigrationOrder as order } from '../../../tools/backend-tests/migration-order.mjs';
import { files, loadPack, sha } from './run.mjs';

export function build(dir) {
  const migrations = new URL('../../migrations/', import.meta.url);
  assert.deepEqual(order, readdirSync(migrations).filter(n => /^\d{14}_classroom_.*\.sql$/.test(n)).sort());
  assert.equal(order.length, 19, 'Review any change to the 19-file application scope');
  mkdirSync(dir);
  mkdirSync(join(dir, 'migrations'));
  const sums = [];
  for (const name of [...files, ...order.map(n => 'migrations/' + n)]) {
    const source = name.startsWith('migrations/') ? '../../' + name : name;
    const bytes = readFileSync(new URL(source, import.meta.url));
    writeFileSync(join(dir, name), bytes);
    sums.push(sha(bytes) + '  ' + name);
  }
  writeFileSync(join(dir, 'SHA256SUMS'), sums.join('\n') + '\n');
  loadPack(dir);
}

if (resolve(process.argv[1]) === import.meta.filename) {
  assert.equal(process.argv.length, 3, 'Specify a new output directory');
  build(resolve(process.argv[2]));
}
