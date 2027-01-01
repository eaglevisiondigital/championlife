import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { JSDOM } from 'jsdom';

test('Connect takes outreach partners to the same destination as the main outreach page', () => {
  const read = path => readFileSync(new URL('../../' + path, import.meta.url), 'utf8');
  assert.match(read('_redirects'), /^\/connect\s+\/dot\.html\s+200$/m);
  const connect = new JSDOM(read('dot.html'), { url: 'https://church.example/connect' }).window.document;
  const outreach = new JSDOM(read('outreach.html')).window.document;
  const partner = connect.querySelector('a.partner');
  assert.equal(partner.href, 'https://sowgo.org/partner/');
  assert.ok([...outreach.links].some(link => link.href === partner.href));
  assert.ok(connect.querySelector('a[href="/connection-card.html"]'));
});
