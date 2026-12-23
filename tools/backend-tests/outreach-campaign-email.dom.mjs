import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import vm from 'node:vm';
import { JSDOM } from 'jsdom';

const root = new URL('../../', import.meta.url);
const html = await readFile(new URL('staff-outreach-campaign-email.html', root), 'utf8');
const common = await readFile(new URL('assets/js/outreach-staff-common.js', root), 'utf8');
const script = await readFile(new URL('assets/js/outreach-campaign-email.js', root), 'utf8');
const campaign = '11111111-1111-4111-8111-111111111111';
const batchId = '22222222-2222-4222-8222-222222222222';
const fixtureBody = `Hi [FIRST NAME],\n\nYour free resources are here:\nhttps://church.invalid/first/\n\nCome pray with us:\nhttps://church.invalid/second/`;
const rendered = '<img alt="SowGo"><a href="https://church.invalid/first/">First</a><a href="https://church.invalid/second/">Second</a>';
const brandedBody = '<div style="background:#165640;color:white">Christmas outreach</div>' +
  '<p>Hello [FIRST NAME]</p><a style="display:inline-block;background:#963a20;color:white;padding:12px" href="https://church.invalid/first/">Open resources</a>';
const tick = () => new Promise(resolve => setTimeout(resolve, 10));

async function workspace(t, { mode = 'live', handler = () => undefined, signedIn = true } = {}) {
  const dom = new JSDOM(html, {
    url: `https://staff-ui.invalid/staff-outreach-campaign-email.html?campaign=${campaign}`,
    runScripts: 'outside-only'
  });
  t.after(() => dom.window.close());
  const w = dom.window;
  const d = w.document;
  const calls = [];
  const user = { id: 'fixture-user' };
  const session = { user, access_token: 'fixture-token' };
  let listener;
  const byId = name => d.getElementById('campaign-email-' + name);
  byId('confirmation').showModal = function () { this.open = true; };
  byId('confirmation').close = function () { this.open = false; };
  w.CHAMPION_LIFE_SUPABASE = { url: 'https://backend.invalid', publishableKey: 'fixture-key' };
  w.ChampionLifeAuth = {
    getUser: async () => signedIn ? user : null,
    getSession: async () => signedIn ? session : null,
    client: { auth: { onAuthStateChange: callback => { listener = callback; } } }
  };
  w.fetch = async (url, options) => {
    assert.equal(url, 'https://backend.invalid/functions/v1/outreach-campaign-email');
    assert.equal(options.headers.Authorization, 'Bearer fixture-token');
    assert.equal(options.headers.apikey, 'fixture-key');
    const payload = JSON.parse(options.body);
    calls.push(payload);
    const injected = await handler(payload);
    if (injected) return injected;
    const result = {
      campaigns: { mode, test_recipient: mode === 'test' ? 'dt-58@muse.ai' : null, campaigns: [{ id: campaign, name: 'Fixture Outreach' }] },
      audience: { eligible: mode === 'test' ? 1 : 46, linked: 48, duplicates: 2, excluded: 0, snapshot: 'fixture-snapshot' },
      render: { html: rendered },
      send: { batch_id: batchId },
      process: { processed: 0, more: false },
      history: { batches: [] }
    }[payload.action];
    assert.ok(result, payload.action);
    return Response.json(result);
  };
  w.eval(common);
  w.eval(script);
  await tick();
  return { w, d, byId, calls, signOut: () => listener('SIGNED_OUT', null) };
}

async function compose(h) {
  h.byId('subject').value = 'Your free resources';
  h.byId('body').value = fixtureBody;
  h.byId('render').click();
  await tick();
  assert.equal(h.byId('preview').hidden, false);
  assert.equal(h.byId('preview-frame').getAttribute('sandbox'), '');
  assert.equal(h.byId('preview-frame').srcdoc, rendered);
  h.byId('review').click();
  assert.equal(h.byId('confirmation').open, true);
}

