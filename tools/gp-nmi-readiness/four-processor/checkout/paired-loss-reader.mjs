// Test child. Input contains no routing map, separate transaction IDs,
// fallback evidence, expected outcomes or payment credentials.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {inspectPairFile} from './paired-file.mjs';

const {socket,directory,requests}=JSON.parse(readFileSync(0,'utf8'));
assert.match(socket,/^\/tmp\/gp-recur-[a-zA-Z0-9]+\/socket$/);
assert.match(directory,/^\/tmp\/gp-retained-[a-zA-Z0-9]{6}$/);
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
  for(const item of requests){
    assert.deepEqual(Object.keys(item).sort(),['decision','owner']);
    const before=audit.selects;
    const outcome=await inspectPairFile(reader,item.owner,item.decision,directory);
    assert.deepEqual(outcome,{outcome:'held',reason:'unverified'});
    audit.reads.push(audit.selects-before);
    audit.held++;
  }
  assert(audit.selects>0);
  assert.equal(audit.attempts,audit.selects);
  assert.equal(audit.rowsMatched,audit.selects);
  assert.equal(audit.outbound,0);
  const {rows:[final]}=await db.query(`select current_setting('transaction_read_only')='on' as ro,
    pg_current_xact_id_if_assigned() is null as no_xid`);
  assert(final.ro && final.no_xid);
  await db.query('rollback');
  console.log(JSON.stringify({...audit,scope,noWriteXid:final.no_xid}));
}finally{await db.end()}
