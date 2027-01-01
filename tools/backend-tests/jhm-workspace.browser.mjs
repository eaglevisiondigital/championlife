// Disposable local integration. The browser uses the real rendered files, a synthetic
// session and a short list of PGlite statements. No external request is forwarded.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from 'playwright';
import { PGlite } from '@electric-sql/pglite';
import { buildJhm } from '../jhm-acceptance/build.mjs';

const targets = JSON.parse(readFileSync(new URL('../../config/platform/acceptance-targets.json',import.meta.url),'utf8'));
const env = {CONTEXT:'jhm-acceptance',JHM_ACCEPTANCE_PROJECT:targets.branches['codex/gp-login-unification-phase-b-20261207']};
for (const invalid of [{CONTEXT:'production'},{JHM_ACCEPTANCE_PROJECT:'wrong'},{JHM_ACCEPTANCE_PROJECT:targets.denied[0]}]) {
  await assert.rejects(buildJhm({...env,...invalid}), /approved GP acceptance/);
}
const {output,prefix} = await buildJhm(env);
const url = 'http://127.0.0.1:4177' + prefix;
const read = path => readFileSync(new URL('../../' + path, import.meta.url),'utf8');
const db = new PGlite();
const q = (sql, args = []) => db.query(sql,args);
const value = async (...args) => Object.values((await q(...args)).rows[0])[0];
const setup = randomUUID(), staff = randomUUID(), member = randomUUID();
const errors = [];
let org, browser;
async function as(user, authenticated = true) {
  await db.exec('reset role');
  await q("select set_config('request.jwt.claim.sub',$1,false)",[user]);
  if (authenticated) await db.exec('set role authenticated');
}
const rpc = {
  staff_workspace_context: () => value('select public.staff_workspace_context()'),
  partner_platform_context: () => value('select public.partner_platform_context()'),
  jhm_partner_home: () => value('select public.jhm_partner_home()'),
  partner_course_catalog: p => value('select public.partner_course_catalog($1)',[p.p_org]),
  people_workspace: p => value('select public.people_workspace($1,$2,$3)',[p.p_org,p.p_action,p.p_payload]),
  jhm_save_contact: p => value('select public.jhm_save_contact($1,$2,$3,$4)',
    [p.p_organization_id,p.p_contact,p.p_person_id,p.p_updated_at]),
  contact_communication_history: p => value('select public.contact_communication_history($1,$2)',[p.p_organization_id,p.p_person_id]),
  contact_communication_record: p => value('select public.contact_communication_record($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)',
    [p.p_organization_id,p.p_person_id,p.p_request_id,p.p_action,p.p_channel,p.p_body,p.p_workflow_key,p.p_task_id,p.p_subject,p.p_source_id])
};

function syntheticClient() {
  let user;
  window.supabase = {createClient:() => ({
    auth:{
      getSession: async () => ({data:{session:user ? {user} : null}}),
      onAuthStateChange: listener => {window.changeSession = listener;},
      signInWithPassword: async () => {user = {id:await window.userId()}; return {error:null};},
      signOut: async () => {user = null;return {error:null};}
    },
    rpc:window.call,
    from(table) {
      const filters = {};
      let change;
      return {
        select() {return this;},
        eq(key,item) {filters[key] = item;return this;},
        insert(row) {change = {insert:row};return this;},
        update(row) {change = {update:row};return this;},
        single() {return window.tag(table,filters,change);},
        maybeSingle() {return this.single();}
      };
    }
  })};
}

