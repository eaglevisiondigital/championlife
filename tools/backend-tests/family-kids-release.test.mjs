// Disposable Unix socket only. No remote host, URL or credentials.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { localPostgres } from './local-postgres.mjs';
import { nmiMigrationOrder } from './migration-order.mjs';
import { loadPack, program } from '../../supabase/release/family-kids/run.mjs';

test('Family Kids release rehearsal', async t => {
  const pack = loadPack();
  const migration = '20261217133400_family_hub_kids.sql';
  const source = path => readFileSync(new URL('../../' + path, import.meta.url), 'utf8');
  assert.equal(pack.sql, source('supabase/migrations/' + migration));
  const db = await localPostgres();
  t.after(() => db.close());
  const { host, port } = await db.connect();
  assert.match(host, /^\//);
  const psql = process.env.TEST_POSTGRES_BIN ? join(process.env.TEST_POSTGRES_BIN, 'psql') : 'psql';
  const run = (input, status = 0) => {
    const result = spawnSync(psql, [
      '-X', '-w', '-At', '-v', 'ON_ERROR_STOP=1', '-h', host, '-p', String(port),
      '-U', 'postgres', '-d', 'postgres', '-f', '-',
    ], { input, encoding: 'utf8', env: { PATH: process.env.PATH } });
    assert.equal(result.status, status, result.stderr || result.stdout);
    return status ? result.stderr : result.stdout;
  };
  await t.test('wrong target blocks all modes before inspecting the empty schema', () => {
    for (const mode of ['precheck', 'apply-after-approval', 'postcheck']) {
      assert.match(run(program(pack, mode), 3), /target check failed/);
    }
  });

  // Only the disposable fixture skips the production host proof above.
  const local = { ...pack, target: '' };
  await db.exec(source('tools/backend-tests/fixtures/supabase-test-bootstrap.sql'));
  await db.exec(source('supabase/bootstrap/automatic-rls.sql'));
  assert(nmiMigrationOrder.includes(migration));
  const version = (await db.query('show server_version')).rows[0].server_version;
  t.diagnostic('PostgreSQL ' + version + ', replaying ' + nmiMigrationOrder.indexOf(migration) + ' prior migrations');
  for (const file of nmiMigrationOrder) {
    if (file === migration) break;
    await db.exec(source('supabase/migrations/' + file));
  }
  await db.exec(`
    create schema supabase_migrations;
    create table supabase_migrations.schema_migrations(version text primary key, name text, statements text[]);
    alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;
  `);

  const refuse = async (check, changes) => {
    for (const sql of changes) {
      await db.exec('begin; set local search_path = pg_catalog; ' + sql);
      try {
        await assert.rejects(db.exec(check), { code: 'P0001' }, sql);
      } finally { await db.exec('rollback'); }
    }
  };
  await t.test('Step Zero reports an empty baseline and rejects collisions or missing prerequisites', async () => {
    assert.match(run(program(local, 'precheck')), /PASS\|0\|0\|1\s+ROLLBACK/);
    await refuse(pack.pre, [
      'create table private.family_kids_settings(id int)',
      'create function public.family_kids(int) returns int language sql as $$ select 1 $$',
      'create type public."Family_Kids_Test" as enum (\'test\')',
      "insert into supabase_migrations.schema_migrations(version) values ('20261217133400')",
      'alter function private.classroom_staff_role(uuid,uuid) rename to missing',
      "update public.organizations set slug='missing' where slug='champion-life'",
    ]);
  });
  await t.test('bad grant before commit rolls back the DDL and ledger', () => {
    const post = 'grant execute on function public.family_kids(text,text,jsonb) to anon;\n' + pack.post;
    assert.match(run(program({ ...local, post }, 'apply-after-approval'), 3), /Bad execute grants/);
    assert.match(run(program(local, 'precheck')), /PASS\|0\|0\|1/);
  });
  await t.test('apply once, verify exact ledger bytes and independent read-only postcheck', async () => {
    assert.match(run(program(local, 'apply-after-approval')), /COMMIT/);
    assert.deepEqual((await db.query('select statements from supabase_migrations.schema_migrations')).rows,
      [{ statements: [pack.sql] }]);
    const result = run(program(local, 'postcheck'));
    assert.match(result, /PASS\|20261217133400\|champion-life\|Champion Kids\|lion\|#1265a8\|America\/Chicago\|home\|custom\|0\s+ROLLBACK/);
    for (const row of result.split('\n').filter(s => s.includes('|'))) t.diagnostic(row);
    assert.match(run(program(local, 'apply-after-approval'), 3), /Existing Family Kids/);
  });
  await t.test('postcheck rejects drift in RLS, grants, seed data, functions and history', () =>
    refuse(pack.post, [
      'alter table private.family_kids_settings disable row level security',
      'revoke usage on schema private from authenticated',
      'grant select on private.family_kids_weeks to authenticated',
      'grant select(content) on private.family_kids_weeks to anon',
      'grant execute on function private.family_kids_content(jsonb,boolean) to public',
      'revoke execute on function private.family_kids(text,text,jsonb) from authenticated',
      'alter function public.family_kids(text,text,jsonb) security definer',
      'delete from private.family_kids_settings',
      "insert into supabase_migrations.schema_migrations(version,name) values ('1','family_hub_kids')",
      "update supabase_migrations.schema_migrations set statements=array['changed']",
    ]));
});
