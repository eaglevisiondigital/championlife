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

function alerts(t) {
  const { window, find, run } = foodPage(t);
  const posts = [];
  window.fetch = async (url, options) => {
    posts.push(new URLSearchParams(options.body));
    return { ok: false };
  };
  run();
  const form = find('#foodAlertForm');
  form.elements['first-name'].value = 'Jordan';
  form.elements['last-name'].value = 'Example';
  form.elements.email.value = 'jordan@example.invalid';
  const phone = form.elements.phone;
  function enter(value) {
    phone.value = value;
    phone.dispatchEvent(new window.Event('input', { bubbles: true }));
  }
  enter('8505550142');
  return {
    enter, phone, posts, status: find('#foodFormStatus'), error: find('#foodPhoneError'),
    sms: find('[value="Text Message"]'), email: find('[value="Email"]'),
    submit: () => form.requestSubmit(),
  };
}

test('text alerts require 10 to 15 digits even if email is also selected', t => {
  const a = alerts(t);
  a.sms.click();
  a.phone.addEventListener('invalid', event => assert.ok(event.defaultPrevented));
  for (const value of ['abc', '8505550142x', '850555014', '8505550142123456', '   ']) {
    a.enter(value);
    a.submit();
    assert.equal(a.phone.validity.valid, false);
    assert.equal(a.error.hidden, false);
    assert.equal(a.phone.ownerDocument.activeElement, a.phone);
    assert.equal(a.posts.length, 0);
  }
  a.email.click();
  a.submit();
  assert.equal(a.posts.length, 0);
  for (const value of ['8505550142', '+1 (850) 555-0142', '123456789012345']) {
    a.enter(value);
    assert.equal(a.phone.validity.valid, true);
    assert.equal(a.error.hidden, true);
  }
  a.submit();
  assert.deepEqual(a.posts[0].getAll('notify-by'), ['Text Message', 'Email']);
});

test('switching to email removes the text error and keeps the existing required field', t => {
  const a = alerts(t);
  a.enter('123');
  a.sms.click();
  a.submit();
  a.email.click();
  a.sms.click();
  assert.equal(a.phone.validity.customError, false);
  assert.equal(a.error.hidden, true);
  a.enter('');
  a.submit();
  assert.equal(a.phone.validity.valueMissing, true);
  assert.equal(a.posts.length, 0);
});

test('selecting either method clears only the missing preference warning', async t => {
  for (const method of ['sms', 'email']) {
    const a = alerts(t);
    a.submit();
    assert.match(a.status.textContent, /Please choose/);
    assert.equal(a.posts.length, 0);
    a[method].click();
    assert.equal(a.status.textContent, '');
    assert.equal(a.status.classList.contains('error'), false);
    a.submit();
    await new Promise(resolve => setImmediate(resolve));
    assert.match(a.status.textContent, /try again/);
    a[method === 'sms' ? 'email' : 'sms'].click();
    assert.match(a.status.textContent, /try again/);
  }
});
