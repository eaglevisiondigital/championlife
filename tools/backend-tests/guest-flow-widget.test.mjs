import assert from 'node:assert/strict';
import { copyFile, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { JSDOM } from 'jsdom';
import { buildSite } from '../site-build/build.mjs';
import { createGuestFlowHandler, invalidGuestSettings } from '../../supabase/functions/guest-flow-submit/gateway.mjs';

const site = new URL('../../', import.meta.url);
const config = 'assets/js/guest-flow-config.js';
const backend = 'assets/js/supabase-config.js';
const registration = 'assets/js/outreach-registration-public.js';
const guest = '0x' + 'G'.repeat(22);
const outreach = '0x' + 'O'.repeat(22);
const invalid = [' ', 'short', 'malformed sitekey', outreach, '1x00000000000000000000AA',
  '2x00000000000000000000AB', '1x00000000000000000000BB', '3x00000000000000000000FF'];

test('the submit gateway fails closed and diagnostics identify only missing or invalid settings', async () => {
  const config = { url: 'https://exampleprojectrefabc.supabase.co', serviceKey: 'fixture',
    turnstileSecret: 'fixture-only', pepper: 'X'.repeat(32), origins: ['https://guest.example.test'],
    hostnames: ['guest.example.test'] };
  assert.deepEqual(invalidGuestSettings(config), []);
  assert.deepEqual(invalidGuestSettings({ ...config, turnstileSecret: ' ', pepper: '', origins: [], hostnames: [] }),
    ['GUEST_FLOW_NETWORK_PEPPER', 'GUEST_FLOW_TURNSTILE_SECRET', 'GUEST_FLOW_ALLOWED_ORIGINS',
      'GUEST_FLOW_TURNSTILE_HOSTNAMES']);
  assert.deepEqual(invalidGuestSettings({ ...config, hostnames: ['unrelated.example.test'] }),
    ['GUEST_FLOW_TURNSTILE_HOSTNAMES']);
  const request = () => new Request(config.url + '/functions/v1/guest-flow-submit', {
    method: 'POST', headers: { origin: config.origins[0], 'content-type': 'application/json',
      'cf-connecting-ip': '203.0.113.42' },
    body: JSON.stringify({kind: 'prayer', request_id: crypto.randomUUID(), payload: {message:'Test'},
      turnstile_token: 'local-fixture'})
  });
  const calls = [];
  const fetcher = async url => {
    calls.push(url);
    return Response.json({ success: true, action: 'guest_flow_submit', hostname: 'other.example.test' });
  };
  const disabled = createGuestFlowHandler({...config, turnstileSecret: ''}, fetcher);
  assert.equal((await disabled(request())).status, 503);
  assert.deepEqual(calls, []);
  const mismatch = createGuestFlowHandler({...config, hostnames: [...config.hostnames, 'other.example.test']}, fetcher);
  assert.equal((await mismatch(request())).status, 400);
  assert.deepEqual(calls, ['https://challenges.cloudflare.com/turnstile/v0/siteverify']);
});

test('Guest Flow build keeps the dedicated public widget separate from outreach', async t => {
  const root = await mkdtemp(join(tmpdir(), 'guest-widget-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const files = [config, backend, registration];
  await mkdir(join(root, 'assets/js'), { recursive: true });
  await mkdir(join(root, 'tools/site-build'), { recursive: true });
  await writeFile(join(root, 'tools/site-build/public-files.json'), JSON.stringify(files));
  for (const file of files) await copyFile(new URL(file, site), join(root, file));
  const build = key => buildSite({ root, env: {
    CONTEXT: 'production', GUEST_FLOW_PUBLIC_SITE_KEY: key, OUTREACH_PUBLIC_SITE_KEY: outreach
  } });
  const output = file => readFile(join(root, 'dist', file), 'utf8');
  await build(undefined);
  assert.match(await output(config), /CHAMPION_LIFE_GUEST_FLOW = null/);
  const original = await output(backend);
  assert.ok(original.includes(outreach));
  await build('  ' + guest + '\n');
  assert.ok((await output(config)).includes(JSON.stringify({ siteKey: guest })));
  assert.equal(await output(backend), original);
  assert.equal(await output(registration), await readFile(new URL(registration, site), 'utf8'));
  for (const key of invalid) await assert.rejects(build(key), /GUEST_FLOW_PUBLIC_SITE_KEY/);
});

const prayer = await readFile(new URL('prayer.html', site), 'utf8');
const script = await readFile(new URL('assets/js/guest-flow-public.js', site), 'utf8');
function page(t, siteKey) {
  const { window } = new JSDOM(prayer, { runScripts: 'outside-only' });
  t.after(() => window.close());
  window.CHAMPION_LIFE_SUPABASE = { url: 'https://example.test', publishableKey: 'fixture', outreachSiteKey: outreach };
  window.CHAMPION_LIFE_GUEST_FLOW = { siteKey };
  window.eval(script);
  const form = window.document.querySelector('[data-guest-flow="prayer"]');
  const button = form.querySelector('button[type="submit"]');
  const status = form.querySelector('[data-guest-security]');
  let options;
  window.turnstile = { render(_, settings) { options = settings; return 'fixture'; } };
  window.guestFlowTurnstileReady?.();
  return { button, status, options };
}

test('prayer cannot render a missing, malformed, dummy, or outreach key', t => {
  for (const key of [null, ...invalid]) {
    const { button, status, options } = page(t, key);
    assert.equal(options, undefined);
    assert.equal(button.disabled, true);
    assert.match(status.textContent, /Contact the church office/);
  }
});

test('prayer uses the guest action and clears a token after a non-retryable widget error', t => {
  for (const code of ['110100', '110110', 110200]) {
    const { button, status, options } = page(t, '  ' + guest + '\n');
    assert.equal(options.sitekey, guest);
    assert.equal(options.action, 'guest_flow_submit');
    options['error-callback']('200500');
    assert.match(status.textContent, /Reload/);
    options.callback('fixture');
    assert.equal(button.disabled, false);
    options['error-callback'](code);
    options.callback('late-token');
    assert.equal(button.disabled, true);
    assert.match(status.textContent, /Contact the church office/);
  }
});
