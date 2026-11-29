// Chromium exercises the built donor preview against a real disposable SQL fixture.
// Every external payment, challenge and database transport is intercepted in-process.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {extname, resolve} from 'node:path';
import {createGivingHandler} from '../../supabase/functions/nmi-giving/gateway.mjs';
import {database, seed, f, form} from './nmi-execution-fixture.mjs';

const {chromium} = await import(process.env.TEST_PLAYWRIGHT_MODULE || 'playwright');
const checkoutScript = '/assets/js/nmi-public-giving.js';
const project = 'https://cccccccccccccccccccc.supabase.co';
const proofHost = 'https://deploy-preview-999--championlifechurch.netlify.app';
const secret = 'SYNTHETIC_NMI_SECRET_NOT_REAL';
const db = await database();
const requested = [];
const transactions = [];
const errors = [];
const unexpectedNetwork = [];
const queue = [];
const funds = [
  {fundId: f.mainFund, label: 'Foreign Missions', dollars: '100.00', minor: '10000', mid: 'synthetic-mid-main', processor: 'synthetic-main'},
  {fundId: f.youthFund, label: 'Local Missions', dollars: '45.00', minor: '4500', mid: 'synthetic-mid-youth', processor: 'synthetic-youth'},
  {fundId: 'b1000000-0000-4000-8000-000000000002', label: 'Main special', dollars: '10.00', minor: '1000', mid: 'synthetic-mid-main', processor: 'synthetic-main'},
];
const tokenize = {
  main: 'xxxxxx-xxxxxx-xxxxxx-xxxxxx',
  youth: 'yyyyyy-yyyyyy-yyyyyy-yyyyyy',
};
const fixtureFetch = async (url, init) => {
  try {
    if (url === project + '/rest/v1/rpc/nmi_giving_service') {
      const {p_action, p_org, p_payload} = JSON.parse(init.body);
      assert(!('payment_token' in p_payload));
      const result = await db.query('select nmi_giving_service($1,$2,$3) value', [p_action, p_org, p_payload]);
      return Response.json(result.rows[0].value);
    }
    if (url === 'https://challenges.cloudflare.com/turnstile/v0/siteverify') {
      return Response.json({success: true, action: 'nmi_giving', hostname: new URL(proofHost).hostname});
    }
    if (url === 'https://sandbox.nmi.com/api/v5/payments/sale') {
      const fund = queue.shift();
      const payment = JSON.parse(init.body);
      assert(fund, 'Unexpected duplicate sale');
      assert.equal(payment.processor_id, fund.processor);
      assert.equal(payment.amount, Number(fund.dollars));
      assert.equal(payment.payment_details.payment_token, 'synthetic-token-' + (fund.processor === 'synthetic-main' ? tokenize.main : tokenize.youth));
      assert.equal(payment.customer_receipt, false);
      assert.equal(init.headers.Authorization, secret);
      const row = {...fund, transaction: 'synthetic-preview-' + (transactions.length + 1), order: payment.order_details.order_id};
      transactions.push(row);
      return Response.json({response: '1', id: row.transaction, amount: row.dollars, currency: 'USD', processor_id: row.processor});
    }
    if (url === 'https://sandbox.nmi.com/api/query.php') {
      const row = transactions.find(item => item.transaction === new URLSearchParams(init.body).get('transaction_id'));
      assert(row);
      return new Response(
        `<nm_response><transaction><transaction_id>${row.transaction}</transaction_id><processor_id>${row.processor}</processor_id>` +
        `<currency>USD</currency><order_id>${row.order}</order_id><condition>pendingsettlement</condition>` +
        `<action><amount>${row.dollars}</amount><action_type>sale</action_type><success>1</success></action></transaction></nm_response>`,
        {headers: {'Content-Type': 'application/xml'}},
      );
    }
    unexpectedNetwork.push(url);
    throw Error('Unrecognized fixture request');
  } catch (error) {
    errors.push(new URL(url).pathname + ': ' + error.message);
    throw error;
  }
};
const gateway = createGivingHandler({
  project, enabled: true, acceptance_pin: {project, name: 'champion-life-nmi-giving-acceptance', origins: [proofHost]},
  origins: [proofHost], serviceKey: 'SYNTHETIC_SERVICE_KEY', publicKey: 'sb_publishable_SYNTHETIC',
  turnstileSecret: 'SYNTHETIC_CHALLENGE', pepper: 'SYNTHETIC_HASH_PEPPER_LONG_ENOUGH',
}, fixtureFetch, () => secret);
const contentTypes = {'.js': 'application/javascript', '.html': 'text/html', '.css': 'text/css'};
const staticHost = createServer(async (request, response) => {
  const pathname = new URL(request.url, 'http://127.0.0.1').pathname;
  const asset = resolve('dist', '.' + pathname);
  try {
    const bytes = await readFile(asset);
    response.writeHead(200, {'Content-Type': contentTypes[extname(asset)] || 'application/octet-stream'});
    response.end(bytes);
  } catch {
    response.writeHead(404).end();
  }
});

