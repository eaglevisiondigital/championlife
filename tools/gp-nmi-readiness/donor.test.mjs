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
const funds = target.funds;
const outer = ['General Offering','Tithe','Outreach','Guest Minister','Champion Kids','Champion Youth'];
const radioLabels = ['Monthly Partner','One-Time','Support for St Thomas','Support for Greece/Lebanon Trip'];
const frequencies = ['Monthly','One-time','Weekly','Every 2 weeks'];
assert.deepEqual(target.funds.map(row=>row.code),['1211','1212','21132','21131','1217','1214','1215','4144','']);
assert.deepEqual(funds.map(row=>row.label),['General Offering','Tithe','SowGo Outreach Monthly Partner',
  'SowGo Outreach One Time','Guest Minister','Champion Kids','Champion Youth','St Thomas Missions Payments','Support for Greece/Lebanon Trip']);
const eligible = funds.map(({id,label})=>({id,label,purpose:'charitable_contribution'}));
const form = {available:true, sandbox:true, form_id:target.form, label:'Offline fixture', monthly_allowed:true,
  line_frequencies:['once','weekly','biweekly','monthly'], currency:'USD', currencies:['USD', 'CAD'], recurring_allowed:false, confirmation_ready:true, funds:eligible};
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
  if (payload.action === 'create') return scenario.value = scenario.createReply ?? createSession(payload);
  if (payload.action === 'execute' && payload.operation === 'sale') {
    const order = scenario.value;
    const create = scenario.requests.find(p=>p.action==='create');
    const {session_id, total_minor, currency} = order;
    const lines = create.lines.map(row=>({...row, fund:funds.find(f=>f.id===row.fund_id).label}));
    const recurring = lines.filter(row=>row.frequency!=='once').map(row=>({
      id:randomUUID(), status:scenario.draft?'draft':'active', frequency:row.frequency, amount_minor:row.amount_minor, currency,
      fund_id:row.fund_id, designation:['21132','21131','4144',''].includes(funds.find(f=>f.id===row.fund_id).code)
        ? 'sowgo-outreach' : 'online', next_run_at:scenario.draft?null:'2027-02-28T00:00:00+00:00',
    }));
    scenario.value = {...order, status:'success', recurring,
      legs:order.legs.map(leg=>({...leg,status:scenario.draft?'captured':'settled'})),
      receipt:{currency,total_minor,session_id,sandbox:true,delivery:'held',funds:lines}};
    return scenario.saleResult ? scenario.saleResult(scenario.value) : scenario.value;
  }
  if (payload.action === 'execute' && payload.operation === 'recurring_cancel') {
    scenario.value.recurring.find(row=>row.id===payload.instruction_id).status = 'cancelled';
    return scenario.value;
  }
  if (payload.action === 'status')
    return scenario.statusResult ? scenario.statusResult(scenario.value) : scenario.value;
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
        return js("window.CHAMPION_NMI_GIVING={enabled:true,siteKey:'offline-fixture',origin:location.origin,funds:"+JSON.stringify(funds)+",project:"+JSON.stringify(project)+"}");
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
      const fail=scenario.unknown && payload.action==='execute' || scenario.blockCreate && payload.action==='create';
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
  const choose = (frequency,suffix='') => page.locator('#donor-frequency'+suffix+' [value='+frequency+']').check();
  const outreach = async (id,suffix='') => {
    await page.locator('#donor-fund'+suffix).selectOption('outreach');
    await page.locator('#donor-outreach'+suffix+' [value="'+id+'"]').check();
  };
  const enter = async (frequency, currency, multi=false, amount='12.03') => {
    await choose(frequency);
    await page.locator('#donor-currency').selectOption(currency);
    assert.equal(await button('Add another designation').isDisabled(),false);
    await page.getByLabel('Amount in '+currency,{exact:true}).fill(amount);
    if (multi) {
      await button('Add another designation').click();
      await outreach(funds[3].id,'-2');
      await choose(frequency,'-2');
      await page.locator('#donor-amount-2').fill('1.99');
      assert.equal(await page.locator('#donor-frequency [value=monthly]').isDisabled(),false);
      assert.equal(await page.getByLabel('Amount in '+currency,{exact:true}).count(),2);
    }
    await page.locator('#donor-name').fill('Offline fixture');
    // Reserved non-deliverable fixture only. No mail, receipts or real donor records.
    await page.locator('#donor-email').fill('offline@example.invalid');
    await twice(button('Continue to secure payment'));
  };
  const refresh = async (value, message) => {
    scenario.value = value;
    const previous = await button('Check current status').elementHandle();
    await previous.click();
    await previous.waitForElementState('hidden');
    await page.getByText(message).waitFor();
    assert.equal(await page.getByText(/^Received |sandbox gift was received/).count(),0);
    assert.equal(scenario.requests.at(-1).action,'status');
    assert.equal(scenario.requests.filter(p=>p.payment_token).length,1);
    assert.equal(scenario.sdkLoads,1);
  };

  for (const invalid of [{available:false},{sandbox:false},{currencies:['USD']},{monthly_allowed:undefined},
    {currencies:['USD','JPY']},{recurring_allowed:true}]) {
    await start({form:invalid});
    await page.getByText('Sandbox checkout is on hold.').waitFor();
    assert.equal(scenario.challenges,0);
    assert.equal(scenario.sdkLoads,0);
  }
  for (const params of ['&frequency=daily','&fund='+funds[0].id+'&fund='+funds[1].id,'&frequency=monthly&frequency=once']) {
    await start({},params);
    await page.getByText('Sandbox checkout is on hold.').waitFor();
    assert.equal(scenario.challenges,0);
  }
  const legacy=[41,44,45,46,47].map(n=>target.organization.slice(0,-2)+n);
  for (const id of [...legacy,randomUUID()]) {
    await start({},'&fund='+id);
    await page.getByText(/This TEST designation is unavailable/).waitFor();
    assert.equal(await page.locator('form').count(),0);
    assert.deepEqual(scenario.requests.map(r=>r.action),['form']);
    assert.equal(scenario.challenges,0);
  }
  const previous=[47,41,42,43,44,45,46].map((n,i)=>({id:target.organization.slice(0,-2)+n,
    label:['Where Most Needed','Online','Youth','Kids','SowGo Outreach','Online B','Online C'][i],purpose:'charitable_contribution'}));
  for (const ready of [true,false]) {
    const old={form:{funds:previous,confirmation_ready:ready}};
    await start(old);
    await page.getByText(/Preview only|TEST payment verification is unavailable/).waitFor();
    assert.equal(await page.locator('#donor-fund').inputValue(),funds[0].id);
    assert.deepEqual(await page.locator('#donor-fund option').allTextContents(),outer);
    assert.equal(await page.locator('#donor-frequency :checked').inputValue(),'monthly');
    assert.equal(await page.locator('#donor-name,#donor-email,#test-request-reference').count(),0);
    assert(await page.locator('#donor-amount').isEditable());
    assert(await button('Continue to secure payment').isDisabled());
    await page.locator('form.giving-form').evaluate(form=>form.requestSubmit());
    assert.deepEqual(scenario.requests.map(r=>r.action),['form']);
    assert.equal(scenario.sdkLoads+scenario.challenges,0);
    await start(old,'&fund='+funds[3].id);
    assert.equal(await page.locator('#donor-outreach :checked').inputValue(),funds[3].id);
    await start(old,'&fund='+legacy[4]);
    await page.getByText(/This TEST designation is unavailable/).waitFor();
  }
  console.log('PASS old seven-link server displays the approved nine for review only. Neither Query state can unlock payment on it.');
  const priorNames={'21132':'Outreach Monthly Partner','21131':'Outreach One-Time','1214':"Children's",'1215':'Youth'};
  const priorFunds=eligible.map((row,i)=>({...row,label:priorNames[funds[i].code] ?? row.label}));
  for (const n of [8,9]) {
    await start({form:{funds:priorFunds.slice(0,n)}},'&fund='+funds[2].id);
    assert.equal(await page.locator('#donor-outreach :checked + span').textContent(),'Monthly Partner');
    assert.equal(await page.locator('.summary li div').evaluate(el=>el.firstChild.textContent),'SowGo Outreach Monthly Partner');
    assert.deepEqual(await page.locator('#donor-fund option').allTextContents(),outer);
    assert(await button('Continue to secure payment').isDisabled());
    assert.equal(scenario.sdkLoads+scenario.challenges,0);
    assert.deepEqual(scenario.requests.map(r=>r.action),['form']);
  }
  for (const stale of [funds,[{...eligible[0],purpose:'unknown'},...eligible.slice(1)],eligible.slice(1),eligible.toReversed(),[...eligible,{id:legacy[4],label:'Where Most Needed'}],
    [{...eligible[0],label:'Where Most Needed'},...eligible.slice(1)],[{...eligible[0],id:legacy[4]},...eligible.slice(1)]]) {
    await start({form:{funds:stale}});
    await page.getByText(/TEST fund list is unavailable/).waitFor();
    assert.equal(await page.locator('form').count(),0);
    assert.equal(scenario.challenges,0);
  }
  for (const {id,label,code} of funds) {
    await start({},'&fund='+id);
    const outreachChoice = ['21132','21131','4144',''].includes(code);
    const selected = page.locator(outreachChoice?'#donor-outreach :checked':'#donor-fund');
    assert.equal(await selected.inputValue(),id);
    if (outreachChoice) {
      assert.equal(await page.locator('#donor-fund').inputValue(),'outreach');
      assert.deepEqual(await page.locator('#donor-outreach label').allTextContents(),radioLabels);
    } else assert.equal(await page.locator('#donor-fund option:checked').innerText(),label);
    await choose('once');
    assert.equal(await selected.inputValue(),id);
    assert.deepEqual(scenario.requests.map(r=>r.action),['form']);
  }
  console.log('PASS nine exact TEST designations, explicit links retained, five retired links rejected, stale or mislabelled forms held.');
  const assertVerificationUnavailable = async (actions) => {
    await page.getByRole('alert').filter({hasText:/TEST payment verification is unavailable. No payment was submitted/}).waitFor();
    assert.equal(await page.locator('#donor-name, #donor-email, #nmi-save').count(),0);
    assert(await page.locator('#donor-amount').isEditable());
    assert(await button('Continue to secure payment').isDisabled());
    assert.equal(await button('Give in sandbox').count(),0);
    await page.locator('form.giving-form').evaluate(form=>form.requestSubmit());
    assert.deepEqual(scenario.requests.map(r=>r.action),actions);
    assert.equal(scenario.sdkLoads,0);
  };
  for(const [delivery,message] of [['claimed','being prepared'],['sent','Delivery has not been confirmed'],
      ['delivered','provider confirmed delivery'],['failed','could not be delivered']]) {
    await start({saleResult:value=>({...value,receipt:{...value.receipt,delivery}})});
    await enter('once','USD');
    await button('Complete test fields').click();
    await button('Give in sandbox').click();
    await page.getByText(message,{exact:false}).waitFor();
    assert.equal(scenario.requests.filter(r=>r.action==='execute').length,1);
  }
  console.log('PASS receipt processing, accepted, delivered and failed messages without another gift.');
  for (const confirmation_ready of [false,undefined,null,'true']) {
    await start({form:{confirmation_ready}});
    assert.equal(await page.locator('#donor-fund').inputValue(),funds[0].id);
    assert.deepEqual(await page.locator('#donor-fund option').allTextContents(),outer);
    assert.equal(await page.locator('#donor-frequency :checked').inputValue(),'monthly');
    await choose('once');
    await page.locator('#donor-currency').selectOption('CAD');
    assert.equal(await page.locator('#donor-fund').inputValue(),funds[0].id);
    await assertVerificationUnavailable(['form']);
    assert.equal(scenario.challenges,0);
    assert.equal(await page.locator('#test-request-reference').count(),0);
  }
  await start({form:{confirmation_ready:true},
    createReply:{sandbox:true,status:'confirmation_unavailable',retry_automatically:false}});
  await enter('once','USD');
  await assertVerificationUnavailable(['form','create']);
  assert.equal(scenario.challenges,1);
  assert.equal(await page.locator('#donor-frequency :checked').inputValue(),'once');
  console.log('PASS offline TEST verification unavailable at form load or create. Selectors retained, no payment or status requests.');
  // A new local worksheet remains available while either Query or the server rollout is pending.
  for (const state of [{confirmation_ready:false},{line_frequencies:undefined},{funds:eligible.slice(0,8)}]) {
    await start({form:state});
    await page.locator('#donor-amount').fill('2.35');
    await choose('weekly');
    await button('Add another designation').click();
    await outreach(funds[8].id,'-2');
    await choose('biweekly','-2');
    await page.locator('#donor-amount-2').fill('1.65');
    await page.getByText('USD 4.00',{exact:true}).waitFor();
    await button('Remove gift 1').click();
    await page.getByText('USD 1.65',{exact:true}).waitFor();
    assert.equal(await page.locator('#donor-frequency-2 :checked').inputValue(),'biweekly');
    assert.equal(await page.locator('#donor-outreach-2 :checked').inputValue(),funds[8].id);
    assert(await button('Continue to secure payment').isDisabled());
    await page.locator('form.giving-form').evaluate(form=>form.requestSubmit());
    assert.deepEqual(scenario.requests.map(r=>r.action),['form']);
    assert.equal(scenario.sdkLoads+scenario.challenges,0);
  }
  await start({saleResult:()=>({sandbox:true,status:'confirmation_unavailable',retry_automatically:false})});
  await enter('once','USD');
  await button('Complete test fields').click();
  await twice(button('Give in sandbox'));
  await page.getByRole('alert').filter({hasText:/verification is unavailable.*Do not submit another gift/}).waitFor();
  await page.getByText('Order '+scenario.value.session_id).waitFor();
  assert.equal(await page.getByText(/No payment was submitted/).count(),0);
  assert.deepEqual(scenario.requests.map(r=>r.action),['form','create','execute']);
  assert(await button('Check status').isEnabled());
  console.log('PASS editable local review only when unverified or missing capabilities. Execute guard preserves order ID with no replay.');

  // Require a visible choice, including on a forged submit which bypasses HTML required checks.
  await start();
  await page.locator('#donor-amount').fill('2.00');
  await page.locator('#donor-name').fill('Offline fixture');
  await page.locator('#donor-email').fill('offline@example.invalid');
  const submitUnchecked = () => page.locator('form.giving-form').evaluate(form=>form.dispatchEvent(new Event('submit',{cancelable:true})));
  await page.locator('#donor-fund').selectOption('outreach');
  assert.equal(await page.locator('#donor-outreach :checked').count(),0);
  await submitUnchecked();
  await page.getByText('Select a designation and frequency for every gift.').waitFor();
  await page.locator('#donor-fund').selectOption(funds[0].id);
  await page.locator('#donor-frequency :checked').evaluate(el=>el.checked=false);
  await submitUnchecked();
  await page.getByText('Select a designation and frequency for every gift.').waitFor();
  assert.deepEqual(scenario.requests.map(r=>r.action),['form']);

  // Simulate historical receipt captions linked to the correct immutable leg.
  await start({saleResult:value=>({...value,receipt:{...value.receipt,
    funds:value.receipt.funds.map((row,i)=>({...row,leg_id:value.legs.find(leg=>leg.fund_id===row.fund_id).id,
      fund:priorNames[funds[i].code] ?? row.fund}))}})});
  await page.locator('#donor-currency').selectOption('CAD');
  await page.locator('#donor-name').fill('Offline fixture');
  await page.locator('#donor-email').fill('offline@example.invalid');
  const choices=['once','monthly','weekly','biweekly','monthly','once','weekly','monthly','once'];
  const expected=[];
  for (const [i,fund] of funds.entries()) {
    const suffix=i?'-'+(i+1):'';
    if (i) await button('Add another designation').click();
    const select=page.locator('#donor-fund'+suffix);
    assert.equal(await select.inputValue(),funds[0].id);
    assert.equal(await page.locator('#donor-frequency'+suffix+' :checked').inputValue(),'monthly');
    assert.deepEqual(await page.locator('#donor-frequency'+suffix+' label').allTextContents(),frequencies);
    await page.locator('#donor-amount'+suffix).fill(String(i+1));
    if (i===1) {
      await button('Continue to secure payment').click();
      await page.locator('.availability').filter({hasText:'Choose a different designation for each gift.'}).waitFor();
      assert.deepEqual(scenario.requests.map(r=>r.action),['form']);
    }
    if (['21132','21131','4144',''].includes(fund.code)) await outreach(fund.id,suffix);
    else await select.selectOption(fund.id);
    await choose(choices[i],suffix);
    expected.push({fund_id:fund.id,amount_minor:String((i+1)*100),frequency:choices[i]});
  }
  assert(await button('Add another designation').isDisabled());
  assert.deepEqual(await page.locator('.summary li div').evaluateAll(names=>names.map(el=>el.firstChild.textContent)),
    funds.map(f=>f.label));
  await twice(button('Continue to secure payment'));
  await button('Complete test fields').click();
  const confirmMixed=button('Confirm test gifts');
  assert(await confirmMixed.isDisabled());
  for (const [i,fund] of funds.entries()) {
    const interval=frequencies[['monthly','once','weekly','biweekly'].indexOf(choices[i])];
    await page.getByText(fund.label+' — CAD '+(i+1)+'.00 · '+interval,{exact:true}).waitFor();
  }
  await page.locator('#nmi-save').check();
  await twice(confirmMixed);
  await page.getByText('Received CAD 45.00').waitFor();
  assert.deepEqual(await page.locator('#nmi-giving-app li').allTextContents(),
    funds.map((f,i)=>f.label+' — CAD '+(i+1)+'.00'));
  assert.deepEqual(scenario.requests.map(r=>r.action),['form','create','execute']);
  assert.equal(scenario.requests[1].frequency,'mixed');
  assert.deepEqual(scenario.requests[1].lines,expected);
  assert.equal(scenario.requests[2].save_method,true);
  assert.equal(scenario.requests[2].payment_token,token);
  assert.equal(scenario.requests[2].leg_id,scenario.value.legs.at(-1).id);
  assert.deepEqual(await page.evaluate(()=>window.metrics),{checks:1,mounts:1,completed:1,destroys:1});
  await page.getByText('Tithe — CAD 2.00 monthly',{exact:true}).waitFor();
  await page.getByText('St Thomas Missions Payments — CAD 8.00 monthly',{exact:true}).waitFor();
  const schedule=scenario.value.recurring.find(row=>row.frequency==='biweekly');
  page.once('dialog',d=>d.accept());
  await twice(button('Cancel gift every 2 weeks'));
  await page.getByText('Gift every 2 weeks · cancelled').waitFor();
  assert.equal(scenario.requests.at(-1).instruction_id,schedule.id);
  assert.equal(scenario.value.recurring.filter(row=>row.status==='cancelled').length,1);
  assert.equal(scenario.requests.filter(r=>r.payment_token).length,1);
  console.log('PASS exact choices required, duplicates blocked, nine independent gifts, mixed frequencies, one token and scoped cancellation.');
  for (const [frequency,caption] of [['weekly','Start weekly test gift'],['biweekly','Start test gift every 2 weeks']]) {
    await start();
    await enter(frequency,'USD');
    await button('Complete test fields').click();
    assert(await button(caption).isDisabled());
    await page.locator('#nmi-save').check();
    await twice(button(caption));
    await page.getByText('Received USD 12.03').waitFor();
    assert.equal(scenario.requests[1].frequency,frequency);
    assert.equal(scenario.requests[1].lines[0].frequency,frequency);
    assert.equal(scenario.requests[2].save_method,true);
  }

  for (const currency of ['USD','CAD']) {
    for (const mode of ['once','monthly','multiple']) {
      const monthly=mode==='monthly';
      const multiple=mode==='multiple';
      const frequency=monthly?'monthly':'once';
      await start();
      assert.equal(await page.locator('#donor-frequency :checked').inputValue(),'monthly');
      assert.deepEqual(await page.locator('#donor-frequency label').allTextContents(),frequencies);
      assert.equal(await page.locator('#donor-amount').inputValue(),'');
      const reference=await page.locator('#test-request-reference').textContent();
      assert.match(reference,/^[0-9a-f-]{36}$/);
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
      assert.equal(created.request_key,reference);
      assert.notEqual(created.capability,reference);
      assert.equal(created.currency,currency);
      assert.equal(created.frequency,frequency);
      assert.equal(created.starts_on,undefined);
      assert.deepEqual(created.lines,[{fund_id:funds[0].id,amount_minor:'1203',frequency},
        ...multiple?[{fund_id:funds[3].id,amount_minor:'199',frequency}]:[]]);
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
      // Check a separate status read. The completed session itself still says
      // success even when all posted gifts were subsequently refunded.
      const result = structuredClone(scenario.value);
      const original = result.receipt;
      const [online, outreach] = created.lines.map(line=>result.legs.find(l=>l.fund_id===line.fund_id));
      online.status = multiple ? 'partially_refunded' : 'refunded';
      if (multiple) outreach.status = 'settled';
      const revised = {...result, receipt:{
        ...original, sandbox:true, delivery:'held', session_status:online.status,
        intended_minor:original.total_minor, original_minor:original.total_minor, adjustment_minor:multiple?'203':'1203',
        refunded_minor:multiple?'203':'1203', total_minor:multiple?'1199':'0',
        funds:original.funds.map((row,i)=>({...row, leg_id:i?outreach.id:online.id,
          original_minor:row.amount_minor, amount_minor:i?'199':multiple?'1000':'0',
          refunded_minor:i?'0':multiple?'203':'1203'})),
      }};
      if (!monthly) {
        const pending = /adjustment is awaiting confirmation/;
        const checkUnconfirmed = async value => {
          await refresh(value,pending);
          assert.equal(await page.getByText(/Remaining gift |Refunded |Original gift /).count(),0);
        };
        await checkUnconfirmed(result); // Legacy immutable receipt still shows gross.
        await checkUnconfirmed({...result,receipt:null});
        for (const mutate of [
          v=>v.receipt.currency=currency==='USD'?'CAD':'USD',
          v=>v.receipt.session_id=randomUUID(),
          v=>v.receipt.total_minor='99',
          v=>v.receipt.adjustment_minor='5000',
          v=>v.receipt.intended_minor='999',
          v=>v.receipt.funds[0].amount_minor='1',
          v=>v.receipt.funds[0].leg_id=randomUUID(),
          v=>v.legs.at(-1).status='settled',
        ]) {
          const invalid = structuredClone(revised);
          mutate(invalid);
          await checkUnconfirmed(invalid);
        }
      }
      await refresh(revised,multiple?/partially refunded/:/fully refunded/);
      await page.getByText('Refunded '+currency+(multiple?' 2.03':' 12.03'),{exact:true}).waitFor();
      await page.getByText('Remaining gift '+currency+(multiple?' 11.99':' 0.00')).waitFor();
      await page.getByText('General Offering — '+currency+(multiple?' 10.00':' 0.00'),{exact:true}).waitFor();
      if (multiple) await page.getByText('SowGo Outreach One Time — '+currency+' 1.99').waitFor();
      assert.equal(scenario.requests.filter(p=>p.action==='execute').length,1);
      if (monthly) {
        await page.getByText('General Offering — '+currency+' 12.03 monthly').waitFor();
        await page.getByText('Next payment on 2027-02-28 UTC').waitFor();
        page.once('dialog',d=>d.accept());
        await twice(button('Cancel monthly gift'));
        await page.getByText('Monthly gift · cancelled').waitFor();
        const cancel=scenario.requests[4];
        assert.equal(cancel.operation,'recurring_cancel');
        assert.equal(cancel.instruction_id,scenario.value.recurring[0].id);
        assert.equal(cancel.session_id,executed.session_id);
        assert.equal(cancel.leg_id,executed.leg_id);
        assert(!('payment_token' in cancel));
        assert.equal(scenario.requests.length,5);
      }
    }
    // Inspect a voided authorization through a read-only status result. Never
    // issue an authorization or void from this client.
    await start({mutate:v=>v.legs[0].status='authorized'});
    await enter('once',currency);
    await page.getByText(/order could not be verified/).waitFor();
    scenario.value.legs[0].status='voided';
    scenario.value.receipt=null;
    await button('Check status').click();
    await page.getByText(/test authorization was voided/).waitFor();
    assert.equal(await page.getByText(/^Received |Remaining gift |Refunded /).count(),0);
    assert.equal(scenario.sdkLoads,0);
    assert.deepEqual(scenario.requests.map(r=>r.action),['form','create','status']);
  }
  console.log('PASS offline USD/CAD full and partial refund displays, stale or inconsistent receipt suppression, monthly cancellation after refund, void status with no posted gift shown.');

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
    v=>v.legs[0].id=v.legs[1].id,v=>v.legs[0].amount_minor='2',v=>v.legs[0].frequency='weekly',v=>delete v.legs[0].frequency,v=>v.legs[1].status='settled']) {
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
  await start({blockCreate:true});
  await enter('once','USD');
  await page.getByText(/If you already submitted a similar gift, do not submit another/).waitFor();
  assert.equal(scenario.sdkLoads,0);
  assert.deepEqual(scenario.requests.map(r=>r.action),['form','create']);
  // Simulate a lost sale response and delayed read-back. No second payment
  // token, sale, or card fields may be requested even if the response times out.
  await start({unknown:true});
  await enter('once','CAD',true);
  await page.locator('#nmi-save').check();
  await button('Complete test fields').click();
  await twice(button('Give in sandbox'));
  await page.getByText('Received CAD 14.02').waitFor();
  assert.deepEqual(scenario.requests.map(r=>r.action),['form','create','execute','status']);
  assert.equal(scenario.requests.filter(r=>r.payment_token).length,1);
  // Compress only the simulated deadlines and delays in the test page.
  await page.addInitScript(() => {
    const later = window.setTimeout.bind(window);
    window.setTimeout = (fn, ms, ...args) =>
      later(fn, [1000,2000,4000].includes(ms) ? 20 : [5000,45000].includes(ms) ? 300 : ms, ...args);
  });
  const pending = value => ({...value, status:'pending', operation_status:'review', receipt:null,
    legs:value.legs.map(leg=>({...leg,status:'created'}))});
  const declined = value => ({...value, status:'declined', receipt:null,
    legs:value.legs.map(leg=>({...leg,status:'failed'}))});
  const payOnce = async (options, multi=false, amount) => {
    await start(options);
    await enter('once','USD',multi,amount);
    if (multi) await page.locator('#nmi-save').check();
    await button('Complete test fields').click();
    await twice(button('Give in sandbox'));
  };
  const verifyReads = count => {
    const [,created,executed,...reads]=scenario.requests;
    assert.equal(executed.action,'execute');
    assert.equal(executed.operation,'sale');
    assert.equal(executed.capability,created.capability);
    assert.equal(scenario.requests.filter(r=>r.payment_token).length,1);
    assert.equal(scenario.sdkLoads,1);
    assert.equal(reads.length,count);
    for(const read of reads)assert.deepEqual(read,{action:'status',organization_id:target.organization,
      session_id:executed.session_id,capability:created.capability});
  };
  let polling = 0;
  await payOnce({saleResult:pending,statusResult:value=>++polling===1?pending(value):value});
  await page.getByText('Received USD 12.03').waitFor();
  verifyReads(2);
  await payOnce({saleResult:declined});
  await page.getByText(/test payment was declined/).waitFor();
  verifyReads(0);
  await payOnce({saleResult:pending,statusResult:declined});
  await page.getByText(/test payment was declined/).waitFor();
  verifyReads(1);
  await payOnce({saleResult:value=>({...value,status:'partial',
    legs:value.legs.map(leg=>leg.fund_id===funds[3].id?{...leg,status:'failed'}:leg),
    receipt:{...value.receipt,total_minor:'1203',funds:value.receipt.funds.slice(0,1)}})},true);
  await page.getByText(/Some designations succeeded/).waitFor();
  await page.getByText('Received USD 12.03').waitFor();
  verifyReads(0);
  for (const statusResult of [
    pending,
    value=>({...value,session_id:randomUUID()}),
    value=>({...value,sandbox:false}),
    value=>({...value,status:'pending'}),
    value=>({...value,receipt:{...value.receipt,total_minor:'1'}}),
  ]) {
    await payOnce({saleResult:pending,statusResult});
    await page.getByText(/could not confirm.*Do not submit another gift/).waitFor();
    await page.getByText('Order '+scenario.value.session_id).waitFor();
    assert.equal(await page.getByText(/Received |was received|was declined|payment failed|is pending/).count(),0);
    assert.equal(await button('Give in sandbox').count(),0);
    verifyReads(3);
    scenario.statusResult=undefined;
    await twice(button('Check status'));
    await page.getByText('Received USD 12.03').waitFor();
    verifyReads(4);
  }
  // Capture is provisional even when the session says success and a held
  // receipt already exists. A status read can omit operation_status.
  await page.addInitScript(() => {
    window.sawSuccess = false;
    window.addEventListener('DOMContentLoaded', () => {
      const root = document.querySelector('#nmi-giving-app');
      new MutationObserver(() => {
        if (/Received USD|gift was received|Receipt delivery is on hold|Some designations succeeded/.test(root.innerText))
          window.sawSuccess = true;
      }).observe(root, {childList:true, subtree:true});
    });
  });
  const payFive = (options, multi=false) => payOnce(options, multi, '5.00');
  const checkGift = async count => {
    verifyReads(count);
    const [,created,executed] = scenario.requests;
    assert.equal(created.lines[0].amount_minor,'500');
    assert.equal(created.lines[0].fund_id,funds[0].id);
    assert.equal(executed.payment_token,token);
    assert.equal(executed.session_id,scenario.value.session_id);
    assert.deepEqual(await page.evaluate(()=>window.metrics),{checks:1,mounts:1,completed:1,destroys:1});
    assert.equal(await button('Give in sandbox').count(),0);
    assert.equal(await button('Complete test fields').count(),0);
  };
  const unconfirmed = async (reads, previouslySettled=false) => {
    await page.getByText(/could not confirm.*Do not submit another gift/).waitFor();
    await page.getByText('Order '+scenario.value.session_id).waitFor();
    assert.equal(await page.getByText(/Received |was received|was declined|payment failed|Receipt delivery|remaining gift|Some designations succeeded/i).count(),0);
    if (!previouslySettled) assert.equal(await page.evaluate(()=>window.sawSuccess),false);
    await checkGift(reads);
  };
  const received = async reads => {
    await page.getByText('Received USD 5.00').waitFor();
    await page.getByText('Your sandbox gift was received.').waitFor();
    await checkGift(reads);
  };
  const captured = v => ({...v,legs:v.legs.map((leg,i)=>i===0?{...leg,status:'captured'}:leg)});
  const capturedSale = v => ({...captured(v),operation_status:'captured'});
  await payFive({saleResult:capturedSale,statusResult:captured});
  await unconfirmed(3);
  scenario.statusResult=undefined;
  await twice(button('Check status'));
  await received(4);
  scenario.statusResult=captured;
  await twice(button('Check current status'));
  await unconfirmed(5,true);
  for (const statusResult of [captured,pending]) {
    await payFive({saleResult:pending,statusResult});
    await unconfirmed(3);
  }
  let attempts = 0;
  await payFive({saleResult:capturedSale,statusResult:v=>++attempts===1?captured(v):v});
  await received(2);
  const review = v => ({...v,operation_status:'review'});
  await payFive({saleResult:review,statusResult:review});
  await unconfirmed(3);
  await payFive({saleResult:v=>({...captured(v),operation_status:'settled'}),statusResult:captured},true);
  await unconfirmed(3);

  // Once the donor sees an adjustment, stale v1 cannot restore gross success.
  const adjusted = v => ({...v,legs:v.legs.map(leg=>({...leg,status:'refunded'})),receipt:{...v.receipt,
    session_status:'refunded',refund_id:randomUUID(),original_receipt_id:randomUUID(),
    delivery:'held',intended_minor:'500',original_minor:'500',adjustment_minor:'500',
    refunded_minor:'500',total_minor:'0',funds:[{leg_id:v.legs[0].id,fund:'General Offering',
    tax_eligible:true,original_minor:'500',refunded_minor:'500',amount_minor:'0'}]}});
  const refunded = async reads => {
    await page.getByText('Your sandbox gift was fully refunded.').waitFor();
    await page.getByText('Original gift USD 5.00').waitFor();
    await page.getByText('Refunded USD 5.00').waitFor();
    await page.getByText('Remaining gift USD 0.00').waitFor();
    assert.equal(await page.getByText(/^Received |sandbox gift was received/).count(),0);
    await checkGift(reads);
  };
  await payFive({saleResult:v=>({...v,operation_status:'settled'})});
  await received(0);
  const gross=scenario.value;
  const revised=adjusted(gross);
  await refresh({...gross,legs:revised.legs},/adjustment is awaiting confirmation/);
  await checkGift(1);
  await refresh(revised,/fully refunded/);
  await refunded(2);
  scenario.value=gross;
  await twice(button('Check current status'));
  await unconfirmed(3,true);
  scenario.value={...revised,receipt:{...revised.receipt,delivery:'delivered'}};
  await twice(button('Check status'));
  await refunded(4);
  await page.getByText(/provider confirmed delivery/).waitFor();
  await payFive({saleResult:adjusted});
  await refunded(0);

  await start({draft:true});
  await enter('monthly','USD',false,'5.00');
  await page.locator('#nmi-save').check();
  await button('Complete test fields').click();
  await twice(button('Start monthly test gift'));
  await page.getByText('Monthly gift · draft').waitFor();
  await unconfirmed(0);
  assert.equal(await button('Cancel monthly gift').count(),1);
  const failure = v => ({...declined(v),operation_status:'failed'});
  await payFive({saleResult:failure});
  await page.getByText(/test payment was declined/).waitFor();
  await checkGift(0);
  const inconsistent = v => review(failure(v));
  await payFive({saleResult:inconsistent,statusResult:inconsistent});
  await unconfirmed(3);
  await payFive({saleResult:v=>({...v,status:'partial',operation_status:'failed',
    legs:v.legs.map(leg=>leg.fund_id===funds[3].id?{...leg,status:'failed'}:leg),
    receipt:{...v.receipt,total_minor:'500',funds:v.receipt.funds.slice(0,1)}})},true);
  await page.getByText(/Some designations succeeded/).waitFor();
  await page.getByText('Received USD 5.00').waitFor();
  await checkGift(0);
  console.log('PASS 13 offline settlement and receipt cases. Bounded reads, no premature success, no gross restoration after refund, no sale retry.');

  await payOnce({});
  await page.getByText('Received USD 12.03').waitFor();
  await page.addInitScript(() => {
    const request=window.fetch;
    window.fetch=(url,init)=>{
      if (init?.body && ['status','execute'].includes(JSON.parse(init.body).action))
        return new Promise(()=>{});
      return request(url,init);
    };
  });
  await payOnce({});
  await page.getByText(/could not confirm.*Do not submit another gift/).waitFor();
  await page.getByText('Order '+scenario.value.session_id).waitFor();
  assert.deepEqual(scenario.requests.map(r=>r.action),['form','create']);
  assert.equal(await button('Give in sandbox').count(),0);
  console.log('PASS offline confirmation · bounded status reads, lost sale reply, late success, decline, partial, inconsistent order, timeouts, no resubmission.');
  assert.deepEqual(errors,[]);
  console.log('PASS offline donor preview · USD/CAD once, monthly and cancellation, two designations, one completed card token, double-submit and unknown result guards, held/merchant/leg checks. No external requests.');
} finally {
  await browser.close();
}
