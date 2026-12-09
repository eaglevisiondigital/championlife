import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../../netlify/functions/youtube-live.js', import.meta.url), 'utf8');
const key = 'test-api-key';
const channelId = 'UCG7j8eiL-qW8nzr2Sg7o2oA';
const otherChannel = 'UCAAAAAAAAAAAAAAAAAAAAAA';
const videoId = 'Abc123XYZ_0';
const nextVideoId = 'DeF456UVW_1';
const offline = {live: false, videoId: null};
const unverified = {...offline, error: 'provider-not-verified'};

const searchHit = (id = videoId, changes = {}) => ({
  id: {kind: 'youtube#video', videoId: id},
  snippet: {channelId, liveBroadcastContent: 'live', ...changes}
});
const liveVideo = (id = videoId, changes = {}) => ({
  id,
  snippet: {channelId, liveBroadcastContent: 'live'},
  status: {embeddable: true},
  liveStreamingDetails: {actualStartTime: '2026-12-03T00:30:00Z'},
  ...changes
});

function setup({
  apiKey = key,
  channels = () => [{id: channelId}],
  search = () => [searchHit()],
  videos = () => [liveVideo()]
} = {}) {
  let now = Date.parse('2026-12-03T00:45:00Z');
  class Clock extends Date {
    static now() { return now; }
  }
  const calls = [];
  const replies = {channels, search, videos};
  const scope = {
    exports: {},
    process: {env: {YOUTUBE_DATA_API_KEY: apiKey}},
    URL, URLSearchParams, Date: Clock, AbortSignal,
    fetch: async (url, options) => {
      assert.equal(url.origin, 'https://www.googleapis.com');
      assert.equal(url.search.includes(key), false);
      assert.equal(options.headers['x-goog-api-key'], key);
      assert.equal(options.redirect, 'error');
      assert(options.signal instanceof AbortSignal);
      const resource = url.pathname.replace('/youtube/v3/', '');
      calls.push({resource, params: url.searchParams});
      const reply = await replies[resource](url.searchParams);
      return Array.isArray(reply) ? Response.json({items: reply}) : reply;
    }
  };
  vm.runInNewContext(source, scope, {timeout: 1000});
  return {
    calls,
    advance: ms => { now += ms; },
    async request() {
      const result = await scope.exports.handler();
      assert.equal(result.statusCode, 200);
      assert.match(result.headers['content-type'], /application\/json/);
      assert.equal(result.headers['cache-control'], 'no-store');
      assert(!result.body.includes(key));
      return {body: JSON.parse(result.body), cdnCache: result.headers['netlify-cdn-cache-control']};
    }
  };
}

test('resolves the handle and confirms the public embeddable live video', async () => {
  const app = setup();
  const result = await app.request();
  assert.deepEqual(result.body, {live: true, videoId});
  assert.match(result.cdnCache, /durable, s-maxage=60, must-revalidate/);
  const [channels, search, videos] = app.calls;
  assert.deepEqual([channels.resource, search.resource, videos.resource], ['channels', 'search', 'videos']);
  assert.equal(channels.params.get('forHandle'), '@ChampionLifeFWB');
  assert.equal(search.params.get('channelId'), channelId);
  assert.equal(search.params.get('eventType'), 'live');
  assert.equal(search.params.get('type'), 'video');
  assert.equal(search.params.get('videoEmbeddable'), 'true');
  assert.equal(videos.params.get('id'), videoId);
});

test('an empty live search is confirmed offline', async () => {
  const app = setup({search: () => []});
  assert.deepEqual((await app.request()).body, offline);
  assert.deepEqual(app.calls.map(call => call.resource), ['channels', 'search']);
});

test('missing or whitespace-only API key yields fallback without fetching', async () => {
  const app = setup({apiKey: '  '});
  assert.deepEqual(await app.request(), {body: unverified, cdnCache: 'no-store'});
  assert.equal(app.calls.length, 0);
});

test('a mismatched handle cannot run a live search', async () => {
  const app = setup({channels: () => [{id: otherChannel}]});
  assert.deepEqual((await app.request()).body, unverified);
  assert.deepEqual(app.calls.map(call => call.resource), ['channels']);
});

test('invalid, unrelated, and non-live results cannot become an embed candidate', async () => {
  const app = setup({search: () => [
    searchHit('invalid'),
    searchHit(videoId, {channelId: otherChannel}),
    searchHit(videoId, {liveBroadcastContent: 'upcoming'})
  ]});
  assert.deepEqual((await app.request()).body, unverified);
  assert.deepEqual(app.calls.map(call => call.resource), ['channels', 'search']);
});

test('search results must confirm exact identity, start, live state, and embeddability', async () => {
  const invalid = [
    liveVideo(nextVideoId),
    liveVideo(videoId, {snippet: {channelId: otherChannel, liveBroadcastContent: 'live'}}),
    liveVideo(videoId, {snippet: {channelId, liveBroadcastContent: 'none'}}),
    liveVideo(videoId, {status: {embeddable: false}}),
    liveVideo(videoId, {liveStreamingDetails: {scheduledStartTime: '2026-12-03T00:30:00Z'}}),
    liveVideo(videoId, {liveStreamingDetails: {
      actualStartTime: '2026-12-03T00:30:00Z',
      actualEndTime: '2026-12-03T00:40:00Z'
    }})
  ];
  for (const video of invalid) {
    assert.deepEqual((await setup({videos: () => [video]}).request()).body, unverified);
  }
});

test('parallel and repeated requests share a refresh and the CDN gets the remaining TTL', async () => {
  const app = setup();
  const first = await Promise.all([app.request(), app.request(), app.request()]);
  assert(first.every(result => result.body.live));
  assert.equal(app.calls.length, 3);

  app.advance(40_000);
  const cached = await app.request();
  assert.deepEqual(cached.body, {live: true, videoId});
  assert.match(cached.cdnCache, /s-maxage=20/);
  assert.equal(app.calls.length, 3);

  app.advance(20_000);
  assert.deepEqual((await app.request()).body, {live: true, videoId});
  assert.deepEqual(app.calls.map(call => call.resource), ['channels', 'search', 'videos', 'videos']);
});

test('the end of a broadcast triggers rediscovery of a replacement', async () => {
  let current = videoId;
  const app = setup({
    search: () => [searchHit(current)],
    videos: params => params.get('id') === current ? [liveVideo(current)] : []
  });
  assert.deepEqual((await app.request()).body, {live: true, videoId});
  current = nextVideoId;
  app.advance(60_000);
  assert.deepEqual((await app.request()).body, {live: true, videoId: nextVideoId});
  assert.deepEqual(app.calls.map(call => call.resource), [
    'channels', 'search', 'videos', 'videos', 'search', 'videos'
  ]);
});

test('a failed recheck never serves expired live evidence', async () => {
  let unavailable = false;
  const app = setup({videos: () => {
    if (unavailable) throw Error('upstream timeout');
    return [liveVideo()];
  }});
  assert.deepEqual((await app.request()).body, {live: true, videoId});
  unavailable = true;
  app.advance(60_000);
  assert.deepEqual((await app.request()).body, unverified);
  await app.request();
  assert.equal(app.calls.length, 4);
});

test('quota, permission, and malformed responses fail closed', async () => {
  for (const reply of [
    () => Response.json({error: {message: key}}, {status: 403}),
    () => new Response('', {status: 429}),
    () => new Response('<html>Unavailable</html>'),
    () => Response.json({error: {message: key}, items: []}),
    () => Response.json({pageInfo: {totalResults: 0}})
  ]) {
    assert.deepEqual((await setup({search: reply}).request()).body, unverified);
  }
});
