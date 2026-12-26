// Disposable local PostgreSQL for recurring rehearsal. No connection string,
// external cluster, shared socket, or pre-existing data directory is accepted.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdirSync, mkdtempSync, rmSync} from 'node:fs';
import {createRequire} from 'node:module';
import {isAbsolute, join} from 'node:path';

const pg = createRequire(new URL('../../../backend-tests/package.json', import.meta.url))('pg');
const port = 55488;

export async function withCluster(run) {
  const bin = process.env.TEST_POSTGRES_BIN;
  assert(bin && isAbsolute(bin), 'Supply an absolute TEST_POSTGRES_BIN directory');
  assert(!Object.keys(process.env).some(k => /^PG[A-Z_]/.test(k)), 'Remove ambient PostgreSQL settings');
  const root = mkdtempSync('/tmp/gp-recur-');
  const data = join(root, 'data'), socket = join(root, 'socket');
  const clients = new Set();
  const exec = (name, args) => execFileSync(join(bin, name), args, {
    stdio: 'pipe', env: {PATH:'/usr/bin:/bin', LANG:'C', TZ:'UTC'}
  });
  let running = false;
  async function connect() {
    assert(running, 'Rehearsal database is closed');
    const client = new pg.Client({host:socket, port, database:'postgres', user:'postgres',
      ssl:false, connectionTimeoutMillis:10000, query_timeout:30000});
    client.setTypeParser(20, Number);
    clients.add(client);
    client.once('end', () => clients.delete(client));
    await client.connect();
    return client;
  }
  async function start() {
    exec('pg_ctl', ['-D',data,'-l',join(root,'server.log'),'-o',
      `-k ${socket} -p ${port} -c listen_addresses=''`,'-w','start']);
    running = true;
    const client = await connect();
    const {rows:[info]} = await client.query(`
      select pg_postmaster_start_time()::text as boot, system_identifier::text as cluster,
             current_setting('data_directory') as path, inet_server_addr() is null as local
        from pg_control_system()`);
    await client.end();
    assert(info.local && info.path === data);
    return info;
  }
  async function stop() {
    if (!running) return;
    running = false;
    await Promise.allSettled([...clients].map(c => c.end()));
    exec('pg_ctl', ['-D',data,'-m','fast','-w','stop']);
  }
  try {
    mkdirSync(socket, {mode:0o700});
    exec('initdb', ['-D',data,'-U','postgres','--auth-local=trust','--auth-host=reject',
      '--no-locale','--encoding=UTF8']);
    let previous = await start();
    async function restart() {
      assert(running);
      await stop();
      const current = await start();
      assert.equal(current.cluster, previous.cluster);
      assert.notEqual(current.boot, previous.boot);
      previous = current;
    }
    return await run({connect, restart});
  } finally {
    await stop();
    rmSync(root, {recursive:true, force:true});
  }
}
