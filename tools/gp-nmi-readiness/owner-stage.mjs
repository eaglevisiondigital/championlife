// David's local TEST-only entry. No connection strings, activation, or payment operations.
import { readFile } from 'node:fs/promises';
import { X509Certificate } from 'node:crypto';
import { createRequire } from 'node:module';
import { createInterface } from 'node:readline/promises';
import { Writable } from 'node:stream';
import { pathToFileURL } from 'node:url';
import { isDeepStrictEqual } from 'node:util';

const host = 'db.rypmibgtfdynbxcrdtvc.supabase.co';
const merchant = '1376550';
const requireTrue = ok => { if (!ok) throw new Error('Held'); };

// Pin the two TEST processors independently of the caller's JSON file.
const church = { processor_id: 'ccprocessora', proof_reference: 'DT-20261217-NMI-1376550-8548094' };
const outreach = { processor_id: 'ccprocessorb', proof_reference: 'DT-20261217-NMI-1376550-8548095' };
const approved = { online: church, youth: church, kids: church, 'sowgo-outreach': outreach };

export function validateRoutes(routes) {
  requireTrue(isDeepStrictEqual(routes,approved));
}

export function connectionSettings(ca, password) {
  requireTrue(ca.startsWith('-----BEGIN CERTIFICATE-----') && !ca.includes('PRIVATE KEY') && password);
  return {
    host, port: 5432, user: 'postgres', database: 'postgres', password,
    ssl: { ca, servername: host, rejectUnauthorized: true },
    enableChannelBinding: true, sslnegotiation: 'postgres',
    application_name: 'gp_test_owner_stage', connectionTimeoutMillis: 15000, statement_timeout: 10000
  };
}

export async function hidden(label, input=process.stdin, output=process.stderr) {
  requireTrue(input.isTTY && output.isTTY);
  const sink = new Writable({write(_bytes, _encoding, done) { done(); }});
  const reader = createInterface({input, output: sink, terminal: true, historySize: 0});
  const abort = new AbortController();
  reader.once('SIGINT', () => abort.abort());
  reader.once('close', () => abort.abort());
  output.write(label + ' (hidden) ');
  try {
    const answer = await reader.question('', {signal: abort.signal});
    requireTrue(answer.length > 0);
    return answer;
  } finally {
    reader.close();
    sink.end();
    output.write('\n');
  }
}

// The owner-only check returns a boolean. No key material is read back.
async function checkBindings(db, routes, requireKey) {
  validateRoutes(routes);
  const socket = db.connection.stream;
  requireTrue(socket.encrypted && socket.authorized && socket.servername === host);
  const {rows} = await db.query(
    'select private.gp_test_bindings_ok($1::text,$2::jsonb,$3::boolean) as ok',
    [merchant,routes,requireKey]);
  requireTrue(rows.length === 1 && rows[0]?.ok === true);
}

export const preflight = (db, routes) => checkBindings(db,routes,false);

export async function stage(db, routes, prompt=hidden) {
  await preflight(db,routes);
  const key = await prompt('TEST 1376550 public tokenization key');
  requireTrue(/^[A-Za-z0-9]{6}(-[A-Za-z0-9]{6}){3}$/.test(key));
  await db.query('begin');
  try {
    const result = await db.query(
      'select private.gp_stage_test_merchant($1::text,$2::jsonb,$3::text) as status',
      [merchant,routes,key]);
    requireTrue(result.rows.length === 1 && result.rows[0]?.status === 'STAGED_HELD');
    await checkBindings(db,routes,true);
    await db.query('commit');
  } catch {
    await db.query('rollback').catch(() => {});
    throw new Error('Stage unconfirmed');
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [op, routePath, caPath] = process.argv.slice(2);
  let problem = 'Use --check routes.json, --preflight routes.json acceptance-ca.crt or --stage routes.json acceptance-ca.crt';
  let db;
  try {
    requireTrue((op === '--check' && process.argv.length === 4) ||
      (['--preflight','--stage'].includes(op) && process.argv.length === 5));
    problem = 'Check the four nonsecret route records against the template.';
    const routes = JSON.parse(await readFile(routePath,'utf8'));
    validateRoutes(routes);
    if (op === '--check') {
      console.log('PASS. Four logical routes match the two approved TEST processors. No connection made.');
    } else {
      problem = 'Check the private terminal, locked pg dependency and acceptance CA certificate.';
      requireTrue(process.stdin.isTTY && process.stderr.isTTY && !process.env.NODE_DEBUG &&
        process.env.NODE_TLS_REJECT_UNAUTHORIZED !== '0' && !process.env.PGOPTIONS);
      const { Client } = createRequire(new URL('../backend-tests/package.json',import.meta.url))('pg');
      const ca = (await readFile(caPath,'utf8')).trim();
      requireTrue(!ca.includes('PRIVATE KEY') && new X509Certificate(ca).ca);
      console.error('Champion Life Giving TEST 1376550 • ' + host + (op === '--preflight' ? ' • read only' : ' • staging only'));
      problem = 'Password entry cancelled or unavailable. No connection made.';
      db = new Client(connectionSettings(ca, await hidden('Acceptance database password')));
      db.on('error', () => { process.exitCode = 1; });
      problem = 'Check direct TLS connectivity and acceptance database access.';
      await db.connect();
      if (op === '--preflight') {
        problem = 'Unable to confirm the held TEST bindings. Stop before key entry.';
        await preflight(db,routes);
        console.log('PREFLIGHT_HELD. Four logical routes and two TEST processors confirmed. Checkout remains disabled.');
      } else {
        problem = 'Staging unconfirmed. Check held status and route metadata before retrying.';
        await stage(db,routes);
        console.log('STAGED_HELD. Four logical routes and two TEST processors confirmed. Checkout remains disabled.');
      }
    }
  } catch {
    // Never echo a database error, prompt answer, or input file.
    console.error('HOLD. ' + problem);
    process.exitCode = 1;
  } finally {
    if (db) await db.end().catch(() => {});
  }
}
