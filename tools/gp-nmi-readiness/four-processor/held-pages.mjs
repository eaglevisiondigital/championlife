// A public subset of the held acceptance catalog. No database IDs or gateway settings.
import {readFile, realpath} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';

async function source(file) {
  const path=fileURLToPath(new URL('./'+file,import.meta.url));
  if (await realpath(path)!==path) throw Error('Unexpected TEST form symlink');
  return readFile(path,'utf8');
}
const escape=text=>text.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;');
const options=entries=>entries.map(([code,name])=>`<option value="${code}">${escape(name)}</option>`).join('');
const routeNames=['online','sowgo','kids','youth'];
const expected=['1211,1212,1217','21132,21131,4144','1214','1215'];

export async function heldPages(titles){
  const routes=JSON.parse(await source('held-catalog.json'));
  const names=new Map(titles);
  if (routes.length!==4 || names.size!==8 || routes.some(({slug,funds},i)=>
    slug!=='gp-test-1370202-'+routeNames[i] || funds.map(([code])=>code).join(',')!==expected[i] ||
    funds.some(([code,title])=>names.get(code)!==title))) throw Error('TEST form catalog mismatch');
  const files={
    'assets/css/held-giving.css':await source('held-giving.css'),
    'assets/js/held-giving.js':await source('held-giving.js')
  };
  const allFunds=routes.flatMap(r=>r.funds);
  for(const [i,{slug,title,funds}] of routes.entries()){
    const links=routes.map((r,j)=>`<a href="/giving-test/${routeNames[j]}/"${i===j?' aria-current="page"':''}>${escape(r.title)}</a>`).join('');
    files['giving-test/'+routeNames[i]+'/index.html']=`<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src 'self'; style-src 'self'; script-src 'self'; form-action 'none'; base-uri 'none'; connect-src 'none'">
<title>${escape(title)} giving · TEST</title>
<link rel="stylesheet" href="/assets/css/held-giving.css">
<script src="/assets/js/held-giving.js" defer></script>
</head>
<body>
<header><div><img src="/assets/images/logo-gold.png" alt="Champion Life"><strong>TEST · 1370202</strong></div></header>
<main data-form="${slug}">
  <nav aria-label="Giving forms">${links}</nav>
  <p class="kicker">One-time gift · USD</p>
  <h1>${escape(title)}</h1>
  <p class="note"><strong>Payments are off.</strong> Enter an amount to see how your gift would be divided. Your entries stay on this page.</p>
  <section>
    <noscript>Turn on JavaScript to preview a gift.</noscript>
    <form hidden autocomplete="off" aria-label="Preview a one-time gift">
      <div id="lines"></div>
      <button id="add" type="button">Add another fund</button>
      <p id="error" role="alert" hidden></p>
      <div class="total"><span>Total</span><output id="sum" aria-live="polite">$0.00 USD</output></div>
      <button id="review" type="button">Review gift</button>
    </form>
    <div id="summary" hidden>
      <h2 tabindex="-1">Review your test gift</h2>
      <ul></ul>
      <div class="total"><span>Total</span><strong id="review-total"></strong></div>
      <p>No payment will be sent. This preview won’t start a subscription.</p>
      <button id="edit" type="button">Edit gift</button>
    </div>
  </section>
  <p class="footnote">This preview is for one-time gifts. Choosing a monthly partner fund won’t enroll you in recurring giving.</p>
</main>
<template id="line">
  <fieldset>
    <legend>Fund</legend>
    <label>Designation<select class="fund">${options(funds)}</select></label>
    <label>Amount (USD)<span class="amount-wrap"><span aria-hidden="true">$</span><input class="amount" type="text" inputmode="decimal" autocomplete="off" placeholder="0.00" required></span></label>
    <button type="button" class="remove">Remove</button>
  </fieldset>
</template>
<template id="additional"><select>${options(allFunds)}</select></template>
</body>
</html>\n`;
  }
  return files;
}
