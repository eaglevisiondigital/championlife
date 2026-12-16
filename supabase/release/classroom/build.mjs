// Offline only. Use the reviewed classroom group, never a global migration push.
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { files, loadPack, sha } from './run.mjs';

// PR #218's explicit order. Keep the reviewed sources out of main's automatic migration queue.
export const order = [
  '20261206000100_classroom_checkin.sql',
  '20261206000200_classroom_family.sql',
  '20261206000300_classroom_import.sql',
  '20261206000400_classroom_contact.sql',
  '20261206000500_classroom_events.sql',
  '20261207133000_classroom_allergy_alert.sql',
  '20261207180000_classroom_family_checkout.sql',
  '20261207180100_classroom_tag_policy.sql',
  '20261207180200_classroom_email_search.sql',
  '20261209110000_classroom_attendance_summary.sql',
  '20261209114500_classroom_capacity_and_comparison.sql',
  '20261209130000_classroom_teacher_resources.sql',
  '20261209140000_classroom_walkthrough_adjustments.sql',
  '20261209140100_classroom_pickup_review.sql',
  '20261209140200_classroom_profile_scope.sql',
  '20261209140300_classroom_preprint_review.sql',
  '20261210110000_classroom_immediate_label_review.sql',
  '20261210110100_classroom_read_queued_review.sql',
  '20261210121000_classroom_puppet_skits.sql'
];

export function build(dir) {
  const migrations = new URL('./migrations/', import.meta.url);
  assert.deepEqual(order, readdirSync(migrations).filter(n => /^\d{14}_classroom_.*\.sql$/.test(n)).sort());
  assert.equal(order.length, 19, 'Review any change to the 19-file application scope');
  mkdirSync(dir);
  mkdirSync(join(dir, 'migrations'));
  const sums = [];
  for (const name of [...files, ...order.map(n => 'migrations/' + n)]) {
    const bytes = readFileSync(new URL(name, import.meta.url));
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
