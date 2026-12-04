import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { setTimeout as delay } from 'node:timers/promises';
import { PGlite } from '@electric-sql/pglite';
import { JSDOM } from 'jsdom';
import { createSermonNotesHandler } from '../../netlify/functions/sermon-notes.mjs';
import { nmiMigrationOrder } from './migration-order.mjs';

const root = new URL('../../', import.meta.url);
const read = path => readFileSync(new URL(path, root));
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
const origin = 'https://sermon-acceptance.example.test';
const projectRef = 'zzzzzzzzzzzzzzzzzzzz';
const project = `https://${projectRef}.supabase.co`;
const branch = 'codex/sermon-notes-acceptance-fixture';
const publishableKey = 'sb_publishable_sermon_acceptance_fixture_only';
const previewEnv = {
  CONTEXT: 'deploy-preview',
  CHAMPION_SERMON_PREVIEW_BRANCH: branch,
  CHAMPION_PREVIEW_SUPABASE_URL: project,
  CHAMPION_PREVIEW_SUPABASE_PUBLISHABLE_KEY: publishableKey
};
const previewTargets = { denied: [], branches: { [branch]: projectRef } };
const speaker = 'Pastor Roddy Shaffer';
const rpcInputs = {
  sermon_notes_can_manage: [],
  sermon_notes_publish: ['p_service_date', 'p_service_type', 'p_title', 'p_speaker', 'p_booklet_base64', 'p_request_id'],
  sermon_notes_catalog: [],
  sermon_notes_booklet: ['p_slug'],
  sermon_notes_seed: ['p_entries', 'p_current_slug']
};

const paste = '<!doctype html>\r\n<title>Grace — Sunday</title>\r<html lang="en"><body>  Café\r\n<img src="data:image/png;base64,aW1hZ2U=">\n</body></html>\r\n';
const fixtureBytes = Buffer.from('<!doctype html>\n<div>Fictional sermon fixture</div>');
const legacySunday = read('booklets/light-be-part-two/index.html');
const legacyWednesday = read('booklets/rich-refreshed-blessed-part-three/index.html');
const upload = Buffer.concat([Buffer.from([0xef, 0xbb, 0xbf]), legacySunday, Buffer.from('\r\n<!-- file end -->\r\n')]);

function seedEntry(slug, serviceDate, serviceType, title, bytes = fixtureBytes) {
  return { slug, serviceDate, serviceType, title, speaker, bookletBase64: bytes.toString('base64') };
}

function publishArgs(overrides = {}) {
  return {
    p_service_date: '2026-12-06', p_service_type: 'sunday', p_title: 'Fictional Sunday notes',
    p_speaker: speaker, p_booklet_base64: fixtureBytes.toString('base64'),
    p_request_id: randomUUID(), ...overrides
  };
}

async function untilReady(readValue, message) {
  for (let attempt = 0; attempt < 300; attempt++) {
    const value = readValue();
    if (value) return value;
    await delay(10);
  }
  assert.fail(message);
}

test('preview catalogs refuse missing, unrelated or production project pins before any provider request', async () => {
  const production = 'https://exdocjbmylgxssanymjk.supabase.co';
  for (const [env, targets] of [
    [{ ...previewEnv, CHAMPION_SERMON_PREVIEW_BRANCH: 'unreviewed' }, previewTargets],
    [{ ...previewEnv, CHAMPION_PREVIEW_SUPABASE_URL: production }, previewTargets],
    [previewEnv, { ...previewTargets, denied: [projectRef] }],
    [{ ...previewEnv, CONTEXT: 'dev' }, previewTargets],
    [{ CONTEXT: 'deploy-preview', CHAMPION_SERMON_SUPABASE_URL: production, CHAMPION_SERMON_SUPABASE_PUBLISHABLE_KEY: publishableKey }, previewTargets]
  ]) {
    let requests = 0;
    const handler = createSermonNotesHandler({ env, targets, fetcher() { requests++; throw Error('provider is outside this test'); } });
    assert.equal((await handler(new Request(`${origin}/api/sermon-notes/catalog`))).status, 503);
    assert.equal(requests, 0);
  }
});

