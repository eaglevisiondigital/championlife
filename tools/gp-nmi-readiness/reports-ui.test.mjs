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
  ['1211','General Offering'],['1212','Tithe'],['21132','SowGo Outreach Monthly Partner'],
  ['21131','SowGo Outreach One Time'],['1217','Guest Minister'],['1214','Champion Kids'],
  ['1215','Champion Youth'],['4144','St Thomas Missions Payments'],
].map(([code,name]) => ({code,name,mapped:['1211','1212','21131'].includes(code)}));
const entry = {
  day:'2026-12-22', currency:'USD', amount_minor:'500', kind:'gift', fund_code:'1211',
  fund:'General Offering', designation:'Online', session_id:'fixture-order-one', transaction_id:'fixture-transaction-one', settlement_verified:true,
};
const captured = {...entry,settlement_verified:false,amount_minor:'999',session_id:'captured-only',transaction_id:'awaiting-sale'};
const legacy = {...entry,currency:'CAD',amount_minor:'330',session_id:'missing-flag',transaction_id:'old-cad'};
delete legacy.settlement_verified;
const review = {
  day:entry.day, status:'review', operation:'sale', amount_minor:'500', currency:'USD',
  session_id:'fixture-review', fund:'Where Most Needed', designation:'Online',
};
const fixture = {
  merchant:'1376550', sandbox:true, as_of:'2026-12-22T14:15:00Z', timezone:'UTC', can_export:true, funds,
  entries:[
    entry,
    {...entry, amount_minor:'-125',kind:'refund'},
    {...entry, currency:'CAD', amount_minor:'610',session_id:'fixture-cad',transaction_id:'cad-only',
      fund:'SowGo Outreach One Time', designation:'SowGo Outreach', fund_code:'21131'},
    {...entry, amount_minor:'25',day:'2026-12-21',fund_code:null,fund:'Unlinked',session_id:'unlinked',
      transaction_id:'unlinked-verified', designation:' \t=SUM(1,2)'},
    captured, legacy,
    {...entry,settlement_verified:false,kind:'refund',amount_minor:'-200',day:'2026-12-19',designation:'Unconfirmed'},
  ],
  recurring:[{donor_id:'fixture-77',fund:'Tithe',frequency:'biweekly',currency:'USD',amount_minor:'2200',status:'active',next_date:'2027-01-22'}],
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
  const exportView = async name => {
    const pending = page.waitForEvent('download');
    await page.locator('#export').click();
    const downloaded = await pending;
    assert.equal(downloaded.suggestedFilename(),'giving-test-1376550-'+name+'-2026-12-22.csv');
    const csv = await readFile(await downloaded.path(),'utf8');
    await downloaded.delete();
    return csv;
  };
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
  // Archived and corrected TEST RPC labels must identify the same fund by
  // code. Do not rewrite an unrelated or unnumbered posting by its text.
  const oldNames={'21132':'Outreach Monthly Partner','21131':'Outreach One-Time','1214':"Children's",
    '1215':'Youth','4144':'St Thomas Mission Trip'};
  const oldFunds=funds.map(f=>({...f,mapped:true,name:oldNames[f.code] ?? f.name}));
  const examples=[
    ['1211','General Offering','Online','100'],
    ['1214',"Children's",'Kids','200'],
    ['1215','Youth','Youth','300'],
    ['21131','Outreach One Time Offering','SowGo Outreach','400'],
    ['21132','Outreach Monthly Partner','SowGo Outreach','250'],
    ['4144','St Thomas Mission Trip','SowGo Outreach','500'],
    [null,'St Thomas Mission Trip','Online','600'],
  ].map(([fund_code,fund,designation,amount_minor],i)=>({...entry,fund_code,fund,designation,amount_minor,
    session_id:'routing-order-'+i,transaction_id:'routing-transaction-'+i}));
  await load({...fixture,funds:oldFunds,entries:examples});
  assert.deepEqual((await rows()).map(r=>r.slice(0,2)),[
    ...funds.map(f=>[f.name,f.code]),['Other verified funds','—']]);
  const corrected=await exportView('funds');
  assert.match(corrected,/"SowGo Outreach One Time","21131","Mapped","1",4.00,0.00/);
  assert.match(corrected,/"SowGo Outreach Monthly Partner","21132","Mapped","1",2.50,0.00/);
  assert.match(corrected,/"Champion Kids","1214","Mapped","1",2.00,0.00/);
  assert.match(corrected,/"Champion Youth","1215","Mapped","1",3.00,0.00/);
  assert.match(corrected,/"St Thomas Missions Payments","4144","Mapped","1",5.00,0.00/);
  await page.click('#tab-routes');
  assert.match(await text('#note'),/shared TEST processor A/);
  for(const [label,sum,id] of [['Champion Kids','2.00','1214'],['Champion Youth','3.00','1215']]) {
    assert.deepEqual((await rows()).find(row=>row[0]===label),[label,'1',sum,'0.00']);
    await page.getByRole('button',{name:label,exact:true}).click();
    assert.deepEqual((await rows()).map(r=>r.slice(3,5)),[[id,label]]);
    await page.click('#tab-routes');
  }
  assert.deepEqual((await rows()).find(row=>row[0]==='Online'),['Online','2','7.00','0.00']);
  assert.deepEqual((await rows()).find(row=>row[0]==='SowGo Outreach'),['SowGo Outreach','3','11.50','0.00']);
  await page.click('#tab-entries');
  const postings=await rows();
  assert.equal(postings.find(r=>r[3]==='4144')[2],'St Thomas Missions Payments');
  for (const {code,name} of funds.filter(f=>oldNames[f.code])) {
    assert.equal(postings.find(r=>r[3]===code)[2],name);
  }
  assert.equal(postings.find(r=>r[3]==='—')[2],'St Thomas Mission Trip');
  await load({...fixture,funds:oldFunds,recurring:[{...fixture.recurring[0],fund_code:'21132',fund:oldNames['21132']}],
    queue:[{...review,fund_code:'1214',fund:'Kids'},{...review,fund:'Kids'}]});
  await page.click('#tab-recurring');
  assert.equal((await rows())[0][1],'SowGo Outreach Monthly Partner');
  await page.click('#tab-queue');
  assert.deepEqual((await rows()).map(row=>row[3]),['Champion Kids','Kids']);
  await load({...fixture,funds:oldFunds.map(f=>f.code==='1211'?{...f,name:'St Thomas Mission Trip'}:f)});
  assert.deepEqual((await rows())[0].slice(0,2),['St Thomas Mission Trip','1211']);
  console.log('PASS TEST title pairs, unnumbered history, Champion Kids and Champion Youth distinct from Online, SowGo 4144, per-designation drill-down and CSV.');
  await load(fixture);
  assert.equal(await text('#usd'),'$4.00');
  assert.equal(await text('#cad'),'$6.10');
  assert.equal(await text('#usd-lines'),'5 postings · 2 awaiting verification');
  assert.equal(await text('#cad-lines'),'2 postings · 1 awaiting verification');
  assert.match(await text('.basis'),/separately against the gateway export/);
  assert.equal(await text('#queue-breakdown'),'1 in review · 1 failed');
  const summaries=await rows();
  assert.equal(summaries.length,9);
  assert.deepEqual(summaries[0],['General Offering','1211','Mapped','2','3.75','0.00']);
  assert.deepEqual(summaries[1],['Tithe','1212','Mapped','0','0.00','0.00']);
  assert.deepEqual(summaries[2].slice(-4),['Unmapped','—','—','—']);
  assert.deepEqual(summaries[8].slice(-3),['1','0.25','0.00']);
  const fundCSV=await exportView('funds');
  assert.match(fundCSV,/"Verified postings","Verified net USD","Verified net CAD"/);
  assert.match(fundCSV,/"1211","Mapped","2",3.75,0.00/);
  assert.doesNotMatch(fundCSV,/9\.99|-2\.00|3\.30/);
  await page.getByRole('button',{name:'General Offering'}).click();
  assert.equal((await rows()).length,2);
  assert.match(await text('tbody'),/fixture-transaction-one/);
  assert.doesNotMatch(await text('tbody'),/unlinked|fixture-review|cad-only|Awaiting verification/);
  assert.doesNotMatch(await exportView('entries'),/captured-only|missing-flag|Awaiting verification/);
  await page.locator('#clear-filter').click();
  assert.equal((await rows()).length,7);
  assert.equal((await rows()).filter(row=>row[1]==='Awaiting verification').length,3);
  assert.match(await text('thead'),/Original transaction ID/);
  const csv = await exportView('entries');
  assert.match(csv,/"Verification"/);
  assert.match(csv,/"Original transaction ID"/);
  assert.match(csv,/"Awaiting verification".*9\.99,"awaiting-sale","captured-only"/);
  assert.match(csv,/"Awaiting verification".*3\.30,"old-cad","missing-flag"/);
  assert.match(csv,/"'  =SUM\(1,2\)"/);
  assert.match(csv,/,-1.25,/);
  assert.match(csv,/,5.00,"fixture-transaction-one"/);
  assert.doesNotMatch(csv,/fixture-review/);
  await page.click('#tab-routes');
  assert.deepEqual((await rows()).find(r=>r[0]==='Online'),['Online','2','3.75','0.00']);
  const routeCSV=await exportView('routes');
  assert.match(routeCSV,/"Online","2",3.75,0.00/);
  assert.doesNotMatch(routeCSV,/Unconfirmed|9\.99|3\.30/);
  await page.focus('#tab-routes');
  await page.keyboard.press('ArrowRight');
  assert.equal(await page.locator('#tab-days').getAttribute('aria-selected'),'true');
  assert.deepEqual((await rows())[0],['2026-12-22','3','3.75','6.10']);
  const dayCSV=await exportView('days');
  assert.match(dayCSV,/"2026-12-22","3",3.75,6.10/);
  assert.doesNotMatch(dayCSV,/2026-12-19/);
  await page.click('#tab-recurring');
  assert.deepEqual((await rows())[0],['fixture-77','Tithe','Every 2 weeks','Active','2027-01-22','USD','22.00']);
  await page.click('#queue-link');
  assert.match(await text('tbody'),/fixture-review/);
  assert.match(await text('tbody'),/<img src=x>/);
  assert.equal(await page.locator('tbody img').count(),0);
  await page.setViewportSize({width:360,height:800});
  for(const view of ['queue','recurring','entries','days','routes','funds']) {
    await page.click('#tab-'+view);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'mobile width '+view);
  }
  // A previously granted export must not survive access loss or export changes.
  await load(fixture);
  const undesired=[];
  const watch=download=>undesired.push(download.suggestedFilename());
  page.on('download',watch);
  await page.evaluate(()=>{
    window.readCount=0;
    window.readGivingReport=async()=>{window.readCount++; throw Error('confidential error');};
  });
  await page.click('#export');
  assert.equal(await page.evaluate(()=>window.readCount),1,'CSV must recheck finance access');
  assert.ok(await page.isHidden('#report'));
  assert.ok(await page.isDisabled('#export'));
  assert.equal(await page.locator('tbody').count(),0);
  assert.doesNotMatch(await text('body'),/confidential error|General Offering|fixture-/);
  await load(fixture);
  await page.evaluate(r=>{window.readGivingReport=async()=>({...r,can_export:false});},fixture);
  await page.click('#export');
  assert.ok(await page.isHidden('#export'));
  assert.ok(await page.isVisible('#report'));
  assert.match(await text('#issue'),/export permission/i);
  // If a refund changed the displayed subtotal, show the revised view first.
  await load(fixture);
  await page.getByRole('button',{name:'General Offering',exact:true}).click();
  await page.evaluate(r=>{window.readGivingReport=async()=>r;},
    {...fixture,entries:[entry,{...entry,amount_minor:'-500',kind:'refund'}]});
  await page.click('#export');
  assert.match(await text('#issue'),/changed/i);
  assert.match(await text('#title'),/General Offering/);
  assert.equal((await rows()).length,2);
  assert.equal(await text('#usd'),'$0.00');
  assert.deepEqual(undesired,[]);
  page.off('download',watch);
  const revised=await exportView('entries');
  assert.match(revised,/-5.00/);
  assert.doesNotMatch(revised,/captured-only|missing-flag|Awaiting verification|-1.25/);
  assert.ok(await page.isHidden('#issue'));
  // A late successful read may not resume export after leaving the page.
  for(const action of ['logout','pagehide']){
    await load(fixture);
    page.on('download',watch);
    await page.evaluate(r=>{
      window.readCount=0;
      window.readGivingReport=()=>new Promise(resolve=>{
        window.readCount++;
        window.finishReport=()=>resolve(r);
      });
      document.querySelector('#export').click();
      document.querySelector('#export').click();
    },fixture);
    assert.equal(await page.evaluate(()=>window.readCount),1);
    assert.ok(await page.isDisabled('#export'));
    await page.evaluate(async action=>{
      if(action==='logout')document.querySelector('#staff-logout').click();
      else window.dispatchEvent(new PageTransitionEvent('pagehide'));
      window.finishReport();
      await new Promise(resolve=>setTimeout(resolve,0));
    },action);
    assert.ok(await page.isHidden('#report'));
    assert.equal(await page.locator('tbody').count(),0);
    assert.deepEqual(undesired,[]);
    page.off('download',watch);
  }
  await load(fixture);
  // Refresh a previously visible report after access is revoked.
  await page.evaluate(()=>{window.readGivingReport=async()=>{throw Error('private detail');};});
  await page.click('#refresh');
  assert.match(await text('#issue'),/Sign in/);
  assert.doesNotMatch(await text('body'),/private detail|General Offering|fixture-/);
  assert.equal(await page.locator('tbody').count(),0);
  assert.ok(await page.isDisabled('#export'));

  await load({...fixture,entries:[captured]});
  assert.equal(await text('#usd'),'$0.00');
  assert.equal(await text('#usd-lines'),'1 posting · 1 awaiting verification');
  assert.equal(await text('#cad-lines'),'0 postings · 0 awaiting verification');
  assert.deepEqual((await rows())[0].slice(-3),['0','0.00','0.00']);
  await page.click('#tab-days');
  assert.equal(await text('#grid'),'No verified postings yet.');
  assert.ok(await page.isDisabled('#export'));
  await page.click('#tab-entries');
  assert.equal((await rows())[0][1],'Awaiting verification');
  assert.equal((await rows())[0][7],'9.99');
  await load({...fixture,entries:[legacy,{...entry,settlement_verified:'true'},{...entry,transaction_id:null}]});
  assert.equal(await text('#usd'),'$0.00');
  assert.equal(await text('#cad'),'$0.00');
  await page.click('#tab-entries');
  assert.ok((await rows()).every(r=>r[1]==='Awaiting verification'));
  await load({...fixture,can_export:false,entries:[{...entry,amount_minor:'9007199254740993'}]});
  assert.equal(await text('#usd'),'$90,071,992,547,409.93');
  assert.ok(await page.isHidden('#export'));
  await load({...fixture,entries:[],queue:[review],recurring:[],funds:funds.map(f=>({...f,mapped:false}))},true);
  assert.match(await text('#as-of'),/Snapshot/);
  assert.ok(await page.isHidden('#export'));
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
  console.log('PASS offline TEST dashboard. Verified net USD/CAD, pending captures, signed refunds, legacy records, all postings, aggregate CSVs, unmapped funds, drill-down, schedules, queue, export reauthorization, fresh filtered CSV, sign-out during export, access loss, mobile layout and snapshot.');
} finally {
  await browser.close();
}
