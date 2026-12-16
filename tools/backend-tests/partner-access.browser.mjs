// The only database is in-memory PostgreSQL. Auth identities are synthetic.
// Build first with CONTEXT=deploy-preview node tools/site-build/build.mjs.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { chromium } from 'playwright';
import { nmiMigrationOrder } from './migration-order.mjs';

const root = new URL('../../', import.meta.url);
const read = file => readFileSync(new URL(file, root), 'utf8');
const preview = process.env.PARTNER_PREVIEW_ORIGIN;
if (preview && !/^https:\/\/deploy-preview-\d+--championlifechurch\.netlify\.app$/.test(preview)) {
  throw Error('Use only an isolated Champion Life deploy preview');
}
const origin = preview || 'http://127.0.0.1:4177';
const evidence = process.env.EVIDENCE_DIR;
if (evidence) await mkdir(evidence, { recursive: true });
const target = 'memory://partner-proof';
console.log('Target', target, '· UI', preview || 'local dist');
const db = new PGlite(target);
const tenants = [
  { slug: 'champion-life', name: 'Champion Life Church', kind: 'church', brandColor: '#c8a54b' },
  ...JSON.parse(read('config/platform/tenant-preview-sites.json')),
  // Test-only fourth tenant. The accent matches the published site, not a live grant.
  { slug: 'dustin-courageous', name: 'Dustin Courageous', kind: 'ministry', brandColor: '#c81e1e' },
].map(site => ({ ...site, actor: randomUUID() }));
const admin = randomUUID();

async function readOnly(actor, sql, params = []) {
  return db.transaction(async tx => {
    await tx.exec('set transaction read only');
    assert.equal((await tx.query('show transaction_read_only')).rows[0].transaction_read_only, 'on');
    if (actor) {
      await tx.query("select set_config('request.jwt.claim.sub', $1, true)", [actor]);
      await tx.exec('set local role authenticated');
    }
    return (await tx.query(sql, params)).rows[0].value;
  });
}

async function seed() {
  assert.equal(await readOnly(null, 'select 1 as value'), 1);
  console.log('PASS transaction_read_only=on before reads. Changes restricted to disposable fixtures.');
  await db.exec(read('tools/backend-tests/fixtures/supabase-test-bootstrap.sql'));
  await db.exec(read('supabase/bootstrap/automatic-rls.sql'));
  for (const file of nmiMigrationOrder) await db.exec(read('supabase/migrations/' + file));
  for (const actor of [admin, ...tenants.map(t => t.actor)]) {
    await db.query('insert into auth.users(id,email,email_confirmed_at) values ($1,$2,now())',
      [actor, actor + '@example.test']);
  }
  for (const t of tenants) {
    const row = async (sql, values) => (await db.query(sql, values)).rows[0].id;
    t.id = await row(`insert into public.organizations(slug,name,kind) values ($1,$2,$3)
        on conflict (slug) do update set name=excluded.name returning id`, [t.slug, t.name, t.kind]);
    if (t.brandColor) await db.query(`insert into private.tenant_configurations(organization_id,brand_color,giving_label)
        values ($1,$2,'Give')`, [t.id, t.brandColor]);
    await db.query(`insert into public.organization_staff_directory(organization_id,user_id,display_name)
        values ($1,$2,'Test Manager')`, [t.id, admin]);
    await db.query(`insert into public.organization_staff_permissions(organization_id,user_id,permission)
        select $1,$2,unnest(array['people.read','people.create','tags.read','tags.manage','portal.manage','staff.manage'])`,
      [t.id, admin]);
    await db.query("select set_config('request.jwt.claim.sub',$1,false)", [admin]);
    const dept = await row(`insert into public.organization_departments(organization_id,name)
        values ($1,'Participant Access') returning id`, [t.id]);
    t.tag = await row(`insert into public.organization_tags(organization_id,department_id,name)
        values ($1,$2,'Partner') returning id`, [t.id, dept]);
    await db.query(`insert into public.portal_tag_rules(organization_id,area_id,tag_id,enabled)
        select $1,id,$2,true from public.portal_areas where organization_id=$1 and area_key='partner_platform'`, [t.id, t.tag]);
    await db.query(`insert into public.courses(organization_id,slug,title,total_lessons)
        values ($1,$2,$3,1)`, [t.id, t.slug + '-proof', t.name + ' proof course']);
    for (const { actor } of tenants) {
      const person = await row(`insert into public.organization_people(organization_id,first_name,last_name,user_id)
        values ($1,'Partner','Fixture',$2) returning id`, [t.id, actor]);
      await db.query(`insert into public.portal_account_links(organization_id,person_id,user_id,verification_note)
        values ($1,$2,$3,'Synthetic linked account')`, [t.id, person, actor]);
      if (t.actor === actor) t.person = person;
    }
  }
  assert.equal(new Set(tenants.map(t => t.tag)).size, tenants.length);
}

