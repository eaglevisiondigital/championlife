// Disposable Unix-socket PostgreSQL only. No checkout worker, credentials or wire adapter.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {localPostgres} from '../../../backend-tests/local-postgres.mjs';
import {planIntent} from './intent.mjs';

const map=JSON.parse(await readFile(process.argv[2],'utf8'));
const codes=['1211','21132','1214','1215','1212','1217','21131','4144'];
const destinations=['Online','SowGo','Kids','Youth','Online','Online','SowGo','SowGo'];
const frequencies=['monthly','once','weekly','biweekly'];
const dates=['2028-01-31','2027-01-31','2028-02-29','2028-12-31'];
const tables=['authorizations','captures','consents','controls','dispatches','identifiers','lines',
  'orders','postings','responses','revocations','starts','transactions','webhook_actions','webhook_deliveries'];
const db=await localPostgres();
async function empty() {
  const {rows}=await db.query("select tablename from pg_tables where schemaname='gp_split_test'");
  assert.deepEqual(rows.map(r=>r.tablename).sort(),tables);
  for (const t of tables)
    assert.equal((await db.query('select count(*) as n from gp_split_test.'+t)).rows[0].n,0,t);
}
try {
  for (const path of ['store.sql','authority.sql','../webhook/inbox.sql'])
    await db.exec(await readFile(new URL(path,import.meta.url),'utf8'));
  await db.exec('begin read only');
  await empty();
  for (const [offset,anchor] of dates.entries()) {
    // Rotate the frequencies across all eight funds. Currency totals intentionally differ.
    const requests=['USD','CAD'].map((currency,index)=>({currency,lines:codes.map((code,i)=>({
      code,frequency:frequencies[(offset+i)%4],amount_minor:String([500,600,700,800,901,1002,1103,1204][i]+index)
    }))}));
    // Compute expected dates and totals from the original donor choices, never the plan.
    const {rows}=await db.query(`
      with inputs as (
        select r->>'currency' as currency, l->>'code' as code, l->>'frequency' as frequency,
               (l->>'amount_minor')::integer as cents, pos
          from jsonb_array_elements($1::jsonb) r,
               jsonb_array_elements(r->'lines') with ordinality as items(l,pos)
      )
      select *, sum(cents) over (partition by currency,frequency) as total,
        case frequency when 'weekly' then $2::date + 7 when 'biweekly' then $2::date + 14
          when 'monthly' then ($2::date + interval '1 month')::date end::text as next
      from inputs order by currency,pos`,[JSON.stringify(requests),anchor]);
    for (const request of requests) {
      const {currency}=request, plan=await planIntent(map,request,anchor);
      const expected=rows.filter(r=>r.currency===currency);
      assert.equal(expected.length,8);
      assert.equal(plan.lines.length,8);
      assert.deepEqual(plan.totals,{[currency]:Object.fromEntries(expected.map(r=>[r.frequency,r.total]))});
      for (const [i,r] of expected.entries()) {
        const {code,amount_minor,frequency,currency:unit,destination,schedule}=plan.lines[i];
        assert.deepEqual([code,amount_minor,frequency,unit,destination],
          [r.code,String(r.cents),r.frequency,r.currency,destinations[i]]);
        if (r.frequency==='once') assert.equal(schedule,null);
        else assert.deepEqual([schedule.anchor,schedule.next],[anchor,r.next]);
      }
    }
  }
  await empty();
  await db.exec('rollback');
  console.log('PASS offline PostgreSQL A/B/C. 8 plans, 64 lines, 32 currency/frequency totals, 48 next dates, 16 one-time lines, 15 tables empty before and after.');
} finally { await db.close(); }
