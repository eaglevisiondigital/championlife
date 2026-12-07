import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {PGlite} from '@electric-sql/pglite';
import {JSDOM} from 'jsdom';
import {productionOrder} from './migration-order.mjs';

const read = path => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8');
const migration = read('supabase/release/outreach-bessemer-campaign-forward-candidate.sql');
const db = new PGlite();
const query = (sql, params = []) => db.query(sql, params).then(result => result.rows);
const as = async (role, user = '') => {
  await db.exec('reset role');
  await query(`select set_config('request.jwt.claim.sub',$1,false)`, [user]);
  await db.exec(`set role ${role}`);
};
const scopeDenied = {code:'42501'};
const insertDecision = (source, name) => query(`
  insert into public.outreach_registrations
    (source,first_name,last_name,email,phone,decision,prayer_request,consent)
  values ($1,$2,'Synthetic','decision@example.test','555-555-0100','salvation','Synthetic prayer request',true)
`, [source, name]);
const readRoster = async (id, search = '', offset = 0) => (
  await query('select public.outreach_decision_registration_roster($1,$2,$3) as roster', [id, search, offset])
)[0].roster;
const readConfig = async slug => (
  await query('select public.outreach_decision_registration_config($1) as config', [slug])
)[0].config;
const waitFor = async (predicate) => {
  for (let attempts = 0; attempts < 150; attempts++) {
    if (predicate()) return;
    await new Promise(resolve => setTimeout(resolve, 20));
  }
  assert.fail('Expected browser state did not render');
};

