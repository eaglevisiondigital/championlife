import { facebookVideo, gatherings, videoId, worshipKind } from './core.mjs';
import { sermonBlockTags } from './sermon-blocks.mjs';

const allowedGathering = /^(?:sunday-worship|wednesday-worship|morning-prayer|sunday-prayer)$/;
const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const validText = (value, max) => typeof value === 'string' && !!value.trim() && value.length <= max;
const wholeNumber = (value, min, max) => Number.isInteger(value) && value >= min && value <= max;
const plainObject = value => value != null && typeof value === 'object' && !Array.isArray(value);
const exactKeys = (value, keys) => plainObject(value) && Object.keys(value).every(key => keys.includes(key));

function dateStamp(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(value);
  return Number.isFinite(+parsed) && parsed.toISOString().slice(0, 10) === value;
}

function instant(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/.test(value) || !dateStamp(value.slice(0, 10))) return NaN;
  return Date.parse(value);
}

export function normalizeTenantWatch(value = {}) {
  if (!exactKeys(value, ['timezone', 'schedule', 'youtubeChannelId', 'facebookPage', 'facebookVideoUrl', 'youtubeVideo', 'sermonNotes'])) {
    throw Error('Invalid tenant Watch settings.');
  }
  const { timezone = null, schedule = [], youtubeChannelId = null, facebookPage = null, facebookVideoUrl = null,
    youtubeVideo = null, sermonNotes = [] } = value;
  if (timezone !== null) new Intl.DateTimeFormat('en-US', { timeZone: timezone }).format();
  if (!Array.isArray(schedule) || schedule.length > 20 || schedule.length && !timezone || schedule.some(gathering =>
    !exactKeys(gathering, ['key', 'name', 'days', 'hour', 'minute', 'durationMinutes']) ||
    !allowedGathering.test(gathering.key) || !validText(gathering.name, 100) ||
    !Array.isArray(gathering.days) || !gathering.days.length || new Set(gathering.days).size !== gathering.days.length ||
    gathering.days.some(day => !wholeNumber(day, 0, 6)) || !wholeNumber(gathering.hour, 0, 23) ||
    !wholeNumber(gathering.minute, 0, 59) || !wholeNumber(gathering.durationMinutes, 1, 720))) {
    throw Error('Invalid tenant gathering schedule.');
  }
  if (youtubeChannelId !== null && (typeof youtubeChannelId !== 'string' || !/^UC[A-Za-z0-9_-]{22}$/.test(youtubeChannelId))) {
    throw Error('An exact YouTube channel ID is required.');
  }
  if (facebookPage !== null && (typeof facebookPage !== 'string' || !/^[A-Za-z0-9.]{1,100}$/.test(facebookPage) || /^\.{1,2}$/.test(facebookPage))) {
    throw Error('An exact Facebook page is required.');
  }
  if (facebookVideoUrl !== null && (!facebookPage || facebookVideo(facebookVideoUrl, { facebookPage }) !== facebookVideoUrl)) {
    throw Error('The Facebook video must belong to the configured page.');
  }
  if (youtubeVideo !== null) {
    if (!exactKeys(youtubeVideo, ['id', 'startsAt', 'endsAt']) || !youtubeChannelId || typeof youtubeVideo.id !== 'string' ||
      videoId(youtubeVideo.id) !== youtubeVideo.id || !(instant(youtubeVideo.endsAt) > instant(youtubeVideo.startsAt))) {
      throw Error('The YouTube video requires an exact ID and a bounded selection window.');
    }
  }
  if (!Array.isArray(sermonNotes) || sermonNotes.length > 30 || sermonNotes.some(note =>
    !exactKeys(note, ['id', 'title', 'kind', 'date', 'blocks']) ||
    !validText(note.id, 100) || !slugPattern.test(note.id) || !validText(note.title, 180) || !worshipKind(note.kind) ||
    !dateStamp(note.date) || !Array.isArray(note.blocks) || !note.blocks.length || note.blocks.length > 80 ||
    note.blocks.some(block => !exactKeys(block, ['type', 'text']) || !Object.hasOwn(sermonBlockTags, block.type) || !validText(block.text, 4000))) ||
    new Set(sermonNotes.map(note => note.id)).size !== sermonNotes.length) {
    throw Error('Invalid published sermon notes.');
  }
  return { timezone, schedule, youtubeChannelId, facebookPage, facebookVideoUrl, youtubeVideo,
    sermonNotes: [...sermonNotes].sort((left, right) => right.date.localeCompare(left.date)) };
}

export function tenantSchedule(config, now = Date.now()) {
  if (!config.schedule.length) return { state: 'scheduled', gathering: null, nextBoundary: Infinity };
  const all = gatherings(config, now);
  const end = gathering => gathering.startsAt + gathering.durationMinutes * 60000;
  const active = all.find(gathering => now >= gathering.startsAt && now <= end(gathering));
  const next = all.find(gathering => gathering.startsAt > now);
  const waiting = !active && next && now >= next.startsAt - 25 * 60000;
  return {
    state: waiting ? 'pre-live' : 'scheduled',
    gathering: active || next || null,
    nextBoundary: Math.min(...all.flatMap(gathering => [gathering.startsAt - 25 * 60000, gathering.startsAt, end(gathering) + 1]).filter(time => time > now))
  };
}

export function withinTenantGathering(now, gathering) {
  return !!gathering && now >= gathering.startsAt && now <= gathering.startsAt + gathering.durationMinutes * 60000;
}

function youtubeTarget(id, state, checkedAt, provenance) {
  return { state, checkedAt, provider: 'youtube', identity: id, videoId: id,
    url: 'https://www.youtube.com/watch?v=' + id, provenance };
}

export function tenantDiscoveryReceipt(config, payload, now = Date.now()) {
  if (!config.youtubeChannelId || payload?.channelId !== config.youtubeChannelId || typeof payload.live !== 'boolean') {
    throw Error('Broadcast evidence does not match the configured channel.');
  }
  if (payload.live) {
    if (typeof payload.videoId !== 'string' || videoId(payload.videoId) !== payload.videoId || payload.candidateVideoId != null) {
      throw Error('An exact verified broadcast is required.');
    }
    return youtubeTarget(payload.videoId, 'live', now, 'youtube-verified-live');
  }
  if (payload.videoId !== null) throw Error('Invalid inactive broadcast receipt.');
  if (payload.candidateVideoId != null) {
    if (typeof payload.candidateVideoId !== 'string' || videoId(payload.candidateVideoId) !== payload.candidateVideoId) {
      throw Error('An exact broadcast candidate is required.');
    }
    if (payload.source === 'tenant-selected-broadcast') {
      const selection = selectedTenantYouTube(config, now);
      if (selection?.videoId !== payload.candidateVideoId) throw Error('Broadcast selection does not match this tenant’s active selection.');
      return selection;
    }
    return youtubeTarget(payload.candidateVideoId, 'candidate', now, 'youtube-unverified-candidate');
  }
  return { state: payload.error ? 'unavailable' : 'scheduled', checkedAt: now, provider: 'youtube', identity: null, videoId: null };
}

export function selectedTenantYouTube(config, now = Date.now()) {
  const selection = config.youtubeVideo;
  if (!selection || now < instant(selection.startsAt) || now >= instant(selection.endsAt)) return null;
  return { ...youtubeTarget(selection.id, 'candidate', now, 'church-selected-broadcast'), expiresAt: instant(selection.endsAt) };
}

export function selectedTenantFacebook(config) {
  const url = config.facebookVideoUrl;
  return url ? { provider: 'facebook', identity: url, url, provenance: 'church-selected-service-video' } : null;
}
