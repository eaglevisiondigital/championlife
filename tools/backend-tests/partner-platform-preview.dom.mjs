import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { JSDOM } from 'jsdom';

const preview = new URL('../partner-platform-preview/', import.meta.url);
const [html, js] = await Promise.all(['index.html', 'preview.js'].map(file => readFile(new URL(file, preview), 'utf8')));

test('preview discards the previous account response and renders current tenant data as text', async t => {
  const { window } = new JSDOM(html, {
    url: 'http://localhost/tools/partner-platform-preview/?tenant=fixture-a',
    runScripts: 'outside-only',
    pretendToBeVisual: true
  });
  t.after(() => window.close());
  const results = [];
  let session = { user: { id: 'actor-a' } };
  let onAuthChange;
  window.ChampionLifeAuth = {
    getSession: async () => session,
    client: {
      auth: { onAuthStateChange(handler) { onAuthChange = handler; } },
      rpc(name, args) {
        assert.equal(name, 'read_partner_platform');
        assert.equal(args.p_tenant, 'fixture-a');
        return new Promise(resolve => results.push(resolve));
      }
    }
  };

  const find = id => window.document.getElementById(id);
  const turn = () => new Promise(resolve => window.setTimeout(resolve, 0));
  window.eval(js);
  await turn();
  assert.equal(results.length, 1);
  session = { user: { id: 'actor-b' } };
  onAuthChange('SIGNED_IN', session);
  await turn();
  assert.equal(results.length, 2);
  results[0]({ data: { title: 'Previous account data', directory: [], resources: [] } });
  await turn();
  assert.equal(find('content').hidden, true);
  assert.equal(find('title').textContent, 'Partner Platform');

  results[1]({ data: {
    title: 'Fixture A',
    directory: ['Fixture partner'],
    resources: [{ title: 'Fixture resource', body: '<img src=x>' }]
  } });
  await turn();
  assert.equal(find('content').hidden, false);
  assert.equal(find('directory').textContent, 'Fixture partner');
  assert.match(find('resources').textContent, /<img src=x>/);
  assert.equal(find('resources').querySelector('img'), null);

  session = null;
  onAuthChange('SIGNED_OUT', session);
  assert.equal(find('content').hidden, true);
  assert.equal(find('resources').childElementCount, 0);
  await turn();
  assert.equal(find('sign-in').hidden, false);
});
