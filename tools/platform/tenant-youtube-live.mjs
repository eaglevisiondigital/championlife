import { selectedTenantYouTube } from '../../worship/tenant-config.mjs';

const videoId = /^[A-Za-z0-9_-]{11}$/;
const channelId = /^UC[A-Za-z0-9_-]{22}$/;
const youtube = 'https://www.youtube.com';
const acceptedHosts = new Set(['www.youtube.com', 'youtube.com', 'm.youtube.com']);
const headers = { 'accept-language': 'en-US,en;q=0.9', 'user-agent': 'Mozilla/5.0' };
const maximumBytes = 2_000_000;

function redirectId(location) {
  try {
    const url = new URL(location, youtube);
    if (url.protocol !== 'https:' || !acceptedHosts.has(url.hostname) || url.username || url.password || url.port) return null;
    const id = url.pathname === '/watch' && url.searchParams.getAll('v').length === 1
      ? url.searchParams.get('v') : /^\/live\/([A-Za-z0-9_-]{11})\/?$/.exec(url.pathname)?.[1];
    return videoId.test(id || '') ? id : null;
  } catch {
    return null;
  }
}

function jsonEnd(text, start) {
  let depth = 0, quoted = false, escaped = false;
  for (let index = start; index < Math.min(text.length, start + 1_048_576); index++) {
    const character = text[index];
    if (quoted) {
      if (escaped) escaped = false;
      else if (character === '\\') escaped = true;
      else if (character === '"') quoted = false;
    } else if (character === '"') quoted = true;
    else if (character === '{') depth++;
    else if (character === '}' && --depth === 0) return index + 1;
  }
  return -1;
}

function playerDetails(text) {
  const assignments = /(?:\bytInitialPlayerResponse|window\["ytInitialPlayerResponse"\])\s*=\s*\{/g;
  let found, count = 0;
  for (const match of text.matchAll(assignments)) {
    if (++count > 8) return null;
    const start = match.index + match[0].length - 1;
    const end = jsonEnd(text, start);
    if (end === -1) return null;
    const details = JSON.parse(text.slice(start, end))?.videoDetails;
    if (!videoId.test(details?.videoId || '') || !channelId.test(details?.channelId || '')) return null;
    const current = { id: details.videoId, channel: details.channelId, live: details.isLive === true };
    if (found && (found.id !== current.id || found.channel !== current.channel || found.live !== current.live)) return null;
    found = current;
  }
  return found || null;
}

async function readPlayer(response) {
  if (!response.ok || !response.body) return null;
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let size = 0, text = '';
  try {
    while (size < maximumBytes) {
      const { done, value } = await reader.read();
      if (done) break;
      text += decoder.decode(value.subarray(0, maximumBytes - size), { stream: true });
      size += value.byteLength;
    }
    return size < maximumBytes ? playerDetails(text + decoder.decode()) : null;
  } finally {
    void reader.cancel().catch(() => {});
  }
}

export async function detectTenantYouTube(watch, { fetcher = fetch, now = Date.now() } = {}) {
  const channel = watch.youtubeChannelId;
  if (typeof channel !== 'string' || !channelId.test(channel)) return { channelId: null, live: false, videoId: null };
  const inactive = { channelId: channel, live: false, videoId: null };
  const unavailable = { ...inactive, error: 'provider-not-verified' };
  const options = { redirect: 'manual', headers, signal: AbortSignal.timeout(5000) };
  const checkVideo = id => readPlayerResponse(`${youtube}/watch?v=${id}`);
  const readPlayerResponse = async url => {
    try { return await readPlayer(await fetcher(url, options)); }
    catch { return null; }
  };
  async function checkChannel() {
    const response = await fetcher(`${youtube}/channel/${channel}/live`, options);
    if (response.status >= 300 && response.status < 400) {
      const expectedId = redirectId(response.headers.get('location'));
      void response.body?.cancel().catch(() => {});
      if (!expectedId) return null;
      const broadcast = await checkVideo(expectedId);
      return broadcast?.id === expectedId ? broadcast : null;
    }
    return readPlayer(response);
  }

  const selection = selectedTenantYouTube(watch, now);
  const [channelBroadcast, selectedBroadcast] = await Promise.all([
    checkChannel().catch(() => null), selection ? checkVideo(selection.videoId) : null
  ]);
  if (channelBroadcast?.channel === channel && channelBroadcast.live) return { channelId: channel, live: true, videoId: channelBroadcast.id };
  if (selectedBroadcast?.channel === channel && selectedBroadcast.id === selection?.videoId) {
    if (selectedBroadcast.live) return { channelId: channel, live: true, videoId: selectedBroadcast.id };
    return { ...inactive, candidateVideoId: selection.videoId, source: 'tenant-selected-broadcast' };
  }
  return channelBroadcast?.channel === channel ? { ...inactive, candidateVideoId: channelBroadcast.id } : unavailable;
}