async function grant(t, active) {
  await db.transaction(async tx => {
    await tx.query("select set_config('request.jwt.claim.sub',$1,true)", [admin]);
    await tx.exec('set local role authenticated');
    if (active) {
      await tx.query(`insert into public.organization_person_tags(organization_id,person_id,tag_id)
        values ($1,$2,$3) on conflict (person_id,tag_id) do update set active=true`, [t.id, t.person, t.tag]);
    } else {
      await tx.query(`update public.organization_person_tags set active=false
        where organization_id=$1 and person_id=$2 and tag_id=$3`, [t.id, t.person, t.tag]);
    }
  });
}

async function rpc(actor, name, args) {
  const calls = {
    serve_member_context: ['select public.serve_member_context() as value', []],
    family_hub: ['select public.family_hub($1) as value', [args?.p_organization]],
    partner_platform_context: ['select public.partner_platform_context() as value', []],
    partner_course_catalog: ['select public.partner_course_catalog($1) as value', [args?.p_org]],
  };
  assert(Object.hasOwn(calls, name));
  return { data: await readOnly(actor, ...calls[name]) };
}

function fixture(actor) {
  const session = { user: { id: actor } };
  window.ChampionLifeAuth = {
    getSession: async () => session,
    client: {
      auth: { onAuthStateChange(fn) { window.refreshAuth = () => fn('TOKEN_REFRESHED', session); } },
      rpc: window.testPartnerRpc,
    }
  };
}

