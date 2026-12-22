// Chromium exercises the report locally, with no account or network access.
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {readFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
const {chromium} = createRequire(new URL('../backend-tests/package.json',import.meta.url))('playwright');
const read = name => readFile(new URL('reports/'+name,import.meta.url),'utf8');
const pageShell = (await read('index.html')).replace('<link rel="stylesheet" href="reports.css">','')
  .replace('<script src="reports.js"></script>','');
const css = await read('reports.css'), script = await read('reports.js');
const browser = await chromium.launch({
  executablePath:process.env.TEST_CHROMIUM_BIN || (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined),
  args:['--disable-background-networking','--host-resolver-rules=MAP * ~NOTFOUND'],
});
const funds = [
  ['1211','General Offering'],['1212','Tithe'],['21132','Outreach Monthly Partner'],
  ['21131','Outreach One Time Offering'],['1217','Guest Minister'],['1214',"Children's"],
  ['1215','Youth'],['4144','St Thomas Mission Trip'],
].map(([code,name]) => ({code,name,mapped:['1211','1212','21131'].includes(code)}));
const entry = {
  day:'2026-12-22', currency:'USD', amount_minor:'500', kind:'gift', fund_code:'1211',
  fund:'General Offering', designation:'Online', session_id:'fixture-order-one', transaction_id:'fixture-transaction-one',
};
const review = {
  day:entry.day, status:'review', operation:'sale', amount_minor:'500', currency:'USD',
  session_id:'fixture-review', fund:'Where Most Needed', designation:'Online',
};
const fixture = {
  merchant:'1376550', sandbox:true, as_of:'2026-12-22T14:15:00Z', timezone:'UTC', can_export:true, funds,
  entries:[
    entry,
    {...entry, amount_minor:'-125',kind:'refund',transaction_id:'fixture-refund'},
    {...entry, currency:'CAD', amount_minor:'610',session_id:'fixture-cad',transaction_id:'cad-only',
      fund:'Outreach One Time Offering', designation:'SowGo Outreach', fund_code:'21131'},
    {...entry, amount_minor:'25',day:'2026-12-21',fund_code:null,fund:'Unlinked',session_id:'unlinked',
      transaction_id:null, designation:' \t=SUM(1,2)'},
  ],
  recurring:[{donor_id:'fixture-77',fund:'Tithe',currency:'USD',amount_minor:'2200',status:'active',next_date:'2027-01-22'}],
  queue:[review,{...review,currency:'CAD',amount_minor:'1234',status:'failed',fund:'<img src=x>',session_id:'fixture-failed'}],
};
try {
  const page = await browser.newPage({offline:true,viewport:{width:1260,height:950}});
  const errors = [], requests = [];
  page.on('pageerror',e => errors.push(e.message));
  await page.route('**/*',route => {requests.push(route.request().url());return route.abort();});
  page.setDefaultTimeout(2500);
  const text = selector => page.locator(selector).innerText();
  const rows = () => page.locator('tbody tr').evaluateAll(trs => trs.map(tr=>Array.from(tr.cells,c=>c.innerText)));
  const load = async (report,snapshot=false) => {
    await page.setContent(pageShell);
    await page.addStyleTag({content:css});
    await page.evaluate(({report,snapshot}) => {
      window.givingReportSnapshot=snapshot;
      window.readGivingReport=async()=>report;
    },{report,snapshot});
    await page.addScriptTag({content:script});
    await page.waitForSelector('#report:visible,#issue:visible');
  };
  await load(fixture);
  assert.equal(await text('#usd'),'$4.00');
  assert.equal(await text('#cad'),'$6.10');
  assert.equal(await text('#queue-breakdown'),'1 in review · 1 failed');
  const summaries=await rows();
  assert.equal(summaries.length,9);
  assert.deepEqual(summaries[0],['General Offering','1211','Mapped','2','3.75','0.00']);
  assert.deepEqual(summaries[1],['Tithe','1212','Mapped','0','0.00','0.00']);
  assert.deepEqual(summaries[2].slice(-4),['Unmapped','—','—','—']);
  assert.deepEqual(summaries[8].slice(-3),['1','0.25','0.00']);
  await page.getByRole('button',{name:'General Offering'}).click();
  assert.equal((await rows()).length,2);
  assert.match(await text('tbody'),/fixture-transaction-one/);
  assert.doesNotMatch(await text('tbody'),/unlinked|fixture-review|cad-only/);
  await page.locator('#clear-filter').click();
  assert.equal((await rows()).length,4);
  const pending = page.waitForEvent('download');
  await page.locator('#export').click();
  const downloaded = await pending;
  assert.equal(downloaded.suggestedFilename(),'giving-test-1376550-entries-2026-12-22.csv');
  const csv = await readFile(await downloaded.path(),'utf8');
  assert.match(csv,/"'  =SUM\(1,2\)"/);
  assert.match(csv,/,-1.25,/);
  assert.match(csv,/,5.00,"fixture-transaction-one"/);
  assert.doesNotMatch(csv,/fixture-review/);
  await downloaded.delete();
  await page.click('#tab-routes');
  assert.deepEqual((await rows()).find(r=>r[0]==='Online'),['Online','2','3.75','0.00']);
  await page.keyboard.press('ArrowRight');
  assert.equal(await page.locator('#tab-days').getAttribute('aria-selected'),'true');
  assert.deepEqual((await rows())[0],['2026-12-22','3','3.75','6.10']);
  await page.click('#tab-recurring');
  assert.deepEqual((await rows())[0],['fixture-77','Tithe','Active','2027-01-22','USD','22.00']);
  await page.click('#queue-link');
  assert.match(await text('tbody'),/fixture-review/);
  assert.match(await text('tbody'),/<img src=x>/);
  assert.equal(await page.locator('tbody img').count(),0);
  await page.setViewportSize({width:360,height:800});
  for(const view of ['queue','recurring','entries','days','routes','funds']) {
    await page.click('#tab-'+view);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'mobile width '+view);
  }
  // Refresh a previously visible report after access is revoked.
  await page.evaluate(()=>{window.readGivingReport=async()=>{throw Error('private detail');};});
  await page.click('#refresh');
  assert.match(await text('#issue'),/Sign in/);
  assert.doesNotMatch(await text('body'),/private detail|General Offering|fixture-/);
  assert.equal(await page.locator('tbody').count(),0);
  assert.ok(await page.isDisabled('#export'));

  await load({...fixture,can_export:false,entries:[{...entry,amount_minor:'9007199254740993'}]});
  assert.equal(await text('#usd'),'$90,071,992,547,409.93');
  assert.ok(await page.isHidden('#export'));
  await load({...fixture,entries:[],queue:[review],recurring:[],funds:funds.map(f=>({...f,mapped:false}))},true);
  assert.match(await text('#as-of'),/Snapshot/);
  assert.ok(await page.isHidden('#refresh'));
  assert.equal(await text('#usd'),'$0.00');
  assert.equal(await text('#queue-count'),'1');
  assert.equal((await rows()).length,8);
  await page.click('#tab-entries');
  assert.ok(await page.isDisabled('#export'));
  assert.equal(await text('#grid'),'No ledger postings to show.');
  for(const bad of [
    {merchant:'other'}, {sandbox:false}, {funds:funds.slice(1)}, {entries:[{...entry,currency:'EUR'}]},
    {entries:[{...entry,fund_code:'1217'}]}, {entries:[{...entry,amount_minor:'5.00'}]},
  ]) {
    await load({...fixture,...bad});
    assert.ok(await page.isVisible('#issue'));
    assert.ok(await page.isHidden('#report'));
  }
  assert.deepEqual(errors,[]);
  assert.deepEqual(requests,[]);
  console.log('PASS offline TEST dashboard. Exact USD/CAD, signed refunds, unmapped funds, drill-down, schedules, queue, safe CSV, permissions, access loss, mobile layout, snapshot and invalid responses.');
} finally {
  await browser.close();
}
