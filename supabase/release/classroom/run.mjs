// Node 22+, no package installation. No database URL, host override, scheduler or worker.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const ref = 'exdocjbmylgxssanymjk'; // tools/tenant-auth/invite.mjs PRODUCTION_REF
const host = 'db.' + ref + '.supabase.co';
const apply = 'apply-after-approval';
export const files = ['README.md', 'run.mjs', 'target.sql', 'precheck.sql', 'postcheck.sql', 'grants.sql', 'deferred-no-show.txt'];
export const sha = bytes => createHash('sha256').update(bytes).digest('hex');

export function loadPack(dir) {
  const lines = readFileSync(join(dir, 'SHA256SUMS'), 'utf8').trimEnd().split('\n');
  assert.equal(lines.length, files.length + 19);
  const contents = {};
  const migrations = [];
  for (const [i, line] of lines.entries()) {
    const [hash, file] = line.split('  ');
    const m = /^migrations\/(\d{14})_(classroom_[a-z_]+)\.sql$/.exec(file);
    if (i < files.length) assert.equal(file, files[i]);
    else assert(m && m[1] > (migrations.at(-1)?.version ?? ''), 'Invalid migration name or order');
    const bytes = readFileSync(join(dir, file));
    assert.equal(sha(bytes), hash, 'SHA-256 mismatch for ' + file);
    const source = bytes.toString('utf8');
    if (!m) {
      contents[file] = source;
      continue;
    }
    let sql = source;
    if (m[2] === 'classroom_family') {
      const block = contents['deferred-no-show.txt'];
      assert.equal(source.split(block).length, 2, 'Expected one reviewed no-show schedule');
      sql = source.replace(block, '-- Deferred by Classroom release pack. No schedule changes.\n');
    }
    assert(!/\bcron\s*\.|^\s*(?:begin|commit|rollback)\s*;|^\s*\\|\$classroom_source\$/im.test(sql),
      'Unexpected schedule, transaction or psql command in ' + file);
    migrations.push({ version: m[1], name: m[2], sql, hash: sha(sql) });
  }
  const inventory = migrations.map(m => "('" + m.version + "','" + m.name + "','" + m.hash + "')").join(',\n');
  const check = name => contents[name].replace('/* inventory */', inventory);
  return { migrations, pre: check('precheck.sql'), post: check('postcheck.sql'),
    target: contents['target.sql'], grants: contents['grants.sql'] };
}

export function applicationSql(pack) {
  // Preserve the actual applied SQL per version in the Supabase ledger. Any error,
  // including a postcondition failure, aborts the entire transaction on disconnect.
  const steps = pack.migrations.map(({ version, name, sql }) =>
    sql + '\ninsert into supabase_migrations.schema_migrations(version,name,statements) values (' +
    "'" + version + "','" + name + "',array[$classroom_source$" + sql + '$classroom_source$]);\n');
  return ['begin;', "set local lock_timeout = '5s';", "set local statement_timeout = '120s';",
    'lock table supabase_migrations.schema_migrations in share row exclusive mode;',
    pack.pre, ...steps, pack.grants, pack.post, 'commit;'].join('\n');
}

export function program(pack, mode) {
  assert(['precheck', 'postcheck', apply].includes(mode), 'Use verify, precheck, postcheck or ' + apply);
  const proof = ['begin read only;', "set local statement_timeout = '30s';", pack.target,
    mode === 'postcheck' ? pack.post : pack.pre, 'rollback;'].join('\n');
  return proof + '\n' + (mode === apply ? applicationSql(pack) : '');
}

export function connection(expected, env) {
  assert.equal(expected, ref, 'Project ref mismatch');
  assert(env.PGSSLROOTCERT && env.PGPASSFILE, 'Supply PGSSLROOTCERT and PGPASSFILE');
  assert(!env.PGHOSTADDR && !env.PGSERVICE && (!env.PGHOST || env.PGHOST === host), 'Unexpected host override');
  // No inherited libpq settings, startup files, password arguments or URI parsing.
  return {
    args: ['-X', '-w', '-v', 'ON_ERROR_STOP=1', '-h', host, '-p', '5432', '-U', 'postgres', '-d', 'postgres', '-f', '-'],
    env: { PATH: env.PATH, PGSSLMODE: 'verify-full', PGSSLROOTCERT: env.PGSSLROOTCERT, PGPASSFILE: env.PGPASSFILE,
      PGCONNECT_TIMEOUT: '12', PGGSSENCMODE: 'disable', PGCLIENTENCODING: 'UTF8' },
  };
}

if (resolve(process.argv[1]) === import.meta.filename) {
  const pack = loadPack(import.meta.dirname);
  const [, , mode, expected] = process.argv;
  if (mode === 'verify') {
    console.log('Verified 19 ordered migrations and release files. No connection opened.');
  } else {
    const input = program(pack, mode);
    const { args, env } = connection(expected, process.env);
    const result = spawnSync('psql', args, { input, env, stdio: ['pipe', 'inherit', 'inherit'] });
    if (result.error) throw result.error;
    process.exitCode = result.status ?? 1;
  }
}
