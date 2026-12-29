// A public subset of the held acceptance catalog. No database IDs or gateway settings.
import {readFile, realpath} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {origin} from './plan.mjs';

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
    // This static fallback never submits. Only Online can address the one
    // same-origin bridge URL. The private host authorizes its own document.
    const connect = routeNames[i]==='online' ? origin+'/gp-split/checkout' : "'none'";
    const links=routes.map((r,j)=>`<a href="/giving-test/${routeNames[j]}/"${i===j?' aria-current="page"':''}>${escape(r.title)}</a>`).join('');
    files['giving-test/'+routeNames[i]+'/index.html']=`<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src 'self'; style-src 'self'; script-src 'self'; form-action 'none'; base-uri 'none'; connect-src ${connect}">
<title>${escape(title)} giving · TEST</title>
<link rel="stylesheet" href="/assets/css/held-giving.css">
<script src="/assets/js/held-giving.js" defer></script>
</head>
<body>
<header><div><img src="/assets/images/logo-gold.png" alt="Champion Life"><strong>TEST · 1370202</strong></div></header>
<main data-form="${slug}">
  <nav aria-label="Giving forms">${links}</nav>
  <p class="kicker">Giving preview</p>
  <h1>${escape(title)}</h1>
  <p class="note"><strong>Review only.</strong> You can change your choices here. This page won’t charge your card or schedule a gift.</p>
  <section>
    <noscript>Turn on JavaScript to preview a gift.</noscript>
    <form hidden autocomplete="off" aria-label="Preview a gift">
      <div class="currency" role="radiogroup" aria-labelledby="currency-label" aria-describedby="currency-note">
        <span id="currency-label">Currency</span>
        <label><input type="radio" name="currency" value="USD" checked>USD</label>
        <label><input type="radio" name="currency" value="CAD">CAD</label>
      </div>
      <p id="currency-note">One currency applies to all funds. Switching keeps the amounts you enter.</p>
      <div id="lines"></div>
      <button id="add" type="button">Add another fund</button>
      <p id="error" role="alert" hidden></p>
      <div id="sum" class="totals" aria-live="polite" aria-atomic="true"></div>
      <button id="review" type="button">Review gift</button>
    </form>
    <div id="summary" hidden>
      <h2 tabindex="-1">Review your test gift</h2>
      <ul id="review-lines"></ul>
      <div id="review-total" class="totals"></div>
      <button id="edit" type="button">Edit gift</button>
    </div>
  </section>
</main>
<template id="line">
  <fieldset>
    <legend>Fund</legend>
    <label class="designation">Designation<select class="fund" required>${options(funds)}</select></label>
    <label>How often
      <select class="frequency" required>
        <option value="monthly" selected>Monthly</option>
        <option value="once">One time</option>
        <option value="weekly">Weekly</option>
        <option value="biweekly">Every 2 weeks</option>
      </select>
    </label>
    <label>Amount (<span class="code">USD</span>)<span class="amount-wrap"><span aria-hidden="true">$</span><input class="amount" type="text" inputmode="decimal" autocomplete="off" placeholder="0.00" required></span></label>
    <button type="button" class="remove">Remove</button>
  </fieldset>
</template>
<template id="additional"><select>${options(allFunds)}</select></template>
</body>
</html>\n`;
  }
  return files;
}
