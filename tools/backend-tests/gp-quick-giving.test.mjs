import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { JSDOM } from 'jsdom';
import {
  mountGiveHubSelection,
  mountQuickGiving,
  quickGivingSelection,
  quickGivingURL,
  watchGivingStream,
} from '../../assets/js/gp-quick-giving.mjs';
import { renderSVG } from '../../assets/js/vendor/uqr-0.1.2.mjs';

const origin = 'https://championlifefwb.com';
const giveHub = 'https://www.community.givehub.com/give/56?color=%23919191';
const watch = { source: 'watch', stream: 'youtube-G2g3MhR7z2w' };
const readPage = path => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8');
const page = (path, url = `${origin}/${path}`) => new JSDOM(readPage(path), { url }).window.document;

test('Watch uses the exact supported broadcast ID or the scheduled gathering instance', () => {
  const gathering = { key: 'sunday-worship', startsAt: 1795969800000 };
  assert.equal(watchGivingStream({ provider: 'youtube', identity: 'G2g3MhR7z2w', gathering }), watch.stream);
  assert.equal(watchGivingStream({
    provider: 'facebook', identity: 'https://www.facebook.com/ChampionLifeFWB/videos/1689594815838186/', gathering,
  }), 'facebook-1689594815838186');
  assert.equal(watchGivingStream({
    provider: 'facebook', identity: 'https://www.facebook.com/unconfigured/videos/123/', gathering,
  }), 'scheduled-sunday-worship-1795969800000');
  assert.equal(watchGivingStream({ provider: 'unconfigured', identity: 'G2g3MhR7z2w' }), 'watch');
});

test('a quick amount navigates to the configured platform route with fund, stream, and integer cents', () => {
  const url = quickGivingURL(origin, { ...watch, amountCents: 2500 });
  assert.equal(url.origin, origin);
  assert.equal(url.pathname, '/giving-portal.html');
  assert.deepEqual(quickGivingSelection(url.search), { ...watch, fund: 'main', amountCents: 2500 });
});

test('unconfigured source, stream, amount, fund, and duplicate attributions are rejected', () => {
  assert.equal(quickGivingURL(origin, { source: 'app', stream: watch.stream }), null);
  assert.equal(quickGivingURL(origin, { ...watch, amountCents: 25 }), null);
  assert.equal(quickGivingSelection('?fund=youth&source=app&stream=give'), null);
  assert.equal(quickGivingSelection('?fund=main&source=app&stream=give&stream=tap'), null);
  assert.equal(quickGivingSelection('?fund=main&source=app&stream=give&amount_cents=002500'), null);
  assert.equal(quickGivingSelection('?fund=main&source=app&stream=https%3A%2F%2Fexample.com'), null);
});

test('Watch QR and its keyboard-accessible link encode the same stream-tagged giving route', () => {
  const doc = page('watch.html');
  const root = doc.querySelector('[data-gp-quick-giving="watch"]');
  const original = doc.querySelector('a[data-watch-giving]');
  mountQuickGiving(root, watch);
  assert.equal(root.hidden, false);
  assert.equal(original.textContent, 'Worship Through Giving');
  assert.equal(original.getAttribute('href'), null, 'The shared Watch template gets its giving URL when mounted');
  const qrLink = root.querySelector('details a');
  const qrURL = new URL(qrLink.href);
  assert.deepEqual(quickGivingSelection(qrURL.search), { ...watch, fund: 'main', amountCents: null });
  const image = qrLink.querySelector('img');
  assert.equal(image.alt, 'Scan or open giving');
  assert.equal(decodeURIComponent(image.src.split(',')[1]), renderSVG(qrURL.href, { border: 4, pixelSize: 1 }));
});

test('changing broadcast updates the amount links and QR without replacing focused controls', () => {
  const root = page('watch.html').querySelector('[data-gp-quick-giving="watch"]');
  mountQuickGiving(root, watch);
  const link = root.querySelector('a');
  link.focus();
  const before = root.querySelector('img').src;
  const stream = 'facebook-1689594815838186';
  mountQuickGiving(root, { source: 'watch', stream });
  assert.equal(root.ownerDocument.activeElement, link);
  assert.equal(new URL(link.href).searchParams.get('stream'), stream);
  assert.notEqual(root.querySelector('img').src, before);
  assert.equal(root.querySelectorAll('details').length, 1);
});

for (const [path, stream] of [['give.html', 'give'], ['tap/index.html', 'tap']]) {
  test(`${path} offers three app-attributed quick amounts and a same-route QR`, () => {
    const doc = page(path);
    const root = doc.querySelector('[data-gp-quick-giving="app"]');
    const selection = { source: 'app', stream };
    assert.equal(root.dataset.stream, stream);
    assert.ok(doc.querySelector('script[type="module"][src="/assets/js/gp-quick-giving.mjs"]'));
    mountQuickGiving(root, selection);
    const amounts = [...root.querySelectorAll('[role="group"] a')];
    assert.deepEqual(amounts.map(link => quickGivingSelection(new URL(link.href).search)), [2500, 5000, 10000].map(
      amountCents => ({ ...selection, fund: 'main', amountCents }),
    ));
    assert.deepEqual(quickGivingSelection(new URL(root.querySelector('details a').href).search), {
      ...selection, fund: 'main', amountCents: null,
    });
  });
}

test('GiveHub amount guidance leaves the existing iframe and direct giving link unchanged', () => {
  const url = quickGivingURL(origin, { ...watch, amountCents: 2500 });
  const doc = page('giving-portal.html', url.href);
  const selection = doc.querySelector('[data-gp-givehub-selection]');
  mountGiveHubSelection(selection);
  assert.equal(selection.hidden, false);
  assert.match(selection.textContent, /\$25\.00/);
  assert.equal(doc.querySelector('iframe').src, giveHub);
  assert.equal(doc.querySelector('.giving-direct-fallback a').href, giveHub);
});

test('GiveHub portal shows no quick-amount guidance on ordinary or invalid URLs', () => {
  for (const query of ['', '?fund=main&source=app&stream=tap&amount_cents=100', '?fund=main&source=app&stream=tap']) {
    const doc = page('giving-portal.html', `${origin}/giving-portal.html${query}`);
    const selection = doc.querySelector('[data-gp-givehub-selection]');
    mountGiveHubSelection(selection);
    assert.equal(selection.hidden, true);
    assert.equal(selection.textContent, '');
    assert.equal(doc.querySelector('iframe').src, giveHub);
  }
});
