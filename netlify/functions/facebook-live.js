'use strict';

const GRAPH = 'https://graph.facebook.com/v27.0';
const FACEBOOK = 'https://www.facebook.com';
const PAGE = 'ChampionLifeFWB';
const FACEBOOK_ID = /^[0-9]{5,24}$/;
const TTL = 30_000;
const OFFLINE = { live: false, videoId: null };
const UNVERIFIED = { ...OFFLINE, error: 'provider-not-verified' };

let cachedResult;
let refreshInFlight;

async function graph(path, params, signal, token) {
  const url = new URL(GRAPH + path);
  url.search = new URLSearchParams(params);
  const headers = token ? { Authorization: 'Bearer ' + token } : {};
  const response = await fetch(url, { headers, redirect: 'error', signal });
  if (!response.ok) throw new Error('Facebook API request failed');
  const body = await response.json();
  if (!body || body.error) throw new Error('Invalid Facebook API response');
  return body;
}

function videoIdFor(broadcast, pageId) {
  if (typeof broadcast.video?.id === 'string' && FACEBOOK_ID.test(broadcast.video.id)) {
    return broadcast.video.id;
  }
  if (typeof broadcast.permalink_url !== 'string') return null;
  const url = new URL(broadcast.permalink_url, FACEBOOK);
  const match = /^\/([^/]+)\/videos\/([0-9]{5,24})\/?$/.exec(url.pathname);
  if (url.origin !== FACEBOOK || url.username || url.password || !match) return null;
  return match[1] === pageId || match[1].toLowerCase() === PAGE.toLowerCase() ? match[2] : null;
}

async function detectLive(token) {
  const signal = AbortSignal.timeout(6_500);
  const page = await graph('/me', { fields: 'id,username' }, signal, token);
  if (typeof page.id !== 'string' || !FACEBOOK_ID.test(page.id) ||
      page.username?.toLowerCase() !== PAGE.toLowerCase()) return UNVERIFIED;

  // Meta's Business SDK exposes this Page edge and the LIVE status filter.
  const broadcasts = await graph('/' + page.id + '/live_videos', {
    broadcast_status: '["LIVE"]',
    fields: 'status,from{id},permalink_url,video{id}',
    limit: '5'
  }, signal, token);
  if (!Array.isArray(broadcasts.data)) return UNVERIFIED;
  const live = broadcasts.data.filter(broadcast => ['LIVE', 'LIVE_NOW'].includes(broadcast?.status));
  if (!live.length) return OFFLINE;
  if (live.length !== 1 || live[0].from?.id !== page.id) return UNVERIFIED;

  const videoId = videoIdFor(live[0], page.id);
  if (!videoId) return UNVERIFIED;
  const url = FACEBOOK + '/' + PAGE + '/videos/' + videoId + '/';
  // Confirm public embed eligibility without sending the Page token.
  const embed = await graph('/oembed_video', { url, useiframe: 'true' }, signal);
  if (embed.type !== 'video' || !embed.html) return UNVERIFIED;
  return { live: true, videoId, url };
}

async function liveResult(token) {
  if (cachedResult?.expiresAt > Date.now()) return cachedResult;
  if (!refreshInFlight) {
    refreshInFlight = detectLive(token)
      .catch(() => UNVERIFIED)
      .then(body => {
        const checkedAt = Date.now();
        cachedResult = { body: { ...body, checkedAt }, expiresAt: checkedAt + TTL };
        return cachedResult;
      })
      .finally(() => { refreshInFlight = null; });
  }
  return refreshInFlight;
}

exports.handler = async function (event) {
  const headers = {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store'
  };
  if (event.httpMethod !== 'GET') {
    return { statusCode: 405, headers: { ...headers, allow: 'GET' }, body: '{}' };
  }

  const token = process.env.FACEBOOK_PAGE_ACCESS_TOKEN?.trim();
  const result = token
    ? await liveResult(token)
    : { body: { ...UNVERIFIED, checkedAt: Date.now() }, expiresAt: 0 };
  const secondsRemaining = Math.floor((result.expiresAt - Date.now()) / 1000);
  return {
    statusCode: 200,
    headers: {
      ...headers,
      'netlify-cdn-cache-control': secondsRemaining > 0
        ? `public, durable, s-maxage=${secondsRemaining}, must-revalidate`
        : 'no-store'
    },
    body: JSON.stringify(result.body)
  };
};
