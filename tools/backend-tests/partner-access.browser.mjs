// The only database is in-memory PostgreSQL. Auth identities are synthetic.
// Build first with the isolated PR #242 deployment settings (see site-build.test.mjs).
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
if (preview && preview !== 'https://deploy-preview-242--championlifechurch.netlify.app') {
  throw Error('Use only the isolated Partner Platform deploy preview');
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
// Independent of both the database seed and the colors published in the HTML.
const expectedAccents = { 'remnant-nation': '#784434', lockliel: '#34564b' };
for (const [slug, hex] of Object.entries(expectedAccents)) {
  assert.equal(tenants.find(t => t.slug === slug)?.brandColor, hex);
}

async function verifyBuild(page) {
  assert.equal(new URL(page.url()).origin, origin);
  const html = page.locator('html');
  assert.deepEqual(JSON.parse(await html.getAttribute('data-partner-preview')), expectedAccents);
  if (preview && process.env.HEAD_SHA) {
    assert.equal(await html.getAttribute('data-partner-revision'), process.env.HEAD_SHA);
  }
}

async function verifyBorder(locator, edge, hex) {
  await locator.waitFor({ state: 'visible' });
  const color = await locator.evaluate((el, edge) => {
    const style = getComputedStyle(el);
    if (parseFloat(style[edge + 'Width']) > 0) return style[edge + 'Color'];
  }, edge);
  const rgb = hex.slice(1).match(/../g).map(pair => parseInt(pair, 16));
  assert.equal(color, 'rgb(' + rgb.join(', ') + ')', locator + ' ' + edge);
  return color;
}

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
    // Simulate stale data for both brands so only the deployed preview map can correct it.
    const storedColor = expectedAccents[t.slug] ? '#007bff' : t.brandColor;
    if (storedColor) await db.query(`insert into private.tenant_configurations(organization_id,brand_color,giving_label)
        values ($1,$2,'Give')`, [t.id, storedColor]);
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
  const session = actor ? { user: { id: actor } } : null;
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
  const accent = expectedAccents[t.slug];
  let actor = accent ? null : t.actor;
  await context.exposeFunction('testPartnerRpc', (name, args) => rpc(actor, name, args));
  await context.route('**/*', async route => {
    const req = route.request();
    const { origin: target, pathname } = new URL(req.url());
    if (req.method() !== 'GET' || target !== origin || pathname.startsWith('/.netlify/')) return route.abort();
    if (pathname === '/assets/js/champion-life-auth.js') {
      return route.fulfill({ contentType: 'application/javascript', body: '(' + fixture + ')(' + JSON.stringify(actor) + ');' });
    }
    if (pathname === '/assets/js/supabase-config.js') return route.fulfill({ contentType: 'application/javascript', body: '' });
    if (preview) return route.continue();
    const file = pathname === '/account/champion-life/sign-in' ? '/tenant-account-sign-in.html' : pathname;
    return route.fulfill({ path: new URL('dist' + file, root).pathname });
  });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  const partner = origin + '/partner-platform.html';
  const entry = '/tenants/' + t.slug + '/partner-platform.html';
  const header = page.locator('.partner-header');
  const menu = page.locator('[data-partner-navigation] a');
  const unavailable = page.getByRole('heading', { name: 'Page unavailable' });
  const course = page.getByRole('heading', { name: t.name + ' proof course' });
  const goto = async url => assert.equal((await page.goto(url)).status(), 200);
  const capture = async state => {
    if (evidence) await page.screenshot({ path: join(evidence, t.slug + '-' + state + '.png') });
  };
  const checkView = async view => {
    await verifyBuild(page);
    const params = new URL(page.url()).searchParams;
    assert.equal(params.get('organization'), t.id);
    assert.equal(params.get('view') ?? 'courses', view);
    assert.equal(await header.getAttribute('data-tenant-slug'), t.slug);
    const top = await verifyBorder(header, 'borderTop', accent);
    const underline = await verifyBorder(header.locator('nav [aria-current="page"]'), 'borderBottom', accent);
    console.log('PASS', t.name, view, accent, 'header', top, 'active tab', underline, page.url());
  };
  try {
    if (accent) {
      await page.goto(origin + entry, { waitUntil: 'commit' });
      await page.locator('.sign-in-header').getByText(t.name, { exact: true }).waitFor();
      await page.locator('#open-password-sign-in').waitFor();
      await verifyBuild(page);
      const signIn = new URL(page.url());
      assert.equal(signIn.pathname, '/account/champion-life/sign-in');
      assert.equal(signIn.searchParams.get('next')?.replace(/\.html$/, ''), entry.replace(/\.html$/, ''));
      const color = await verifyBorder(page.locator('.account-sign-in'), 'borderTop', accent);
      await capture('sign-in');
      console.log('PASS', t.name, 'scoped sign-in', accent, color, page.url());
      actor = t.actor; // Subsequent pages use a synthetic identity. No form is submitted.
    }
    await goto(origin + '/family-hub.html?organization=' + t.slug);
    await verifyBuild(page);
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
    assert.equal(await header.getAttribute('data-tenant-slug'), t.slug);
    const marker = await page.locator('.partner-tenant').evaluate(el => getComputedStyle(el, '::before').backgroundImage);
    assert.equal(marker.includes('lockliel-powered-logo.webp'), t.slug === 'lockliel');
    if (accent) {
      await checkView('courses');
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
    const { data: memberships } = await rpc(t.actor, 'partner_platform_context');
    assert.deepEqual(memberships.map(org => org.id), [t.id]);
    if (accent) {
      assert.equal(memberships[0].accent, '#007bff');
      await page.goto(origin + entry, { waitUntil: 'commit' });
      await course.waitFor();
      assert.equal(new URL(page.url()).searchParams.get('organization'), t.id);
      await header.getByRole('link', { name: 'Watch Live' }).click();
      await page.locator('#worship-workspace').waitFor();
      await checkView('watch');
      await capture('watch');
      // Intercept the share intent in memory. Never open a share dialog or write to a clipboard.
      await page.evaluate(() => Object.defineProperty(navigator, 'share', {
        value: async ({ url }) => { window.sharedURL = url; },
      }));
      await page.locator('#share').click();
      const shared = new URL(await page.evaluate(() => window.sharedURL));
      assert.equal(shared.origin, origin);
      assert.equal(shared.pathname, '/partner-platform.html');
      assert.equal(shared.searchParams.get('view'), 'watch');
      assert.equal(shared.searchParams.get('organization'), t.id);
      await header.getByRole('link', { name: 'Give', exact: true }).click();
      await page.getByText('Online giving is unavailable for this organization.').waitFor();
      await checkView('giving');
      await capture('giving');
    }
    for (const foreign of tenants.filter(other => other !== t)) {
      assert(!visible.includes(foreign.name));
      assert.deepEqual((await rpc(t.actor, 'partner_course_catalog', { p_org: foreign.id })).data, []);
      await goto(origin + '/family-hub.html?organization=' + foreign.id);
      await page.locator('#family-status').filter({ hasNotText: 'Checking your account' }).waitFor();
      assert.equal(await menu.count(), 0);
      await goto(partner + '?organization=' + foreign.id);
      await unavailable.waitFor();
      assert.equal(await page.locator('.partner-tenant, .partner-section').count(), 0);
      if (expectedAccents[foreign.slug]) {
        await goto(origin + '/tenants/' + foreign.slug + '/partner-platform.html');
        await unavailable.waitFor();
      }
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
    await grant(t, false);
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    await unavailable.waitFor({ timeout: 8000 });
    assert.equal(await course.count(), 0);
    await grant(t, true);
    await page.reload();
    await course.waitFor();
    assert.deepEqual(errors, []);
    console.log('PASS', t.name, 'revocation at token refresh and tab return, same-account restoration');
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
