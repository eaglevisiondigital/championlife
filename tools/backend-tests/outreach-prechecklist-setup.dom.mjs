import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';

const read = path => readFileSync(new URL('../../' + path, import.meta.url), 'utf8');
const campaign = '031beee0-42a4-4000-8000-000000000002';
const other = '031beee0-42a4-4000-8000-000000000001';
const account = {id:'synthetic-admin'};
const path = '/staff-outreach-prechecklist.html';
const setupQuery = `?campaign=${campaign}&setup=1`;
const config = {name:'Synthetic City',slug:'synthetic-city',instance:null};
const denied = {status:403,error:{code:'42501'}};
const tick = () => new Promise(resolve => setTimeout(resolve, 0));

function browser(page, suffix, request, user = account) {
  const dom = new JSDOM(read(page),{url:'https://preview.example.test/'+page+suffix,runScripts:'outside-only'});
  const {window} = dom;
  const document = window.document;
  const calls = [];
  let authChanged;
  window.ChampionLifeAuth = {
    getUser:async()=>user,
    client:{auth:{onAuthStateChange:callback=>{authChanged=callback;}},rpc:async(name,args)=>{
      calls.push({name,args});
      return request(name,args);
    }}
  };
  return {window,document,calls,authChanged:(...args)=>authChanged?.(...args),close:()=>dom.window.close()};
}

async function staff(request, suffix = setupQuery, user = account) {
  const viewer = browser(path.slice(1),suffix,request,user);
  for (const script of ['outreach-staff-common.js','outreach-prechecklist-template.js','outreach-prechecklist-staff.js']) {
    viewer.window.eval(read('assets/js/' + script));
  }
  await tick();
  return viewer;
}

const submissionsPath = `${path}?campaign=${campaign}`;
const editable = await staff((name,args)=>{
  assert.equal(name,'outreach_prechecklist_setup');
  if (args.p_action==='get') return {data:config};
  if (args.p_payload.revision===1) return {error:{code:'40001'}};
  return {data:{...config,instance:{...args.p_payload,revision:1,campaign_id:campaign}}};
});
const form = editable.document.querySelector('form');
const field = name => editable.document.querySelector(`input[name=${name}]`);
assert.ok(form && form.textContent.includes('Coordinator Email'));
assert.equal(field('coordinator_email').value,'');
assert.equal(field('enabled').checked,false);
assert.equal(editable.document.querySelector('a[href^="/outreach-prechecklist.html"]'),null);
field('host_church_name').value=' Synthetic Church ';
field('coordinator_name').value=' Synthetic Coordinator ';
field('coordinator_email').value='coordinator@example.test';
const submit = async f => {
  f.dispatchEvent(new editable.window.Event('submit',{cancelable:true}));
  await tick();
};
await submit(form);
assert.deepEqual(JSON.parse(JSON.stringify(editable.calls[1].args)),{
  p_action:'save',p_campaign:campaign,p_payload:{
    revision:0,enabled:false,host_church_name:'Synthetic Church',
    coordinator_name:'Synthetic Coordinator',coordinator_email:'coordinator@example.test'
  }
});
assert.equal(editable.document.activeElement.textContent,'Pre-Checklist configuration saved.');
assert.ok(editable.document.querySelector(`a[href="${submissionsPath}"]`));
field('enabled').checked=true;
await submit(editable.document.querySelector('form'));
assert.equal(editable.calls[2].args.p_payload.revision,1);
assert.equal(editable.calls[2].args.p_payload.enabled,true);
assert.match(editable.document.querySelector('p[role=status][tabindex]').textContent,/Configuration changed/);
assert.equal(editable.document.querySelector('a[href^="/outreach-prechecklist.html"]'),null);
editable.close();
console.log('PASS setup defaults to disabled, saves exact revision-bound fields, and does not report a stale save as published');

const noSlug = await staff(()=>({data:{...config,slug:null}}));
assert.ok(noSlug.document.querySelector('input[name=enabled]').disabled);
assert.match(noSlug.document.body.textContent,/Set a public campaign slug/);
noSlug.close();

const unauthorized = await staff(()=>denied);
assert.equal(unauthorized.document.querySelector('form'),null);
assert.match(unauthorized.document.querySelector('[role=alert]').textContent,/unavailable to this account/);
unauthorized.close();

const anonymous = await staff(()=>{throw Error('Unexpected signed-out request');},setupQuery,null);
const login = new URL([...anonymous.document.querySelectorAll('a')].find(a=>a.textContent==='Sign In').href);
assert.equal(login.pathname,'/outreach-login.html');
assert.equal(login.searchParams.get('next'),path+setupQuery);
assert.equal(anonymous.calls.length,0);
anonymous.close();
console.log('PASS missing campaign slug, setup authorization, and signed-out return path');

async function navigation(request) {
  const viewer = browser('staff-outreach-registration.html',`?campaign=${campaign}`,request);
  viewer.window.eval(read('assets/js/outreach-prechecklist-navigation.js'));
  await tick();
  return viewer;
}

const manage = await navigation((name)=>name==='outreach_prechecklist_setup'
  ? {data:{...config,slug:null}} : {data:{campaigns:[{id:other}]}});
assert.ok(manage.document.querySelector(`a[href="${path+setupQuery}"]`));
assert.equal(manage.document.querySelector(`a[href="${submissionsPath}"]`),null);
manage.authChanged('SIGNED_OUT',null);
assert.equal(manage.document.querySelector(`a[href="${path+setupQuery}"]`),null);
manage.close();

const review = await navigation((name)=>name==='outreach_prechecklist_setup'
  ? denied : {data:{campaigns:[{id:campaign},{id:other}]}});
assert.ok(review.document.querySelector(`a[href="${submissionsPath}"]`));
assert.equal(review.document.querySelector(`a[href="${path+setupQuery}"]`),null);
review.close();
console.log('PASS dashboard uses exact campaign scope and separately gates management and submissions links');
