// Run from the reviewed checkout. No arbitrary migration paths or parent apply mode.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { connection, loadPack, sha } from '../run.mjs';

const manifestHash = '0043689f97ace1d9a2f9cf9853bec42ee5e897f95a473dd5dce747e974164068';
const apply = 'apply-through-27-after-approval';
function checked(path, hash) {
  const bytes = readFileSync(path);
  assert.equal(sha(bytes), hash, 'SHA-256 mismatch for ' + path);
  return bytes.toString('utf8');
}

export function loadExtension(dir = import.meta.dirname, variant) {
  assert(variant === undefined || variant === '--calendar', 'Unknown Family Hub variant');
  const calendar = variant === '--calendar';
  const base = resolve(dir, '..');
  const manifest = JSON.parse(checked(join(dir, 'manifest.json'), manifestHash));
  checked(join(base, 'SHA256SUMS'), manifest.base);
  const pack = loadPack(base);
  const readCheck = file => checked(join(dir, file), manifest.checks[file]);
  const catalog = readCheck('catalog.sql');
  const check = readCheck('postcheck.sql');
  const staff = readFileSync(join(base, 'staff-spec.sql'), 'utf8').replace('/* allow fresh */', 'false');
  const files = manifest.migrations;
  assert.equal(files.length, 9);
  let previous = pack.migrations.at(-1).version;
  const extra = files.map(({position, file, sha256, status}, i) => {
    assert.equal(position, 20 + i);
    assert.equal(status, position === 28 ? 'held' : 'review');
    const [, version, name] = /^(\d{14})_(classroom_[a-z_]+)\.sql$/.exec(file);
    assert(version > previous);
    previous = version;
    const sql = checked(resolve(base, '../../migrations', file), sha256);
    assert(!/\bcron\s*\.|^\s*(?:begin|commit|rollback)\s*;|^\s*\\|\$extension_source\$/im.test(sql));
    return {version, name, sql, hash: sha256};
  });
  assert.equal(extra.at(-1).name, 'classroom_parent_lessons');
  const inventory = [...pack.migrations, ...extra].map((m,i) => {
    const alternate = i === 0 ? "'" + sha(m.adoptionSql) + "'" : 'NULL';
    return `(${i+1},'${m.version}','${m.name}','${m.hash}',${alternate})`;
  }).join(',\n');
  // The frozen pack stays byte-identical. In the calendar profile, change only
  // its expected Hub body in memory. Never send the calendar file to psql.
  let baseline = pack.post;
  if (calendar) {
    const file = checked(resolve(base, '../family-hub-calendar-forward-candidate.sql'), manifest.calendar.source);
    assert.equal(sha(file.split('$$')[1]), manifest.calendar.body, 'Calendar body mismatch');
    const original = "('private.family_hub(text)',true,'ff7884cbdd93210aa3f2e213cd0d5287c3bacc9f3699d5eef841e9f3bc0f6fd4')";
    assert.equal(baseline.split(original).length, 2, 'Expected one frozen Family Hub pin');
    baseline = baseline.replace(original, `('private.family_hub(text)',true,'${manifest.calendar.body}')`);
  }
  // Serve Teams changes the calendar behavior without changing its function body.
  const guard = calendar ? `do $$ begin
    if to_regclass('private.serve_teams') is not null or to_regprocedure('private.serve_upcoming(uuid,uuid)') is not null
    then raise exception 'Unreviewed Serve Teams calendar dependency'; end if;
  end $$;` : '';
  function post(stage) {
    const pins = manifest.stages[stage];
    return guard + '\n' + staff + '\n' + check.replaceAll('/* stage */', String(stage))
      .replace('/* inventory */', inventory).replace('/* catalog */', () => catalog)
      .replace('/* routines */', calendar ? manifest.calendar.routines[stage] : pins.funcs).replace('/* structure */', pins.schema_hash);
  }
  return {pack, extra, calendar, pre:baseline + '\n' + post(19), post27:post(27), post28:calendar ? null : post(28)};
}

function step({version, name, sql}) {
  return sql + '\n' + `insert into supabase_migrations.schema_migrations(version,name,statements)
    values ('${version}','${name}',array[$extension_source$${sql}$extension_source$]);`;
}

// Both allowed histories are rehearsed. The operator CLI requires the adoption history.
export function extensionProgram(bundle, mode, requireAdoption = true) {
  const { pack, extra, pre, post27, post28 } = bundle;
  assert(['precheck', apply, 'postcheck', 'postcheck-28'].includes(mode), 'Unknown extension mode');
  if (bundle.calendar) {
    assert(requireAdoption, 'Calendar requires adoption history');
    assert(mode !== 'postcheck-28', 'Calendar review ends at 27');
  }
  const adoption = requireAdoption ? `do $$ begin
    if not exists (select from supabase_migrations.schema_migrations where version='20261206000100'
      and encode(sha256(convert_to(statements[1],'UTF8')),'hex')='${sha(pack.migrations[0].adoptionSql)}')
    then raise exception 'Expected adoption history'; end if; end $$;` : '';
  const check = mode === 'postcheck' ? post27 : mode === 'postcheck-28' ? post28 : pre;
  const proof = ['begin read only;', 'set transaction isolation level repeatable read;',
    "set local statement_timeout='30s';", pack.target, adoption, check];
  if (mode !== apply) return [...proof, 'rollback;'].join('\n');
  const ids = "select 'private.classroom_staff_grants'::regclass::oid as staff_id," +
    " 'private.classroom_staff_role(uuid,uuid)'::regprocedure::oid as helper_id";
  const unchanged = String.raw`select staff_id=:staff_id and helper_id=:helper_id as same_staff from (${ids}) s
\gset
\if :same_staff
\else
  do $$ begin raise exception 'Staff objects changed'; end $$;
\endif`;
  return [...proof, ids, '\\gset', 'rollback;', 'begin;', "set local lock_timeout='5s';",
    "set local statement_timeout='120s';",
    'lock table supabase_migrations.schema_migrations in share row exclusive mode;',
    'lock table private.classroom_staff_grants in share mode;', adoption, pre, unchanged,
    ...extra.slice(0,8).map(step), post27, unchanged, 'commit;'].join('\n');
}

if (resolve(process.argv[1]) === import.meta.filename) {
  const [, , mode, ...args] = process.argv;
  const variant = args.at(-1) === '--calendar' ? args.pop() : undefined;
  const [ref, ...extra] = args;
  const bundle = loadExtension(import.meta.dirname, variant);
  assert(!extra.length && (mode === 'verify' ? !ref : !!ref), 'Unexpected extension arguments');
  if (mode === 'verify') {
    console.log(variant ?? 'original', 'Verified 19 base and 9 extension sources. Parent lessons held. No connection opened.');
  } else {
    const input = extensionProgram(bundle, mode);
    const {args, env} = connection(ref, process.env);
    const result = spawnSync('psql', args, {input, env, stdio:['pipe','inherit','inherit']});
    if (result.error) throw result.error;
    process.exitCode = result.status ?? 1;
  }
}
