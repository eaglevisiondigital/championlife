// DT's release window only. Reuse the direct, verify-full GP connection and
// read-only target proof. No Classroom migrations or application code run.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { connection, sha } from '../classroom/run.mjs';

const version = '20261217133400';
const name = 'family_hub_kids';
const digest = 'c193f69d4d9ba0bf88e05e51fb60eff730f931cc4acc3f3d343671d63d115b0a';
const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');

export function loadPack() {
  const sql = read(`../../migrations/${version}_${name}.sql`);
  assert.equal(sha(sql), digest, 'Family Hub Kids migration differs from PR #246 at 08148f9');
  const post = read('postcheck.sql');
  assert(post.includes(digest), 'Review the migration digest in postcheck.sql');
  return { sql, pre: read('precheck.sql'), post, target: read('../classroom/target.sql') };
}

export function program({ sql, pre, post, target }, mode) {
  assert(['precheck', 'postcheck', 'apply-after-approval'].includes(mode), 'Unknown release step');
  const steps = [
    'begin isolation level repeatable read read only;',
    "set local statement_timeout = '30s';",
    "set local search_path = pg_catalog;",
    target, mode === 'postcheck' ? post : pre, 'rollback;',
  ];
  if (mode === 'apply-after-approval') {
    // Recheck in this same verified session under the migration ledger lock.
    steps.push('begin;', "set local lock_timeout = '5s';", "set local statement_timeout = '120s';",
      'set local search_path = pg_catalog;',
      'lock table supabase_migrations.schema_migrations in share row exclusive mode;',
      pre, sql,
      `insert into supabase_migrations.schema_migrations(version,name,statements)
       values ('${version}','${name}',array[$kids_sql$${sql}$kids_sql$]);`,
      post, 'commit;');
  }
  return steps.join('\n') + '\n';
}

if (resolve(process.argv[1]) === import.meta.filename) {
  const pack = loadPack();
  const [, , mode, expected, ...extra] = process.argv;
  assert.equal(extra.length, 0, 'Unexpected arguments');
  if (mode === 'verify') {
    assert.equal(expected, undefined);
    console.log(`Verified ${version}_${name}.sql SHA-256 ${digest}. No connection opened.`);
  } else {
    const input = program(pack, mode);
    const { args, env } = connection(expected, process.env);
    const result = spawnSync('psql', args, { input, env, stdio: ['pipe', 'inherit', 'inherit'] });
    if (result.error) throw result.error;
    process.exitCode = result.status ?? 1;
  }
}