test('live send requires confirmation, preserves copy and shows provider IDs and failures', async t => {
  let processed = 0;
  const h = await workspace(t, {
    handler: payload => {
      if (payload.action === 'process') return Response.json({ processed: ++processed === 1 ? 5 : 41, more: processed === 1 });
      if (payload.action === 'history' && processed) {
        return Response.json({ batches: [{
          id: batchId, subject: 'Your free resources', created_at: '2026-12-08T09:00:00Z', eligible: 46,
          sent: 45, failed: 1, held: 0, pending: 0, deliveries: [
            { email: 'opened@church.invalid', state: 'sent', provider_id: 'provider-message-id', updated_at: '2026-12-08T09:00:00Z' },
            { email: 'failed@church.invalid', state: 'failed', reason: 'provider_http_422' }
          ]
        }] });
      }
    }
  });
  assert.match(h.byId('audience').textContent, /46 recipients eligible from 48 linked registrations\. 2 duplicates removed/);
  await compose(h);
  assert.match(h.byId('confirmation-audience').textContent, /46 recipients in Fixture Outreach/);
  assert.equal(h.calls.filter(({ action }) => action === 'send').length, 0);
  h.byId('cancel').click();
  assert.equal(h.calls.filter(({ action }) => action === 'send').length, 0);
  h.byId('review').click();
  h.byId('send').click();
  h.byId('send').click();
  await tick();
  assert.deepEqual(h.calls.filter(({ action }) => action === 'send'), [{
    action: 'send', campaign_id: campaign, subject: 'Your free resources', body: fixtureBody,
    expected_count: 46, expected_snapshot: 'fixture-snapshot'
  }]);
  assert.equal(h.calls.filter(({ action }) => action === 'process').length, 2);
  assert.match(h.byId('history').textContent, /45 accepted by email provider · 1 failed/);
  assert.match(h.byId('history').textContent, /provider-message-id/);
  assert.match(h.byId('history').textContent, /The email provider returned HTTP 422/);
});

test('preview permits the server-selected test recipient and editing invalidates confirmation', async t => {
  const h = await workspace(t, { mode: 'test' });
  h.byId('html').value = '   \n ';
  await compose(h);
  assert.equal(Object.hasOwn(h.calls.find(({ action }) => action === 'render'), 'html'), false);
  assert.match(h.byId('confirmation-audience').textContent, /one preview email to dt-58@muse.ai/);
  h.byId('body').value += '\nEdited';
  h.byId('body').dispatchEvent(new h.w.Event('input', { bubbles: true }));
  assert.equal(h.byId('confirmation').open, false);
  assert.equal(h.byId('preview').hidden, true);
  h.byId('send').click();
  assert.equal(h.calls.some(({ action }) => action === 'send'), false);
  await compose(h);
  h.byId('send').click();
  await tick();
  const payload = h.calls.find(({ action }) => action === 'send');
  assert.equal(payload.expected_count, 1);
  assert.equal(Object.hasOwn(payload, 'recipient'), false);
  assert.equal(Object.hasOwn(payload, 'html'), false);
});

