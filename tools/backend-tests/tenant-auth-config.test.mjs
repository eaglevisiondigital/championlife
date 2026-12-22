import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { checkProduction, compareAuth, emailPatch } from '../tenant-auth/email-config.mjs';

const script = fileURLToPath(new URL('../tenant-auth/email-config.mjs', import.meta.url));
const read = path => readFileSync(new URL('../../' + path, import.meta.url), 'utf8');
const manifest = JSON.parse(read('docs/releases/gp-tenant-auth-email.json'));
const origin = 'https://championlifefwb.com';
const finish = '/account/champion-life/finish';
const mock = {
  ...emailPatch(), site_url: origin, uri_allow_list: origin + finish,
  sessions_timebox: null, sessions_inactivity_timeout: '2h30m0s', sessions_single_per_user: false,
  smtp_pass: 'SENSITIVE', mailer_subjects_email_change: 'SENSITIVE', hook_send_email_enabled: true,
};

test('offline export produces only the eight manifest fields with literal subjects and HTML', () => {
  const result = spawnSync(process.execPath, [script, '--export-patch'], { encoding: 'utf8', env: {} });
  assert.equal(result.status, 0);
  const patch = JSON.parse(result.stdout);
  assert.equal(Object.keys(patch).length, 8);
  for (const action of ['invite', 'recovery', 'confirmation', 'magic_link']) {
    const subject = `mailer_subjects_${action}`;
    const template = `mailer_templates_${action}_content`;
    assert.equal(patch[subject], manifest.authSettings[subject]);
    assert.equal(patch[template], read(manifest.templateFiles[template]));
  }
});

test('one GET targets production, refuses redirects and emits only the selected comparisons', async () => {
  const requests = [];
  const result = await checkProduction('SENSITIVE', async (url, options) => {
    requests.push({ url, ...options });
    return { ok: true, json: async () => Object.freeze(mock) };
  });
  assert.equal(requests.length, 1);
  assert.equal(requests[0].url, 'https://api.supabase.com/v1/projects/exdocjbmylgxssanymjk/config/auth');
  assert.equal(requests[0].method, 'GET');
  assert.equal(requests[0].headers.Authorization, 'Bearer SENSITIVE');
  assert.equal(requests[0].redirect, 'error');
  assert.equal(requests[0].body, undefined);
  assert.equal(result.matches, true);
  assert.deepEqual(result.sessions, { timebox: 'unset', inactivityTimeout: 'set', singlePerUser: 'disabled' });
  assert.equal(result.sendEmailHook, 'enabled');
  assert.doesNotMatch(JSON.stringify(result), /SENSITIVE|ConfirmationURL|smtp_pass|email_change/);
});

test('any altered or omitted field fails comparison without printing current or expected content', () => {
  for (const key of Object.keys(emailPatch())) {
    const changed = { ...mock, [key]: 'SENSITIVE' };
    const result = compareAuth(changed);
    assert.equal(result.matches, false);
    assert.equal(result.fields[key], 'different');
    assert.doesNotMatch(JSON.stringify(result), /SENSITIVE/);
    delete changed[key];
    assert.equal(compareAuth(changed).fields[key], 'missing');
    assert.equal(compareAuth(changed).matches, false);
  }
});

test('same-origin callbacks and literal allow-list entries are separate checks', () => {
  const report = compareAuth(mock);
  assert.deepEqual(report.callbacks[finish], { sameOriginWithQuery: true, exactAllowListEntry: true });
  assert.deepEqual(report.callbacks[finish + '/sowgo'], { sameOriginWithQuery: true, exactAllowListEntry: false });
  const lookalike = origin + '.example.invalid';
  const result = compareAuth({
    ...mock, site_url: lookalike,
    uri_allow_list: [lookalike + finish, origin + finish + '-other', origin + '/**', origin + finish + '/sowgo'].join(','),
  });
  assert.equal(result.matches, false);
  assert.equal(result.callbacks[finish].exactAllowListEntry, false);
  assert.deepEqual(result.callbacks[finish + '/sowgo'], { sameOriginWithQuery: false, exactAllowListEntry: true });
  assert.equal(compareAuth({ ...mock, site_url: origin + '/' }).matches, false);
  assert.equal(compareAuth({}).callbacks[finish].exactAllowListEntry, null);
});

test('unreported session controls stay unknown and set limits are distinguished from zero', () => {
  assert.deepEqual(compareAuth({}).sessions, { timebox: 'unknown', inactivityTimeout: 'unknown', singlePerUser: 'unknown' });
  assert.deepEqual(compareAuth({
    ...mock, sessions_timebox: 3600, sessions_inactivity_timeout: '0h0m0s', sessions_single_per_user: true,
  }).sessions, { timebox: 'set', inactivityTimeout: 'unset', singlePerUser: 'enabled' });
});

test('invalid commands and provider errors never disclose credentials or response bodies', async () => {
  for (const args of [['--apply', 'SENSITIVE'], ['--check', 'SENSITIVE'], ['--check']]) {
    const result = spawnSync(process.execPath, [script, ...args], { encoding: 'utf8', env: {} });
    assert.equal(result.status, 1);
    assert.equal(result.stdout, '');
    assert.doesNotMatch(result.stderr, /SENSITIVE/);
  }
  for (const request of [
    async () => { throw new Error('SENSITIVE'); },
    async () => ({ ok: false, statusText: 'SENSITIVE' }),
    async () => ({ ok: true, json: async () => { throw new Error('SENSITIVE'); } }),
    async () => ({ ok: true, json: async () => [] }),
  ]) {
    await assert.rejects(checkProduction('SENSITIVE', request), error => !error.message.includes('SENSITIVE'));
  }
});
