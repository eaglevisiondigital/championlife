// Only a new in-memory database. No role credentials, route map or external services.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFile} from 'node:fs/promises';

const {PGlite}=createRequire(new URL('../../../backend-tests/package.json',import.meta.url))('@electric-sql/pglite');
const sql=name=>readFile(new URL(name,import.meta.url),'utf8');
const [a,b,c]=await Promise.all(['../checkout/store.sql','../checkout/authority.sql','inbox.sql'].map(sql));

// Each change commits first. A refusal must preserve that exact incomplete state.
test('Phase C requires the reviewed empty AB installation',async t=>{
  const db=new PGlite('memory://');
  t.after(()=>db.close());
  const rows=async q=>(await db.query(q)).rows;
  const inventory=async()=>rows([
    "select oid, 'relation' as kind, relname as name, relacl::text as detail from pg_class where relnamespace=to_regnamespace('gp_split_test')",
    "select oid, 'function', proname, pg_get_functiondef(oid) from pg_proc where pronamespace=to_regnamespace('gp_split_test')",
    "select t.oid, 'trigger', tgname, tgenabled::text from pg_trigger t join pg_class r on r.oid=t.tgrelid where r.relnamespace=to_regnamespace('gp_split_test')",
    "select oid, 'constraint', conname, pg_get_constraintdef(oid) from pg_constraint where connamespace=to_regnamespace('gp_split_test')"
  ].join(' union all ')+' order by kind,oid');
  const refuse=async()=>{
    const before=await inventory();
    try {
      await assert.rejects(db.exec(c),{code:'P0AB1',message:/Phase C refused/});
    } finally {
      await db.exec('rollback');
    }
    assert.deepEqual(await inventory(),before);
  };
  await t.test('no schema',refuse);
  await db.exec(a);
  await t.test('storage without authority',refuse);
  await db.exec(b);

  for(const [label,change,restore] of [
    ['missing trigger name with unchanged counts',
      'alter trigger fixed_approval on gp_split_test.authorizations rename to unrelated',
      'alter trigger unrelated on gp_split_test.authorizations rename to fixed_approval'],
    ['disabled immutability trigger',
      'alter table gp_split_test.revocations disable trigger fixed_revocation',
      'alter table gp_split_test.revocations enable trigger fixed_revocation'],
    ['same routine signature with different privileges',
      'alter function gp_split_test.permission(text) security invoker',
      'alter function gp_split_test.permission(text) security definer'],
    ['missing authority table name',
      'alter table gp_split_test.controls rename to unrelated',
      'alter table gp_split_test.unrelated rename to controls'],
    ['unexpected access',
      'grant select on gp_split_test.orders to public',
      'revoke select on gp_split_test.orders from public']
  ])await t.test(label,async()=>{
    await db.exec(change);
    await refuse();
    await db.exec(restore);
  });

  await t.test('prior evidence is preserved',async()=>{
    await db.exec('insert into gp_split_test.identifiers values(gen_random_uuid())');
    const before=await rows('select id from gp_split_test.identifiers');
    assert.equal(before.length,1);
    await refuse();
    assert.deepEqual(await rows('select id from gp_split_test.identifiers'),before);
  });
});

test('clean independent A then B permits exactly the five receiver objects',async t=>{
  const db=new PGlite('memory://');
  t.after(()=>db.close());
  for(const phase of [a,b,c])await db.exec(phase);
  const {rows}=await db.query(
    "select relname as name from pg_class where relnamespace='gp_split_test'::regnamespace and relkind in ('r','v') and relname like 'webhook%' "+
    "union all select proname from pg_proc where pronamespace='gp_split_test'::regnamespace and proname='receive_webhook' order by name");
  assert.deepEqual(rows.map(r=>r.name),['receive_webhook','webhook_actions','webhook_deliveries','webhook_evidence','webhook_matches']);
});