test('HTML preview renders the wrapped draft in isolation and sends the reviewed HTML and text together', async t => {
  const preview = '<html><body><img alt="SowGo">' + brandedBody.replace('[FIRST NAME]', 'friend') + '</body></html>';
  const h = await workspace(t, {
    handler: payload => payload.action === 'render' && Response.json({ format: 'html', html: preview })
  });
  const draft = { campaign_id: campaign, subject: 'Christmas resources', body: fixtureBody, html: brandedBody };
  const field = h.byId('html');
  assert.equal(field.hasAttribute('maxlength'), false);
  h.byId('subject').value = draft.subject;
  field.value = draft.html;
  h.byId('render').click();
  await tick();
  assert.equal(h.calls.some(({ action }) => action === 'render'), false, 'plain text is required');
  h.byId('body').value = draft.body;
  field.value = draft.html.padEnd(90001);
  h.byId('render').click();
  assert.match(h.byId('error').textContent, /90,000/);
  assert.equal(h.calls.some(({ action }) => action === 'render'), false);
  field.value = draft.html;
  h.byId('render').click();
  await tick();
  assert.deepEqual(h.calls.at(-1), { action: 'render', ...draft });
  const frame = h.byId('preview-frame');
  assert.equal(h.byId('preview').hidden, false);
  assert.equal(frame.getAttribute('sandbox'), '');
  assert.equal(frame.srcdoc, preview);
  assert.equal(h.byId('preview').querySelector('a'), null);
  const doc = new h.w.DOMParser().parseFromString(frame.srcdoc, 'text/html');
  assert.equal(doc.querySelector('a').href, 'https://church.invalid/first/');
  assert.equal(doc.querySelector('a').style.display, 'inline-block');
  h.byId('review').click();
  assert.equal(h.byId('confirmation').open, true);
  field.value = draft.html + '\n';
  field.dispatchEvent(new h.w.Event('input', { bubbles: true }));
  assert.equal(h.byId('confirmation').open, false);
  assert.equal(frame.hasAttribute('srcdoc'), false);
  assert.equal(h.byId('review').disabled, true);
  h.byId('send').click();
  assert.equal(h.calls.some(({ action }) => action === 'send'), false);
  h.byId('render').click();
  await tick();
  assert.deepEqual(h.calls.at(-1), { action: 'render', ...draft, html: field.value });
  h.byId('review').click();
  h.byId('send').click();
  assert.equal(field.disabled, true);
  await tick();
  assert.equal(field.disabled, false);
  assert.deepEqual(h.calls.filter(({ action }) => action === 'send'), [{
    action: 'send', ...draft, html: field.value, expected_count: 46, expected_snapshot: 'fixture-snapshot'
  }]);
});

test('a text-only server cannot silently substitute a plain preview for HTML', async t => {
  const h = await workspace(t);
  h.byId('subject').value = 'Christmas resources';
  h.byId('body').value = fixtureBody;
  h.byId('html').value = brandedBody;
  h.byId('render').click();
  await tick();
  assert.match(h.byId('error').textContent, /could not preview the HTML body/);
  assert.equal(h.byId('preview').hidden, true);
  assert.equal(h.byId('review').disabled, true);
  h.byId('review').click();
  h.byId('send').click();
  assert.equal(h.calls.some(({ action }) => action === 'send'), false);
});

test('zero progress can be resumed from an existing delivery batch', async t => {
  const h = await workspace(t, {
    handler: payload => {
      if (payload.action === 'process') return Response.json({ processed: 0, more: true });
      if (payload.action === 'history') {
        return Response.json({ batches: [{ id: batchId, subject: 'A saved send', eligible: 1, sent: 0, failed: 0, held: 0, pending: 1, deliveries: [] }] });
      }
    }
  });
  h.d.querySelector('[data-resume]').click();
  await tick();
  assert.deepEqual(h.calls.filter(({ action }) => action === 'process'), [{ action: 'process', campaign_id: campaign, batch_id: batchId }]);
  assert.ok(!h.calls.some(({ action }) => action === 'send'));
  assert.match(h.byId('status').textContent, /Processing paused/);
});

test('sign-out discards a delayed preview and clears protected content', async t => {
  let resolveRender;
  const h = await workspace(t, {
    handler: payload => payload.action === 'render' && new Promise(resolve => { resolveRender = resolve; })
  });
  h.byId('subject').value = 'Private subject';
  h.byId('body').value = fixtureBody;
  h.byId('html').value = brandedBody;
  h.byId('render').click();
  await tick();
  h.signOut();
  resolveRender(Response.json({ format: 'html', html: brandedBody }));
  await tick();
  assert.equal(h.byId('workspace').hidden, true);
  assert.equal(h.byId('body').value, '');
  assert.equal(h.byId('html').value, '');
  assert.equal(h.byId('preview-frame').hasAttribute('srcdoc'), false);
  assert.equal(h.byId('sign-in').hidden, false);
});

