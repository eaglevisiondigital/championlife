import assert from 'node:assert/strict';
import test from 'node:test';
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { outreachOperationalOrder } from './outreach-operational-fixture-order.mjs';
import { invitation, testCampaignWorker } from './sowgo-invitations.mjs';

test('an assigned coordinator can complete the four steps and queue one consented invitation', async () => {
  const db = new PGlite();
  const load = name => db.exec(readFileSync(new URL(name, import.meta.url), 'utf8'));
  try {
    await load('fixtures/supabase-test-bootstrap.sql');
    await load('../../supabase/bootstrap/automatic-rls.sql');
    for (const name of outreachOperationalOrder) await load('../../supabase/migrations/' + name);
    await load('fixtures/sowgo-unified-acceptance.sql');
    await load('../../supabase/release/sowgo-staff-acceptance.sql');
    await db.exec(`
      insert into auth.users(id,email,email_confirmed_at) values(gen_random_uuid(),'staff@example.test',now());
      do $$
      declare
       staff uuid := (select id from auth.users where email='staff@example.test');
       student uuid := gen_random_uuid();
       volunteer uuid := gen_random_uuid();
       campaign uuid;
       org uuid := (select id from public.organizations where slug='sowgo');
       stop_at timestamptz := now()+interval '45 minutes';
      begin
       insert into auth.users(id,email,email_confirmed_at,banned_until)
       values(student,'learner-sample@example.test',now(),now()+interval '100 years'),
             (volunteer,'volunteer-sample@example.test',now(),now()+interval '100 years');
       insert into public.outreach_campaigns(organization_id,code,name,city,country,timezone,status,event_start,event_end)
       values(org,'test_sowgo_sample','TEST Outreach sample','Test City','US','America/Chicago','completed',now()-interval '4 hours',now()-interval '1 hour') returning id into campaign;
       insert into public.outreach_campaign_sources(source,campaign_id) values ('test_sowgo_sample',campaign);
       insert into public.organization_staff_directory(organization_id,user_id,display_name) values(org,staff,'TEST Outreach Staff');
       insert into public.outreach_campaign_assignments(campaign_id,user_id,role_key,capabilities,reason,expires_at)
       values(campaign,staff,'local_coordinator',array['view','registration.view','registration.manage','team.view','team.manage','decision.view','decision.manage','followup'],'Draft 267 signed staff test',stop_at);
       insert into private.sowgo_test_runs(campaign_id,staff_id,volunteer_id,student_id,inbox,expires_at) values(campaign,staff,volunteer,student,'inbox@example.test',stop_at);
      end $$;
    `);
    const {rows:[{campaign_id:campaign, staff_id:staff, student_id:student}]} = await db.query(
      'select campaign_id, staff_id, student_id from private.sowgo_test_runs');
    async function asUser(id) {
      await db.exec('reset role');
      await db.query("select set_config('request.jwt.claim.sub',$1,false)",[id]);
      await db.exec('set role authenticated');
    }
    const save = async (action, values = {}) => (await db.query(
      'select public.sowgo_staff_outreach($1,$2,$3) as state',[campaign,action,values])).rows[0].state;
    await asUser(student);
    await assert.rejects(save('read'), /Staff access required/);
    await asUser(staff);
    assert.equal((await save('read')).host,null);
    const host = {name:'TEST River Church', address:'101 Cedar Lane, Test City',service_at:'2099-12-27T10:00'};
    await assert.rejects(save('church',{...host,service_at:'2000-01-01T10:00'}));
    assert.equal((await save('church',host)).host.name,host.name);
    const volunteer = {first_name:'Jordan',last_name:'Test',email:'volunteer-sample@example.test'};
    assert.equal((await save('volunteer',volunteer)).volunteer.email,volunteer.email);
    const decision = {first_name:'Avery',last_name:'Test',email:'learner-sample@example.test',
      decision:'learn_more',consent:true};
    await assert.rejects(save('register',{...decision,consent:false}));
    await assert.rejects(save('register',{...decision,email:'another@example.test'}));
    assert.equal((await save('register',decision)).invitation,'pending');
    await assert.rejects(save('lesson',{lesson:2}));
    assert.equal((await save('lesson',{lesson:1})).decision.lessons,1);
    assert.equal((await save('lesson',{lesson:2})).decision.lessons,2);
    await save('followup',{note:'First two lessons complete.'});
    const repeated = await save('register',{...decision,email:'  LEARNER-sample@EXAMPLE.TEST  '});
    assert.equal(repeated.task.status,'completed');
    assert.equal(repeated.decision.lessons,2);
    await assert.rejects(db.query('select * from private.sowgo_invitations'));
    await db.exec('reset role');
    assert.equal((await db.query('select * from private.sowgo_invitations')).rows.length,1);
    const sent = [];
    const template = { ...invitation({
      id:crypto.randomUUID(), first:decision.first_name, inbox:'inbox@example.test',
      code:'test_sowgo_sample',host:host.name,address:host.address,zone:'America/Chicago',
      service:'2099-12-27T16:00:00Z'
    },'inbox@example.test'),id:'test-html' };
    const deliver = testCampaignWorker({
      db, campaign, template, allowedInbox:'inbox@example.test',
      sendTemplate:async message => { sent.push(message); return {id:crypto.randomUUID()}; }
    });
    assert.ok(await deliver());
    assert.equal(await deliver(),null);
    assert.equal(sent.length,1);
    assert.equal(sent[0].text,undefined);
    assert.equal(sent[0].template.id,'test-html');
    assert.ok(template.html.includes(host.name));
    assert.ok(template.html.includes('https://championlifefwb.com/watch'));
    await asUser(staff);
    assert.equal((await save('read')).invitation,'accepted');
  } finally {
    await db.close();
  }
});
