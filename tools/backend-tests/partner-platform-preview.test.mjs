import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { PGlite } from '@electric-sql/pglite';
import { migrationOrder } from './migration-order.mjs';
import { createPartnerPreviewHandler } from '../partner-platform-preview/server.mjs';

const root = new URL('../../', import.meta.url);
const id = n => `40000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

test('Partner Platform preview on the existing authorization schema', async t => {
  const db = new PGlite();
  t.after(() => db.close());
  const run = async path => db.exec(await readFile(new URL(path, root), 'utf8'));
  const query = (sql, params) => db.query(sql, params);

  await run('tools/backend-tests/fixtures/supabase-test-bootstrap.sql');
  await run('supabase/bootstrap/automatic-rls.sql');
  for (const file of migrationOrder) await run('supabase/migrations/' + file);
  await run('tools/partner-platform-preview/install.sql');
  await db.exec(`
    create schema storage;
    create table storage.buckets(id text primary key, name text, public boolean);
    create table storage.objects(bucket_id text references storage.buckets(id), name text);
    grant usage on schema storage to anon, authenticated, service_role;
    grant select on storage.buckets, storage.objects to anon, authenticated, service_role;
    alter table storage.buckets enable row level security;
    alter table storage.objects enable row level security;
    create policy synthetic_permissive_list on storage.buckets for select using (true);
    create policy synthetic_permissive_read on storage.objects for select using (true);
  `);
  await run('tools/partner-platform-preview/storage.sql');

  // Seed only synthetic records. Existing write guards remain installed for the checks.
  await db.exec(`
    alter table organization_people disable trigger user;
    alter table organization_departments disable trigger user;
    alter table organization_tags disable trigger user;
    alter table organization_person_tags disable trigger user;
    alter table portal_resources disable trigger user;
  `);
  for (const [tenant, base] of [['fixture-a', 100], ['fixture-b', 200]]) {
    const org = id(base);
    await query("insert into organizations(id, slug, name, kind) values ($1, $2, $2, 'church')", [org, tenant]);
    await query('insert into organization_departments(id, organization_id, name) values ($1, $2, $3)', [id(base + 1), org, 'Fixture department']);
    await query('insert into organization_tags(id, organization_id, department_id, name) values ($1, $2, $3, $4)', [id(base + 2), org, id(base + 1), 'Partner']);
    await query("insert into portal_areas(id, organization_id, area_key, title, organization_label) values ($1, $2, 'partner_platform', $3, $3), ($4, $2, $5, 'Legacy participant area', $3)", [id(base + 3), org, tenant === 'fixture-a' ? 'Circle A' : 'Support Network B', id(base + 4), base === 100 ? 'church_member' : 'sowgo_partner']);
    await query('insert into portal_tag_rules(organization_id, area_id, tag_id, enabled) values ($1, $2, $4, true), ($1, $3, $4, true)', [org, id(base + 3), id(base + 4), id(base + 2)]);
    await query(`insert into portal_resources(organization_id, area_id, title, body, status)
      values ($1, $2, $4, 'Example body', 'published'),
      ($1, $2, 'Draft resource', 'Hidden', 'draft'),
      ($1, $3, 'Legacy resource', 'Example body', 'published')`,
    [org, id(base + 3), id(base + 4), tenant + ' published']);
    for (const [offset, kind, status] of [
      [50, 'pdf', 'published'], [51, 'video', 'draft'], [52, 'live', 'published'],
      [53, 'course', 'published'], [54, 'registration', 'published'], [55, 'registration', 'draft']
    ]) {
      await query(`insert into portal_resources(id, organization_id, area_id, title, body, status, partner_kind)
        values ($1, $2, $3, $4, $5, $6, $7)`,
      [id(base + offset), org, id(base + 3), tenant + ' ' + kind, 'Content from ' + tenant, status, kind]);
    }
  }

  for (const [actor, base, role, tagged, listed, verified] of [
    [1, 100, 'guest', true, true, true],
    [2, 100, 'member', false, false, true],
    [3, 200, 'partner', true, true, true],
    [4, 100, 'guest', true, false, true],
    [5, 100, 'member', true, false, true],
    [6, 100, 'partner', true, false, false],
    [7, 100, 'staff', false, false, true]
  ]) {
    const user = id(actor);
    const person = id(base + 10 + actor);
    const org = id(base);
    await query('insert into auth.users(id, email, email_confirmed_at) values ($1, $2, case when $3 then now() end)', [user, `fixture-${actor}@example.test`, verified]);
    await query('insert into private.people(id) values ($1)', [person]);
    await query("insert into organization_people(id, organization_id, first_name, last_name, email, user_id, human_id) values ($1, $2, $3, 'Fixture', 'private@example.test', $4, $1)", [person, org, `Person ${actor}`, user]);
    await query("insert into portal_account_links(organization_id, person_id, user_id, verification_note) values ($1, $2, $3, 'Synthetic verified fixture')", [org, person, user]);
    await query('insert into person_organization_relationships(organization_id, person_id, relationship) values ($1, $2, $3)', [org, person, role]);
    if (tagged) await query('insert into organization_person_tags(organization_id, person_id, tag_id) values ($1, $2, $3)', [org, person, id(base + 2)]);
    if (listed) await query('insert into private.partner_platform_directory(organization_id, person_id) values ($1, $2)', [org, person]);
  }

  await query(`insert into private.partner_course_lessons(organization_id, course_id, position, title, body)
    values ($1, $2, 1, 'Welcome A', 'Private lesson A'), ($3, $4, 1, 'Welcome B', 'Private lesson B')`,
  [id(100), id(153), id(200), id(253)]);
  // Same confirmed B account has a valid A link, but no A tag assignment.
  await query('insert into private.people(id) values ($1)', [id(123)]);
  await query("insert into organization_people(id, organization_id, first_name, last_name, human_id) values ($1, $2, 'Cross-linked', 'Fixture', $1)", [id(123), id(100)]);
  await query("insert into portal_account_links(organization_id, person_id, user_id, verification_note) values ($1, $2, $3, 'Synthetic dual tenant fixture')", [id(100), id(123), id(3)]);
  await query("insert into organization_staff_directory(organization_id, user_id, person_id, display_name) values ($1, $2, $3, 'Fixture staff')", [id(100), id(7), id(117)]);
  await query("insert into organization_staff_permissions(organization_id, user_id, permission) select $1, $2, unnest(array['people.read','tags.read','tags.manage','portal.manage','staff.manage'])", [id(100), id(7)]);
  await query("insert into storage.objects(bucket_id, name) values ('partner-platform-preview-private', $1), ('partner-platform-preview-private', $2)",
    [id(100) + '/' + id(150) + '/document.pdf', id(100) + '/' + id(151) + '/video.mp4']);

  await db.exec(`
    alter table organization_people enable trigger user;
    alter table organization_departments enable trigger user;
    alter table organization_tags enable trigger user;
    alter table organization_person_tags enable trigger user;
    alter table portal_resources enable trigger user;
  `);

  async function as(actor, role = 'authenticated') {
    await db.exec('reset role');
    await query("select set_config('request.jwt.claim.sub', $1, false)", [actor ? id(actor) : '']);
    await db.exec('set role ' + role);
  }
  // Serialize calls that share this disposable connection's SQL role and claims.
  let queued = Promise.resolve();
  function withActor(actor, operation) {
    const result = queued.then(async () => {
      await as(actor);
      return operation();
    });
    queued = result.catch(() => {});
    return result;
  }
  async function read(tenant) {
    return (await query('select public.read_partner_platform($1) as result', [tenant])).rows[0].result;
  }
  async function resourceTitles(area) {
    return (await query('select title from portal_resources where area_id = $1', [area])).rows.map(row => row.title);
  }

  const buffer = name => readFile(new URL('fixtures/partner-preview/' + name, import.meta.url));
  const [pdf, video, ts] = await Promise.all(['fixture.pdf', 'fixture.mp4', 'segment-1.ts'].map(buffer));
  const playlist = '#EXTM3U\n#EXT-X-TARGETDURATION:2\n#EXT-X-MEDIA-SEQUENCE:1\n#EXTINF:1,\nsegment-1.ts\n';
  const assetBytes = new Map([
    [id(100) + '/' + id(150) + '/document.pdf', pdf],
    [id(200) + '/' + id(250) + '/document.pdf', pdf],
    [id(100) + '/' + id(151) + '/video.mp4', video],
    [id(100) + '/' + id(152) + '/stream.m3u8', playlist],
    [id(100) + '/' + id(152) + '/segment-1.ts', ts]
  ]);
  const gateway = createPartnerPreviewHandler({
    backend: 'http://synthetic.invalid',
    publishableKey: 'fixture-browser-key',
    storageKey: 'fixture-service-key',
    // Auth and Storage transport stubs surround real SQL decisions and the real HTTP handler.
    request: async (url, opts) => {
      if (url.endsWith('/rest/v1/rpc/partner_platform_asset')) {
        assert.equal(opts.headers.apikey, 'fixture-browser-key');
        const actor = Number(opts.headers.authorization.replace('Bearer fixture-', ''));
        if (![1, 2, 3, 4, 5, 6, 7].includes(actor)) return new Response(null, { status: 401 });
        const { p_tenant, p_resource, p_file } = JSON.parse(opts.body);
        return withActor(actor, async () => {
          const result = await query('select public.partner_platform_asset($1, $2, $3) as result', [p_tenant, p_resource, p_file]);
          return Response.json(result.rows[0].result);
        });
      }
      assert.equal(opts.headers.authorization, 'Bearer fixture-service-key');
      const key = url.split('/partner-platform-preview-private/')[1];
      const bytes = assetBytes.get(key);
      if (!bytes) return new Response(null, { status: 404 });
      if (opts.headers.Range && Buffer.isBuffer(bytes)) {
        assert.equal(opts.headers.Range, 'bytes=0-15');
        return new Response(bytes.subarray(0, 16), {
          status: 206, headers: { 'Content-Range': 'bytes 0-15/' + bytes.length }
        });
      }
      return new Response(bytes);
    }
  });
  const server = createServer(gateway);
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise(resolve => server.close(resolve)));
  const local = 'http://127.0.0.1:' + server.address().port;
  const path = (tenant, resource, file) => '/api/partner-content/' + tenant + '/' + id(resource) + '/' + file;
  const file = (url, actor, headers = {}) => fetch(local + url, { headers: {
    ...(actor ? { Authorization: 'Bearer fixture-' + actor } : {}), ...headers
  } });
  const digest = buffer => createHash('sha256').update(buffer).digest('hex');
  const register = async (tenant, resource) =>
    (await query('select public.register_partner_event($1, $2) as result', [tenant, id(resource)])).rows[0].result;
  const course = async (tenant, resource) =>
    (await query('select public.read_partner_course($1, $2) as result', [tenant, id(resource)])).rows[0].result;
  const knownPdf = path('fixture-a', 150, 'document.pdf');

  await t.test('PP08 local: bucket and exact object hidden, with service-role controls', async () => {
    await as(null, 'anon');
    assert.deepEqual((await query('select id from storage.buckets')).rows, []);
    assert.deepEqual((await query('select name from storage.objects')).rows, []);
    assert.equal((await file(knownPdf)).status, 401);
    await assert.rejects(read('fixture-a'), { code: '42501' });
    await as(1);
    assert.deepEqual((await query('select name from storage.objects')).rows, []);
    await as(null, 'service_role');
    assert.deepEqual((await query('select public from storage.buckets')).rows, [{ public: false }]);
    assert.deepEqual((await query('select name from storage.objects order by name')).rows, [
      { name: id(100) + '/' + id(150) + '/document.pdf' },
      { name: id(100) + '/' + id(151) + '/video.mp4' }
    ]);
    assert.equal((await file(knownPdf, 1)).status, 200);
  });
  await t.test('PP09 local: configured tag admits a verified guest designee on the actual RPC', async () => {
    await as(1);
    const portal = await read('fixture-a');
    assert.equal(portal.title, 'Circle A');
    assert.deepEqual(portal.directory, ['Person 1 Fixture']);
    assert.ok(portal.resources.some(resource => resource.id === id(150) && resource.kind === 'pdf'));
    assert.ok(portal.resources.every(resource => !resource.title.includes('fixture-b')));
    await assert.rejects(query('select * from private.partner_platform_directory'), { code: '42501' });
    await as(6);
    assert.equal(await read('fixture-a'), null);
  });
  await t.test('PP10 local: untagged verified participant denied where tagged control succeeds', async () => {
    await as(1);
    assert.ok(await read('fixture-a'));
    await as(2);
    assert.equal(await read('fixture-a'), null);
    assert.deepEqual(await resourceTitles(id(103)), []);
    assert.equal((await file(knownPdf, 2)).status, 404);
  });
  await t.test('PP11 local: same-name tags and dual links do not cross tenants', async () => {
    await as(3);
    assert.equal((await read('fixture-b')).title, 'Support Network B');
    assert.deepEqual(await resourceTitles(id(204)), ['Legacy resource']);
    assert.equal(await read('fixture-a'), null);
    assert.deepEqual(await resourceTitles(id(103)), []);
    assert.equal((await file(path('fixture-b', 250, 'document.pdf'), 3)).status, 200);
    assert.equal((await file(knownPdf, 3)).status, 404);
    await as(1);
    assert.equal(await read('fixture-b'), null);
    assert.equal((await file(path('fixture-b', 250, 'document.pdf'), 1)).status, 404);
  });
  await t.test('PP12 local: untagged staff can manage local drafts but cannot use participant endpoints', async () => {
    await as(7);
    assert.ok((await resourceTitles(id(103))).includes('Draft resource'));
    assert.equal(await read('fixture-a'), null);
    assert.equal((await file(knownPdf, 7)).status, 404);
  });
  await t.test('PP13 local: authorized PDF bytes match; copied and direct Storage URLs stay private', async () => {
    const response = await file(knownPdf, 1);
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('content-type'), 'application/pdf');
    assert.equal(response.headers.get('cache-control'), 'private, no-store');
    assert.equal(digest(Buffer.from(await response.arrayBuffer())), 'c25b0f5e7b844361ecb551d7b5c6800656ac03b0ce7d522b38c24df14c3517d9');
    assert.equal((await file(knownPdf + '?token=fixture-1')).status, 401);
    assert.equal((await file('/storage/v1/object/public/partner-platform-preview-private/' + id(100) + '/' + id(150) + '/document.pdf', 1)).status, 404);
    assert.equal((await file('/storage/v1/object/sign/partner-platform-preview-private/' + id(100) + '/' + id(150) + '/document.pdf', 1)).status, 404);
  });
  await t.test('PP14 local: tag assignment removal revokes the same token and previously used URL', async () => {
    assert.equal((await file(knownPdf, 1)).status, 200);
    await as(7);
    const setTag = active => query('update organization_person_tags set active=$1 where person_id=$2 and tag_id=$3 returning id', [active, id(111), id(102)]);
    assert.equal((await setTag(false)).rows.length, 1);
    assert.equal((await file(knownPdf, 1)).status, 404);
    assert.equal(await read('fixture-a'), null);
    await as(7);
    assert.equal((await setTag(true)).rows.length, 1);
    assert.equal((await file(knownPdf, 1)).status, 200);
  });
  await t.test('PP15 local: account link revocation and cross-person substitution', async () => {
    await as(1);
    assert.ok(await read('fixture-a'));
    const setLink = (person, email, active, revision) =>
      query("select public.set_portal_account_link($1,$2,$3,$4,'Synthetic test account link',$5)", [id(100), id(person), email, active, revision]);
    await assert.rejects(setLink(115, null, true, 1), { code: '42501' });
    await as(7);
    await setLink(111, null, false, 1);
    assert.equal((await file(knownPdf, 1)).status, 404);
    assert.equal(await read('fixture-a'), null);
    await as(7);
    await assert.rejects(setLink(111, 'fixture-5@example.test', true, 2), { code: '22023' });
    await setLink(111, null, true, 2);
    assert.equal((await file(knownPdf, 1)).status, 200);
  });
  await t.test('PP16 local: scoped management publishes video, live segments and course stay tenant-bound', async () => {
    const videoUrl = path('fixture-a', 151, 'video.mp4');
    assert.equal((await file(videoUrl, 1)).status, 404);
    const publish = resource => query("update portal_resources set status='published' where id=$1 returning id", [id(resource)]);
    await assert.equal((await publish(151)).rows.length, 0);
    await as(7);
    assert.equal((await publish(251)).rows.length, 0);
    assert.equal((await publish(151)).rows.length, 1);
    const response = await file(videoUrl, 1);
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('content-type'), 'video/mp4');
    assert.equal(digest(Buffer.from(await response.arrayBuffer())), 'ef19647744e02a7d4c3d2d51e0856d6c3c2dab507678a3ba1ecc03c6b936d8e4');
    assert.equal((await file(videoUrl, 1, { Range: 'bytes=0-15' })).status, 206);
    const live = await file(path('fixture-a', 152, 'stream.m3u8'), 1);
    assert.equal(live.status, 200);
    assert.equal(await live.text(), playlist);
    const segment = await file(path('fixture-a', 152, 'segment-1.ts'), 1);
    assert.equal(digest(Buffer.from(await segment.arrayBuffer())), 'e9ca0c803729243a0eba900bf7bd7898207621c084be9b65a66c1b679ee6154d');
    assert.equal((await file(path('fixture-a', 152, 'segment-1.ts'), 3)).status, 404);
    assert.equal((await file(path('fixture-b', 152, 'stream.m3u8'), 1)).status, 404);
    await as(1);
    assert.deepEqual(await course('fixture-a', 153), [{ title: 'Welcome A', body: 'Private lesson A' }]);
    assert.equal(await course('fixture-a', 253), null);
    assert.equal(await course('fixture-b', 253), null);
    assert.ok(!(await read('fixture-a')).resources.some(resource => resource.body.includes('Private lesson')));
    await as(3);
    assert.deepEqual(await course('fixture-b', 253), [{ title: 'Welcome B', body: 'Private lesson B' }]);
    await as(7);
    assert.equal(await course('fixture-a', 153), null);
  });
  await t.test('PP17 local: register an existing linked Person once; no Auth accounts created', async () => {
    await db.exec('reset role');
    const countAuth = () => query('select count(*) from auth.users');
    const before = (await countAuth()).rows;
    await as(2);
    assert.equal(await register('fixture-a', 154), false);
    await as(1);
    assert.equal(await register('fixture-b', 254), false);
    assert.equal(await register('fixture-a', 155), false);
    assert.equal(await register('fixture-a', 154), true);
    assert.equal(await register('fixture-a', 154), true);
    await db.exec('reset role');
    assert.deepEqual((await countAuth()).rows, before);
    assert.deepEqual((await query('select organization_id, event_id, person_id from private.partner_event_registrations')).rows,
      [{ organization_id: id(100), event_id: id(154), person_id: id(111) }]);
  });
  const browserExe = process.env.PARTNER_TEST_CHROMIUM;
  const hlsFile = process.env.PARTNER_TEST_HLS;
  await t.test('local Chromium: preview opens PDF, MP4 and HLS, loads course and registers', {
    skip: !browserExe || !hlsFile
  }, async () => {
    const { chromium } = await import('playwright');
    const browser = await chromium.launch({ executablePath: browserExe, headless: true });
    try {
      const page = await browser.newPage();
      // The browser uses the real preview and HTTP gateway. The token and SDK
      // here stand in for GoTrue, and requests still execute the fixture SQL.
      await page.exposeFunction('fixturePartnerRpc', (name, args) => withActor(1, async () => {
        if (name === 'read_partner_platform') return { data: await read(args.p_tenant) };
        if (name === 'read_partner_course') {
          assert.equal(args.p_resource, id(153));
          return { data: await course(args.p_tenant, 153) };
        }
        if (name === 'register_partner_event') {
          assert.equal(args.p_resource, id(154));
          return { data: await register(args.p_tenant, 154) };
        }
        throw new Error('Unexpected RPC: ' + name);
      }));
      await page.addInitScript(() => {
        window.supabase = { createClient: () => ({
          auth: {
            getSession: async () => ({
              data: { session: { access_token: 'fixture-1', user: { id: 'fixture-1' } } }
            }),
            onAuthStateChange() {}
          },
          rpc: (name, args) => window.fixturePartnerRpc(name, args)
        }) };
      });
      await page.route('https://cdn.jsdelivr.net/npm/@supabase/**', route => route.abort());
      await page.route('https://cdn.jsdelivr.net/npm/hls.js@1.6.13/**', route =>
        route.fulfill({ path: hlsFile, contentType: 'text/javascript' }));
      await page.goto(local + '/tools/partner-platform-preview/?tenant=fixture-a');
      await page.getByRole('heading', { name: 'Circle A' }).waitFor();
      await page.getByRole('button', { name: 'Load PDF' }).click();
      await page.getByRole('link', { name: 'Download PDF' }).waitFor();
      await page.getByRole('button', { name: 'Load video' }).click();
      await page.waitForFunction(() => document.querySelector('video[src^="blob:"]')?.readyState >= 1);
      const segmentUrl = path('fixture-a', 152, 'segment-1.ts');
      const segment = page.waitForResponse(r => r.url().endsWith(segmentUrl) && r.status() === 200);
      await page.getByRole('button', { name: 'Watch live' }).click();
      await segment;
      await page.waitForFunction(() => document.querySelectorAll('video')[1]?.readyState >= 1, null, { timeout: 8_000 });
      await page.getByRole('button', { name: 'Open course' }).click();
      await page.getByText('Private lesson A', { exact: true }).waitFor();
      await page.getByRole('button', { name: 'Register', exact: true }).click();
      await page.getByText('Registration recorded.', { exact: true }).waitFor();
    } finally {
      await browser.close();
      await queued;
    }
  });
  await t.test('PP18 local: tenant designation and explicit tag policy; financial workflows inactive', async () => {
    await as(1);
    assert.equal((await read('fixture-a')).title, 'Circle A');
    const rename = async (tenant, title) =>
      (await query('select public.set_partner_platform_designation($1,$2) as result', [tenant, title])).rows[0].result;
    assert.equal(await rename('fixture-a', 'Unauthorized label'), false);
    await as(7);
    assert.equal(await rename('fixture-b', 'Wrong tenant'), false);
    assert.equal(await rename('fixture-a', '  '), false);
    assert.equal(await rename('fixture-a', 'Community Circle A'), true);
    await as(1);
    assert.equal((await read('fixture-a')).title, 'Community Circle A');
    await as(3);
    assert.equal((await read('fixture-b')).title, 'Support Network B');
    await db.exec('reset role');
    assert.deepEqual((await query('select distinct workflow_enabled from organization_tags where id in ($1,$2)', [id(102), id(202)])).rows, [{ workflow_enabled: false }]);
    assert.equal((await query('select id from tag_workflow_runs where organization_id in ($1,$2)', [id(100), id(200)])).rows.length, 0);
    await as(7);
    await query('select public.set_portal_tag_rule($1,$2,$3,false,1)', [id(100), id(103), id(102)]);
    await as(1);
    assert.equal(await read('fixture-a'), null);
    assert.deepEqual(await resourceTitles(id(104)), ['Legacy resource']);
    await as(3);
    assert.ok(await read('fixture-b'));
  });
});
