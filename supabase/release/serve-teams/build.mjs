// Offline only. Produce one candidate at a time. This tool has no database connection.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { plannerSQL } from './planner.mjs';

const read = file => readFileSync(new URL(file, import.meta.url), 'utf8').trimEnd();
const digest = value => createHash('sha256').update(value).digest('hex');

// PR #219 and #236. Refuse to splice changed files or run either historical Family Hub replacement.
function source(name, sha) {
  const sql = readFileSync(new URL('../../migrations/' + name, import.meta.url), 'utf8');
  assert.equal(digest(sql), sha, 'Review changed Serve Teams source ' + name);
  return sql;
}

export function build(stage) {
  assert.ok(['calendar', 'planner'].includes(stage), 'Choose calendar or planner');
  const teams = source('20261206100000_global_propel_serve_teams.sql',
    '01674636de8fbcc7473110fb804fb8d864f21484b05227a028d08827b91a8e3e');
  const delivery = source('20261206100100_global_propel_serve_delivery.sql',
    'b0b6fc23e6520ee59ead0b7d5fceb14881ff73b5e88afbb4f9da0c105a4ad2e0');
  const people = source('20261206102000_global_propel_serve_people.sql',
    'db3aa411d7182b72efae085e4c7800f9b285f52e4dfd1f04f384b4e7378b1b14');

  const helper = people.slice(people.indexOf('create function private.serve_upcoming'),
    people.indexOf('create function private.serve_member_context')).trim();
  const check = read('check-calendar.sql').replace('/* helper digest */', digest(helper.split('$$')[1]));
  const parts = [read('baseline.sql')];
  if (stage === 'calendar') {
    const tables = [[12,55], [67,73], [86,99], [127,151]]
      .map(([first, last]) => teams.split('\n').slice(first - 1, last).join('\n')).join('\n\n');
    parts.push(read('calendar.sql').replace('/* calendar tables */', () => tables)
      .replace('/* calendar helper */', () => helper), check);
  } else {
    parts.push(check, plannerSQL({ teams, delivery, people }).trim(), "notify pgrst, 'reload schema';");
  }
  parts.push('commit;');
  const sql = parts.join('\n\n') + '\n';
  assert.doesNotMatch(sql, /create or replace|drop (table|function)|create trigger|serve_delivery|serve_queue_reminders|cron\.schedule/i);
  if (stage === 'calendar') assert.doesNotMatch(sql, /grant |create function public\./i);
  return sql;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.stdout.write(build(process.argv[2]));
}
