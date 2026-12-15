// Disposable Unix-socket cluster only. No production connection parameters accepted.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { appendFileSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { localPostgres } from './local-postgres.mjs';
import * as inventory from './migration-order.mjs';
import { build } from '../../supabase/release/classroom/build.mjs';
import { applicationSql, connection, loadPack, program } from '../../supabase/release/classroom/run.mjs';

const { nmiMigrationOrder, classroomCheckinMigrationOrder: order, serveTeamsMigrationOrder = [] } = inventory;
const root = new URL('../../', import.meta.url);
const source = path => readFileSync(new URL(path, root), 'utf8');
const ref = 'exdocjbmylgxssanymjk';
const tmp = mkdtempSync(join(tmpdir(), 'classroom-pack-'));
const dir = join(tmp, 'pack');
const db = await localPostgres();

try {
  build(dir);
  const pack = loadPack(dir);
  const socket = await db.connect();
  assert.match(socket.host, /^\//);
  const sql = input => spawnSync(join(process.env.TEST_POSTGRES_BIN, 'psql'), [
    '-X', '-w', '-v', 'ON_ERROR_STOP=1', '-h', socket.host, '-p', String(socket.port),
    '-U', 'postgres', '-d', 'postgres', '-f', '-',
  ], { input, encoding: 'utf8', env: { PATH: process.env.PATH } });

  await test('19 byte-identical sources in reviewed order, only the scheduler deferred', () => {
    assert.equal(pack.migrations.length, 19);
    assert.equal(pack.migrations.filter(m => m.sql.includes('Deferred by Classroom')).length, 1);
    pack.migrations.forEach(({ version, name }, index) => {
      assert.equal(version + '_' + name + '.sql', order[index]);
      assert.equal(readFileSync(join(dir, 'migrations', order[index]), 'utf8'), source('supabase/migrations/' + order[index]));
    });
    assert.doesNotMatch(applicationSql(pack), /cron\.|net\.http|http_post/i);
  });
  await test('mismatched project, host substitution and connection overrides fail closed', () => {
    const env = { PGSSLROOTCERT: 'ca', PGPASSFILE: 'passfile', PGOPTIONS: '-c role=anon', PGSSLMODE: 'disable' };
    assert.throws(() => connection('eoaewbocjejdiljemoht', env), /Project ref mismatch/);
    for (const name of ['PGHOST', 'PGHOSTADDR', 'PGSERVICE']) {
      assert.throws(() => connection(ref, { ...env, [name]: 'other' }), /Unexpected host override/);
    }
    const actual = connection(ref, env);
    assert.equal(actual.env.PGSSLMODE, 'verify-full');
    assert.equal(actual.env.PGOPTIONS, undefined);
    assert.ok(actual.args.includes('db.' + ref + '.supabase.co'));
  });
  await test('the actual psql guard stops all modes on a local socket before any schema query', () => {
    for (const mode of ['precheck', 'postcheck', 'apply-after-approval']) {
      const result = sql(program(pack, mode));
      assert.equal(result.status, 3, result.stderr);
      assert.match(result.stderr, /Classroom target check failed/);
      assert.doesNotMatch(result.stderr, /Missing prerequisite|Missing RPC/);
    }
  });
  await test('modified migration fails offline verification', () => {
    const damaged = join(tmp, 'tampered');
    build(damaged);
    appendFileSync(join(damaged, 'migrations', order.at(-1)), '\n');
    assert.throws(() => loadPack(damaged), /SHA-256 mismatch/);
  });

  await db.exec(source('tools/backend-tests/fixtures/supabase-test-bootstrap.sql'));
  await db.exec(source('supabase/bootstrap/automatic-rls.sql'));
  // Rehearse the standalone release against main, also on the combined review branch.
  const excluded = new Set([...order, ...serveTeamsMigrationOrder]);
  for (const file of nmiMigrationOrder.filter(f => !excluded.has(f))) await db.exec(source('supabase/migrations/' + file));
  await db.exec(`
    create schema supabase_migrations;
    create table supabase_migrations.schema_migrations(version text primary key,name text,statements text[]);
    alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;
  `);
  const rejects = async (setup, check, reason) => {
    await db.exec('begin; ' + setup);
    try { await assert.rejects(db.exec(check), reason); }
    finally { await db.exec('rollback'); }
  };
  await test('current main satisfies a read-only precheck with no write', async () => {
    await db.exec('begin read only; ' + pack.pre + ' rollback;');
  });
  await test('missing Member Intake dependency blocks the pack', () =>
    rejects('alter table private.member_intake_write_context rename to missing', pack.pre, /Missing prerequisite table/));
  await test('Serve Teams or Family Hub drift blocks the pack', async () => {
    await rejects('create function private.serve_upcoming(uuid,uuid) returns int language sql as $$ select 1 $$',
      pack.pre, /Family Hub drift/);
    await rejects("create or replace function private.family_hub(p_organization text) returns jsonb language sql as $$ select '{}'::jsonb $$",
      pack.pre, /Family Hub drift/);
  });
  await test('history and untracked schema collisions block the pack', async () => {
    await rejects("insert into supabase_migrations.schema_migrations(version) values ('20261206000100')", pack.pre, /history collision/);
    await rejects('create table private.classroom_rooms(id integer)', pack.pre, /Untracked Classroom/);
  });
  await test('a failing postcheck rolls back DDL, ledger and Family Hub changes', async () => {
    const result = sql(applicationSql({ ...pack, grants: pack.grants +
      '\ngrant execute on function public.classroom_checkin_staff(uuid,text,jsonb) to anon;' }));
    assert.equal(result.status, 3, result.stderr);
    assert.match(result.stderr, /Incorrect RPC grants/);
    await db.exec('begin read only; ' + pack.pre + ' rollback;');
  });
  await test('all 19 migrations, person triggers, 28 RLS tables, 18 grants and 3 final RPCs verified via psql', () => {
    const result = sql(applicationSql(pack) + '\nbegin read only;\n' + pack.post + '\nrollback;');
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /Verified 19\/19/);
    for (const name of ['classroom_checkin_family','classroom_checkin_staff','classroom_planning_center_import']) {
      assert.equal(result.stdout.split(name + '(').length, 3, name + ' before commit and after commit');
    }
  });
  await test('a repeat application fails before changes', () => {
    const result = sql(applicationSql(pack));
    assert.equal(result.status, 3, result.stderr);
    assert.match(result.stderr, /Family Hub drift|history collision/);
  });
  for (const signature of ['classroom_checkin_family(text,jsonb,uuid)', 'classroom_checkin_staff(uuid,text,jsonb)',
    'classroom_planning_center_import(uuid,jsonb,text)']) {
    await test('postcheck catches missing ' + signature, () =>
      rejects('drop function public.' + signature, pack.post, /Missing RPC/));
  }
  await test('postcheck catches a substituted final wrapper body', () =>
    rejects(`create or replace function public.classroom_checkin_family(p_action text,p_payload jsonb default '{}',p_organization uuid default null)
      returns jsonb language sql set search_path='' as $$ select '{}'::jsonb $$`, pack.post, /Incorrect final RPC definition/));
  await test('postcheck refuses privilege drift, direct reads, disabled RLS or altered history', async () => {
    await rejects('revoke execute on function public.classroom_checkin_family(text,jsonb,uuid) from authenticated', pack.post, /Incorrect RPC grants/);
    await rejects('grant execute on function public.classroom_claim_contact_email() to authenticated', pack.post, /Unexpected public role access/);
    await rejects('grant select on private.classroom_rooms to authenticated', pack.post, /Direct private/);
    await rejects('alter table private.classroom_rooms disable row level security', pack.post, /28 RLS/);
    await rejects("update supabase_migrations.schema_migrations set statements=array['changed']", pack.post, /History does not match/);
  });
} finally {
  await db.close();
  rmSync(tmp, { recursive: true, force: true });
}
