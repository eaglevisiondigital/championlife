'use strict';

const CHANNEL_HANDLE = '@ChampionLifeFWB';
const CHANNEL_ID = 'UCG7j8eiL-qW8nzr2Sg7o2oA';
const VIDEO_ID = /^[A-Za-z0-9_-]{11}$/;
const LIVE_TTL = 60_000;
const CHANNEL_TTL = 24 * 60 * 60_000;
const OFFLINE = {live: false, videoId: null};
const UNVERIFIED = {...OFFLINE, error: 'provider-not-verified'};

let channelExpiresAt = 0;
let lastLiveVideoId = null;
let cachedResult;
let refreshInFlight;

async function list(resource, params, apiKey, signal) {
  const url = new URL('https://www.googleapis.com/youtube/v3/' + resource);
  url.search = new URLSearchParams(params);
  const response = await fetch(url, {
    headers: {'x-goog-api-key': apiKey},
    redirect: 'error',
    signal
  });
  if (!response.ok) throw new Error('YouTube API request failed');
  const body = await response.json();
  if (body?.error || !Array.isArray(body?.items)) throw new Error('Invalid YouTube API response');
  return body.items;
}

async function resolveChannel(apiKey, signal) {
  if (Date.now() >= channelExpiresAt) {
    const channels = await list('channels', {part: 'id', forHandle: CHANNEL_HANDLE}, apiKey, signal);
    if (channels.length !== 1 || channels[0]?.id !== CHANNEL_ID) {
      throw new Error('Champion Life channel identity could not be verified');
    }
    channelExpiresAt = Date.now() + CHANNEL_TTL;
  }
  return CHANNEL_ID;
}

async function verifyVideos(ids, channelId, apiKey, signal) {
  const videos = await list('videos', {
    part: 'snippet,status,liveStreamingDetails',
    id: ids.join(','),
    fields: 'items(id,snippet(channelId,liveBroadcastContent),status(embeddable),liveStreamingDetails(actualStartTime,actualEndTime))'
  }, apiKey, signal);
  return ids.find(id => videos.some(video =>
    video?.id === id &&
    video.snippet?.channelId === channelId &&
    video.snippet?.liveBroadcastContent === 'live' &&
    video.status?.embeddable === true &&
    Number.isFinite(Date.parse(video.liveStreamingDetails?.actualStartTime)) &&
    video.liveStreamingDetails?.actualEndTime == null
  ));
}

async function detectLive(apiKey) {
  const signal = AbortSignal.timeout(6_500);
  const channelId = await resolveChannel(apiKey, signal);
  if (lastLiveVideoId) {
    const id = await verifyVideos([lastLiveVideoId], channelId, apiKey, signal);
    if (id) return {live: true, videoId: id};
    lastLiveVideoId = null;
  }

  const items = await list('search', {
    part: 'snippet',
    channelId,
    type: 'video',
    eventType: 'live',
    videoEmbeddable: 'true',
    order: 'date',
    maxResults: '5',
    fields: 'items(id(kind,videoId),snippet(channelId,liveBroadcastContent))'
  }, apiKey, signal);
  if (items.length === 0) return OFFLINE;

  const ids = items.filter(item =>
    item?.id?.kind === 'youtube#video' &&
    typeof item.id.videoId === 'string' && VIDEO_ID.test(item.id.videoId) &&
    item.snippet?.channelId === channelId &&
    item.snippet?.liveBroadcastContent === 'live'
  ).map(item => item.id.videoId);
  if (ids.length === 0) return UNVERIFIED;

  // Search can lag a broadcast transition. Confirm the exact video before
  // embedding it, then use the lower-quota video lookup while it stays live.
  lastLiveVideoId = await verifyVideos(ids, channelId, apiKey, signal) || null;
  return lastLiveVideoId ? {live: true, videoId: lastLiveVideoId} : UNVERIFIED;
}

async function liveResult(apiKey) {
  if (cachedResult && cachedResult.expiresAt > Date.now()) return cachedResult;
  if (!refreshInFlight) {
    refreshInFlight = detectLive(apiKey)
      .catch(() => UNVERIFIED)
      .then(body => {
        cachedResult = {body, expiresAt: Date.now() + LIVE_TTL};
        return cachedResult;
      })
      .finally(() => { refreshInFlight = null; });
  }
  return refreshInFlight;
}

exports.handler = async function () {
  const apiKey = process.env.YOUTUBE_DATA_API_KEY?.trim();
  const result = apiKey ? await liveResult(apiKey) : {body: UNVERIFIED, expiresAt: 0};
  const secondsRemaining = Math.floor((result.expiresAt - Date.now()) / 1000);
  const headers = {
    'content-type': 'application/json; charset=utf-8',
    'access-control-allow-origin': '*',
    'cache-control': 'no-store',
    'netlify-cdn-cache-control': secondsRemaining > 0
      ? `public, durable, s-maxage=${secondsRemaining}, must-revalidate`
      : 'no-store'
  };
  return {statusCode: 200, headers, body: JSON.stringify(result.body)};
};
