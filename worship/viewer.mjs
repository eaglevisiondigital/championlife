import { worshipKind } from './core.mjs';
import { mountBible } from './bible.mjs';
import { mountSchedule } from './config.mjs';
import { conversationPlan, desktopChatEnvironment, playerWidthLimit } from './engagement.mjs';
import { renderSermonBlocks } from './sermon-blocks.mjs';

const providers = ['youtube', 'facebook'];
const receiptLifetime = 90_000;
const refreshInterval = 60_000;
const providerName = { youtube: 'YouTube', facebook: 'Facebook' };
const statuses = {
  live: 'LIVE', candidate: 'CHECK BROADCAST', selectedYouTube: 'TODAY’S BROADCAST',
  selectedFacebook: 'SELECTED BROADCAST', 'pre-live': 'STARTING SHORTLY', scheduled: 'SCHEDULED',
  unavailable: 'BROADCAST UNAVAILABLE', channelFallback: 'CHECK YOUTUBE', unconfigured: 'BROADCAST NOT SET UP'
};
const playerErrors = {
  100: 'This video is unavailable or private. Use the original broadcast if available.',
  101: 'The provider does not allow this video to be embedded. Use the original broadcast.',
  150: 'The provider does not allow this video to be embedded. Use the original broadcast.',
  153: 'The provider could not identify this embedded player. Use the original broadcast.'
};

function setDestination(link, href) {
  link.hidden = !href;
  if (href) link.href = href;
  else link.removeAttribute('href');
}

