// Common assertions for the disposable paired consent restart tests.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {execFileSync} from 'node:child_process';
import {readFileSync,readdirSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {join} from 'node:path';

const schema='gp_recurring_rehearsal';
const digest=data=>createHash('sha256').update(data).digest('hex');
const file=name=>readFileSync(new URL(name,import.meta.url),'utf8');

export async function setupTables(db){
  for(const name of ['store.sql','authority.sql','../webhook/inbox.sql'])await db.query(file(name));
  await db.query("set gp.rehearsal='1370202-recurring'");
  await db.query(file('recurring.offline.sql'));
  // No login secret. The disposable cluster accepts local private sockets only.
  await db.query(`
    create role gp_evidence_reader login nosuperuser noinherit nocreatedb nocreaterole;
    alter role gp_evidence_reader set default_transaction_read_only=on;
    grant usage on schema ${schema} to gp_evidence_reader;
    grant select on ${schema}.reviews,${schema}.acceptances,${schema}.schedules,
      ${schema}.cancellations to gp_evidence_reader;
    grant execute on function pg_catalog.pg_control_system() to gp_evidence_reader`);
}

export function child(script,args,input){
  return JSON.parse(execFileSync(process.execPath,[script,...args],{
    input:JSON.stringify(input),encoding:'utf8',maxBuffer:4*1024*1024,timeout:60000,
    env:{PATH:process.env.PATH,LANG:'C',TZ:process.env.TZ}
  }));
}
export function inventory(directory){
  return readdirSync(directory).sort().map(name=>[name,digest(readFileSync(join(directory,name)))]);
}
export async function snapshot(db){
  const state={};
  for(const table of ['reviews','acceptances','schedules','cancellations','instructions']){
    const {rows}=await db.query('select to_jsonb(x)::text as v from '+schema+'.'+table+' x order by 1');
    state[table]={count:rows.length,hash:digest(JSON.stringify(rows))};
  }
  return state;
}
export async function closed(db){
  const {rows}=await db.query("select tablename from pg_tables where schemaname='gp_split_test'");
  assert.equal(rows.length,15);
  for(const {tablename} of rows){
    assert.match(tablename,/^[a-z_]+$/);
    assert.equal((await db.query('select count(*) as n from gp_split_test.'+tablename)).rows[0].n,0);
  }
  const {rows:[stats]}=await db.query(`select
    count(*) filter (where active or next_run_at is not null) as executable,
    count(*) filter (where state='held') as held,
    count(*) filter (where state='superseded') as retired
    from ${schema}.instructions`);
  assert.equal(stats.executable,0);
  return stats;
}

export async function auditReader(socket,run){
  assert.match(socket,/^\/tmp\/gp-recur-[a-zA-Z0-9]+\/socket$/);
  const pg=createRequire(new URL('../../../backend-tests/package.json',import.meta.url))('pg');
  const role='gp_evidence_reader';
  const db=new pg.Client({host:socket,port:55488,database:'postgres',user:role,
    ssl:false,connectionTimeoutMillis:5000,query_timeout:10000});
  const audit={held:0,attempts:0,selects:0,rowsMatched:0,outbound:0,reads:[]};
  globalThis.fetch=globalThis.WebSocket=()=>{audit.outbound++;throw Error('Unexpected network')};
  await db.connect();
  try{
    const {rows:[scope]}=await db.query(`
      select current_user as actor, inet_server_addr() is null as local,
        current_setting('transaction_read_only')='on' as read_only,
        not exists(select from pg_roles where rolname=current_user and
          (rolsuper or rolcreatedb or rolcreaterole or rolbypassrls or rolreplication)) as restricted,
        not exists(select from pg_auth_members where member=current_user::regrole) as no_memberships,
        not has_schema_privilege('gp_split_test','USAGE,CREATE') as no_checkout,
        not has_schema_privilege('gp_recurring_rehearsal','CREATE') as no_ddl,
        not exists(select from pg_proc where pronamespace='gp_recurring_rehearsal'::regnamespace
          and has_function_privilege(oid,'EXECUTE')) as no_actions,
        not exists(select from pg_class where relnamespace in
          ('gp_split_test'::regnamespace,'gp_recurring_rehearsal'::regnamespace)
          and relkind in ('r','v') and has_table_privilege(oid,'INSERT,UPDATE,DELETE,TRUNCATE')) as no_writes`);
    assert.deepEqual(scope,{actor:role,local:true,read_only:true,restricted:true,no_memberships:true,
      no_checkout:true,no_ddl:true,no_actions:true,no_writes:true});
    await db.query('begin isolation level repeatable read read only');
    // Count before executing. A statement failure caught by recovery must
    // fail the proof instead of masquerading as a safe refusal.
    const reader=Object.freeze({host:socket,async query(sql,values){
      audit.attempts++;
      assert.match(sql,/^\s*select\s/i);
      assert(!sql.includes(';'));
      const result=await db.query(sql,values);
      assert.equal(result.command,'SELECT');
      assert.equal(result.rowCount,1);
      assert(result.rows[0].read_only && result.rows[0].writer===null);
      audit.selects++;
      assert.equal(result.rows[0].review.id,values[0]);
      audit.rowsMatched++;
      return result;
    }});
    await run(reader,audit);
    assert(audit.selects>0);
    assert.equal(audit.attempts,audit.selects);
    assert.equal(audit.rowsMatched,audit.selects);
    assert.equal(audit.outbound,0);
    const {rows:[final]}=await db.query(`select current_setting('transaction_read_only')='on' as ro,
      pg_current_xact_id_if_assigned() is null as no_xid`);
    assert(final.ro && final.no_xid);
    await db.query('rollback');
    return {...audit,scope,noWriteXid:final.no_xid};
  }finally{await db.end()}
}
