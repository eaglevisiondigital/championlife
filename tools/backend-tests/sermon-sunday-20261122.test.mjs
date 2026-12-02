import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import test from 'node:test';
import vm from 'node:vm';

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
    if (title) {
      assert.ok(html.includes(title));
      assert.ok(html.includes('data:image/png;base64,') && html.includes('data:image/webp;base64,'));
    }
  });
}

test('reviewed public manifest keeps its original entries and order', () => {
  const manifest = JSON.parse(read('tools/site-build/public-files.json'));
  const coordinator = ['staff-outreach-access.html', 'assets/js/staff-outreach-access.js', 'assets/css/staff-outreach-access.css'];
  const p1 = ['outreach-login.html', 'assets/css/outreach-login.css', 'assets/js/outreach-staff-session.js', 'outreach-team.html', 'assets/css/outreach-team-portal.css', 'assets/js/outreach-team-portal.js', 'staff-outreach-team-travel.html', 'assets/css/outreach-team-travel.css', 'assets/js/outreach-team-travel.js'];
  const decemberBooklet = `booklets/${originals[1].slug}/index.html`;
  // Canonical JSON of the 511-entry c50 production manifest pins every earlier path.
  assert.equal(hash(JSON.stringify(manifest.slice(0, 511))), '597d38432276ea625eed57854c094a0a0d4c891f2ca26c9266c050f2987a4a3e');
  assert.deepEqual(manifest.slice(511 - p1.length, 515), [...p1, ...coordinator, decemberBooklet]);
  assert.deepEqual(manifest.slice(515).sort(), ['assets/js/sermon-notes.js', 'assets/js/staff-sermon-notes.js', 'staff-sermon-notes.html']);
  assert.equal(new Set(manifest).size, manifest.length);
  for (const { slug } of originals) {
    assert.ok(manifest.includes(`booklets/${slug}/index.html`));
  }
});

test('sermon displays retain opaque booklet frames and same-origin catalog access', () => {
  const notes = read('sermon-notes.html').toString('utf8');
  assert.match(notes, /<iframe\b[^>]*\bsandbox="allow-scripts"/);
  assert.match(notes, /\bPrevious Sermon Booklets\b/);
  assert.match(notes, /id="sermon-archive"/);
  assert.match(notes, /src="\/assets\/js\/sermon-notes\.js"/);
  assert.doesNotMatch(notes, /champion-life-sermon-booklets\.netlify\.app/);
  const watch = read('worship/watch.mjs').toString('utf8');
  assert.ok(watch.includes("frame.setAttribute('sandbox','allow-scripts')"));
  const headers = read('netlify.toml').toString('utf8');
  assert.equal((headers.match(/frame-src 'self' about:/g) || []).length, 2);
});
