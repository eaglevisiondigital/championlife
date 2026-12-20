// Isolated editor tests. The authenticated RPC and its permission model are
// covered by family-kids.integration.mjs. No request leaves this browser.
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const root = new URL('../../', import.meta.url);
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined),
});
try {
  const page = await browser.newPage({viewport: {width: 375, height: 812}, hasTouch: true});
  page.setDefaultTimeout(4000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  const origin = 'https://staff.test';
  await page.route('**/*', route => {
    const url = new URL(route.request().url());
    if (url.origin !== origin) return route.abort();
    if (url.pathname === '/') return route.fulfill({contentType: 'text/html', body: `
      <!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
      <link rel="stylesheet" href="assets/css/family-hub.css">
      <link rel="stylesheet" href="assets/css/family-kids-staff.css">
      <main></main><script src="assets/js/family-kids-games.js"></script><script src="assets/js/family-kids-staff.js"></script>`});
    const name = url.pathname.slice(1);
    if (/^(assets\/(css\/family-(hub|kids-staff)\.css|js\/family-kids-(staff|games)\.js)|worship\/scripture\/(index|JOH|PSA)\.json)$/.test(name)) {
      return route.fulfill({path: fileURLToPath(new URL(name, root))});
    }
    return route.abort();
  });
  await page.goto(origin);
  async function open(home) {
    await page.evaluate(home => {
      const data = {
        organization_id: home ? 'pilot' : 'other', slug: home ? 'champion-life' : 'other',
        name: home ? 'Champion Life' : 'Second Church', today: '2027-01-01', can_manage: true,
        weeks: [], settings: {
          brand_name: home ? 'Champion Kids' : 'Second Kids', logo: home ? 'lion' : 'none',
          color: '#1265a8', timezone: 'America/Chicago', tier: home ? 'home' : 'own', pack: home ? 'custom' : 'own',
        }
      };
      window.FamilyKidsStaff.open(document.querySelector('main'), {
        data, games: window.FamilyKidsGames.games,
        close() {},
        async request(action, payload) {
          if (action === 'settings') data.settings = payload;
          else if (action === 'save') {
            data.weeks = data.weeks.filter(w => w.starts_on !== payload.starts_on);
            data.weeks.push({...payload, version: payload.version + 1});
          } else throw new Error('Unexpected request');
          return structuredClone(data);
        }
      });
    }, home);
  }
  const control = name => page.locator('[name="' + name + '"]');
  const tap = (name, n = 0) => page.getByRole('button', {name}).nth(n).tap();
  const mobileWidth = async () => assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 375);
  const published = () => page.getByText('Week published.').waitFor();
  const checkEmpty = async () => {
    assert.equal(await control('title').inputValue(), '');
    assert.equal(await control('text_1').inputValue(), '');
    assert.equal(await page.locator('[name=games]:checked').count(), 0);
  };

  await open(false);
  await tap('New week');
  await checkEmpty();
  await control('title').fill('Staff draft');
  await control('reference_1').fill('John 3:16');
  await tap('Load WEB verse');
  await page.getByText('Loaded from the World English Bible.').waitFor();
  const staffVerse = await control('text_1').inputValue();
  assert.match(staffVerse, /^For God so loved the world/);
  await tap('Save draft');
  await tap('Settings');
  assert.equal(await control('logo').count(), 0);
  assert.doesNotMatch(await page.locator('main').innerText(), /Champion/);
  await control('tier').selectOption('dustin');
  assert.equal(await control('pack').inputValue(), 'dustin');
  await tap('Save settings');
  await tap('Edit week');
  assert.equal(await control('title').inputValue(), 'Staff draft');
  assert.equal(await control('text_1').inputValue(), staffVerse);
  assert.equal(await control('text_2').count(), 0);
  await tap('Cancel');

  const titles = ['Make a New Friend', 'Raise Your Hand', 'Pray Out Loud', 'Invite a Friend', 'Make a New Friend'];
  for (const title of titles) {
    await tap('New week');
    await mobileWidth();
    assert.equal(await control('title').inputValue(), title);
    assert.equal(await control('translation_1').inputValue(), 'KJV');
    assert.equal(await control('translation_2').inputValue(), 'KJV');
    assert.equal(await control('reference_1').inputValue(), '2 Timothy 1:7');
    assert.equal(await control('reference_2').inputValue(), '1 John 4:4');
    assert.equal(await control('text_1').inputValue(), 'For God hath not given us the spirit of fear; but of power, and of love, and of a sound mind.');
    assert.equal(await control('text_2').inputValue(), 'Ye are of God, little children, and have overcome them: because greater is he that is in you, than he that is in the world.');
    assert.equal(await page.locator('[name=games]:checked').count(), 2);
    assert.equal(await control('playlist_url_1').inputValue(), '');
    await tap('Save draft');
  }

  await open(true);
  await tap('New week');
  await checkEmpty();
  await tap('Cancel');
  await tap('Settings');
  assert(await control('tier').isDisabled());
  await control('pack').selectOption('dustin');
  await tap('Save settings');
  await tap('New week');
  await control('playlist_name_1').fill('Morning class');
  await control('playlist_url_1').fill('https://open.spotify.com/playlist/1234567890123456789012?si=test');
  await control('text_1').fill('Edited verse');
  await tap('Publish week');
  await page.getByText(/The text differs from KJV/).waitFor();
  page.once('dialog', dialog => dialog.dismiss());
  await tap('Load KJV verse');
  assert.equal(await control('text_1').inputValue(), 'Edited verse');
  await tap('Save draft');
  await tap('Edit week');
  assert.equal(await control('text_1').inputValue(), 'Edited verse');
  page.once('dialog', dialog => dialog.accept());
  await tap('Load KJV verse');
  await tap('Publish week');
  await published();

  await tap('Edit week');
  await control('reference_1').fill('Psalms 23:2–3');
  page.once('dialog', dialog => dialog.accept());
  await tap('Load WEB verse');
  await page.getByText('Loaded from the World English Bible.').waitFor();
  assert.equal(await control('translation_1').inputValue(), 'WEB');
  const exact = await control('text_1').inputValue();
  assert.match(exact, /^He makes me lie down in green pastures/);
  await control('text_1').fill('Changed');
  await tap('Save changes');
  await page.getByText(/The text differs from WEB/).waitFor();
  await control('text_1').fill(exact);
  await tap('Save changes');
  await published();
  await tap('Edit week');
  assert.equal(await control('text_1').inputValue(), exact);
  // Other references and translations require a staff source check.
  await control('reference_1').fill('John 11:35');
  await control('translation_1').fill('KJV');
  await control('text_1').fill('Jesus wept.');
  await tap('Save changes');
  await page.getByText(/Check the text against the named translation/).waitFor();
  await control('confirmed_1').check();
  await tap('Save changes');
  await published();
  await tap('Edit week');
  assert.equal(await control('text_1').inputValue(), 'Jesus wept.');
  page.once('dialog', dialog => dialog.accept());
  await tap('Unpublish');
  await page.getByText('Draft saved.').waitFor();
  await mobileWidth();
  assert.deepEqual(errors, []);
  console.log('PASS 375px staff editor, both plan types, four missions, KJV and WEB validation, draft preservation and publication controls.');
} finally {
  await browser.close();
}