async function visit(user, path, width = 1280) {
  await as(user);
  const page = await browser.newPage({offline:true,viewport:{width,height:900}});
  page.setDefaultTimeout(5000);
  page.on('pageerror', error => errors.push(error.message));
  await page.exposeFunction('userId',() => user);
  await page.exposeFunction('call', async (name,p) => {
    if (!Object.hasOwn(rpc,name)) throw Error(name);
    if (p?.p_org || p?.p_organization_id) assert.equal(p.p_org || p.p_organization_id,org);
    try {return {data:await rpc[name](p)};}
    catch(error) {return {error:{code:error.code}};}
  });
  await page.exposeFunction('tag',async (table,p,change) => {
    if (table === 'organization_tags') {
      assert.equal(p.organization_id, org);
      return {data:(await q('select id from public.organization_tags where organization_id=$1 and name=$2 and active=$3',
        [org,p.name,p.active])).rows[0]};
    }
    assert.equal(table,'organization_person_tags');
    if (change?.insert) {
      const row = change.insert;
      assert.equal(row.organization_id,org);
      return {data:(await q('insert into public.organization_person_tags(organization_id,person_id,tag_id) values ($1,$2,$3) returning id',
        [org,row.person_id,row.tag_id])).rows[0]};
    }
    assert.equal(p.organization_id,org);
    if (change?.update) {
      return {data:(await q(`update public.organization_person_tags set active=$1
          where organization_id=$2 and person_id=$3 and tag_id=$4 and id=$5 and revision=$6 returning id`,
      [change.update.active,org,p.person_id,p.tag_id,p.id,p.revision])).rows[0]};
    }
    return {data:(await q('select id,active,revision from public.organization_person_tags where organization_id=$1 and person_id=$2 and tag_id=$3',
      [org,p.person_id,p.tag_id])).rows[0] || null};
  });
  await page.route('**/*', route => {
    const request = route.request().url();
    if (request === 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2') {
      return route.fulfill({contentType:'text/javascript',body:'(' + syntheticClient.toString() + ')()'});
    }
    if (request.startsWith(url) && /^[\w.-]+$/.test(request.slice(url.length))) {
      const file = request.slice(url.length);
      const mime = {js:'text/javascript',html:'text/html',css:'text/css',png:'image/png',webp:'image/webp',jpg:'image/jpeg',jpeg:'image/jpeg'};
      return route.fulfill({contentType:mime[file.split('.').at(-1)],body:readFileSync(join(output,prefix,file))});
    }
    errors.push(request);
    return route.abort();
  });
  await page.goto(url + path);
  await page.getByLabel('Acceptance account').fill('operator@example.invalid');
  await page.getByLabel('Password').fill('synthetic');
  await page.getByRole('button',{name:'Sign in'}).click();
  return page;
}

