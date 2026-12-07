import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import test from 'node:test';
import vm from 'node:vm';
import {JSDOM} from 'jsdom';
import {bookletFor, loadBookletCatalog} from '../../worship/public-bridge.mjs';
import {catalog as december2Catalog} from '../watch-public-release/sermon-catalog.fixture.mjs';
import {charterPublicFiles, withoutOutreachPrechecklistFiles, withoutPartnerPlatformFiles, withoutGuestFlowFiles, withoutGuestIntakeFiles, withoutMindenFollowUpPage, withoutDecember6SermonBooklet} from './people-round-1-public-files.mjs';

const root = new URL('../../', import.meta.url);
const read = path => readFileSync(new URL(path, root));
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const originals = [
  {
    slug: 'light-be-part-two',
    sha256: '9465d539bc7c267a68cc24031d9de5f84a37bfec51037c15571931e89d72e4e1',
    title: 'Light Be — Part Two'
  },
  {
    slug: 'rich-refreshed-blessed-part-three',
    sha256: 'af3c9111f5d50f6afb294e7c73b1e2e889269b2b0f5149df9b56cab4cd2dd875'
  },
  {
    slug: 'light-be-part-three',
    sha256: 'dbfbe3953cdc13ba0a22cb020f3dc50df04bf8eb25dab6376524767b7bcb7f44',
    title: 'Light Be — Part Three'
  }
];

