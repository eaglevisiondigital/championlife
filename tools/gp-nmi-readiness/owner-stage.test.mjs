// Offline safety checks. The only database here is disposable PGlite.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { PassThrough } from 'node:stream';
import { fileURLToPath } from 'node:url';
import { connectionSettings, hidden, stage, validateRoutes } from './owner-stage.mjs';
import { nmiOrder } from '../backend-tests/migration-order.mjs';

const read = path => readFileSync(new URL(path,import.meta.url),'utf8');
const template = JSON.parse(read('owner-routes.template.json'));
const routes = Object.fromEntries(Object.entries(template).map(([label,row]) => [label,
  Object.fromEntries(Object.keys(row).map(field => [field,'offline-'+field+'-'+label]))
]));
assert.throws(() => validateRoutes(template));
assert.throws(() => validateRoutes({...routes,online:{...routes.online,unexpected:''}}));
assert.throws(() => validateRoutes({...routes,youth:routes.kids}));
assert.throws(() => validateRoutes({...routes,kids:{...routes.kids,descriptor:''}}));
validateRoutes(routes);
const host = 'db.rypmibgtfdynbxcrdtvc.supabase.co';
assert.throws(() => connectionSettings('not a certificate','unused'));
const config = connectionSettings('-----BEGIN CERTIFICATE-----\n(inert)','unused');
assert.equal(config.host,host);
assert.equal(config.ssl.servername,host);
assert.equal(config.ssl.rejectUnauthorized,true);
assert.equal(config.port,5432);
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
const malformed = spawnSync(process.execPath,[script,'--stage','unused','unused','extra-private-text'],{encoding:'utf8'});
assert.equal(malformed.status,1);
assert.ok(!malformed.stderr.includes('extra-private-text'));

const {PGlite} = createRequire(new URL('../backend-tests/package.json',import.meta.url))('@electric-sql/pglite');
const db = new PGlite();
const marker = 'PGLITE-NONKEY-FORSQL-MOCKUP';
const simulated = { encrypted:true, authorized:true, servername:host };
let prompted = 0;
const prompt = async () => { prompted++; return marker; };
const client = {
  connection: {stream: simulated},
  async query(sql,args) {
    assert.ok(!sql.includes(marker));
    assert.doesNotMatch(sql,/gp_test_window|public_tokenization_key/i);
    if(sql.includes('gp_stage_test_merchant($1')) assert.deepEqual(args,['1376550',routes,marker]);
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
  await assert.rejects(stage(client,routes,prompt),/Held/);
  assert.equal(prompted,0);
  await db.exec(`
    insert into auth.users(id,email,email_confirmed_at) values(gen_random_uuid(),'gp-item2-audit@example.invalid',now());
    insert into public.organizations(id,slug,name,kind)
    values('4e248565-53a4-4d16-a63a-bbbb88369100','gp-giving-item2-acceptance','SYNTHETIC ancestry','church');
    insert into private.nmi_giving_forms(id,organization_id,slug,label)
    values('4e248565-53a4-4d16-a63a-bbbb88369102','4e248565-53a4-4d16-a63a-bbbb88369100','gp-giving-item2','SYNTHETIC ancestry');
  `);
  await db.exec(read('stage-test.sql'));
  const count = async () => (await db.query('select count(*)::int as n from private.nmi_giving_route_proofs where not enabled')).rows[0].n;
  await assert.rejects(stage(client,routes,async () => 'invalid'),/Held/);
  const failedReadback = {...client,query: (sql,args) => sql.includes('as n from') ?
    Promise.resolve({rows:[{n:3}]}) : client.query(sql,args)};
  await assert.rejects(stage(failedReadback,routes,prompt),/unconfirmed/);
  assert.equal(await count(),0);
  await stage(client,routes,prompt);
  assert.equal(await count(),4);
  assert.equal((await db.query('select count(*)::int as n from private.nmi_giving_forms where enabled')).rows[0].n,0);
  console.log('PASS. Masked entry, cancellation, route validation, target and TLS guards, parameter binding, rollback and four held records. PGlite only.');
} finally { await db.close(); }
