// Offline safety checks. The only database here is disposable PGlite.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { PassThrough } from 'node:stream';
import { fileURLToPath } from 'node:url';
import { connectionSettings, hidden, preflight, stage, validateRoutes } from './owner-stage.mjs';
import { nmiOrder } from '../backend-tests/migration-order.mjs';

const read = path => readFileSync(new URL(path,import.meta.url),'utf8');
const routes = JSON.parse(read('owner-routes.template.json'));
validateRoutes(routes);
assert.equal(routes.online.processor_id,'ccprocessora');
assert.equal(routes['sowgo-outreach'].processor_id,'ccprocessorb');
assert.deepEqual(routes.online,routes.youth);
assert.deepEqual(routes.online,routes.kids);
const {kids,...missing} = routes;
for (const wrong of [
  null, [], missing, {...routes,'online-b':routes.online},
  {...routes,youth:routes['sowgo-outreach']}, {...routes,'sowgo-outreach':routes.online},
  {...routes,online:{...routes.online,proof_reference:routes['sowgo-outreach'].proof_reference}},
  {...routes,kids:{...kids,processor_id:'ccprocessorc'}},
  {...routes,kids:{processor_id:kids.processor_id}},
  ...['mid_reference','descriptor','settlement_reference','unexpected'].map(extra =>
    ({...routes,kids:{...kids,[extra]:''}}))
]) assert.throws(() => validateRoutes(wrong),/Held/);
const host = 'db.rypmibgtfdynbxcrdtvc.supabase.co';
assert.throws(() => connectionSettings('not a certificate','unused'));
const config = connectionSettings('-----BEGIN CERTIFICATE-----\n(inert)','unused');
assert.equal(config.host,host);
assert.equal(config.ssl.servername,host);
assert.equal(config.ssl.rejectUnauthorized,true);
assert.equal(config.port,5432);
const backend = createRequire(new URL('../backend-tests/package.json',import.meta.url));
const {Client} = backend('pg');
const offline = new Client(config);
assert.equal(offline.host,host);
assert.equal(offline.ssl.servername,host);
assert.equal(offline.ssl.rejectUnauthorized,true);
const input = new PassThrough(), output = new PassThrough();
await assert.rejects(hidden('blocked',input,output));
input.isTTY = output.isTTY = true;
let printed = '';
output.on('data', bytes => { printed += bytes; });
const pending = hidden('offline',input,output);
input.write('do-not-echo\r');
assert.equal(await pending,'do-not-echo');
assert.equal(printed,'offline (hidden) \n');
const interrupted = hidden('offline',input,output);
input.write('\x03');
await assert.rejects(interrupted);
input.end();
const script = fileURLToPath(new URL('owner-stage.mjs',import.meta.url));
const routeFile = fileURLToPath(new URL('owner-routes.template.json',import.meta.url));
const checked = spawnSync(process.execPath,[script,'--check',routeFile],{encoding:'utf8'});
assert.equal(checked.status,0);
assert.match(checked.stdout,/No connection made/);
for (const action of ['--preflight','--stage']) {
  const blocked = spawnSync(process.execPath,[script,action,routeFile,'unused'],{encoding:'utf8'});
  assert.equal(blocked.status,1);
  assert.match(blocked.stderr,/HOLD.*private terminal/);
  assert.equal(blocked.stdout,'');
}
const malformed = spawnSync(process.execPath,[script,'--stage','unused','unused','extra-private-text'],{encoding:'utf8'});
assert.equal(malformed.status,1);
assert.ok(!malformed.stderr.includes('extra-private-text'));

const {PGlite} = backend('@electric-sql/pglite');
const db = new PGlite();
const marker = 'PGLITE-NONKEY-FORSQL-MOCKUP';
const simulated = { encrypted:true, authorized:true, servername:host };
let prompted = 0;
const prompt = async () => { prompted++; return marker; };
const checks = [];
const client = {
  connection: {stream: simulated},
  async query(sql,args) {
    assert.ok(!sql.includes(marker));
    assert.doesNotMatch(sql,/gp_test_window|public_tokenization_key/i);
    if(sql.includes('gp_stage_test_merchant($1')) assert.deepEqual(args,['1376550',routes,marker]);
    if(sql.includes('gp_test_bindings_ok')) {
      assert.deepEqual(args.slice(0,2),['1376550',routes]);
      checks.push(args[2]);
    }
    return db.query(sql,args);
  }
};
try {
  for (const change of [{encrypted:false},{authorized:false},{servername:'other.invalid'}]) {
    await assert.rejects(stage({...client,connection:{stream:{...simulated,...change}}},routes,prompt),/Held/);
  }
  await db.exec(read('../backend-tests/fixtures/supabase-test-bootstrap.sql'));
  await db.exec(read('../../supabase/bootstrap/automatic-rls.sql'));
  for (const file of nmiOrder) await db.exec(read('../../supabase/migrations/'+file));
  // Missing server guard, false and non-boolean responses must block the key prompt.
  await assert.rejects(stage(client,routes,prompt),/gp_test_bindings_ok/);
  for (const ok of [false,null,'true',1]) {
    const refused = {...client,query: async () => ({rows:[{ok}]})};
    await assert.rejects(stage(refused,routes,prompt),/Held/);
  }
  assert.equal(prompted,0);
  await db.exec(`
    insert into auth.users(id,email,email_confirmed_at) values(gen_random_uuid(),'gp-item2-audit@example.invalid',now());
    insert into public.organizations(id,slug,name,kind)
    values('4e248565-53a4-4d16-a63a-bbbb88369100','gp-giving-item2-acceptance','SYNTHETIC ancestry','church');
    insert into private.nmi_giving_forms(id,organization_id,slug,label)
    values('4e248565-53a4-4d16-a63a-bbbb88369102','4e248565-53a4-4d16-a63a-bbbb88369100','gp-giving-item2','SYNTHETIC ancestry');
  `);
  for (const file of ['stage-test.sql','late-webhook.sql','test-bindings.sql','shared-test.sql']) await db.exec(read(file));
  const keyed = async () => (await db.query(
    'select private.gp_test_bindings_ok($1::text,$2::jsonb,true) as ok',['1376550',routes])).rows[0].ok;
  checks.length = 0;
  await preflight(client,routes);
  assert.deepEqual(checks,[false]);
  assert.equal(await keyed(),false);
  await assert.rejects(stage(client,routes,async () => 'invalid'),/Held/);
  const failedReadback = {...client,query: (sql,args) => sql.includes('gp_test_bindings_ok') && args[2] ?
    Promise.resolve({rows:[{ok:false}]}) : client.query(sql,args)};
  await assert.rejects(stage(failedReadback,routes,prompt),/unconfirmed/);
  assert.equal(await keyed(),false);
  checks.length = 0;
  await stage(client,routes,prompt);
  assert.deepEqual(checks,[false,true]);
  assert.equal(await keyed(),true);
  // A repeated run must stop before prompting for a replacement key.
  await assert.rejects(stage(client,routes,prompt),/Held/);
  assert.equal(prompted,2);
  assert.equal((await db.query('select count(*)::int as n from private.nmi_giving_forms where enabled')).rows[0].n,0);
  console.log('PASS. Masked entry, pins, exact route file, held preflight, parameter binding and verified rollback/commit with two TEST processors. PGlite only.');
} finally { await db.close(); }
