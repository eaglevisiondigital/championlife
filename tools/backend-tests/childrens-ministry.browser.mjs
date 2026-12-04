import assert from 'node:assert/strict';
import { once } from 'node:events';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { chromium } from 'playwright';

const org = { id: '10000000-0000-4000-8000-000000000001', name: 'Test Fellowship' };
const userId = '20000000-0000-4000-8000-000000000001';
const weekId = '30000000-0000-4000-8000-000000000001';
const laterId = '30000000-0000-4000-8000-000000000002';
const prepared = '2026-12-04T18:00:00Z';
const lesson = {
  id: weekId, week_number: 1, title: 'The Good Shepherd', lesson: 'Read Psalm 23 together.',
  instructions: 'Bring a blank sheet for each child.', release_at: '2026-12-04T14:00:00Z',
  service_date: '2026-12-06', released: true, prepared_at: null,
  files: [{ title: 'Printable.txt', path: 'test-file' }],
  media_links: [{ title: 'Reading', url: 'https://example.com/reading' }, { title: 'Unsafe', url: 'javascript:void(0)' }]
};
const second = { ...lesson, id: laterId, title: 'Next week’s lesson', week_number: 2, released: false, release_at: '2099-12-01T20:00:00Z' };
const library = {
  series: [{ title: 'Psalms for children', weeks: [lesson] }], current_week_id: weekId,
  serving_schedule: [{ starts_at: '2026-12-06T16:00:00Z', area_name: 'Kids', role: 'Teacher' }]
};
const notice = { week_id: weekId, series_title: library.series[0].title, week_title: lesson.title, released_at: lesson.release_at, read_at: null };

function installAuth({ persona, org, userId, library, second, notice, prepared }) {
  let session = persona === 'signedOut' ? null : { user: { id: userId } };
  let authChanged;
  let publishingAttempt = 0;
  window.fixture = { calls: [], uploads: [], downloads: [] };
  if (persona === 'publisher') library.series[0].weeks.push(second);
  window.fixture.signOut = () => { session = null; authChanged?.('SIGNED_OUT', null); };
  function response(name, args) {
    window.fixture.calls.push({ name, args });
    switch (name) {
      case 'childrens_ministry_context':
        return { data: persona === 'untagged' ? [] : [{ ...org, can_publish: persona === 'publisher' }] };
      case 'childrens_curriculum': return { data: library };
      case 'childrens_curriculum_notifications': return { data: [notice] };
      case 'childrens_curriculum_read_notification': return { data: null };
      case 'childrens_week_details': return { data: {
        comments: [], preparation: persona === 'publisher' ? [
          { name: 'Prepared Teacher', prepared_at: prepared }, { name: 'Pending Teacher', prepared_at: null, serving: true }
        ] : null
      } };
      case 'childrens_mark_prepared': return { data: prepared };
      case 'childrens_add_comment': return { data: { author: 'Test Teacher', body: args.p_body, created_at: prepared } };
      case 'childrens_publish_series':
        publishingAttempt += 1;
        return publishingAttempt === 1 ? { error: new Error('Lost response') } : { data: { id: 'new-series' } };
      default: throw new Error(`Unexpected RPC ${name}`);
    }
  }
  window.ChampionLifeAuth = {
    getSession: async () => session,
    client: {
      auth: { onAuthStateChange(callback) { authChanged = callback; } },
      rpc(name, args) {
        const pending = Promise.resolve().then(() => response(name, args));
        pending.abortSignal = () => pending;
        return pending;
      },
      storage: { from(bucket) { return {
        async upload(path, file) { window.fixture.uploads.push({ bucket, path, name: file.name }); return { data: { path } }; },
        async download(path) { window.fixture.downloads.push({ bucket, path }); return { data: new Blob(['worksheet']) }; }
      }; } }
    }
  };
}

const manifest = new Map([
  ['/childrens-ministry', ['childrens-ministry.html', 'text/html']],
  ['/assets/css/childrens-ministry.css', ['assets/css/childrens-ministry.css', 'text/css']],
  ['/assets/css/partner-platform.css', ['assets/css/partner-platform.css', 'text/css']],
  ['/assets/js/childrens-ministry.js', ['assets/js/childrens-ministry.js', 'text/javascript']],
  ['/assets/js/childrens-ministry-access.js', ['assets/js/childrens-ministry-access.js', 'text/javascript']]
]);
const server = createServer(async (request, response) => {
  const pathname = new URL(request.url, 'http://127.0.0.1').pathname;
  const asset = manifest.get(pathname);
  if (!asset) return response.writeHead(404).end();
  const [path, contentType] = asset;
  const bytes = await readFile(new URL(`../../dist/${path}`, import.meta.url));
  response.writeHead(200, { 'Content-Type': contentType }).end(bytes);
});
server.listen(0, '127.0.0.1');
await once(server, 'listening');
const origin = `http://127.0.0.1:${server.address().port}`;
let browser;

async function visit(persona, exercise) {
  const context = await browser.newContext({ viewport: { width: 390, height: 850 }, timezoneId: 'America/Chicago' });
  const page = await context.newPage();
  page.setDefaultTimeout(7500);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.pathname === '/assets/js/champion-life-auth.js' && url.origin === origin) {
      const data = { persona, org, userId, library, second, notice, prepared };
      return route.fulfill({ body: `(${installAuth.toString()})(${JSON.stringify(data)});`, contentType: 'text/javascript' });
    }
    if (url.origin === origin && manifest.has(url.pathname)) return route.continue();
    return route.fulfill({ body: '', contentType: 'text/javascript' });
  });
  try {
    const path = `/childrens-ministry?organization=${org.id}`;
    assert.equal((await page.goto(origin + path)).status(), 200);
    await exercise(page, path);
    assert.deepEqual(errors, []);
  } finally {
    await context.close();
  }
}

