// Disposable Unix-socket clusters only. No production connection parameters accepted.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { appendFileSync, cpSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { extensionProgram, loadExtension } from '../../supabase/release/classroom/extension/run.mjs';
import { localPostgres } from './local-postgres.mjs';
import { nmiMigrationOrder, classroomCheckinMigrationOrder, serveTeamsMigrationOrder } from './migration-order.mjs';
import { build, order } from '../../supabase/release/classroom/build.mjs';
import { connection, loadPack, program, sha } from '../../supabase/release/classroom/run.mjs';

const root = new URL('../../', import.meta.url);
const source = path => readFileSync(new URL(path, root), 'utf8');
const ref = 'exdocjbmylgxssanymjk';
const tmp = mkdtempSync(join(tmpdir(), 'classroom-pack-'));
const dir = join(tmp, 'pack');
const rpc = ['classroom_checkin_family(text,jsonb,uuid)', 'classroom_checkin_staff(uuid,text,jsonb)',
  'classroom_planning_center_import(uuid,jsonb,text)'];
// Only for the disposable socket below. Exercise the original guard separately.
const localProgram = (pack, mode, flag) => program({ ...pack, target: '' }, mode, flag);

// Seed from migration 01 itself, independently of how the runner skips its CREATEs.
const first = source('supabase/release/classroom/migrations/' + order[0]);
const table = first.match(/^create table private\.classroom_staff_grants \([\s\S]*?^\);/m)[0];
const rls = first.match(/^alter table private\.classroom_staff_grants enable row level security;/m)[0];
const helper = first.match(/^create function private\.classroom_staff_role\([\s\S]*?^\$\$;/m)[0];
const pair = [table, rls, helper,
  'revoke all on private.classroom_staff_grants from public,anon,authenticated,service_role;',
  'revoke all on function private.classroom_staff_role(uuid,uuid) from public,anon,authenticated,service_role;',
].join('\n');
const synthetic = `
  insert into public.organizations(id,slug,name,kind)
    values ('00000000-0000-4000-8000-000000000000','synthetic','Synthetic','church');
  insert into auth.users(id)
    select ('00000000-0000-4000-8000-00000000000'||n)::uuid from generate_series(1,5) as n;
  insert into private.classroom_staff_grants(organization_id,user_id,role,granted_by,granted_at)
    select '00000000-0000-4000-8000-000000000000',('00000000-0000-4000-8000-00000000000'||n)::uuid,
      case n when 5 then 'station' else 'admin' end, '00000000-0000-4000-8000-000000000001',
      timestamptz '2026-12-16 00:00:00+00' + n * interval '1 microsecond'
    from generate_series(1,5) as n;`;

// record_send retains every column, NULL markers and timestamp microseconds. Also
// check tuple identities so an UPDATE to the same value cannot pass unnoticed.
async function snapshot(db) {
  const { rows } = await db.query(`select record_send(g) as bytes, role, revoked_at is null as active,
      g.xmin::text, g.ctid::text, c.oid as relation, c.xmin::text as relation_xmin, p.oid as helper, p.xmin::text as helper_xmin
    from private.classroom_staff_grants g join pg_class c on c.oid=g.tableoid
    join pg_proc p on p.oid='private.classroom_staff_role(uuid,uuid)'::regprocedure
    order by organization_id,user_id`);
  assert.deepEqual(rows.map(r => r.role), ['admin','admin','admin','admin','station']);
  assert(rows.every(r => r.active));
  return { rows, digest: sha(Buffer.concat(rows.map(r => r.bytes))) };
}

async function rehearse(t, db, pack, mode, calendar = false) {
  const adoption = mode === 'adoption';
  const flag = adoption ? '--expect-adoption' : undefined;
  const applicationSql = candidate => localProgram(candidate, 'apply-after-approval', flag);
  const socket = await db.connect();
  assert.match(socket.host, /^\//);
  const sql = input => spawnSync(join(process.env.TEST_POSTGRES_BIN, 'psql'), [
    '-X', '-w', '-A', '-t', '-v', 'ON_ERROR_STOP=1', '-h', socket.host, '-p', String(socket.port),
    '-U', 'postgres', '-d', 'postgres', '-f', '-',
  ], { input, encoding: 'utf8', env: { PATH: process.env.PATH } });
  const success = input => {
    const result = sql(input);
    assert.equal(result.status, 0, result.stderr);
    return result.stdout;
  };
  const rejects = async (setup, check, reason) => {
    await db.exec('begin');
    try {
      await db.exec(setup);
      await assert.rejects(db.exec(check), reason, setup);
    } finally { await db.exec('rollback'); }
  };
  const version = (await db.query('show server_version')).rows[0].server_version;
  assert.match(version, /^17\./);
  t.diagnostic('PostgreSQL ' + version);
  await t.test('psql refuses a wrong target in all three modes before any schema query', () => {
    for (const command of ['precheck', 'postcheck', 'apply-after-approval']) {
      const result = sql(program(pack, command));
      assert.equal(result.status, 3, result.stderr);
      assert.match(result.stderr, /Classroom target check failed/);
      assert.doesNotMatch(result.stderr, /Missing prerequisite|Missing RPC/);
    }
  });

  await db.exec(source('tools/backend-tests/fixtures/supabase-test-bootstrap.sql'));
  await db.exec(source('supabase/bootstrap/automatic-rls.sql'));
  // Rehearse the standalone pack before Classroom, Serve Teams and their Family Hub reconciliation.
  const excluded = new Set([...classroomCheckinMigrationOrder, ...serveTeamsMigrationOrder]);
  for (const file of nmiMigrationOrder.filter(f => !excluded.has(f))) await db.exec(source('supabase/migrations/' + file));
  await db.exec(`
    create schema supabase_migrations;
    create table supabase_migrations.schema_migrations(version text primary key,name text,statements text[]);
    alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;
  `);
  if (adoption) await db.exec(pair + synthetic);
  const before = adoption && await snapshot(db);
  const checkBaseline = async () => {
    const output = success(localProgram(pack, 'precheck', flag));
    assert.match(output, new RegExp(mode + ' mode', 'i'));
    assert.match(output, /0\/19/);
    assert.equal((await db.query('select count(*) from supabase_migrations.schema_migrations')).rows[0].count, 0);
    if (adoption) assert.deepEqual(await snapshot(db), before);
  };
  await t.test('read-only precheck reports ' + mode + ' mode and 0/19', checkBaseline);
  if (!adoption) {
    await t.test('--expect-adoption refuses fresh mode before applying anything', async () => {
      for (const command of ['precheck', 'apply-after-approval']) {
        const result = sql(localProgram(pack, command, '--expect-adoption'));
        assert.equal(result.status, 3, result.stderr);
        assert.match(result.stderr, /Expected adoption mode/);
      }
      await checkBaseline();
    });
    await t.test('refuses to switch from fresh to adoption while acquiring the ledger lock', async () => {
      const changed = applicationSql(pack).replace(/^lock table supabase_migrations\..*;$/m, lock => lock + '\n' + pair);
      const result = sql(changed);
      assert.equal(result.status, 3, result.stderr);
      assert.match(result.stderr, /Classroom staff objects changed since precheck/);
      await checkBaseline();
    });
    await t.test('rejects either object alone', async () => {
      await rejects(table + rls, pack.pre, /incomplete/i);
      await rejects('set local check_function_bodies=off; ' + helper, pack.pre, /incomplete/i);
    });
    await t.test('rejects table, constraint, RLS, policy and function drift', async () => {
      for (const [from, to] of [
        ['role text', 'role varchar(10)'], ['role text not null', 'role text'],
        ['default clock_timestamp()', 'default now()'], ['revoked_at timestamptz', 'other int, revoked_at timestamptz'],
        ['primary key (organization_id,user_id)', 'primary key (user_id,organization_id)'],
        ["'station','admin'", "'station','admin','other'"],
        ['granted_by uuid not null references auth.users', 'granted_by uuid not null references public.organizations'],
        [rls, ''], [rls, rls + ' create policy extra on private.classroom_staff_grants using (true);'],
        ['security definer', 'security invoker'], ['stable', 'volatile'], ["search_path = ''", "search_path = public"],
        ['g.revoked_at is null', 'g.revoked_at is not null'], ['select g.role', 'select  g.role'],
      ]) {
        assert(pair.includes(from));
        await rejects(pair.replace(from, to), pack.pre, /drift/i);
      }
    });
  }
  await t.test('rejects missing prerequisites, Serve Teams, Family Hub drift and history collisions', async () => {
    await rejects('alter table private.member_intake_write_context rename to missing', pack.pre, /Missing prerequisite table/);
    await rejects('create function private.serve_upcoming(uuid,uuid) returns int language sql as $$ select 1 $$',
      pack.pre, /Family Hub drift/);
    await rejects("create or replace function private.family_hub(p_organization text) returns jsonb language sql as $$ select '{}'::jsonb $$",
      pack.pre, /Family Hub drift/);
    await rejects("insert into supabase_migrations.schema_migrations(version) values ('20261206000100')", pack.pre, /history collision/);
    await rejects("insert into supabase_migrations.schema_migrations(version,name) values ('1','platform_events')", pack.pre, /history collision/);
  });
  await t.test('rejects untracked objects, including overloads and additional indexes', async () => {
    for (const extra of [
      'create table private.classroom_rooms(id integer)',
      'create view public.classroom_extra as select 1 id',
      'create type private.classroom_extra as enum (\'extra\')',
      'create table private.platform_event_registrations(id integer)',
      'create table public."Platform_Events_Schedule"(id integer)',
      'create function public.platform_events_request() returns int language sql as $$ select 1 $$',
      'create function private.classroom_staff_role(uuid) returns text language sql as $$ select null::text $$',
      'alter table public.organization_people add column is_child boolean',
    ]) await rejects(extra, pack.pre, /Untracked Classroom/i);
    if (adoption) await rejects('create index extra on private.classroom_staff_grants(role)', pack.pre, /drift/i);
  });
  if (adoption) await t.test('rejects privilege drift on either existing object', async () => {
    await rejects('grant select on private.classroom_staff_grants to authenticated', pack.pre, /drift/i);
    await rejects('grant execute on function private.classroom_staff_role(uuid,uuid) to anon', pack.pre, /drift/i);
  });
  await t.test('failed postcheck rolls back DDL, ledger and Family Hub and preserves the baseline', async () => {
    const result = sql(applicationSql({ ...pack, grants: pack.grants +
      '\ngrant execute on function public.classroom_checkin_staff(uuid,text,jsonb) to anon;' }));
    assert.equal(result.status, 3, result.stderr);
    assert.match(result.stderr, /Incorrect RPC grants/);
    await checkBaseline();
  });
  await t.test('19/19 applied, 28 private RLS tables, 18 public functions and three RPC ACLs before and after commit', async () => {
    const applied = success(applicationSql(pack));
    assert.match(applied, /COMMIT/);
    for (const output of [applied, success(localProgram(pack, 'postcheck', flag))]) {
      assert(output.includes('Verified 19/19 migrations, 28 private RLS tables and 18 public function grants|' + mode + ' mode'));
      for (const line of output.split('\n').filter(row => row.startsWith('classroom_') || row.startsWith('Verified '))) {
        t.diagnostic((output === applied ? 'Before commit ' : 'Read-only postcheck ') + line);
      }
      for (const signature of rpc) assert(output.includes(signature + '|t|f|f|'), signature);
    }
    const { rows } = await db.query(`select version,name,cardinality(statements) as n,
      encode(sha256(convert_to(statements[1],'UTF8')),'hex') as hash
      from supabase_migrations.schema_migrations order by version`);
    assert.deepEqual(rows, pack.migrations.map(({ version, name, sql, adoptionSql }, i) => ({
      version, name, n: 1, hash: sha(adoption && i === 0 ? adoptionSql : sql),
    })));
    t.diagnostic('Migration 01 effective SQL SHA-256 ' + rows[0].hash);
    if (adoption) {
      const after = await snapshot(db);
      assert.deepEqual(after, before);
      t.diagnostic('5 active grants (4 admin, 1 station), OIDs and tuple identities unchanged. ' +
        'Binary SHA-256 before ' + before.digest + ' after ' + after.digest);
    } else {
      assert.equal((await db.query('select count(*) from private.classroom_staff_grants')).rows[0].count, 0);
    }
  });
  if (!adoption) await t.test('--expect-adoption postcheck rejects fresh migration history', () => {
    const result = sql(localProgram(pack, 'postcheck', '--expect-adoption'));
    assert.equal(result.status, 3, result.stderr);
    assert.match(result.stderr, /Expected adoption mode/);
  });
  await t.test('a repeat application fails before changes', async () => {
    const result = sql(applicationSql(pack));
    assert.equal(result.status, 3, result.stderr);
    assert.match(result.stderr, /Family Hub drift|history collision/);
    if (adoption) assert.deepEqual(await snapshot(db), before);
  });
  for (const signature of rpc) {
    await t.test('postcheck catches missing ' + signature, () =>
      rejects('drop function public.' + signature, pack.post, /Missing RPC/));
  }
  await t.test('postcheck catches a substituted final wrapper body', () =>
    rejects(`create or replace function public.classroom_checkin_family(p_action text,p_payload jsonb default '{}',p_organization uuid default null)
      returns jsonb language sql set search_path='' as $$ select '{}'::jsonb $$`, pack.post, /Incorrect final RPC definition/));
  await t.test('postcheck refuses privilege drift, direct reads, disabled RLS or altered history', async () => {
    await rejects('revoke execute on function public.classroom_checkin_family(text,jsonb,uuid) from authenticated', pack.post, /Incorrect RPC grants/);
    await rejects('grant execute on function public.classroom_claim_contact_email() to authenticated', pack.post, /Unexpected public role access/);
    await rejects('grant select on private.classroom_rooms to authenticated', pack.post, /Direct private/);
    await rejects('grant execute on function private.classroom_staff_role(uuid,uuid) to authenticated', pack.post, /drift/);
    await rejects('create policy extra on private.classroom_staff_grants using (true)', pack.post, /drift/);
    await rejects('alter table private.classroom_rooms disable row level security', pack.post, /28 RLS/);
    await rejects('create table private.classroom_extra(id int)', pack.post, /28 RLS/);
    await rejects("insert into supabase_migrations.schema_migrations(version,name) values ('1','classroom_extra')",
      pack.post, /History does not match/);
    await rejects("update supabase_migrations.schema_migrations set statements=array['changed'] where version='20261206000100'",
      pack.post, /History does not match/);
  });

  const extension = loadExtension(undefined, calendar ? '--calendar' : undefined);
  const calendarFile = source('supabase/release/family-hub-calendar-forward-candidate.sql');
  const hub = async () => (await db.query(`select oid, xmin::text, pg_get_functiondef(oid) as definition,
    proacl::text as privileges from pg_proc where oid='private.family_hub(text)'::regprocedure`)).rows[0];
  if (calendar) {
    await t.test('calendar is opt-in and requires the exact installed variant', async () => {
      await assert.rejects(db.exec(extension.pre), /Incorrect final RPC definition private.family_hub/);
      await db.exec(calendarFile);
      await assert.rejects(db.exec(loadExtension().pre), /Incorrect final RPC definition private.family_hub/);
      assert.throws(() => extensionProgram(extension,'precheck',false), /requires adoption/);
      assert.throws(() => extensionProgram(extension,'postcheck-28'), /ends at 27/);
    });
    await t.test('reject calendar body, authorization and dependency drift before application', async () => {
      await rejects("create or replace function private.family_hub(p_organization text) returns jsonb language sql stable security definer set search_path='' as $$ select '[]'::jsonb $$",
        extension.pre, /Incorrect final RPC definition/);
      await rejects('grant execute on function private.family_hub(text) to anon', extension.pre, /Incorrect RPC grants/);
      await rejects('create function private.serve_upcoming(uuid,uuid) returns int language sql as $$ select 1 $$',
        extension.pre, /Serve Teams/);
    });
  }
  const originalHub = await hub();
  const local = { ...extension, pack: { ...extension.pack, target: '' } };
  const render = (mode, bundle = local) => extensionProgram(bundle, mode, adoption);
  const apply = 'apply-through-27-after-approval';
  const history = async () => (await db.query('select count(*) n from supabase_migrations.schema_migrations')).rows[0].n;
  const parent = extension.extra.at(-1);
  const parentAbsent = async () => {
    assert.equal(await history(), 27);
    assert.equal((await db.query("select count(*) n from pg_proc where proname='classroom_checkin_parent_lessons'")).rows[0].n, 0);
  };
  await t.test('extension target and adoption history gates', () => {
    for (const action of ['precheck',apply,'postcheck', ...(calendar ? [] : ['postcheck-28'])]) {
      assert.match(sql(extensionProgram(extension, action)).stderr, /target check failed/);
    }
    if (!adoption) assert.match(sql(extensionProgram(local, apply)).stderr, /Expected adoption history/);
    assert.match(success(render('precheck')), /Verified Classroom stage 19/);
  });
  await t.test('preflight rejects reserved version collisions and schema drift', async () => {
    await rejects("insert into supabase_migrations.schema_migrations(version,name) values ('20261229131700','other')",
      extension.pre, /Incorrect Classroom history/);
    await rejects('alter table private.classroom_attendance add column teacher_note text', extension.pre, /structure/);
  });
  await t.test('failed extension postcheck rolls back all eight files and ledger rows', async () => {
    const bad = {...local, post27:'alter table private.classroom_volunteer_presence disable row level security;\n' + local.post27};
    assert.match(sql(render(apply,bad)).stderr, /structure/);
    assert.equal(await history(),19);
    success(render('precheck'));
  });
  await t.test('commit through 27, verify independently, preserve staff and hold parent', async () => {
    const input = render(apply);
    assert(!input.includes(parent.sql));
    assert(!input.includes(calendarFile.split('$$')[1]));
    assert.doesNotMatch(input, /create (or replace )?function private[.]family_hub/i);
    assert.match(success(input), /COMMIT/);
    assert.match(success(render('postcheck')), /Verified Classroom stage 27/);
    await parentAbsent();
    assert.deepEqual(await hub(), originalHub);
    if (adoption) assert.deepEqual(await snapshot(db),before);
  });
  await t.test('reject replay and premature 28 postcheck', async () => {
    assert.notEqual(sql(render(apply)).status,0);
    if (!calendar) assert.match(sql(render('postcheck-28')).stderr,/Incorrect Classroom history/);
    await parentAbsent();
  });
  await t.test('reject drift in history, function, index, grants, RLS and triggers', async () => {
    for (const [change,reason] of [
      ["update supabase_migrations.schema_migrations set statements=array['changed'] where version='20261228171848'", /history/],
      ['alter function private.classroom_walkthrough(text,jsonb) immutable', /Routine/],
      ['drop index private.classroom_room_checkins', /structure/],
      ['grant execute on function public.classroom_checkin_arrival_plan(uuid) to anon', /Routine/],
      ['grant select (person_id) on private.classroom_volunteer_presence to authenticated', /direct/],
      ['create policy unexpected on private.classroom_volunteer_presence using (true)', /policy/],
      ['alter table private.classroom_volunteer_presence disable row level security', /structure/],
      ['alter table public.organization_people disable trigger guard_person_write', /trigger/],
    ]) await rejects(change, extension.post27, reason);
  });
  if (calendar) {
    await t.test('stage 27 rejects calendar privilege drift and new Serve Teams dependencies', async () => {
      await rejects('revoke execute on function private.family_hub(text) from authenticated', extension.post27, /Routine/);
      await rejects('create table private.serve_teams(id uuid)', extension.post27, /Serve Teams/);
      await parentAbsent();
    });
    return;
  }
  await t.test('parent migration only in a rolled-back local transaction, then recheck 27', async () => {
    await db.exec('begin');
    try {
      await db.exec(parent.sql);
      await db.query('insert into supabase_migrations.schema_migrations(version,name,statements) values ($1,$2,array[$3::text])',
        [parent.version,parent.name,parent.sql]);
      await db.exec(extension.post28);
      await assert.rejects(db.exec('select public.classroom_checkin_parent_lessons(null,null,null)'), {code:'42501'});
    } finally { await db.exec('rollback'); }
    await parentAbsent();
    success(render('postcheck'));
  });
}

try {
  build(dir);
  const pack = loadPack(dir);
  await test('19 byte-identical sources in reviewed order, deferred scheduler, adoption skips both CREATEs', () => {
    assert.equal(readFileSync(join(dir, 'SHA256SUMS'), 'utf8'), source('supabase/release/classroom/SHA256SUMS'));
    assert.equal(pack.migrations.length, 19);
    assert.equal(pack.migrations.filter(m => m.sql.includes('Deferred by Classroom')).length, 1);
    pack.migrations.forEach(({ version, name }, index) => {
      assert.equal(version + '_' + name + '.sql', order[index]);
      assert.equal(readFileSync(join(dir, 'migrations', order[index]), 'utf8'), source('supabase/release/classroom/migrations/' + order[index]));
    });
    assert.equal(pack.migrations[0].sql, first);
    assert.match(pack.migrations[0].adoptionSql, /Adopt/i);
    assert.doesNotMatch(pack.migrations[0].adoptionSql, /create (?:or replace )?(?:table|function) private\.classroom_staff_(?:grants|role)\b/i);
    assert.doesNotMatch(pack.migrations[0].adoptionSql,
      /^(alter table|revoke all on( function)?) private\.classroom_staff_(grants|role)\b/im);
    assert.doesNotMatch(localProgram(pack, 'apply-after-approval'), /cron\.|net\.http|http_post/i);
  });
  await test('mismatched project, host substitution and connection overrides fail closed', () => {
    const env = { PGSSLROOTCERT: 'ca', PGPASSFILE: 'passfile', PGOPTIONS: '-c role=anon', PGSSLMODE: 'disable' };
    assert.throws(() => connection('eoaewbocjejdiljemoht', env), /Project ref mismatch/);
    assert.throws(() => program(pack, 'apply-after-approval', '--expect-adopt'), /Unknown application pack option/);
    for (const name of ['PGHOST', 'PGHOSTADDR', 'PGSERVICE']) {
      assert.throws(() => connection(ref, { ...env, [name]: 'other' }), /Unexpected host override/);
    }
    const actual = connection(ref, env);
    assert.equal(actual.env.PGSSLMODE, 'verify-full');
    assert.equal(actual.env.PGOPTIONS, undefined);
    assert.ok(actual.args.includes('db.' + ref + '.supabase.co'));
  });
  await test('modified migration fails offline verification', () => {
    const damaged = join(tmp, 'tampered');
    build(damaged);
    appendFileSync(join(damaged, 'migrations', order.at(-1)), '\n');
    assert.throws(() => loadPack(damaged), /SHA-256 mismatch/);
  });
  await test('extension manifest matches the independent migration order and has no parent write mode', () => {
    const bundle = loadExtension();
    assert.deepEqual(bundle.extra.map(m => m.version + '_' + m.name + '.sql'), classroomCheckinMigrationOrder.slice(19));
    for (const action of ['apply-after-approval','apply-through-28-after-approval','apply-parent']) {
      assert.throws(() => extensionProgram(bundle, action), /Unknown extension mode/);
    }
    assert.doesNotMatch(extensionProgram(bundle, 'postcheck-28'), /create function|insert into|commit;/i);
  });
  await test('tampered manifest, postcheck and held SQL fail before any connection', () => {
    const copy = join(tmp, 'release/classroom');
    const extension = join(copy,'extension');
    cpSync(new URL('supabase/release/classroom/',root), copy, {recursive:true});
    for (const name of classroomCheckinMigrationOrder.slice(19)) {
      cpSync(new URL('supabase/migrations/'+name,root), join(tmp,'migrations',name));
    }
    loadExtension(extension);
    for (const path of [join(tmp,'migrations',classroomCheckinMigrationOrder.at(-1)),
      join(extension,'postcheck.sql'), join(extension,'manifest.json')]) {
      appendFileSync(path, '\n');
      assert.throws(() => loadExtension(extension), /SHA-256 mismatch/);
    }
  });
  await test('calendar file drift and unknown options fail offline', () => {
    const copy = join(tmp, 'calendar/release/classroom');
    const folder = join(copy,'extension');
    cpSync(new URL('supabase/release/classroom/',root), copy, {recursive:true});
    const candidate = 'family-hub-calendar-forward-candidate.sql';
    cpSync(new URL('supabase/release/'+candidate,root), join(copy,'..',candidate));
    for (const name of classroomCheckinMigrationOrder.slice(19)) {
      cpSync(new URL('supabase/migrations/'+name,root), join(tmp,'calendar/migrations',name));
    }
    loadExtension(folder,'--calendar');
    appendFileSync(join(copy,'..',candidate),'\n');
    assert.throws(() => loadExtension(folder,'--calendar'), /SHA-256 mismatch/);
    assert.throws(() => loadExtension(folder,'--other'), /Unknown Family Hub/);
  });
  for (const mode of ['fresh','adoption','calendar']) {
    await test(mode + ' installation', async t => {
      const db = await localPostgres();
      try { await rehearse(t, db, pack, mode === 'calendar' ? 'adoption' : mode, mode === 'calendar'); }
      finally { await db.close(); }
    });
  }
} finally {
  rmSync(tmp, { recursive: true, force: true });
}