test('staff intake publishes through disposable SQL to the public catalog and original-byte booklet routes', async t => {
  const db = new PGlite();
  t.after(() => db.close());
  for (const path of [
    'tools/backend-tests/fixtures/supabase-test-bootstrap.sql',
    'supabase/bootstrap/automatic-rls.sql',
    ...nmiMigrationOrder.map(file => `supabase/migrations/${file}`),
    'supabase/release/sermon-notes-permission-v1-forward-candidate.sql',
    'supabase/release/sermon-notes-v1-forward-candidate.sql'
  ]) {
    await db.exec(read(path).toString('utf8'));
  }

  const owner = randomUUID();
  const staff = randomUUID();
  const outsider = randomUUID();
  const sowgoStaff = randomUUID();
  const unverified = randomUUID();
  for (const [user, isVerified] of [[owner, true], [staff, true], [outsider, true], [sowgoStaff, true], [unverified, false]]) {
    await db.query('insert into auth.users(id,email,email_confirmed_at) values ($1,$2,$3)',
      [user, `${user}@example.test`, isVerified ? new Date() : null]);
  }
  for (const [user, organization] of [[owner, 'champion-life'], [staff, 'champion-life'], [unverified, 'champion-life'], [sowgoStaff, 'sowgo']]) {
    await db.query(`insert into public.organization_staff_directory(organization_id,user_id,display_name)
      select id,$1,'Synthetic operator' from public.organizations where slug=$2`, [user, organization]);
    if (user !== owner) {
      await db.query(`insert into public.organization_staff_permissions(organization_id,user_id,permission)
        select id,$1,'sermon_notes.manage' from public.organizations where slug=$2`, [user, organization]);
    }
  }
  await db.query(`insert into public.organization_staff_permissions(organization_id,user_id,permission)
    select id,$1,'staff.manage' from public.organizations where slug='champion-life'`, [owner]);
  const provisionOwner = user => {
    assert.match(user, /^[a-f\d-]{36}$/);
    return db.exec(read('supabase/release/sermon-notes-provision-owner.sql').toString('utf8')
      .replace('\\set ON_ERROR_STOP on\n', '').replace(":'owner_user_id'", `'${user}'`));
  };

  // This local PostgREST substitute invokes the real functions as their actual database roles.
  function sqlRpc(name, parameters = {}, role = 'anon', user = null) {
    const inputs = rpcInputs[name];
    assert.ok(inputs, `unexpected RPC: ${name}`);
    assert.deepEqual(Object.keys(parameters).sort(), [...inputs].sort());
    assert.ok(['anon', 'authenticated', 'service_role'].includes(role));
    return db.transaction(async tx => {
      await tx.query("select set_config('request.jwt.claim.sub', $1, true)", [user || '']);
      await tx.exec(`set local role ${role}`);
      const placeholders = inputs.map((_, index) => `$${index + 1}`).join(',');
      const { rows } = await tx.query(`select public.${name}(${placeholders}) as result`, inputs.map(key => parameters[key]));
      return rows[0].result;
    });
  }

  const seed = {
    p_current_slug: 'rich-refreshed-blessed-part-three',
    p_entries: [
      seedEntry('light-be-part-one', '2026-11-15', 'sunday', 'Light Be — Part One'),
      seedEntry('wednesday-2026-11-18-service-notes', '2026-11-18', 'wednesday', 'Rich, Refreshed, Blessed — Part Two'),
      seedEntry('light-be-part-two', '2026-11-22', 'sunday', 'Light Be — Part Two', legacySunday),
      seedEntry('rich-refreshed-blessed-part-three', '2026-12-02', 'wednesday', 'Rich, Refreshed, Blessed — Part Three', legacyWednesday)
    ]
  };

  const handler = createSermonNotesHandler({
    env: previewEnv,
    targets: previewTargets,
    fetcher: async (address, init) => {
      const request = new Request(address, init);
      const url = new URL(request.url);
      assert.equal(url.origin, project, 'public handler uses the isolated configured project');
      assert.equal(request.headers.get('apikey'), publishableKey);
      assert.equal(request.method, 'POST');
      const name = url.pathname.match(/^\/rest\/v1\/rpc\/(sermon_notes_catalog|sermon_notes_booklet)$/)?.[1];
      assert.ok(name, `unexpected public read: ${url.pathname}`);
      return Response.json(await sqlRpc(name, await request.json()));
    }
  });

  const get = path => handler(new Request(origin + path));
  async function catalog() {
    const response = await get('/api/sermon-notes/catalog');
    assert.equal(response.status, 200);
    assert.match(response.headers.get('Cache-Control'), /no-store/);
    return response.json();
  }

  async function booklet(path, bytes) {
    const response = await get(path);
    assert.equal(response.status, 200);
    assert.match(response.headers.get('Content-Type'), /^text\/html\b/i);
    assert.match(response.headers.get('Content-Security-Policy'), /(?:^|;)\s*sandbox allow-scripts\b/);
    assert.doesNotMatch(response.headers.get('Content-Security-Policy'), /allow-same-origin/);
    const served = Buffer.from(await response.arrayBuffer());
    assert.equal(sha256(served), sha256(bytes));
    assert.deepEqual(served, bytes);
  }

  function page(user) {
    const dom = new JSDOM(read('staff-sermon-notes.html').toString(), { url: `${origin}/staff-sermon-notes.html`, runScripts: 'outside-only' });
    const w = dom.window;
    const person = user && { id: user };
    const calls = [];
    w.ChampionLifeAuth = {
      getUser: async () => person,
      getSession: async () => person && { user: person },
      client: {
        auth: { onAuthStateChange() {} },
        async rpc(name, args) {
          calls.push({ name, args });
          try {
            const data = await sqlRpc(name, args, 'authenticated', user);
            return { data, error: null, status: 200 };
          } catch (error) {
            return { data: null, error, status: error.code === '42501' ? 403 : 400 };
          }
        }
      }
    };
    w.eval(read('assets/js/staff-sermon-notes.js').toString());
    t.after(() => w.close());
    const status = w.document.getElementById('sermon-notes-status');
    const mount = w.document.getElementById('sermon-notes-intake');
    return { w, calls, status, mount };
  }

  async function submit(page, { serviceDate, serviceType, title, html = '', file }) {
    const { w, mount, status } = page;
    const form = await untilReady(() => mount.querySelector('form'), status.textContent);
    const fields = form.elements;
    for (const [name, value] of Object.entries({ serviceDate, serviceType, title })) {
      fields[name].value = value;
      fields[name].dispatchEvent(new w.Event(name === 'serviceType' ? 'change' : 'input', { bubbles: true }));
    }
    if (html) {
      const event = new w.Event('paste', { bubbles: true });
      Object.defineProperty(event, 'clipboardData', { value: { getData: () => html } });
      fields.notes.dispatchEvent(event);
      fields.notes.value = html;
      fields.notes.dispatchEvent(new w.Event('input', { bubbles: true }));
    }
    Object.defineProperty(fields.notesFile, 'files', {
      value: file ? [new w.File([file], 'pastor-notes.txt', { type: 'text/plain' })] : [], configurable: true
    });
    assert.equal(form.querySelectorAll('button[type="submit"]').length, 1);
    form.requestSubmit();
    await untilReady(() => status.textContent.includes('Published.'), `Publication did not succeed: ${status.textContent}`);
  }

  await t.test('the original catalog is seeded in the isolated target without granting seed or publish rights to visitors', async () => {
    assert.deepEqual(await catalog(), { current: null, archive: [] });
    assert.equal(await sqlRpc('sermon_notes_can_manage', {}, 'authenticated', owner), false);
    await provisionOwner(owner);
    await provisionOwner(owner);
    assert.equal(await sqlRpc('sermon_notes_can_manage', {}, 'authenticated', owner), true);
    await assert.rejects(() => sqlRpc('sermon_notes_seed', seed, 'authenticated', owner), { code: '42501' });
    const anonymous = page(null);
    await untilReady(() => anonymous.mount.querySelector('a[href*="discipleship-login"]'), 'missing sign-in prompt');
    assert.equal(anonymous.mount.querySelector('form'), null);
    assert.equal(anonymous.calls.length, 0);
    const ordinary = page(outsider);
    await untilReady(() => ordinary.status.textContent.includes('management access is required'), 'missing permission denial');
    assert.equal(ordinary.mount.querySelector('form'), null);
    await assert.rejects(() => sqlRpc('sermon_notes_publish', publishArgs()), { code: '42501' });
    for (const user of [outsider, sowgoStaff, unverified]) {
      assert.equal(await sqlRpc('sermon_notes_can_manage', {}, 'authenticated', user), false);
      await assert.rejects(() => sqlRpc('sermon_notes_publish', publishArgs(), 'authenticated', user), { code: '42501' });
    }
    await sqlRpc('sermon_notes_seed', seed, 'service_role');
    const initial = await catalog();
    assert.equal(initial.current.slug, seed.p_current_slug);
    assert.deepEqual(initial.archive.map(entry => entry.slug), ['light-be-part-two', 'wednesday-2026-11-18-service-notes', 'light-be-part-one']);
    await booklet(initial.current.href, legacyWednesday);
  });

  const ownerPage = page(owner);
  const staffPage = page(staff);
  let firstPublish;
  await t.test('clipboard HTML becomes current and rolls prior current into the archive immediately', async () => {
    const form = await untilReady(() => ownerPage.mount.querySelector('form'), 'missing owner form');
    assert.equal(form.elements.speaker.value, speaker);
    assert.match(form.elements.serviceDate.value, /^\d{4}-\d{2}-\d{2}$/);
    assert.deepEqual([...form.elements.serviceType.options].map(option => option.value), ['sunday', 'wednesday']);
    await submit(ownerPage, { serviceDate: '2026-12-06', serviceType: 'sunday', title: 'Grace — Sunday', html: paste });
    firstPublish = ownerPage.calls.find(call => call.name === 'sermon_notes_publish').args;
    assert.deepEqual(Buffer.from(firstPublish.p_booklet_base64, 'base64'), Buffer.from(paste));
    const state = await catalog();
    assert.equal(state.current.title, 'Grace — Sunday');
    assert.equal(state.current.serviceDate, '2026-12-06');
    assert.equal(state.current.speaker, speaker);
    assert.equal(state.archive[0].slug, seed.p_current_slug);
    assert.ok(state.archive.some(entry => entry.slug === 'light-be-part-two'));
    await booklet(state.current.href, Buffer.from(paste));
    await booklet(state.current.href.replace(/\/(?:index\.html)?$/, '/index.html'), Buffer.from(paste));
  });

  await t.test('TXT upload preserves the BOM, embedded artwork and exact bytes and retry does not restore old current', async () => {
    await submit(staffPage, { serviceDate: '2026-12-09', serviceType: 'wednesday', title: 'Fictional upload', file: upload });
    const current = (await catalog()).current;
    assert.equal(current.title, 'Fictional upload');
    assert.equal(current.serviceType, 'wednesday');
    await booklet(current.href, upload);
    await sqlRpc('sermon_notes_publish', firstPublish, 'authenticated', owner);
    assert.equal((await catalog()).current.slug, current.slug);
    await sqlRpc('sermon_notes_seed', seed, 'service_role');
    assert.equal((await catalog()).current.slug, current.slug);
  });

  await t.test('a seventh archived Sunday leaves oldest Sunday stored and Wednesday listing untouched', async () => {
    for (const serviceDate of ['2026-12-13', '2026-12-20', '2026-12-27', '2027-01-03']) {
      await sqlRpc('sermon_notes_publish', publishArgs({ p_service_date: serviceDate }), 'authenticated', staff);
    }
    const before = await catalog();
    const ofType = (state, type) => state.archive.filter(entry => entry.serviceType === type);
    assert.equal(ofType(before, 'sunday').length, 6);
    const oldest = ofType(before, 'sunday').at(-1);
    assert.equal(oldest.slug, 'light-be-part-one');
    assert.equal(ofType(before, 'wednesday').length, 3);
    await submit(staffPage, { serviceDate: '2027-01-10', serviceType: 'sunday', title: 'Seventh archived Sunday', html: paste });
    const after = await catalog();
    assert.equal(after.current.title, 'Seventh archived Sunday');
    assert.equal(ofType(after, 'sunday').length, 6);
    assert.equal(ofType(after, 'sunday')[0].slug, before.current.slug);
    assert.equal(ofType(after, 'sunday').at(-1).slug, 'light-be-part-two');
    assert.deepEqual(ofType(after, 'wednesday'), ofType(before, 'wednesday'));
    assert.ok(!after.archive.some(entry => entry.slug === oldest.slug));
    await booklet(oldest.href, fixtureBytes);
    assert.equal((await get('/booklets/missing-booklet/')).status, 404);
  });
});