try {
  browser = await chromium.launch({ executablePath: process.env.TEST_CHROMIUM_BIN });
  await visit('signedOut', async (page, path) => {
    const signIn = page.getByRole('link', { name: 'Sign in to your account' });
    await signIn.waitFor();
    const href = new URL(await signIn.getAttribute('href'), origin);
    assert.equal(href.pathname, '/discipleship-login.html');
    assert.equal(href.searchParams.get('next'), path);
    assert.deepEqual(await page.evaluate(() => window.fixture.calls), []);
  });
  await visit('untagged', async page => {
    await page.getByRole('heading', { name: 'Page unavailable' }).waitFor();
    assert.deepEqual(await page.evaluate(() => window.fixture.calls.map(call => call.name)), ['childrens_ministry_context']);
  });
  await visit('teacher', async (page, path) => {
    await page.getByRole('heading', { name: 'Week 1 · The Good Shepherd' }).waitFor();
    await page.getByRole('heading', { name: 'Your serving schedule' }).waitFor();
    assert.equal(await page.getByText('Publish a series').count(), 0);
    assert.equal(await page.getByRole('link', { name: 'Unsafe' }).count(), 0);
    const inbox = page.getByText('Release notifications (1 unread)', { exact: true });
    await inbox.click();
    await page.getByRole('link', { name: 'Psalms for children · The Good Shepherd' }).click();
    await page.getByText('Release notifications', { exact: true }).waitFor();
    const downloadEvent = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Printable.txt' }).click();
    assert.equal((await downloadEvent).suggestedFilename(), 'Printable.txt');
    assert.deepEqual(await page.evaluate(() => window.fixture.downloads), [{ bucket: 'childrens-curriculum', path: 'test-file' }]);
    await page.getByRole('button', { name: 'Mark as read and prepared' }).click();
    await page.getByText(/Marked prepared/).waitFor();
    await page.getByLabel('Reply or ask a question').fill('Can we bring extra copies?');
    await page.getByRole('button', { name: 'Post reply' }).click();
    await page.getByText('Can we bring extra copies?').waitFor();
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    await page.goto(`${origin}${path}#week-${laterId}`);
    await page.getByRole('heading', { name: 'Week unavailable' }).waitFor();
    await page.evaluate(() => window.fixture.signOut());
    await page.getByRole('heading', { name: 'Page unavailable' }).waitFor();
    assert.equal(await page.getByText('Psalms for children').count(), 0);
  });
  await visit('publisher', async page => {
    await page.getByText(/Prepared Teacher · Prepared/).waitFor();
    await page.getByText('Pending Teacher · Serving this week · Pending').waitFor();
    await page.getByRole('link', { name: /Next week’s lesson/ }).click();
    await page.getByText(/Scheduled to release/).waitFor();
    assert.equal(await page.getByRole('button', { name: 'Mark as read and prepared' }).count(), 0);
    await page.getByText('Publish a series', { exact: true }).click();
    await page.getByLabel('Series title').fill('Service and Kindness');
    await page.getByRole('button', { name: 'Add a week' }).click();
    for (const [index, date] of ['2026-12-06', '2099-12-06'].entries()) {
      await page.getByLabel('Week title').nth(index).fill(`Kindness ${index + 1}`);
      await page.getByLabel('Service date').nth(index).fill(date);
      await page.getByLabel('Lesson', { exact: true }).nth(index).fill('Read and discuss.');
      await page.getByLabel('Teacher instructions').nth(index).fill('Bring the handout.');
    }
    await page.getByLabel('Release', { exact: true }).nth(1).selectOption('scheduled');
    await page.getByRole('group', { name: 'Week 2' }).getByLabel(/Release date and time/).fill('2099-12-05T12:00');
    await page.getByLabel(/Printables and files/).first().setInputFiles({ name: 'handout.txt', mimeType: 'text/plain', buffer: Buffer.from('Worksheet') });
    await page.getByRole('button', { name: 'Add a media link' }).nth(1).click();
    await page.getByLabel('Media title').fill('Song');
    await page.getByLabel('Media URL').fill('https://example.com/song');
    await page.getByRole('button', { name: 'Publish series', exact: true }).click();
    await page.getByRole('button', { name: 'Retry publication' }).click();
    await page.getByText(/Series saved/).waitFor();
    const { calls, uploads } = await page.evaluate(() => window.fixture);
    const publications = calls.filter(call => call.name === 'childrens_publish_series').map(call => call.args);
    assert.equal(publications.length, 2);
    assert.deepEqual(publications[0], publications[1]);
    const [first, drip] = publications[0].p_weeks;
    assert.equal(first.release_mode, 'immediate');
    assert.equal(drip.release_mode, 'scheduled');
    assert.equal(drip.release_at, '2099-12-05T18:00:00.000Z');
    assert.equal(drip.media_links[0].url, 'https://example.com/song');
    assert.equal(uploads.length, 1);
    assert.deepEqual(first.files, [{ title: 'handout.txt', path: uploads[0].path }]);
    assert(uploads[0].path.startsWith(`${org.id}/${userId}/${publications[0].p_request_id}/`));
  });
  console.log('PASS Children’s Ministry in Chromium with synthetic signed-out, untagged, teacher and publisher accounts');
} finally {
  await browser?.close();
  server.close();
}
