import { worshipKind } from './core.mjs';
import { mountWatch } from './viewer.mjs';
import { normalizeTenantWatch, selectedTenantFacebook, tenantDiscoveryReceipt,
  tenantSchedule, withinTenantGathering } from './tenant-config.mjs';

const settings = document.getElementById('tenant-watch-settings');
const { slug, name, settings: raw } = JSON.parse(settings.textContent);
const base = `/tenants/${slug}/`;
const watchPath = `${base}watch.html`;
if (document.body.dataset.tenantSlug !== slug || location.pathname !== watchPath) {
  throw Error('Watch settings do not match this tenant route.');
}

const watch = normalizeTenantWatch(raw);
const config = {
  name, timezone: watch.timezone, schedule: watch.schedule,
  channelId: watch.youtubeChannelId, facebookPage: watch.facebookPage,
  facebook: watch.facebookPage ? `https://www.facebook.com/${watch.facebookPage}` : null
};
const archiveBooklets = watch.sermonNotes.map((note, index) => ({ ...note, current: index === 0 }));

function serviceKind({ state, gathering }, now) {
  return state === 'pre-live' || withinTenantGathering(now, gathering) ? gathering.key : null;
}

function bookletFor(kind, selection) {
  if (kind && !worshipKind(kind)) return null;
  return selection ? archiveBooklets.find(note => note.id === selection) :
    archiveBooklets.find(note => note.kind === kind) || archiveBooklets[0];
}

async function discover() {
  const response = await fetch(`${base}youtube-live`, {
    cache: 'no-store', credentials: 'omit', redirect: 'error', signal: AbortSignal.timeout(8000)
  });
  if (!response.ok) throw Error('Broadcast lookup failed');
  const text = await response.text();
  if (text.length > 4096) throw Error('Broadcast receipt exceeded its limit');
  return tenantDiscoveryReceipt(watch, JSON.parse(text));
}

mountWatch({ config, scheduled: tenantSchedule, serviceKind, inFallbackWindow: withinTenantGathering, discover,
  facebookServiceVideo: selectedTenantFacebook(watch), bookletFor, archiveBooklets, watchPath });
