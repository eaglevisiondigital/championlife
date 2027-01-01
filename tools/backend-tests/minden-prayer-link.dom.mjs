import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { JSDOM } from 'jsdom';

test('Minden follow-up opens the published prayer request form', () => {
  const read = path => readFileSync(new URL('../../' + path, import.meta.url), 'utf8');
  const page = new JSDOM(read('minden/index.html'), { url: 'https://church.example/minden/' });
  const next = [...page.window.document.querySelectorAll('.dec-links a')].find(a => a.textContent.trim() === 'I want prayer');
  assert.equal(next?.href, 'https://church.example/prayer.html#prayer-request');
  const { pathname, hash } = new URL(next.href);
  const target = pathname.slice(1);
  assert.ok(JSON.parse(read('tools/site-build/public-files.json')).includes(target));
  assert.ok(new JSDOM(read(target)).window.document.querySelector(hash + ' form[data-guest-flow="prayer"]'));
});