export function mountWatch({ config, scheduled, serviceKind, inFallbackWindow, discover, facebookServiceVideo,
  bookletFor, archiveBooklets, watchPath }) {
  const element = id => document.getElementById(id);
  const workspace = element('worship-workspace');
  const shell = element('player-shell');
  const frames = { youtube: element('worship-player'), facebook: element('facebook-player') };
  const youtubeTemplate = frames.youtube.cloneNode(false);
  const chat = element('conversation-frame');
  const chatScroll = element('conversation-scroll');
  const guestNotes = element('guest-notes');
  const publishedNotes = element('published-booklet-host');
  const tv = element('tv-guidance');
  const tvButton = element('watch-tv');
  const reloadFacebook = element('reload-facebook');
  let active = true;
  let provider = 'youtube';
  let viewerMode = 'watch-only';
  let receipt = null;
  let mounted = null;
  let blockedKey = null;
  let blockedMessage = '';
  let request = 0;
  let generation = 0;
  let boundaryTimer;
  let pollTimer;
  let apiPromise;
  let youtubePlayer = null;
  let bookletSelection = null;
  let bookletKey = null;

  function viewportGeometry() {
    const view = window.visualViewport;
    const height = view?.height || innerHeight;
    const mobile = innerWidth <= 980;
    const split = mobile && innerWidth >= 660 && innerWidth > innerHeight;
    const root = document.documentElement;
    workspace.dataset.compactSplit = String(split);
    root.style.setProperty('--watch-viewport-height', `${Math.floor(height)}px`);
    root.style.setProperty('--watch-player-width', `${playerWidthLimit(height)}px`);
    root.style.setProperty('--watch-viewport-offset', `${mobile ? Math.max(0, view?.offsetTop || 0) : 0}px`);
    const stage = document.querySelector('.video-stage').getBoundingClientRect().height;
    root.style.setProperty('--watch-sticky-height', `${mobile && !split ? Math.ceil(stage) : 0}px`);
    workspace.dataset.shortViewport = String(height < stage + 96);
    element('viewport-help').hidden = height >= stage + 96;
  }

  function retireConversation() {
    chat.removeAttribute('src');
    chat.hidden = true;
    chatScroll.hidden = true;
  }

  function releaseYouTube({ player, frame }) {
    const current = frame === frames.youtube;
    const parent = frame.parentNode;
    const next = frame.nextSibling;
    let owned = frame;
    try { owned = player.getIframe?.() || frame; } catch {}
    if (owned === frame) {
      try { player.destroy?.(); } catch {}
    }
    if (!current || frame !== frames.youtube) return;
    const blank = youtubeTemplate.cloneNode(false);
    if (frame.parentNode) frame.replaceWith(blank);
    else if (parent?.isConnected) parent.insertBefore(blank, next?.parentNode === parent ? next : null);
    frames.youtube = blank;
  }

  function stopPlayback() {
    retireConversation();
    generation++;
    const retired = youtubePlayer;
    youtubePlayer = null;
    if (retired) releaseYouTube(retired);
    for (const frame of Object.values(frames)) {
      frame.removeAttribute('src');
      frame.hidden = true;
    }
    mounted = null;
  }

  function playerError(key, mediaGeneration, code) {
    if (!active || mounted?.key !== key || generation !== mediaGeneration) return;
    blockedKey = key;
    blockedMessage = playerErrors[code] || 'This video cannot play here. Open the broadcast on its platform.';
    stopPlayback();
    paint();
  }

  function connectYouTube(frame, key, mediaGeneration) {
    if (!apiPromise) {
      apiPromise = new Promise(resolve => {
        if (window.YT?.Player) return resolve();
        const prior = window.onYouTubeIframeAPIReady;
        window.onYouTubeIframeAPIReady = () => {
          try { prior?.(); } finally { resolve(); }
        };
        const script = document.createElement('script');
        script.src = 'https://www.youtube.com/iframe_api';
        script.onerror = () => resolve();
        document.head.append(script);
      });
    }
    void apiPromise.then(() => {
      if (!active || mounted?.key !== key || generation !== mediaGeneration || frame !== frames.youtube || !window.YT?.Player) return;
      let player;
      try {
        player = new window.YT.Player(frame, { events: { onError: event => playerError(key, mediaGeneration, event.data) } });
      } catch {
        playerError(key, mediaGeneration);
        return;
      }
      const registration = { player, frame };
      if (!active || mounted?.key !== key || generation !== mediaGeneration || frame !== frames.youtube) releaseYouTube(registration);
      else youtubePlayer = registration;
    });
  }

  function mountMedia(target) {
    const key = `${provider}:${target.identity}`;
    if (mounted?.key === key) {
      mounted.target = target;
      return;
    }
    stopPlayback();
    const mediaGeneration = generation;
    mounted = { key, target };
    const old = frames[provider];
    const frame = old.cloneNode(false);
    old.replaceWith(frame);
    frames[provider] = frame;
    frame.addEventListener('error', () => playerError(key, mediaGeneration));
    if (provider === 'youtube') {
      const playerOptions = new URLSearchParams({ playsinline: '1', rel: '0', enablejsapi: '1', origin: location.origin });
      frame.src = `https://www.youtube.com/embed/${target.videoId}?${playerOptions}`;
      connectYouTube(frame, key, mediaGeneration);
    } else {
      const width = String(Math.max(220, Math.min(500, shell.clientWidth)));
      const playerOptions = new URLSearchParams({ href: target.url, show_text: 'false', width });
      frame.src = `https://www.facebook.com/plugins/video.php?${playerOptions}`;
    }
  }

  function freshReceipt(now) {
    if (receipt && now - receipt.checkedAt < receiptLifetime && (!receipt.expiresAt || now < receipt.expiresAt)) return receipt;
    return null;
  }

  function conversations(now) {
    const current = provider === 'youtube' ? freshReceipt(now) : null;
    const desktop = desktopChatEnvironment();
    const plan = conversationPlan({ provider, receipt: current, admitted: mounted?.target,
      host: location.hostname, desktop, viewerMode, playerSupported: shell.clientWidth >= 356, config, now,
      selectedState: mounted ? 'selected' : 'unavailable' });
    if (provider === 'youtube' && !config.channelId || provider === 'facebook' && !config.facebookPage) {
      plan.href = null;
      plan.help = 'The selected broadcast platform has not been configured.';
    } else if (viewerMode === 'watch-only') {
      plan.help = 'Watch a public broadcast without opening the platform conversation.';
    }
    if (provider === 'facebook' && facebookServiceVideo) {
      plan.href = facebookServiceVideo.url;
      plan.exactBroadcast = true;
    }
    const participating = viewerMode === 'participate';
    const standIn = provider === 'youtube' ? 'Channel' : 'Page';
    const label = providerName[provider];
    const destination = plan.exactBroadcast ? 'Broadcast' : standIn;
    element('conversation-panel').hidden = !participating;
    element('viewing-mode-help').textContent = participating
      ? 'Sign in on the original platform if it asks before you comment.'
      : 'Watch a public broadcast without signing in to this website.';
    element('conversation-title').textContent = plan.title;
    element('chat-help').textContent = plan.help;
    for (const choice of providers) setDestination(element(`${choice}-chat-link`), choice === provider ? plan.href : null);
    element(`${provider}-chat-link`).textContent = plan.exactBroadcast ? `Open the original ${label} conversation ↗` : `Open ${label} ${standIn} ↗`;
    setDestination(element('open-broadcast'), plan.href);
    element('open-broadcast').textContent = `Open ${label} ${destination} ↗`;
    const facebookRecovery = element('facebook-recovery');
    facebookRecovery.hidden = provider !== 'facebook' || !plan.href;
    facebookRecovery.open = !facebookRecovery.hidden;
    reloadFacebook.hidden = provider !== 'facebook' || !facebookServiceVideo || !desktop || shell.clientWidth < 220;
    reloadFacebook.disabled = reloadFacebook.hidden;
    setDestination(element('facebook-recovery-link'), provider === 'facebook' ? plan.href : null);
    setDestination(element('tv-platform-link'), plan.href);
    element('tv-platform-link').textContent = `Open ${label} ${destination} ↗`;
    element('tv-provider-help').textContent = plan.href
      ? `Open the original ${label} destination to use the viewing and TV controls it offers on your device.`
      : 'TV viewing options will appear when a broadcast destination is configured.';
    chat.dataset.support = plan.mode;
    chatScroll.setAttribute('aria-label', `${plan.title} scroll area`);
    if (!plan.iframeURL) {
      retireConversation();
      return;
    }
    if (chat.getAttribute('src') !== plan.iframeURL) chat.src = plan.iframeURL;
    chat.hidden = false;
    chatScroll.hidden = false;
  }

  function renderBooklet(kind) {
    const booklet = bookletFor(kind, bookletSelection);
    const key = booklet?.id || kind || 'default';
    if (key === bookletKey) return;
    bookletKey = key;
    publishedNotes.replaceChildren();
    if (!booklet) {
      if (kind && !worshipKind(kind)) return;
      const message = document.createElement('p');
      message.textContent = 'No sermon notes have been published for this gathering.';
      publishedNotes.append(message);
      return;
    }
    const label = document.createElement('label');
    label.textContent = 'Choose sermon notes';
    const select = document.createElement('select');
    select.id = 'booklet-selection';
    for (const item of archiveBooklets) {
      const option = document.createElement('option');
      option.value = item.id;
      option.textContent = `${item.current ? 'Current' : 'Archive'} · ${item.title} · ${item.date}`;
      select.append(option);
    }
    select.value = booklet.id;
    select.onchange = () => {
      bookletSelection = select.value;
      renderBooklet(workspace.dataset.serviceKind || null);
      element('booklet-selection')?.focus();
    };
    label.append(select);
    const heading = document.createElement('h4');
    heading.textContent = booklet.title;
    const notice = document.createElement('p');
    notice.textContent = `Published ${booklet.date}`;
    publishedNotes.append(label, heading, notice);
    renderSermonBlocks(publishedNotes, booklet.blocks);
  }

  function applyContext(schedule, now) {
    const kind = serviceKind(schedule, now);
    const prayer = !!kind && !worshipKind(kind);
    workspace.dataset.layout = prayer ? 'prayer' : 'worship';
    workspace.dataset.serviceKind = kind || '';
    element('pastor').hidden = prayer;
    element('personal-title').textContent = prayer ? 'My Prayer Notes' : 'My Personal Notes';
    element('guest-label').textContent = prayer ? 'My Temporary Prayer Notes' : 'My Temporary Notes';
    element('workspace-eyebrow').textContent = prayer ? 'YOUR PRAYER WORKSPACE' : 'YOUR SERVICE WORKSPACE';
    element('workspace-title').textContent = prayer ? 'Prayer Notes and Scripture' : 'Notes and Scripture';
    renderBooklet(kind);
  }

  function broadcastView(schedule, now) {
    const waiting = { state: schedule.state, target: null };
    if (provider === 'facebook') {
      if (!config.facebookPage) return { state: 'unconfigured', target: null };
      if (!facebookServiceVideo) return waiting;
      return { state: 'selectedFacebook', target: facebookServiceVideo };
    }
    if (!config.channelId) return { state: 'unconfigured', target: null };
    const current = freshReceipt(now);
    if (current?.state === 'live') return { state: 'live', target: current };
    if (current?.state === 'candidate' && current.provenance === 'church-selected-broadcast') return { state: 'selectedYouTube', target: current };
    const inWindow = inFallbackWindow(now, schedule.gathering);
    if (current?.state === 'candidate' && inWindow) return { state: 'candidate', target: current };
    if (inWindow && (!current || current.state === 'unavailable')) return { state: 'channelFallback', target: null };
    if (schedule.state !== 'pre-live' && (current?.state === 'unavailable' || receipt && !current)) return { state: 'unavailable', target: null };
    return waiting;
  }

  function broadcastMessage(state, gathering, narrow, mobileFacebook) {
    if (state === 'unconfigured') return 'This platform has not been configured. You can still read Scripture and take notes.';
    if (state === 'unavailable') return 'We can’t confirm this platform’s broadcast right now. Open its page to check.';
    if (narrow || mobileFacebook) return 'Open the broadcast on its platform for a player that fits this device.';
    if (state === 'live') return 'Join us in worship and the Word.';
    if (state === 'candidate') return 'A possible broadcast was found. Open the original video to confirm whether it’s live.';
    if (state === 'selectedYouTube') return `${config.name} selected this video. YouTube shows whether it’s live or a recording.`;
    if (state === 'selectedFacebook') return `${config.name} selected this video. Facebook controls playback and may ask you to sign in.`;
    if (state === 'channelFallback') return 'We couldn’t verify the broadcast. Open the YouTube channel to check.';
    if (state === 'pre-live') return 'We’re preparing to gather. You can start reading Scripture or taking notes.';
    return gathering ? new Intl.DateTimeFormat('en-US', { timeZone: config.timezone, weekday: 'long', hour: 'numeric',
      minute: '2-digit', timeZoneName: 'short' }).format(gathering.startsAt) : 'Check the broadcast platform for service availability.';
  }

  function paint() {
    if (!active) return;
    viewportGeometry();
    clearTimeout(boundaryTimer);
    const now = Date.now();
    const schedule = scheduled(config, now);
    const { state, target } = broadcastView(schedule, now);
    const blocked = !!target && `${provider}:${target.identity}` === blockedKey;
    const narrow = shell.clientWidth < (provider === 'youtube' ? 356 : 220);
    const mobileFacebook = state === 'selectedFacebook' && !desktopChatEnvironment();
    if (target && !blocked && !narrow && !mobileFacebook) mountMedia(target);
    else if (mounted) stopPlayback();
    frames[provider].hidden = !mounted;
    element('waiting-design').hidden = !!mounted || mobileFacebook;
    element('facebook-mobile-handoff').hidden = !mobileFacebook;
    setDestination(element('facebook-mobile-link'), mobileFacebook ? target.url : null);
    const displayedState = blocked ? 'unavailable' : state;
    const badge = element('broadcast-state');
    badge.textContent = statuses[displayedState];
    badge.dataset.state = displayedState;
    element('gathering-name').textContent = schedule.gathering?.name || 'Gather With Us';
    element('broadcast-message').textContent = blocked ? blockedMessage : broadcastMessage(state, schedule.gathering, narrow, mobileFacebook);
    const prelive = state === 'pre-live';
    element('waiting-label').textContent = prelive ? 'WE’LL BEGIN SHORTLY' : config.name;
    element('waiting-title').textContent = prelive ? schedule.gathering.name : 'Let’s Gather.';
    element('waiting-detail').textContent = prelive ? 'We’re gathering soon.' : '';
    applyContext(schedule, now);
    conversations(now);
    viewportGeometry();
    const current = freshReceipt(now);
    const receiptBoundary = current ? Math.min(current.checkedAt + receiptLifetime, current.expiresAt || Infinity) : Infinity;
    const nextBoundary = Math.min(schedule.nextBoundary, receiptBoundary);
    if (Number.isFinite(nextBoundary)) boundaryTimer = setTimeout(paint, Math.max(1, Math.min(2147483647, nextBoundary - now)));
  }

  async function refresh() {
    if (!active || !config.channelId) return;
    const current = ++request;
    clearTimeout(pollTimer);
    let result;
    try { result = await discover(); } catch { result = { state: 'unavailable', checkedAt: Date.now() }; }
    if (!active || current !== request) return;
    receipt = result;
    paint();
    pollTimer = setTimeout(refresh, refreshInterval);
  }

  for (const choice of providers) element(`provider-${choice}`).onclick = () => {
    if (provider === choice) return;
    stopPlayback();
    provider = choice;
    for (const name of providers) element(`provider-${name}`).setAttribute('aria-pressed', String(name === choice));
    paint();
  };
  for (const [id, mode] of [['watch-only', 'watch-only'], ['watch-participate', 'participate']]) element(id).onclick = () => {
    if (!active || viewerMode === mode) return;
    viewerMode = mode;
    element('watch-only').setAttribute('aria-pressed', String(mode === 'watch-only'));
    element('watch-participate').setAttribute('aria-pressed', String(mode === 'participate'));
    conversations(Date.now());
  };
  reloadFacebook.onclick = () => {
    if (!active || provider !== 'facebook' || reloadFacebook.disabled) return;
    blockedKey = null;
    stopPlayback();
    paint();
    element('facebook-recovery-status').textContent = 'The Facebook player was reloaded. Your notes and Bible remain here.';
  };
  element('copy-notes').onclick = async () => {
    try {
      await navigator.clipboard.writeText(guestNotes.value);
      element('guest-status').textContent = 'Copied. Keep your notes somewhere private.';
    } catch {
      element('guest-status').textContent = 'Select and copy your notes before leaving.';
    }
  };
  element('fullscreen').onclick = async () => {
    try { await shell.requestFullscreen(); }
    catch { element('broadcast-message').textContent = 'Use the player’s full-screen control or open the original broadcast.'; }
  };
  element('share').onclick = async () => {
    const url = new URL(watchPath, location.origin).href;
    try {
      if (navigator.share) await navigator.share({ title: `${config.name} — Watch Live`, url });
      else await navigator.clipboard.writeText(url);
    } catch {}
  };
  tvButton.onclick = () => {
    tv.open = !tv.open;
    tvButton.setAttribute('aria-expanded', String(tv.open));
    if (tv.open) {
      tv.querySelector('summary').focus({ preventScroll: true });
      tv.scrollIntoView({ block: 'nearest', behavior: 'auto' });
    }
  };
  tv.addEventListener('toggle', () => tvButton.setAttribute('aria-expanded', String(tv.open)));
  function resume() { paint(); void refresh(); }
  window.addEventListener('resize', paint);
  window.visualViewport?.addEventListener('resize', paint);
  window.visualViewport?.addEventListener('scroll', paint);
  window.addEventListener('focus', resume);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) resume(); });
  window.addEventListener('pagehide', () => {
    active = false;
    request++;
    clearTimeout(boundaryTimer);
    clearTimeout(pollTimer);
    guestNotes.value = '';
    for (const input of publishedNotes.querySelectorAll('input')) input.value = '';
    stopPlayback();
  });
  window.addEventListener('pageshow', event => { if (event.persisted) location.reload(); });
  if (config.schedule.length) mountSchedule(element('gatherings'), config);
  mountBible(element('bible'));
  resume();
}
