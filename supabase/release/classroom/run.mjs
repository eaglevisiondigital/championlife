// Node 22+, no package installation. No database URL, host override, scheduler or worker.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const ref = 'exdocjbmylgxssanymjk'; // tools/tenant-auth/invite.mjs PRODUCTION_REF
const host = 'db.' + ref + '.supabase.co';
const apply = 'apply-after-approval';
export const files = ['README.md', 'ADOPTION.md', 'run.mjs', 'target.sql', 'precheck.sql',
  'staff-spec.sql', 'postcheck.sql', 'grants.sql', 'deferred-no-show.txt'];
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
  const first = migrations[0];
  assert.equal(first.version, '20261206000100');
  assert.equal(first.hash, '72b29f3721b310c9b1b82477197fb28c2999e41d80a5be1d16fd2f5ab1ca76a8',
    'Review the staff definitions and adoption changes before changing migration 01');
  first.adoptionSql = adoptStaff(first.sql);
  const adoptionHash = sha(first.adoptionSql);
  const inventory = migrations.map(m => {
    const alternate = m === first ? `'${adoptionHash}'` : 'NULL';
    return `('${m.version}','${m.name}','${m.hash}',${alternate})`;
  }).join(',\n');
  const check = name => {
    assert.equal(contents[name].split('/* staff spec */').length, 2, 'Expected one staff check in ' + name);
    const spec = contents['staff-spec.sql'].replace('/* allow fresh */', String(name === 'precheck.sql'));
    return contents[name].replace('/* inventory */', inventory).replace('/* staff spec */', () => spec)
      .replace('/* adoption hash */', adoptionHash);
  };
  return { migrations, pre: check('precheck.sql'), post: check('postcheck.sql'),
    target: contents['target.sql'], grants: contents['grants.sql'] };
}

// Only run against the pinned bytes above. The existing pair already has RLS
// and owner-only ACLs. Remove just its DDL, keeping all other revokes intact.
function adoptStaff(sql) {
  const changes = [
    [/^create table private\.classroom_staff_grants \([\s\S]*?^\);$/gm,
      '-- Adopt private.classroom_staff_grants in place.'],
    [/^alter table private\.classroom_staff_grants enable row level security;$/gm, ''],
    [/^revoke all on private\.classroom_staff_grants,/gm, 'revoke all on '],
    [/^create function private\.classroom_staff_role\([\s\S]*?^\$\$;$/gm,
      '-- Adopt private.classroom_staff_role(uuid,uuid) in place.'],
    [/^revoke all on function private\.classroom_staff_role\(uuid,uuid\),/gm, 'revoke all on function '],
  ];
  for (const [pattern, replacement] of changes) {
    assert.equal(sql.match(pattern)?.length, 1, 'Unexpected migration 01 block ' + pattern);
    sql = sql.replace(pattern, replacement);
  }
  return sql;
}

function step({ version, name, sql }) {
  // Store the same bytes we execute. Only 01 can have an adoption variant.
  return sql + '\ninsert into supabase_migrations.schema_migrations(version,name,statements) values (' +
    "'" + version + "','" + name + "',array[$classroom_source$" + sql + '$classroom_source$]);\n';
}

// Keep the read-only decision and both OIDs across ROLLBACK in this psql session.
// Never silently switch paths if the catalog changes while we wait for the ledger.
const identities = `coalesce(to_regclass('private.classroom_staff_grants')::oid, 0) as staff_oid,
  coalesce(to_regprocedure('private.classroom_staff_role(uuid,uuid)')::oid, 0) as helper_oid`;
const samePair = String.raw`select staff_oid = :staff_oid and helper_oid = :helper_oid as same_pair
from (select ${identities}) as current_pair
\gset
\if :same_pair
\else
  do $$ begin raise exception 'Classroom staff objects changed since precheck'; end $$;
\endif`;

function applicationSql(pack) {
  const [first, ...rest] = pack.migrations;
  return ['begin;', "set local lock_timeout = '5s';", "set local statement_timeout = '120s';",
    'lock table supabase_migrations.schema_migrations in share row exclusive mode;',
    '\\if :adopt', 'lock table private.classroom_staff_grants in share mode;', '\\endif',
    pack.pre, samePair,
    '\\if :adopt', step({ ...first, sql: first.adoptionSql }), '\\else', step(first), '\\endif',
    ...rest.map(step), pack.grants, pack.post,
    '\\if :adopt', samePair, '\\endif', 'commit;'].join('\n');
}

// GP's operator can require adoption even if both objects disappear before a
// subsequent invocation. Independent postcheck verifies the recorded variant.
export function program(pack, mode, option) {
  assert(['precheck', 'postcheck', apply].includes(mode), 'Use verify, precheck, postcheck or ' + apply);
  assert(option === undefined || option === '--expect-adoption', 'Unknown application pack option');
  const proof = ['begin read only;', 'set transaction isolation level repeatable read;',
    "set local statement_timeout = '30s';", pack.target];
  if (option === '--expect-adoption') {
    const expected = mode === 'postcheck'
      ? `exists (select from supabase_migrations.schema_migrations where version='20261206000100'
           and encode(sha256(convert_to(statements[1],'UTF8')),'hex') = '${sha(pack.migrations[0].adoptionSql)}')`
      : "to_regclass('private.classroom_staff_grants') is not null";
    proof.push(`do $$ begin if not (${expected}) then raise exception 'Expected adoption mode'; end if; end $$;`);
  }
  proof.push(mode === 'postcheck' ? pack.post : pack.pre);
  if (mode === apply) proof.push(`select *, staff_oid <> 0 as adopt from (select ${identities}) as pair\n\\gset`);
  proof.push('rollback;');
  if (mode === apply) proof.push(applicationSql(pack));
  return proof.join('\n') + '\n';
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
  const [, , mode, expected, option, ...extra] = process.argv;
  assert.equal(extra.length, 0, 'Unexpected arguments');
  if (mode === 'verify') {
    console.log('Verified 19 ordered migrations and release files. No connection opened.');
  } else {
    const input = program(pack, mode, option);
    const { args, env } = connection(expected, process.env);
    const result = spawnSync('psql', args, { input, env, stdio: ['pipe', 'inherit', 'inherit'] });
    if (result.error) throw result.error;
    process.exitCode = result.status ?? 1;
  }
}