test('registration tools respect separate grants with original and rewritten staff links', async t => {
  const [page, navigation, sections, portal] = await Promise.all([
    'staff-outreach-registration.html', 'assets/js/outreach-prechecklist-navigation.js',
    'assets/js/staff-sections.js', 'assets/js/staff-portal.js'
  ].map(path => readFile(new URL(path, root), 'utf8')));
  for (const rewritten of [false, true]) {
    const path = rewritten ? '/staff-outreach-registration' : '/staff-outreach-registration.html';
    await t.test(path, async t => {
      const dom = new JSDOM(page, { url: 'https://staff-ui.invalid' + path, runScripts: 'outside-only' });
      const { window } = dom;
      t.after(() => window.close());
      if (rewritten) {
        for (const link of window.document.querySelectorAll('.campaign-sidebar nav a')) {
          link.href = link.pathname.replace(/\.html$/, '');
        }
      }
      const user = { id: 'fixture-user' };
      const rows = [{ id: campaign }];
      let email = true, checklist = true;
      window.ChampionLifeAuth = {
        getUser: async () => user, getSession: async () => ({ user }),
        client: {
          auth: { onAuthStateChange() {} },
          async rpc(name) {
            if (name === 'outreach_registration_workspace') return { data: rows };
            if (name === 'outreach_campaign_email_workspace' && email) return { data: rows };
            if (name === 'outreach_prechecklist_workspace' && checklist) return { data: { campaigns: rows } };
            return { error: { code: '42501' } };
          }
        }
      };
      window.eval(navigation);
      window.eval(sections);
      window.eval(portal);
      const tools = () => [...window.document.querySelectorAll('.staff-campaign-tools a:not([hidden])')]
        .map(a => a.textContent);
      await tick();
      assert.deepEqual(tools(), ['Pre-Checklist Submissions', 'Campaign Email']);
      for (const [canEmail, canReview, expected] of [
        [true, false, ['Campaign Email']], [false, true, ['Pre-Checklist Submissions']], [false, false, []]
      ]) {
        email = canEmail;
        checklist = canReview;
        window.dispatchEvent(new window.Event('focus'));
        await tick();
        assert.deepEqual(tools(), expected);
      }
    });
  }
});

test('staff navigation and both login routes retain the selected campaign', async t => {
  const [registration, navigation, routing, legacy] = await Promise.all([
    readFile(new URL('staff-outreach-registration.html', root), 'utf8'),
    readFile(new URL('assets/js/outreach-prechecklist-navigation.js', root), 'utf8'),
    readFile(new URL('assets/js/tenant-account-routing.js', root), 'utf8'),
    readFile(new URL('assets/js/tenant-account-legacy.js', root), 'utf8')
  ]);
  const next = `/staff-outreach-campaign-email.html?campaign=${campaign}`;
  const origin = 'https://staff-ui.invalid';
  const dom = new JSDOM(registration, {
    url: `${origin}/staff-outreach-registration.html?campaign=${campaign}`,
    runScripts: 'outside-only'
  });
  t.after(() => dom.window.close());
  let authChanged;
  dom.window.ChampionLifeAuth = {
    getUser: async () => ({ id: 'fixture-user' }),
    client: {
      auth: { onAuthStateChange: callback => { authChanged = callback; } },
      rpc: async name => name === 'outreach_campaign_email_workspace'
        ? { data: [{ id: campaign, name: 'Fixture Outreach' }] }
        : { error: { code: '42501' } }
    }
  };
  dom.window.eval(navigation);
  await tick();
  const link = () => dom.window.document.querySelector(`nav a[href="${next}"]`);
  assert.equal(link().textContent, 'Campaign Email');
  authChanged('SIGNED_OUT', null);
  assert.equal(link(), null);

  const window = {};
  const location = new URL('/outreach-login.html?' + new URLSearchParams({ next }), origin);
  let destination;
  location.replace = url => { destination = new URL(url); };
  const context = vm.createContext({ window, location, URL, URLSearchParams });
  vm.runInContext(routing, context);
  vm.runInContext(legacy, context);
  assert.equal(window.ChampionLifeTenantAccount.sanitizeNext(next), next);
  assert.equal(destination.pathname, '/account/champion-life/sign-in');
  assert.equal(destination.searchParams.get('next'), next);
  assert.equal(destination.searchParams.get('brand'), 'sowgo');
});
