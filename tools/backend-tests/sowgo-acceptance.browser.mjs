import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { readFile, mkdir } from 'node:fs/promises';
import { setTimeout as pause } from 'node:timers/promises';

const origin = 'https://deploy-preview-267--championlifechurch.netlify.app';
const project = 'https://ngmyqdxkwtakqrznzdtp.supabase.co';
const run = process.env.GITHUB_RUN_ID;
const attempt = process.env.GITHUB_RUN_ATTEMPT;
assert.match(run || '', /^\d+$/);
assert.match(attempt || '', /^\d+$/);
const label = run + '_' + attempt;
const user = 'sowgo-267-' + run + '-' + attempt + '@example.test';
const student = 'learner-' + label + '@example.test';
const volunteer = 'volunteer-' + label + '@example.test';
const church = 'TEST River Church';
const address = '101 Cedar Lane, Test City';
const note = 'Avery finished the first two lessons and asked for the next service time.';
const date = new Date();
date.setUTCDate(date.getUTCDate() + (7 - date.getUTCDay()));
const service = date.toISOString().slice(0, 10) + 'T10:00';

await mkdir('sowgo-evidence', { recursive: true });
const script = await readFile('assets/js/sowgo-outreach.js','utf8');
const styles = await readFile('assets/css/sowgo-outreach.css','utf8');
for (let i = 0; i < 36; i++) {
  const response = await fetch(origin + '/assets/js/sowgo-outreach.js', {redirect:'error'});
  const css = await fetch(origin + '/assets/css/sowgo-outreach.css',{redirect:'error'});
  if (response.ok && await response.text() === script && css.ok && await css.text() === styles) break;
  if (i === 35) throw Error('The draft preview does not match the checkout.');
  await pause(5000);
}
const config = await (await fetch(origin+'/assets/js/supabase-config.js', {redirect:'error'})).text();
assert.ok(config.includes(project) && !config.includes('exdocjbmylgxssanymjk'));
console.log('Verified hosted deployment', origin, 'and isolated configuration.');

// The fixture service verifies the signed GitHub token for this run only.
// It creates a fresh user without privileges. The operator assigns one TEST campaign separately.
async function password() {
  for (let i = 0; i < 50; i++) {
    const response = await fetch(process.env.ACTIONS_ID_TOKEN_REQUEST_URL + '&audience=sowgo-draft-267',
      { headers: { Authorization:'Bearer ' + process.env.ACTIONS_ID_TOKEN_REQUEST_TOKEN } });
    assert.ok(response.ok, 'Workflow identity unavailable');
    const { value } = await response.json();
    if (i === 0) {
      const {workflow_ref,sha,head_ref,base_ref,ref,run_id,run_attempt,repository_id} =
        JSON.parse(Buffer.from(value.split('.')[1],'base64url').toString());
      console.log('Public run references', {workflow_ref,sha,head_ref,base_ref,ref,run_id,run_attempt,repository_id});
    }
    const setup = await fetch(project + '/functions/v1/sowgo-check-267', {
      method:'POST', redirect:'error', headers:{ Authorization:'Bearer ' + value }
    });
    if (setup.ok) {
      const result = await setup.json();
      assert.equal(result.email,user);
      assert.ok(result.password?.length > 40);
      return result.password;
    }
    if (i % 6 === 0) console.log('Waiting for this run to be approved on TEST',setup.status);
    if (setup.status === 409) break;
    await pause(6000);
  }
  throw Error('No TEST staff sign-in available');
}

const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
const page = await browser.newPage({ viewport: { width: 1440, height: 1940 }, timeZoneId: 'America/Chicago' });
page.setDefaultTimeout(25000);
const panel = page.locator('#sowgo-outreach');
const shot = async name => {
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({path:'sowgo-evidence/'+name+'.png',fullPage:true,animations:'disabled'});
};
const saved = async (action, values) => {
  const form = panel.locator('form[data-action="'+action+'"]');
  for (const [name, value] of Object.entries(values)) {
    const field = form.locator('[name="'+name+'"]');
    if (name==='decision') await field.selectOption(value);
    else if (value===true) await field.check();
    else await field.fill(value);
  }
  const waiting = page.waitForResponse(r => r.url() === project + '/rest/v1/rpc/sowgo_staff_outreach' &&
    r.request().method() === 'POST' && r.request().postDataJSON().p_action === action);
  await form.locator('button[type=submit]').click();
  const response = await waiting;
  if (!response.ok()) {
    const error = await response.json();
    console.log('Could not save',action,response.status(),error.code);
    throw Error('Staff save failed');
  }
  await response.finished();
  await page.reload();
  await panel.waitFor();
  assert.ok((await page.locator('#staff-session-email').textContent()).includes(user));
  return await panel.innerText();
};