try {
  await db.exec(read('tools/backend-tests/fixtures/supabase-test-bootstrap.sql'));
  await db.exec(read('supabase/bootstrap/automatic-rls.sql'));
  for (const path of productionOrder) await db.exec(read(`supabase/migrations/${path}`));

  await query(`
    insert into public.outreach_registrations
      (source,first_name,last_name,email,phone,decision,prayer_request,consent,created_at)
    select 'bessemer_al_2026','Decision ' || n,'Synthetic','synthetic@example.test','555-555-0100',
      'prayer_followup','Synthetic legacy prayer request',n<>1,
      timestamptz '2026-10-10 12:00:00-05' + n * interval '1 minute'
    from generate_series(1,48) n
  `);
  const legacyOwner = randomUUID();
  await query('insert into auth.users(id,email,email_confirmed_at) values($1,$2,now())',[legacyOwner,'legacy-owner@example.test']);
  await query(`update public.outreach_registrations set user_id=$1 where first_name='Decision 1'`,[legacyOwner]);
  await insertDecision('huntsville_al_2026','Huntsville');
  const originals = await query('select * from public.outreach_registrations order by id');
  await db.exec(migration);
  await db.exec(migration);

  const [campaign] = await query(`select * from public.outreach_campaigns where code='bessemer_al_2026'`);
  assert.equal(campaign.status,'completed');
  assert.equal(campaign.public_page,'/bessemer/');
  assert.deepEqual(await query('select * from public.outreach_registrations order by id'), originals);
  const links = await query(`
    select bridge.legacy_registration_id, bridge.registered_at, bridge.campaign_id, bridge.organization_id
    from public.outreach_campaign_registrants bridge order by bridge.legacy_registration_id
  `);
  const bessemerOriginals = originals.filter(row => row.source === 'bessemer_al_2026');
  assert.equal(links.length,48);
  assert.deepEqual(links.map(link => link.legacy_registration_id),bessemerOriginals.map(row => row.id));
  for (const [index, link] of links.entries()) {
    assert.equal(link.campaign_id,campaign.id);
    assert.equal(link.organization_id,campaign.organization_id);
    assert.deepEqual(link.registered_at,bessemerOriginals[index].created_at);
  }

  const [huntsville] = await query(`select id from public.outreach_campaigns where code='huntsville_al_2026'`);
  const bessemerUser = randomUUID();
  const huntsvilleUser = randomUUID();
  for (const [id, campaignId] of [[bessemerUser,campaign.id],[huntsvilleUser,huntsville.id]]) {
    await query('insert into auth.users(id,email,email_confirmed_at) values($1,$2,now())',[id,`${id}@example.test`]);
    await query(`
      insert into public.outreach_campaign_assignments(campaign_id,user_id,role_key,capabilities,reason)
      values($1,$2,'local_coordinator',array['view','registration.view'],'Synthetic campaign roster test')
    `,[campaignId,id]);
  }

  await as('anon');
  const config = await readConfig('bessemer-2026');
  assert.deepEqual(config,{slug:'bessemer-2026',source:'bessemer_al_2026',city:'Bessemer',event_date:'2026-10-10'});
  assert.equal(await readConfig('huntsville-2026'),null);
  await assert.rejects(()=>readRoster(campaign.id),scopeDenied);
  await assert.rejects(()=>query(`
    insert into public.outreach_registrations (source,first_name,last_name,email,phone,decision,consent)
    values ($1,'Unconsented','Synthetic','unconsented@example.test','555-555-0100','salvation',false)
  `,[config.source]),scopeDenied);
  await insertDecision(config.source,'New Bessemer');
  await insertDecision('huntsville_al_2026','New Huntsville');

  await as('authenticated',huntsvilleUser);
  assert.equal(await readRoster(huntsville.id),null);
  await assert.rejects(()=>readRoster(campaign.id),scopeDenied);
  await as('authenticated',bessemerUser);
  assert.equal((await readRoster(campaign.id)).count,49);
  const newRegistration = (await readRoster(campaign.id,'New Bessemer')).registrations;
  assert.equal(newRegistration.length,1);
  assert.equal(newRegistration[0].prayer_request,'Synthetic prayer request');
  assert.equal(newRegistration[0].consent,true);
  assert.equal((await readRoster(campaign.id,'Decision 1 Synthetic')).registrations[0].consent,false);
  assert.equal((await readRoster(campaign.id,'Huntsville')).count,0);
  await assert.rejects(()=>readRoster(huntsville.id),scopeDenied);

  const publicPage = new JSDOM(read('bessemer/index.html'),{
    url:'https://local.example.test/bessemer/',runScripts:'outside-only'
  });
  const browser = publicPage.window;
  const submissions = [];
  browser.ChampionLifeAuth = {client:{
    async rpc(name, params) {
      assert.equal(name,'outreach_decision_registration_config');
      assert.equal(params.p_slug,config.slug);
      return {data:config};
    },
    from(table) {
      assert.equal(table,'outreach_registrations');
      return {insert:async payload => { submissions.push(payload); return {}; }};
    }
  }};
  const publicDoc = browser.document;
  const form = publicDoc.querySelector('#bessemerRegistrationForm');
  const button = publicDoc.querySelector('#bessemerSubmit');
  assert.equal(button.disabled,true);
  publicDoc.querySelector('#bessemerFormCard').scrollIntoView = () => {};
  await browser.eval([...publicDoc.scripts].find(script => script.textContent.includes('bessemerRegistrationForm')).textContent);
  assert.equal(button.disabled,false);
  assert.match(publicDoc.querySelector('#bessemerCampaignLabel').textContent,/Bessemer, Alabama.*October 10, 2026/);
  for (const [name, value] of Object.entries({
    'first-name':'Public', 'last-name':'Synthetic', email:'public@example.test',
    phone:'555-555-0100', decision:'prayer_followup', 'prayer-request':'Synthetic public note'
  })) form.elements[name].value = value;
  form.elements.consent.checked = true;
  form.dispatchEvent(new browser.Event('submit',{bubbles:true,cancelable:true}));
  await waitFor(()=>publicDoc.querySelector('#bessemerFormCard').classList.contains('registered'));
  assert.equal(submissions.length,1);
  assert.equal(submissions[0].source,config.source);
  assert.equal(submissions[0].decision,'prayer_followup');
  publicPage.window.close();

  const staffPage = new JSDOM(read('staff-outreach-registration.html'),{
    url:`https://local.example.test/staff-outreach-registration.html?campaign=${campaign.id}`,
    runScripts:'outside-only'
  });
  const staff = staffPage.window;
  staff.ChampionLifeAuth = {getUser:async()=>({id:bessemerUser}),client:{
    auth:{onAuthStateChange() {}},
    async rpc(name, params) {
      try {
        if (name === 'outreach_decision_registration_roster') {
          return {data:await readRoster(params.p_campaign,params.p_search,params.p_offset)};
        }
        if (name === 'outreach_registration_workspace') {
          assert.equal(params.p_action,'context');
          const [row] = await query('select outreach_registration_workspace($1,$2,$3) as context',[
            params.p_action,params.p_campaign,params.p_payload
          ]);
          return {data:row.context};
        }
        assert.equal(name,'outreach_team_workspace');
        return {data:null};
      } catch (error) {
        return {error};
      }
    }
  }};
  for (const asset of ['outreach-staff-common.js','outreach-registration-form.js','outreach-registration-staff.js']) {
    staff.eval(read(`assets/js/${asset}`));
  }
  const workspace = staff.document.querySelector('#outreach-registration-staff');
  await waitFor(()=>workspace.textContent.includes('49 registrations'));
  assert.match(workspace.textContent,/Bessemer Outreach.*Decision Registrations/s);
  assert.match(workspace.textContent,/New Bessemer Synthetic/);
  assert.doesNotMatch(workspace.textContent,/New Huntsville|Add Walk-Up|Household Lookup/);
  await as('authenticated',huntsvilleUser);
  staff.dispatchEvent(new staff.Event('focus'));
  await waitFor(()=>workspace.textContent.includes('Registration Access Unavailable'));
  assert.doesNotMatch(workspace.textContent,/Synthetic/);
  staffPage.window.close();

  console.log('Bessemer campaign bridge, public form, staff roster, and cross-city authorization passed.');
} finally {
  await db.close();
}
