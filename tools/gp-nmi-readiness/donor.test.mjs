// Offline Chromium with an intercepted preview, Edge transport, Turnstile and NMI component.
// No NMI requests or actual tokens. For SQL and gateway assertions see the TEST order tests.
import assert from 'node:assert/strict';
import {existsSync, readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {randomUUID} from 'node:crypto';

const {chromium} = createRequire(new URL('../backend-tests/package.json', import.meta.url))('playwright');
const target = JSON.parse(readFileSync(new URL('./target.json', import.meta.url)));
const project = 'https://' + target.projectRef + '.supabase.co';
const checkout = target.origin + '/nmi-giving.html?organization=' + target.organization + '&form=' + target.form;
const assets = new Set(['/nmi-giving.html', '/assets/css/giving.css', '/assets/css/payments.css',
  '/assets/js/giving-utils.js', '/assets/js/champion-life-auth.js', '/assets/js/nmi-giving-client.js']);
const funds = ['Online', 'Youth', 'Kids', 'SowGo Outreach'].map((label, i) =>
  ({id:target.organization.slice(0,-2) + (41+i), label}));
const form = {available:true, sandbox:true, form_id:target.form, label:'Offline fixture', monthly_allowed:true,
  currency:'USD', currencies:['USD', 'CAD'], recurring_allowed:false, funds};
const key = 'PGLITE-NONKEY-FORSQL-MOCKUP';
const token = 'synthetic-completed-card-token';
const errors = [];
let scenario;
const browser = await chromium.launch({
  executablePath: process.env.TEST_CHROMIUM_BIN || (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined),
  args:['--disable-background-networking','--host-resolver-rules=MAP * ~NOTFOUND'],
});

function createSession(p) {
  const legs = p.lines.map(line => ({...line, id:randomUUID(), status:'created', component_key:key,
    merchant_reference:target.merchant}));
  const value = {session_id:randomUUID(), status:'pending', sandbox:true, order_ready:true, currency:p.currency, legs:legs.reverse(),
    total_minor:String(p.lines.reduce((sum,r)=>sum+BigInt(r.amount_minor),0n))};
  scenario.mutate?.(value);
  return value;
}

function dispatch(payload) {
  scenario.requests.push(payload);
  if (payload.action === 'form') return {...form, ...scenario.form};
  if (payload.action === 'create') return scenario.value = createSession(payload);
  if (payload.action === 'execute' && payload.operation === 'sale') {
    const order = scenario.value;
    const create = scenario.requests.find(p=>p.action==='create');
    const {session_id, total_minor, currency} = order;
    const lines = create.lines.map(row=>({...row, fund:funds.find(f=>f.id===row.fund_id).label}));
    const monthly = create.frequency === 'monthly';
    const recurring = monthly ? [{
      id:randomUUID(), status:scenario.draft?'draft':'active', frequency:'monthly', amount_minor:total_minor, currency,
      fund_id:lines[0].fund_id, designation:lines[0].fund, next_run_at:scenario.draft?null:'2027-02-28T00:00:00+00:00',
    }] : [];
    return scenario.value = {...order, status:'success', recurring,
      receipt:{currency,total_minor,session_id,funds:lines}};
  }
  if (payload.action === 'execute' && payload.operation === 'recurring_cancel') {
    scenario.value.recurring[0].status = 'cancelled';
    return scenario.value;
  }
  if (payload.action === 'status') return scenario.value;
  errors.push('Unexpected action ' + payload.action);
  return {};
}

try {
  const ctx = await browser.newContext({serviceWorkers:'block',offline:true});
  await ctx.route('**/*', async route => {
    const req = route.request();
    const url = new URL(req.url());
    const js = body => route.fulfill({body, contentType:'text/javascript'});
    if (url.origin === target.origin && req.method() === 'GET') {
      if (assets.has(url.pathname))
        return route.fulfill({path:fileURLToPath(new URL('../..'+url.pathname, import.meta.url))});
      if (url.pathname === '/assets/js/nmi-public-giving.js')
        return js(readFileSync(new URL('./donor.js', import.meta.url),'utf8'));
      if (url.pathname === '/assets/js/nmi-giving-config.js')
        return js("window.CHAMPION_NMI_GIVING={enabled:true,siteKey:'offline-fixture',origin:location.origin,project:"+JSON.stringify(project)+"}");
      if (url.pathname === '/assets/js/supabase-config.js')
        return js("window.CHAMPION_LIFE_SUPABASE={url:"+JSON.stringify(project)+",publishableKey:'sb_publishable_offline'}");
      if (url.pathname === '/assets/js/nmi-component.js') {
        scenario.sdkLoads++;
        const init = {merchantId:target.merchant, testMode:true, currencies:['USD','CAD'],...scenario.init};
        return js(`
          window.metrics={checks:0,mounts:0,completed:0,destroys:0};
          window.NmiSandboxComponent={
            async createNmiToken(key) {
              if(key!==${JSON.stringify(key)})throw Error('Wrong tokenization key');
              metrics.checks++;
              return ${JSON.stringify(init)};
            },
            mountNmiPayments(container,opts) {
              if(opts.tokenizationKey!==${JSON.stringify(key)}||opts.paymentMethods.join(',')!=='card')
                throw Error('Wrong field configuration');
              metrics.mounts++;
              const control=document.createElement('button');
              control.textContent='Complete test fields';
              control.onclick=()=>{
                metrics.completed++;
                opts.onChange({complete:true,token:${JSON.stringify(token)},lookupData:{mustBeIgnored:true}});
              };
              container.append(control);
              opts.onFieldsAvailable();
              return {destroy(){metrics.destroys++;container.replaceChildren()}};
            }
          };
        `);
      }
    }
    if (url.href === 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2') return js('');
    if (url.href === 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit') {
      scenario.challenges++;
      return js("window.turnstile={render(el,o){o.callback('challenge-fixture');return 1},reset(){},remove(){}}");
    }
    if (url.href === project+'/functions/v1/nmi-giving' && req.method() === 'POST') {
      const payload=req.postDataJSON();
      const body=dispatch(payload);
      const fail=scenario.unknown && payload.action==='execute';
      return route.fulfill({headers:{'access-control-allow-origin':target.origin}, status:fail?503:200,
        json:fail?{status:'held'}:body});
    }
    errors.push(url.origin+url.pathname);
    return route.abort();
  });
  const page = await ctx.newPage();
  page.setDefaultTimeout(4500);
  page.on('pageerror',e=>errors.push(e.message));
  const button = name => page.getByRole('button',{name,exact:true});
  const twice = locator => locator.evaluate(el=>{el.click();el.click()});
  const start = async (options={},params='') => {
    scenario={requests:[],sdkLoads:0,challenges:0,...options};
    await page.goto(checkout+params);
  };
  const enter = async (frequency, currency, multi=false) => {
    await page.locator('#donor-frequency').selectOption(frequency);
    await page.locator('#donor-currency').selectOption(currency);
    assert.equal(await button('Add another designation').isDisabled(),frequency==='monthly');
    await page.getByLabel('Amount in '+currency,{exact:true}).fill('12.03');
    if (multi) {
      await button('Add another designation').click();
      await page.locator('#donor-fund-2').selectOption(funds[3].id);
      await page.locator('#donor-amount-2').fill('1.99');
      assert.equal(await page.locator('#donor-frequency [value=monthly]').isDisabled(),true);
      assert.equal(await page.getByLabel('Amount in '+currency,{exact:true}).count(),2);
    }
    await page.locator('#donor-name').fill('Offline fixture');
    // Reserved non-deliverable fixture only. No mail, receipts or real donor records.
    await page.locator('#donor-email').fill('offline@example.invalid');
    await twice(button('Continue to secure payment'));
  };

  for (const invalid of [{available:false},{sandbox:false},{currencies:['USD']},{monthly_allowed:undefined},
    {currencies:['USD','JPY']},{recurring_allowed:true}]) {
    await start({form:invalid});
    await page.getByText('Sandbox checkout is on hold.').waitFor();
    assert.equal(scenario.challenges,0);
    assert.equal(scenario.sdkLoads,0);
  }
  for (const params of ['&frequency=weekly','&fund='+randomUUID(),'&frequency=monthly&frequency=once']) {
    await start({},params);
    await page.getByText('Sandbox checkout is on hold.').waitFor();
    assert.equal(scenario.challenges,0);
  }
  for (const currency of ['USD','CAD']) {
    for (const mode of ['once','monthly','multiple']) {
      const monthly=mode==='monthly';
      const multiple=mode==='multiple';
      const frequency=monthly?'monthly':'once';
      await start();
      assert.equal(await page.locator('#donor-frequency').inputValue(),'monthly');
      assert.deepEqual(await page.locator('#donor-frequency option').allTextContents(),['Monthly','One-time']);
      assert.equal(await page.locator('#donor-amount').inputValue(),'');
      await enter(frequency,currency,multiple);
      const pay=button(monthly?'Start monthly test gift':'Give in sandbox');
      await button('Complete test fields').click();
      if (monthly||multiple) {
        assert(await pay.isDisabled());
        const consent = page.locator('label[for="nmi-save"]');
        const total = currency+' 12.03';
        assert((await consent.textContent()).includes(monthly
          ? total + ' today and monthly until I cancel' : 'across processors for this order only'));
        await page.locator('#nmi-save').check();
      } else assert.equal(await page.locator('#nmi-save').count(),0);
      assert(await pay.isEnabled());
      await twice(pay);
      await page.getByText('Received '+currency+(multiple?' 14.02':' 12.03')).waitFor();
      const [formRead,created,executed]=scenario.requests;
      assert.deepEqual(scenario.requests.map(r=>r.action),['form','create','execute']);
      assert.equal(formRead.form_id,target.form);
      assert.equal(created.currency,currency);
      assert.equal(created.frequency,frequency);
      assert.equal(created.starts_on,undefined);
      assert.deepEqual(created.lines,[{fund_id:funds[0].id,amount_minor:'1203'},
        ...multiple?[{fund_id:funds[3].id,amount_minor:'199'}]:[]]);
      assert.equal(executed.session_id,scenario.value.session_id);
      assert.equal(executed.leg_id,scenario.value.legs.at(-1).id);
      assert.equal(executed.operation,'sale');
      assert.equal(executed.save_method,monthly||multiple);
      assert.equal(executed.payment_token,token);
      assert.equal(executed.capability,created.capability);
      assert(!JSON.stringify(scenario.requests).includes('mustBeIgnored'));
      assert.deepEqual(await page.evaluate(()=>window.metrics),{checks:1,mounts:1,completed:1,destroys:1});
      assert.equal(scenario.sdkLoads,1);
      assert.equal(scenario.challenges,1);
      assert(!page.url().includes(token) && !(await page.content()).includes(token));
      assert(await page.evaluate(()=>!localStorage.length && !sessionStorage.length));
      if (monthly) {
        await page.getByText('Online — '+currency+' 12.03 monthly').waitFor();
        await page.getByText('Next payment on 2027-02-28 UTC').waitFor();
        page.once('dialog',d=>d.accept());
        await twice(button('Cancel monthly gift'));
        await page.getByText('Monthly gift · cancelled').waitFor();
        const cancel=scenario.requests[3];
        assert.equal(cancel.operation,'recurring_cancel');
        assert.equal(cancel.instruction_id,scenario.value.recurring[0].id);
        assert.equal(cancel.session_id,executed.session_id);
        assert.equal(cancel.leg_id,executed.leg_id);
        assert(!('payment_token' in cancel));
        assert.equal(scenario.requests.length,4);
      }
    }
  }

  // Captured but not settled. There is no confirmed next date, and future payments can still be cancelled.
  await start({draft:true});
  await enter('monthly','CAD');
  await page.locator('#nmi-save').check();
  await button('Complete test fields').click();
  await twice(button('Start monthly test gift'));
  await page.getByText('Monthly gift · draft').waitFor();
  await page.getByText(/awaiting verification.*Do not submit another gift/).waitFor();
  assert.equal(await page.getByText(/Next payment on/).count(),0);
  page.once('dialog',d=>d.accept());
  await twice(button('Cancel monthly gift'));
  await page.getByText('Monthly gift · cancelled').waitFor();
  assert.deepEqual(scenario.requests.slice(2).map(r=>r.operation),['sale','recurring_cancel']);
  assert.equal(scenario.requests.filter(r=>r.payment_token).length,1);

  for(const order_ready of [undefined,false]) {
    await start({mutate:v=>v.order_ready=order_ready});
    await enter('once','CAD',true);
    await page.getByText(/combination of test designations is on hold/).waitFor();
    assert.equal(scenario.sdkLoads,0);
  }
  // A forged sibling leg or a stale session must stop before creating any card fields.
  for (const mutate of [v=>v.currency='USD',v=>v.sandbox=false,v=>v.total_minor='1',
    v=>v.legs[0].component_key='SECOND-UNUSED-SAMPLE-MOCKUP',v=>v.legs[0].merchant_reference='other',
    v=>v.legs[0].id=v.legs[1].id,v=>v.legs[0].amount_minor='2',v=>v.legs[1].status='settled']) {
    await start({mutate});
    await enter('once','CAD',true);
    await page.getByText(/order could not be verified/).waitFor();
    assert.equal(scenario.sdkLoads,0);
    assert.deepEqual(scenario.requests.map(r=>r.action),['form','create']);
  }
  for (const init of [{testMode:false},{merchantId:'unapproved'},{currencies:['USD']}]) {
    await start({init});
    await enter('once','CAD',true);
    await page.getByText(/order could not be verified/).waitFor();
    assert.equal(await page.evaluate(()=>window.metrics.mounts),0);
  }
  await start({unknown:true});
  await enter('once','CAD',true);
  await page.locator('#nmi-save').check();
  await button('Complete test fields').click();
  await twice(button('Give in sandbox'));
  await page.getByText('Order '+scenario.value.session_id).waitFor();
  await button('Check status').click();
  await page.getByText('Received CAD 14.02').waitFor();
  assert.deepEqual(scenario.requests.map(r=>r.action),['form','create','execute','status']);
  assert.equal(scenario.requests.filter(r=>r.payment_token).length,1);
  assert.deepEqual(errors,[]);
  console.log('PASS offline donor preview · USD/CAD once, monthly and cancellation, two designations, one completed card token, double-submit and unknown result guards, held/merchant/leg checks. No external requests.');
} finally {
  await browser.close();
}