let signedIn = false;
try {
  const staff = origin + '/staff-outreach-registration.html';
  await page.goto(staff,{waitUntil:'domcontentloaded'});
  await page.waitForLoadState('domcontentloaded');
  await page.waitForURL(/\/account\/champion-life\/sign-in/);
  await page.locator('#password-email').waitFor();
  assert.equal(await panel.count(), 0);
  await shot('00-signed-out');
  await page.goto(origin+'/account/champion-life/sign-in?brand=sowgo&next=%2Fstaff-outreach-registration.html');
  assert.equal(new URL(page.url()).origin, origin);
  await page.locator('#password-email').waitFor();
  const credential = await password();
  await page.locator('#password-email').fill(user);
  await page.locator('#sign-in-password').fill(credential);
  const login = page.waitForResponse(r => r.url().startsWith(project + '/auth/v1/token?grant_type=password') &&
    r.request().method()==='POST');
  await page.locator('#password-sign-in button[type=submit]').click();
  assert.equal((await login).status(),200);
  await page.waitForURL(/staff-outreach-registration/);
  signedIn = true;
  console.log('Signed in with the TEST staff password through the hosted form.');
  const toggle = page.getByLabel('Show test campaigns');
  for (let i=0; i<48; i++) {
    if (await toggle.isVisible()) break;
    await pause(5000);
    if (await toggle.isVisible()) break;
    if (i === 1) await shot('00-access-check');
    if (i % 6===0) console.log('Waiting for the TEST assignment', (await page.locator('#outreach-registration-staff').innerText()).slice(0,120));
    await page.reload();
  }
  await toggle.check();
  const link = page.getByRole('link',{name:'TEST Outreach '+label, exact:true});
  await link.waitFor();
  await shot('00-signed-in');
  await link.click();
  await panel.waitFor();

  const heading = panel.locator('h2');
  assert.equal(await heading.innerText(),'All Things Outreach');
  assert.equal(await heading.evaluate(title => getComputedStyle(title).color),'rgb(255, 255, 255)');
  const one = await saved('church',{name:church,address,service_at:service});
  assert.ok(one.includes(church) && one.includes(address) && one.includes('10:00 AM'));
  await shot('01-church');
  console.log('PASS church and next service persisted');
  const two = await saved('volunteer',{first_name:'Jordan',last_name:'Test',email:volunteer});
  assert.ok(two.includes('Jordan Test') && two.includes(volunteer));
  await shot('02-volunteer');
  console.log('PASS volunteer signup persisted');

  const registration = {first_name:'Avery',last_name:'Test',email:student,decision:'learn_more',consent:true};
  const start = await saved('register',registration);
  assert.ok(start.includes('Avery Test') && start.includes('Follow-up open'));
  await shot('03-registration');
  const first = await saved('lesson',{});
  assert.ok(first.includes('1 of 13 lessons complete'));
  await shot('03-lesson-one');
  const twoLessons = await saved('lesson',{});
  assert.ok(twoLessons.includes('2 of 13 lessons complete'));
  await shot('03-discipleship');
  console.log('PASS decision, enrollment and two lessons persisted');
  const four = await saved('followup',{note});
  assert.ok(four.includes('Follow-up completed') && four.includes(note));
  await shot('04-follow-up');
  console.log('PASS follow-up completion and outcome persisted');
  await panel.getByText('Repeat registration',{exact:true}).click();
  const repeat = await saved('register',{...registration,email:student.toUpperCase()});
  assert.ok(repeat.includes('2 of 13 lessons complete') && repeat.includes('Follow-up completed'));
  await shot('05-repeat-registration');
  console.log('PASS repeated registration retained progress and task');
  // A second staff walk never sends. Check the original campaign's recorded receipt separately.
  assert.ok(repeat.includes('invitation · pending'));
  console.log('PASS isolated replay, no delivery worker connected.');
} catch (error) {
  if (signedIn) {
    await shot('staff-failure').catch(() => {});
    console.log('Staff page', (await page.locator('#outreach-registration-staff').innerText({timeout:2000}).catch(()=>'' )).slice(0,450));
  }
  console.error(error.name, String(error.message).slice(0,260));
  process.exitCode = 1;
} finally {
  if (signedIn) await page.evaluate(() => window.ChampionLifeAuth.client.auth.signOut()).catch(()=>{});
  await browser.close();
}