let browser;
try {
  await db.exec(seed);
  await db.query('update giving_funds set is_public=true where id=$1', [f.youthFund]);
  await db.query("update giving_processor_routes set mid_reference='synthetic-mid-youth' where id=$1", [f.youthRoute]);
  await db.query(
    "insert into giving_funds(id,organization_id,destination_id,name,code,tax_eligible,is_public) select $1,organization_id,destination_id,'Main special','main-special',true,true from giving_funds where id=$2",
    [funds[2].fundId, f.mainFund],
  );
  await db.query('insert into private.nmi_giving_form_funds(organization_id,form_id,fund_id) values($1,$2,$3),($1,$2,$4)', [f.org, form, f.youthFund, funds[2].fundId]);
  await db.query("insert into private.payments_nmi_routes(organization_id,gateway_id,route_id,processor_id,enabled,verified_at,proof_reference) values($1,$2,$3,'synthetic-youth',true,now(),'SYNTHETIC')", [f.org, f.nmi, f.youthRoute]);
  await db.query("insert into private.nmi_giving_route_proofs(organization_id,gateway_id,route_id,enabled,mid_reference,settlement_reference,merchant_reference,public_tokenization_key,verified_at,proof_reference) values($1,$2,$3,true,'synthetic-mid-youth','synthetic-youth','synthetic-merchant',$4,now(),'SYNTHETIC')", [f.org, f.nmi, f.youthRoute, tokenize.youth]);
  await db.exec('set role service_role');

  let preview = process.env.NMI_DONOR_PREVIEW_URL;
  if (preview && !/^https:\/\/(?:deploy-preview-\d+|[a-f0-9]{24})--championlifechurch\.netlify\.app\/?$/.test(preview)) {
    throw Error('Set NMI_DONOR_PREVIEW_URL to a Champion Life deploy preview.');
  }
  if (!preview) {
    await new Promise(resolveListening => staticHost.listen(0, '127.0.0.1', resolveListening));
    preview = 'http://127.0.0.1:' + staticHost.address().port;
  }
  const origin = new URL(preview).origin;
  browser = await chromium.launch(process.env.TEST_CHROMIUM_BIN ? {executablePath: process.env.TEST_CHROMIUM_BIN} : {});
  const context = await browser.newContext({serviceWorkers: 'block'});
  const javascript = body => ({contentType: 'application/javascript', body});
  await context.route('**/*', async route => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.origin === origin && ['GET', 'HEAD'].includes(request.method())) {
      if (url.pathname.endsWith('supabase-config.js')) return route.fulfill(javascript(`window.CHAMPION_LIFE_SUPABASE = {url:${JSON.stringify(project)}, publishableKey:"sb_publishable_SYNTHETIC"}`));
      if (url.pathname.endsWith('nmi-giving-config.js')) return route.fulfill(javascript(`window.CHAMPION_NMI_GIVING = {enabled:true, project:${JSON.stringify(project)}, origin:location.origin, siteKey:"SYNTHETIC"}`));
      if (url.pathname.endsWith('nmi-component.js')) return route.fulfill(javascript(`
        window.NmiSandboxComponent = {
          async createNmiToken() { return {testMode:true, merchantId:"synthetic-merchant", currencies:["USD"]}; },
          mountNmiPayments(container, options) {
            const button = document.createElement("button");
            button.type = "button"; button.textContent = "Tokenize synthetic card";
            button.onclick = () => options.onChange({complete:true, token:"synthetic-token-"+options.tokenizationKey});
            container.append(button); options.onFieldsAvailable();
            return {resetFields() {}, destroy() { container.replaceChildren(); }};
          }
        };
      `));
      return route.continue();
    }
    if (url.origin === 'https://cdn.jsdelivr.net') return route.fulfill(javascript(''));
    if (url.origin === 'https://challenges.cloudflare.com') {
      return route.fulfill(javascript('window.turnstile={render(_el,o){o.callback("synthetic-challenge");return 1},remove(){},reset(){}};'));
    }
    if (request.url() === project + '/functions/v1/nmi-giving') {
      const data = request.postDataJSON();
      if (data?.action === 'create' || data?.action === 'execute') {
        const safe = {...data};
        delete safe.payment_token;
        delete safe.capability;
        requested.push(safe);
      }
      const response = await gateway(new Request(request.url(), {
        method: request.method(), body: request.postData() ?? undefined,
        headers: {Origin: proofHost, 'CF-Connecting-IP': '192.0.2.1'},
      }));
      return route.fulfill({
        status: response.status, body: await response.text(),
        headers: {...Object.fromEntries(response.headers), 'access-control-allow-origin': origin},
      });
    }
    unexpectedNetwork.push(url.origin + url.pathname);
    return route.abort();
  });

  const page = await context.newPage();
  page.setDefaultTimeout(7000);
  page.on('pageerror', error => errors.push(error.message));
  const candidate = page.waitForResponse(response => new URL(response.url()).pathname === checkoutScript);
  await page.goto(origin + '/nmi-giving.html?organization=' + f.org + '&form=' + form);
  const script = await candidate;
  assert.equal(script.status(), 200);
  assert.deepEqual(await script.body(), await readFile('dist' + checkoutScript), 'Preview must render the exact built JavaScript');
  await page.getByLabel('Name', {exact:true}).fill('Synthetic Test');
  await page.getByLabel('Receipt email').fill('synthetic-preview@example.test');
  const add = page.getByRole('button', {name:'Add another designation'});
  await add.click();
  await add.click();
  const designatedFunds = [];
  const selectors = page.getByLabel('Designation', {exact: true});
  for (let index = 0; index < funds.length; index++) {
    const fundId = await selectors.nth(index).inputValue();
    const fund = funds.find(candidate => candidate.fundId === fundId);
    assert(fund);
    designatedFunds.push(fund);
    await page.getByLabel('Amount in USD', {exact: true}).nth(index).fill(fund.dollars);
  }
  assert.deepEqual(new Set(designatedFunds), new Set(funds));
  await page.getByRole('button', {name:'Continue to secure payment'}).click();
  queue.push(...designatedFunds);
  for (const fund of designatedFunds) {
    try {
      await page.getByRole('heading', {name: fund.label + ' — USD ' + fund.dollars, exact:true}).waitFor();
    } catch (error) {
      console.error(await page.locator('main').innerText(), errors, requested.map(item => item.action), transactions.map(item => item.transaction));
      throw error;
    }
    await page.getByRole('button', {name:'Tokenize synthetic card'}).click();
    const gift = page.getByRole('button', {name:'Give to ' + fund.label + ' in sandbox', exact:true});
    await gift.evaluate(button => { button.click(); button.click(); });
  }
  await page.getByText('Received: USD 155.00', {exact:true}).waitFor();
  const [create, ...execute] = requested;
  assert.deepEqual(create.lines, designatedFunds.map(fund => ({fund_id:fund.fundId, amount_minor:fund.minor})));
  assert.equal(execute.length, funds.length);
  assert.equal(new Set(execute.map(row => row.request_key)).size, funds.length);
  assert.equal(new Set(execute.map(row => row.leg_id)).size, funds.length);
  assert.deepEqual(queue, []);
  assert.deepEqual(errors, []);

  await db.exec('reset role');
  const {rows} = await db.query(
    `select line.fund_id, line.amount_minor::text, leg.id leg_id, leg.status, leg.provider_reference,
      route.mid_reference, (select count(*)::int from private.payments_operations op where op.leg_id=leg.id and op.operation='sale') sales
      from giving_session_lines line join giving_transaction_legs leg on leg.id=line.leg_id
      join giving_processor_routes route on route.id=(leg.route_snapshot->>'processor_route_id')::uuid
      where line.session_id=$1`, [execute[0].session_id],
  );
  const evidence = designatedFunds.map((fund, index) => {
    const row = rows.find(item => item.fund_id === fund.fundId);
    assert.equal(row.leg_id, execute[index].leg_id);
    assert.equal(row.amount_minor, fund.minor);
    assert.equal(row.mid_reference, fund.mid);
    assert.equal(row.provider_reference, transactions[index].transaction);
    assert.equal(row.status, 'captured');
    assert.equal(row.sales, 1);
    return {designation: fund.label, amountMinor: row.amount_minor, mid: row.mid_reference, processor: fund.processor,
      leg: row.leg_id, syntheticTransaction: row.provider_reference, state: row.status, saleCount: row.sales};
  });
  assert.deepEqual(unexpectedNetwork, []);
  console.log(JSON.stringify({status: 'PASS', preview: origin, receiptMinor: '15500', session: execute[0].session_id,
    providerNetworkCalls: 0, designations: evidence}, null, 2));
} finally {
  await browser?.close();
  if (staticHost.listening) await new Promise(close => staticHost.close(close));
  await db.close();
}
