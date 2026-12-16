// David's local TEST-only entry. No connection strings, activation, or payment operations.
import { readFile } from 'node:fs/promises';
import { X509Certificate } from 'node:crypto';
import { createRequire } from 'node:module';
import { createInterface } from 'node:readline/promises';
import { Writable } from 'node:stream';
import { pathToFileURL } from 'node:url';
import { makePlan } from './reconcile.mjs';

const host = 'db.rypmibgtfdynbxcrdtvc.supabase.co';
const merchant = '1376550';
const org = '7fd20a07-1839-40fb-a852-3a99dd2cbb10';
const form = '7fd20a07-1839-40fb-a852-3a99dd2cbb11';
const gateway = '7fd20a07-1839-40fb-a852-3a99dd2cbb1f';
const requireTrue = ok => { if (!ok) throw new Error('Held'); };

export function validateRoutes(routes) {
  // Exercise the reconciliation parser with fixed offline bounds before any prompts.
  makePlan(routes, '2000-01-01T00:00:00.000Z', '2000-01-02T00:00:00.000Z');
  for (const r of Object.values(routes)) {
    requireTrue(Object.keys(r).length === 5 && /^[A-Za-z0-9_-]{1,50}$/.test(r.processor_id)
      && /^[A-Za-z0-9_-]{1,120}$/.test(r.mid_reference));
    for (const v of Object.values(r)) {
      requireTrue(typeof v === 'string' && v.length > 0 && v.length <= 120 && v === v.trim()
        && !/(^[<]|^pending|^unknown|^unbound|^placeholder|^tbd|^synthetic|^fixture|^mock|[\x00-\x1f\x7f])/i.test(v));
    }
  }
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

// Only metadata and booleans leave the database. An empty project is not a valid target.
const heldTarget = `select exists (
  select 1 from public.giving_gateway_accounts g
  join private.payments_nmi_accounts a on a.gateway_id=g.id and a.organization_id=g.organization_id
  join private.nmi_giving_forms f on f.organization_id=g.organization_id
  join private.nmi_giving_control c on c.organization_id=g.organization_id
  where g.organization_id=$1 and g.id=$2 and f.id=$3 and g.nonsecret_account_reference=$4
    and a.merchant_reference=$4 and a.secret_version=1 and g.provider='nmi'
    and g.environment='sandbox' and a.environment='sandbox' and c.environment='sandbox'
    and not g.enabled and not a.enabled and not f.enabled and not f.recurring_allowed and not c.enabled
    and not exists (select from public.giving_sessions where organization_id=$1)
    and (select count(*) from public.giving_processor_routes where organization_id=$1
      and gateway_id=$2 and not active and not payments_enabled and environment='sandbox')=4
    and to_regprocedure('private.gp_stage_test_merchant(text,jsonb,text)') is not null
) as held`;

export async function stage(db, routes, prompt=hidden) {
  validateRoutes(routes);
  const socket = db.connection.stream;
  requireTrue(socket.encrypted && socket.authorized && socket.servername === host);
  const target = [org,gateway,form,merchant];
  requireTrue((await db.query(heldTarget,target)).rows[0]?.held === true);
  const key = await prompt('TEST 1376550 public tokenization key');
  requireTrue(/^[A-Za-z0-9]{6}(-[A-Za-z0-9]{6}){3}$/.test(key));
  await db.query('begin');
  try {
    const result = await db.query(
      'select private.gp_stage_test_merchant($1::text,$2::jsonb,$3::text) as status',
      [merchant,routes,key]);
    requireTrue(result.rows[0]?.status === 'STAGED_HELD');
    requireTrue((await db.query(heldTarget,target)).rows[0]?.held === true);
    const proofs = await db.query(`select count(*)::int as n from private.nmi_giving_route_proofs p
      join private.payments_nmi_routes r using(organization_id,gateway_id,route_id)
      where p.organization_id=$1 and p.gateway_id=$2 and p.merchant_reference=$3
        and not p.enabled and not r.enabled and p.verified_at is null and r.verified_at is null`,
      [org,gateway,merchant]);
    requireTrue(proofs.rows[0]?.n === 4);
    await db.query('commit');
  } catch {
    await db.query('rollback').catch(() => {});
    throw new Error('Stage unconfirmed');
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [op, routePath, caPath] = process.argv.slice(2);
  let problem = 'Use --check routes.json or --stage routes.json acceptance-ca.crt';
  let db;
  try {
    requireTrue((op === '--check' && process.argv.length === 4) || (op === '--stage' && process.argv.length === 5));
    problem = 'Check the four nonsecret route records against the template.';
    const routes = JSON.parse(await readFile(routePath,'utf8'));
    validateRoutes(routes);
    if (op === '--check') {
      console.log('PASS. Route file structure and reconciliation compatibility only. No connection made.');
    } else {
      problem = 'Check the private terminal, locked pg dependency and acceptance CA certificate.';
      requireTrue(process.stdin.isTTY && process.stderr.isTTY && !process.env.NODE_DEBUG &&
        process.env.NODE_TLS_REJECT_UNAUTHORIZED !== '0' && !process.env.PGOPTIONS);
      const { Client } = createRequire(new URL('../backend-tests/package.json',import.meta.url))('pg');
      const ca = (await readFile(caPath,'utf8')).trim();
      requireTrue(!ca.includes('PRIVATE KEY') && new X509Certificate(ca).ca);
      console.error('Champion Life Giving TEST 1376550 • ' + host + ' • staging only');
      db = new Client(connectionSettings(ca, await hidden('Acceptance database password')));
      db.on('error', () => { process.exitCode = 1; });
      problem = 'Check direct TLS connectivity and acceptance database access.';
      await db.connect();
      problem = 'Staging unconfirmed. Check held status and route metadata before retrying.';
      await stage(db,routes);
      console.log('STAGED_HELD. Four TEST route proofs saved. Checkout remains disabled.');
    }
  } catch {
    // Never echo a database error, prompt answer, or input file.
    console.error('HOLD. ' + problem);
    process.exitCode = 1;
  } finally {
    if (db) await db.end().catch(() => {});
  }
}