async function check(browser, t) {
  const context = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 390, height: 844 } });
  await context.exposeFunction('testPartnerRpc', (name, args) => rpc(t.actor, name, args));
  await context.route('**/*', async route => {
    const req = route.request();
    const { origin: target, pathname } = new URL(req.url());
    if (req.method() !== 'GET' || target !== origin || pathname.startsWith('/.netlify/')) return route.abort();
    if (pathname === '/assets/js/champion-life-auth.js') {
      return route.fulfill({ contentType: 'application/javascript', body: '(' + fixture + ')(' + JSON.stringify(t.actor) + ');' });
    }
    if (pathname === '/assets/js/supabase-config.js') return route.fulfill({ contentType: 'application/javascript', body: '' });
    if (preview) return route.continue();
    return route.fulfill({ path: new URL('dist' + pathname, root).pathname });
  });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  const partner = origin + '/partner-platform.html';
  const menu = page.locator('[data-partner-navigation] a');
  const unavailable = page.getByRole('heading', { name: 'Page unavailable' });
  const course = page.getByRole('heading', { name: t.name + ' proof course' });
  const goto = async url => assert.equal((await page.goto(url)).status(), 200);
  const capture = async state => {
    if (evidence) await page.screenshot({ path: join(evidence, t.slug + '-' + state + '.png') });
  };
  try {
    await goto(origin + '/family-hub.html?organization=' + t.slug);
    await page.locator('#family-status').filter({ hasNotText: 'Checking your account' }).waitFor();
    assert.equal(await menu.count(), 0);
    await goto(partner);
    await unavailable.waitFor();
    assert.deepEqual((await rpc(t.actor, 'partner_platform_context')).data, []);
    await grant(t, true);
    await goto(origin + '/family-hub.html?organization=' + t.slug);
    await menu.waitFor();
    assert.equal(new URL(await menu.getAttribute('href'), origin).searchParams.get('organization'), t.id);
    await menu.click();
    await course.waitFor();
    assert.equal(await page.locator('.partner-tenant').innerText(), t.name);
    assert.equal(await page.title(), t.name + ' · Partner Platform');
    assert.equal(await page.locator('main').evaluate(el => getComputedStyle(el).getPropertyValue('--tenant-accent').trim()),
      t.brandColor || '#526e87');
    const header = page.locator('.partner-header');
    assert.equal(await header.getAttribute('data-tenant-slug'), t.slug);
    const marker = await page.locator('.partner-tenant').evaluate(el => getComputedStyle(el, '::before').backgroundImage);
    assert.equal(marker.includes('lockliel-powered-logo.webp'), t.slug === 'lockliel');
    if (t.slug === 'remnant-nation' || t.slug === 'lockliel') {
      assert.equal(t.brandColor, '#007bff');
      const colors = await header.evaluate(el => {
        const style = getComputedStyle(el);
        return [style.color, style.backgroundColor, style.borderBottomColor];
      });
      assert.deepEqual(colors, ['rgb(0, 0, 0)', 'rgb(255, 255, 255)', 'rgb(168, 169, 173)']);
    }
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    const links = await page.locator('.partner-header nav a').evaluateAll(anchors => anchors.map(a => a.href));
    assert.equal(links.length, 3);
    for (const href of links) assert.equal(new URL(href).searchParams.get('organization'), t.id);
    await capture('tagged');
    const visible = await page.locator('body').innerText();
    assert.deepEqual((await rpc(t.actor, 'partner_platform_context')).data.map(org => org.id), [t.id]);
    for (const foreign of tenants.filter(other => other !== t)) {
      assert(!visible.includes(foreign.name));
      assert.deepEqual((await rpc(t.actor, 'partner_course_catalog', { p_org: foreign.id })).data, []);
      await goto(origin + '/family-hub.html?organization=' + foreign.id);
      await page.locator('#family-status').filter({ hasNotText: 'Checking your account' }).waitFor();
      assert.equal(await menu.count(), 0);
      await goto(partner + '?organization=' + foreign.id);
      await unavailable.waitFor();
      assert.equal(await page.locator('.partner-tenant, .partner-section').count(), 0);
    }
    console.log('PASS', t.name, 'untagged → tagged, identity, color, mobile layout and three foreign denials');
    await goto(partner + '?organization=' + t.id);
    await course.waitFor();
    await grant(t, false);
    assert.deepEqual((await rpc(t.actor, 'partner_course_catalog', { p_org: t.id })).data, []);
    await page.evaluate(() => window.refreshAuth());
    await unavailable.waitFor({ timeout: 8000 });
    assert.equal(await course.count(), 0);
    await capture('revoked');
    await grant(t, true);
    await page.reload();
    await course.waitFor();
    assert.deepEqual(errors, []);
    console.log('PASS', t.name, 'revocation at session refresh, same-account restoration');
  } finally {
    await context.close();
  }
}

let browser;
try {
  await seed();
  const proxy = preview && (process.env.HTTPS_PROXY || process.env.https_proxy);
  browser = await chromium.launch({ executablePath: process.env.TEST_CHROMIUM_BIN, ...(proxy ? { proxy: { server: proxy } } : {}) });
  for (const tenant of tenants) await check(browser, tenant);
} finally {
  await browser?.close();
  await db.close();
}
