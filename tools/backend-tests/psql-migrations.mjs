import { readFileSync } from 'node:fs';
import { nmiMigrationOrder } from './migration-order.mjs';

// stdin to psql normally commits each statement. Keep each migration atomic,
// including the Classroom receipt lock and the backfill it protects. Three
// historical migrations already manage their own transaction boundaries.
export function replayPsqlMigrations(sql) {
  for (const file of nmiMigrationOrder) {
    const source = readFileSync(new URL('../../supabase/migrations/' + file, import.meta.url), 'utf8');
    sql(/^begin\s*;/im.test(source) ? source : 'begin;\n' + source + '\ncommit;\n');
  }
}
