// Exercise the shared household editor in Chrome. All requests stay in this fixture.
import assert from 'node:assert/strict';
import {existsSync, readFileSync} from 'node:fs';
import {chromium} from 'playwright';

const executablePath=['/usr/bin/google-chrome','/usr/bin/chromium',chromium.executablePath()].find(path=>existsSync(path));
if(!executablePath && !process.env.GITHUB_ACTIONS){
  console.log('Skip household browser check. Install Chromium to run it locally.');
  process.exit(0);
}
const browser=await chromium.launch({executablePath});
try{
  for(const slug of ['minden-2026','huntsville-2026','future-family']){
    const rich=slug!=='future-family';
    for(const checked of [true,false]){
      const page=await browser.newPage({viewport:{width:390,height:844}});
      page.setDefaultTimeout(5000);
      const errors=[];
      page.on('pageerror',error=>errors.push(error.message));
      await page.route('**/*',route=>route.request().url()==='http://localhost/'
        ? route.fulfill({contentType:'text/html',body:'<!doctype html><main></main>'})
        : route.abort());
      await page.goto('http://localhost/');
      for(const file of ['outreach-staff-common.js','outreach-registration-form.js']){
        await page.addScriptTag({content:readFileSync(new URL('../../assets/js/'+file,import.meta.url),'utf8')});
      }
      await page.evaluate(({slug,rich})=>{
        window.receipts=[];
        window.OutreachRegistrationForm.mount(document.querySelector('main'),{
          slug,structured_address:rich,address_required:true,emergency_phone_required:true,waiver_required:false
        },async payload=>{window.receipts.push(payload)});
      },{slug,rich});
      const field=label=>page.getByLabel(label);
      for(const label of rich?['Street Address','Address Line 2','City','State / Province','Postal / ZIP Code']:['Address']){
        assert.equal(await field(label).evaluate(input=>input.required),false);
      }
      await field('Primary Adult First Name').fill('Morgan');
      await field('Primary Adult Last Name').fill('Example');
      await field('Email').fill('gp-form-'+(checked?'copy':'manual')+'@example.test');
      await field('Mobile Phone').fill('+12025550110');
      await field('Attendee First Name').fill('Sam');
      await field('Attendee Last Name').fill('Example');
      await page.getByRole('spinbutton').fill('9');
      await field('Relationship to Primary').selectOption('child');
      await field('Guardian Relationship').fill('Parent');
      const reuse=field('Use my information from above');
      const name=field('Emergency Contact Name'),phone=field('Emergency Telephone Number'),relation=field('Emergency Contact Relationship');
      const values=()=>Promise.all([name.inputValue(),phone.inputValue(),relation.inputValue()]);
      await name.fill('Robin Manual');
      await reuse.check();
      assert.deepEqual(await values(),['Morgan Example','+12025550110','Parent']);
      await field('Mobile Phone').fill('+12025550111');
      await field('Guardian Relationship').fill('Legal guardian');
      assert.deepEqual(await values(),['Morgan Example','+12025550111','Legal guardian']);
      if(!checked){
        await relation.fill('Aunt');
        await field('Guardian Relationship').fill('Parent');
        await reuse.uncheck();
        assert.deepEqual(await values(),['Robin Manual','','Aunt']);
        await phone.fill('+12025550112');
      }
      await page.getByRole('button',{name:'Submit Household Registration'}).click();
      const sent=await page.evaluate(()=>window.receipts);
      assert.deepEqual(errors,[]);
      assert.equal(sent.length,1);
      const [p]=sent;
      assert.deepEqual([p.emergency_name,p.emergency_phone,p.emergency_relationship],await values());
      assert.equal(p.address,'');
      assert.ok(Object.values(p.address_details||{}).every(v=>v===''));
      assert.equal(p.attendees[0].guardian_relationship,checked?'Legal guardian':'Parent');
      console.log('PASS household form',slug,checked?'checked':'unchecked',p.emergency_name,p.emergency_phone,p.emergency_relationship,'blank address');
      await page.close();
    }
  }
}finally{
  await browser.close();
}
