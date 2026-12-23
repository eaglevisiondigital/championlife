import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { setImmediate as tick } from 'node:timers/promises';
import { JSDOM } from 'jsdom';

const read = file => readFileSync(new URL('../../' + file, import.meta.url), 'utf8');
const organization = { id: '11111111-1111-4111-8111-111111111111', name: 'Example' };
const crown = '/brand-assets/champion-life/kids/champion-kids-logo-crown-color.jpg';

for (const [name, site, branded] of [
  ['Champion Life', {}, true],
  ['another site', { tenantAccountSlug: 'other' }, false],
  ['tenant preview', { tenantPreview: true }, false]
]) {
  test('Parent check-in header on ' + name, async t => {
    const { window } = new JSDOM(read('classroom-check-in.html'), {
      url: 'https://example.test/classroom-check-in.html', runScripts: 'outside-only', pretendToBeVisual: true
    });
    t.after(() => window.close());
    window.CHAMPION_LIFE_SUPABASE = site;
    window.ChampionLifeAuth = {
      getSession: async () => ({ user: { id: 'parent' } }),
      client: {
        auth: { onAuthStateChange() {} },
        rpc: async name => ({ data: name === 'classroom_checkin_family' ? {
          organization, organizations: [organization], households: [], sessions: [], receipts: []
        } : [] })
      }
    };
    window.eval(read('assets/js/classroom-checkin-family.js'));
    await tick();
    const { document } = window;
    assert.equal(document.querySelector('#classroom-family-sign-out').hidden, false);
    assert.equal(document.querySelector('#classroom-family-hub').search, '?organization=' + organization.id);
    assert.equal(document.documentElement.dataset.portalBrand, branded ? 'kids' : undefined);
    assert.deepEqual(Array.from(document.querySelectorAll('header img'), image => image.getAttribute('src')),
      branded ? [crown] : []);
  });
}