for (const { slug, sha256, title } of originals) {
  test(`${slug} preserves the original Pastor Roddy HTML`, () => {
    const source = read(`booklets/${slug}/index.html`);
    const html = source.toString('utf8');
    assert.equal(hash(source), sha256, 'Exact source bytes, including embedded artwork');
    assert.equal((html.match(/class="face page\b/g) || []).length, 6);
    for (const id of ['book', 'prevBtn', 'nextBtn', 'counter', 'flipper', 'dots']) {
      assert.ok(html.includes(`id="${id}"`), `Required page control ${id}`);
    }
    const scripts = [...html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g)];
    assert.equal(scripts.length, 1);
    new vm.Script(scripts[0][1], { filename: `${slug}-original.js` });
    if (title) assert.ok(html.includes(title));
    if (slug === 'light-be-part-two') {
      assert.ok(html.includes('data:image/png;base64,') && html.includes('data:image/webp;base64,'));
    }
  });
}

test('reviewed public manifest keeps its original entries and order', () => {
  const files = JSON.parse(read('tools/site-build/public-files.json'));
  const historicalFiles = withoutDecember6SermonBooklet(withoutMindenFollowUpPage(withoutGuestIntakeFiles(withoutGuestFlowFiles(files))));
  const manifest = withoutPartnerPlatformFiles(withoutOutreachPrechecklistFiles(charterPublicFiles(historicalFiles)));
  const coordinator = ['staff-outreach-access.html', 'assets/js/staff-outreach-access.js', 'assets/css/staff-outreach-access.css'];
  const p1 = ['outreach-login.html', 'assets/css/outreach-login.css', 'assets/js/outreach-staff-session.js', 'outreach-team.html', 'assets/css/outreach-team-portal.css', 'assets/js/outreach-team-portal.js', 'staff-outreach-team-travel.html', 'assets/css/outreach-team-travel.css', 'assets/js/outreach-team-travel.js'];
  const december2Booklet = 'booklets/rich-refreshed-blessed-part-three/index.html';
  const intakeFiles = ['assets/js/sermon-notes.js', 'assets/js/staff-sermon-notes.js', 'staff-sermon-notes.html'];
  const reviewedManifest = manifest.slice(0, -intakeFiles.length);
  const productionCount = 508;
  // The c50 production manifest lost three retired Christmas Dinner entries on main.
  assert.equal(hash(JSON.stringify(reviewedManifest.slice(0, productionCount))), '1ba7ee8559041d3cc16d2baa1424a7c5b014d4a06693db1fe72c133aa2d82e38', 'All 508 remaining production entries retain their order');
  assert.equal(reviewedManifest.length, 512, 'Reviewed public files after Christmas Dinner registration removal');
  assert.equal(reviewedManifest.at(-1), december2Booklet, 'The December 2 booklet follows the earlier applications');
  assert.deepEqual(reviewedManifest.slice(productionCount - p1.length), [...p1, ...coordinator, december2Booklet]);
  assert.deepEqual(manifest.slice(reviewedManifest.length).sort(), intakeFiles);
  assert.equal(new Set(files).size, files.length, 'No duplicate public manifest entries');
  for (const file of coordinator) {
    assert.equal(files.filter(entry => entry === file).length, 1, `Exactly one reviewed coordinator setup entry: ${file}`);
  }
  for (const { slug } of originals) {
    assert.equal(files.filter(entry => entry === `booklets/${slug}/index.html`).length, 1, `${slug} appears once in the public manifest`);
  }
});

test('the reviewed catalog keeps the December 6 booklet current and preserves the earlier service archives', async () => {
  const currentHref = '/booklets/light-be-part-three/';
  const archiveHrefs = [
    '/booklets/rich-refreshed-blessed-part-three/',
    '/booklets/light-be-part-two/',
    '/booklets/wednesday-2026-11-18-service-notes/',
    '/booklets/light-be-part-one/'
  ];
  const catalog = {
    current: {
      ...december2Catalog.current,
      slug: 'light-be-part-three',
      serviceDate: '2026-12-06',
      serviceType: 'sunday',
      title: 'Light Be — Part Three',
      href: currentHref
    },
    archive: [december2Catalog.current, ...december2Catalog.archive]
  };
  const loadReviewedCatalog = () => loadBookletCatalog(async () => Response.json(catalog));
  const notes = new JSDOM(read('sermon-notes.html').toString('utf8'), {
    url: 'https://championlifefwb.com/sermon-notes',
    runScripts: 'outside-only'
  });
  try {
    const source = read('assets/js/sermon-notes.js').toString('utf8');
    const bridgeImport = "import {loadBookletCatalog} from '/worship/public-bridge.mjs';";
    assert.ok(source.startsWith(bridgeImport));
    const render = vm.runInContext(`(async loadBookletCatalog => {${source.slice(bridgeImport.length)}\n})`, notes.getInternalVMContext(), {
      filename: 'assets/js/sermon-notes.js'
    });
    await render(loadReviewedCatalog);
    const {document} = notes.window;
    assert.equal(document.querySelector('#sermon-booklet').getAttribute('src'), currentHref);
    assert.deepEqual(Array.from(document.querySelectorAll('[data-sermon-booklet-link]'), link => link.getAttribute('href')), [currentHref, currentHref]);
    assert.equal(document.querySelector('#sermon-notes-title').textContent, 'Light Be — Part Three · December 6, 2026');
    assert.match(document.querySelector('#sermon-notes-byline').textContent, /Sunday Worship/);
    assert.deepEqual(Array.from(document.querySelectorAll('#sermon-archive a'), link => link.getAttribute('href')), archiveHrefs);
  } finally {
    notes.window.close();
  }

  const {current, archive} = await loadReviewedCatalog();
  const booklets = [current, ...archive];
  const wednesday = bookletFor('wednesday-worship', null, booklets);
  assert.deepEqual([wednesday.serviceDate, wednesday.title, wednesday.href, wednesday.current], ['2026-12-02', 'Rich, Refreshed, Blessed — Part Three', archiveHrefs[0], false]);
  const sunday = bookletFor('sunday-worship', null, booklets);
  assert.deepEqual([sunday.serviceDate, sunday.title, sunday.href, sunday.current], ['2026-12-06', 'Light Be — Part Three', currentHref, true]);
  assert.deepEqual(archive.map(entry => entry.serviceDate), ['2026-12-02', '2026-11-22', '2026-11-18', '2026-11-15']);
  assert.deepEqual(archive.map(entry => entry.href), archiveHrefs);
});

test('sermon displays retain opaque booklet frames and same-origin catalog access', () => {
  const notes = read('sermon-notes.html').toString('utf8');
  assert.match(notes, /<iframe\b[^>]*\bsandbox="allow-scripts"/);
  assert.match(notes, /\bPrevious Sermon Booklets\b/);
  assert.match(notes, /id="sermon-archive"/);
  assert.match(notes, /src="\/assets\/js\/sermon-notes\.js"/);
  assert.doesNotMatch(notes, /champion-life-sermon-booklets\.netlify\.app/);
  assert.doesNotMatch(notes, /https:\/\/www\.inrevival\.com\/sermon/);
  const watch = read('worship/watch.mjs').toString('utf8');
  assert.ok(watch.includes("frame.setAttribute('sandbox','allow-scripts')"));
  const headers = read('netlify.toml').toString('utf8');
  assert.equal((headers.match(/frame-src 'self' about:/g) || []).length, 2);
});