try {
  await db.exec(read('tools/backend-tests/fixtures/supabase-test-bootstrap.sql'));
  await db.exec(read('supabase/bootstrap/automatic-rls.sql'));
  for (const name of readdirSync(new URL('../../supabase/migrations/',import.meta.url)).filter(f=>f.endsWith('.sql')).sort()) {
    await db.exec(read('supabase/migrations/' + name));
  }
  for (const id of [setup,staff,member]) {
    await q('insert into auth.users(id,email,email_confirmed_at) values($1,$2,now())',[id,id+'@example.invalid']);
  }
  await as(setup,false);
  await db.exec("set gp.communication_environment='offline'; set gp.jhm_acceptance_target='offline'");
  await db.exec(read('supabase/release/contact-communication-forward-candidate.sql'));
  await db.exec(read('supabase/release/jhm-acceptance-tenant.sql'));
  org = await value("select id from public.organizations where slug='jim-hockaday-ministries'");
  await q("insert into public.organization_staff_directory(organization_id,user_id,display_name) values ($1,$2,'Test Operator')",[org,staff]);
  await q(`insert into public.organization_staff_permissions(organization_id,user_id,permission)
    select $1,$2,unnest(array['people.read','people.create','people.update','tags.read','tags.manage','portal.manage','staff.manage','communications.send'])`,[org,staff]);
  browser = await chromium.launch({executablePath:process.env.TEST_CHROMIUM_EXECUTABLE,headless:true});
  const crm = await visit(staff,'people.html',375);
  await crm.getByText('New contact').click();
  await crm.getByLabel('First name').fill('Example');
  await crm.getByLabel('Last name').fill('Person');
  await crm.getByLabel('Email',{exact:true}).fill('person@example.invalid');
  await crm.getByText('Create contact').click();
  await crm.getByText('No channel has current consent for this contact.').waitFor();
  await crm.getByLabel('First name').fill('Updated');
  await crm.getByText('Save changes').click();
  await crm.getByRole('heading',{name:'Updated Person'}).waitFor();
  await crm.getByText('No channel has current consent for this contact.').waitFor();
  await as(staff,false);
  const person = await value("select id from public.organization_people where organization_id=$1 and first_name='Updated'",[org]);
  await q(`insert into private.contact_channel_reviews(organization_id,person_id,channel,destination,consent_at,evidence_ref)
    values($1,$2,'email','person@example.invalid',now(),'Reviewed fixture')`, [org,person]);
  await q(`insert into public.portal_account_links(organization_id,person_id,user_id,verification_note)
    values($1,$2,$3,'Reviewed local fixture')`,[org,person,member]);
  await as(staff);
  await crm.getByText('Refresh history').click();
  const send = crm.getByText('Send email',{exact:true});
  await send.waitFor();
  const styles = await send.evaluate(el => [getComputedStyle(el).color, getComputedStyle(el).backgroundColor]);
  assert.deepEqual(styles,['rgb(23, 32, 43)','rgb(255, 255, 255)']);
  assert.ok(await crm.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await send.click();
  await crm.locator('textarea').fill('Acceptance simulation only');
  await crm.evaluate(() => {
    for (const hidden of [true,false]) {
      Object.defineProperty(document,'hidden',{configurable:true,value:hidden});
      document.dispatchEvent(new Event('visibilitychange'));
    }
  });
  await crm.locator('textarea').waitFor();
  assert.equal(await crm.locator('textarea').inputValue(),'Acceptance simulation only');
  await crm.getByText('Simulate email').click();
  await crm.locator('.cc-history + ol').getByText('Acceptance simulation only').waitFor();
  await crm.getByText('Assign Partner tag').click();
  await crm.getByText('Remove Partner tag').waitFor();
  assert.equal(await crm.getByRole('link',{name:'Partner Only'}).count(),0);
  await crm.close();
  console.log('PASS contact create and edit, consent, simulated communication, shared history and assigning the Partner tag');
  const portal = await visit(member,'partner.html',375);
  await portal.getByText('No resources have been published yet.').waitFor();
  assert.equal(await portal.getByText('People',{exact:true}).count(),0);
  await portal.close();
  const gift = await visit(member,'giving.html',375);
  await gift.getByLabel('Amount in USD').fill('12.34');
  assert.equal(await gift.getByLabel('Frequency').inputValue(),'monthly');
  for (const frequency of ['monthly','once']) {
    await gift.getByLabel('Frequency').selectOption(frequency);
    await gift.getByText('Preview gift').click();
    await gift.getByText('$12.34 ' + frequency, {exact:false}).waitFor();
  }
  assert.equal(await gift.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  await as(staff);
  await q('update public.organization_person_tags set active=false where organization_id=$1 and person_id=$2',[org,person]);
  await as(member);
  await gift.evaluate(() => window.changeSession('TOKEN_REFRESHED',null));
  await gift.getByText('Access required').waitFor();
  assert.equal(await gift.locator('form').count(),0);
  await gift.getByText('Sign out').click();
  await gift.getByLabel('Acceptance account').waitFor();
  await gift.close();
  await as(setup,false);
  assert.equal(await value('select count(*)::int from public.giving_sessions where organization_id=$1',[org]),0);
  assert.deepEqual(errors,[]);
  console.log('PASS Partner Only, private giving preview on mobile, revocation and sign-out, zero payment sessions or outbound requests');
} catch (error) {
  console.error(errors, error.message, error.where || '');
  for (const context of browser?.contexts() || []) {
    for (const page of context.pages()) console.error((await page.locator('body').innerText()).slice(0,800));
  }
  process.exitCode = 1;
} finally {
  await browser?.close();
  await db.close();
}
