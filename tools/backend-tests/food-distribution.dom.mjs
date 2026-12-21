import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { JSDOM } from 'jsdom';

const html = readFileSync(new URL('../../food.html', import.meta.url), 'utf8');
const hours = '1:00 PM to 3:00 PM Central';

function foodPage(t) {
  const { window } = new JSDOM(html, { runScripts: 'outside-only' });
  t.after(() => window.close());
  const find = selector => window.document.querySelector(selector);
  const run = () => window.eval(find('script:not([src])').textContent);
  return { window, find, run };
}

test('the Dec 26 schedule stands on its own if scripts are disabled or fail', t => {
  const { window, find, run } = foodPage(t);
  function checkFallback() {
    for (const id of ['#foodStatus', '#foodTimeDetail', '#foodCalendarHours']) {
      assert.ok(find(id).textContent.includes('December 26, 2026'));
      assert.ok(find(id).textContent.includes(hours));
    }
    assert.match(find('#foodStatus').textContent, /while supplies last/);
    assert.match(find('.food-no-registration').textContent, /No registration is required/);
    assert.doesNotMatch(find('main').textContent, /December 12|1:30|2:30|Checking availability/);
  }
  checkFallback();
  window.Intl.DateTimeFormat.prototype.formatToParts = () => { throw new Error('clock unavailable'); };
  assert.throws(run, /clock unavailable/);
  checkFallback();
});

test('a tab left open switches at 1 and 3 PM Central without promising stock', t => {
  const { window, find, run } = foodPage(t);
  t.mock.timers.enable({ apis: ['Date', 'setTimeout'], now: Date.parse('2026-12-26T00:00:00-06:00') });
  window.Date = Date;
  window.setTimeout = setTimeout;
  run();

  function check(active, date) {
    const banner = find('#foodStatus');
    assert.equal(banner.classList.contains('off'), !active);
    assert.equal(Boolean(find('.food-calendar-row.is-today')), active);
    assert.ok(banner.textContent.includes(hours));
    assert.match(banner.textContent, /while supplies last/);
    assert.doesNotMatch(banner.textContent + find('#foodInfoTitle').textContent, /available today/i);
    assert.ok(find('#foodTimeDetail').textContent.includes(date));
    assert.ok(find('.food-calendar-copy').textContent.includes(date));
  }
  check(false, 'December 26, 2026');
  t.mock.timers.tick(13 * 3600000 - 1);
  check(false, 'December 26, 2026');
  t.mock.timers.tick(1);
  check(true, 'December 26, 2026');
  t.mock.timers.tick(2 * 3600000 - 1);
  check(true, 'December 26, 2026');
  t.mock.timers.tick(1);
  check(false, 'January 9, 2027');
  assert.match(find('#foodInfoTitle').textContent, /ended/);
});
