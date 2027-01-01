import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { JSDOM } from 'jsdom';

const html = readFileSync(new URL('../../food.html', import.meta.url), 'utf8');
const usualHours = '1:00 PM to 3:00 PM Central';
const januaryHours = '1:30 PM to 3:00 PM Central';

function foodPage(t) {
  const { window } = new JSDOM(html, { runScripts: 'outside-only' });
  t.after(() => window.close());
  const find = selector => window.document.querySelector(selector);
  const run = () => window.eval(find('script:not([src])').textContent);
  return { window, find, run };
}

test('both January pickups are visible if scripts are disabled or fail', t => {
  const { window, find, run } = foodPage(t);
  function checkFallback() {
    for (const id of ['#foodStatus', '#foodTimeDetail', '#foodCalendarHours']) {
      assert.ok(find(id).textContent.includes('January 9 and 23, 2027'));
      assert.ok(find(id).textContent.includes(januaryHours));
    }
    assert.match(find('#foodStatus').textContent, /while supplies last/);
    assert.match(find('.food-no-registration').textContent, /No registration is required/);
    assert.doesNotMatch(find('main').textContent, /December 26|1:00 PM|Checking availability/);
  }
  checkFallback();
  window.Intl.DateTimeFormat.prototype.formatToParts = () => { throw new Error('clock unavailable'); };
  assert.throws(run, /clock unavailable/);
  checkFallback();
});

function openAt(t, time) {
  const page = foodPage(t);
  t.mock.timers.enable({ apis: ['Date', 'setTimeout'], now: Date.parse(time) });
  page.window.Date = Date;
  page.window.setTimeout = setTimeout;
  page.run();
  return page.find;
}

test('the January calendar shows each Saturday with its own hours', t => {
  const find = openAt(t, '2027-01-01T10:00:00-06:00');
  const rows = find('#foodCalendarList').querySelectorAll('.food-calendar-copy');
  assert.deepEqual(Array.from(rows, row => row.querySelector('strong').textContent), [
    'Saturday, January 9, 2027', 'Saturday, January 23, 2027', 'Saturday, February 6, 2027',
    'Saturday, February 20, 2027', 'Saturday, March 6, 2027',
  ]);
  assert.deepEqual(Array.from(rows, row => row.querySelector('span').textContent),
    [januaryHours, januaryHours, usualHours, usualHours, usualHours].map(hours => hours + ', while supplies last'));
  assert.doesNotMatch(find('#foodCalendarHours').textContent, /1:00 PM|1:30 PM/);
});

for (const [midnight, date, hours, nextDate, nextHours] of [
  ['2026-12-26T00:00:00-06:00', 'December 26, 2026', usualHours, 'January 9, 2027', januaryHours],
  ['2027-01-09T00:00:00-06:00', 'January 9, 2027', januaryHours, 'January 23, 2027', januaryHours],
  ['2027-01-23T00:00:00-06:00', 'January 23, 2027', januaryHours, 'February 6, 2027', usualHours],
  ['2027-02-06T00:00:00-06:00', 'February 6, 2027', usualHours, 'February 20, 2027', usualHours],
  ['2027-03-20T00:00:00-05:00', 'March 20, 2027', usualHours, 'April 3, 2027', usualHours],
]) {
  test('an open tab follows Central pickup hours on ' + date, t => {
    const find = openAt(t, midnight);
    function check(active, expectedDate = date, expectedHours = hours) {
      const banner = find('#foodStatus');
      assert.equal(banner.classList.contains('off'), !active);
      assert.equal(Boolean(find('.food-calendar-row.is-today')), active);
      assert.ok(banner.textContent.includes(expectedHours));
      if (!active) assert.ok(banner.textContent.includes(expectedDate));
      assert.match(banner.textContent, /while supplies last/);
      assert.doesNotMatch(banner.textContent + find('#foodInfoTitle').textContent, /available today/i);
      assert.ok(find('#foodTimeDetail').textContent.includes(expectedDate + ' • ' + expectedHours));
      assert.ok(find('.food-calendar-copy strong').textContent.includes(expectedDate));
      assert.ok(find('.food-calendar-copy span').textContent.includes(expectedHours));
    }
    check(false);
    t.mock.timers.tick(13 * 3600000 - 1);
    check(false);
    t.mock.timers.tick(1);
    if (hours === januaryHours) {
      check(false);
      t.mock.timers.tick(30 * 60000 - 1);
      check(false);
      t.mock.timers.tick(1);
    }
    check(true);
    t.mock.timers.tick((hours === januaryHours ? 90 : 120) * 60000 - 1);
    check(true);
    t.mock.timers.tick(1);
    check(false, nextDate, nextHours);
    assert.match(find('#foodInfoTitle').textContent, /ended/);
  });
}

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
