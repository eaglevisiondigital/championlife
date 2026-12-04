import assert from 'node:assert/strict';
import test from 'node:test';
import { detectTenantYouTube } from '../platform/tenant-youtube-live.mjs';
import { renderTenantSermonNotes, renderTenantWatch, validateTenantWatch } from '../site-build/tenant-watch.mjs';
import { tenantDiscoveryReceipt } from '../../worship/tenant-config.mjs';

const tenants = [
  { slug: 'remnant-nation', name: 'Remnant Nation', channel: `UC${'a'.repeat(22)}`, video: 'RemnantDemo' },
  { slug: 'lockliel', name: 'LOCKLIEL', channel: `UC${'b'.repeat(22)}`, video: 'Lockliel123' }
];
const now = Date.parse('2026-12-04T02:00:00Z');
const selectionFor = id => ({ id, startsAt: '2026-12-04T01:00:00Z', endsAt: '2026-12-04T03:00:00Z' });
const inactive = new Response('Not live', { status: 403 });
const player = (owner, isLive) => new Response(`var ytInitialPlayerResponse = ${JSON.stringify({
  videoDetails: { channelId: owner.channel, videoId: owner.video, isLive }
})};`);

for (const [own, foreign] of [tenants, [...tenants].reverse()]) {
  test(`${own.slug} discovery refuses ${foreign.slug} media in both provider entry points`, async () => {
    const disabled = await detectTenantYouTube({}, { fetcher: () => assert.fail('unconfigured tenant must not contact YouTube') });
    assert.deepEqual(disabled, { channelId: null, live: false, videoId: null });
    const watch = validateTenantWatch({ youtubeChannelId: own.channel, youtubeVideo: selectionFor(foreign.video) });
    const seen = [];
    const receipt = await detectTenantYouTube(watch, { now, fetcher: async url => {
      seen.push(url);
      if (url.includes('/channel/')) return new Response(null, {
        status: 302, headers: { location: `https://www.youtube.com/watch?v=${foreign.video}` }
      });
      return player(foreign, true);
    } });
    assert(seen.includes(`https://www.youtube.com/channel/${own.channel}/live`));
    assert(seen.includes(`https://www.youtube.com/watch?v=${foreign.video}`));
    assert.deepEqual(receipt, { channelId: own.channel, live: false, videoId: null, error: 'provider-not-verified' });
    assert.throws(() => tenantDiscoveryReceipt(watch, { channelId: foreign.channel, live: true, videoId: foreign.video }, now), /configured channel/);

    const configured = validateTenantWatch({ youtubeChannelId: own.channel, youtubeVideo: selectionFor(own.video) });
    const result = await detectTenantYouTube(configured, { now, fetcher: async url =>
      url.endsWith(`/watch?v=${own.video}`) ? player(own, false) : inactive });
    assert.deepEqual(result, { channelId: own.channel, live: false, videoId: null,
      candidateVideoId: own.video, source: 'tenant-selected-broadcast' });
    const admitted = tenantDiscoveryReceipt(configured, result, now);
    assert.equal(admitted.videoId, own.video);
    assert.equal(admitted.state, 'candidate');
    assert.throws(() => tenantDiscoveryReceipt(configured, { ...result, candidateVideoId: foreign.video }, now), /active selection/);
    assert.throws(() => tenantDiscoveryReceipt(configured, result, Date.parse(configured.youtubeVideo.endsAt)), /active selection/);
  });

  test(`${own.slug} Watch and sermon archive keep tenant routes and render public notes as text`, () => {
    const note = '<img src=x onerror=alert(1)> </script><script>throw new Error()</script>';
    const tenant = { ...own, brandColor: '#34564b', givingLabel: 'Quick Giving',
      watch: { sermonNotes: [{ id: 'preview-notes', kind: 'sunday-worship', date: '2026-12-04', title: 'Preview sermon',
        blocks: [{ type: 'text', text: note }] }] } };
    const watchPage = renderTenantWatch(tenant);
    const notes = renderTenantSermonNotes(tenant);
    assert(watchPage.includes(`/tenants/${own.slug}/sermon-notes.html`));
    assert(notes.includes(`/tenants/${own.slug}/watch.html`));
    assert(!watchPage.includes(foreign.slug));
    assert(!notes.includes(foreign.slug));
    assert(!watchPage.includes(note));
    assert(!notes.includes(note));
    assert(notes.includes('&lt;img'));
    assert(watchPage.includes('\\u003c/script>'));
  });
}
